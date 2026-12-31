/// Spoofed UDP sender with round-robin multi-IP.
///
/// Sends complete UDP datagrams with spoofed source IP via raw socket.
/// No application-level fragmentation — each payload is sent as a single UDP packet.

use crate::checksum::udp_checksum;
use crate::raw_socket::{close_fd, create_raw_send_socket, random_ip_id, sendto_raw};
use crate::tcp_sender::write_ip_header_only;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};

const IP_HEADER_LEN: usize = 20;
const UDP_HEADER_LEN: usize = 8;
const MAX_PKT_STACK: usize = 1520;

pub struct UdpSender {
    fd: i32,
    src_ips: Vec<[u8; 4]>,
    ip_index: AtomicUsize,
    src_port: u16,
    mtu: usize,
    closed: AtomicBool,
}

unsafe impl Send for UdpSender {}
unsafe impl Sync for UdpSender {}

impl UdpSender {
    pub fn new(
        src_ip: [u8; 4],
        src_port: u16,
        mtu: i32,
    ) -> Result<Box<Self>, String> {
        Self::new_multi(vec![src_ip], src_port, mtu)
    }

    pub fn new_multi(
        src_ips: Vec<[u8; 4]>,
        src_port: u16,
        mtu: i32,
    ) -> Result<Box<Self>, String> {
        if src_ips.is_empty() {
            return Err("at least one source IP is required".into());
        }

        let fd = create_raw_send_socket().map_err(|e| format!("create raw socket: {e}"))?;
        let mtu = if mtu <= 0 || mtu > 1500 { 1400 } else { mtu as usize };

        Ok(Box::new(UdpSender {
            fd,
            src_ips,
            ip_index: AtomicUsize::new(0),
            src_port,
            mtu,
            closed: AtomicBool::new(false),
        }))
    }

    #[inline]
    fn next_src_ip(&self) -> &[u8; 4] {
        let idx = self.ip_index.fetch_add(1, Ordering::Relaxed);
        &self.src_ips[idx % self.src_ips.len()]
    }

    pub fn send(&self, payload: &[u8], dst_ip: &[u8; 4], dst_port: u16) -> Result<(), String> {
        if self.closed.load(Ordering::Relaxed) {
            return Err("connection closed".into());
        }

        let src_ip = *self.next_src_ip();
        let udp_total_len = UDP_HEADER_LEN + payload.len();
        let ip_pkt_len = IP_HEADER_LEN + udp_total_len;
        let ip_id = random_ip_id();

        if ip_pkt_len <= self.mtu && ip_pkt_len <= MAX_PKT_STACK {
            // Fast path: stack-allocated, zero heap alloc, valid RFC 768 checksum + random IP ID
            let mut pkt = [0u8; MAX_PKT_STACK];
            let u = IP_HEADER_LEN;
            pkt[u]     = (self.src_port >> 8) as u8;
            pkt[u + 1] = self.src_port as u8;
            pkt[u + 2] = (dst_port >> 8) as u8;
            pkt[u + 3] = dst_port as u8;
            pkt[u + 4] = (udp_total_len >> 8) as u8;
            pkt[u + 5] = udp_total_len as u8;
            pkt[u + 6] = 0;
            pkt[u + 7] = 0;

            let d = u + UDP_HEADER_LEN;
            if !payload.is_empty() {
                pkt[d..d + payload.len()].copy_from_slice(payload);
            }

            let csum = udp_checksum(&src_ip, dst_ip, &pkt[u..ip_pkt_len]);
            pkt[u + 6] = (csum >> 8) as u8;
            pkt[u + 7] = csum as u8;

            write_ip_header_only(
                &mut pkt,
                &src_ip,
                dst_ip,
                ip_id,
                0,
                false,
                libc::IPPROTO_UDP as u8,
                udp_total_len,
            );

            return sendto_raw(self.fd, &pkt[..ip_pkt_len], dst_ip)
                .map_err(|e| format!("sendto: {e}"));
        }

        // Slow path: IP-level fragmentation for payloads exceeding MTU
        use std::cell::RefCell;
        thread_local! {
            static UDP_SEG_BUF: RefCell<Vec<u8>> = RefCell::new(Vec::with_capacity(2048));
            static FRAG_BUF: RefCell<Vec<u8>> = RefCell::new(vec![0u8; MAX_PKT_STACK]);
        }

        UDP_SEG_BUF.with(|seg_cell| {
            let mut seg = seg_cell.borrow_mut();
            seg.resize(udp_total_len, 0);
            seg[0] = (self.src_port >> 8) as u8;
            seg[1] = self.src_port as u8;
            seg[2] = (dst_port >> 8) as u8;
            seg[3] = dst_port as u8;
            seg[4] = (udp_total_len >> 8) as u8;
            seg[5] = udp_total_len as u8;
            seg[6] = 0;
            seg[7] = 0;
            if !payload.is_empty() {
                seg[UDP_HEADER_LEN..udp_total_len].copy_from_slice(payload);
            }
            let csum = udp_checksum(&src_ip, dst_ip, &seg[..udp_total_len]);
            seg[6] = (csum >> 8) as u8;
            seg[7] = csum as u8;

            let max_data = ((self.mtu - IP_HEADER_LEN) / 8) * 8;
            if max_data == 0 {
                return Err("MTU too small for UDP fragmentation".into());
            }

            FRAG_BUF.with(|frag_cell| {
                let mut frag = frag_cell.borrow_mut();
                let mut offset = 0;
                while offset < udp_total_len {
                    let end = std::cmp::min(offset + max_data, udp_total_len);
                    let more = end < udp_total_len;
                    let chunk_len = end - offset;
                    let pkt_len = IP_HEADER_LEN + chunk_len;
                    if frag.len() < pkt_len {
                        frag.resize(pkt_len, 0);
                    }
                    write_ip_header_only(
                        &mut frag[..pkt_len],
                        &src_ip,
                        dst_ip,
                        ip_id,
                        offset as u16,
                        more,
                        libc::IPPROTO_UDP as u8,
                        chunk_len,
                    );
                    frag[IP_HEADER_LEN..pkt_len].copy_from_slice(&seg[offset..end]);
                    sendto_raw(self.fd, &frag[..pkt_len], dst_ip)
                        .map_err(|e| format!("sendto frag: {e}"))?;
                    offset = end;
                }
                Ok(())
            })
        })
    }

    pub fn close(&self) {
        if !self.closed.swap(true, Ordering::SeqCst) {
            close_fd(self.fd);
        }
    }
}

impl Drop for UdpSender {
    fn drop(&mut self) {
        self.close();
    }
}

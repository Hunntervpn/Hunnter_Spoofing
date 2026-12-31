/// Generic raw IPv4 protocol sender (GRE=47, IPIP=4, ESP=50, SCTP=132, or any custom proto 1..=255).
///
/// Uses zero-allocation stack buffers on the fast path and automatic IP-level fragmentation
/// when payloads exceed MTU. Supports round-robin multi-IP spoofing and randomized IP IDs.

use crate::raw_socket::{close_fd, create_raw_send_socket, random_ip_id, sendto_raw};
use crate::tcp_sender::write_ip_header_only;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicUsize, Ordering};

const IP_HEADER_LEN: usize = 20;
const MAX_PKT_STACK: usize = 1520;

/// Supported minimal framing headers for raw IP protocols.
pub const PROTO_IPIP: u8 = 4;
pub const PROTO_GRE: u8 = 47;
pub const PROTO_ESP: u8 = 50;
pub const PROTO_SCTP: u8 = 132;

/// Returns the fixed encapsulation header length for a given IP protocol number.
#[inline]
pub fn proto_header_len(proto: u8) -> usize {
    match proto {
        PROTO_GRE => 4,  // Flags/Ver (2) + Protocol Type (2)
        PROTO_ESP => 8,  // SPI (4) + Sequence (4)
        PROTO_SCTP => 12, // SrcPort (2) + DstPort (2) + VerifTag (4) + Checksum (4)
        _ => 0,          // IPIP and custom raw protocols carry payload directly
    }
}

pub struct ProtoSender {
    fd: i32,
    proto: u8,
    src_ips: Vec<[u8; 4]>,
    ip_index: AtomicUsize,
    tag_or_port: u32,
    seq: AtomicU32,
    mtu: usize,
    closed: AtomicBool,
}

unsafe impl Send for ProtoSender {}
unsafe impl Sync for ProtoSender {}

impl ProtoSender {
    pub fn new_multi(
        proto: u8,
        src_ips: Vec<[u8; 4]>,
        tag_or_port: u32,
        mtu: i32,
    ) -> Result<Box<Self>, String> {
        if src_ips.is_empty() {
            return Err("at least one source IP is required".into());
        }
        if proto == 0 {
            return Err("protocol number must be 1..=255".into());
        }

        let fd = create_raw_send_socket().map_err(|e| format!("create raw socket: {e}"))?;
        let mtu = if mtu <= 0 || mtu > 1500 { 1400 } else { mtu as usize };

        Ok(Box::new(ProtoSender {
            fd,
            proto,
            src_ips,
            ip_index: AtomicUsize::new(0),
            tag_or_port,
            seq: AtomicU32::new(1),
            mtu,
            closed: AtomicBool::new(false),
        }))
    }

    #[inline]
    fn next_src_ip(&self) -> &[u8; 4] {
        let idx = self.ip_index.fetch_add(1, Ordering::Relaxed);
        &self.src_ips[idx % self.src_ips.len()]
    }

    #[inline]
    fn write_proto_header(&self, dst: &mut [u8], seq: u32) {
        match self.proto {
            PROTO_GRE => {
                // RFC 2784 minimal GRE header (no checksum/key/seq flags)
                // Protocol type 0x0800 (IPv4)
                dst[0] = 0x00;
                dst[1] = 0x00;
                dst[2] = 0x08;
                dst[3] = 0x00;
            }
            PROTO_ESP => {
                // ESP header: SPI (4 bytes) + Sequence number (4 bytes)
                let spi = if self.tag_or_port == 0 { 0x5350_4F4F } else { self.tag_or_port };
                dst[0..4].copy_from_slice(&spi.to_be_bytes());
                dst[4..8].copy_from_slice(&seq.to_be_bytes());
            }
            PROTO_SCTP => {
                // Minimal SCTP common header (12 bytes)
                let port = (self.tag_or_port & 0xFFFF) as u16;
                let port_bytes = if port == 0 { 8090u16 } else { port }.to_be_bytes();
                dst[0..2].copy_from_slice(&port_bytes); // src port
                dst[2..4].copy_from_slice(&port_bytes); // dst port
                dst[4..8].copy_from_slice(&seq.to_be_bytes()); // verification tag
                dst[8..12].copy_from_slice(&0u32.to_be_bytes()); // checksum placeholder
            }
            _ => {}
        }
    }

    pub fn send(&self, payload: &[u8], dst_ip: &[u8; 4]) -> Result<(), String> {
        if self.closed.load(Ordering::Relaxed) {
            return Err("connection closed".into());
        }

        let src_ip = *self.next_src_ip();
        let hdr_len = proto_header_len(self.proto);
        let body_len = hdr_len + payload.len();
        let full_size = IP_HEADER_LEN + body_len;
        let ip_id = random_ip_id();
        let seq = self.seq.fetch_add(1, Ordering::Relaxed);

        if full_size <= self.mtu && full_size <= MAX_PKT_STACK {
            // Fast path: stack-allocated, zero heap allocations
            let mut pkt = [0u8; MAX_PKT_STACK];
            write_ip_header_only(&mut pkt, &src_ip, dst_ip, ip_id, 0, false, self.proto, body_len);
            if hdr_len > 0 {
                self.write_proto_header(&mut pkt[IP_HEADER_LEN..IP_HEADER_LEN + hdr_len], seq);
            }
            if !payload.is_empty() {
                pkt[IP_HEADER_LEN + hdr_len..full_size].copy_from_slice(payload);
            }
            return sendto_raw(self.fd, &pkt[..full_size], dst_ip)
                .map_err(|e| format!("sendto: {e}"));
        }

        // Slow path: IP-level fragmentation using thread-local buffer
        use std::cell::RefCell;
        thread_local! {
            static BODY_BUF: RefCell<Vec<u8>> = RefCell::new(Vec::with_capacity(2048));
            static FRAG_BUF: RefCell<Vec<u8>> = RefCell::new(vec![0u8; MAX_PKT_STACK]);
        }

        BODY_BUF.with(|bcell| {
            let mut body = bcell.borrow_mut();
            body.resize(body_len, 0);
            if hdr_len > 0 {
                self.write_proto_header(&mut body[..hdr_len], seq);
            }
            if !payload.is_empty() {
                body[hdr_len..body_len].copy_from_slice(payload);
            }

            let max_data = ((self.mtu - IP_HEADER_LEN) / 8) * 8;
            if max_data == 0 {
                return Err("MTU too small for fragmentation".into());
            }

            FRAG_BUF.with(|fcell| {
                let mut frag = fcell.borrow_mut();
                let mut offset = 0;
                while offset < body_len {
                    let end = std::cmp::min(offset + max_data, body_len);
                    let more = end < body_len;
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
                        self.proto,
                        chunk_len,
                    );
                    frag[IP_HEADER_LEN..pkt_len].copy_from_slice(&body[offset..end]);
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

impl Drop for ProtoSender {
    fn drop(&mut self) {
        self.close();
    }
}

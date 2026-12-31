/// Generic raw IPv4 protocol receiver (GRE=47, IPIP=4, ESP=50, SCTP=132, or any custom proto 1..=255).

use crate::proto_sender::proto_header_len;
use crate::raw_socket::{close_fd, create_raw_recv_socket};
use std::sync::atomic::{AtomicBool, Ordering};

pub struct ProtoRecvResult {
    pub payload_len: usize,
    pub src_ip: [u8; 4],
}

pub struct ProtoReceiver {
    fd: i32,
    proto: u8,
    peer_ip: Option<[u8; 4]>,
    closed: AtomicBool,
    recv_buf: Vec<u8>,
}

unsafe impl Send for ProtoReceiver {}
unsafe impl Sync for ProtoReceiver {}

impl ProtoReceiver {
    pub fn new(proto: u8, peer_ip: Option<[u8; 4]>, buf_size: i32) -> Result<Box<Self>, String> {
        if proto == 0 {
            return Err("protocol number must be 1..=255".into());
        }
        let fd = create_raw_recv_socket(proto as i32, buf_size)
            .map_err(|e| format!("create raw proto({proto}) recv socket: {e}"))?;

        Ok(Box::new(ProtoReceiver {
            fd,
            proto,
            peer_ip,
            closed: AtomicBool::new(false),
            recv_buf: vec![0u8; 65536],
        }))
    }

    pub fn recv(&mut self, out_buf: &mut [u8]) -> Result<ProtoRecvResult, String> {
        loop {
            if self.closed.load(Ordering::Relaxed) {
                return Err("closed".into());
            }

            let mut addr: libc::sockaddr_in = unsafe { std::mem::zeroed() };
            let mut addr_len = std::mem::size_of::<libc::sockaddr_in>() as libc::socklen_t;

            let n = unsafe {
                libc::recvfrom(
                    self.fd,
                    self.recv_buf.as_mut_ptr() as *mut libc::c_void,
                    self.recv_buf.len(),
                    0,
                    &mut addr as *mut libc::sockaddr_in as *mut libc::sockaddr,
                    &mut addr_len,
                )
            };

            if n < 0 {
                if self.closed.load(Ordering::Relaxed) {
                    return Err("closed".into());
                }
                let err = std::io::Error::last_os_error();
                if err.raw_os_error() == Some(libc::EBADF) {
                    return Err("closed".into());
                }
                continue;
            }

            let n = n as usize;
            let src_ip = addr.sin_addr.s_addr.to_ne_bytes();

            if let Some(ref expected) = self.peer_ip {
                if src_ip != *expected {
                    continue;
                }
            }

            if let Some(result) = self.parse_packet(n, &src_ip, out_buf) {
                return Ok(result);
            }
        }
    }

    #[inline]
    fn parse_packet(&self, n: usize, src_ip: &[u8; 4], out_buf: &mut [u8]) -> Option<ProtoRecvResult> {
        let buf = &self.recv_buf[..n];
        if n < 20 {
            return None;
        }

        let ihl = ((buf[0] & 0x0F) as usize) * 4;
        if buf[9] != self.proto {
            return None;
        }

        let hdr_len = proto_header_len(self.proto);
        let payload_start = ihl + hdr_len;
        if payload_start >= n {
            return None;
        }

        let payload_len = n - payload_start;
        if payload_len == 0 || payload_len > out_buf.len() {
            return None;
        }

        out_buf[..payload_len].copy_from_slice(&buf[payload_start..n]);

        Some(ProtoRecvResult {
            payload_len,
            src_ip: *src_ip,
        })
    }

    pub fn close(&self) {
        if !self.closed.swap(true, Ordering::SeqCst) {
            close_fd(self.fd);
        }
    }
}

impl Drop for ProtoReceiver {
    fn drop(&mut self) {
        self.close();
    }
}

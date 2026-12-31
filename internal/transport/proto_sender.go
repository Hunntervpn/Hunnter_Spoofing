package transport

// #include "spoof_transport.h"
import "C"
import (
	"fmt"
	"net"
	"sync/atomic"
	"unsafe"
)

// ProtoSender sends spoofed IPv4 packets using an arbitrary IP protocol number
// (GRE=47, IPIP=4, ESP=50, SCTP=132, or custom raw:<num>) via the Rust backend.
type ProtoSender struct {
	handle C.SpoofHandle
	proto  uint8
	closed atomic.Bool
}

// NewProtoSender creates a generic raw IPv4 protocol sender backed by Rust.
func NewProtoSender(proto uint8, cfg SenderConfig) (*ProtoSender, error) {
	if proto == 0 {
		return nil, fmt.Errorf("protocol number must be 1..255")
	}
	if err := cfg.Validate(); err != nil {
		return nil, err
	}

	mtu := cfg.MTU
	if mtu == 0 {
		mtu = 1400
	}

	ips := cfg.GetIPList()
	ipBuf := make([]byte, 0, len(ips)*4)
	for _, ip := range ips {
		ip4 := ip.To4()
		if ip4 == nil {
			return nil, fmt.Errorf("ProtoSender only supports IPv4")
		}
		ipBuf = append(ipBuf, ip4...)
	}

	h := C.spoof_proto_sender_new_multi(
		C.uint8_t(proto),
		(*C.uint8_t)(unsafe.Pointer(&ipBuf[0])),
		C.uintptr_t(len(ips)),
		C.uint32_t(cfg.SourcePort),
		C.int32_t(mtu),
	)
	if h == nil {
		return nil, fmt.Errorf("create raw proto(%d) socket failed (need root/CAP_NET_RAW)", proto)
	}

	return &ProtoSender{handle: h, proto: proto}, nil
}

func (s *ProtoSender) Send(payload []byte, dstIP net.IP, _ uint16) error {
	if s.closed.Load() {
		return ErrConnectionClosed
	}
	dst4 := dstIP.To4()
	if dst4 == nil {
		return fmt.Errorf("ProtoSender only supports IPv4")
	}
	if len(payload) == 0 {
		return nil
	}

	rc := C.spoof_proto_sender_send(
		s.handle,
		(*C.uint8_t)(unsafe.Pointer(&payload[0])),
		C.uintptr_t(len(payload)),
		(*C.uint8_t)(unsafe.Pointer(&dst4[0])),
	)
	if rc != 0 {
		return fmt.Errorf("proto(%d) sendto failed", s.proto)
	}
	return nil
}

func (s *ProtoSender) Close() error {
	if s.closed.Swap(true) {
		return nil
	}
	C.spoof_proto_sender_close(s.handle)
	return nil
}

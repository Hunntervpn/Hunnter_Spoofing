package transport

// #include "spoof_transport.h"
import "C"
import (
	"fmt"
	"net"
	"sync/atomic"
	"unsafe"
)

// ProtoReceiver listens for incoming spoofed IPv4 packets on an arbitrary IP protocol number
// (GRE=47, IPIP=4, ESP=50, SCTP=132, or custom raw:<num>).
type ProtoReceiver struct {
	handle C.SpoofHandle
	proto  uint8
	closed atomic.Bool
	pktCh  chan receivedPacket
	doneCh chan struct{}
}

// NewProtoReceiver creates a generic raw IPv4 protocol receiver backed by Rust.
func NewProtoReceiver(proto uint8, cfg ReceiverConfig) (*ProtoReceiver, error) {
	if proto == 0 {
		return nil, fmt.Errorf("protocol number must be 1..255")
	}

	var peerIP *C.uint8_t
	if cfg.PeerSpoofIP != nil {
		ip4 := cfg.PeerSpoofIP.To4()
		if ip4 != nil {
			peerIP = (*C.uint8_t)(unsafe.Pointer(&ip4[0]))
		}
	}

	h := C.spoof_proto_receiver_new(C.uint8_t(proto), peerIP, C.int32_t(cfg.BufferSize))
	if h == nil {
		return nil, &rawSocketError{msg: fmt.Sprintf("create raw proto(%d) recv socket", proto), err: ErrConnectionClosed}
	}

	r := &ProtoReceiver{
		handle: h,
		proto:  proto,
		pktCh:  make(chan receivedPacket, 1024),
		doneCh: make(chan struct{}),
	}
	go r.readLoop()
	return r, nil
}

func (r *ProtoReceiver) readLoop() {
	buf := make([]byte, 65536)
	var srcIPBuf [4]byte

	for {
		select {
		case <-r.doneCh:
			return
		default:
		}

		n := C.spoof_proto_receiver_recv(
			r.handle,
			(*C.uint8_t)(unsafe.Pointer(&buf[0])),
			C.uintptr_t(len(buf)),
			(*C.uint8_t)(unsafe.Pointer(&srcIPBuf[0])),
		)

		if n < 0 {
			if r.closed.Load() {
				return
			}
			continue
		}
		if n == 0 {
			continue
		}

		data := make([]byte, int(n))
		copy(data, buf[:int(n)])

		pkt := receivedPacket{
			data:  data,
			srcIP: net.IPv4(srcIPBuf[0], srcIPBuf[1], srcIPBuf[2], srcIPBuf[3]),
		}

		select {
		case r.pktCh <- pkt:
		default:
			select {
			case <-r.pktCh:
			default:
			}
			r.pktCh <- pkt
		}
	}
}

func (r *ProtoReceiver) Receive() ([]byte, net.IP, uint16, error) {
	pkt, ok := <-r.pktCh
	if !ok {
		return nil, nil, 0, ErrConnectionClosed
	}
	return pkt.data, pkt.srcIP, 0, nil
}

func (r *ProtoReceiver) Close() error {
	if r.closed.Swap(true) {
		return nil
	}
	close(r.doneCh)
	C.spoof_proto_receiver_close(r.handle)
	close(r.pktCh)
	return nil
}

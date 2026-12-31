package relay

import (
	"log"
	"net"
	"sync/atomic"
	"time"

	"github.com/Hunntervpn/Hunnter_Spoofing/internal/transport"
)

// RemoteConfig configures the remote (server) relay.
type RemoteConfig struct {
	ListenPort    uint16
	ForwardAddr   string
	ClientIP      net.IP
	ClientPort    uint16
	SpoofIP       net.IP
	SpoofIPs      []net.IP
	SpoofPort     uint16
	PeerSpoofIP   net.IP
	SendTransport string // "tcp", "udp", "icmp", "icmpv6", "gre", "ipip", "esp", "sctp", "raw:<1..255>"
	RecvTransport string // "tcp", "udp", "icmp", "icmpv6", "gre", "ipip", "esp", "sctp", "raw:<1..255>"
	XDPInterface  string // network interface for XDP (empty = disabled)
	MTU           int    // IP MTU (default 1400)
	DupPackets    int    // Packet duplication count 1..3 (default 1)
	ObfuscateKey  string // Optional XOR stream obfuscation key
	PadMin        int    // Optional min random padding bytes
	PadMax        int    // Optional max random padding bytes
}

type Remote struct {
	cfg     RemoteConfig
	recver  transport.Receiver
	sender  transport.Sender
	obfs    *transport.Obfuscator
	udpConn *net.UDPConn
	fwdAddr *net.UDPAddr

	up       atomic.Uint64
	down     atomic.Uint64
	upPkts   atomic.Uint64
	downPkts atomic.Uint64

	icmpSuppressed bool
}

func NewRemote(cfg RemoteConfig) (*Remote, error) {
	if cfg.SendTransport == "" {
		cfg.SendTransport = transport.TransportUDP
	}
	if cfg.RecvTransport == "" {
		cfg.RecvTransport = transport.TransportTCP
	}

	icmpSuppressed := false
	if cfg.RecvTransport == transport.TransportICMP || cfg.RecvTransport == transport.TransportICMPv6 {
		if suppressICMPEchoReply() {
			icmpSuppressed = true
		}
	}

	recver, err := transport.NewReceiver(cfg.RecvTransport, transport.ReceiverConfig{
		ListenPort:   cfg.ListenPort,
		PeerSpoofIP:  cfg.PeerSpoofIP,
		BufferSize:   8 * 1024 * 1024,
		UseXDP:       cfg.XDPInterface != "",
		XDPInterface: cfg.XDPInterface,
	})
	if err != nil {
		if icmpSuppressed {
			restoreICMPEchoReply()
		}
		return nil, err
	}

	fwdAddr, err := net.ResolveUDPAddr("udp4", cfg.ForwardAddr)
	if err != nil {
		recver.Close()
		if icmpSuppressed {
			restoreICMPEchoReply()
		}
		return nil, err
	}

	udpConn, err := net.ListenUDP("udp4", &net.UDPAddr{IP: net.IPv4zero, Port: 0})
	if err != nil {
		recver.Close()
		if icmpSuppressed {
			restoreICMPEchoReply()
		}
		return nil, err
	}

	mtu := cfg.MTU
	if mtu <= 0 {
		mtu = 1400
	}
	if cfg.DupPackets < 1 {
		cfg.DupPackets = 1
	} else if cfg.DupPackets > 3 {
		cfg.DupPackets = 3
	}

	senderCfg := transport.SenderConfig{
		SourcePort: cfg.SpoofPort,
		MTU:        mtu,
	}
	if len(cfg.SpoofIPs) > 0 {
		senderCfg.SourceIPs = cfg.SpoofIPs
	} else {
		senderCfg.SourceIP = cfg.SpoofIP
	}

	sender, err := transport.NewSender(cfg.SendTransport, senderCfg)
	if err != nil {
		recver.Close()
		udpConn.Close()
		if icmpSuppressed {
			restoreICMPEchoReply()
		}
		return nil, err
	}

	obfs := transport.NewObfuscator(cfg.ObfuscateKey, cfg.PadMin, cfg.PadMax, cfg.DupPackets > 1)

	return &Remote{
		cfg:            cfg,
		recver:         recver,
		sender:         sender,
		obfs:           obfs,
		udpConn:        udpConn,
		fwdAddr:        fwdAddr,
		icmpSuppressed: icmpSuppressed,
	}, nil
}

func (r *Remote) Run() {
	go r.uplinkLoop()
	go r.statsLoop()
	r.downlinkLoop()
}

func (r *Remote) uplinkLoop() {
	for {
		data, _, _, err := r.recver.Receive()
		if err != nil {
			return
		}
		if len(data) == 0 {
			continue
		}
		if r.obfs != nil {
			var ok bool
			data, ok = r.obfs.Unwrap(data)
			if !ok || len(data) == 0 {
				continue
			}
		}
		if _, err := r.udpConn.WriteToUDP(data, r.fwdAddr); err != nil {
			continue
		}
		r.up.Add(uint64(len(data)))
		r.upPkts.Add(1)
	}
}

func (r *Remote) downlinkLoop() {
	buf := make([]byte, 65536)
	for {
		n, _, err := r.udpConn.ReadFromUDP(buf)
		if err != nil {
			continue
		}
		if n == 0 {
			continue
		}
		pkt := buf[:n]
		if r.obfs != nil {
			pkt = r.obfs.Wrap(pkt)
		}
		sent := false
		for i := 0; i < r.cfg.DupPackets; i++ {
			if err := r.sender.Send(pkt, r.cfg.ClientIP, r.cfg.ClientPort); err == nil {
				sent = true
			}
		}
		if !sent {
			continue
		}
		r.down.Add(uint64(n))
		r.downPkts.Add(1)
	}
}

func (r *Remote) statsLoop() {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()
	for range ticker.C {
		log.Printf("[remote] stats: up=%d pkts (%s) | down=%d pkts (%s)",
			r.upPkts.Load(), formatBytes(r.up.Load()),
			r.downPkts.Load(), formatBytes(r.down.Load()))
	}
}

func (r *Remote) Close() {
	r.recver.Close()
	r.sender.Close()
	r.udpConn.Close()
	if r.icmpSuppressed {
		restoreICMPEchoReply()
	}
}

func (r *Remote) Stats() (up, down uint64) {
	return r.up.Load(), r.down.Load()
}

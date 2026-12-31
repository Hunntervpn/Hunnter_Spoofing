package relay

import (
	"log"
	"net"
	"sync/atomic"
	"time"

	"github.com/Hunntervpn/Hunnter_Spoofing/internal/transport"
)

// LocalConfig configures the local (client) relay.
type LocalConfig struct {
	ListenAddr    string
	RemoteIP      net.IP
	RemotePort    uint16
	RecvPort      uint16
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

type Local struct {
	cfg     LocalConfig
	udpConn *net.UDPConn
	sender  transport.Sender
	recver  transport.Receiver
	obfs    *transport.Obfuscator

	lastAppAddr atomic.Pointer[net.UDPAddr]

	up       atomic.Uint64
	down     atomic.Uint64
	upPkts   atomic.Uint64
	downPkts atomic.Uint64

	icmpSuppressed bool
}

func NewLocal(cfg LocalConfig) (*Local, error) {
	if cfg.SendTransport == "" {
		cfg.SendTransport = transport.TransportTCP
	}
	if cfg.RecvTransport == "" {
		cfg.RecvTransport = transport.TransportUDP
	}

	icmpSuppressed := false
	if cfg.RecvTransport == transport.TransportICMP || cfg.RecvTransport == transport.TransportICMPv6 {
		if suppressICMPEchoReply() {
			icmpSuppressed = true
		}
	}

	addr, err := net.ResolveUDPAddr("udp4", cfg.ListenAddr)
	if err != nil {
		if icmpSuppressed {
			restoreICMPEchoReply()
		}
		return nil, err
	}
	udpConn, err := net.ListenUDP("udp4", addr)
	if err != nil {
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
		udpConn.Close()
		if icmpSuppressed {
			restoreICMPEchoReply()
		}
		return nil, err
	}

	recver, err := transport.NewReceiver(cfg.RecvTransport, transport.ReceiverConfig{
		ListenPort:   cfg.RecvPort,
		PeerSpoofIP:  cfg.PeerSpoofIP,
		BufferSize:   8 * 1024 * 1024,
		UseXDP:       cfg.XDPInterface != "",
		XDPInterface: cfg.XDPInterface,
	})
	if err != nil {
		udpConn.Close()
		sender.Close()
		if icmpSuppressed {
			restoreICMPEchoReply()
		}
		return nil, err
	}

	obfs := transport.NewObfuscator(cfg.ObfuscateKey, cfg.PadMin, cfg.PadMax, cfg.DupPackets > 1)

	return &Local{
		cfg:            cfg,
		udpConn:        udpConn,
		sender:         sender,
		recver:         recver,
		obfs:           obfs,
		icmpSuppressed: icmpSuppressed,
	}, nil
}

func (l *Local) Run() {
	go l.uplinkLoop()
	go l.statsLoop()
	l.downlinkLoop()
}

func (l *Local) uplinkLoop() {
	buf := make([]byte, 65536)
	for {
		n, addr, err := l.udpConn.ReadFromUDP(buf)
		if err != nil {
			continue
		}
		if n == 0 {
			continue
		}
		l.lastAppAddr.Store(addr)
		pkt := buf[:n]
		if l.obfs != nil {
			pkt = l.obfs.Wrap(pkt)
		}
		sent := false
		for i := 0; i < l.cfg.DupPackets; i++ {
			if err := l.sender.Send(pkt, l.cfg.RemoteIP, l.cfg.RemotePort); err == nil {
				sent = true
			}
		}
		if !sent {
			continue
		}
		l.up.Add(uint64(n))
		l.upPkts.Add(1)
	}
}

func (l *Local) downlinkLoop() {
	for {
		data, _, _, err := l.recver.Receive()
		if err != nil {
			return
		}
		if len(data) == 0 {
			continue
		}
		if l.obfs != nil {
			var ok bool
			data, ok = l.obfs.Unwrap(data)
			if !ok || len(data) == 0 {
				continue
			}
		}
		appAddr := l.lastAppAddr.Load()
		if appAddr == nil {
			continue
		}
		if _, err := l.udpConn.WriteToUDP(data, appAddr); err != nil {
			continue
		}
		l.down.Add(uint64(len(data)))
		l.downPkts.Add(1)
	}
}

func (l *Local) statsLoop() {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()
	for range ticker.C {
		log.Printf("[local] stats: up=%d pkts (%s) | down=%d pkts (%s)",
			l.upPkts.Load(), formatBytes(l.up.Load()),
			l.downPkts.Load(), formatBytes(l.down.Load()))
	}
}

func (l *Local) Close() {
	l.udpConn.Close()
	l.sender.Close()
	l.recver.Close()
	if l.icmpSuppressed {
		restoreICMPEchoReply()
	}
}

func (l *Local) Stats() (up, down uint64) {
	return l.up.Load(), l.down.Load()
}

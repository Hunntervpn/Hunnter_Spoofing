package api

import (
	"bufio"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type radarTarget struct {
	Name      string  `json:"name"`
	Address   string  `json:"address"`
	Category  string  `json:"category"` // "intl_tcp", "intl_http", "dns", "domestic"
	LatencyMs float64 `json:"latency_ms"`
	Online    bool    `json:"online"`
}

type protocolStatus struct {
	Protocol string `json:"protocol"`
	Open     bool   `json:"open"`
	Detail   string `json:"detail"`
}

type radarResponse struct {
	Timestamp     int64            `json:"timestamp"`
	AvgLatencyMs  float64          `json:"avg_latency_ms"`
	PacketLossPct float64          `json:"packet_loss_pct"`
	JitterMs      float64          `json:"jitter_ms"`
	Status        string           `json:"status"`    // "optimal", "degraded", "restricted"
	IranMode      string           `json:"iran_mode"` // "GLOBAL_OPEN", "THROTTLED", "NATIONAL_INTRANET"
	RxBytes       uint64           `json:"rx_bytes"`
	TxBytes       uint64           `json:"tx_bytes"`
	Targets       []radarTarget    `json:"targets"`
	Protocols     []protocolStatus `json:"protocols"`
}

func probeTCP(addr string, timeout time.Duration) (float64, bool) {
	start := time.Now()
	conn, err := net.DialTimeout("tcp", addr, timeout)
	if err != nil {
		return 0, false
	}
	elapsed := float64(time.Since(start).Microseconds()) / 1000.0
	_ = conn.Close()
	return elapsed, true
}

func probeDNSUDP(addr string, timeout time.Duration) (float64, bool) {
	start := time.Now()
	conn, err := net.DialTimeout("udp", addr, timeout)
	if err != nil {
		return 0, false
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(timeout))
	// Minimal DNS query for "." (root NS)
	query := []byte{
		0x12, 0x34, 0x01, 0x00, 0x00, 0x01, 0x00, 0x00,
		0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01,
	}
	if _, err := conn.Write(query); err != nil {
		return 0, false
	}
	buf := make([]byte, 256)
	n, err := conn.Read(buf)
	if err != nil || n < 12 {
		return 0, false
	}
	elapsed := float64(time.Since(start).Microseconds()) / 1000.0
	return elapsed, true
}

func readLinuxNetBytes() (rx uint64, tx uint64) {
	f, err := os.Open("/proc/net/dev")
	if err != nil {
		return 0, 0
	}
	defer f.Close()

	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if !strings.Contains(line, ":") {
			continue
		}
		parts := strings.SplitN(line, ":", 2)
		iface := strings.TrimSpace(parts[0])
		if iface == "lo" {
			continue
		}
		fields := strings.Fields(parts[1])
		if len(fields) >= 9 {
			if v, err := strconv.ParseUint(fields[0], 10, 64); err == nil {
				rx += v
			}
			if v, err := strconv.ParseUint(fields[8], 10, 64); err == nil {
				tx += v
			}
		}
	}
	return rx, tx
}

func (s *Server) handleNetworkRadar(c *gin.Context) {
	probes := []struct {
		name     string
		addr     string
		category string
		isDNS    bool
	}{
		{"Cloudflare TLS", "1.1.1.1:443", "intl_tcp", false},
		{"Google TLS", "8.8.8.8:443", "intl_tcp", false},
		{"Cloudflare HTTP", "1.1.1.1:80", "intl_http", false},
		{"Global DNS (UDP 53)", "1.1.1.1:53", "dns", true},
		{"Domestic IR (Arvan)", "185.143.232.253:443", "domestic", false},
	}

	results := make([]radarTarget, len(probes))
	var wg sync.WaitGroup
	for i, p := range probes {
		wg.Add(1)
		go func(idx int, name, addr, cat string, isDNS bool) {
			defer wg.Done()
			var lat float64
			var ok bool
			if isDNS {
				lat, ok = probeDNSUDP(addr, 1500*time.Millisecond)
			} else {
				lat, ok = probeTCP(addr, 1500*time.Millisecond)
			}
			results[idx] = radarTarget{
				Name:      name,
				Address:   addr,
				Category:  cat,
				LatencyMs: lat,
				Online:    ok,
			}
		}(i, p.name, p.addr, p.category, p.isDNS)
	}
	wg.Wait()

	var sumLat, minLat, maxLat float64
	var intlTotal, intlOK int
	var tcp443Open, tcp80Open, dnsOpen, domesticOpen bool

	for _, r := range results {
		if r.Category == "domestic" {
			domesticOpen = r.Online
			continue
		}
		intlTotal++
		if r.Online {
			if intlOK == 0 || r.LatencyMs < minLat {
				minLat = r.LatencyMs
			}
			if r.LatencyMs > maxLat {
				maxLat = r.LatencyMs
			}
			sumLat += r.LatencyMs
			intlOK++
			switch r.Category {
			case "intl_tcp":
				tcp443Open = true
			case "intl_http":
				tcp80Open = true
			case "dns":
				dnsOpen = true
			}
		}
	}

	lossPct := 0.0
	if intlTotal > 0 {
		lossPct = float64(intlTotal-intlOK) / float64(intlTotal) * 100.0
	}
	avgLat := 0.0
	jitter := 0.0
	if intlOK > 0 {
		avgLat = sumLat / float64(intlOK)
		jitter = maxLat - minLat
	}

	status := "optimal"
	iranMode := "GLOBAL_OPEN"
	if intlOK == 0 {
		status = "restricted"
		iranMode = "NATIONAL_INTRANET"
	} else if lossPct > 0 || avgLat > 180 {
		status = "degraded"
		iranMode = "THROTTLED"
	}

	protocols := []protocolStatus{
		{Protocol: "TCP 443 (TLS)", Open: tcp443Open, Detail: map[bool]string{true: "Reachable", false: "Blocked"}[tcp443Open]},
		{Protocol: "TCP 80 (HTTP)", Open: tcp80Open, Detail: map[bool]string{true: "Reachable", false: "Blocked"}[tcp80Open]},
		{Protocol: "UDP 53 (DNS)", Open: dnsOpen, Detail: map[bool]string{true: "Recursive Open", false: "Filtered"}[dnsOpen]},
		{Protocol: "Domestic IR", Open: domesticOpen, Detail: map[bool]string{true: "Online", false: "Unreachable"}[domesticOpen]},
	}

	rx, tx := readLinuxNetBytes()

	c.JSON(http.StatusOK, radarResponse{
		Timestamp:     time.Now().Unix(),
		AvgLatencyMs:  avgLat,
		PacketLossPct: lossPct,
		JitterMs:      jitter,
		Status:        status,
		IranMode:      iranMode,
		RxBytes:       rx,
		TxBytes:       tx,
		Targets:       results,
		Protocols:     protocols,
	})
}

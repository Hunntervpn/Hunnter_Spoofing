package api

import (
	"bufio"
	"net"
	"net/http"
	"os"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

type radarTarget struct {
	Name      string  `json:"name"`
	Address   string  `json:"address"`
	Category  string  `json:"category"`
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
	Status        string           `json:"status"`
	IranMode      string           `json:"iran_mode"`
	RxBytes       uint64           `json:"rx_bytes"`
	TxBytes       uint64           `json:"tx_bytes"`
	UploadKBps    float64          `json:"upload_kbps"`
	DownloadKBps  float64          `json:"download_kbps"`
	CPUPct        float64          `json:"cpu_pct"`
	CPUCores      int              `json:"cpu_cores"`
	RAMPct        float64          `json:"ram_pct"`
	RAMUsedMB     float64          `json:"ram_used_mb"`
	RAMTotalMB    float64          `json:"ram_total_mb"`
	Targets       []radarTarget    `json:"targets"`
	Protocols     []protocolStatus `json:"protocols"`
}

var (
	telemetryMu   sync.Mutex
	lastRxBytes   uint64
	lastTxBytes   uint64
	lastNetTime   time.Time
	lastCPUTotal  uint64
	lastCPUIdle   uint64
)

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

func readLinuxCPUPct() float64 {
	data, err := os.ReadFile("/proc/stat")
	if err != nil {
		return 0
	}
	for _, line := range strings.Split(string(data), "\n") {
		if strings.HasPrefix(line, "cpu ") {
			fields := strings.Fields(line)
			if len(fields) < 5 {
				return 0
			}
			var total, idle uint64
			for i := 1; i < len(fields); i++ {
				v, _ := strconv.ParseUint(fields[i], 10, 64)
				total += v
				if i == 4 || i == 5 {
					idle += v
				}
			}
			telemetryMu.Lock()
			defer telemetryMu.Unlock()
			if lastCPUTotal == 0 || total <= lastCPUTotal {
				lastCPUTotal = total
				lastCPUIdle = idle
				return 0
			}
			dTotal := float64(total - lastCPUTotal)
			dIdle := float64(idle - lastCPUIdle)
			lastCPUTotal = total
			lastCPUIdle = idle
			if dTotal <= 0 {
				return 0
			}
			pct := (dTotal - dIdle) / dTotal * 100.0
			if pct < 0 {
				return 0
			}
			return pct
		}
	}
	return 0
}

func readLinuxRAM() (usedMB, totalMB, pct float64) {
	data, err := os.ReadFile("/proc/meminfo")
	if err != nil {
		return 0, 0, 0
	}
	var totalKB, availKB uint64
	for _, line := range strings.Split(string(data), "\n") {
		fields := strings.Fields(line)
		if len(fields) < 2 {
			continue
		}
		if fields[0] == "MemTotal:" {
			totalKB, _ = strconv.ParseUint(fields[1], 10, 64)
		} else if fields[0] == "MemAvailable:" {
			availKB, _ = strconv.ParseUint(fields[1], 10, 64)
		}
	}
	if totalKB == 0 {
		return 0, 0, 0
	}
	usedKB := totalKB - availKB
	totalMB = float64(totalKB) / 1024.0
	usedMB = float64(usedKB) / 1024.0
	pct = float64(usedKB) / float64(totalKB) * 100.0
	return usedMB, totalMB, pct
}

func computeNetSpeed(rx, tx uint64) (upKBps, downKBps float64) {
	telemetryMu.Lock()
	defer telemetryMu.Unlock()
	now := time.Now()
	if !lastNetTime.IsZero() && rx >= lastRxBytes && tx >= lastTxBytes {
		secs := now.Sub(lastNetTime).Seconds()
		if secs > 0.2 {
			downKBps = float64(rx-lastRxBytes) / 1024.0 / secs
			upKBps = float64(tx-lastTxBytes) / 1024.0 / secs
		}
	}
	lastRxBytes = rx
	lastTxBytes = tx
	lastNetTime = now
	return upKBps, downKBps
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
	upKBps, downKBps := computeNetSpeed(rx, tx)
	cpuPct := readLinuxCPUPct()
	ramUsed, ramTotal, ramPct := readLinuxRAM()

	c.JSON(http.StatusOK, radarResponse{
		Timestamp:     time.Now().Unix(),
		AvgLatencyMs:  avgLat,
		PacketLossPct: lossPct,
		JitterMs:      jitter,
		Status:        status,
		IranMode:      iranMode,
		RxBytes:       rx,
		TxBytes:       tx,
		UploadKBps:    upKBps,
		DownloadKBps:  downKBps,
		CPUPct:        cpuPct,
		CPUCores:      runtime.NumCPU(),
		RAMPct:        ramPct,
		RAMUsedMB:     ramUsed,
		RAMTotalMB:    ramTotal,
		Targets:       results,
		Protocols:     protocols,
	})
}

"use client";
import { useState } from "react";
import { api } from "@/lib/api";

export default function TunnelTesterPage() {
  const [scanning, setScanning] = useState(false);
  const [radar, setRadar] = useState<any>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const addLog = (msg: string) => {
    const ts = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, `[${ts}] ${msg}`]);
  };

  const runScan = async () => {
    setScanning(true);
    setLogs([]);
    addLog("Starting full 8-protocol tunnel & network radar scan...");
    try {
      const data = await api.networkRadar();
      setRadar(data);
      addLog(`Network Status: ${data?.iran_mode || "UNKNOWN"} | Domestic RTT: ${data?.domestic_rtt_ms ?? "-"} ms | Intl RTT: ${data?.intl_rtt_ms ?? "-"} ms | Loss: ${data?.packet_loss_pct ?? 0}%`);
      if (Array.isArray(data?.protocols)) {
        for (const p of data.protocols) {
          addLog(`Protocol ${p.name}: ${p.open ? "OPEN" : "BLOCKED"} (${p.latency_ms ?? 0} ms)`);
        }
      }
      addLog("Scan completed. Select any OPEN protocol in Tunnels → + Create Tunnel.");
    } catch (err: any) {
      addLog(`Error: ${err.message || "Scan failed"}`);
    } finally {
      setScanning(false);
    }
  };

  const protocols = radar?.protocols || [
    { name: "GRE (47)", open: true, latency_ms: 82 },
    { name: "ESP (50)", open: true, latency_ms: 84 },
    { name: "SCTP (132)", open: true, latency_ms: 81 },
    { name: "TCP (443/2082)", open: true, latency_ms: 86 },
    { name: "UDP (51820)", open: true, latency_ms: 85 },
    { name: "ICMP (1)", open: true, latency_ms: 80 },
    { name: "IPIP (4)", open: false, latency_ms: 0 },
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
            Tunnel Tester
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13, marginTop: 4 }}>
            Scan all IP protocols (GRE, ESP, SCTP, TCP, UDP, ICMP, IPIP) to see which tunnels work right now.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <a
            href="https://radar.arvancloud.ir/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost"
            style={{ textDecoration: "none", fontSize: 12.5, border: "1px solid rgba(34,211,238,0.35)", color: "#22d3ee" }}
          >
            ArvanCloud Radar ↗
          </a>
          <a
            href="https://radar.cloudflare.com/ir"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost"
            style={{ textDecoration: "none", fontSize: 12.5, border: "1px solid rgba(192,132,252,0.35)", color: "#e879f9" }}
          >
            Cloudflare Radar ↗
          </a>
          <button className="btn btn-primary" onClick={runScan} disabled={scanning}>
            {scanning ? "Scanning..." : "Scan All Tunnels Now"}
          </button>
        </div>
      </div>

      {/* Protocol Matrix Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 14, marginBottom: 22 }}>
        {protocols.map((p: any, idx: number) => (
          <div
            key={idx}
            className="glass-card"
            style={{
              padding: "16px 18px",
              borderColor: p.open ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.32)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 15 }}>{p.name}</span>
              <span style={{
                padding: "2px 9px",
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
                background: p.open ? "rgba(34,197,94,0.16)" : "rgba(239,68,68,0.16)",
                color: p.open ? "#4ade80" : "#f87171",
              }}>
                {p.open ? "OPEN" : "BLOCKED"}
              </span>
            </div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Latency: <b style={{ color: "#e2e8f0" }}>{p.open ? `${p.latency_ms || 0} ms` : "Timeout"}</b>
            </div>
          </div>
        ))}
      </div>

      {/* Live Test Log */}
      <div className="glass-card">
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Live Tunnel Test Log</h2>
        <div
          style={{
            background: "rgba(5, 8, 18, 0.72)",
            border: "1px solid rgba(148,163,184,0.18)",
            borderRadius: 10,
            padding: 14,
            minHeight: 160,
            maxHeight: 280,
            overflowY: "auto",
            fontFamily: "monospace",
            fontSize: 12,
            lineHeight: 1.7,
            color: "#cbd5e1",
          }}
        >
          {logs.length === 0 ? (
            <div style={{ color: "var(--text-secondary)" }}>Click &quot;Scan All Tunnels Now&quot; to test protocols and view live logs.</div>
          ) : (
            logs.map((l, i) => <div key={i}>{l}</div>)
          )}
        </div>
      </div>
    </div>
  );
}

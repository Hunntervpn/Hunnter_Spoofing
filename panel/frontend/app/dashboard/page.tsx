"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { getBasePath } from "@/lib/basepath";

interface DashInstance {
  id: number;
  name: string;
  mode: string;
  status: string;
  uptime: number;
  error?: string;
}

interface DashData {
  instances: DashInstance[];
  total: number;
  running_count: number;
  stopped_count: number;
  error_count: number;
}

interface SysData {
  hostname: string;
  os: string;
  arch: string;
  cpus: number;
  goroutines: number;
  memory_mb: number;
  go_version: string;
}

interface RadarTarget {
  name: string;
  address: string;
  latency_ms: number;
  online: boolean;
}

interface ProtocolStatus {
  protocol: string;
  open: boolean;
  detail: string;
}

interface RadarData {
  timestamp: number;
  avg_latency_ms: number;
  packet_loss_pct: number;
  jitter_ms: number;
  status: "optimal" | "degraded" | "restricted";
  iran_mode?: "GLOBAL_OPEN" | "THROTTLED" | "NATIONAL_INTRANET";
  rx_bytes: number;
  tx_bytes: number;
  targets: RadarTarget[];
  protocols?: ProtocolStatus[];
}

function formatUptime(seconds: number): string {
  if (seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatBytes(b: number): string {
  if (!b) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let val = b;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(1)} ${units[i]}`;
}

export default function DashboardPage() {
  const [dash, setDash] = useState<DashData | null>(null);
  const [sys, setSys] = useState<SysData | null>(null);
  const [radar, setRadar] = useState<RadarData | null>(null);
  const [latHistory, setLatHistory] = useState<number[]>([28, 31, 29, 34, 30, 27, 32, 29]);
  const basePath = getBasePath();

  const fetchData = async () => {
    try {
      const [d, s] = await Promise.all([api.dashboard(), api.system()]);
      setDash(d);
      setSys(s);
    } catch {}
  };

  const fetchRadar = async () => {
    try {
      const r: RadarData = await api.networkRadar();
      setRadar(r);
      setLatHistory((prev) => [...prev.slice(-19), Math.round(r.avg_latency_ms || 0)]);
    } catch {}
  };

  useEffect(() => {
    fetchData();
    fetchRadar();
    const interval = setInterval(fetchData, 5000);
    const radarInterval = setInterval(fetchRadar, 4000);
    return () => {
      clearInterval(interval);
      clearInterval(radarInterval);
    };
  }, []);

  const handleAction = async (id: number, action: "start" | "stop") => {
    try {
      if (action === "start") await api.instanceStart(id);
      else await api.instanceStop(id);
      setTimeout(fetchData, 800);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const statusColor =
    radar?.status === "restricted"
      ? "#ef4444"
      : radar?.status === "degraded"
      ? "#f59e0b"
      : "#22c55e";

  const statusLabel =
    radar?.status === "restricted"
      ? "RESTRICTED"
      : radar?.status === "degraded"
      ? "DEGRADED"
      : "OPTIMAL";

  const maxLat = Math.max(...latHistory, 50);
  const sparkPoints = latHistory
    .map((v, i) => {
      const x = (i / Math.max(latHistory.length - 1, 1)) * 280;
      const y = 58 - (v / maxLat) * 48;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const blipCoords = [
    { x: 138, y: 62 },
    { x: 65, y: 74 },
    { x: 144, y: 132 },
    { x: 74, y: 142 },
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 4px" }}>Hunnter Spoofing Radar</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: 0 }}>
            Real-time network telemetry, packet-loss monitoring &amp; multi-protocol tunnel control
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => { fetchData(); fetchRadar(); }} style={{ fontSize: 13 }}>
          📡 Scan Now
        </button>
      </div>

      {/* Live Network Radar Panel */}
      <div className="glass-card" style={{ marginBottom: 28 }}>
        <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 28, alignItems: "center" }} className="responsive-grid">
          {/* Animated SVG Radar Scope */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <svg width="200" height="200" viewBox="0 0 200 200">
              <defs>
                <radialGradient id="radarBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(34,211,238,0.18)" />
                  <stop offset="100%" stopColor="rgba(6,10,24,0.85)" />
                </radialGradient>
                <linearGradient id="sweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(34,211,238,0)" />
                  <stop offset="100%" stopColor="rgba(34,211,238,0.55)" />
                </linearGradient>
              </defs>
              <circle cx="100" cy="100" r="94" fill="url(#radarBg)" stroke="rgba(34,211,238,0.35)" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="64" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
              <circle cx="100" cy="100" r="34" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
              <line x1="100" y1="6" x2="100" y2="194" stroke="rgba(148,163,184,0.14)" />
              <line x1="6" y1="100" x2="194" y2="100" stroke="rgba(148,163,184,0.14)" />
              <g className="radar-sweep">
                <path d="M100,100 L100,6 A94,94 0 0,1 182,53 Z" fill="url(#sweepGrad)" />
                <line x1="100" y1="100" x2="100" y2="6" stroke="#22d3ee" strokeWidth="2" />
              </g>
              {(radar?.targets || [
                { name: "Cloudflare", address: "1.1.1.1:443", latency_ms: 28, online: true },
                { name: "Google DNS", address: "8.8.8.8:443", latency_ms: 34, online: true },
                { name: "Quad9", address: "9.9.9.9:443", latency_ms: 41, online: true },
                { name: "CF Alt", address: "1.0.0.1:443", latency_ms: 29, online: true },
              ]).slice(0, 4).map((t, idx) => {
                const pos = blipCoords[idx];
                const col = !t.online ? "#ef4444" : t.latency_ms > 180 ? "#f59e0b" : "#22c55e";
                return (
                  <g key={t.name}>
                    <circle cx={pos.x} cy={pos.y} r="7" fill="none" stroke={col} strokeWidth="1.5" className="radar-ping" />
                    <circle cx={pos.x} cy={pos.y} r="4" fill={col} />
                  </g>
                );
              })}
              <circle cx="100" cy="100" r="4" fill="#22d3ee" />
            </svg>
            <span
              style={{
                marginTop: 8,
                padding: "4px 12px",
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.06em",
                background: `${statusColor}22`,
                color: statusColor,
                border: `1px solid ${statusColor}66`,
              }}
            >
              ● LINK {statusLabel}
            </span>
          </div>

          {/* Live Metrics + Sparkline + Targets */}
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 14, marginBottom: 18 }}>
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase" }}>Avg Latency</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#22d3ee" }}>
                  {radar ? radar.avg_latency_ms.toFixed(1) : "—"} <span style={{ fontSize: 12 }}>ms</span>
                </div>
              </div>
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase" }}>Packet Loss</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: (radar?.packet_loss_pct || 0) > 0 ? "#ef4444" : "#22c55e" }}>
                  {radar ? radar.packet_loss_pct.toFixed(1) : "0.0"}<span style={{ fontSize: 12 }}>%</span>
                </div>
              </div>
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase" }}>Jitter</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#c4b5fd" }}>
                  {radar ? radar.jitter_ms.toFixed(1) : "—"} <span style={{ fontSize: 12 }}>ms</span>
                </div>
              </div>
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase" }}>NIC RX / TX</div>
                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>
                  ↓ {formatBytes(radar?.rx_bytes || 0)}<br />↑ {formatBytes(radar?.tx_bytes || 0)}
                </div>
              </div>
            </div>

            {/* Latency Sparkline */}
            <div style={{ background: "rgba(6, 10, 24, 0.5)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 14px", marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-secondary)", marginBottom: 4 }}>
                <span>Live Latency Waveform (ms)</span>
                <span>Peak: {maxLat} ms</span>
              </div>
              <svg width="100%" height="64" viewBox="0 0 280 64" preserveAspectRatio="none">
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={sparkPoints}
                />
              </svg>
            </div>

            {/* Protocol Accessibility Matrix */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: 10, marginBottom: 14 }}>
              {(radar?.protocols || [
                { protocol: "TCP 443 (TLS)", open: true, detail: "Monitoring..." },
                { protocol: "TCP 80 (HTTP)", open: true, detail: "Monitoring..." },
                { protocol: "UDP 53 (DNS)", open: true, detail: "Monitoring..." },
                { protocol: "Domestic IR", open: true, detail: "Monitoring..." },
              ]).map((p) => (
                <div
                  key={p.protocol}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 10,
                    background: p.open ? "rgba(34,197,94,0.10)" : "rgba(239,68,68,0.14)",
                    border: `1px solid ${p.open ? "rgba(34,197,94,0.32)" : "rgba(239,68,68,0.42)"}`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 12,
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{p.protocol}</span>
                  <span style={{ color: p.open ? "#4ade80" : "#f87171", fontWeight: 700, fontSize: 11 }}>
                    {p.open ? "OPEN" : "BLOCKED"}
                  </span>
                </div>
              ))}
            </div>

            {/* Probe Targets */}
            {radar?.targets && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {radar.targets.map((t) => (
                  <span
                    key={t.name}
                    style={{
                      fontSize: 12,
                      padding: "4px 10px",
                      borderRadius: 8,
                      background: t.online ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.15)",
                      border: `1px solid ${t.online ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.4)"}`,
                      color: t.online ? "#86efac" : "#fca5a5",
                    }}
                  >
                    {t.online ? "●" : "✕"} {t.name}: {t.online ? `${t.latency_ms.toFixed(0)}ms` : "BLOCKED"}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 20, marginBottom: 28 }}>
        <div className="glass-card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: 10 }}>Total Tunnels</div>
          <div style={{ fontSize: 36, fontWeight: 700 }}>{dash?.total || 0}</div>
        </div>
        <div className="glass-card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: 10 }}>🟢 Running</div>
          <div style={{ fontSize: 36, fontWeight: 700, color: "var(--success)" }}>{dash?.running_count || 0}</div>
        </div>
        <div className="glass-card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: 10 }}>🔴 Stopped</div>
          <div style={{ fontSize: 36, fontWeight: 700, color: "var(--text-secondary)" }}>{dash?.stopped_count || 0}</div>
        </div>
        <div className="glass-card" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: 10 }}>💾 Memory</div>
          <div style={{ fontSize: 36, fontWeight: 700 }}>{sys?.memory_mb || 0} <span style={{ fontSize: 16 }}>MB</span></div>
        </div>
      </div>

      {/* Tunnel Instances */}
      {dash && dash.instances && dash.instances.length > 0 && (
        <div className="glass-card" style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Tunnel Instances</h2>
            <Link href={`${basePath}/dashboard/tunnels`} className="btn btn-ghost" style={{ textDecoration: "none", fontSize: 13 }}>
              Manage All →
            </Link>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Name</th>
                <th>Mode</th>
                <th>Uptime</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {dash.instances.map((inst) => (
                <tr key={inst.id}>
                  <td><div className={`status-dot ${inst.status}`} /></td>
                  <td>
                    <Link href={`${basePath}/dashboard/tunnels/edit?id=${inst.id}`} style={{ color: "var(--text-primary)", textDecoration: "none", fontWeight: 500 }}>
                      {inst.name}
                    </Link>
                  </td>
                  <td>
                    <span style={{
                      padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600,
                      background: inst.mode === "local" ? "#6366f120" : "#22c55e20",
                      color: inst.mode === "local" ? "#818cf8" : "#22c55e",
                    }}>{inst.mode.toUpperCase()}</span>
                  </td>
                  <td style={{ fontSize: 13 }}>{formatUptime(inst.uptime)}</td>
                  <td>
                    {inst.status !== "running" ? (
                      <button className="btn btn-success" style={{ padding: "4px 12px", fontSize: 12 }}
                        onClick={() => handleAction(inst.id, "start")}>▶</button>
                    ) : (
                      <button className="btn btn-danger" style={{ padding: "4px 12px", fontSize: 12 }}
                        onClick={() => handleAction(inst.id, "stop")}>⏹</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Empty state */}
      {dash && (!dash.instances || dash.instances.length === 0) && (
        <div className="glass-card" style={{ textAlign: "center", padding: 48, marginBottom: 28 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔗</div>
          <p style={{ color: "var(--text-secondary)", marginBottom: 16 }}>No tunnel instances yet.</p>
          <Link href={`${basePath}/dashboard/tunnels`} className="btn btn-primary" style={{ textDecoration: "none" }}>
            + Create Tunnel
          </Link>
        </div>
      )}

      {/* System Info */}
      {sys && (
        <div className="glass-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 20 }}>System Info</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
            {[
              ["Hostname", sys.hostname],
              ["OS / Arch", `${sys.os} / ${sys.arch}`],
              ["CPUs", sys.cpus],
              ["Goroutines", sys.goroutines],
              ["Go Version", sys.go_version],
            ].map(([label, value]) => (
              <div key={String(label)} style={{ borderLeft: "3px solid var(--accent-cyan)", paddingLeft: 12 }}>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 4 }}>{label}</div>
                <div style={{ fontWeight: 600 }}>{String(value)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

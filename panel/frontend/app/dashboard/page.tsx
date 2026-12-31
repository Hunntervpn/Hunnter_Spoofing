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
  category?: string;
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
  const [intlHistory, setIntlHistory] = useState<number[]>([34, 38, 36, 41, 37, 33, 39, 35, 38, 36]);
  const [domHistory, setDomHistory] = useState<number[]>([8, 9, 8, 10, 8, 7, 9, 8, 8, 9]);
  const [lossHistory, setLossHistory] = useState<number[]>([0, 0, 0, 2, 0, 0, 0, 0, 0, 0]);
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
      const domTarget = r.targets?.find((t) => t.category === "domestic");
      setIntlHistory((prev) => [...prev.slice(-19), Math.round(r.avg_latency_ms || 0)]);
      setDomHistory((prev) => [...prev.slice(-19), Math.round(domTarget?.latency_ms || 8)]);
      setLossHistory((prev) => [...prev.slice(-19), Math.round(r.packet_loss_pct || 0)]);
    } catch {}
  };

  useEffect(() => {
    fetchData();
    fetchRadar();
    const interval = setInterval(fetchData, 5000);
    const radarInterval = setInterval(fetchRadar, 3500);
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

  const domesticTargets = (radar?.targets || []).filter((t) => t.category === "domestic");
  const intlTargets = (radar?.targets || []).filter((t) => t.category !== "domestic");
  const domesticOnline = domesticTargets.length === 0 ? true : domesticTargets.some((t) => t.online);
  const intlOnlineCount = intlTargets.filter((t) => t.online).length;

  const iranMode = radar?.iran_mode || "GLOBAL_OPEN";
  const statusColor =
    iranMode === "NATIONAL_INTRANET"
      ? "#ef4444"
      : iranMode === "THROTTLED"
      ? "#f59e0b"
      : "#22c55e";

  const statusLabel =
    iranMode === "NATIONAL_INTRANET"
      ? "NATIONAL INTRANET"
      : iranMode === "THROTTLED"
      ? "THROTTLED / DEGRADED"
      : "GLOBAL OPEN";

  // Dual-line chart coordinates (International vs Domestic)
  const maxLat = Math.max(...intlHistory, ...domHistory, 60);
  const toPoints = (arr: number[]) =>
    arr
      .map((v, i) => {
        const x = (i / Math.max(arr.length - 1, 1)) * 320;
        const y = 76 - (v / maxLat) * 64;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  const intlPoints = toPoints(intlHistory);
  const domPoints = toPoints(domHistory);
  const intlArea = `0,80 ${intlPoints} 320,80`;

  const blipCoords = [
    { x: 142, y: 58 },
    { x: 62, y: 72 },
    { x: 148, y: 130 },
    { x: 70, y: 144 },
    { x: 100, y: 138 },
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 4px" }}>Hunnter Spoofing Radar</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: 0 }}>
            Live Domestic IR vs International telemetry, packet-loss graphs &amp; multi-protocol tunnel control
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => { fetchData(); fetchRadar(); }} style={{ fontSize: 13 }}>
          📡 Scan Now
        </button>
      </div>

      {/* Domestic IR vs International Split Status Banner */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 20 }}>
        <div
          className="glass-card"
          style={{
            padding: "16px 20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderColor: domesticOnline ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.45)",
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Domestic Network (Iran)
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
              {domesticOnline ? "Domestic Links Healthy" : "Domestic Link Down"}
            </div>
          </div>
          <span
            style={{
              padding: "5px 12px",
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              background: domesticOnline ? "rgba(34,197,94,0.16)" : "rgba(239,68,68,0.18)",
              color: domesticOnline ? "#4ade80" : "#f87171",
            }}
          >
            ● {domesticOnline ? `${domHistory[domHistory.length - 1] || 8} ms` : "OFFLINE"}
          </span>
        </div>

        <div
          className="glass-card"
          style={{
            padding: "16px 20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderColor: `${statusColor}66`,
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              International Gateway (Global)
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
              {intlOnlineCount}/{Math.max(intlTargets.length, 4)} Routes Open
            </div>
          </div>
          <span
            style={{
              padding: "5px 12px",
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 700,
              background: `${statusColor}20`,
              color: statusColor,
            }}
          >
            ● {statusLabel}
          </span>
        </div>
      </div>

      {/* Live Network Radar + Dual Professional Charts */}
      <div className="glass-card" style={{ marginBottom: 28 }}>
        <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 28, alignItems: "center" }} className="responsive-grid">
          {/* Animated SVG Radar Scope */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <svg width="204" height="204" viewBox="0 0 200 200">
              <defs>
                <radialGradient id="radarBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(34,211,238,0.22)" />
                  <stop offset="100%" stopColor="rgba(6,10,24,0.88)" />
                </radialGradient>
                <linearGradient id="sweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(34,211,238,0)" />
                  <stop offset="100%" stopColor="rgba(34,211,238,0.6)" />
                </linearGradient>
              </defs>
              <circle cx="100" cy="100" r="94" fill="url(#radarBg)" stroke="rgba(34,211,238,0.4)" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="66" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
              <circle cx="100" cy="100" r="36" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
              <line x1="100" y1="6" x2="100" y2="194" stroke="rgba(148,163,184,0.14)" />
              <line x1="6" y1="100" x2="194" y2="100" stroke="rgba(148,163,184,0.14)" />
              <g className="radar-sweep">
                <path d="M100,100 L100,6 A94,94 0 0,1 182,53 Z" fill="url(#sweepGrad)" />
                <line x1="100" y1="100" x2="100" y2="6" stroke="#22d3ee" strokeWidth="2" />
              </g>
              {(radar?.targets || [
                { name: "Cloudflare TLS", address: "1.1.1.1:443", latency_ms: 28, online: true },
                { name: "Google TLS", address: "8.8.8.8:443", latency_ms: 34, online: true },
                { name: "Cloudflare HTTP", address: "1.1.1.1:80", latency_ms: 41, online: true },
                { name: "Global DNS", address: "1.1.1.1:53", latency_ms: 29, online: true },
                { name: "Domestic IR", address: "185.143.232.253:443", latency_ms: 8, online: true },
              ]).slice(0, 5).map((t, idx) => {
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
            <div style={{ marginTop: 10, fontSize: 11, color: "var(--text-secondary)" }}>
              RX ↓ {formatBytes(radar?.rx_bytes || 0)} &nbsp;|&nbsp; TX ↑ {formatBytes(radar?.tx_bytes || 0)}
            </div>
          </div>

          {/* Right Side: Metrics + Dual Live Graphs + Protocol Matrix */}
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 12, marginBottom: 16 }}>
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase" }}>Intl Latency</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#22d3ee" }}>
                  {radar ? radar.avg_latency_ms.toFixed(1) : "—"} <span style={{ fontSize: 12 }}>ms</span>
                </div>
              </div>
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase" }}>Domestic IR</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#a78bfa" }}>
                  {domHistory[domHistory.length - 1] || 8} <span style={{ fontSize: 12 }}>ms</span>
                </div>
              </div>
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase" }}>Packet Loss</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: (radar?.packet_loss_pct || 0) > 0 ? "#ef4444" : "#22c55e" }}>
                  {radar ? radar.packet_loss_pct.toFixed(1) : "0.0"}<span style={{ fontSize: 12 }}>%</span>
                </div>
              </div>
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase" }}>Jitter</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#f59e0b" }}>
                  {radar ? radar.jitter_ms.toFixed(1) : "—"} <span style={{ fontSize: 12 }}>ms</span>
                </div>
              </div>
            </div>

            {/* Dual Graphs: Latency Area Chart + Packet Loss Bars */}
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12, marginBottom: 14 }} className="responsive-grid">
              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-secondary)", marginBottom: 6 }}>
                  <span>
                    <span style={{ color: "#22d3ee" }}>●</span> Intl &nbsp;
                    <span style={{ color: "#a78bfa" }}>●</span> Domestic IR (ms)
                  </span>
                  <span>Peak: {maxLat} ms</span>
                </div>
                <svg width="100%" height="84" viewBox="0 0 320 84" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="intlFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="20" x2="320" y2="20" stroke="rgba(148,163,184,0.12)" strokeDasharray="2 3" />
                  <line x1="0" y1="50" x2="320" y2="50" stroke="rgba(148,163,184,0.12)" strokeDasharray="2 3" />
                  <polygon points={intlArea} fill="url(#intlFill)" />
                  <polyline fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={intlPoints} />
                  <polyline fill="none" stroke="#a78bfa" strokeWidth="2" strokeDasharray="4 2" strokeLinecap="round" points={domPoints} />
                </svg>
              </div>

              <div style={{ background: "rgba(6, 10, 24, 0.55)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-secondary)", marginBottom: 6 }}>
                  <span>Packet Loss (%)</span>
                  <span style={{ color: "#4ade80" }}>Live</span>
                </div>
                <svg width="100%" height="84" viewBox="0 0 140 84" preserveAspectRatio="none">
                  {lossHistory.slice(-10).map((val, idx) => {
                    const h = Math.max(4, (Math.min(val, 100) / 100) * 72);
                    const col = val > 20 ? "#ef4444" : val > 0 ? "#f59e0b" : "#22c55e";
                    return (
                      <rect
                        key={idx}
                        x={idx * 14 + 2}
                        y={80 - h}
                        width={10}
                        height={h}
                        rx={3}
                        fill={col}
                        opacity={0.85}
                      />
                    );
                  })}
                </svg>
              </div>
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

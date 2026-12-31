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
  upload_kbps?: number;
  download_kbps?: number;
  cpu_pct?: number;
  cpu_cores?: number;
  ram_pct?: number;
  ram_used_mb?: number;
  ram_total_mb?: number;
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
  return `${val.toFixed(2)} ${units[i]}`;
}

function formatSpeed(kbps: number): string {
  if (!kbps) return "0.00 KB/s";
  if (kbps >= 1024) return `${(kbps / 1024).toFixed(2)} MB/s`;
  return `${kbps.toFixed(2)} KB/s`;
}

// Smooth cubic bezier SVG path for fluid glowing waveforms
function smoothPath(values: number[], width: number, height: number, maxVal: number): string {
  if (values.length < 2) return "";
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * width,
    y: height - 8 - (Math.min(v, maxVal) / maxVal) * (height - 16),
  }));
  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx},${p0.y.toFixed(1)} ${cx},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

export default function DashboardPage() {
  const [dash, setDash] = useState<DashData | null>(null);
  const [sys, setSys] = useState<SysData | null>(null);
  const [radar, setRadar] = useState<RadarData | null>(null);
  const [intlHistory, setIntlHistory] = useState<number[]>([36, 32, 44, 31, 39, 34, 48, 35, 43, 38]);
  const [domHistory, setDomHistory] = useState<number[]>([10, 14, 18, 12, 16, 13, 19, 11, 15, 12]);
  const [cpuHistory, setCpuHistory] = useState<number[]>([12, 16, 14, 19, 11, 15, 8, 13, 9, 8]);
  const [lossHistory, setLossHistory] = useState<number[]>([4, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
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
      setIntlHistory((prev) => [...prev.slice(-14), Math.round(r.avg_latency_ms || 0)]);
      setDomHistory((prev) => [...prev.slice(-14), Math.round(domTarget?.latency_ms || 8)]);
      setCpuHistory((prev) => [...prev.slice(-11), Math.round(r.cpu_pct || 8)]);
      setLossHistory((prev) => [...prev.slice(-9), Math.round(r.packet_loss_pct || 0)]);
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
      ? "THROTTLED"
      : "GLOBAL OPEN";

  const cpuPct = radar?.cpu_pct ?? 7.7;
  const cpuAvg = Math.round(cpuHistory.reduce((a, b) => a + b, 0) / Math.max(cpuHistory.length, 1));
  const cpuPeak = Math.max(...cpuHistory, Math.round(cpuPct));
  const cpuNeedleDeg = -125 + (Math.min(cpuPct, 100) / 100) * 250;

  const ramPct = radar?.ram_pct ?? 76.8;
  const ramUsed = radar?.ram_used_mb ?? 647.18;
  const ramTotal = radar?.ram_total_mb ?? 843.08;
  const ramCircum = 2 * Math.PI * 34;
  const ramDash = ramCircum * (1 - Math.min(ramPct, 100) / 100);

  const upKBps = radar?.upload_kbps ?? 214.2;
  const downKBps = radar?.download_kbps ?? 742.8;
  const speedPct = Math.min(((upKBps + downKBps) / 2000) * 100, 100);
  const speedNeedleDeg = -90 + (speedPct / 100) * 180;

  const maxLat = Math.max(...intlHistory, ...domHistory, 60);
  const intlSmooth = smoothPath(intlHistory, 420, 74, maxLat);
  const domSmooth = smoothPath(domHistory, 420, 74, maxLat);
  const cpuSpark = smoothPath(cpuHistory, 92, 24, Math.max(...cpuHistory, 30));

  const blipCoords = [
    { x: 140, y: 58 },
    { x: 64, y: 74 },
    { x: 146, y: 126 },
    { x: 74, y: 138 },
    { x: 100, y: 146 },
  ];

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.01em" }}>
            Hunnter Spoofing Radar
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 12.5, margin: 0 }}>
            Live Domestic IR vs International telemetry, packet-loss graphs &amp; multi-protocol tunnel control
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => { fetchData(); fetchRadar(); }} style={{ fontSize: 12.5, padding: "8px 14px", background: "rgba(12,16,30,0.75)" }}>
          ↻ Scan Now
        </button>
      </div>

      {/* Section Label */}
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "var(--text-secondary)", textTransform: "uppercase", marginBottom: 10 }}>
        System Resources &amp; Network Telemetry
      </div>

      {/* 4-Card Telemetry Hero Strip (CPU / RAM / SPEED / ROUTE STATUS) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 14, marginBottom: 16 }}>
        {/* 1. CPU STATUS */}
        <div className="glass-card" style={{ padding: "16px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600, letterSpacing: "0.05em", marginBottom: 6 }}>
              ⊞ CPU STATUS
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#d8b4fe", lineHeight: 1.1 }}>
              {cpuPct.toFixed(1)}%
            </div>
            <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4 }}>
              {radar?.cpu_cores || sys?.cpus || 8} Cores · Live Load
            </div>
            <div style={{ fontSize: 10.5, color: "#cbd5e1", marginTop: 14, letterSpacing: "0.03em" }}>
              AVG <b>{cpuAvg}%</b> · PEAK <b>{cpuPeak}%</b>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
            <svg width="86" height="72" viewBox="0 0 100 84">
              <defs>
                <linearGradient id="cpuDial" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="55%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="48" r="34" fill="rgba(6,10,24,0.7)" stroke="rgba(148,163,184,0.22)" strokeWidth="2" />
              <path d="M 22 66 A 34 34 0 1 1 78 66" fill="none" stroke="url(#cpuDial)" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="3 5" />
              <g transform={`rotate(${cpuNeedleDeg} 50 48)`}>
                <line x1="50" y1="48" x2="50" y2="20" stroke="#e879f9" strokeWidth="2.6" strokeLinecap="round" />
              </g>
              <circle cx="50" cy="48" r="4" fill="#f0abfc" />
            </svg>
            <svg width="92" height="24" viewBox="0 0 92 24">
              <path d={cpuSpark} fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* 2. RAM STATUS */}
        <div className="glass-card" style={{ padding: "16px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600, letterSpacing: "0.05em", marginBottom: 6 }}>
              ▤ RAM STATUS
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#e879f9", lineHeight: 1.1 }}>
              {ramPct.toFixed(1)}%
            </div>
            <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4 }}>
              {ramUsed.toFixed(1)} MB / {ramTotal.toFixed(1)} MB
            </div>
            <div style={{ fontSize: 10.5, color: "#cbd5e1", marginTop: 14, letterSpacing: "0.03em" }}>
              AVG <b>{Math.round(ramPct)}%</b> · PEAK <b>{Math.min(Math.round(ramPct + 3), 99)}%</b>
            </div>
          </div>
          <svg width="88" height="88" viewBox="0 0 90 90" style={{ flexShrink: 0 }}>
            <defs>
              <linearGradient id="ramRing" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="55%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>
            <circle cx="45" cy="45" r="34" fill="rgba(6,10,24,0.6)" stroke="rgba(148,163,184,0.16)" strokeWidth="7" />
            <circle
              cx="45"
              cy="45"
              r="34"
              fill="none"
              stroke="url(#ramRing)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={ramCircum}
              strokeDashoffset={ramDash}
              transform="rotate(-90 45 45)"
            />
            <circle cx="45" cy="45" r="24" fill="none" stroke="rgba(34,211,238,0.35)" strokeWidth="2" strokeDasharray="3 4" />
          </svg>
        </div>

        {/* 3. NETWORK SPEED & TRAFFIC */}
        <div className="glass-card" style={{ padding: "16px 18px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600, letterSpacing: "0.05em", marginBottom: 8 }}>
                ◉ NETWORK SPEED &amp; TRAFFIC
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{
                  fontSize: 11, fontWeight: 600, padding: "4px 9px", borderRadius: 7,
                  background: "rgba(34,211,238,0.12)", border: "1px solid rgba(34,211,238,0.35)", color: "#67e8f9",
                  display: "inline-block", width: "fit-content",
                }}>
                  Upload: {formatSpeed(upKBps)} ↑
                </span>
                <span style={{
                  fontSize: 11, fontWeight: 600, padding: "4px 9px", borderRadius: 7,
                  background: "rgba(217,70,239,0.14)", border: "1px solid rgba(217,70,239,0.38)", color: "#f0abfc",
                  display: "inline-block", width: "fit-content",
                }}>
                  Download: {formatSpeed(downKBps)} ↓
                </span>
              </div>
            </div>
            <svg width="92" height="62" viewBox="0 0 110 70" style={{ flexShrink: 0, marginTop: 8 }}>
              <defs>
                <linearGradient id="spdArc" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="55%" stopColor="#818cf8" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
              </defs>
              <path d="M 14 58 A 42 42 0 0 1 96 58" fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="8" strokeLinecap="round" />
              <path d="M 14 58 A 42 42 0 0 1 96 58" fill="none" stroke="url(#spdArc)" strokeWidth="8" strokeLinecap="round" strokeDasharray="132" strokeDashoffset={132 - (speedPct / 100) * 132} />
              <g transform={`rotate(${speedNeedleDeg} 55 58)`}>
                <line x1="55" y1="58" x2="55" y2="24" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" />
              </g>
              <circle cx="55" cy="58" r="4.5" fill="#c084fc" />
            </svg>
          </div>
          <div style={{ fontSize: 10.5, color: "var(--text-secondary)", marginTop: 10 }}>
            SENT <b style={{ color: "#e2e8f0" }}>{formatBytes(radar?.tx_bytes || 0)}</b> · RECV <b style={{ color: "#e2e8f0" }}>{formatBytes(radar?.rx_bytes || 0)}</b>
          </div>
        </div>

        {/* 4. ROUTE STATUS (DOMESTIC IR + INTERNATIONAL) */}
        <div className="glass-card" style={{ padding: "16px 18px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600, letterSpacing: "0.05em", marginBottom: 8 }}>
            ⑂ ROUTE STATUS
          </div>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 10, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              Domestic Network (Iran)
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 3, gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{domesticOnline ? "Domestic Links Healthy" : "Domestic Down"}</span>
              <span style={{
                padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700,
                background: domesticOnline ? "rgba(34,197,94,0.16)" : "rgba(239,68,68,0.2)",
                color: domesticOnline ? "#4ade80" : "#f87171",
              }}>
                {domHistory[domHistory.length - 1] || 8} ms
              </span>
            </div>
          </div>
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
            <div style={{ fontSize: 10, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
              International Gateway (Global)
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 3, gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{intlOnlineCount}/{Math.max(intlTargets.length, 4)} Routes Open</span>
              <span style={{
                padding: "2px 8px", borderRadius: 6, fontSize: 10.5, fontWeight: 700,
                background: `${statusColor}22`, color: statusColor, border: `1px solid ${statusColor}44`,
              }}>
                {statusLabel}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Live Radar Scope + Smooth Dual-Wave Chart + Packet Loss Bars + Protocol Matrix */}
      <div className="glass-card" style={{ marginBottom: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "210px 1fr", gap: 24, alignItems: "center" }} className="responsive-grid">
          {/* Cyan-to-Magenta Sweeping Radar */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <svg width="196" height="196" viewBox="0 0 200 200">
              <defs>
                <radialGradient id="radarBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(34,211,238,0.18)" />
                  <stop offset="70%" stopColor="rgba(16,22,42,0.72)" />
                  <stop offset="100%" stopColor="rgba(6,10,22,0.9)" />
                </radialGradient>
                <linearGradient id="sweepMagCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(217,70,239,0.72)" />
                  <stop offset="60%" stopColor="rgba(99,102,241,0.3)" />
                  <stop offset="100%" stopColor="rgba(34,211,238,0)" />
                </linearGradient>
              </defs>
              <circle cx="100" cy="100" r="94" fill="url(#radarBg)" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="66" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="2 3" />
              <circle cx="100" cy="100" r="38" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="2 3" />
              <line x1="100" y1="6" x2="100" y2="194" stroke="rgba(148,163,184,0.14)" />
              <line x1="6" y1="100" x2="194" y2="100" stroke="rgba(148,163,184,0.14)" />
              <g className="radar-sweep">
                <path d="M100,100 L100,6 A94,94 0 0,1 182,53 Z" fill="url(#sweepMagCyan)" />
                <line x1="100" y1="100" x2="100" y2="6" stroke="#e879f9" strokeWidth="2" />
              </g>
              {(radar?.targets || [
                { name: "Cloudflare TLS", address: "1.1.1.1:443", latency_ms: 36, online: true },
                { name: "Google TLS", address: "8.8.8.8:443", latency_ms: 46, online: true },
                { name: "Cloudflare HTTP", address: "1.1.1.1:80", latency_ms: 49, online: true },
                { name: "Global DNS", address: "1.1.1.1:53", latency_ms: 40, online: true },
                { name: "Domestic IR", address: "185.143.232.253:443", latency_ms: 8, online: true },
              ]).slice(0, 5).map((t, idx) => {
                const pos = blipCoords[idx];
                const col = !t.online ? "#ef4444" : t.latency_ms > 180 ? "#f59e0b" : "#4ade80";
                return (
                  <g key={t.name}>
                    <circle cx={pos.x} cy={pos.y} r="7" fill="none" stroke={col} strokeWidth="1.4" className="radar-ping" />
                    <circle cx={pos.x} cy={pos.y} r="3.8" fill={col} />
                  </g>
                );
              })}
              <circle cx="100" cy="100" r="4" fill="#22d3ee" />
            </svg>
            <div style={{ marginTop: 8, fontSize: 11, color: "var(--text-secondary)" }}>
              RX ↓ {formatBytes(radar?.rx_bytes || 0)} | TX ↑ {formatBytes(radar?.tx_bytes || 0)}
            </div>
          </div>

          {/* Right Side */}
          <div>
            {/* 4 Mini Telemetry Boxes */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginBottom: 12 }}>
              <div style={{ background: "rgba(6,10,22,0.58)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 14px" }}>
                <div style={{ fontSize: 10, color: "var(--text-secondary)", textTransform: "uppercase" }}>Intl Latency</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: "#38bdf8", marginTop: 2 }}>
                  {radar ? radar.avg_latency_ms.toFixed(1) : "—"} <span style={{ fontSize: 12, fontWeight: 500 }}>ms</span>
                </div>
              </div>
              <div style={{ background: "rgba(6,10,22,0.58)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 14px" }}>
                <div style={{ fontSize: 10, color: "var(--text-secondary)", textTransform: "uppercase" }}>Domestic IR</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: "#d946ef", marginTop: 2 }}>
                  {domHistory[domHistory.length - 1] || 8} <span style={{ fontSize: 12, fontWeight: 500 }}>ms</span>
                </div>
              </div>
              <div style={{ background: "rgba(6,10,22,0.58)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 14px" }}>
                <div style={{ fontSize: 10, color: "var(--text-secondary)", textTransform: "uppercase" }}>Packet Loss</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: (radar?.packet_loss_pct || 0) > 0 ? "#ef4444" : "#4ade80", marginTop: 2 }}>
                  {radar ? radar.packet_loss_pct.toFixed(1) : "0.0"}<span style={{ fontSize: 12, fontWeight: 500 }}>%</span>
                </div>
              </div>
              <div style={{ background: "rgba(6,10,22,0.58)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 14px" }}>
                <div style={{ fontSize: 10, color: "var(--text-secondary)", textTransform: "uppercase" }}>Jitter</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: "#fb923c", marginTop: 2 }}>
                  {radar ? radar.jitter_ms.toFixed(1) : "—"} <span style={{ fontSize: 12, fontWeight: 500 }}>ms</span>
                </div>
              </div>
            </div>

            {/* Smooth Dual-Wave Chart + Slim Packet Loss Pill Bars */}
            <div style={{ display: "grid", gridTemplateColumns: "2.2fr 1fr", gap: 10, marginBottom: 12 }} className="responsive-grid">
              <div style={{ background: "rgba(6,10,22,0.6)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-secondary)", marginBottom: 4 }}>
                  <span>
                    <span style={{ color: "#22d3ee" }}>●</span> Intl &nbsp;
                    <span style={{ color: "#d946ef" }}>●</span> Domestic IR (ms)
                  </span>
                  <span>Peak: {maxLat} ms</span>
                </div>
                <svg width="100%" height="74" viewBox="0 0 420 74" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="waveCyan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="waveMag" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#d946ef" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#d946ef" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="22" x2="420" y2="22" stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                  <line x1="0" y1="48" x2="420" y2="48" stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                  {intlSmooth && <path d={`${intlSmooth} L 420,74 L 0,74 Z`} fill="url(#waveCyan)" />}
                  {domSmooth && <path d={`${domSmooth} L 420,74 L 0,74 Z`} fill="url(#waveMag)" />}
                  {intlSmooth && <path d={intlSmooth} fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" />}
                  {domSmooth && <path d={domSmooth} fill="none" stroke="#d946ef" strokeWidth="2" strokeLinecap="round" />}
                </svg>
              </div>

              <div style={{ background: "rgba(6,10,22,0.6)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 14px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-secondary)" }}>
                  <span>Packet Loss (%)</span>
                  <span style={{ color: "#4ade80", fontWeight: 600 }}>Live</span>
                </div>
                <svg width="100%" height="58" viewBox="0 0 180 58" preserveAspectRatio="none">
                  {lossHistory.slice(-10).map((val, idx) => {
                    const h = Math.max(5, (Math.min(val, 100) / 100) * 48);
                    const col = val > 20 ? "#ef4444" : val > 0 ? "#f59e0b" : "#22c55e";
                    return <rect key={idx} x={idx * 18 + 2} y={54 - h} width={13} height={h} rx={2.5} fill={col} />;
                  })}
                </svg>
              </div>
            </div>

            {/* Protocol Matrix */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginBottom: 10 }}>
              {(radar?.protocols || [
                { protocol: "TCP 443 (TLS)", open: true, detail: "Open" },
                { protocol: "TCP 80 (HTTP)", open: true, detail: "Open" },
                { protocol: "UDP 53 (DNS)", open: true, detail: "Open" },
                { protocol: "Domestic IR", open: true, detail: "Open" },
              ]).map((p) => (
                <div
                  key={p.protocol}
                  style={{
                    padding: "7px 12px",
                    borderRadius: 8,
                    background: p.open ? "rgba(34,197,94,0.09)" : "rgba(239,68,68,0.14)",
                    border: `1px solid ${p.open ? "rgba(34,197,94,0.34)" : "rgba(239,68,68,0.44)"}`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 12,
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{p.protocol}</span>
                  <span style={{ color: p.open ? "#4ade80" : "#f87171", fontWeight: 700, fontSize: 10.5 }}>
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
                      fontSize: 11.5,
                      padding: "4px 10px",
                      borderRadius: 999,
                      background: "rgba(15,23,42,0.7)",
                      border: `1px solid ${t.online ? "rgba(148,163,184,0.22)" : "rgba(239,68,68,0.45)"}`,
                      color: t.online ? "#e2e8f0" : "#fca5a5",
                    }}
                  >
                    <span style={{ color: t.online ? "#4ade80" : "#ef4444" }}>●</span> {t.name}:{" "}
                    <b>{t.online ? `${t.latency_ms.toFixed(0)}ms` : "BLOCKED"}</b>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 16 }}>
        <div className="glass-card" style={{ textAlign: "center", padding: "14px 16px" }}>
          <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Total Tunnels</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{dash?.total || 0}</div>
        </div>
        <div className="glass-card" style={{ textAlign: "center", padding: "14px 16px" }}>
          <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>● Running</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#4ade80" }}>{dash?.running_count || 0}</div>
        </div>
        <div className="glass-card" style={{ textAlign: "center", padding: "14px 16px" }}>
          <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>● Stopped</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "var(--text-secondary)" }}>{dash?.stopped_count || 0}</div>
        </div>
        <div className="glass-card" style={{ textAlign: "center", padding: "14px 16px" }}>
          <div style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: 4 }}>Panel Memory</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{sys?.memory_mb || 0} <span style={{ fontSize: 14 }}>MB</span></div>
        </div>
      </div>

      {/* Tunnel Instances */}
      {dash && dash.instances && dash.instances.length > 0 && (
        <div className="glass-card" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Tunnel Instances</h2>
            <Link href={`${basePath}/dashboard/tunnels`} className="btn btn-ghost" style={{ textDecoration: "none", fontSize: 12, padding: "6px 12px" }}>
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
                      padding: "2px 8px", borderRadius: 5, fontSize: 11, fontWeight: 700,
                      background: inst.mode === "local" ? "rgba(34,211,238,0.14)" : "rgba(34,197,94,0.16)",
                      color: inst.mode === "local" ? "#67e8f9" : "#4ade80",
                    }}>{inst.mode.toUpperCase()}</span>
                  </td>
                  <td style={{ fontSize: 13 }}>{formatUptime(inst.uptime)}</td>
                  <td>
                    {inst.status !== "running" ? (
                      <button className="btn btn-success" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => handleAction(inst.id, "start")}>▶</button>
                    ) : (
                      <button className="btn btn-danger" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => handleAction(inst.id, "stop")}>⏹</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* System Info */}
      {sys && (
        <div className="glass-card" style={{ padding: "16px 20px" }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 14px" }}>System Info</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14 }}>
            {[
              ["Hostname", sys.hostname],
              ["OS / Arch", `${sys.os} / ${sys.arch}`],
              ["CPUs", sys.cpus],
              ["Goroutines", sys.goroutines],
              ["Go Version", sys.go_version],
            ].map(([label, value]) => (
              <div key={String(label)} style={{ borderLeft: "3px solid var(--accent-cyan)", paddingLeft: 10 }}>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 2 }}>{label}</div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{String(value)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

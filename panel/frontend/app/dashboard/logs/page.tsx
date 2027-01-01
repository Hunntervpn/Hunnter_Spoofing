"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

export default function LogsPage() {
  const [logs, setLogs] = useState<string[]>([]);
  const [connected, setConnected] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [debugging, setDebugging] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const appendLog = (line: string) => {
    setLogs((prev) => [...prev.slice(-499), line]);
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    const parts = window.location.pathname.split("/").filter(Boolean);
    const base = parts.length > 0 && parts[0] !== "dashboard" ? "/" + parts[0] : "";
    const wsUrl = `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}${base}/api/tunnel/logs?token=${token}`;

    const connect = () => {
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;
        ws.onopen = () => setConnected(true);
        ws.onclose = () => {
          setConnected(false);
        };
        ws.onmessage = (e) => appendLog(e.data);
      } catch {
        setConnected(false);
      }
    };

    connect();
    return () => wsRef.current?.close();
  }, []);

  useEffect(() => {
    if (autoScroll) logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs, autoScroll]);

  const runAutoDebug = async () => {
    setDebugging(true);
    const ts = new Date().toLocaleTimeString();
    appendLog(`[${ts}] [AUTO-DEBUG] Running automated network & tunnel diagnostics...`);
    try {
      const [radar, instances] = await Promise.all([
        api.networkRadar().catch(() => null),
        api.listInstances().catch(() => []),
      ]);
      if (radar) {
        appendLog(`[${ts}] [RADAR] Mode=${radar.iran_mode || "OK"} | Domestic=${radar.domestic_rtt_ms ?? "-"}ms | Intl=${radar.intl_rtt_ms ?? "-"}ms | Loss=${radar.packet_loss_pct ?? 0}% | CPU=${radar.cpu_percent ?? 0}%`);
        if ((radar.packet_loss_pct || 0) > 15) {
          appendLog(`[${ts}] [WARN] High packet loss detected (${radar.packet_loss_pct}%). Recommend enabling dup_packets=2 or switching to GRE/TCP.`);
        } else {
          appendLog(`[${ts}] [OK] Network stability is healthy.`);
        }
      }
      const list = Array.isArray(instances) ? instances : [];
      appendLog(`[${ts}] [TUNNELS] Found ${list.length} configured tunnel(s).`);
      for (const inst of list) {
        appendLog(`[${ts}] [TUNNEL] #${inst.id} "${inst.name}" (${inst.send_transport}/${inst.recv_transport}) -> status=${inst.status || "idle"}${inst.status_error ? " ERROR: " + inst.status_error : ""}`);
      }
      appendLog(`[${ts}] [AUTO-DEBUG] Diagnostics complete.`);
    } catch (err: any) {
      appendLog(`[${ts}] [ERROR] Auto-debug failed: ${err.message}`);
    } finally {
      setDebugging(false);
    }
  };

  const classifyLine = (line: string) => {
    if (line.includes("ERROR") || line.includes("error") || line.includes("FATAL")) return "log-error";
    if (line.includes("WARN") || line.includes("warn")) return "log-warn";
    if (line.includes("[") && line.includes("]")) return "log-info";
    return "";
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>
          Logs &amp; Auto-Debug
          <span style={{
            marginLeft: 12, fontSize: 12, padding: "4px 10px", borderRadius: 6,
            background: connected ? "#22c55e20" : "#f59e0b20",
            color: connected ? "#22c55e" : "#fbbf24",
          }}>
            {connected ? "● Live Stream" : "● Ready"}
          </span>
        </h1>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button className="btn btn-primary" onClick={runAutoDebug} disabled={debugging}>
            {debugging ? "Debugging..." : "Run Auto-Debug"}
          </button>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)" }}>
            <label className="toggle">
              <input type="checkbox" checked={autoScroll} onChange={() => setAutoScroll(!autoScroll)} />
              <div className="slider" />
            </label>
            Auto-scroll
          </label>
          <button className="btn btn-ghost" onClick={() => setLogs([])}>Clear</button>
        </div>
      </div>

      <div className="log-viewer">
        {logs.length === 0 && (
          <div style={{ color: "var(--text-secondary)", textAlign: "center", paddingTop: 40 }}>
            Click &quot;Run Auto-Debug&quot; to diagnose tunnels, latency, and packet loss, or wait for live stream logs.
          </div>
        )}
        {logs.map((line, i) => (
          <div key={i} className={classifyLine(line)}>{line}</div>
        ))}
        <div ref={logEndRef} />
      </div>
    </div>
  );
}

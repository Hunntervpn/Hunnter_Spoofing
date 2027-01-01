"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { getBasePath } from "@/lib/basepath";

interface Instance {
  id: number;
  name: string;
  mode: string;
  status: string;
  uptime: number;
  status_error?: string;
  send_transport: string;
  recv_transport: string;
  remote_addr?: string;
  client_ip?: string;
}

function formatUptime(seconds: number): string {
  if (seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function TunnelsPage() {
  const [instances, setInstances] = useState<Instance[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newMode, setNewMode] = useState("local");
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const basePath = getBasePath();

  const fetchInstances = async () => {
    try {
      const data = await api.listInstances();
      setInstances(data);
    } catch { }
    setLoading(false);
  };

  useEffect(() => {
    fetchInstances();
    const interval = setInterval(fetchInstances, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      await api.createInstance({ name: newName, mode: newMode });
      setShowCreate(false);
      setNewName("");
      fetchInstances();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleAction = async (id: number, action: "start" | "stop" | "restart") => {
    setActionLoading(id);
    try {
      if (action === "start") await api.instanceStart(id);
      else if (action === "stop") await api.instanceStop(id);
      else await api.instanceRestart(id);
      setTimeout(fetchInstances, 800);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete tunnel "${name}"? This cannot be undone.`)) return;
    try {
      await api.deleteInstance(id);
      fetchInstances();
    } catch (e: any) {
      alert(e.message);
    }
  };

  if (loading) return <div style={{ color: "var(--text-secondary)" }}>Loading...</div>;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700 }}>🔗 Tunnels</h1>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          + New Tunnel
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 20 }}>Create Tunnel</h2>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: 13, color: "var(--text-secondary)", marginBottom: 4 }}>Name</label>
              <input className="input" value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. DE Server" autoFocus />
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", fontSize: 13, color: "var(--text-secondary)", marginBottom: 4 }}>Mode</label>
              <select className="input" value={newMode} onChange={e => setNewMode(e.target.value)}>
                <option value="local">Local (Client)</option>
                <option value="remote">Remote (Server)</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleCreate}>Create</button>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {instances.length === 0 && (
        <div className="glass-card" style={{ textAlign: "center", padding: 64 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔗</div>
          <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>No Tunnels Yet</h3>
          <p style={{ color: "var(--text-secondary)", marginBottom: 20 }}>Create your first tunnel instance to get started.</p>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ Create Tunnel</button>
        </div>
      )}

      {/* Instance Cards */}
      <div style={{ display: "grid", gap: 16 }}>
        {instances.map(inst => (
          <div key={inst.id} className="glass-card instance-card" style={{ padding: "20px 24px" }}>
            {/* Left */}
            <div style={{ display: "flex", alignItems: "center", gap: 16, flex: 1 }}>
              <div className={`status-dot ${inst.status}`} />
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <Link href={`${basePath}/dashboard/tunnels/edit?id=${inst.id}`} style={{ fontSize: 16, fontWeight: 600, color: "var(--text-primary)", textDecoration: "none" }}>
                    {inst.name}
                  </Link>
                  <span style={{
                    padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600,
                    background: inst.mode === "local" ? "#6366f120" : "#22c55e20",
                    color: inst.mode === "local" ? "#818cf8" : "#22c55e",
                  }}>
                    {inst.mode.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <span>Send: {inst.send_transport}</span>
                  <span>Recv: {inst.recv_transport}</span>
                  {inst.remote_addr && <span>Remote: {inst.remote_addr}</span>}
                  {inst.client_ip && <span>Client: {inst.client_ip}</span>}
                  {inst.status === "running" && <span style={{ color: "var(--success)" }}>⏱ {formatUptime(inst.uptime)}</span>}
                </div>
                {inst.status_error && (
                  <div style={{ fontSize: 12, color: "var(--danger)", marginTop: 4 }}>{inst.status_error}</div>
                )}
              </div>
            </div>

            {/* Right */}
            <div className="instance-actions" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {inst.status !== "running" ? (
                <button className="btn btn-success" style={{ padding: "7px 14px", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6 }}
                  onClick={() => handleAction(inst.id, "start")} disabled={actionLoading === inst.id}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4" /></svg>
                  Start
                </button>
              ) : (
                <>
                  <button className="btn btn-danger" style={{ padding: "7px 14px", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6 }}
                    onClick={() => handleAction(inst.id, "stop")} disabled={actionLoading === inst.id}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>
                    Stop
                  </button>
                  <button className="btn btn-ghost" style={{ padding: "7px 13px", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid rgba(34,211,238,0.35)", color: "#22d3ee" }}
                    onClick={() => handleAction(inst.id, "restart")} disabled={actionLoading === inst.id}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                    </svg>
                    Restart
                  </button>
                </>
              )}
              <Link href={`${basePath}/dashboard/tunnels/edit?id=${inst.id}`} className="btn btn-ghost" style={{ padding: "7px 14px", fontSize: 13, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid rgba(148,163,184,0.28)" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                Config
              </Link>
              <button className="btn btn-ghost" style={{ padding: "7px 13px", fontSize: 13, color: "#f87171", border: "1px solid rgba(239,68,68,0.35)", background: "rgba(239,68,68,0.1)", display: "inline-flex", alignItems: "center", gap: 6 }}
                onClick={() => handleDelete(inst.id, inst.name)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

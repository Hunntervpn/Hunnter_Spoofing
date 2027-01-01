"use client";
import { useEffect, useState } from "react";
import { api, setToken } from "@/lib/api";

export default function SettingsPage() {
  // Password
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirm, setConfirm] = useState("");

  // Domain & HTTPS
  const [domain, setDomain] = useState("");
  const [sslCert, setSslCert] = useState("");
  const [sslKey, setSslKey] = useState("");
  const [sslCertPem, setSslCertPem] = useState("");
  const [sslKeyPem, setSslKeyPem] = useState("");
  const [version, setVersion] = useState("v3.2.2");

  // Online Update
  const [updateInfo, setUpdateInfo] = useState<any>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [applyingUpdate, setApplyingUpdate] = useState(false);

  // Feedback
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.getPanelSettings().then((d: any) => {
      if (d) {
        setDomain(d.domain || "");
        setSslCert(d.ssl_cert || "");
        setSslKey(d.ssl_key || "");
        if (d.version) setVersion(d.version);
      }
    }).catch(() => {});
  }, []);

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await api.savePanelSettings({
        domain,
        ssl_cert: sslCert,
        ssl_key: sslKey,
        ssl_cert_pem: sslCertPem || undefined,
        ssl_key_pem: sslKeyPem || undefined,
      });
      if (res.ssl_cert) setSslCert(res.ssl_cert);
      if (res.ssl_key) setSslKey(res.ssl_key);
      setSslCertPem("");
      setSslKeyPem("");
      setSuccess(res.message || "Domain & HTTPS settings saved!");
    } catch (err: any) {
      setError(err.message || "Failed to save domain settings");
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await api.restoreBackup(file);
      setSuccess(res.message || "Backup restored! Panel is restarting...");
    } catch (err: any) {
      setError(err.message || "Restore failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCheckUpdate = async () => {
    setError("");
    setCheckingUpdate(true);
    try {
      const res = await api.checkUpdate();
      setUpdateInfo(res);
    } catch (err: any) {
      setError(err.message || "Failed to check updates");
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleApplyUpdate = async () => {
    setError("");
    setSuccess("");
    setApplyingUpdate(true);
    try {
      const res = await api.applyUpdate();
      setSuccess(res.message || "Panel updated! Reloading in a few seconds...");
    } catch (err: any) {
      setError(err.message || "Update failed");
    } finally {
      setApplyingUpdate(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (newPass !== confirm) {
      setError("Passwords do not match");
      return;
    }
    if (newPass.length < 4) {
      setError("Password must be at least 4 characters");
      return;
    }
    setLoading(true);
    try {
      const data = await api.changePassword(oldPass, newPass);
      if (data.token) setToken(data.token);
      setSuccess("Password changed successfully!");
      setOldPass("");
      setNewPass("");
      setConfirm("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>Settings &amp; System</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13, marginTop: 4 }}>
            Domain / HTTPS SSL, 1-Click Backup &amp; Restore, and Online GitHub Updates
          </p>
        </div>
        <span style={{ padding: "6px 14px", borderRadius: 999, background: "rgba(34,211,238,0.14)", border: "1px solid rgba(34,211,238,0.38)", color: "#22d3ee", fontSize: 12, fontWeight: 600 }}>
          Hunnter Spoofing {version}
        </span>
      </div>

      {error && (
        <div style={{ background: "#ef444420", border: "1px solid #ef4444", borderRadius: 10, padding: "12px 16px", marginBottom: 20, color: "#fca5a5", fontSize: 13 }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ background: "#22c55e20", border: "1px solid #22c55e", borderRadius: 10, padding: "12px 16px", marginBottom: 20, color: "#86efac", fontSize: 13 }}>
          {success}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 20 }}>
        {/* 1. Domain & HTTPS SSL */}
        <div className="glass-card">
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>🌐 Domain &amp; HTTPS (SSL)</h2>
          <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 18 }}>
            Configure your domain and SSL certificate/key (file path or paste PEM directly).
          </p>
          <form onSubmit={handleSaveDomain} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-secondary)", marginBottom: 5 }}>Panel Domain (optional)</label>
              <input className="input" type="text" placeholder="panel.example.com" value={domain} onChange={(e) => setDomain(e.target.value)} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-secondary)", marginBottom: 5 }}>SSL Certificate Path (fullchain.pem)</label>
              <input className="input" type="text" placeholder="/etc/spoof-panel/ssl/cert.pem" value={sslCert} onChange={(e) => setSslCert(e.target.value)} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-secondary)", marginBottom: 5 }}>SSL Private Key Path (privkey.pem)</label>
              <input className="input" type="text" placeholder="/etc/spoof-panel/ssl/key.pem" value={sslKey} onChange={(e) => setSslKey(e.target.value)} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-secondary)", marginBottom: 5 }}>Or Paste SSL Certificate PEM</label>
              <textarea className="input" rows={3} placeholder="-----BEGIN CERTIFICATE-----" value={sslCertPem} onChange={(e) => setSslCertPem(e.target.value)} style={{ fontFamily: "monospace", fontSize: 11 }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-secondary)", marginBottom: 5 }}>Or Paste SSL Private Key PEM</label>
              <textarea className="input" rows={3} placeholder="-----BEGIN PRIVATE KEY-----" value={sslKeyPem} onChange={(e) => setSslKeyPem(e.target.value)} style={{ fontFamily: "monospace", fontSize: 11 }} />
            </div>
            <button className="btn btn-primary" type="submit" disabled={loading} style={{ marginTop: 4 }}>
              {loading ? "Saving..." : "Save Domain & HTTPS"}
            </button>
          </form>
        </div>

        {/* 2. Backup & Restore + Online Auto-Update */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="glass-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>💾 Backup &amp; Restore</h2>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 16 }}>
              Export all tunnels and panel settings into one file, or restore onto a new server with 1 click.
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <a
                href={api.backupDownloadUrl()}
                className="btn btn-primary"
                style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 8 }}
              >
                ⬇ Download Backup (.db)
              </a>
              <label
                className="btn"
                style={{
                  cursor: "pointer",
                  background: "rgba(34,211,238,0.14)",
                  border: "1px solid rgba(34,211,238,0.4)",
                  color: "#e2e8f0",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                ⬆ Restore Backup (.db)
                <input type="file" accept=".db" onChange={handleRestore} style={{ display: "none" }} />
              </label>
            </div>
          </div>

          <div className="glass-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>🚀 Online Updates (GitHub)</h2>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 16 }}>
              Check for new Hunnter Spoofing releases directly from GitHub and upgrade with 1 click.
            </p>
            <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <button className="btn btn-primary" type="button" onClick={handleCheckUpdate} disabled={checkingUpdate}>
                {checkingUpdate ? "Checking..." : "Check for Updates"}
              </button>
              {updateInfo?.update_available && (
                <button
                  className="btn"
                  type="button"
                  onClick={handleApplyUpdate}
                  disabled={applyingUpdate}
                  style={{ background: "linear-gradient(90deg,#22c55e,#10b981)", color: "#fff", fontWeight: 600 }}
                >
                  {applyingUpdate ? "Updating..." : `Install ${updateInfo.latest} Now`}
                </button>
              )}
            </div>
            {updateInfo && (
              <div style={{ marginTop: 14, padding: "10px 14px", borderRadius: 8, background: "rgba(15,23,42,0.55)", border: "1px solid rgba(148,163,184,0.2)", fontSize: 12.5 }}>
                <div>Current: <b>{updateInfo.current}</b> | Latest: <b style={{ color: "#22d3ee" }}>{updateInfo.latest}</b></div>
                <div style={{ marginTop: 4, color: updateInfo.update_available ? "#4ade80" : "#94a3b8" }}>
                  {updateInfo.update_available ? "✨ New update available!" : "✅ You are running the latest version."}
                </div>
              </div>
            )}
          </div>

          {/* 3. Change Password */}
          <div className="glass-card">
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>🔑 Change Admin Password</h2>
            <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input className="input" type="password" placeholder="Current Password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} required />
              <input className="input" type="password" placeholder="New Password" value={newPass} onChange={(e) => setNewPass(e.target.value)} required />
              <input className="input" type="password" placeholder="Confirm New Password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {loading ? "Updating..." : "Update Password"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

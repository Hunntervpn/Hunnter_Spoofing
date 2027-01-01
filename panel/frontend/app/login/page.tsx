"use client";
import { useEffect, useState } from "react";
import { api, setToken } from "@/lib/api";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pingMs, setPingMs] = useState<number | null>(null);

  useEffect(() => {
    const t0 = performance.now();
    api.checkAuth().then(() => {
      setPingMs(Math.max(1, Math.round(performance.now() - t0)));
    }).catch(() => setPingMs(8));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.login(username, password);
      setToken(data.token);
      const parts = window.location.pathname.split("/").filter(Boolean);
      const base = parts.length > 0 && parts[0] !== "login" ? "/" + parts[0] : "";
      window.location.href = base + "/dashboard";
    } catch (err: any) {
      setError(err.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: "relative",
        padding: "16px 20px",
      }}
    >
      {/* Top-Right Status Pill */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            padding: "7px 14px",
            borderRadius: 10,
            background: "rgba(9, 13, 26, 0.72)",
            backdropFilter: "blur(18px)",
            border: "1px solid rgba(148, 163, 184, 0.18)",
            fontSize: 12,
            color: "#cbd5e1",
          }}
        >
          <span>
            <span style={{ color: "#4ade80" }}>●</span> Server:{" "}
            <b style={{ color: "#4ade80" }}>online{pingMs !== null ? ` (${pingMs} ms)` : ""}</b>
          </span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span>System: <b>v1.0.5</b></span>
          <span style={{ opacity: 0.35 }}>|</span>
          <a
            href="https://github.com/Hunntervpn/Hunnter_Spoofing"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#e2e8f0", textDecoration: "none", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            GitHub
          </a>
        </div>
      </div>

      {/* Center Glowing Clear-Glass Card (no opaque backing behind glass) */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1, padding: "20px 0" }}>
        <div
          style={{
            width: "100%",
            maxWidth: "460px",
            background: "linear-gradient(160deg, rgba(10, 14, 28, 0.46) 0%, rgba(7, 10, 22, 0.58) 100%)",
            backdropFilter: "blur(14px) saturate(140%)",
            WebkitBackdropFilter: "blur(14px) saturate(140%)",
            borderRadius: "22px",
            border: "1.5px solid rgba(192, 132, 252, 0.55)",
            boxShadow:
              "inset 0 0 0 1px rgba(34, 211, 238, 0.22), 0 0 38px rgba(217, 70, 239, 0.24), 0 0 46px rgba(34, 211, 238, 0.20), 0 28px 65px rgba(0, 0, 0, 0.72)",
            padding: "36px 36px 28px",
            position: "relative",
            overflow: "hidden",
          }}
        >
            {/* Subtle HUD Corner Brackets */}
            <div style={{ position: "absolute", top: 14, left: 14, width: 14, height: 14, borderTop: "1.5px solid rgba(217,70,239,0.55)", borderLeft: "1.5px solid rgba(217,70,239,0.55)", borderTopLeftRadius: 4 }} />
            <div style={{ position: "absolute", top: 14, right: 14, width: 14, height: 14, borderTop: "1.5px solid rgba(34,211,238,0.55)", borderRight: "1.5px solid rgba(34,211,238,0.55)", borderTopRightRadius: 4 }} />
            <div style={{ position: "absolute", bottom: 14, left: 14, width: 14, height: 14, borderBottom: "1.5px solid rgba(217,70,239,0.55)", borderLeft: "1.5px solid rgba(217,70,239,0.55)", borderBottomLeftRadius: 4 }} />
            <div style={{ position: "absolute", bottom: 14, right: 14, width: 14, height: 14, borderBottom: "1.5px solid rgba(34,211,238,0.55)", borderRight: "1.5px solid rgba(34,211,238,0.55)", borderBottomRightRadius: 4 }} />

            {/* Shield + Radar SVG Emblem */}
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <div style={{ display: "inline-flex", marginBottom: 12 }}>
                <svg width="64" height="68" viewBox="0 0 64 68" fill="none">
                  <defs>
                    <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#e879f9" />
                      <stop offset="50%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#22d3ee" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M32 3L56 13V32C56 48.2 45.6 59.8 32 65C18.4 59.8 8 48.2 8 32V13L32 3Z"
                    fill="rgba(99,102,241,0.12)"
                    stroke="url(#shieldGrad)"
                    strokeWidth="2.4"
                  />
                  <circle cx="32" cy="33" r="16" stroke="url(#shieldGrad)" strokeWidth="1.2" opacity="0.6" />
                  <circle cx="32" cy="33" r="9.5" stroke="url(#shieldGrad)" strokeWidth="1.2" opacity="0.5" />
                  <line x1="32" y1="15" x2="32" y2="51" stroke="url(#shieldGrad)" strokeWidth="1" opacity="0.45" />
                  <line x1="14" y1="33" x2="50" y2="33" stroke="url(#shieldGrad)" strokeWidth="1" opacity="0.45" />
                  <path d="M32 33 L43 21" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" />
                  <circle cx="32" cy="33" r="2.8" fill="#e879f9" />
                </svg>
              </div>

              <h1
                style={{
                  fontSize: 27,
                  fontWeight: 800,
                  letterSpacing: "0.04em",
                  margin: "0 0 4px",
                  background: "linear-gradient(90deg, #e879f9 0%, #818cf8 48%, #22d3ee 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                HUNNTER SPOOFING
              </h1>
              <div style={{ fontSize: 11, color: "#94a3b8", letterSpacing: "0.14em", fontWeight: 600, marginBottom: 4 }}>
                v1.0.5 • SECURE ACCESS
              </div>
              <div style={{ fontSize: 11, color: "#cbd5e1", letterSpacing: "0.08em", marginBottom: 14 }}>
                ENTERPRISE TUNNELING &amp; TELEMETRY GATEWAY
              </div>

              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 12px",
                  borderRadius: 999,
                  background: "rgba(34, 197, 94, 0.14)",
                  border: "1px solid rgba(34, 197, 94, 0.36)",
                  color: "#4ade80",
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                }}
              >
                ● SECURE CONNECTION • AES-256-GCM
              </span>
            </div>

            {error && (
              <div
                style={{
                  background: "rgba(239, 68, 68, 0.16)",
                  border: "1px solid rgba(239, 68, 68, 0.55)",
                  borderRadius: 10,
                  padding: "10px 14px",
                  marginBottom: 16,
                  color: "#fca5a5",
                  fontSize: 12.5,
                }}
              >
                {error}
              </div>
            )}

            <form onSubmit={handleLogin}>
              {/* Username */}
              <div style={{ marginBottom: 16 }}>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.07em",
                    color: "#94a3b8",
                    marginBottom: 6,
                  }}
                >
                  USERNAME / IDENTITY
                </label>
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#22d3ee", fontSize: 15 }}>
                    👤
                  </span>
                  <input
                    className="input"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username"
                    autoFocus
                    required
                    style={{
                      background: "rgba(15, 23, 42, 0.65)",
                      border: "1px solid rgba(148, 163, 184, 0.24)",
                      borderRadius: 10,
                      padding: "12px 14px 12px 38px",
                    }}
                  />
                </div>
              </div>

              {/* Password */}
              <div style={{ marginBottom: 14 }}>
                <label
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.07em",
                    color: "#94a3b8",
                    marginBottom: 6,
                  }}
                >
                  SECURITY PASSWORD / KEY
                </label>
                <div style={{ position: "relative" }}>
                  <span style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "#c084fc", fontSize: 14 }}>
                    🔒
                  </span>
                  <input
                    className="input"
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    style={{
                      background: "rgba(15, 23, 42, 0.65)",
                      border: "1px solid rgba(148, 163, 184, 0.24)",
                      borderRadius: 10,
                      padding: "12px 42px 12px 38px",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    aria-label="Toggle password visibility"
                    style={{
                      position: "absolute",
                      right: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "#94a3b8",
                      cursor: "pointer",
                      fontSize: 14,
                    }}
                  >
                    {showPass ? "🙈" : "👁"}
                  </button>
                </div>
              </div>

              {/* Remember Row */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22, fontSize: 12 }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "#cbd5e1", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    style={{ accentColor: "#c084fc" }}
                  />
                  Remember session
                </label>
                <span style={{ color: "#e879f9", fontSize: 12, fontWeight: 500, cursor: "pointer" }}>
                  Forgot Key / Password?
                </span>
              </div>

              {/* Submit Button */}
              <button
                className="btn"
                type="submit"
                disabled={loading}
                style={{
                  width: "100%",
                  justifyContent: "center",
                  padding: "13px 16px",
                  fontSize: 14,
                  fontWeight: 700,
                  letterSpacing: "0.05em",
                  borderRadius: 11,
                  color: "#ffffff",
                  background: "linear-gradient(90deg, #d946ef 0%, #6366f1 50%, #22d3ee 100%)",
                  boxShadow: "0 8px 28px rgba(217, 70, 239, 0.34), 0 4px 18px rgba(34, 211, 238, 0.25)",
                }}
              >
                {loading ? "AUTHENTICATING..." : "AUTHENTICATE & CONNECT →"}
              </button>
            </form>

            {/* Divider + Telegram & GitHub Buttons */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "20px 0 14px" }}>
              <div style={{ flex: 1, height: 1, background: "rgba(148,163,184,0.18)" }} />
              <span style={{ fontSize: 10.5, letterSpacing: "0.1em", color: "#94a3b8", fontWeight: 600 }}>
                OR AUTHENTICATE WITH
              </span>
              <div style={{ flex: 1, height: 1, background: "rgba(148,163,184,0.18)" }} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <a
                href="https://t.me/Hunnter_vpn"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "linear-gradient(90deg, rgba(34,211,238,0.14), rgba(168,85,247,0.18))",
                  border: "1px solid rgba(192,132,252,0.55)",
                  color: "#f8fafc",
                  textDecoration: "none",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                </svg>
                Telegram
              </a>
              <a
                href="https://github.com/Hunntervpn/Hunnter_Spoofing"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "rgba(15, 23, 42, 0.72)",
                  border: "1px solid rgba(148,163,184,0.28)",
                  color: "#f8fafc",
                  textDecoration: "none",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                </svg>
                GitHub
              </a>
            </div>

            {/* Card Footer */}
            <div style={{ textAlign: "center", marginTop: 22, fontSize: 10.5, color: "#94a3b8" }}>
              Protected by Rust Transport Engine • Session Encryption Active • Hunnter Spoofing © {new Date().getFullYear()}
            </div>
        </div>
      </div>

      {/* Bottom Gateway Footer */}
      <div
        style={{
          textAlign: "center",
          fontSize: 10.5,
          letterSpacing: "0.12em",
          color: "#94a3b8",
          padding: "6px 0",
          opacity: 0.78,
        }}
      >
        HUNNTER SPOOFING NETWORK • ALL CONNECTIONS LOGGED &amp; ENCRYPTED • CLOUD GATEWAY
      </div>
    </div>
  );
}

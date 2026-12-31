"use client";
import { useState } from "react";
import { api, setToken } from "@/lib/api";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        position: "relative",
      }}
    >
      <div
        className="glass-card"
        style={{
          width: "100%",
          maxWidth: "430px",
          padding: "44px 40px",
          borderRadius: "24px",
          border: "1px solid rgba(129, 140, 248, 0.28)",
          boxShadow:
            "0 30px 70px -15px rgba(0, 0, 0, 0.72), 0 0 40px rgba(99, 102, 241, 0.16), inset 0 1px 0 rgba(255,255,255,0.12)",
        }}
      >
        {/* Brand Emblem */}
        <div style={{ textAlign: "center", marginBottom: "30px" }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              background: "linear-gradient(135deg, #22d3ee 0%, #6366f1 52%, #8b5cf6 100%)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 24,
              fontWeight: 800,
              letterSpacing: "0.04em",
              color: "white",
              marginBottom: 16,
              boxShadow: "0 10px 28px rgba(99, 102, 241, 0.45)",
            }}
          >
            HS
          </div>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 800,
              margin: "0 0 6px",
              background: "linear-gradient(90deg, #ffffff 0%, #a5f3fc 55%, #c4b5fd 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Hunnter Spoofing
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: 0 }}>
            Next-Gen L3/L4 Spoofing &amp; Network Radar Engine v3.2.0
          </p>
        </div>

        {error && (
          <div
            style={{
              background: "rgba(239, 68, 68, 0.16)",
              border: "1px solid rgba(239, 68, 68, 0.55)",
              borderRadius: 10,
              padding: "10px 14px",
              marginBottom: 20,
              color: "#fca5a5",
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: 18 }}>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                color: "var(--text-secondary)",
                marginBottom: 7,
              }}
            >
              Username
            </label>
            <input
              className="input"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              autoFocus
              required
              style={{
                background: "rgba(7, 11, 24, 0.72)",
                borderRadius: 10,
                padding: "12px 14px",
              }}
            />
          </div>

          <div style={{ marginBottom: 26 }}>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                color: "var(--text-secondary)",
                marginBottom: 7,
              }}
            >
              Password
            </label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              style={{
                background: "rgba(7, 11, 24, 0.72)",
                borderRadius: 10,
                padding: "12px 14px",
              }}
            />
          </div>

          <button
            className="btn btn-primary"
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              justifyContent: "center",
              padding: "13px",
              fontSize: 15,
              fontWeight: 600,
              borderRadius: 12,
              background: "linear-gradient(135deg, #22d3ee 0%, #6366f1 55%, #8b5cf6 100%)",
              boxShadow: "0 8px 24px rgba(99, 102, 241, 0.38)",
            }}
          >
            {loading ? "Authenticating..." : "Sign In to Hunnter Spoofing"}
          </button>
        </form>
      </div>
    </div>
  );
}

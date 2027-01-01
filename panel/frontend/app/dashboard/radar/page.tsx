"use client";
import { useState } from "react";

export default function RadarEmbedPage() {
  const [source, setSource] = useState<"arvan" | "cloudflare">("arvan");

  const url =
    source === "arvan"
      ? "https://radar.arvancloud.ir/"
      : "https://radar.cloudflare.com/ir";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 130px)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /><line x1="12" y1="2" x2="12" y2="12" />
            </svg>
            Iran &amp; Global Internet Radar
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13, marginTop: 4 }}>
            Live ArvanCloud Radar &amp; Cloudflare Radar embedded directly inside Hunnter Spoofing.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className="btn"
            onClick={() => setSource("arvan")}
            style={{
              background: source === "arvan" ? "linear-gradient(90deg,#22d3ee,#6366f1)" : "rgba(15,23,42,0.7)",
              color: "#fff",
              border: "1px solid rgba(34,211,238,0.45)",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            ArvanCloud Radar (IR)
          </button>
          <button
            className="btn"
            onClick={() => setSource("cloudflare")}
            style={{
              background: source === "cloudflare" ? "linear-gradient(90deg,#d946ef,#6366f1)" : "rgba(15,23,42,0.7)",
              color: "#fff",
              border: "1px solid rgba(192,132,252,0.45)",
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Cloudflare Radar (IR)
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost"
            style={{ textDecoration: "none", fontSize: 12.5, border: "1px solid rgba(148,163,184,0.3)" }}
          >
            Open Fullscreen ↗
          </a>
        </div>
      </div>

      <div
        className="glass-card"
        style={{ flex: 1, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}
      >
        <iframe
          key={source}
          src={url}
          title={source === "arvan" ? "ArvanCloud Radar" : "Cloudflare Radar"}
          style={{ width: "100%", height: "100%", border: "none", background: "#060913", minHeight: 540 }}
          sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
        />
      </div>
    </div>
  );
}

"use client";

const RELEASES = [
  {
    version: "v1.0.5",
    date: "Latest Release",
    highlights: [
      "Embedded ArvanCloud Radar & Cloudflare Radar directly inside the panel (Radar tab).",
      "Shield + H glowing emblem, Pinnable Hover-Drawer sidebar (Hunnter-UI style), and always-visible GitHub & Telegram icons.",
      "Dedicated Tunnel Tester (8-protocol scan + live logs), Telegram Bot Alerts module, and Logs & Auto-Debug diagnostics.",
      "Domain & HTTPS SSL certificate configuration, 1-click SQLite Backup & Restore, and Online GitHub Auto-Update.",
      "Crystal-clear transparent smoked-glass Login UI with 4K datacenter cables, live server ping, and modern SVG icons.",
      "Interactive Linux CLI menu (`hunnter-spoof`) synced with Web Panel DB, default port 2054, default admin/admin.",
    ],
  },
  {
    version: "v1.0.3",
    date: "Core Engine",
    highlights: [
      "Rust Transport Engine supporting GRE (47), IPIP (4), ESP (50), SCTP (132), TCP, UDP, ICMP, ICMPv6, and Raw IP.",
      "Asymmetric send/recv transport mode, per-packet nonce XOR obfuscation, random padding, and packet duplication.",
      "Zero-alloc fast-path sockets with SO_SNDBUF 8MB, randomized IP IDs, and RFC 768 checksums.",
    ],
  },
];

export default function WhatsNewPage() {
  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 6 }}>What&apos;s New</h1>
      <p style={{ color: "var(--text-secondary)", fontSize: 13.5, marginBottom: 24 }}>
        Latest updates, features, and improvements in Hunnter Spoofing.
      </p>

      <div style={{ display: "grid", gap: 18, maxWidth: 820 }}>
        {RELEASES.map((rel) => (
          <div key={rel.version} className="glass-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <span style={{ fontSize: 20, fontWeight: 800, color: "#22d3ee" }}>{rel.version}</span>
              <span style={{ padding: "4px 12px", borderRadius: 999, background: "rgba(34,211,238,0.14)", border: "1px solid rgba(34,211,238,0.35)", fontSize: 11.5, fontWeight: 600, color: "#22d3ee" }}>
                {rel.date}
              </span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 8, color: "#e2e8f0", fontSize: 13.5, lineHeight: 1.6 }}>
              {rel.highlights.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

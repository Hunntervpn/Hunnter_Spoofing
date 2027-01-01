"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { getBasePath } from "@/lib/basepath";
import { api } from "@/lib/api";

const NAV_ITEMS = [
  {
    path: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    path: "/dashboard/tester",
    label: "Spoof Tester",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><line x1="12" y1="3" x2="12" y2="12" />
      </svg>
    ),
  },
  {
    path: "/dashboard/tunnel-tester",
    label: "Tunnel Tester",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },
  {
    path: "/dashboard/tunnels",
    label: "Tunnels",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" />
        <polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
      </svg>
    ),
  },
  {
    path: "/dashboard/radar",
    label: "Radar",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="5" /><line x1="12" y1="2" x2="12" y2="12" />
      </svg>
    ),
  },
  {
    path: "/dashboard/telegram",
    label: "Telegram Bot",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
      </svg>
    ),
  },
  {
    path: "/dashboard/logs",
    label: "Logs & Debug",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" />
      </svg>
    ),
  },
  {
    path: "/dashboard/whats-new",
    label: "What's New",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
  {
    path: "/dashboard/settings",
    label: "Settings",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [pinned, setPinned] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [updateTag, setUpdateTag] = useState<string | null>(null);
  const basePath = getBasePath();

  const collapsed = !pinned && !hovered;

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      window.location.href = basePath + "/login";
      return;
    }
    api.checkUpdate().then((res: any) => {
      if (res?.update_available && res?.latest) {
        setUpdateTag(res.latest);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = basePath + "/login";
  };

  return (
    <div className="app-layout">
      {/* Top Bar */}
      <header className="top-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button
            className="hamburger-btn"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            <span className={`hamburger-icon ${mobileOpen ? "open" : ""}`}>
              <span /><span /><span />
            </span>
          </button>

          {/* Shield + H Emblem */}
          <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", filter: "drop-shadow(0 0 10px rgba(34,211,238,0.45))" }}>
            <svg width="34" height="36" viewBox="0 0 40 44" fill="none">
              <defs>
                <linearGradient id="navShield" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#e879f9" />
                  <stop offset="50%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
              </defs>
              <path d="M20 2L36 9V21C36 31.8 29.2 39.2 20 42C10.8 39.2 4 31.8 4 21V9L20 2Z" fill="rgba(99,102,241,0.18)" stroke="url(#navShield)" strokeWidth="2.4" />
              <text x="20" y="27" textAnchor="middle" fill="#f8fafc" fontSize="17" fontWeight="800" fontFamily="Inter, sans-serif">H</text>
            </svg>
          </div>

          <span className="brand-title">Hunnter Spoofing v1.0.5</span>

          {updateTag && (
            <Link
              href={`${basePath}/dashboard/settings`}
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: "linear-gradient(90deg, rgba(34,197,94,0.22), rgba(34,211,238,0.22))",
                border: "1px solid rgba(74,222,128,0.5)",
                color: "#4ade80",
                fontSize: 11,
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              ↑ Update {updateTag}
            </Link>
          )}
        </div>

        <div className="header-actions" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Link href={`${basePath}/dashboard/logs`} className="header-link-btn" style={{ textDecoration: "none" }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#4ade80", display: "inline-block" }} />
            <span className="hide-mobile">Logs</span>
          </Link>
          <a
            href="https://github.com/Hunntervpn/Hunnter_Spoofing"
            target="_blank"
            rel="noopener noreferrer"
            className="header-link-btn"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            <span className="hide-mobile">GitHub</span>
          </a>
        </div>
      </header>

      <div style={{ display: "flex", flex: 1, position: "relative" }}>
        {mobileOpen && (
          <div className="mobile-overlay" onClick={() => setMobileOpen(false)} />
        )}

        {/* Hover-Drawer / Pinnable Sidebar (Hunnter-UI style) */}
        <aside
          className={`sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}
          onMouseEnter={() => { if (!pinned) setHovered(true); }}
          onMouseLeave={() => { if (!pinned) setHovered(false); }}
        >
          <nav style={{ padding: "12px 8px", flex: 1 }}>
            {NAV_ITEMS.map((item) => {
              const href = basePath + item.path;
              const isActive = pathname === href ||
                (item.path !== "/dashboard" && pathname?.startsWith(href));
              return (
                <Link
                  key={item.path}
                  href={href}
                  className={`sidebar-item ${isActive ? "active" : ""}`}
                  style={{ marginBottom: 4 }}
                  onClick={() => setMobileOpen(false)}
                >
                  <span style={{ display: "inline-flex", alignItems: "center" }}>{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Community Links (Telegram & GitHub) + Pin/Drawer + Logout */}
          <div style={{ padding: "10px 8px", borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", flexDirection: collapsed ? "column" : "row", gap: 6, padding: "2px 4px 6px", alignItems: "center" }}>
              <a
                href="https://t.me/Hunnter_vpn"
                target="_blank"
                rel="noopener noreferrer"
                title="Telegram @Hunnter_vpn"
                style={{
                  flex: collapsed ? "none" : 1,
                  width: collapsed ? 36 : "auto",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  padding: "7px 8px",
                  borderRadius: 8,
                  background: "rgba(34,211,238,0.12)",
                  border: "1px solid rgba(34,211,238,0.32)",
                  color: "#e2e8f0",
                  textDecoration: "none",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                </svg>
                {!collapsed && <span>Telegram</span>}
              </a>
              <a
                href="https://github.com/Hunntervpn/Hunnter_Spoofing"
                target="_blank"
                rel="noopener noreferrer"
                title="GitHub Repository"
                style={{
                  flex: collapsed ? "none" : 1,
                  width: collapsed ? 36 : "auto",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  padding: "7px 8px",
                  borderRadius: 8,
                  background: "rgba(148,163,184,0.12)",
                  border: "1px solid rgba(148,163,184,0.28)",
                  color: "#e2e8f0",
                  textDecoration: "none",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                </svg>
                {!collapsed && <span>GitHub</span>}
              </a>
            </div>

            <button
              className="sidebar-item hide-mobile"
              onClick={() => { setPinned(!pinned); setHovered(false); }}
              title={pinned ? "Unpin sidebar (hover drawer mode)" : "Pin sidebar open"}
              style={{ width: "100%", border: "none", cursor: "pointer", background: "none", color: pinned ? "#22d3ee" : "var(--text-secondary)" }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill={pinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 17v5" /><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
              </svg>
              {!collapsed && <span>{pinned ? "Pinned" : "Pin Sidebar"}</span>}
            </button>

            <button
              className="sidebar-item"
              onClick={handleLogout}
              style={{ width: "100%", border: "none", cursor: "pointer", background: "none", color: "var(--danger)" }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </aside>

        <main className="main-content">
          {children}
        </main>
      </div>

      {/* Footer */}
      <footer className="app-footer">
        <span>Hunnter Spoofing v1.0.5 — Rust Transport Engine</span>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <a href="https://t.me/Hunnter_vpn" target="_blank" rel="noopener noreferrer" style={{ color: "#22d3ee", textDecoration: "none" }}>
            Telegram
          </a>
          <a href="https://github.com/Hunntervpn/Hunnter_Spoofing" target="_blank" rel="noopener noreferrer" style={{ color: "var(--text-secondary)", textDecoration: "none" }}>
            GitHub
          </a>
          <span>© {new Date().getFullYear()} Hunntervpn</span>
        </div>
      </footer>
    </div>
  );
}

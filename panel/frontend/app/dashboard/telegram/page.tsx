"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function TelegramBotPage() {
  const [botToken, setBotToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [channel, setChannel] = useState("@Hunnter_vpn");
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api.getTelegramSettings().then((d: any) => {
      if (d) {
        setBotToken(d.bot_token || "");
        setChatId(d.chat_id || "");
        if (d.channel) setChannel(d.channel);
        setAlertsEnabled(Boolean(d.alerts_enabled));
      }
    }).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setLoading(true);
    try {
      const res = await api.saveTelegramSettings({
        bot_token: botToken,
        chat_id: chatId,
        channel,
        alerts_enabled: alertsEnabled,
      });
      setMsg(res.message || "Telegram Bot settings saved!");
    } catch (e: any) {
      setErr(e.message || "Failed to save settings");
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    setMsg("");
    setErr("");
    setTesting(true);
    try {
      const res = await api.testTelegramAlert();
      setMsg(res.message || "Test message sent to Telegram!");
    } catch (e: any) {
      setErr(e.message || "Failed to send test alert");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 6, display: "flex", alignItems: "center", gap: 10 }}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="#22d3ee">
          <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
        </svg>
        Telegram Bot &amp; Alerts
      </h1>
      <p style={{ color: "var(--text-secondary)", fontSize: 13.5, marginBottom: 24 }}>
        Receive instant tunnel outage alerts, network radar status reports, and error logs directly in Telegram.
      </p>

      {err && <div style={{ background: "#ef444420", border: "1px solid #ef4444", borderRadius: 10, padding: "12px 16px", marginBottom: 18, color: "#fca5a5", fontSize: 13 }}>{err}</div>}
      {msg && <div style={{ background: "#22c55e20", border: "1px solid #22c55e", borderRadius: 10, padding: "12px 16px", marginBottom: 18, color: "#86efac", fontSize: 13 }}>{msg}</div>}

      <div className="glass-card" style={{ maxWidth: 560 }}>
        <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 15 }}>
          <div>
            <label style={{ display: "block", fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 6 }}>Telegram Bot Token (from @BotFather)</label>
            <input className="input" type="password" placeholder="123456789:ABCdefGHIjklMNO..." value={botToken} onChange={(e) => setBotToken(e.target.value)} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 6 }}>Admin Chat ID</label>
            <input className="input" type="text" placeholder="e.g. 123456789" value={chatId} onChange={(e) => setChatId(e.target.value)} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 6 }}>Telegram Channel ID</label>
            <input className="input" type="text" placeholder="@Hunnter_vpn" value={channel} onChange={(e) => setChannel(e.target.value)} />
          </div>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={alertsEnabled} onChange={(e) => setAlertsEnabled(e.target.checked)} style={{ accentColor: "#22d3ee" }} />
            Enable automatic network outage &amp; error log alerts
          </label>

          <div style={{ display: "flex", gap: 12, marginTop: 6, flexWrap: "wrap" }}>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Bot Config"}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={handleTest}
              disabled={testing}
              style={{ border: "1px solid rgba(34,211,238,0.45)", color: "#22d3ee" }}
            >
              {testing ? "Sending..." : "Send Test Alert"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

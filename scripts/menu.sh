#!/usr/bin/env bash
# Hunnter Spoofing v1.0.5 — Interactive Control Menu (synced with Web Panel DB)
set -euo pipefail

REPO="Hunntervpn/Hunnter_Spoofing"
INSTALL_DIR="/opt/hunnter-spoofing"
DATA_DIR="/etc/spoof-panel"
DB_PATH="${DATA_DIR}/panel.db"
SERVICE="hunnter-spoof-panel.service"

if [[ $EUID -ne 0 ]]; then
  echo "Please run as root: sudo hunnter-spoof"
  exit 1
fi

get_panel_info() {
  SERVER_IP="$(curl -4 -fsS --max-time 3 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
  WEB_PATH="$(sqlite3 "${DB_PATH}" "SELECT value FROM settings WHERE key='web_path' LIMIT 1;" 2>/dev/null || echo "")"
  PANEL_PORT="$(grep -oP '(?<=-port )\d+' /etc/systemd/system/${SERVICE} 2>/dev/null || echo "2054")"
  SVC_STATE="$(systemctl is-active ${SERVICE} 2>/dev/null || echo "inactive")"
}

while true; do
  clear || true
  get_panel_info
  echo "=========================================================="
  echo "         HUNNTER SPOOFING v1.0.5 — CONTROL MENU"
  echo "=========================================================="
  echo "  Panel Status : ${SVC_STATE}"
  echo "  Panel URL    : http://${SERVER_IP}:${PANEL_PORT}/${WEB_PATH}/"
  echo "----------------------------------------------------------"
  echo "  1) Test All 8 Protocols (GRE, ESP, SCTP, TCP, UDP, ICMP, IPIP)"
  echo "  2) Create New Tunnel (Synced with Web Panel UI)"
  echo "  3) List Active Tunnels in Panel DB"
  echo "  4) Change Web Panel Port (Current: ${PANEL_PORT})"
  echo "  5) Change Web Panel Secret Path (Current: /${WEB_PATH})"
  echo "  6) Change Admin Username / Password"
  echo "  7) Set Domain & HTTPS SSL (Cert/Key Paths)"
  echo "  8) Online Update from GitHub (Preserves All Tunnels)"
  echo "  9) Backup / Restore Panel Database"
  echo " 10) View Panel Service Logs & Restart"
  echo "  0) Exit"
  echo "=========================================================="
  read -rp "Select an option [0-10]: " choice

  case "${choice}" in
    1)
      echo ""
      echo "Run Receiver on remote server, then Sender on local server:"
      read -rp "Mode (recv / send): " m
      if [[ "${m}" == "recv" ]]; then
        bash "${INSTALL_DIR}/scripts/check-spoof.sh" recv
      else
        read -rp "Destination Server IP: " dip
        bash "${INSTALL_DIR}/scripts/check-spoof.sh" send "${dip}"
      fi
      read -rp "Press Enter to continue..." _
      ;;
    2)
      echo ""
      read -rp "Tunnel Name (e.g. ESP Tunnel): " tname
      read -rp "Mode (local / remote): " tmode
      read -rp "Send Protocol (esp/gre/sctp/tcp/udp/icmp/ipip): " tsend
      read -rp "Recv Protocol (esp/gre/sctp/tcp/udp/icmp/ipip): " trecv
      read -rp "Local Spoof/Source IP (this server IP): " tspoof
      read -rp "Peer Server IP: " tpeer
      read -rp "Tunnel Port [51830]: " tport
      tport="${tport:-51830}"
      if [[ "${tmode}" == "local" ]]; then
        read -rp "Local Listen Addr [0.0.0.0:1194]: " tlisten
        tlisten="${tlisten:-0.0.0.0:1194}"
        sqlite3 "${DB_PATH}" "INSERT INTO tunnel_instances (name,enabled,mode,send_transport,recv_transport,listen_addr,remote_addr,remote_port,recv_port,spoof_ip,spoof_port,peer_spoof_ip,mtu,dup_packets,created_at,updated_at) VALUES ('${tname}',1,'local','${tsend}','${trecv}','${tlisten}','${tpeer}',${tport},${tport},'${tspoof}',443,'${tpeer}',1380,1,datetime('now'),datetime('now'));"
      else
        read -rp "Forward Target Addr [127.0.0.1:1194]: " tfwd
        tfwd="${tfwd:-127.0.0.1:1194}"
        sqlite3 "${DB_PATH}" "INSERT INTO tunnel_instances (name,enabled,mode,send_transport,recv_transport,listen_port,forward_addr,client_ip,client_port,spoof_ip,spoof_port,peer_spoof_ip,mtu,dup_packets,created_at,updated_at) VALUES ('${tname}',1,'remote','${tsend}','${trecv}',${tport},'${tfwd}','${tpeer}',${tport},'${tspoof}',443,'${tpeer}',1380,1,datetime('now'),datetime('now'));"
      fi
      systemctl restart "${SERVICE}"
      echo "[+] Tunnel '${tname}' created & synced with Web Panel!"
      read -rp "Press Enter to continue..." _
      ;;
    3)
      echo ""
      sqlite3 -header -column "${DB_PATH}" "SELECT id, name, mode, send_transport || '/' || recv_transport AS proto, enabled FROM tunnel_instances;"
      echo ""
      read -rp "Press Enter to continue..." _
      ;;
    4)
      read -rp "New Panel Port [2054]: " nport
      nport="${nport:-2054}"
      sed -i "s|-port [0-9]*|-port ${nport}|" "/etc/systemd/system/${SERVICE}"
      sqlite3 "${DB_PATH}" "INSERT OR REPLACE INTO settings (key, value) VALUES ('panel_port', '${nport}');"
      systemctl daemon-reload && systemctl restart "${SERVICE}"
      if command -v ufw >/dev/null 2>&1; then ufw allow "${nport}/tcp" >/dev/null 2>&1 || true; fi
      echo "[+] Panel port changed to ${nport}!"
      read -rp "Press Enter to continue..." _
      ;;
    5)
      read -rp "New Web Path (without leading slash, e.g. mypanel): " npath
      if [[ -n "${npath}" ]]; then
        sqlite3 "${DB_PATH}" "INSERT OR REPLACE INTO settings (key, value) VALUES ('web_path', '${npath}');"
        systemctl restart "${SERVICE}"
        echo "[+] Web Path updated to /${npath}/!"
      fi
      read -rp "Press Enter to continue..." _
      ;;
    6)
      read -rp "New Admin Username [admin]: " nuser
      nuser="${nuser:-admin}"
      read -rp "New Admin Password [admin]: " npass
      npass="${npass:-admin}"
      sqlite3 "${DB_PATH}" "DELETE FROM users;"
      /usr/local/bin/spoof-panel -setup-user "${nuser}" -setup-pass "${npass}" -setup-port "${PANEL_PORT}" >/dev/null 2>&1 || true
      systemctl restart "${SERVICE}"
      echo "[+] Credentials updated to ${nuser} / ${npass}!"
      read -rp "Press Enter to continue..." _
      ;;
    7)
      read -rp "Domain (e.g. panel.example.com): " ndom
      read -rp "SSL Cert Path (fullchain.pem): " ncert
      read -rp "SSL Key Path (privkey.pem): " nkey
      sqlite3 "${DB_PATH}" "INSERT OR REPLACE INTO settings (key, value) VALUES ('panel_domain', '${ndom}');"
      sqlite3 "${DB_PATH}" "INSERT OR REPLACE INTO settings (key, value) VALUES ('ssl_cert', '${ncert}');"
      sqlite3 "${DB_PATH}" "INSERT OR REPLACE INTO settings (key, value) VALUES ('ssl_key', '${nkey}');"
      systemctl restart "${SERVICE}"
      echo "[+] Domain & HTTPS SSL saved and panel restarted!"
      read -rp "Press Enter to continue..." _
      ;;
    8)
      ARCH="$(uname -m)"
      [[ "${ARCH}" == "x86_64" ]] && ARCH="amd64" || ARCH="arm64"
      echo "[*] Downloading latest release from GitHub..."
      curl -fLsS -o /tmp/spoof-panel-new "https://github.com/${REPO}/releases/latest/download/spoof-panel-linux-${ARCH}"
      curl -fLsS -o /tmp/spoof-core-new "https://github.com/${REPO}/releases/latest/download/spoof-linux-${ARCH}"
      chmod +x /tmp/spoof-panel-new /tmp/spoof-core-new
      systemctl stop "${SERVICE}"
      mv /tmp/spoof-panel-new /usr/local/bin/spoof-panel
      mv /tmp/spoof-core-new "${INSTALL_DIR}/spoof"
      systemctl start "${SERVICE}"
      echo "[+] Updated to latest release! All tunnels & settings preserved."
      read -rp "Press Enter to continue..." _
      ;;
    9)
      read -rp "1=Backup to /root/hunnter-backup.db, 2=Restore from path: " br
      if [[ "${br}" == "1" ]]; then
        cp "${DB_PATH}" "/root/hunnter-backup-$(date +%Y%m%d-%H%M%S).db"
        echo "[+] Backup saved in /root/!"
      else
        read -rp "Path to .db backup file: " bfile
        if [[ -f "${bfile}" ]]; then
          systemctl stop "${SERVICE}"
          cp "${bfile}" "${DB_PATH}"
          systemctl start "${SERVICE}"
          echo "[+] Database restored & panel restarted!"
        fi
      fi
      read -rp "Press Enter to continue..." _
      ;;
    10)
      systemctl restart "${SERVICE}"
      journalctl -u "${SERVICE}" -n 20 --no-pager
      read -rp "Press Enter to continue..." _
      ;;
    0) exit 0 ;;
    *) echo "Invalid option." ; sleep 1 ;;
  esac
done

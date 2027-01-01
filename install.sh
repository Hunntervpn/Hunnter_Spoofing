#!/usr/bin/env bash
# Hunnter Spoofing v1.0.5 — One-Line Automated Installer (Ubuntu/Debian)
# Usage:
#   bash <(curl -Ls https://raw.githubusercontent.com/Hunntervpn/Hunnter_Spoofing/main/install.sh)
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive
export NEEDRESTART_MODE=a
export NEEDRESTART_SUSPEND=1

REPO="Hunntervpn/Hunnter_Spoofing"
INSTALL_DIR="/opt/hunnter-spoofing"
BIN_LINK="/usr/local/bin/hunnter-spoof"
DATA_DIR="/etc/spoof-panel"

if [[ $EUID -ne 0 ]]; then
  echo "[-] Please run as root (sudo)."
  exit 1
fi

ARCH="$(uname -m)"
case "${ARCH}" in
  x86_64|amd64) ARCH="amd64" ;;
  aarch64|arm64) ARCH="arm64" ;;
  *) echo "[-] Unsupported arch: ${ARCH}"; exit 1 ;;
esac

echo "=================================================="
echo "   Hunnter Spoofing v1.0.5 — Auto Installer (${ARCH})"
echo "=================================================="

# Interactive prompts with defaults (2054 / admin / admin)
PANEL_PORT="2054"
PANEL_USER="admin"
PANEL_PASS="admin"
if [[ -t 0 ]]; then
  read -rp "Panel Web Port [2054]: " input_port || true
  [[ -n "${input_port:-}" ]] && PANEL_PORT="${input_port}"
  read -rp "Admin Username [admin]: " input_user || true
  [[ -n "${input_user:-}" ]] && PANEL_USER="${input_user}"
  read -rp "Admin Password [admin]: " input_pass || true
  [[ -n "${input_pass:-}" ]] && PANEL_PASS="${input_pass}"
fi

echo "[1/5] Installing system prerequisites (non-interactive)..."
apt-get update -qq
apt-get install -y -qq \
  -o Dpkg::Options::="--force-confdef" \
  -o Dpkg::Options::="--force-confold" \
  curl git python3 iproute2 iptables wireguard-tools ca-certificates sqlite3 >/dev/null

echo "[2/5] Downloading Hunnter Spoofing repository..."
if [[ -d "${INSTALL_DIR}/.git" ]]; then
  git -C "${INSTALL_DIR}" fetch --quiet origin main || true
  git -C "${INSTALL_DIR}" reset --hard origin/main >/dev/null 2>&1 || true
else
  rm -rf "${INSTALL_DIR}"
  git clone --depth 1 "https://github.com/${REPO}.git" "${INSTALL_DIR}"
fi
chmod +x "${INSTALL_DIR}/scripts/menu.sh" "${INSTALL_DIR}/scripts/check-spoof.sh" "${INSTALL_DIR}/install.sh"

echo "[3/5] Downloading prebuilt v1.0.5 binaries from GitHub Releases..."
LATEST_TAG="$(curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest" 2>/dev/null | grep -m1 '"tag_name"' | cut -d'"' -f4 || true)"
[[ -z "${LATEST_TAG}" ]] && LATEST_TAG="v1.0.5"
echo "    Release tag: ${LATEST_TAG}"

curl -fLsS -o "${INSTALL_DIR}/spoof" "https://github.com/${REPO}/releases/download/${LATEST_TAG}/spoof-linux-${ARCH}"
chmod +x "${INSTALL_DIR}/spoof"
ln -sf "${INSTALL_DIR}/spoof" /usr/local/bin/spoof

curl -fLsS -o "/usr/local/bin/spoof-panel" "https://github.com/${REPO}/releases/download/${LATEST_TAG}/spoof-panel-linux-${ARCH}"
chmod +x /usr/local/bin/spoof-panel

echo "[4/5] Configuring kernel sysctl & Web Panel (port ${PANEL_PORT})..."
sysctl -w net.ipv4.conf.all.rp_filter=0 >/dev/null 2>&1 || true
sysctl -w net.ipv4.conf.default.rp_filter=0 >/dev/null 2>&1 || true
sysctl -w net.ipv4.ip_forward=1 >/dev/null 2>&1 || true

mkdir -p "${DATA_DIR}"
ln -sf "${INSTALL_DIR}/spoof" "${DATA_DIR}/spoof"

if [[ ! -f "${DATA_DIR}/panel.db" ]]; then
  /usr/local/bin/spoof-panel -setup-user "${PANEL_USER}" -setup-pass "${PANEL_PASS}" -setup-port "${PANEL_PORT}" >/dev/null 2>&1 || true
fi

cat > /etc/systemd/system/hunnter-spoof-panel.service <<EOF
[Unit]
Description=Hunnter Spoofing Web Panel v1.0.5
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/local/bin/spoof-panel -port ${PANEL_PORT}
Restart=always
RestartSec=3
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now hunnter-spoof-panel.service >/dev/null 2>&1 || true
if command -v ufw >/dev/null 2>&1; then ufw allow "${PANEL_PORT}/tcp" >/dev/null 2>&1 || true; fi

echo "[5/5] Installing hunnter-spoof CLI command..."
cat > "${BIN_LINK}" <<EOF
#!/usr/bin/env bash
exec bash "${INSTALL_DIR}/scripts/menu.sh" "\$@"
EOF
chmod +x "${BIN_LINK}"

SERVER_IP="$(curl -4 -fsS --max-time 4 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
WEB_PATH="$(sqlite3 "${DATA_DIR}/panel.db" "SELECT value FROM settings WHERE key='web_path' LIMIT 1;" 2>/dev/null || echo "")"

echo ""
echo "=========================================================="
echo "  [+] Hunnter Spoofing v1.0.5 Installed Successfully!"
echo "----------------------------------------------------------"
echo "  Web Panel URL :  http://${SERVER_IP}:${PANEL_PORT}/${WEB_PATH}/"
echo "  Username      :  ${PANEL_USER}"
echo "  Password      :  ${PANEL_PASS}"
echo "  Control Menu  :  hunnter-spoof"
echo "=========================================================="

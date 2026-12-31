#!/usr/bin/env bash
# Hunnter Spoofing v3.2.0 — One-Line Fully Automated Installer (Ubuntu/Debian)
# Usage:
#   bash <(curl -Ls https://raw.githubusercontent.com/Hunntervpn/Hunnter_Spoofing/main/install.sh)
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive
export NEEDRESTART_MODE=a
export NEEDRESTART_SUSPEND=1

REPO="Hunntervpn/Hunnter_Spoofing"
INSTALL_DIR="/opt/hunnter-spoofing"
BIN_LINK="/usr/local/bin/hunnter-spoof"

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
echo "   Hunnter Spoofing v3.2.0 — Auto Installer (${ARCH})"
echo "=================================================="

echo "[1/4] Installing all system prerequisites (non-interactive)..."
apt-get update -qq
apt-get install -y -qq \
  -o Dpkg::Options::="--force-confdef" \
  -o Dpkg::Options::="--force-confold" \
  curl git python3 iproute2 iptables wireguard-tools ca-certificates \
  build-essential pkg-config libelf-dev >/dev/null

echo "[2/4] Downloading Hunnter Spoofing repository..."
if [[ -d "${INSTALL_DIR}/.git" ]]; then
  git -C "${INSTALL_DIR}" fetch --quiet origin main || true
  git -C "${INSTALL_DIR}" reset --hard origin/main >/dev/null 2>&1 || true
else
  rm -rf "${INSTALL_DIR}"
  if [[ -n "${GH_TOKEN:-}" ]]; then
    git clone --depth 1 "https://x-access-token:${GH_TOKEN}@github.com/${REPO}.git" "${INSTALL_DIR}"
    git -C "${INSTALL_DIR}" remote set-url origin "https://github.com/${REPO}.git"
  else
    git clone --depth 1 "https://github.com/${REPO}.git" "${INSTALL_DIR}"
  fi
fi

chmod +x "${INSTALL_DIR}/scripts/menu.sh" "${INSTALL_DIR}/scripts/check-spoof.sh" "${INSTALL_DIR}/install.sh"

echo "[3/4] Downloading prebuilt Linux binaries from GitHub Releases..."
LATEST_TAG="$(curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest" 2>/dev/null | grep -m1 '"tag_name"' | cut -d'"' -f4 || true)"
if [[ -n "${LATEST_TAG}" ]]; then
  echo "    Found release: ${LATEST_TAG}"
  if curl -fLsS -o "${INSTALL_DIR}/spoof" "https://github.com/${REPO}/releases/download/${LATEST_TAG}/spoof-linux-${ARCH}"; then
    chmod +x "${INSTALL_DIR}/spoof"
    ln -sf "${INSTALL_DIR}/spoof" /usr/local/bin/spoof
    echo "    [+] Installed core binary: ${INSTALL_DIR}/spoof"
  fi
  if curl -fLsS -o "/usr/local/bin/spoof-panel" "https://github.com/${REPO}/releases/download/${LATEST_TAG}/spoof-panel-linux-${ARCH}"; then
    chmod +x /usr/local/bin/spoof-panel
    echo "    [+] Installed web panel binary: /usr/local/bin/spoof-panel"
  fi
else
  echo "    [!] No GitHub Release binary published yet — you can build locally via option 5 in hunnter-spoof."
fi

echo "[4/4] Configuring kernel sysctl & launcher command..."
sysctl -w net.ipv4.conf.all.rp_filter=0 >/dev/null 2>&1 || true
sysctl -w net.ipv4.conf.default.rp_filter=0 >/dev/null 2>&1 || true
sysctl -w net.ipv4.ip_forward=1 >/dev/null 2>&1 || true

cat > "${BIN_LINK}" <<EOF
#!/usr/bin/env bash
exec bash "${INSTALL_DIR}/scripts/menu.sh" "\$@"
EOF
chmod +x "${BIN_LINK}"

echo ""
echo "=================================================="
echo "  [+] Hunnter Spoofing v3.2.0 Installed!"
echo "  Launch Control Menu :  sudo hunnter-spoof"
echo "  One-Click Test Recv :  sudo bash ${INSTALL_DIR}/scripts/check-spoof.sh recv"
echo "=================================================="

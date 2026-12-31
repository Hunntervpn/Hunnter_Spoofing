#!/usr/bin/env bash
# Hunnter Spoofing v3.2.0 — One-Line Installer & Manager Setup
# Usage (private repo with token):
#   GH_TOKEN="YOUR_TOKEN" bash <(curl -LsH "Authorization: token YOUR_TOKEN" https://raw.githubusercontent.com/Hunntervpn/Hunnter_Spoofing/main/install.sh)
# Or after cloning:
#   sudo bash install.sh
set -euo pipefail

REPO="Hunntervpn/Hunnter_Spoofing"
INSTALL_DIR="/opt/hunnter-spoofing"
BIN_LINK="/usr/local/bin/hunnter-spoof"

if [[ $EUID -ne 0 ]]; then
  echo "[-] Please run as root (sudo)."
  exit 1
fi

echo "=================================================="
echo "   Hunnter Spoofing v3.2.0 — Quick Installer"
echo "=================================================="

apt-get update -qq
apt-get install -y -qq curl git python3 build-essential pkg-config libelf-dev ca-certificates >/dev/null

# Clone or update repository
if [[ -d "${INSTALL_DIR}/.git" ]]; then
  echo "[*] Updating existing installation in ${INSTALL_DIR}..."
  git -C "${INSTALL_DIR}" pull --ff-only || true
else
  echo "[*] Cloning ${REPO} into ${INSTALL_DIR}..."
  rm -rf "${INSTALL_DIR}"
  if [[ -n "${GH_TOKEN:-}" ]]; then
    git clone "https://x-access-token:${GH_TOKEN}@github.com/${REPO}.git" "${INSTALL_DIR}"
    # Remove token from stored remote URL for security
    git -C "${INSTALL_DIR}" remote set-url origin "https://github.com/${REPO}.git"
  else
    git clone "https://github.com/${REPO}.git" "${INSTALL_DIR}"
  fi
fi

chmod +x "${INSTALL_DIR}/scripts/menu.sh" "${INSTALL_DIR}/scripts/check-spoof.sh" "${INSTALL_DIR}/install.sh"

# Install global launcher command: hunnter-spoof
cat > "${BIN_LINK}" <<EOF
#!/usr/bin/env bash
exec bash "${INSTALL_DIR}/scripts/menu.sh" "\$@"
EOF
chmod +x "${BIN_LINK}"

# Optional: offer fast build if Go + Rust are already installed
if command -v go >/dev/null 2>&1 && command -v cargo >/dev/null 2>&1; then
  echo "[*] Rust & Go detected — building binary..."
  (cd "${INSTALL_DIR}" && make core) || echo "[!] Build skipped/failed; run 'hunnter-spoof' option 1 after installing Rust/Go."
else
  echo "[!] To compile the core binary on this server, install Rust & Go (or download a release binary from GitHub Actions), then run option 1 in hunnter-spoof."
fi

echo ""
echo "=================================================="
echo "  [+] Installation complete!"
echo "  Run menu anytime:   sudo hunnter-spoof"
echo "  Quick spoof test:   sudo bash ${INSTALL_DIR}/scripts/check-spoof.sh recv"
echo "=================================================="

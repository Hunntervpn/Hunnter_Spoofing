#!/usr/bin/env bash
# Spoof-Tunnel v3.2.0 — Multi-Mode Interactive Manager (Linux)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
BIN_PATH="${ROOT_DIR}/spoof"

if [[ $EUID -ne 0 ]]; then
  echo "[-] Please run as root: sudo bash scripts/menu.sh"
  exit 1
fi

show_menu() {
  echo "=================================================="
  echo "   Spoof-Tunnel v3.2.0 — Multi-Mode Manager"
  echo "=================================================="
  echo "  1) Build binary on Linux (Rust + Go)"
  echo "  2) One-Click Spoof & Protocol Test (Receiver)"
  echo "  3) One-Click Spoof & Protocol Test (Sender)"
  echo "  4) Start Mode A: Spoof Tunnel (Mutual IP Spoofing + Obfs/Pad)"
  echo "  5) Start Mode B: Direct Non-Spoof Fallback (GRE / IPIP / ESP / SCTP / ICMP)"
  echo "  6) Exit"
  echo "=================================================="
}

build_binary() {
  echo "[*] Building Rust transport + Go binary..."
  cd "${ROOT_DIR}"
  make
  echo "[+] Build complete: ${BIN_PATH}"
}

start_mode() {
  local direct_mode="$1"
  if [[ ! -x "${BIN_PATH}" ]]; then
    echo "[-] Binary not found at ${BIN_PATH}. Run option 1 (Build) first."
    return
  fi

  read -rp "Role (local=Iran / remote=Kharej) [local]: " role
  role="${role:-local}"
  read -rp "Send transport (tcp/udp/icmp/icmpv6/gre/ipip/esp/sctp/raw:<num>) [gre]: " send_tr
  send_tr="${send_tr:-gre}"
  read -rp "Recv transport (tcp/udp/icmp/icmpv6/gre/ipip/esp/sctp/raw:<num>) [gre]: " recv_tr
  recv_tr="${recv_tr:-gre}"
  read -rp "Obfuscation shared key (optional, same on both ends): " obfs_key
  read -rp "Padding min..max bytes (e.g. 16 64, or Enter to skip): " pad_min pad_max
  pad_min="${pad_min:-0}"
  pad_max="${pad_max:-0}"
  read -rp "Packet duplication (1-3, default 1): " dup
  dup="${dup:-1}"
  read -rp "MTU (default 1380): " mtu
  mtu="${mtu:-1380}"

  local extra_args=(--send-transport "${send_tr}" --recv-transport "${recv_tr}" --mtu "${mtu}" --dup "${dup}" --pad-min "${pad_min}" --pad-max "${pad_max}")
  if [[ -n "${obfs_key}" ]]; then
    extra_args+=(--obfs-key "${obfs_key}")
  fi

  if [[ "${role}" == "local" ]]; then
    read -rp "Local UDP listen addr [127.0.0.1:5000]: " listen_addr
    listen_addr="${listen_addr:-127.0.0.1:5000}"
    read -rp "Remote (Kharej) real IP: " remote_ip
    read -rp "Remote port [8090]: " remote_port
    remote_port="${remote_port:-8090}"
    read -rp "Local recv port [5001]: " recv_port
    recv_port="${recv_port:-5001}"
    if [[ "${direct_mode}" == "1" ]]; then
      read -rp "This server's REAL IPv4 (no spoofing): " spoof_ip
      peer_ip="${remote_ip}"
    else
      read -rp "Spoofed Source IP (or path to IP/CIDR file): " spoof_ip
      read -rp "Peer's Spoofed IP (optional): " peer_ip
    fi

    local ip_flag=(--spoof-ip "${spoof_ip}")
    [[ -f "${spoof_ip}" ]] && ip_flag=(--spoof-ip-file "${spoof_ip}")
    local peer_flag=()
    [[ -n "${peer_ip}" ]] && peer_flag=(--peer-spoof-ip "${peer_ip}")

    echo "[*] Starting local relay..."
    exec "${BIN_PATH}" local \
      --listen "${listen_addr}" \
      --remote "${remote_ip}" \
      --remote-port "${remote_port}" \
      --recv-port "${recv_port}" \
      "${ip_flag[@]}" "${peer_flag[@]}" "${extra_args[@]}"
  else
    read -rp "Listen port [8090]: " listen_port
    listen_port="${listen_port:-8090}"
    read -rp "Forward UDP addr (e.g. WireGuard) [127.0.0.1:51820]: " fwd_addr
    fwd_addr="${fwd_addr:-127.0.0.1:51820}"
    read -rp "Client (Iran) real IP: " client_ip
    read -rp "Client recv port [5001]: " client_port
    client_port="${client_port:-5001}"
    if [[ "${direct_mode}" == "1" ]]; then
      read -rp "This server's REAL IPv4 (no spoofing): " spoof_ip
      peer_ip="${client_ip}"
    else
      read -rp "Spoofed Source IP (or path to IP/CIDR file): " spoof_ip
      read -rp "Peer's Spoofed IP (optional): " peer_ip
    fi

    local ip_flag=(--spoof-ip "${spoof_ip}")
    [[ -f "${spoof_ip}" ]] && ip_flag=(--spoof-ip-file "${spoof_ip}")
    local peer_flag=()
    [[ -n "${peer_ip}" ]] && peer_flag=(--peer-spoof-ip "${peer_ip}")

    echo "[*] Starting remote relay..."
    exec "${BIN_PATH}" remote \
      --listen-port "${listen_port}" \
      --forward "${fwd_addr}" \
      --client-ip "${client_ip}" \
      --client-port "${client_port}" \
      "${ip_flag[@]}" "${peer_flag[@]}" "${extra_args[@]}"
  fi
}

while true; do
  show_menu
  read -rp "Choose option [1-6]: " choice
  case "${choice}" in
    1) build_binary ;;
    2) bash "${SCRIPT_DIR}/check-spoof.sh" recv ;;
    3)
      read -rp "Target server real IP: " t_ip
      read -rp "Source IP to test (spoofed or real): " s_ip
      read -rp "Port [8090]: " t_port
      bash "${SCRIPT_DIR}/check-spoof.sh" send "${t_ip}" "${s_ip}" "${t_port:-8090}"
      ;;
    4) start_mode 0 ;;
    5) start_mode 1 ;;
    6) exit 0 ;;
    *) echo "Invalid option." ;;
  esac
done

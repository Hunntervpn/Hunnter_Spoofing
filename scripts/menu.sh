#!/usr/bin/env bash
# ==============================================================================
#  Hunnter Spoofing v3.2.0 — Modern Multi-Mode Tunnel & Tester Manager (Linux)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
BIN_PATH="${ROOT_DIR}/spoof"
CONF_DIR="/etc/hunnter-spoofing"
SERVICE_NAME="hunnter-spoof"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
DIM='\033[2m'
NC='\033[0m'

if [[ $EUID -ne 0 ]]; then
  echo -e "${RED}[-] Please run as root: sudo hunnter-spoof${NC}"
  exit 1
fi

mkdir -p "${CONF_DIR}"

get_public_ip() {
  curl -s4 --max-time 3 ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}'
}

get_service_status() {
  if systemctl is-active --quiet "${SERVICE_NAME}" 2>/dev/null; then
    echo -e "${GREEN}● ACTIVE${NC}"
  else
    echo -e "${RED}○ STOPPED${NC}"
  fi
}

get_binary_status() {
  if [[ -x "${BIN_PATH}" ]]; then
    echo -e "${GREEN}READY${NC}"
  else
    echo -e "${YELLOW}NOT BUILT${NC}"
  fi
}

pause_enter() {
  echo ""
  read -rp "Press Enter to return to menu..." _
}

show_header() {
  clear 2>/dev/null || true
  local pub_ip svc_st bin_st kernel
  pub_ip="$(get_public_ip)"
  svc_st="$(get_service_status)"
  bin_st="$(get_binary_status)"
  kernel="$(uname -r)"

  echo -e "${CYAN}╔══════════════════════════════════════════════════════════════╗${NC}"
  echo -e "${CYAN}║${WHITE}          HUNNTER SPOOFING v3.2.0 — CONTROL PANEL             ${CYAN}║${NC}"
  echo -e "${CYAN}║${DIM}    Multi-Protocol L3/L4 Engine • Obfs • Padding • XDP        ${NC}${CYAN}║${NC}"
  echo -e "${CYAN}╠══════════════════════════════════════════════════════════════╣${NC}"
  echo -e "${CYAN}║${NC}  Server IP : ${WHITE}${pub_ip:-unknown}${NC}   |  Kernel: ${DIM}${kernel}${NC}"
  echo -e "${CYAN}║${NC}  Service   : ${svc_st}          |  Core  : ${bin_st}"
  echo -e "${CYAN}╠══════════════════════════════════════════════════════════════╣${NC}"
  echo -e "${CYAN}║${YELLOW}  [TEST & DIAGNOSTICS — ONE-CLICK IRAN ⇄ KHAREJ]             ${CYAN}║${NC}"
  echo -e "${CYAN}║${NC}   ${GREEN}1)${NC} One-Click Spoof & 8-Protocol Test ${DIM}(RECEIVER server)${NC}"
  echo -e "${CYAN}║${NC}   ${GREEN}2)${NC} One-Click Spoof & 8-Protocol Test ${DIM}(SENDER server)${NC}"
  echo -e "${CYAN}║${NC}"
  echo -e "${CYAN}║${YELLOW}  [TUNNEL MODES — SYSTEMD PERSISTENT SERVICE]                ${CYAN}║${NC}"
  echo -e "${CYAN}║${NC}   ${MAGENTA}3)${NC} Mode A: ${WHITE}Advanced Spoof Tunnel${NC} ${DIM}(Spoof + Obfs + Pad + Dup)${NC}"
  echo -e "${CYAN}║${NC}   ${MAGENTA}4)${NC} Mode B: ${WHITE}Direct Non-Spoof Fallback${NC} ${DIM}(GRE/IPIP/ESP/SCTP/ICMP)${NC}"
  echo -e "${CYAN}║${NC}"
  echo -e "${CYAN}║${YELLOW}  [SERVICE, BUILD & MANAGEMENT]                              ${CYAN}║${NC}"
  echo -e "${CYAN}║${NC}   ${BLUE}5)${NC} Build / Rebuild Core Binary ${DIM}(Rust + Go + XDP)${NC}"
  echo -e "${CYAN}║${NC}   ${BLUE}6)${NC} View Live Tunnel Logs & Status"
  echo -e "${CYAN}║${NC}   ${BLUE}7)${NC} Restart Tunnel Service"
  echo -e "${CYAN}║${NC}   ${RED}8)${NC} Stop & Remove Tunnel Service"
  echo -e "${CYAN}║${NC}   ${BLUE}9)${NC} Update from GitHub Repository"
  echo -e "${CYAN}║${NC}   ${DIM}0) Exit${NC}"
  echo -e "${CYAN}╚══════════════════════════════════════════════════════════════╝${NC}"
}

build_binary() {
  echo -e "${YELLOW}[*] Building Hunnter Spoofing core binary...${NC}"
  if ! command -v cargo >/dev/null 2>&1 || ! command -v go >/dev/null 2>&1; then
    echo -e "${RED}[-] Rust (cargo) and Go (go) are required to compile from source.${NC}"
    echo -e "${DIM}    Tip: You can also download the prebuilt Linux binary from GitHub Actions artifacts into ${BIN_PATH}.${NC}"
    pause_enter
    return
  fi
  cd "${ROOT_DIR}"
  make core
  chmod +x "${BIN_PATH}"
  echo -e "${GREEN}[+] Build successful: ${BIN_PATH}${NC}"
  pause_enter
}

choose_protocol() {
  local prompt="$1"
  local def="$2"
  echo -e "${CYAN}Available Protocols:${NC}" >&2
  echo -e "  ${WHITE}gre${NC} (47) | ${WHITE}ipip${NC} (4, fastest) | ${WHITE}esp${NC} (50, IPsec mimic) | ${WHITE}sctp${NC} (132)" >&2
  echo -e "  ${WHITE}icmpv6${NC} (58 over IPv4) | ${WHITE}icmp${NC} (1) | ${WHITE}tcp${NC} (6) | ${WHITE}udp${NC} (17) | ${WHITE}raw:<1..255>${NC}" >&2
  local val
  read -rp "${prompt} [${def}]: " val
  echo "${val:-$def}"
}

configure_and_install_service() {
  local direct_mode="$1"
  if [[ ! -x "${BIN_PATH}" ]]; then
    echo -e "${RED}[-] Core binary not found at ${BIN_PATH}. Run option 5 (Build) first.${NC}"
    pause_enter
    return
  fi

  local mode_label="Mode A: Advanced Spoof Tunnel"
  [[ "${direct_mode}" == "1" ]] && mode_label="Mode B: Direct Non-Spoof Fallback"
  echo -e "\n${MAGENTA}=== ${mode_label} ===${NC}"

  local role send_tr recv_tr obfs_key pad_min pad_max dup mtu xdp_iface
  read -rp "Server role (local=Iran / remote=Kharej) [local]: " role
  role="${role:-local}"

  send_tr="$(choose_protocol "Send transport" "gre")"
  recv_tr="$(choose_protocol "Recv transport" "gre")"

  read -rp "Obfuscation shared key (same on both ends, Enter=disable): " obfs_key
  read -rp "Random padding min bytes (e.g. 16) [0]: " pad_min
  pad_min="${pad_min:-0}"
  read -rp "Random padding max bytes (e.g. 64) [${pad_min}]: " pad_max
  pad_max="${pad_max:-$pad_min}"
  read -rp "Packet duplication for lossy links (1-3) [1]: " dup
  dup="${dup:-1}"
  read -rp "IP MTU [1380]: " mtu
  mtu="${mtu:-1380}"
  read -rp "XDP network interface (e.g. eth0, Enter=disable): " xdp_iface

  local cfg_file="${CONF_DIR}/config.json"

  if [[ "${role}" == "local" ]]; then
    local listen_addr remote_ip remote_port recv_port spoof_ip spoof_port peer_ip spoof_field
    read -rp "Local UDP listen addr for WireGuard/app [127.0.0.1:5000]: " listen_addr
    listen_addr="${listen_addr:-127.0.0.1:5000}"
    read -rp "Remote (Kharej) real IPv4: " remote_ip
    read -rp "Remote listen port [8090]: " remote_port
    remote_port="${remote_port:-8090}"
    read -rp "Local receive port [5001]: " recv_port
    recv_port="${recv_port:-5001}"
    read -rp "Spoof source port [443]: " spoof_port
    spoof_port="${spoof_port:-443}"

    if [[ "${direct_mode}" == "1" ]]; then
      spoof_ip="$(get_public_ip)"
      read -rp "This server's REAL IPv4 [${spoof_ip}]: " input_ip
      spoof_ip="${input_ip:-$spoof_ip}"
      peer_ip="${remote_ip}"
    else
      read -rp "Spoofed Source IP (or path to IP/CIDR list file): " spoof_ip
      read -rp "Expected Peer Spoof IP (optional, Enter=accept all): " peer_ip
    fi

    if [[ -f "${spoof_ip}" ]]; then
      spoof_field="\"spoof_ip_file\": \"${spoof_ip}\""
    else
      spoof_field="\"spoof_ip\": \"${spoof_ip}\""
    fi

    cat > "${cfg_file}" <<EOF
{
  "mode": "local",
  "listen": "${listen_addr}",
  "remote": "${remote_ip}",
  "remote_port": ${remote_port},
  "recv_port": ${recv_port},
  ${spoof_field},
  "spoof_port": ${spoof_port},
  "peer_spoof_ip": "${peer_ip}",
  "send_transport": "${send_tr}",
  "recv_transport": "${recv_tr}",
  "xdp_interface": "${xdp_iface}",
  "mtu": ${mtu},
  "dup_packets": ${dup},
  "obfuscate_key": "${obfs_key}",
  "pad_min": ${pad_min},
  "pad_max": ${pad_max}
}
EOF
  else
    local listen_port fwd_addr client_ip client_port spoof_ip spoof_port peer_ip spoof_field
    read -rp "Listen port [8090]: " listen_port
    listen_port="${listen_port:-8090}"
    read -rp "Forward UDP addr (e.g. WireGuard) [127.0.0.1:51820]: " fwd_addr
    fwd_addr="${fwd_addr:-127.0.0.1:51820}"
    read -rp "Client (Iran) real IPv4: " client_ip
    read -rp "Client receive port [5001]: " client_port
    client_port="${client_port:-5001}"
    read -rp "Spoof source port [8090]: " spoof_port
    spoof_port="${spoof_port:-8090}"

    if [[ "${direct_mode}" == "1" ]]; then
      spoof_ip="$(get_public_ip)"
      read -rp "This server's REAL IPv4 [${spoof_ip}]: " input_ip
      spoof_ip="${input_ip:-$spoof_ip}"
      peer_ip="${client_ip}"
    else
      read -rp "Spoofed Source IP (or path to IP/CIDR list file): " spoof_ip
      read -rp "Expected Peer Spoof IP (optional, Enter=accept all): " peer_ip
    fi

    if [[ -f "${spoof_ip}" ]]; then
      spoof_field="\"spoof_ip_file\": \"${spoof_ip}\""
    else
      spoof_field="\"spoof_ip\": \"${spoof_ip}\""
    fi

    cat > "${cfg_file}" <<EOF
{
  "mode": "remote",
  "listen_port": ${listen_port},
  "forward": "${fwd_addr}",
  "client_ip": "${client_ip}",
  "client_port": ${client_port},
  ${spoof_field},
  "spoof_port": ${spoof_port},
  "peer_spoof_ip": "${peer_ip}",
  "send_transport": "${send_tr}",
  "recv_transport": "${recv_tr}",
  "xdp_interface": "${xdp_iface}",
  "mtu": ${mtu},
  "dup_packets": ${dup},
  "obfuscate_key": "${obfs_key}",
  "pad_min": ${pad_min},
  "pad_max": ${pad_max}
}
EOF
  fi

  cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=Hunnter Spoofing v3.2.0 Tunnel Service
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=${BIN_PATH} run -c ${cfg_file}
Restart=always
RestartSec=3
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

  systemctl daemon-reload
  systemctl enable "${SERVICE_NAME}" >/dev/null 2>&1
  systemctl restart "${SERVICE_NAME}"
  sleep 1
  echo -e "${GREEN}[+] Service ${SERVICE_NAME} started! Config saved to ${cfg_file}${NC}"
  systemctl status "${SERVICE_NAME}" --no-pager -l | head -n 15 || true
  pause_enter
}

while true; do
  show_header
  read -rp "Select option [0-9]: " choice
  case "${choice}" in
    1)
      read -rp "Listen duration in seconds [20]: " dur
      DURATION="${dur:-20}" bash "${SCRIPT_DIR}/check-spoof.sh" recv
      pause_enter
      ;;
    2)
      read -rp "Target server real IPv4: " t_ip
      read -rp "Source IP to test (spoofed IP or this server's real IP): " s_ip
      read -rp "Target port [8090]: " t_port
      bash "${SCRIPT_DIR}/check-spoof.sh" send "${t_ip}" "${s_ip}" "${t_port:-8090}"
      pause_enter
      ;;
    3) configure_and_install_service 0 ;;
    4) configure_and_install_service 1 ;;
    5) build_binary ;;
    6)
      systemctl status "${SERVICE_NAME}" --no-pager || true
      echo -e "${CYAN}--- Recent Logs (Ctrl+C to exit) ---${NC}"
      journalctl -u "${SERVICE_NAME}" -n 40 -f || true
      ;;
    7)
      systemctl restart "${SERVICE_NAME}" && echo -e "${GREEN}[+] Restarted.${NC}" || echo -e "${RED}[-] Failed.${NC}"
      pause_enter
      ;;
    8)
      systemctl stop "${SERVICE_NAME}" 2>/dev/null || true
      systemctl disable "${SERVICE_NAME}" 2>/dev/null || true
      rm -f "/etc/systemd/system/${SERVICE_NAME}.service"
      systemctl daemon-reload
      echo -e "${YELLOW}[+] Service stopped and removed.${NC}"
      pause_enter
      ;;
    9)
      echo -e "${YELLOW}[*] Pulling latest updates...${NC}"
      git -C "${ROOT_DIR}" pull --ff-only || echo -e "${RED}[-] Git pull failed (private repo may need credentials).${NC}"
      pause_enter
      ;;
    0) exit 0 ;;
    *)
      echo -e "${RED}Invalid option.${NC}"
      sleep 1
      ;;
  esac
done

#!/usr/bin/env bash
# One-click Spoof-Tunnel connectivity & spoofing checker (Iran <-> Kharej)
# Usage:
#   Server (receiver): sudo bash check-spoof.sh recv
#   Client (sender):   sudo bash check-spoof.sh send <TARGET_REAL_IP> <SPOOF_SRC_IP> [PORT]
set -euo pipefail

MODE="${1:-}"
TARGET_IP="${2:-}"
SPOOF_IP="${3:-}"
PORT="${4:-8090}"
DURATION="${DURATION:-20}"

if [[ $EUID -ne 0 ]]; then
  echo "[-] Must run as root (CAP_NET_RAW required)."
  exit 1
fi

PROTOS=("icmp:1" "icmpv6:58" "tcp:6" "udp:17" "gre:47" "ipip:4" "esp:50" "sctp:132")

if [[ "$MODE" == "recv" ]]; then
  echo "=== Spoof-Tunnel One-Click Checker (RECEIVER) ==="
  echo "[*] Listening for ${DURATION}s on: icmp, icmpv6, tcp, udp, gre, ipip, esp, sctp..."
  if ! command -v python3 >/dev/null 2>&1; then
    echo "[-] python3 is required for receiver mode."
    exit 1
  fi
  python3 - "$DURATION" <<'PY'
import select, socket, sys, time

duration = int(sys.argv[1])
protos = [
    ("icmp", 1), ("icmpv6", 58), ("tcp", 6), ("udp", 17),
    ("gre", 47), ("ipip", 4), ("esp", 50), ("sctp", 132),
]
sockets = {}
counts = {name: {} for name, _ in protos}
for name, num in protos:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_RAW, num)
        s.setblocking(False)
        sockets[s] = name
    except Exception as e:
        print(f"[!] Cannot open proto {name} ({num}): {e}")

end = time.time() + duration
marker = b"SPOOFCHK"
while time.time() < end:
    r, _, _ = select.select(list(sockets.keys()), [], [], 0.5)
    for s in r:
        try:
            data, addr = s.recvfrom(4096)
        except Exception:
            continue
        if marker in data:
            name = sockets[s]
            src = addr[0]
            counts[name][src] = counts[name].get(src, 0) + 1

for s in sockets:
    s.close()

print("\n=== RESULTS (OPEN = spoofing passed!) ===")
for name, num in protos:
    if counts[name]:
        details = ", ".join(f"{ip} ({cnt} pkts)" for ip, cnt in counts[name].items())
        print(f"  [OPEN]   {name:7s} (proto {num:3d}) -> {details}")
    else:
        print(f"  [CLOSED] {name:7s} (proto {num:3d})")
PY
  exit 0
fi

if [[ "$MODE" == "send" ]]; then
  if [[ -z "$TARGET_IP" || -z "$SPOOF_IP" ]]; then
    echo "Usage: sudo bash check-spoof.sh send <TARGET_REAL_IP> <SPOOF_SRC_IP> [PORT]"
    exit 1
  fi
  echo "=== Spoof-Tunnel One-Click Checker (SENDER) ==="
  echo "[*] Sending spoofed probes: src=${SPOOF_IP} -> dst=${TARGET_IP}:${PORT}"
  python3 - "$TARGET_IP" "$SPOOF_IP" "$PORT" <<'PY'
import socket, struct, sys, time

dst_ip = sys.argv[1]
src_ip = sys.argv[2]
dst_port = int(sys.argv[3])
marker = b"SPOOFCHK_v32"

def csum(data):
    if len(data) % 2:
        data += b"\x00"
    s = sum(struct.unpack("!%dH" % (len(data)//2), data))
    while s > 0xffff:
        s = (s & 0xffff) + (s >> 16)
    return (~s) & 0xffff

def build_ip(proto, payload):
    ver_ihl = (4 << 4) + 5
    total = 20 + len(payload)
    ip_id = int(time.time() * 1000) & 0xffff
    hdr = struct.pack("!BBHHHBBH4s4s", ver_ihl, 0, total, ip_id, 0, 64, proto, 0,
                      socket.inet_aton(src_ip), socket.inet_aton(dst_ip))
    ch = csum(hdr)
    hdr = struct.pack("!BBHHHBBH4s4s", ver_ihl, 0, total, ip_id, 0, 64, proto, ch,
                      socket.inet_aton(src_ip), socket.inet_aton(dst_ip))
    return hdr + payload

def make_payload(proto):
    if proto == 1: # ICMP Echo
        h = struct.pack("!BBHHH", 8, 0, 0, 0x1234, 1) + marker
        ch = csum(h)
        return struct.pack("!BBHHH", 8, 0, ch, 0x1234, 1) + marker
    if proto == 58: # ICMPv6 Echo over IPv4
        h = struct.pack("!BBHHH", 128, 0, 0, 0x1234, 1) + marker
        ch = csum(h)
        return struct.pack("!BBHHH", 128, 0, ch, 0x1234, 1) + marker
    if proto == 6: # TCP SYN
        return struct.pack("!HHLLBBHHH", 443, dst_port, 1, 0, 0x50, 0x02, 65535, 0, 0) + marker
    if proto == 17: # UDP
        u = struct.pack("!HHHH", 443, dst_port, 8 + len(marker), 0)
        return u + marker
    if proto == 47: # GRE
        return struct.pack("!HH", 0, 0x0800) + marker
    if proto == 50: # ESP
        return struct.pack("!II", 0x53504f4f, 1) + marker
    if proto == 132: # SCTP
        return struct.pack("!HHII", 443, dst_port, 1, 0) + marker
    return marker

s = socket.socket(socket.AF_INET, socket.SOCK_RAW, socket.IPPROTO_RAW)
s.setsockopt(socket.IPPROTO_IP, socket.IP_HDRINCL, 1)

protos = [
    ("icmp", 1), ("icmpv6", 58), ("tcp", 6), ("udp", 17),
    ("gre", 47), ("ipip", 4), ("esp", 50), ("sctp", 132),
]
for name, num in protos:
    pkt = build_ip(num, make_payload(num))
    for _ in range(3):
        s.sendto(pkt, (dst_ip, 0))
        time.sleep(0.05)
    print(f"  [SENT] {name:7s} (proto {num:3d}) x3 -> {dst_ip}")

s.close()
print("[+] Done! Check the receiver output to see which protocols show [OPEN].")
PY
  exit 0
fi

echo "Usage:"
echo "  On receiver server: sudo bash check-spoof.sh recv"
echo "  On sender server:   sudo bash check-spoof.sh send <TARGET_REAL_IP> <SPOOF_SRC_IP> [PORT]"
exit 1

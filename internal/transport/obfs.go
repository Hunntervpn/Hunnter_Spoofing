package transport

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"math/big"
	"sync"
)

// Obfuscator applies lightweight, zero-dependency DPI obfuscation inspired by AmneziaWG:
//   - Optional random padding (defeats static packet-size fingerprinting, e.g. WireGuard 148/92-byte handshakes)
//   - Optional keyed XOR stream with a fresh 4-byte random nonce per packet
//   - Optional 2-byte magic tag verification so probes and stray packets are dropped instantly
//   - Optional duplicate-packet suppression via a compact ring buffer when DupPackets > 1
//
// Wire format (when enabled):
//   [nonce:4][masked(tag:2 + padLen:1 + payloadLen:2 + payload + randomPad)]
type Obfuscator struct {
	key    [32]byte
	useKey bool
	tag    [2]byte
	padMin int
	padMax int

	dedupMu   sync.Mutex
	dedupRing [256]uint32
	dedupIdx  int
	useDedup  bool
}

const obfsHeaderLen = 4 + 2 + 1 + 2 // nonce(4) + tag(2) + padLen(1) + payloadLen(2)

// NewObfuscator builds an Obfuscator. Returns nil if no obfuscation or padding is requested.
func NewObfuscator(key string, padMin, padMax int, dedup bool) *Obfuscator {
	if padMin < 0 {
		padMin = 0
	}
	if padMax < padMin {
		padMax = padMin
	}
	if padMax > 255 {
		padMax = 255
	}
	if key == "" && padMax == 0 && !dedup {
		return nil
	}

	o := &Obfuscator{
		padMin:   padMin,
		padMax:   padMax,
		useDedup: dedup,
	}
	if key != "" {
		o.key = sha256.Sum256([]byte(key))
		o.useKey = true
		o.tag[0] = o.key[0] ^ 0xA5
		o.tag[1] = o.key[1] ^ 0x5A
	} else {
		o.tag[0] = 0x53
		o.tag[1] = 0x54
	}
	return o
}

// Wrap obfuscates and optionally pads a payload into a new packet slice.
func (o *Obfuscator) Wrap(payload []byte) []byte {
	if o == nil {
		return payload
	}
	padLen := o.randomPadLen()
	out := make([]byte, obfsHeaderLen+len(payload)+padLen)

	// Fresh 4-byte random nonce per packet
	_, _ = rand.Read(out[:4])
	nonce := out[:4]

	out[4] = o.tag[0]
	out[5] = o.tag[1]
	out[6] = byte(padLen)
	binary.BigEndian.PutUint16(out[7:9], uint16(len(payload)))
	copy(out[9:9+len(payload)], payload)
	if padLen > 0 {
		_, _ = rand.Read(out[9+len(payload):])
	}

	if o.useKey {
		o.xorStream(out[4:], nonce)
	}
	return out
}

// Unwrap validates and reverses Wrap. Returns (payload, true) on success or (nil, false) if invalid/duplicate.
func (o *Obfuscator) Unwrap(pkt []byte) ([]byte, bool) {
	if o == nil {
		return pkt, true
	}
	if len(pkt) < obfsHeaderLen {
		return nil, false
	}

	nonce := pkt[:4]
	body := make([]byte, len(pkt)-4)
	copy(body, pkt[4:])
	if o.useKey {
		o.xorStream(body, nonce)
	}

	if body[0] != o.tag[0] || body[1] != o.tag[1] {
		return nil, false
	}
	padLen := int(body[2])
	payloadLen := int(binary.BigEndian.Uint16(body[3:5]))
	if 5+payloadLen+padLen != len(body) {
		return nil, false
	}

	if o.useDedup {
		nonceVal := binary.BigEndian.Uint32(nonce)
		o.dedupMu.Lock()
		for i := range o.dedupRing {
			if o.dedupRing[i] == nonceVal {
				o.dedupMu.Unlock()
				return nil, false
			}
		}
		o.dedupRing[o.dedupIdx] = nonceVal
		o.dedupIdx = (o.dedupIdx + 1) % len(o.dedupRing)
		o.dedupMu.Unlock()
	}

	return body[5 : 5+payloadLen], true
}

func (o *Obfuscator) xorStream(data []byte, nonce []byte) {
	for i := range data {
		data[i] ^= o.key[i%len(o.key)] ^ nonce[i&3]
	}
}

func (o *Obfuscator) randomPadLen() int {
	if o.padMax <= o.padMin {
		return o.padMin
	}
	diff := int64(o.padMax - o.padMin + 1)
	n, err := rand.Int(rand.Reader, big.NewInt(diff))
	if err != nil {
		return o.padMin
	}
	return o.padMin + int(n.Int64())
}

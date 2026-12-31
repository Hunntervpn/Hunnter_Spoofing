"use client";

export function FiberOverlay() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="none"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        zIndex: -1,
        pointerEvents: "none",
        opacity: 0.72,
      }}
    >
      <defs>
        <filter id="neonGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="cableCyan" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
          <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cableViolet" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0" />
          <stop offset="50%" stopColor="#a78bfa" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Subtle base fiber cables */}
      <g fill="none" stroke="rgba(148,163,184,0.10)" strokeWidth="1.2">
        <path d="M -40 160 C 260 160, 420 260, 720 260 S 1180 140, 1480 140" />
        <path d="M -40 740 C 300 740, 460 610, 760 610 S 1160 720, 1480 720" />
        <path d="M 180 -20 C 180 280, 320 420, 320 920" />
        <path d="M 1260 -20 C 1260 280, 1120 420, 1120 920" />
      </g>

      {/* Smooth neon light pulses traveling inside the cables */}
      <g fill="none" strokeWidth="2.2" strokeLinecap="round" filter="url(#neonGlow)">
        <path
          d="M -40 160 C 260 160, 420 260, 720 260 S 1180 140, 1480 140"
          stroke="url(#cableCyan)"
          strokeDasharray="110 1550"
          className="fiber-pulse-1"
        />
        <path
          d="M -40 740 C 300 740, 460 610, 760 610 S 1160 720, 1480 720"
          stroke="url(#cableViolet)"
          strokeDasharray="95 1600"
          className="fiber-pulse-2"
        />
        <path
          d="M 180 -20 C 180 280, 320 420, 320 920"
          stroke="url(#cableCyan)"
          strokeDasharray="80 1100"
          className="fiber-pulse-3"
        />
        <path
          d="M 1260 -20 C 1260 280, 1120 420, 1120 920"
          stroke="url(#cableViolet)"
          strokeDasharray="80 1100"
          className="fiber-pulse-4"
        />
      </g>
    </svg>
  );
}

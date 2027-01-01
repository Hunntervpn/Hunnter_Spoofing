"use client";

export function FiberOverlay() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        zIndex: -1,
        pointerEvents: "none",
        mixBlendMode: "screen",
        opacity: 0.68,
      }}
    >
      <defs>
        <filter id="cableGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="pulseCyan" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
          <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="pulseMagenta" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#c084fc" stopOpacity="0" />
          <stop offset="50%" stopColor="#d946ef" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="pulseLime" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#a3e635" stopOpacity="0" />
          <stop offset="50%" stopColor="#84cc16" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Clean, sleek neon pulses tracing along floor & ceiling datacenter cable bundles */}
      <g fill="none" strokeWidth="2.3" strokeLinecap="round" filter="url(#cableGlow)">
        {/* Left floor cable bundles */}
        <path
          d="M 110 905 C 320 845, 530 780, 560 660 C 575 600, 510 530, 495 450"
          stroke="url(#pulseMagenta)"
          strokeDasharray="85 1500"
          className="fiber-pulse-1"
        />
        <path
          d="M 275 905 C 445 832, 595 760, 610 650 C 620 580, 540 500, 515 415"
          stroke="url(#pulseLime)"
          strokeDasharray="75 1450"
          className="fiber-pulse-2"
        />
        {/* Right floor cable bundles */}
        <path
          d="M 1330 905 C 1120 845, 910 780, 880 660 C 865 600, 930 530, 945 450"
          stroke="url(#pulseCyan)"
          strokeDasharray="85 1500"
          className="fiber-pulse-1"
        />
        <path
          d="M 1165 905 C 995 832, 845 760, 830 650 C 820 580, 900 500, 925 415"
          stroke="url(#pulseMagenta)"
          strokeDasharray="75 1450"
          className="fiber-pulse-2"
        />
        {/* Top ceiling cable trays */}
        <path
          d="M 540 -10 L 690 275"
          stroke="url(#pulseCyan)"
          strokeDasharray="60 1050"
          className="fiber-pulse-3"
        />
        <path
          d="M 900 -10 L 750 275"
          stroke="url(#pulseLime)"
          strokeDasharray="60 1050"
          className="fiber-pulse-4"
        />
      </g>
    </svg>
  );
}

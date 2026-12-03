import { useEffect, useState } from 'react';

const STATUS_MESSAGES = [
  'Initializing Workshop Bays & Job Cards...',
  'Syncing Vehicle Diagnostics & Inventory...',
  'Connecting Cloud Garage Telemetry...',
];

function BmwMCompetitionWheel({
  cx,
  cy,
  caliperSide,
}: {
  cx: number;
  cy: number;
  caliperSide: 'front' | 'rear';
}) {
  const spokeAngles = [0, 72, 144, 216, 288];

  return (
    <g transform={`translate(${cx}, ${cy})`}>
      {/* Low-profile Michelin Pilot Sport tire */}
      <circle r="30" fill="#06080e" stroke="#1e293b" strokeWidth="2.4" />
      <circle r="25.5" fill="none" stroke="#1e293b" strokeWidth="0.8" strokeOpacity="0.6" />
      <circle r="24" fill="#090c14" />

      {/* Cross-drilled M Compound brake disc */}
      <circle r="18" fill="#182234" stroke="#475569" strokeWidth="0.9" />
      <circle r="14" fill="none" stroke="#64748b" strokeWidth="0.6" strokeDasharray="1.8 3" />

      {/* M Sport 6-piston orange brake caliper */}
      {caliperSide === 'rear' ? (
        <path d="M 8 -14 A 16.5 16.5 0 0 1 16.5 4 L 10.5 4 A 10.5 10.5 0 0 0 5 -9 Z" fill="#f95932" />
      ) : (
        <path d="M -16.5 4 A 16.5 16.5 0 0 1 -8 -14 L -5 -9 A 10.5 10.5 0 0 0 -10.5 4 Z" fill="#f95932" />
      )}

      {/* Spinning BMW M Y-Spoke Competition forged rim */}
      <g className="car-wheel-spin">
        <circle r="22.8" fill="none" stroke="url(#bmwRimGrad)" strokeWidth="2.1" />
        <circle r="20.6" fill="none" stroke="#94a3b8" strokeOpacity="0.28" strokeWidth="0.7" />
        {spokeAngles.map((deg) => (
          <g key={deg} transform={`rotate(${deg})`}>
            <line
              x1="-1.9"
              y1="-5.2"
              x2="-5.4"
              y2="-21.4"
              stroke="url(#bmwRimGrad)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="1.9"
              y1="-5.2"
              x2="5.4"
              y2="-21.4"
              stroke="url(#bmwRimGrad)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        ))}
        {/* Center lock / BMW hub cap */}
        <circle r="5.6" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.1" />
        <circle r="2.2" fill="#f95932" />
      </g>
    </g>
  );
}

/**
 * Full-screen dark automotive loading screen featuring an animated BMW M-style Coupe.
 */
export default function CarLoadingScreen() {
  const [statusIdx, setStatusIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const statusTimer = window.setInterval(() => {
      setStatusIdx((prev) => (prev + 1) % STATUS_MESSAGES.length);
    }, 1500);

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const next = 95 * (1 - Math.exp(-elapsed / 1600));
      setProgress(Math.min(95, next));
      if (next < 94.9) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearInterval(statusTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="relative flex-1 min-h-0 w-full flex flex-col items-center justify-center overflow-hidden bg-[#05070b] text-white select-none font-sans px-6">
      <style>{`
        @keyframes carWheelSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes carChassisBreath {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-1.2px); }
        }
        @keyframes carRoadDash {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: 112; }
        }
        @keyframes carWindFlow {
          0% { transform: translateX(48px); opacity: 0; }
          25% { opacity: 0.52; }
          100% { transform: translateX(-280px); opacity: 0; }
        }
        @keyframes carHeadlightPulse {
          0%, 100% { opacity: 0.58; }
          50% { opacity: 0.94; }
        }
        @keyframes carLoaderSweep {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(260%); }
        }
        .car-wheel-spin {
          transform-box: fill-box;
          transform-origin: center;
          animation: carWheelSpin 0.44s linear infinite !important;
        }
        .car-chassis-motion {
          animation: carChassisBreath 0.7s ease-in-out infinite !important;
        }
        .car-road-track {
          stroke-dasharray: 32 24;
          animation: carRoadDash 0.38s linear infinite !important;
        }
        .car-wind-1 {
          animation: carWindFlow 1.1s linear infinite !important;
        }
        .car-wind-2 {
          animation: carWindFlow 1.4s linear infinite 0.35s !important;
        }
        .car-wind-3 {
          animation: carWindFlow 0.95s linear infinite 0.7s !important;
        }
        .car-beam-glow {
          animation: carHeadlightPulse 1.8s ease-in-out infinite !important;
        }
        .car-loader-sweep {
          animation: carLoaderSweep 1.3s cubic-bezier(0.45, 0, 0.55, 1) infinite !important;
        }
      `}</style>

      {/* Subtle Ambient Spotlight Behind Car */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[680px] rounded-full blur-3xl opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(249, 89, 50, 0.35) 0%, rgba(15, 23, 42, 0.12) 52%, transparent 75%)',
        }}
      />

      {/* Center Stage */}
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
        {/* BMW M-Style Coupe Illustration */}
        <div className="relative w-full max-w-[530px] mb-5">
          {/* Floor Underglow */}
          <div
            className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 h-5 w-80 rounded-full blur-xl opacity-60"
            style={{ background: 'rgba(249, 89, 50, 0.42)' }}
          />

          <svg
            viewBox="0 0 600 185"
            className="w-full h-auto overflow-visible drop-shadow-[0_14px_24px_rgba(0,0,0,0.92)]"
            aria-label="Animated BMW M Coupe loading illustration"
          >
            <defs>
              {/* Metallic frozen dark-grey M body paint */}
              <linearGradient id="bmwBodyPaint" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="20%" stopColor="#334155" />
                <stop offset="52%" stopColor="#1e293b" />
                <stop offset="86%" stopColor="#0f172a" />
                <stop offset="100%" stopColor="#070a12" />
              </linearGradient>

              {/* Sharp BMW shoulder crease highlight */}
              <linearGradient id="bmwCreaseGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.18" />
                <stop offset="35%" stopColor="#f1f5f9" stopOpacity="0.6" />
                <stop offset="70%" stopColor="#cbd5e1" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.1" />
              </linearGradient>

              {/* Smoked coupe glass */}
              <linearGradient id="bmwGlassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1e293b" />
                <stop offset="48%" stopColor="#0a101d" />
                <stop offset="100%" stopColor="#03050a" />
              </linearGradient>

              {/* Forged alloy metallic rim */}
              <linearGradient id="bmwRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f1f5f9" />
                <stop offset="50%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>

              {/* Headlight Laser LED Beam */}
              <linearGradient id="bmwHeadBeam" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#fff7ed" stopOpacity="0.7" />
                <stop offset="28%" stopColor="#f95932" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#f95932" stopOpacity="0" />
              </linearGradient>

              {/* Taillight L-Blade Glow */}
              <linearGradient id="bmwTailGlow" x1="100%" y1="50%" x2="0%" y2="50%">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.78" />
                <stop offset="45%" stopColor="#f95932" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#f95932" stopOpacity="0" />
              </linearGradient>

              <radialGradient id="bmwWellShadow" cx="50%" cy="55%" r="50%">
                <stop offset="55%" stopColor="#020307" />
                <stop offset="100%" stopColor="#0b101b" />
              </radialGradient>
            </defs>

            {/* Aerodynamic Airflow Lines */}
            <g fill="none" strokeLinecap="round">
              <path
                d="M 160 44 C 218 28, 298 28, 368 42"
                stroke="#94a3b8"
                strokeOpacity="0.22"
                strokeWidth="1"
                className="car-wind-2"
              />
              <line x1="425" y1="54" x2="500" y2="54" stroke="#f95932" strokeOpacity="0.45" strokeWidth="1.2" className="car-wind-1" />
              <line x1="385" y1="68" x2="475" y2="68" stroke="#cbd5e1" strokeOpacity="0.25" strokeWidth="1" className="car-wind-3" />
            </g>

            {/* Laser LED Headlight Beam */}
            <polygon
              points="512,92 612,74 612,138 510,106"
              fill="url(#bmwHeadBeam)"
              className="car-beam-glow"
            />

            {/* Rear LED Taillight Motion Trail */}
            <polygon
              points="76,84 10,83 18,91 76,90"
              fill="url(#bmwTailGlow)"
              className="car-beam-glow"
            />

            {/* Contact Shadow */}
            <ellipse cx="300" cy="154" rx="232" ry="6" fill="#000000" opacity="0.88" />

            {/* Moving BMW M4/M8 Coupé Chassis */}
            <g className="car-chassis-motion">
              {/* Wheel Arch Wells */}
              <path d="M 122 131 A 40 40 0 0 1 202 131 Z" fill="url(#bmwWellShadow)" />
              <path d="M 402 131 A 40 40 0 0 1 482 131 Z" fill="url(#bmwWellShadow)" />

              {/* Subtle M Carbon Gurney Lip Spoiler */}
              <path d="M 76 78 L 96 74 L 114 78 L 92 82 Z" fill="#090d16" />

              {/* Signature BMW M4 Coupé Body Shell (long hood + notched deck + shark-nose) */}
              <path
                d="M 80 124
                   L 75 104
                   C 74 92, 76 84, 83 80
                   L 132 75
                   C 162 50, 198 37, 250 37
                   L 302 38
                   C 326 39, 348 56, 374 72
                   L 498 83
                   C 514 85, 524 91, 526 98
                   L 518 119
                   L 525 126
                   L 480 129
                   A 38 38 0 0 0 404 129
                   L 200 129
                   A 38 38 0 0 0 124 129
                   L 82 128 Z"
                fill="url(#bmwBodyPaint)"
                stroke="#475569"
                strokeOpacity="0.62"
                strokeWidth="0.9"
              />

              {/* Power-Dome Hood Bulge Crease */}
              <path
                d="M 380 73 C 418 71, 456 75, 492 81"
                fill="none"
                stroke="url(#bmwCreaseGrad)"
                strokeWidth="1.4"
                strokeLinecap="round"
              />

              {/* Iconic Roofline & Crisp Shoulder Character Line */}
              <path
                d="M 134 74 C 164 50, 200 38, 252 38 L 302 39 C 325 40, 347 56, 372 72"
                fill="none"
                stroke="url(#bmwCreaseGrad)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M 98 87 L 392 86 C 436 86, 474 88, 504 92"
                fill="none"
                stroke="url(#bmwCreaseGrad)"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* Side Cabin Glass with Iconic BMW Hofmeister Kink at C-Pillar */}
              <path
                d="M 164 70
                   L 174 62
                   C 192 48, 222 42, 260 42
                   L 298 43
                   C 318 44, 340 58, 362 73
                   L 172 73
                   L 164 70 Z"
                fill="url(#bmwGlassGrad)"
                stroke="#475569"
                strokeOpacity="0.72"
                strokeWidth="0.9"
              />
              {/* Glossy Glass Top Reflection & B-Pillar */}
              <line x1="266" y1="42" x2="258" y2="73" stroke="#0b0f18" strokeWidth="3.6" />
              <path
                d="M 186 58 C 216 46, 258 45, 296 47"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.18"
                strokeWidth="1.2"
                strokeLinecap="round"
              />

              {/* BMW M Twin-Stalk Aerodynamic Wing Mirror */}
              <path
                d="M 332 71 L 348 64 C 354 62, 357 67, 352 72 L 336 74 Z"
                fill="#0f172a"
                stroke="#64748b"
                strokeWidth="0.75"
              />

              {/* Door Cut Lines & Flush Handle */}
              <path
                d="M 218 76 C 214 93, 214 110, 219 124"
                fill="none"
                stroke="#070a12"
                strokeWidth="1.1"
                opacity="0.8"
              />
              <path
                d="M 358 76 C 362 93, 360 110, 353 124"
                fill="none"
                stroke="#070a12"
                strokeWidth="1.1"
                opacity="0.8"
              />
              <rect x="234" y="89" width="16" height="2.4" rx="1.2" fill="#94a3b8" opacity="0.65" />

              {/* BMW M Fender Air Breather Vent behind Front Arch */}
              <path
                d="M 378 96 L 394 94 L 392 114 L 376 114 Z"
                fill="#05070c"
                stroke="#475569"
                strokeWidth="0.7"
              />
              <line x1="382" y1="95" x2="380" y2="113" stroke="#f95932" strokeOpacity="0.85" strokeWidth="1.2" />

              {/* Sculpted Lower M Side Crease & Carbon Side Skirt */}
              <path
                d="M 212 114 L 372 112"
                fill="none"
                stroke="#070a12"
                strokeWidth="1.4"
                opacity="0.85"
              />
              <rect x="200" y="125" width="204" height="4" rx="1.5" fill="#070a12" />
              <rect x="210" y="127.4" width="184" height="1.3" rx="0.65" fill="#f95932" opacity="0.75" />

              {/* Wheel Arch Flare Highlights */}
              <path
                d="M 121 127 A 41 41 0 0 1 203 127"
                fill="none"
                stroke="#64748b"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              <path
                d="M 401 127 A 41 41 0 0 1 483 127"
                fill="none"
                stroke="#64748b"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />

              {/* Carbon Front Splitter & Aggressive Bumper Intake */}
              <path d="M 480 125 L 529 125 L 524 130 L 478 130 Z" fill="#090d16" />
              <path d="M 498 111 L 520 111 L 516 121 L 494 120 Z" fill="#05070c" />

              {/* Rear Diffuser & Quad Exhaust Hint */}
              <path d="M 74 118 L 122 124 L 122 129 L 79 127 Z" fill="#070a12" />
              <ellipse cx="82" cy="126" rx="4" ry="2.2" fill="#334155" stroke="#94a3b8" strokeWidth="0.6" />

              {/* Signature BMW Twin-Chevron LED Headlight */}
              <path
                d="M 486 89 L 522 93 C 525 96, 524 102, 517 103 L 490 98 Z"
                fill="#0b101b"
                stroke="#475569"
                strokeWidth="0.6"
              />
              {/* Twin Iconic BMW DRL Blades */}
              <path
                d="M 492 94 L 502 99 L 509 94 M 506 95 L 515 100 L 521 95"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 492 98 L 519 101"
                fill="none"
                stroke="#f95932"
                strokeWidth="1.1"
                strokeLinecap="round"
              />

              {/* Iconic BMW L-Shaped Laser Taillight */}
              <path
                d="M 76 83 L 104 83 L 100 87 L 80 87 L 80 91 L 75 91 Z"
                fill="#ef4444"
              />
              <path
                d="M 77 85 L 101 85"
                fill="none"
                stroke="#fecaca"
                strokeWidth="1"
              />

              {/* M Competition Forged Wheels */}
              <BmwMCompetitionWheel cx={162} cy={124} caliperSide="rear" />
              <BmwMCompetitionWheel cx={442} cy={124} caliperSide="front" />
            </g>

            {/* Scrolling Asphalt Speed Track */}
            <line
              x1="20"
              y1="155"
              x2="580"
              y2="155"
              stroke="#1e293b"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <line
              x1="28"
              y1="163"
              x2="572"
              y2="163"
              stroke="#f95932"
              strokeOpacity="0.58"
              strokeWidth="2"
              strokeLinecap="round"
              className="car-road-track"
            />
          </svg>
        </div>

        {/* Sleek Single-Pass Animated Progress Bar */}
        <div className="w-full max-w-xs mb-4">
          <div className="relative w-full h-1.5 rounded-full bg-white/10 overflow-hidden border border-white/10 shadow-inner">
            <div
              className="relative h-full rounded-full overflow-hidden shadow-[0_0_14px_rgba(249,89,50,0.75)]"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #ea580c 0%, #f95932 65%, #ff9b71 100%)',
              }}
            >
              <div
                className="absolute inset-y-0 w-1/2 car-loader-sweep"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.55) 50%, transparent 100%)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Pure White Loading Headline + Subtle Telemetry Subtext */}
        <p className="crm-heading-font text-white text-sm tracking-[0.18em] uppercase font-bold">
          Loading Workshop System...
        </p>
        <p className="mt-1.5 text-xs text-white/70 font-medium tracking-wide transition-opacity duration-300">
          {STATUS_MESSAGES[statusIdx]}
        </p>
      </div>
    </div>
  );
}

/**
 * Visual rendering for the titration workspace (2.5D SVG, design canvas 470 x 740).
 * Presentation only: every quantity shown here is passed in from the simulation
 * state; this module performs no measurement or calculation of its own.
 * Hit areas, readouts and the magnifier remain in TitrationAssembly.
 */
import type { CSSProperties } from "react";

export type BenchArtProps = {
  /** Burette liquid remaining, 0-100 percent of capacity. */
  buretteFill: number;
  /** Flask liquid height, 0-76 (the simulation's display scale). */
  flaskFill: number;
  /** Flask liquid colour from the indicator model; undefined while empty. */
  flaskColour?: string;
  /** Stopcock state: "none" = closed, otherwise open while delivering. */
  flow: "none" | "drops" | "stream";
  /** Reagent labels taken from the experiment's own material names. */
  reagentA: string;
  reagentB: string;
  /** Burette scale ticks (mL). Educational scale, not an instrument specification. */
  scaleMax: number;
  /** Simulation phase: endpoint and overshoot mark the flask outline. */
  phase?: string;
  /** True during the indicator swirl (a preparation animation, not a measurement). */
  swirl?: boolean;
};

const TUBE = { x: 213, w: 44, top: 4, bottom: 378 };
const FLASK = { cx: 235, neckTop: 500, base: 652 };

const FLASK_PATH =
  "M224,500 L246,500 L246,540 Q262,548 300,642 Q304,650 294,652 L176,652 Q166,650 170,642 Q208,548 224,540 Z";

export default function BenchArt({
  buretteFill,
  flaskFill,
  flaskColour,
  flow,
  reagentA,
  reagentB,
  scaleMax,
  phase,
  swirl = false,
}: BenchArtProps) {
  const outline =
    phase === "endpoint" ? "#8fe3b0" : phase === "overshot" ? "#ff9d7a" : "#e6f1f8";
  const remaining = Math.max(0, Math.min(100, buretteFill)) / 100;
  const meniscusY = TUBE.bottom - remaining * (TUBE.bottom - TUBE.top);
  const flaskH = Math.max(0, Math.min(76, flaskFill)) / 76;
  const flaskLiquidTop = FLASK.base - flaskH * 118;
  const open = flow !== "none";
  const handleAngle = open ? 0 : 90;

  // Educational scale: 1 mL minor ticks, 5 mL major ticks, reading downward.
  const ticks: { y: number; major: boolean; label?: string }[] = [];
  const span = TUBE.bottom - TUBE.top - 12;
  for (let mL = 0; mL <= scaleMax; mL += 1) {
    const y = TUBE.top + 6 + (mL / scaleMax) * span;
    const major = mL % 5 === 0;
    ticks.push({ y, major, label: major ? String(mL) : undefined });
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 470 740"
      width="470"
      height="740"
      className="pointer-events-none absolute left-0 top-0"
      style={{ overflow: "visible" } as CSSProperties}
    >
      <defs>
        {/* room: depth from a soft ambient light falling on the bench */}
        <radialGradient id="ba-room" cx="50%" cy="22%" r="75%">
          <stop offset="0" stopColor="#2c3742" stopOpacity="0.95" />
          <stop offset="0.55" stopColor="#141a21" stopOpacity="0.9" />
          <stop offset="1" stopColor="#07090c" stopOpacity="1" />
        </radialGradient>
        <radialGradient id="ba-light" cx="22%" cy="8%" r="60%">
          <stop offset="0" stopColor="#dfe9f2" stopOpacity="0.22" />
          <stop offset="1" stopColor="#dfe9f2" stopOpacity="0" />
        </radialGradient>
        {/* bench: dark composite with a satin sheen */}
        <linearGradient id="ba-bench" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a424c" />
          <stop offset="0.12" stopColor="#262d35" />
          <stop offset="1" stopColor="#101419" />
        </linearGradient>
        <linearGradient id="ba-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.1" />
          <stop offset="0.6" stopColor="#ffffff" stopOpacity="0.02" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        {/* brushed steel for the stand */}
        <linearGradient id="ba-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4a535d" />
          <stop offset="0.35" stopColor="#e4eaef" />
          <stop offset="0.5" stopColor="#aab5bf" />
          <stop offset="0.8" stopColor="#5a646e" />
          <stop offset="1" stopColor="#333b44" />
        </linearGradient>
        <linearGradient id="ba-base" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9d2da" />
          <stop offset="0.4" stopColor="#6b7681" />
          <stop offset="1" stopColor="#2b323a" />
        </linearGradient>
        <linearGradient id="ba-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6e4f1d" />
          <stop offset="0.4" stopColor="#f0cf86" />
          <stop offset="0.6" stopColor="#b48a3d" />
          <stop offset="1" stopColor="#4b3514" />
        </linearGradient>
        {/* glass: cylindrical tube with edge refraction */}
        <linearGradient id="ba-tube" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#dbe8f1" stopOpacity="0.16" />
          <stop offset="0.18" stopColor="#ffffff" stopOpacity="0.02" />
          <stop offset="0.7" stopColor="#ffffff" stopOpacity="0.05" />
          <stop offset="0.92" stopColor="#dbe8f1" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="ba-liquid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7fb2d4" stopOpacity="0.5" />
          <stop offset="0.45" stopColor="#bfe0f3" stopOpacity="0.55" />
          <stop offset="1" stopColor="#5d93b8" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="ba-flask" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e7f0f6" stopOpacity="0.22" />
          <stop offset="0.25" stopColor="#ffffff" stopOpacity="0.05" />
          <stop offset="0.75" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#e7f0f6" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="ba-tile" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d6dde3" />
        </linearGradient>
        <linearGradient id="ba-reagent" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5b6268" stopOpacity="0.5" />
          <stop offset="0.3" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="0.7" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#5b6268" stopOpacity="0.5" />
        </linearGradient>
        <clipPath id="ba-flask-clip">
          <path d={FLASK_PATH} />
        </clipPath>
        <filter id="ba-soft" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      {/* ---- room and light ---- */}
      <rect x="0" y="0" width="470" height="740" fill="url(#ba-room)" />
      <rect x="0" y="0" width="470" height="740" fill="url(#ba-light)" />

      {/* ---- bench (surface with a faint reflection of the apparatus) ---- */}
      <rect x="-20" y="650" width="510" height="110" fill="url(#ba-bench)" />
      <rect x="-20" y="650" width="510" height="2" fill="#9aa7b3" opacity="0.35" />
      <rect x="-20" y="652" width="510" height="2" fill="#000" opacity="0.4" />
      <rect x="-20" y="664" width="510" height="60" fill="url(#ba-sheen)" />

      {/* ---- retort stand: base, rod, clamp ---- */}
      <ellipse cx="235" cy="712" rx="168" ry="16" fill="#000" opacity="0.5" filter="url(#ba-soft)" />
      <rect x="82" y="694" width="306" height="16" rx="7" fill="url(#ba-base)" />
      <rect x="92" y="698" width="286" height="2" fill="#ffffff" opacity="0.28" />
      <rect x="128" y="62" width="11" height="640" rx="4" fill="url(#ba-steel)" />
      <rect x="128" y="62" width="2" height="640" fill="#ffffff" opacity="0.35" />
      {/* clamp boss on the rod */}
      <rect x="118" y="84" width="31" height="16" rx="4" fill="url(#ba-base)" />
      <rect x="118" y="84" width="31" height="2" fill="#ffffff" opacity="0.35" />
      {/* clamp arm reaching the burette */}
      <rect x="138" y="88" width="72" height="8" rx="3" fill="url(#ba-steel)" />
      {/* clamp jaws around the burette */}
      <rect x="203" y="82" width="12" height="32" rx="4" fill="url(#ba-base)" />
      <rect x="258" y="82" width="12" height="32" rx="4" fill="url(#ba-base)" />
      <rect x="203" y="82" width="2" height="32" fill="#ffffff" opacity="0.4" />
      {/* thumbscrew */}
      <circle cx="112" cy="92" r="7" fill="url(#ba-brass)" />
      <rect x="92" y="90" width="22" height="4" rx="2" fill="#5b4321" />

      {/* ---- burette: glass tube, scale, meniscus ---- */}
      <rect x={TUBE.x} y={TUBE.top} width={TUBE.w} height={TUBE.bottom - TUBE.top + 6} rx="6" fill="url(#ba-tube)" />
      {/* titrant stays below the meniscus; the space above is empty */}
      {remaining > 0 && (
        <g>
          <rect
            x={TUBE.x + 2}
            width={TUBE.w - 4}
            fill="url(#ba-liquid)"
            style={{ y: `${meniscusY}px`, height: `${TUBE.bottom - meniscusY}px`, transition: "y 180ms linear, height 180ms linear" }}
          />
          <rect
            x={TUBE.x + 2}
            width={TUBE.w - 4}
            height="2"
            fill="#f4fbff"
            opacity="0.9"
            style={{ y: `${meniscusY}px`, transition: "y 180ms linear" }}
          />
        </g>
      )}
      {ticks.map((t, i) => (
        <g key={i}>
          <line
            x1={TUBE.x + TUBE.w - (t.major ? 14 : 8)}
            x2={TUBE.x + TUBE.w - 2}
            y1={t.y}
            y2={t.y}
            stroke="#e9f1f7"
            strokeOpacity={t.major ? 0.9 : 0.45}
            strokeWidth={t.major ? 1 : 0.6}
          />
          {t.label && (
            <text
              x={TUBE.x + TUBE.w - 16}
              y={t.y + 3}
              textAnchor="end"
              fontSize="7"
              fill="#e9f1f7"
              fillOpacity="0.8"
              fontFamily="IBM Plex Mono, monospace"
            >
              {t.label}
            </text>
          )}
        </g>
      ))}
      {/* tube edges */}
      <rect x={TUBE.x} y={TUBE.top} width={TUBE.w} height={TUBE.bottom - TUBE.top + 6} rx="6" fill="none" stroke="#dbe8f1" strokeOpacity="0.55" strokeWidth="1.2" />

      {/* ---- stopcock: brass body with a handle that turns to open ---- */}
      <rect x="221" y="378" width="28" height="18" rx="4" fill="url(#ba-brass)" />
      <rect x="221" y="378" width="28" height="2" fill="#ffffff" opacity="0.5" />
      <g transform={`rotate(${handleAngle} 235 387)`} style={{ transition: "transform 540ms cubic-bezier(0.22,1,0.36,1)" }}>
        <rect x="232" y="356" width="6" height="30" rx="2" fill="url(#ba-brass)" />
      </g>

      {/* ---- tip ---- */}
      <path d="M231,396 L239,396 L237,432 L233,432 Z" fill="url(#ba-tube)" stroke="#dbe8f1" strokeOpacity="0.5" strokeWidth="0.8" />
      <path d="M233,420 L237,420 L237,432 L233,432 Z" fill="#9fc6e2" opacity={remaining > 0 ? 0.6 : 0} />

      {/* ---- observation surface: the flask rests on it ---- */}
      <ellipse cx="235" cy="663" rx="152" ry="7" fill="#000" opacity="0.55" filter="url(#ba-soft)" />
      <rect x="128" y="650" width="214" height="11" rx="4" fill="url(#ba-tile)" />
      <rect x="128" y="650" width="214" height="1.5" fill="#ffffff" />
      <rect x="128" y="659" width="214" height="2" fill="#7f8a94" opacity="0.5" />
      {/* contact shadow where the flask foot touches the tile */}
      <ellipse cx="235" cy="652" rx="70" ry="2.6" fill="#000" opacity="0.6" filter="url(#ba-soft)" />

      {/* ---- conical flask: glass, liquid clipped to the flask ---- */}
      <path d={FLASK_PATH} fill="url(#ba-flask)" />
      <g clipPath="url(#ba-flask-clip)">
        {flaskH > 0 && (
          <rect
            x="160"
            width="150"
            fill={flaskColour ?? "#a9d6ee"}
            opacity={flaskColour ? 0.85 : 0.35}
            style={{
              y: `${flaskLiquidTop}px`,
              height: `${FLASK.base - flaskLiquidTop}px`,
              transition: "y 500ms ease, height 500ms ease, fill 500ms ease",
            }}
          />
        )}
        {flaskH > 0 && (open || swirl) && (
          <ellipse cx="235" cy={flaskLiquidTop} rx="64" ry="2.4" fill="#e6f6ff" opacity="0.75" className="ba-wobble" />
        )}
        <rect x="186" y="560" width="4" height="84" fill="#ffffff" opacity="0.22" />
      </g>
      <path d={FLASK_PATH} fill="none" stroke={outline} strokeOpacity="0.7" strokeWidth={phase === "endpoint" || phase === "overshot" ? 1.8 : 1.2} />
      <path d="M246,500 L246,540" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1" fill="none" />
      <path d="M170,642 Q208,548 224,540" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1" fill="none" />

      {/* ---- reagent bottles: amber glass, labelled with the material names ---- */}
      <ReagentBottle x={362} label={reagentA} fill="#6e8fa0" cap="#2d3238" />
      <ReagentBottle x={400} label={reagentB} fill="#c4d6e0" cap="#3f4651" />
    </svg>
  );
}

function ReagentBottle({ x, label, fill, cap }: { x: number; label: string; fill: string; cap: string }) {
  const short = label.length > 12 ? `${label.slice(0, 11)}…` : label;
  return (
    <g>
      <ellipse cx={x + 17} cy="652" rx="20" ry="2.6" fill="#000" opacity="0.6" filter="url(#ba-soft)" />
      <rect x={x + 9} y="578" width="16" height="10" rx="2" fill={cap} />
      <rect x={x + 9} y="578" width="16" height="2" fill="#ffffff" opacity="0.3" />
      <rect x={x + 6} y="586" width="22" height="7" rx="2" fill={cap} />
      <path
        d={`M${x + 8},593 L${x + 4},606 Q${x + 2},612 ${x + 2},620 L${x + 2},640 Q${x + 2},650 ${x + 12},650 L${x + 22},650 Q${x + 32},650 ${x + 32},640 L${x + 32},620 Q${x + 32},612 ${x + 30},606 L${x + 26},593 Z`}
        fill={fill}
        opacity="0.35"
      />
      <path
        d={`M${x + 8},593 L${x + 4},606 Q${x + 2},612 ${x + 2},620 L${x + 2},640 Q${x + 2},650 ${x + 12},650 L${x + 22},650 Q${x + 32},650 ${x + 32},640 L${x + 32},620 Q${x + 32},612 ${x + 30},606 L${x + 26},593 Z`}
        fill="url(#ba-reagent)"
        stroke="#e6f1f8"
        strokeOpacity="0.5"
        strokeWidth="0.8"
      />
      <rect x={x + 2} y="622" width="30" height="16" fill="#f8f6f1" />
      <rect x={x + 2} y="622" width="30" height="1" fill="#c9bfae" />
      <text x={x + 17} y="628" textAnchor="middle" fontSize="5.5" fill="#1d1b1a" fontFamily="IBM Plex Mono, monospace">
        {short}
      </text>
      <rect x={x + 6} y="632" width="22" height="2" fill="#f26a21" opacity="0.7" />
    </g>
  );
}

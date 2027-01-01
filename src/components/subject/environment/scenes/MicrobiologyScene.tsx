/**
 * Pharmaceutical Microbiology scene: a microscope-centred teaching environment.
 * The field of view shows generic, illustrative shapes of common microbial
 * forms (cocci, bacilli, spirilla) as a magnification-inspired transition.
 * Educational and non-operational: no culture, staining or identification
 * procedure is described.
 */
import { useState } from "react";
import type { EnvironmentPalette } from "../../../../data/subjectEnvironments";
import SceneFrame, { type SceneItem } from "../SceneFrame";

type Power = "low" | "medium" | "high";
const SCALE: Record<Power, number> = { low: 1, medium: 2.1, high: 4.6 };
const POWER_LABEL: Record<Power, string> = { low: "Low power", medium: "Medium power", high: "High power" };

const ITEMS: SceneItem[] = [
  { key: "microscope", name: "Microscope", use: "A compound microscope. Light passes through the specimen and the lenses form a magnified image for observation.", hit: { x: 520, y: 70, w: 300, h: 410 } },
  { key: "objective", name: "Objective lenses", use: "Lenses on a rotating turret. Choosing a higher power magnifies the field but shows a smaller area.", hit: { x: 588, y: 236, w: 84, h: 90 } },
  { key: "slide", name: "Specimen slide", use: "A glass slide holding a prepared, illustrative sample. The sample on screen is a teaching drawing, not a real specimen.", hit: { x: 540, y: 318, w: 170, h: 60 } },
  { key: "field", name: "Field of view", use: "What the eye sees through the eyepiece. The shapes are generic teaching illustrations of common microbial forms.", hit: { x: 60, y: 60, w: 380, h: 400 } },
];

const FX = 250, FY = 262, FR = 166;

/** Generic teaching shapes, positioned around the field origin (0,0). */
const STRUCTURES = (
  <>
    {/* bacilli: rounded rods */}
    {[[-120, -60, -20], [-80, 40, 12], [-40, -100, 30], [30, -20, -10], [-10, 80, 6]].map(([x, y, r], i) => (
      <g key={`b${i}`} transform={`translate(${x} ${y}) rotate(${r})`}>
        <rect x={-22} y={-7} width={44} height={14} rx={7} fill="rgba(61,107,95,0.42)" stroke="rgba(61,107,95,0.8)" strokeWidth={1.2} />
        <line x1={-14} x2={14} y1={-2} y2={-2} stroke="rgba(255,255,255,0.7)" strokeWidth={1.4} />
      </g>
    ))}
    {/* cocci: clusters of spheres */}
    {[[70, -70], [96, -46], [80, -40]].map(([x, y], i) => (
      <circle key={`c${i}`} cx={x} cy={y} r={11} fill="rgba(79,143,127,0.4)" stroke="rgba(61,107,95,0.8)" strokeWidth={1.2} />
    ))}
    {[[-100, 90], [-82, 104], [-94, 116], [-112, 110]].map(([x, y], i) => (
      <circle key={`d${i}`} cx={x} cy={y} r={8} fill="rgba(79,143,127,0.4)" stroke="rgba(61,107,95,0.8)" strokeWidth={1} />
    ))}
    {/* spirillum: a helical outline */}
    <path d="M40,110 q10,-14 20,0 t20,0 t20,0 t20,0 t20,0" fill="none" stroke="rgba(61,107,95,0.8)" strokeWidth={4} strokeLinecap="round" />
    <path d="M40,110 q10,-14 20,0 t20,0 t20,0 t20,0 t20,0" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth={1} strokeLinecap="round" />
    {/* faint background texture */}
    {Array.from({ length: 26 }, (_, i) => (
      <circle key={`t${i}`} cx={-150 + ((i * 53) % 300)} cy={-150 + ((i * 97) % 300)} r={1.4} fill="rgba(61,107,95,0.18)" />
    ))}
  </>
);

export default function MicrobiologyScene({ palette }: { palette: EnvironmentPalette }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [power, setPower] = useState<Power>("low");
  const s = SCALE[power];
  const objectiveY = power === "low" ? 0 : power === "medium" ? 14 : 28;

  const art = (
    <>
      <defs>
        <linearGradient id="mb-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbfcfa" />
          <stop offset="1" stopColor="#e9efe9" />
        </linearGradient>
        <linearGradient id="mb-bench" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4ebe4" />
          <stop offset="1" stopColor="#d6e0d7" />
        </linearGradient>
        <linearGradient id="mb-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d8dcd6" />
          <stop offset="0.35" stopColor="#fbfcfa" />
          <stop offset="1" stopColor="#c3c9c2" />
        </linearGradient>
        <radialGradient id="mb-bezel" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#3b4a46" />
          <stop offset="1" stopColor="#1a2421" />
        </radialGradient>
        <radialGradient id="mb-field" cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e6efea" />
        </radialGradient>
        <clipPath id="mb-clip">
          <circle cx={FX} cy={FY} r={FR} />
        </clipPath>
      </defs>
      <rect x={-1500} y={-1000} width={4000} height={1440} fill="url(#mb-wall)" />
      <rect x={-1500} y={440} width={4000} height={800} fill="url(#mb-bench)" />
      <line x1={-1500} x2={2500} y1={440} y2={440} stroke="rgba(255,255,255,0.9)" strokeWidth={1.5} />

      {/* viewing screen: eyepiece field with bezel */}
      <circle cx={FX} cy={FY} r={FR + 18} fill="url(#mb-bezel)" />
      <circle cx={FX} cy={FY} r={FR + 6} fill="none" stroke="rgba(185,205,195,0.35)" strokeWidth={1} />
      <circle cx={FX} cy={FY} r={FR} fill="url(#mb-field)" />
      <g clipPath="url(#mb-clip)">
        <g style={{ transform: `translate(${FX}px, ${FY}px) scale(${s})`, transition: "transform 0.9s cubic-bezier(0.22,1,0.36,1)" }} className="env-field">
          {STRUCTURES}
        </g>
      </g>
      <circle cx={FX} cy={FY} r={FR} fill="none" stroke="rgba(61,107,95,0.25)" strokeWidth={2} />
      <text x={FX} y={FY + FR + 36} textAnchor="middle" fontSize={9} fill="#3d6b5f" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.6">
        {POWER_LABEL[power].toUpperCase()} · ILLUSTRATIVE
      </text>

      {/* microscope */}
      <Shadow cx={660} cy={456} rx={150} />
      <rect x={520} y={432} width={270} height={20} rx={9} fill="url(#mb-body)" stroke="rgba(29,27,26,0.2)" />
      <path d="M552,432 C560,400 604,392 650,392 L700,392 C740,392 776,402 786,432 Z" fill="url(#mb-body)" stroke="rgba(29,27,26,0.22)" strokeWidth={1} />
      <path d="M632,392 C628,320 614,264 604,214" fill="none" stroke="#c3c9c2" strokeWidth={34} strokeLinecap="round" />
      <path d="M632,392 C628,320 614,264 604,214" fill="none" stroke="url(#mb-body)" strokeWidth={26} strokeLinecap="round" />
      {/* focus knobs */}
      <circle cx={668} cy={330} r={16} fill="#eef2ee" stroke="rgba(29,27,26,0.25)" strokeWidth={1} />
      <circle cx={668} cy={330} r={6} fill="#c9d4cc" />
      <circle cx={668} cy={364} r={11} fill="#eef2ee" stroke="rgba(29,27,26,0.25)" strokeWidth={1} />
      {/* stage and slide */}
      <rect x={520} y={324} width={226} height={14} rx={3} fill="#e7ece8" stroke="rgba(29,27,26,0.25)" />
      <rect x={560} y={302} width={122} height={22} rx={2} fill="rgba(255,255,255,0.7)" stroke="rgba(29,27,26,0.22)" />
      <ellipse cx={620} cy={313} rx={32} ry={5} fill="rgba(79,143,127,0.35)" />
      <rect x={604} y={340} width={34} height={34} rx={4} fill="#dfe6e0" stroke="rgba(29,27,26,0.22)" />
      {/* objective turret */}
      <g style={{ transform: `translateY(${objectiveY}px)`, transition: "transform 0.6s cubic-bezier(0.22,1,0.36,1)" }}>
        <rect x={596} y={252} width={18} height={50} rx={5} fill="#e9eee9" stroke="rgba(29,27,26,0.25)" />
        <rect x={618} y={252} width={18} height={50} rx={5} fill="#e9eee9" stroke="rgba(29,27,26,0.25)" />
        <rect x={640} y={252} width={18} height={50} rx={5} fill="#e9eee9" stroke="rgba(29,27,26,0.25)" />
      </g>
      <rect x={586} y={300} width={80} height={14} rx={6} fill="#cfd8d1" stroke="rgba(29,27,26,0.22)" />
      <circle cx={power === "low" ? 605 : power === "medium" ? 627 : 649} cy={320} r={6} fill="none" stroke="#f26a21" strokeWidth={2} />
      {/* eyepiece tube */}
      <g transform="rotate(-22 620 196)">
        <rect x={596} y={92} width={44} height={122} rx={16} fill="url(#mb-body)" stroke="rgba(29,27,26,0.25)" />
        <rect x={602} y={70} width={32} height={26} rx={6} fill="#e9eee9" stroke="rgba(29,27,26,0.25)" />
      </g>
      <text x={700} y={110} fontSize={9} fill="#3d6b5f" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.6">EDUCATIONAL</text>
    </>
  );

  const controls = (
    <div className="env-seg" role="group" aria-label="Illustrative power level">
      {(["low", "medium", "high"] as Power[]).map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={power === p}
          onClick={() => setPower(p)}
          className={`env-chip ${power === p ? "is-on" : ""}`}
        >
          {POWER_LABEL[p]}
        </button>
      ))}
    </div>
  );

  return (
    <SceneFrame
      items={ITEMS}
      selected={selected}
      onSelect={setSelected}
      palette={palette}
      ariaLabel="Microbiology teaching environment: a compound microscope beside an eyepiece view of illustrative microbial shapes that enlarge as the power level changes."
      art={art}
      controls={controls}
      defaultCaption="Choose a power level, then select the microscope or the field of view."
      note="Educational, non-operational illustration. Shapes are generic teaching forms, not real specimens, and no culture, staining or identification method is described."
    />
  );
}

function Shadow({ cx, cy, rx }: { cx: number; cy: number; rx: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={6} fill="rgba(29,27,26,0.12)" />;
}

/**
 * Pharmacology scene: a receptor–ligand membrane, a dose–response curve and a
 * signalling pathway, on a deep indigo ground. Illustrative only: the curve
 * carries no units, numbers or patient guidance.
 */
import { useMemo, useState } from "react";
import type { EnvironmentPalette } from "../../../../data/subjectEnvironments";
import SceneFrame, { type SceneItem } from "../SceneFrame";

const INDIGO = {
  surface: "#1d1a33",
  bench: "#2a2550",
  scientific: "#b9adff",
  teal: "#6fb7d9",
  interaction: "#f26a21",
};

const ITEMS: SceneItem[] = [
  { key: "receptor", name: "Receptor", use: "A protein in the cell membrane. A ligand binds in its pocket, and binding is the first step of the response.", hit: { x: 200, y: 110, w: 200, h: 240 } },
  { key: "ligand", name: "Ligand", use: "A molecule that binds to the receptor. Free ligands drift in solution; bound ligands sit in the pocket.", hit: { x: 80, y: 50, w: 240, h: 150 } },
  { key: "curve", name: "Dose–response curve", use: "Response rises with concentration along an S-shaped curve. The marker shows the chosen level; the axes carry no units.", hit: { x: 580, y: 90, w: 350, h: 340 } },
  { key: "pathway", name: "Signalling pathway", use: "After binding, a chain of signalling steps leads to the cell's response. Brighter steps are more activated in this illustration.", hit: { x: 30, y: 404, w: 530, h: 100 } },
];

type Level = "low" | "mid" | "high";
const LEVEL_X: Record<Level, number> = { low: -1.5, mid: 0, high: 1.5 };
const LEVEL_LABEL: Record<Level, string> = { low: "Lower level", mid: "Middle level", high: "Higher level" };

/** Illustrative logistic response on a log-like axis, no units. */
const response = (x: number, shift: number) => 1 / (1 + Math.pow(10, (shift - x) * 1.2));

const PX0 = 610, PX1 = 890, PY0 = 120, PY1 = 400; // plot area
const toX = (x: number) => PX0 + ((x + 2.5) / 5) * (PX1 - PX0);
const toY = (r: number) => PY1 - r * (PY1 - PY0);

function curvePath(shift: number) {
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = -2.5 + (5 * i) / 60;
    pts.push(`${i === 0 ? "M" : "L"}${toX(x).toFixed(1)},${toY(response(x, shift)).toFixed(1)}`);
  }
  return pts.join(" ");
}
const BASE_PATH = curvePath(0);
const SHIFT_PATH = curvePath(1);

export default function PharmacologyScene({ palette }: { palette: EnvironmentPalette }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [level, setLevel] = useState<Level>("mid");
  const [antagonist, setAntagonist] = useState(false);

  const shift = antagonist ? 1 : 0;
  const x = LEVEL_X[level];
  const occ = response(x, shift);
  const bound = Math.round(occ * 3); // of three pocket slots drawn
  const markerX = toX(x);
  const markerY = toY(occ);
  const pal = { ...palette, ...INDIGO, bench: palette.bench };

  const free = useMemo(() => {
    const spots: [number, number][] = [
      [120, 84], [168, 70], [220, 92], [144, 124], [204, 136], [262, 116],
    ];
    return spots.slice(0, Math.max(2, 6 - bound));
  }, [bound]);

  const pathway = [
    { label: "Receptor", x: 40 },
    { label: "G-protein", x: 166 },
    { label: "Effector", x: 292 },
    { label: "Response", x: 418 },
  ];

  const art = (
    <>
      <defs>
        <linearGradient id="ph-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2652" />
          <stop offset="1" stopColor="#1a1734" />
        </linearGradient>
        <radialGradient id="ph-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#8f7cff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#8f7cff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ph-receptor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9adff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#6b5bd0" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect x={-1500} y={-1000} width={4000} height={2520} fill="url(#ph-ground)" />
      <circle cx={300} cy={220} r={260} fill="url(#ph-glow)" />
      {/* faint lattice */}
      <g opacity={0.08}>
        {Array.from({ length: 24 }, (_, i) => (
          <line key={`v${i}`} x1={i * 40} x2={i * 40} y1={0} y2={520} stroke="#b9adff" strokeWidth={0.6} />
        ))}
      </g>

      {/* membrane bilayer */}
      <rect x={20} y={296} width={560} height={40} rx={20} fill="rgba(143,124,255,0.14)" />
      {Array.from({ length: 35 }, (_, i) => (
        <g key={`lip${i}`}>
          <circle cx={36 + i * 16} cy={302} r={5} fill="#b9adff" opacity={0.7} />
          <circle cx={36 + i * 16} cy={330} r={5} fill="#b9adff" opacity={0.7} />
          <line x1={36 + i * 16} x2={36 + i * 16} y1={307} y2={325} stroke="#b9adff" strokeWidth={1} opacity={0.35} />
        </g>
      ))}

      {/* receptor protein */}
      <g className="env-item env-item--2">
        <path
          d="M236,300 L236,236 C236,200 262,176 300,176 C338,176 364,200 364,236 L364,300 Z"
          fill="url(#ph-receptor)"
          stroke="#d9d2ff"
          strokeWidth={1.2}
        />
        <path d="M262,300 L262,246 C262,224 276,212 300,212 C324,212 338,224 338,246 L338,300" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={1.2} />
        {/* binding pocket */}
        <ellipse cx={300} cy={196} rx={18} ry={12} fill="#1a1734" stroke="#f2a07a" strokeWidth={1} />
        {bound > 0 && <circle cx={300} cy={196} r={6} fill="#f26a21" className="env-meniscus" />}
        {antagonist && <circle cx={300} cy={196} r={4} fill="none" stroke="#6fb7d9" strokeWidth={1.5} />}
        <text x={300} y={162} textAnchor="middle" fontSize={9} fill="#d9d2ff" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.5">RECEPTOR</text>
      </g>

      {/* ligands in solution and bound */}
      <g className="env-item env-item--3">
        {free.map(([cx, cy], i) => (
          <g key={`f${i}`}>
            <circle cx={cx} cy={cy} r={8} fill="#f26a21" opacity={0.9} />
            <line x1={cx + 8} y1={cy} x2={cx + 16} y2={cy - 6} stroke="#f2a07a" strokeWidth={2} />
            <circle cx={cx + 20} cy={cy - 8} r={4} fill="#f2a07a" />
          </g>
        ))}
        {bound > 0 && <circle cx={300} cy={196} r={8} fill="#f26a21" stroke="#fff" strokeWidth={1} />}
        {antagonist && (
          <g>
            <circle cx={274} cy={166} r={7} fill="#6fb7d9" />
            <line x1={281} y1={170} x2={292} y2={182} stroke="#6fb7d9" strokeWidth={2} />
            <text x={248} y={158} fontSize={8} fill="#6fb7d9" fontFamily="IBM Plex Mono, monospace" letterSpacing="1">ANTAGONIST</text>
          </g>
        )}
        <text x={120} y={150} fontSize={9} fill="#d9d2ff" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.5">LIGAND IN SOLUTION</text>
      </g>

      {/* dose–response curve */}
      <g className="env-item env-item--3">
        <rect x={PX0 - 30} y={PY0 - 30} width={PX1 - PX0 + 60} height={PY1 - PY0 + 80} rx={18} fill="rgba(255,255,255,0.04)" stroke="rgba(185,173,255,0.2)" />
        {[0.25, 0.5, 0.75].map((r) => (
          <line key={r} x1={PX0} x2={PX1} y1={toY(r)} y2={toY(r)} stroke="rgba(185,173,255,0.14)" />
        ))}
        <line x1={PX0} x2={PX0} y1={PY0} y2={PY1} stroke="#b9adff" strokeWidth={1.2} />
        <line x1={PX0} x2={PX1} y1={PY1} y2={PY1} stroke="#b9adff" strokeWidth={1.2} />
        <path d={BASE_PATH} fill="none" stroke="rgba(185,173,255,0.45)" strokeWidth={1.5} strokeDasharray={antagonist ? "5 5" : undefined} />
        {antagonist && <path d={SHIFT_PATH} fill="none" stroke="#6fb7d9" strokeWidth={2.4} strokeLinecap="round" className="env-draw" pathLength={1} />}
        {!antagonist && <path d={BASE_PATH} fill="none" stroke="#b9adff" strokeWidth={2.6} strokeLinecap="round" className="env-draw" pathLength={1} />}
        <line x1={markerX} x2={markerX} y1={markerY} y2={PY1} stroke="#f26a21" strokeDasharray="3 4" opacity={0.8} />
        <circle cx={markerX} cy={markerY} r={7} fill="#f26a21" stroke="#fff" strokeWidth={1.5} />
        <text x={(PX0 + PX1) / 2} y={PY1 + 26} textAnchor="middle" fontSize={9} fill="#d9d2ff" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.5">CONCENTRATION (LOG, ILLUSTRATIVE)</text>
        <text x={PX0 - 14} y={(PY0 + PY1) / 2} textAnchor="middle" fontSize={9} fill="#d9d2ff" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.5" transform={`rotate(-90 ${PX0 - 14} ${(PY0 + PY1) / 2})`}>RESPONSE</text>
        <text x={PX0 + 6} y={PY0 + 14} fontSize={8} fill="#b9adff" fontFamily="IBM Plex Mono, monospace">{antagonist ? "WITH ANTAGONIST" : "NO ANTAGONIST"}</text>
      </g>

      {/* signalling pathway */}
      <g className="env-item env-item--4">
        {pathway.map((p, i) => {
          const activation = i === 0 ? 0.35 : i === 1 ? 0.35 + occ * 0.3 : i === 2 ? 0.35 + occ * 0.5 : 0.35 + occ * 0.65;
          return (
            <g key={p.label}>
              <rect x={p.x} y={430} width={110} height={44} rx={12} fill={`rgba(242,106,33,${activation.toFixed(2)})`} stroke="rgba(185,173,255,0.5)" />
              <text x={p.x + 55} y={457} textAnchor="middle" fontSize={9} fill="#f4f0ec" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.2">{p.label.toUpperCase()}</text>
              {i < pathway.length - 1 && (
                <path d={`M${p.x + 112},452 L${p.x + 126},452`} stroke="#b9adff" strokeWidth={1.6} markerEnd="url(#ph-arrow)" />
              )}
            </g>
          );
        })}
        <defs>
          <marker id="ph-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="#b9adff" />
          </marker>
        </defs>
      </g>
      <text x={40} y={500} fontSize={8} fill="#b9adff" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.2" opacity={0.7}>
        ILLUSTRATIVE: NO UNITS, NO PATIENT GUIDANCE
      </text>
    </>
  );

  const controls = (
    <div className="env-seg" role="group" aria-label="Illustrative concentration level">
      {(["low", "mid", "high"] as Level[]).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={level === l}
          onClick={() => setLevel(l)}
          className={`env-chip ${level === l ? "is-on" : ""}`}
        >
          {l === "low" ? "Low" : l === "mid" ? "Medium" : "High"}
        </button>
      ))}
      <button
        type="button"
        aria-pressed={antagonist}
        onClick={() => setAntagonist((v) => !v)}
        className={`env-chip ${antagonist ? "is-on" : ""}`}
      >
        Antagonist {antagonist ? "on" : "off"}
      </button>
      <span className="sr-only" aria-live="polite">{LEVEL_LABEL[level]}</span>
    </div>
  );

  return (
    <SceneFrame
      items={ITEMS}
      selected={selected}
      onSelect={setSelected}
      palette={pal}
      tone="dark"
      ariaLabel="Pharmacology laboratory: a receptor in a membrane with ligand binding, an animated dose–response curve and a signalling pathway."
      art={art}
      controls={controls}
      defaultCaption="Choose a level, then select the receptor or the curve to see how binding becomes a response."
      note="Illustrative model. Curve shapes are conceptual; no concentration, units or clinical guidance are implied."
    />
  );
}

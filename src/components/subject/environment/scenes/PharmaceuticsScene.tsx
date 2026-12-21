/**
 * Pharmaceutics scene: a formulation workspace on a mint bench.
 * Mortar and pestle, a batch mixing vessel with an impeller, tablets, a hard
 * capsule and an ointment jar. Motion runs only for the selected item.
 */
import { useState } from "react";
import type { EnvironmentPalette } from "../../../../data/subjectEnvironments";
import SceneFrame, { type SceneItem } from "../SceneFrame";

const ITEMS: SceneItem[] = [
  { key: "mortar", name: "Mortar and pestle", use: "Grinds a solid into a finer powder (trituration) and helps blend powders before a dosage form is made.", hit: { x: 30, y: 170, w: 262, h: 300 } },
  { key: "vessel", name: "Formulation vessel", use: "A closed batch vessel. Its impeller mixes the components evenly within one controlled batch.", hit: { x: 352, y: 116, w: 228, h: 344 } },
  { key: "tablets", name: "Tablets", use: "A compressed solid dosage form. A score line, where present, marks a line for breaking; it is not a dosing instruction.", hit: { x: 598, y: 360, w: 112, h: 110 } },
  { key: "capsules", name: "Hard capsules", use: "A two-part shell that holds a powder or granules. The halves separate so the fill can be placed inside.", hit: { x: 712, y: 360, w: 96, h: 110 } },
  { key: "ointment", name: "Ointment jar", use: "Stores a semi-solid base. Ointments are applied to the skin or another surface; the jar keeps the base closed.", hit: { x: 822, y: 320, w: 100, h: 150 } },
];

export default function PharmaceuticsScene({ palette }: { palette: EnvironmentPalette }) {
  const [selected, setSelected] = useState<string | null>(null);
  const on = (k: string) => (selected === k ? " is-active" : "");

  const art = (
    <>
      <defs>
        <linearGradient id="pf-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbfdfb" />
          <stop offset="1" stopColor="#e9f4ef" />
        </linearGradient>
        <linearGradient id="pf-bench" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dcece5" />
          <stop offset="1" stopColor="#cfe3da" />
        </linearGradient>
        <linearGradient id="pf-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c9d4d0" />
          <stop offset="0.4" stopColor="#f5f9f7" />
          <stop offset="1" stopColor="#aebcb7" />
        </linearGradient>
        <linearGradient id="pf-ceramic" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e7e1d6" />
          <stop offset="0.45" stopColor="#fbf8f2" />
          <stop offset="1" stopColor="#d9d1c3" />
        </linearGradient>
        <linearGradient id="pf-liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fdcc9" stopOpacity="0.85" />
          <stop offset="1" stopColor="#5fbfae" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <rect x={-1500} y={-1000} width={4000} height={1440} fill="url(#pf-wall)" />
      <rect x={-1500} y={440} width={4000} height={800} fill="url(#pf-bench)" />
      <line x1={-1500} x2={2500} y1={440} y2={440} stroke="rgba(255,255,255,0.9)" strokeWidth={1.5} />
      {/* wall shelf with dosage containers */}
      <rect x={-1500} y={96} width={4000} height={6} fill="rgba(47,127,128,0.12)" />
      <rect x={60} y={58} width={26} height={38} rx={5} fill="#ffffff" stroke="rgba(29,27,26,0.12)" />
      <rect x={96} y={68} width={20} height={28} rx={4} fill="#d7efe7" stroke="rgba(29,27,26,0.12)" />

      {/* mortar and pestle */}
      <Shadow cx={150} cy={456} rx={124} />
      <path d="M40,330 C40,424 104,452 150,452 C196,452 260,424 260,330 Z" fill="url(#pf-ceramic)" stroke="rgba(29,27,26,0.22)" strokeWidth={1} />
      <ellipse cx={150} cy={330} rx={110} ry={18} fill="#e6dfd3" stroke="rgba(29,27,26,0.2)" strokeWidth={1} />
      <path d="M86,332 C100,352 200,352 214,332 C200,344 100,344 86,332 Z" fill="#f1e6c8" opacity={0.95} />
      <path d="M96,336 Q150,312 204,336 Q150,326 96,336" fill="#fff4d8" opacity={0.9} />
      <g className={`env-grind-dust${on("mortar")}`}>
        {[[118, 318], [140, 312], [162, 320], [182, 314]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={2} fill="#f4e7c2" stroke="rgba(120,100,60,0.3)" strokeWidth={0.5} />
        ))}
      </g>
      <g className={`env-pestle${on("mortar")}`}>
        <path d="M194,184 C206,184 214,196 210,214 L176,308 C172,318 158,318 156,308 L178,214 C180,196 186,184 194,184 Z" fill="url(#pf-ceramic)" stroke="rgba(29,27,26,0.25)" strokeWidth={1} />
        <ellipse cx={164} cy={310} rx={10} ry={6} fill="#e6dfd3" stroke="rgba(29,27,26,0.2)" strokeWidth={0.8} />
        <line x1={190} x2={200} y1={204} y2={194} stroke="rgba(255,255,255,0.9)" strokeWidth={2} strokeLinecap="round" />
      </g>

      {/* batch mixing vessel with impeller */}
      <Shadow cx={456} cy={456} rx={104} />
      <rect x={378} y={214} width={156} height={236} rx={18} fill="url(#pf-steel)" stroke="rgba(29,27,26,0.28)" strokeWidth={1} />
      <rect x={378} y={214} width={156} height={28} rx={14} fill="#e8efec" stroke="rgba(29,27,26,0.22)" strokeWidth={1} />
      <rect x={394} y={300} width={124} height={140} rx={10} fill="url(#pf-liquid)" />
      <line x1={394} x2={518} y1={300} y2={300} stroke="rgba(255,255,255,0.85)" strokeWidth={1.4} />
      <rect x={456} y={150} width={6} height={210} fill="#b7c6c1" />
      <g className={`env-impeller${on("vessel")}`}>
        <rect x={424} y={336} width={64} height={6} rx={3} fill="#e8efec" stroke="rgba(29,27,26,0.25)" strokeWidth={0.8} />
        <rect x={424} y={372} width={64} height={6} rx={3} fill="#e8efec" stroke="rgba(29,27,26,0.25)" strokeWidth={0.8} />
      </g>
      <rect x={520} y={260} width={10} height={60} rx={3} fill="rgba(47,127,128,0.5)" />
      <circle cx={456} cy={142} r={14} fill="#eaf4f0" stroke="rgba(29,27,26,0.25)" strokeWidth={1} />
      <line x1={456} y1={142} x2={456} y2={128} stroke="#2f7f80" strokeWidth={2} strokeLinecap="round" />

      {/* tablets on a tray */}
      <rect x={604} y={438} width={200} height={14} rx={6} fill="#f5f9f7" stroke="rgba(29,27,26,0.18)" />
      <g className={`env-tablets${on("tablets")}`}>
        {[[646, 420], [670, 414], [694, 422]].map(([cx, cy], i) => (
          <g key={i}>
            <ellipse cx={cx} cy={cy + 6} rx={16} ry={8} fill="#c9d9d3" />
            <ellipse cx={cx} cy={cy} rx={16} ry={8} fill="#fbfefd" stroke="rgba(29,27,26,0.22)" strokeWidth={0.8} />
          </g>
        ))}
        <line x1={664} x2={676} y1={414} y2={414} stroke="rgba(47,127,128,0.5)" strokeWidth={1} />
      </g>

      {/* hard capsule, halves separate when selected */}
      <rect x={724} y={424} width={60} height={20} rx={10} fill="none" />
      <g className={`env-capsule${on("capsules")}`}>
        <rect x={722} y={426} width={30} height={16} rx={8} fill="#2f7f80" stroke="rgba(0,0,0,0.12)" strokeWidth={0.6} className="env-cap-a" />
        <rect x={750} y={426} width={30} height={16} rx={8} fill="#5fbfae" stroke="rgba(0,0,0,0.12)" strokeWidth={0.6} className="env-cap-b" />
        <rect x={724} y={428} width={12} height={4} rx={2} fill="rgba(255,255,255,0.6)" />
      </g>

      {/* ointment jar */}
      <Shadow cx={868} cy={440} rx={34} />
      <g className={`env-jar${on("ointment")}`}>
        <rect x={840} y={366} width={56} height={74} rx={8} fill="#f6efe2" stroke="rgba(29,27,26,0.22)" strokeWidth={1} />
        <rect x={840} y={366} width={56} height={14} rx={6} fill="#2f7f80" />
        <path d="M850,392 Q868,384 886,392" stroke="rgba(255,255,255,0.8)" strokeWidth={2} fill="none" />
      </g>
    </>
  );

  return (
    <SceneFrame
      items={ITEMS}
      selected={selected}
      onSelect={setSelected}
      palette={palette}
      ariaLabel="Pharmaceutics formulation workspace on a mint bench: a mortar and pestle, a batch mixing vessel with an impeller, tablets, a hard capsule and an ointment jar."
      art={art}
      defaultCaption="Select a piece of equipment or a dosage form to see how it is used in formulation."
      note="Schematic teaching drawing. Equipment is not to scale; no formulation, quantity or process instruction is given here."
    />
  );
}

function Shadow({ cx, cy, rx }: { cx: number; cy: number; rx: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={6} fill="rgba(29,27,26,0.14)" />;
}

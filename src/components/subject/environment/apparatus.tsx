/**
 * Original SVG apparatus drawings for the Pharmaceutical Analysis environment.
 * Drawn for educational illustration only. Proportions are schematic, not
 * to scale, and no instrument specifications or readings are implied.
 * Shared by the subject scene and experiment previews.
 */
import type { ReactNode } from "react";

export const GLASS = "rgba(255,255,255,0.58)";
export const GLASS_EDGE = "rgba(29,27,26,0.26)";
export const LIQUID_BLUE = "rgba(63,127,166,0.55)";
export const LIQUID_CLEAR = "rgba(110,184,196,0.38)";
export const SCI_BLUE = "#2f5f8a";
export const EMBER = "#f26a21";
export const EMBER_DEEP = "#c94b12";
export const STEEL = "#cfc7c0";

/** Vertical support stand: base plate and pole, drawn behind apparatus. */
export function Stand({ x, top, bottom }: { x: number; top: number; bottom: number }) {
  return (
    <g>
      <rect x={x - 42} y={bottom - 6} width={118} height={8} rx={3} fill={STEEL} />
      <rect x={x} y={top} width={8} height={bottom - top - 6} rx={2} fill="#bdb4ad" />
    </g>
  );
}

/** Graduated burette with stopcock. Centre x is the tube centre. */
export function Burette({ cx, top = 60, bottom = 330, drop = false, dropKey = 0 }: {
  cx: number;
  top?: number;
  bottom?: number;
  drop?: boolean;
  dropKey?: number;
}) {
  const left = cx - 10;
  const meniscus = top + 40;
  const ticks: ReactNode[] = [];
  for (let y = top + 10, i = 0; y <= bottom - 16; y += 12.5, i++) {
    const major = i % 4 === 0;
    ticks.push(
      <line
        key={i}
        x1={cx + 10}
        x2={cx + (major ? 18 : 14)}
        y1={y}
        y2={y}
        stroke={GLASS_EDGE}
        strokeWidth={major ? 1 : 0.7}
      />
    );
    if (major && i > 0) {
      ticks.push(
        <text key={`t${i}`} x={cx + 22} y={y + 3} fontSize={7} fill="#6f6964" fontFamily="IBM Plex Mono, monospace">
          {String((i / 4) * 10)}
        </text>
      );
    }
  }
  return (
    <g>
      <rect x={left} y={top} width={20} height={bottom - top} rx={9} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={1} />
      <rect x={left + 2} y={meniscus} width={16} height={bottom - meniscus - 2} rx={6} fill={LIQUID_BLUE} />
      <line x1={left + 2} x2={left + 18} y1={meniscus} y2={meniscus} stroke="rgba(255,255,255,0.95)" strokeWidth={1.2} className="env-meniscus" />
      <rect x={left + 3} y={top + 4} width={2} height={bottom - top - 12} rx={1} fill="rgba(255,255,255,0.55)" />
      {ticks}
      {/* stopcock: the signature orange interaction accent */}
      <rect x={cx - 16} y={bottom} width={32} height={12} rx={3} fill={EMBER} stroke={EMBER_DEEP} strokeWidth={0.8} />
      <rect x={cx - 2} y={bottom + 12} width={4} height={20} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={0.8} />
      {drop && (
        <circle key={dropKey} cx={cx} cy={bottom + 34} r={2.6} fill={LIQUID_BLUE} className="env-drop" />
      )}
    </g>
  );
}

/** Conical (Erlenmeyer) flask with liquid, surface line and glass highlight. */
export function ConicalFlask({ cx, base = 488, idp = "cf" }: { cx: number; base?: number; idp?: string }) {
  const d = base - 488; // vertical offset from the reference base
  const body = `M${cx - 10},${392 + d} L${cx - 10},${420 + d} L${cx - 60},${base} L${cx + 60},${base} L${cx + 10},${420 + d} L${cx + 10},${392 + d} Z`;
  return (
    <g>
      <defs>
        <clipPath id={`${idp}-clip`}>
          <path d={body} />
        </clipPath>
      </defs>
      <path d={body} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={1} strokeLinejoin="round" />
      <g clipPath={`url(#${idp}-clip)`}>
        <rect x={cx - 80} y={base - 36} width={160} height={60} fill={LIQUID_CLEAR} />
        <line x1={cx - 80} x2={cx + 80} y1={base - 36} y2={base - 36} stroke="rgba(255,255,255,0.85)" strokeWidth={1.2} className="env-meniscus" />
        <line x1={cx - 30} x2={cx + 4} y1={base - 24} y2={base - 24} stroke="rgba(255,255,255,0.5)" strokeWidth={1.4} />
      </g>
      <path d={`M${cx - 44},${base - 18} L${cx - 22},${420 + d}`} stroke="rgba(255,255,255,0.75)" strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </g>
  );
}

/** Volumetric flask filled to the calibration mark, with a stopper. */
export function VolumetricFlask({ cx, idp = "vf" }: { cx: number; idp?: string }) {
  const bulbY = 430;
  const markY = 318;
  return (
    <g>
      <defs>
        <clipPath id={`${idp}-clip`}>
          <circle cx={cx} cy={bulbY} r={58} />
          <rect x={cx - 14} y={262} width={28} height={130} />
        </clipPath>
      </defs>
      <rect x={cx - 14} y={262} width={28} height={130} rx={3} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={1} />
      <circle cx={cx} cy={bulbY} r={58} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={1} />
      <g clipPath={`url(#${idp}-clip)`}>
        <rect x={cx - 70} y={markY} width={140} height={130} fill={LIQUID_CLEAR} />
        <line x1={cx - 70} x2={cx + 70} y1={markY} y2={markY} stroke="rgba(255,255,255,0.85)" strokeWidth={1.2} className="env-meniscus" />
      </g>
      <line x1={cx - 20} x2={cx + 20} y1={markY} y2={markY} stroke={SCI_BLUE} strokeWidth={1.4} />
      <path d={`M${cx - 36},${bulbY - 8} Q${cx - 44},${bulbY + 18} ${cx - 30},${bulbY + 40}`} stroke="rgba(255,255,255,0.7)" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <rect x={cx - 18} y={246} width={36} height={18} rx={3} fill="#cdb9a6" stroke="rgba(29,27,26,0.25)" strokeWidth={0.8} />
    </g>
  );
}

/** Single-mark volumetric pipette standing in a holder. */
export function Pipette({ cx, top = 190, bottom = 440 }: { cx: number; top?: number; bottom?: number }) {
  return (
    <g>
      <rect x={cx - 4} y={top - 14} width={8} height={18} rx={4} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={0.8} />
      <rect x={cx - 4} y={top} width={8} height={bottom - top} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={0.9} />
      <ellipse cx={cx} cy={top + (bottom - top) * 0.52} rx={20} ry={34} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={0.9} />
      <ellipse cx={cx} cy={top + (bottom - top) * 0.6} rx={16} ry={20} fill={LIQUID_CLEAR} />
      <path d={`M${cx - 4},${bottom} L${cx},${bottom + 18} L${cx + 4},${bottom} Z`} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={0.8} />
      <line x1={cx - 4} x2={cx + 4} y1={top + 12} y2={top + 12} stroke={SCI_BLUE} strokeWidth={1.2} />
    </g>
  );
}

/** Analytical balance with draught shield and a dashed display (no reading). */
export function Balance({ cx }: { cx: number }) {
  const x = cx - 70;
  return (
    <g>
      <rect x={x} y={420} width={140} height={68} rx={8} fill="#f6f3f0" stroke={GLASS_EDGE} strokeWidth={1} />
      <line x1={x + 12} x2={x + 128} y1={438} y2={438} stroke="rgba(29,27,26,0.12)" />
      <circle cx={x + 22} cy={452} r={3} fill={EMBER} />
      <circle cx={x + 34} cy={452} r={3} fill="#cfc7c0" />
      <rect x={cx - 46} y={316} width={92} height={104} rx={6} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={1} />
      <rect x={cx - 50} y={306} width={100} height={12} rx={4} fill="#e9e4df" stroke={GLASS_EDGE} strokeWidth={0.8} />
      <rect x={cx - 30} y={332} width={60} height={22} rx={3} fill="#1d1b1a" />
      <text x={cx} y={347} textAnchor="middle" fontSize={10} fill={EMBER} fontFamily="IBM Plex Mono, monospace">— g</text>
      <rect x={cx - 28} y={404} width={56} height={5} rx={2} fill={STEEL} />
    </g>
  );
}

/** Chromatography column with separated bands and a detector. */
export function ChromatographyColumn({ cx }: { cx: number }) {
  const x = cx - 9;
  return (
    <g>
      <rect x={cx - 15} y={150} width={30} height={22} rx={4} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={0.9} />
      <rect x={x} y={172} width={18} height={290} rx={9} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={1} />
      <rect x={x + 2} y={250} width={14} height={40} fill="rgba(79,163,160,0.42)" />
      <rect x={x + 2} y={330} width={14} height={30} fill="rgba(47,95,138,0.36)" />
      <rect x={x + 2} y={390} width={14} height={40} fill="rgba(242,106,33,0.26)" />
      <line x1={cx} x2={cx} y1={462} y2={480} stroke={GLASS_EDGE} strokeWidth={1.4} />
      <rect x={cx - 18} y={480} width={36} height={14} rx={3} fill="#d9d0c8" stroke={GLASS_EDGE} strokeWidth={0.8} />
    </g>
  );
}

/** Soft contact shadow under an item. */
export function Shadow({ cx, cy, rx }: { cx: number; cy: number; rx: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={5} fill="rgba(29,27,26,0.14)" />;
}

/** Faint chromatogram trace used as a wall motif. */
export function ChromatogramMotif({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={0.5}>
      <path
        d="M0 80 L50 80 C60 80 64 30 72 30 C80 30 84 80 94 80 L180 80 C190 80 194 -10 202 -10 C210 -10 214 80 226 80 L300 80"
        stroke="rgba(47,127,128,0.45)"
        strokeWidth={1.5}
        fill="none"
      />
      <line x1={0} x2={300} y1={80} y2={80} stroke="rgba(47,127,128,0.18)" />
      <text x={0} y={100} fontSize={8} fill="#6f6964" fontFamily="IBM Plex Mono, monospace" letterSpacing="2">
        CHROMATOGRAM
      </text>
    </g>
  );
}

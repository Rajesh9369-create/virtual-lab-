import { useMemo } from "react";
import { BL_SIM, leastSquaresFit } from "../../../engine/beerLambert";

export type CalibrationPoint = { x: number; y: number };

type Props = {
  /** The learner's recorded standards: x = mg/L (simulation), y = absorbance read. */
  points: CalibrationPoint[];
  /** The learner's recorded unknown absorbance, or null if not read yet. */
  unknownAbsorbance: number | null;
  tone: "dark" | "light";
  compact?: boolean;
};

const W = 320;
const H = 200;
const PAD = { left: 40, right: 12, top: 12, bottom: 30 };
const X_MAX = Math.max(...BL_SIM.standardsMgPerL);
const Y_MAX = 0.6;

/**
 * Calibration graph: the learner's points, the least-squares line through them, and
 * the unknown's absorbance marked on the line. The unknown's concentration is not
 * printed; the learner types it. Axis scales are simulation display ranges.
 */
export default function BeerLambertGraph({ points, unknownAbsorbance, tone, compact }: Props) {
  const ink = tone === "dark" ? "rgba(230,238,246,0.85)" : "#2B2A27";
  const dim = tone === "dark" ? "rgba(230,238,246,0.42)" : "rgba(43,42,39,0.45)";
  const accent = tone === "dark" ? "#7FC8FF" : "#B5532A";
  const dot = tone === "dark" ? "#E6EEF6" : "#2B2A27";

  const fit = useMemo(() => leastSquaresFit(points.map((p) => ({ x: p.x, y: p.y }))), [points]);

  const sx = (x: number) => PAD.left + (x / X_MAX) * (W - PAD.left - PAD.right);
  const sy = (y: number) => H - PAD.bottom - (Math.min(y, Y_MAX) / Y_MAX) * (H - PAD.top - PAD.bottom);

  /* Where the unknown's absorbance meets the fitted line (concentration not printed). */
  const unknownX =
    fit && unknownAbsorbance !== null && fit.slope !== 0
      ? (unknownAbsorbance - fit.intercept) / fit.slope
      : null;
  const showUnknown = unknownAbsorbance !== null && unknownX !== null && unknownX >= 0 && unknownX <= X_MAX;

  return (
    <figure className="m-0 w-full min-w-0 max-w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Calibration graph: absorbance against concentration in simulation units, with the points read, the fitted line and the unknown's absorbance marked"
        className={`block w-full min-w-0 ${compact ? "h-[150px] sm:h-[190px]" : "h-auto"}`}
      >
        {/* axes */}
        <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke={dim} />
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke={dim} />
        {[0, 2, 4, 6, 8, 10].map((c) => (
          <text key={`x${c}`} x={sx(c)} y={H - 12} fontSize="10" textAnchor="middle" fill={dim}>
            {c}
          </text>
        ))}
        {[0, 0.2, 0.4, 0.6].map((a) => (
          <text key={`y${a}`} x={PAD.left - 6} y={sy(a) + 3} fontSize="10" textAnchor="end" fill={dim}>
            {a.toFixed(1)}
          </text>
        ))}
        <text x={(PAD.left + W - PAD.right) / 2} y={H - 1} fontSize="9" textAnchor="middle" fill={dim}>
          concentration, mg/L (simulation)
        </text>
        <text x={10} y={PAD.top + 4} fontSize="9" fill={dim}>
          AU
        </text>

        {/* fitted line across the standards' range */}
        {fit && (
          <line
            x1={sx(0)}
            y1={sy(fit.intercept)}
            x2={sx(X_MAX)}
            y2={sy(fit.intercept + fit.slope * X_MAX)}
            stroke={accent}
            strokeWidth="2"
          />
        )}

        {/* unknown: absorbance level and its intersection with the line */}
        {showUnknown && (
          <g>
            <line
              x1={PAD.left}
              y1={sy(unknownAbsorbance!)}
              x2={sx(unknownX!)}
              y2={sy(unknownAbsorbance!)}
              stroke={dim}
              strokeDasharray="4 3"
            />
            <line
              x1={sx(unknownX!)}
              y1={sy(unknownAbsorbance!)}
              x2={sx(unknownX!)}
              y2={H - PAD.bottom}
              stroke={dim}
              strokeDasharray="4 3"
            />
            <circle cx={sx(unknownX!)} cy={sy(unknownAbsorbance!)} r="4" fill={accent} />
            <text x={sx(unknownX!) + 6} y={sy(unknownAbsorbance!) - 6} fontSize="9" fill={ink}>
              unknown
            </text>
          </g>
        )}

        {/* the learner's points */}
        {points.map((p) => (
          <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r="3.5" fill={dot} />
        ))}
      </svg>
      <figcaption className="mt-1 text-[10.5px] leading-snug" style={{ color: dim }}>
        {fit
          ? `Line through ${points.length} standard${points.length === 1 ? "" : "s"} (least squares). Path length and concentrations are simulation parameters.`
          : "Read at least two standards to draw the line. Path length and concentrations are simulation parameters."}
      </figcaption>
    </figure>
  );
}

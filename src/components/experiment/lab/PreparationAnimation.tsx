/**
 * Preparation animations for the titration bench.
 *
 * Each sequence is triggered by a real engine flag changing from false to true
 * (burette filled, aliquot added, indicator added). The sequence only changes
 * how those states are DRAWN over a few seconds. It records no measurement,
 * creates no action, and never alters the values the engine reports.
 * Any reset (a flag returning to false) or unmount cancels every pending timer.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export type PrepFlags = {
  buretteFilled: boolean;
  aliquotAdded: boolean;
  indicatorAdded: boolean;
};

export type PipettePos = "rest" | "reagent" | "flask";
export type DropperPos = "rest" | "flask";

export type PrepState = {
  pipettePos: PipettePos;
  /** Liquid shown inside the pipette, 0..1 of its calibrated length. */
  pipetteFill: number;
  dropperPos: DropperPos;
  dropFalling: boolean;
  swirl: boolean;
  /** Flask fill shown during delivery (display units, same scale as the flask). */
  flaskVisual: number | null;
  /** Burette fill shown while filling, percent of capacity. */
  buretteVisual: number | null;
  busy: boolean;
};

const IDLE: PrepState = {
  pipettePos: "rest",
  pipetteFill: 0,
  dropperPos: "rest",
  dropFalling: false,
  swirl: false,
  flaskVisual: null,
  buretteVisual: null,
  busy: false,
};

export function usePreparationAnimation(
  flags: PrepFlags,
  flaskFillTarget: number,
  reduced: boolean,
  onBusy?: (busy: boolean) => void
): PrepState {
  const [st, setSt] = useState<PrepState>(IDLE);
  const timers = useRef<number[]>([]);
  const intervals = useRef<number[]>([]);
  const prev = useRef<PrepFlags>(flags);
  const target = useRef(flaskFillTarget);
  target.current = flaskFillTarget;

  const clearAll = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    intervals.current.forEach((i) => window.clearInterval(i));
    timers.current = [];
    intervals.current = [];
  }, []);

  const at = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const ramp = (ms: number, steps: number, fn: (f: number) => void, done?: () => void) => {
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      fn(Math.min(1, i / steps));
      if (i >= steps) {
        window.clearInterval(id);
        done?.();
      }
    }, ms / steps);
    intervals.current.push(id);
  };

  useEffect(() => {
    const was = prev.current;
    prev.current = flags;

    const reset =
      (was.buretteFilled && !flags.buretteFilled) ||
      (was.aliquotAdded && !flags.aliquotAdded) ||
      (was.indicatorAdded && !flags.indicatorAdded);
    if (reset) {
      clearAll();
      setSt(IDLE);
      onBusy?.(false);
      return;
    }
    if (reduced) return;

    /* Burette filling: the level rises to the engine's full fill. */
    if (!was.buretteFilled && flags.buretteFilled) {
      setSt((s) => ({ ...s, busy: true, buretteVisual: 0 }));
      ramp(
        1400,
        40,
        (f) => setSt((s) => ({ ...s, buretteVisual: f * 100 })),
        () => setSt((s) => ({ ...s, buretteVisual: null, busy: false }))
      );
    }

    /* Pipette: aspirate from the acid bottle, deliver into the flask. */
    if (!was.aliquotAdded && flags.aliquotAdded) {
      setSt((s) => ({ ...s, busy: true, pipettePos: "reagent", pipetteFill: 0, flaskVisual: 0 }));
      at(650, () => ramp(700, 14, (f) => setSt((s) => ({ ...s, pipetteFill: f }))));
      at(1400, () => setSt((s) => ({ ...s, pipettePos: "flask" })));
      at(2050, () =>
        ramp(700, 14, (f) =>
          setSt((s) => ({ ...s, pipetteFill: 1 - f, flaskVisual: f * target.current }))
        )
      );
      at(2800, () => {
        setSt((s) => ({ ...s, pipettePos: "rest", pipetteFill: 0, flaskVisual: null, busy: false }));
      });
    }

    /* Indicator: dropper approaches the flask, one drop falls, the flask swirls. */
    if (!was.indicatorAdded && flags.indicatorAdded) {
      setSt((s) => ({ ...s, busy: true, dropperPos: "flask" }));
      at(700, () => setSt((s) => ({ ...s, dropFalling: true })));
      at(1150, () => setSt((s) => ({ ...s, dropFalling: false, swirl: true })));
      at(2550, () =>
        setSt((s) => ({ ...s, swirl: false, dropperPos: "rest", busy: false }))
      );
    }
    // The timers above are cancelled on reset or unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flags.buretteFilled, flags.aliquotAdded, flags.indicatorAdded, reduced]);

  useEffect(() => clearAll, [clearAll]);

  useEffect(() => {
    onBusy?.(st.busy);
  }, [st.busy, onBusy]);

  return st;
}

/** Tip positions in the 470 x 740 bench canvas. */
/* The flask target is the right-hand side of the neck opening (x 224-246, y 500),
   and the pipette is tilted 14 degrees, so its body leans away from the burette
   tip, which hangs at x 235 above the flask. The delivery is still into the
   opening; only the tip position and the posture change. */
const PIPETTE_AT: Record<PipettePos, { x: number; y: number; a: number }> = {
  rest: { x: 448, y: 330, a: 0 },
  reagent: { x: 378, y: 616, a: 0 },
  flask: { x: 240, y: 498, a: 14 },
};
const DROPPER_AT: Record<DropperPos, { x: number; y: number }> = {
  rest: { x: 448, y: 330 },
  flask: { x: 235, y: 466 },
};

export function PreparationOverlay({
  state,
  dropColour,
}: {
  state: PrepState;
  dropColour: string;
}) {
  const p = PIPETTE_AT[state.pipettePos];
  const d = DROPPER_AT[state.dropperPos];
  const pipetteVisible = state.pipettePos !== "rest" || state.pipetteFill > 0;
  const dropperVisible = state.dropperPos !== "rest" || state.dropFalling;
  const liquidLen = Math.max(0, Math.min(1, state.pipetteFill)) * 112;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 470 740"
      width="470"
      height="740"
      className="pointer-events-none absolute left-0 top-0"
    >
      <defs>
        <linearGradient id="pp-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="0.85" stopColor="#dbe8f1" stopOpacity="0.3" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="pp-bulb" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2a2f36" />
          <stop offset="0.4" stopColor="#7d8894" />
          <stop offset="1" stopColor="#1e2227" />
        </linearGradient>
      </defs>

      {/* Volumetric pipette: rubber filler on a glass tube, tip at the origin. */}
      <g
        opacity={pipetteVisible ? 1 : 0}
        style={{
          transform: `translate(${p.x}px, ${p.y}px) rotate(${p.a}deg)`,
          transition: "transform 650ms cubic-bezier(0.4, 0, 0.2, 1), opacity 300ms ease",
        }}
      >
        <rect x="-7" y="-164" width="14" height="34" rx="7" fill="url(#pp-bulb)" />
        <rect x="-5" y="-132" width="10" height="130" rx="2" fill="url(#pp-glass)" stroke="#dbe8f1" strokeOpacity="0.55" strokeWidth="0.8" />
        <rect x="-3.4" y={-liquidLen} width="6.8" height={liquidLen} fill="#8fc2e2" fillOpacity="0.7" />
        <rect x="-3.4" y={-liquidLen} width="6.8" height="1.4" fill="#f4fbff" />
        <path d="M-5,-2 L-1.4,0 L1.4,0 L5,-2" fill="url(#pp-glass)" stroke="#dbe8f1" strokeOpacity="0.5" strokeWidth="0.6" />
        <line x1="-5" x2="-2" y1="-40" y2="-40" stroke="#e9f1f7" strokeOpacity="0.7" strokeWidth="0.6" />
        <line x1="-5" x2="-2" y1="-80" y2="-80" stroke="#e9f1f7" strokeOpacity="0.7" strokeWidth="0.6" />
      </g>

      {/* Teat dropper for indicator: rubber bulb, glass tube, one drop. */}
      <g
        opacity={dropperVisible ? 1 : 0}
        style={{
          transform: `translate(${d.x}px, ${d.y}px)`,
          transition: "transform 650ms cubic-bezier(0.4, 0, 0.2, 1), opacity 300ms ease",
        }}
      >
        <path d="M-6,-150 Q-6,-168 0,-168 Q6,-168 6,-150 L6,-132 L-6,-132 Z" fill="url(#pp-bulb)" />
        <rect x="-3.2" y="-132" width="6.4" height="126" rx="1.5" fill="url(#pp-glass)" stroke="#dbe8f1" strokeOpacity="0.5" strokeWidth="0.7" />
        <path d="M-3.2,-6 L-1,0 L1,0 L3.2,-6" fill="url(#pp-glass)" />
        {state.dropFalling && (
          <circle cx="0" cy="6" r="2.6" fill={dropColour} stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.6" className="ba-prep-drop" />
        )}
      </g>
    </svg>
  );
}

/**
 * Lab entry: a short, calm veil that carries the student from the subject
 * environment into the experiment workspace. Modified clicks (new tab, etc.)
 * and reduced-motion users navigate immediately. The href stays real, so the
 * link still works without JavaScript.
 */
import { useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";

const VEIL_MS = 420;

export default function LabEntryLink({
  href,
  className,
  style,
  children,
  label,
}: {
  href: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  label?: string;
}) {
  const [entering, setEntering] = useState(false);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    e.preventDefault();
    if (reduce) {
      window.location.hash = href;
      return;
    }
    setEntering(true);
    window.setTimeout(() => {
      window.location.hash = href;
      setEntering(false);
    }, VEIL_MS);
  };

  return (
    <>
      <a href={href} onClick={onClick} className={className} style={style}>
        {children}
      </a>
      {entering && (
        <div
          role="status"
          aria-live="polite"
          className="env-veil fixed inset-0 z-[70] flex items-center justify-center bg-bone"
        >
          <div className="text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-smoke">
              Entering the laboratory
            </p>
            {label && <p className="mt-3 text-base font-semibold text-ink">{label}</p>}
            <span className="env-veil-line mx-auto mt-5 block h-px w-24 bg-ember" aria-hidden="true" />
          </div>
        </div>
      )}
    </>
  );
}

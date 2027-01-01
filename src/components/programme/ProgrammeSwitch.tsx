import {
  PROGRAMMES,
  type ProgrammeId,
  useProgrammePreference,
} from "../../data/programmes";

/**
 * Equal-weight choice between the two programmes. Both cards share size,
 * type and border treatment; only the current programme carries a marker.
 * Choosing one remembers it on this device and opens its curriculum.
 */
export default function ProgrammeSwitch({
  current,
  eyebrow = "Choose your programme",
}: {
  /** The programme this page belongs to, or null on shared pages (neutral state). */
  current: ProgrammeId | null;
  eyebrow?: string;
}) {
  const [remembered, remember] = useProgrammePreference();

  const choose = (id: ProgrammeId, home: string) => {
    remember(id);
    if (id !== current) window.location.hash = home;
  };

  return (
    <nav aria-label="Programme" className="mt-10">
      <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-smoke">
        {eyebrow}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {PROGRAMMES.map((p) => {
          const active = p.id === current;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              onClick={() => choose(p.id, p.home)}
              className={`flex min-h-[64px] w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border bg-bone px-5 py-4 text-left text-ink transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-bone ${
                active ? "border-ink ring-1 ring-ink" : "border-clay hover:border-ink"
              }`}
            >
              <span className="min-w-0">
                <span className="block text-[20px] font-semibold leading-tight tracking-[-0.02em]">
                  {p.code}
                  <span className="ml-2 text-[13px] font-normal opacity-70">
                    — {p.name}
                  </span>
                </span>
                <span
                  className="mt-1 block text-[13px] leading-snug text-smoke"
                >
                  {p.line}
                </span>
              </span>
              <span
                className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] ${
                  active ? "text-ember-deep" : "text-smoke"
                }`}
              >
                {active
                  ? "Current"
                  : remembered === p.id
                    ? "Last chosen"
                    : "Open"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-smoke">
        Your choice is remembered on this device. Academic records are not
        changed.
      </p>
    </nav>
  );
}

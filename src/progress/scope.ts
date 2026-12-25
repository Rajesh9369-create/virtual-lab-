/**
 * PROGRAMME SCOPE — where a learning event was made
 * -------------------------------------------------
 * Every new progress and assessment event is recorded under exactly one
 * context. The context comes from the LAUNCH LOCATION (the page the student
 * opened the experiment or topic from), carried in the hash route as `?ctx=`.
 * It is never guessed from other state.
 *
 *  - bpharm        opened from a B.Pharm page
 *  - pharmd        opened from a Pharm.D (curriculum) page
 *  - general-lab   opened from shared Lab, Clinical, Hospital or Resources
 *                  (no programme). Shown as "General practice". Never counts
 *                  toward curriculum coverage.
 *  - legacy        records migrated from the pre-scope store. Unassigned.
 *                  Never counts toward any programme's coverage or mastery.
 */

import { createContext } from "react";

export type ProgressScope = "bpharm" | "pharmd" | "general-lab";

/** The launch context of the page (or experiment) subtree. Null = unknown: nothing is recorded. */
export const ProgressScopeContext = createContext<ProgressScope | null>(null);
export type ProgressScopeKey = ProgressScope | "legacy";

export const PROGRESS_SCOPES: readonly ProgressScope[] = ["bpharm", "pharmd", "general-lab"];

export const SCOPE_LABEL: Record<ProgressScopeKey, string> = {
  bpharm: "B.Pharm",
  pharmd: "Pharm.D",
  "general-lab": "General practice",
  legacy: "Legacy, unassigned",
};

/** Only these scopes count toward curriculum coverage and programme mastery. */
export function countsTowardCurriculum(scope: ProgressScopeKey): scope is "bpharm" | "pharmd" {
  return scope === "bpharm" || scope === "pharmd";
}

export function isProgressScope(value: unknown): value is ProgressScope {
  return value === "bpharm" || value === "pharmd" || value === "general-lab";
}

/** Read `?ctx=` from a hash such as "#/lab/experiment/x?ctx=bpharm". */
export function scopeFromHash(hash: string): ProgressScopeKey | null {
  const q = hash.indexOf("?");
  if (q < 0) return null;
  const params = new URLSearchParams(hash.slice(q + 1));
  const value = params.get("ctx");
  if (value === "legacy") return "legacy";
  return isProgressScope(value) ? value : null;
}

/** A route path (no `#`) that carries the launch context. */
export function withScope(path: string, scope: ProgressScope): string {
  return `${path}?ctx=${scope}`;
}

/** Build a hash href for a route path that carries the launch context. */
export function scopedHref(path: string, scope: ProgressScope): string {
  return `#${withScope(path, scope)}`;
}

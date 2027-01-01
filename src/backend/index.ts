/**
 * BACKEND LAYER — adapter selection
 * ---------------------------------
 * Three adapters implement one interface (see mode.ts for the rules):
 *
 *   SupabaseBackend   The real backend (Supabase Auth + PostgreSQL + RLS).
 *                     Used when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
 *                     are present and valid.
 *
 *   DevBackend        In-memory development adapter. Used under the Vite dev
 *                     server, or in a production build only when explicitly
 *                     built with VITE_DEMO_MODE=true. It is NOT a database.
 *
 *   UnavailableBackend Production build without configuration. Fails closed.
 *
 * Only public values appear here (URL and anon key). Service-role keys and
 * database passwords must never be placed in any VITE_ variable.
 */
import type { Backend } from "./types";
import { createUnavailableBackend, BACKEND_UNAVAILABLE_MESSAGE } from "./unavailableAdapter";
import { resolveBackendMode, type BackendMode } from "./mode";

export type BackendKind = "supabase" | "dev" | "unavailable";

export interface BackendStatus {
  kind: BackendKind;
  /** True only when talking to a real, persisted PostgreSQL database. */
  isRealDatabase: boolean;
  /** Human-readable label for the UI. */
  label: string;
  /** Shown when the backend is not the real database. */
  warning?: string;
}

const env = (import.meta as unknown as { env?: Record<string, string | boolean | undefined> }).env ?? {};

export const SUPABASE_URL = String(env.VITE_SUPABASE_URL ?? "");
export const SUPABASE_ANON_KEY = String(env.VITE_SUPABASE_ANON_KEY ?? "");

export const backendMode: BackendMode = resolveBackendMode({
  supabaseUrl: SUPABASE_URL,
  supabaseAnonKey: SUPABASE_ANON_KEY,
  isDevServer: env.DEV === true,
  demoModeFlag: typeof env.VITE_DEMO_MODE === "string" ? env.VITE_DEMO_MODE : undefined,
});

/** True only when a valid Supabase URL and anon key are present. */
export const isSupabaseConfigured = backendMode === "supabase";

export const backendStatus: BackendStatus =
  backendMode === "supabase"
    ? {
        kind: "supabase",
        isRealDatabase: true,
        label: "Supabase PostgreSQL",
      }
    : backendMode === "dev"
      ? {
          kind: "dev",
          isRealDatabase: false,
          label: "Development mode — no database connected",
          warning:
            "No Supabase credentials are configured, so this session uses an in-memory development adapter. Nothing is persisted and this is not a production database.",
        }
      : {
          kind: "unavailable",
          isRealDatabase: false,
          label: "Backend not configured",
          warning: BACKEND_UNAVAILABLE_MESSAGE,
        };

let instance: Backend | null = null;

export async function getBackend(): Promise<Backend> {
  if (instance) return instance;

  if (backendMode === "supabase") {
    const { createSupabaseBackend } = await import("./supabaseAdapter");
    instance = createSupabaseBackend(SUPABASE_URL, SUPABASE_ANON_KEY);
  } else if (backendMode === "dev") {
    const { createDevBackend } = await import("./devAdapter");
    instance = createDevBackend();
  } else {
    instance = createUnavailableBackend();
  }

  return instance;
}

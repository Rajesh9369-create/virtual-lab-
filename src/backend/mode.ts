/**
 * BACKEND MODE — pure selection logic (no import.meta, no side effects).
 *
 *   "supabase"    Real backend. Used whenever a valid Supabase URL and anon
 *                 key are configured. Takes precedence over everything else.
 *   "dev"         In-memory development adapter. Allowed ONLY when running
 *                 under the Vite dev server, or when a production build was
 *                 explicitly built with VITE_DEMO_MODE=true.
 *   "unavailable" Production build without a valid backend configuration.
 *                 Fails closed: authentication is refused with a clear
 *                 message. Public educational content still renders.
 *
 * Production never silently becomes development mode.
 */

export type BackendMode = "supabase" | "dev" | "unavailable";

export interface BackendModeInput {
  supabaseUrl: string;
  supabaseAnonKey: string;
  /** True under `vite` dev server (import.meta.env.DEV). */
  isDevServer: boolean;
  /** Raw value of VITE_DEMO_MODE, if any. Only the literal "true" enables demo mode. */
  demoModeFlag: string | undefined;
}

/** Accepts https URLs, and http only for a local loopback host. */
export function isAcceptableSupabaseUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return false;
  }
  if (url.protocol === "https:") return true;
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1")
  );
}

export function resolveBackendMode(input: BackendModeInput): BackendMode {
  const urlPresent = input.supabaseUrl.trim().length > 0;
  const keyPresent = input.supabaseAnonKey.trim().length > 0;

  if (urlPresent && keyPresent && isAcceptableSupabaseUrl(input.supabaseUrl)) {
    return "supabase";
  }
  if (input.isDevServer) return "dev";
  if (input.demoModeFlag === "true") return "dev";
  return "unavailable";
}

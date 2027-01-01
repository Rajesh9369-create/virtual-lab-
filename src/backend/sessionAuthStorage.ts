/**
 * SESSION STORAGE FOR SUPABASE AUTH TOKENS
 * ----------------------------------------
 * Tokens are kept in sessionStorage, not localStorage. They are cleared when
 * the tab or browser session ends, so they do not persist across browser
 * restarts.
 *
 * Limitation (documented in docs/SECURITY.md): sessionStorage is still
 * readable by JavaScript on this origin. This reduces persistence; it is NOT
 * equivalent to HttpOnly cookies. HttpOnly cookie sessions need a trusted
 * server-side component, which this static app does not have.
 */

/** Supabase names its keys sb-<project-ref>-auth-token (and the PKCE verifier). */
const LEGACY_KEY_PATTERN = /^sb-[a-z0-9-]+-auth-token(-code-verifier)?$/;

/**
 * Removes tokens left in localStorage by earlier builds. Users who had a
 * persisted session will need to sign in once again.
 */
export function purgeLegacyAuthTokens(): void {
  try {
    const store = window.localStorage;
    for (let i = store.length - 1; i >= 0; i -= 1) {
      const key = store.key(i);
      if (key && LEGACY_KEY_PATTERN.test(key)) store.removeItem(key);
    }
  } catch {
    // Storage can be blocked by browser policy. Nothing to purge then.
  }
}

/**
 * Reads return null when storage is unavailable, so the user is signed out.
 * Writes throw, so a failed session save is reported, not silently dropped.
 */
export const sessionAuthStorage = {
  getItem(key: string): string | null {
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    window.sessionStorage.setItem(key, value);
  },
  removeItem(key: string): void {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Already unavailable; nothing to remove.
    }
  },
};

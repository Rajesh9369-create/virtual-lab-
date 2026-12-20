/**
 * Returns the URL only if it is an absolute https URL. Anything else
 * (javascript:, data:, relative, malformed) returns null, so the caller
 * renders plain text instead of a link.
 */
export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

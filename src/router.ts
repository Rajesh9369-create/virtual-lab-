import { useEffect, useState } from "react";

/**
 * Minimal hash-based router — the simplest reliable approach for a
 * statically served single-page app. Routes look like "#/curriculum".
 * Non-route hashes (e.g. the in-page anchor "#main") return null so
 * they never hijack navigation.
 */
export function parseRoute(hash: string): string | null {
  /* A `?ctx=` launch context is not part of the route path. */
  const raw = hash.replace(/^#/, "").split("?")[0];
  if (raw === "" || raw === "/") return "/";
  if (!raw.startsWith("/")) return null; // in-page anchor, not a route
  const clean = raw.replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

export function useRoute() {
  const [route, setRoute] = useState<{ path: string; hash: string }>(() => ({
    path: parseRoute(window.location.hash) ?? "/",
    hash: window.location.hash,
  }));

  useEffect(() => {
    const onHashChange = () => {
      const next = parseRoute(window.location.hash);
      if (next !== null) setRoute({ path: next, hash: window.location.hash });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return { path: route.path, hash: route.hash };
}

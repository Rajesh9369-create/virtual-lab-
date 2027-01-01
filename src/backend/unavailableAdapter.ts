/**
 * UNAVAILABLE ADAPTER — production builds without a valid backend.
 *
 * Fails closed. Every backend operation rejects with one explicit message,
 * so nothing is silently treated as a development session. Read-only
 * identity queries return "no user", which keeps public pages rendering.
 */
import type { Backend } from "./types";

export const BACKEND_UNAVAILABLE_MESSAGE =
  "Sign-in is unavailable because this build has no backend configured. Public content remains available.";

export function createUnavailableBackend(): Backend {
  const fail = async (): Promise<never> => {
    throw new Error(BACKEND_UNAVAILABLE_MESSAGE);
  };

  const handler: ProxyHandler<object> = {
    get(_target, prop) {
      switch (prop) {
        case "kind":
          return "unavailable";
        case "isRealDatabase":
          return false;
        // Not thenable: returning the proxy from an async function must not
        // trigger a call to "then".
        case "then":
          return undefined;
        case "getCurrentUserId":
          return async () => null;
        case "getProfile":
          return async () => null;
        case "onAuthStateChange":
          return () => () => {};
        default:
          return typeof prop === "string" ? fail : undefined;
      }
    },
  };

  // The proxy answers only the methods above; every other call rejects.
  return new Proxy({}, handler) as unknown as Backend;
}

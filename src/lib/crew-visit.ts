/** Per-tab marker. A new tab, a quit browser, and a relaunched PWA do not have it. */
export const CREW_VISIT_KEY = "cg-crew-visit";

const SESSION_COOKIE_NAME = /^(?:__Secure-)?authjs\.session-token(?:\.\d+)?$/;

type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function hasCrewVisit(storage: KeyValueStore | null | undefined): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(CREW_VISIT_KEY) === "1";
  } catch {
    return false;
  }
}

export function markCrewVisit(storage: KeyValueStore | null | undefined) {
  try {
    storage?.setItem(CREW_VISIT_KEY, "1");
  } catch {
    /* storage can be blocked; the login screen stays available */
  }
}

export function clearCrewVisit(storage: KeyValueStore | null | undefined) {
  try {
    storage?.removeItem(CREW_VISIT_KEY);
  } catch {
    /* nothing to clear */
  }
}

/**
 * Auth.js always sets Expires on the JWT cookie, which makes it last for weeks.
 * A cookie with no Expires and no Max-Age is discarded when the browser process ends.
 * Sign-out cookies (Max-Age=0) stay deletions so the server session is actually cleared.
 */
export function sessionCookieAsBrowserSession(setCookie: string): string {
  const name = setCookie.slice(0, setCookie.indexOf("=")).trim();
  if (!SESSION_COOKIE_NAME.test(name)) return setCookie;
  if (/;\s*max-age=0(?:\s*;|$)/i.test(setCookie)) return setCookie;
  return setCookie.replace(/;\s*expires=[^;]*/gi, "").replace(/;\s*max-age=[^;]*/gi, "");
}

export function rewriteAuthSetCookies(setCookies: string[]): string[] {
  return setCookies.map(sessionCookieAsBrowserSession);
}

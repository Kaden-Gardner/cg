import assert from "node:assert/strict";
import test from "node:test";
import {
  clearCrewVisit,
  hasCrewVisit,
  markCrewVisit,
  sessionCookieAsBrowserSession,
} from "../src/lib/crew-visit.ts";

function memory() {
  const values = new Map<string, string>();
  return {
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
    removeItem(key: string) {
      values.delete(key);
    },
  };
}

test("a crew visit lives only in the storage it was written to", () => {
  const tab = memory();
  const otherTab = memory();
  assert.equal(hasCrewVisit(tab), false);
  markCrewVisit(tab);
  assert.equal(hasCrewVisit(tab), true);
  assert.equal(hasCrewVisit(otherTab), false);
  clearCrewVisit(tab);
  assert.equal(hasCrewVisit(tab), false);
});

test("the auth session cookie is not given a lasting expiry", () => {
  const persistent =
    "__Secure-authjs.session-token=abc; Path=/; Expires=Thu, 15 Jan 2027 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax";
  const session = sessionCookieAsBrowserSession(persistent);
  assert.match(session, /__Secure-authjs\.session-token=abc/);
  assert.doesNotMatch(session, /expires=/i);
  assert.doesNotMatch(session, /max-age=/i);
  assert.match(session, /HttpOnly/i);
  assert.match(session, /Secure/i);
});

test("a chunked session cookie is treated the same way", () => {
  const chunk = "authjs.session-token.0=abc; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax";
  const session = sessionCookieAsBrowserSession(chunk);
  assert.doesNotMatch(session, /max-age=/i);
  assert.match(session, /HttpOnly/i);
});

test("sign-out still deletes the cookie, and other auth cookies stay put", () => {
  const cleared = "authjs.session-token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax";
  assert.equal(sessionCookieAsBrowserSession(cleared), cleared);
  const csrf = "__Host-authjs.csrf-token=xyz; Path=/; HttpOnly; Secure; SameSite=Lax";
  assert.equal(sessionCookieAsBrowserSession(csrf), csrf);
});

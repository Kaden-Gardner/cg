import assert from "node:assert/strict";
import test from "node:test";
import { chooseGuestNumber, GUEST_LIMIT } from "../src/lib/guest.ts";

test("guest numbers take the lowest free spot from 1 to 100", () => {
  assert.equal(chooseGuestNumber(new Set(), []), 1);
  assert.equal(chooseGuestNumber(new Set([1, 2, 4]), []), 3);
  const full = new Set(Array.from({ length: GUEST_LIMIT }, (_, index) => index + 1));
  assert.equal(chooseGuestNumber(full, []), null);
  assert.equal(chooseGuestNumber(full, [40, 2]), 40);
});

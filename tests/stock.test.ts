import assert from "node:assert/strict";
import test from "node:test";
import { canAdvance } from "../src/lib/stock.ts";

test("a ticket moves one step at a time, and a finished ticket can only be cancelled", () => {
  assert.equal(canAdvance("RECEIVED", "PREPARING"), true);
  assert.equal(canAdvance("PREPARING", "READY"), true);
  assert.equal(canAdvance("READY", "COMPLETED"), true);
  assert.equal(canAdvance("COMPLETED", "CANCELLED"), true);
  assert.equal(canAdvance("RECEIVED", "COMPLETED"), false);
  assert.equal(canAdvance("CANCELLED", "COMPLETED"), false);
});

import assert from "node:assert/strict";
import test from "node:test";
import { usageRates, usageWindow } from "../src/lib/usage-rate.ts";

test("a measurement item is containers times the amount per container, over sale days", () => {
  const [rate] = usageRates({
    items: [{ id: "beef", mode: "MEASUREMENT", amountPerContainer: 10, unit: "lb" }],
    entries: [
      { itemId: "beef", date: "2026-12-01", containers: 1 },
      { itemId: "beef", date: "2026-12-02", containers: 0.5 },
      { itemId: "beef", date: "2026-12-03", containers: 2 },
    ],
    windowStart: "2026-12-01",
    windowEnd: "2026-12-04",
    saleDates: ["2026-12-01", "2026-12-02", "2026-12-04"],
    orderCount: 20,
    linkedUnits: { beef: 40 },
  });
  assert.equal(rate?.days, 3);
  assert.equal(rate?.amount, 15);
  assert.equal(rate?.perDay, "5.0000 lb/day");
  assert.equal(rate?.per100Orders, "75.0000 lb/100 orders");
  assert.equal(rate?.per100Linked, "37.5000 lb/100 sold");
});

test("a word description is containers per day, and a blank sale day counts as zero", () => {
  const [rate] = usageRates({
    items: [{ id: "lettuce", mode: "WORDS", amountPerContainer: 5, unit: "lb" }],
    entries: [{ itemId: "lettuce", date: "2026-12-01", containers: 2 }],
    windowStart: "2026-12-01",
    windowEnd: "2026-12-02",
    saleDates: ["2026-12-01", "2026-12-02"],
    orderCount: 0,
    linkedUnits: { lettuce: 0 },
  });
  assert.equal(rate?.perDay, "1.0000 containers/day");
  assert.equal(rate?.per100Orders, "—");
  assert.equal(rate?.per100Linked, "—");
});

test("usage logged on a day with no sales stays out of the rate", () => {
  const [rate] = usageRates({
    items: [{ id: "buns", mode: "MEASUREMENT", amountPerContainer: 8, unit: "count" }],
    entries: [{ itemId: "buns", date: "2026-12-02", containers: 4 }],
    windowStart: "2026-12-01",
    windowEnd: "2026-12-02",
    saleDates: ["2026-12-01"],
    orderCount: 10,
    linkedUnits: { buns: 10 },
  });
  assert.equal(rate?.amount, 0);
  assert.equal(rate?.perDay, "0.0000 count/day");
});

test("the all window runs from the first logged day to the latest", () => {
  assert.deepEqual(usageWindow("all", "2026-12-17", ["2026-12-10", "2026-12-02", "2026-12-15"]), {
    start: "2026-12-02",
    end: "2026-12-15",
  });
  assert.deepEqual(usageWindow("7", "2026-12-17", []), { start: "2026-12-11", end: "2026-12-17" });
  assert.deepEqual(usageWindow("all", "2026-12-17", []), { start: "2026-12-17", end: "2026-12-17" });
});

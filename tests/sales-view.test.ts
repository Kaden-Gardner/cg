import assert from "node:assert/strict";
import test from "node:test";
import { eachDate, hourLabel, rangeFor } from "../src/lib/dates.ts";
import { salesCsv } from "../src/lib/sales-view.ts";

test("a sales export keeps pre-tax and tax in separate columns", () => {
  const csv = salesCsv([
    {
      ticket: "CG-12",
      businessDate: "2026-06-01",
      customer: "3FA9C01B",
      channel: "TRUCK",
      preTaxCents: 1500,
      taxCents: 0,
      feeCents: 0,
      netCents: 1500,
      costCents: 400,
      totalCents: 1500,
      orderCount: 1,
      items: "1x Commodore Burger, fries",
    },
  ]);
  const [header, row] = csv.split("\n");
  assert.match(header ?? "", /pre_tax,sales_tax/);
  assert.match(row ?? "", /3FA9C01B/);
  assert.match(row ?? "", /"1x Commodore Burger, fries"/);
  assert.match(row ?? "", /15\.00,0\.00/);
});

test("week and month ranges are business dates", () => {
  const now = new Date("2026-12-16T18:00:00Z");
  const week = rangeFor("week", "UTC", now);
  assert.equal(week.end, "2026-12-16");
  assert.equal(week.start, "2026-12-10");
  const month = rangeFor("month", "UTC", now);
  assert.equal(month.start, "2026-12-01");
  assert.equal(month.end, "2026-12-31");
  assert.equal(eachDate("2026-12-14", "2026-12-16").length, 3);
  assert.equal(hourLabel(0), "12a");
  assert.equal(hourLabel(13), "1p");
});

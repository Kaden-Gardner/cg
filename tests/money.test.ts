import assert from "node:assert/strict";
import test from "node:test";
import {
  channelFeeCents,
  formatRatio,
  orderNetCents,
  recipeCostCents,
  summarize,
  taxCents,
  unitCostFromPack,
} from "../src/lib/money.ts";

test("Kaden's profit ratio is revenue divided by cost", () => {
  const report = summarize(
    [
      {
        businessDate: "2026-06-01",
        channel: "TRUCK",
        grossCents: 150000,
        taxCents: 0,
        feeCents: 0,
        costCents: 50000,
        lines: [{ itemId: "burger", name: "Commodore Burger", quantity: 10, grossCents: 150000, costCents: 50000 }],
      },
    ],
    [],
    "net",
  );
  assert.equal(report.total.ratio, 3);
  assert.equal(formatRatio(report.total.revenueCents, report.total.costCents), "3.0×");
  assert.equal(report.basisLabel, "Profit ratio (net revenue ÷ cost)");
  assert.equal(report.days[0]?.ratio, 3);
  assert.equal(report.items[0]?.ratio, 3);
  assert.equal(report.total.profitCents, 100000);
});

test("net revenue subtracts tax, channel fees, and one-off expenses", () => {
  const gross = 10000;
  const tax = taxCents(gross, 8);
  const fees = channelFeeCents(gross, 2, {
    commissionPercent: 15,
    flatFeeCents: 50,
    processingPercent: 2.9,
    processingFlatCents: 30,
  });
  assert.equal(tax, 800);
  assert.equal(fees, 1500 + 290 + (50 + 30) * 2);
  const net = orderNetCents(gross, tax, fees);
  const report = summarize(
    [
      {
        businessDate: "2026-06-02",
        channel: "DOORDASH",
        grossCents: gross,
        taxCents: tax,
        feeCents: fees,
        costCents: 2500,
        lines: [{ itemId: "burger", name: "Commodore Burger", quantity: 4, grossCents: gross, costCents: 2500 }],
      },
    ],
    [{ businessDate: "2026-06-02", amountCents: 500 }],
    "net",
  );
  assert.equal(report.total.netCents, net - 500);
  assert.equal(report.total.revenueCents, net - 500);
  assert.equal(report.channels[0]?.feeCents, fees);
  assert.equal(formatRatio(150000, 50000), "3.0×");
  const grossView = summarize(
    [
      {
        businessDate: "2026-06-02",
        channel: "DOORDASH",
        grossCents: gross,
        taxCents: tax,
        feeCents: fees,
        costCents: 2500,
        lines: [{ itemId: "burger", name: "Commodore Burger", quantity: 4, grossCents: gross, costCents: 2500 }],
      },
    ],
    [{ businessDate: "2026-06-02", amountCents: 500 }],
    "gross",
  );
  assert.equal(grossView.total.revenueCents, gross);
  assert.equal(grossView.total.ratio, gross / 2500);
});

test("average ticket is pre-tax sales divided by counted orders", () => {
  const report = summarize(
    [
      {
        businessDate: "2026-06-03",
        channel: "DOORDASH",
        grossCents: 3000,
        taxCents: 0,
        feeCents: 0,
        costCents: 900,
        orderCount: 3,
        lines: [{ itemId: "burger", name: "Commodore Burger", quantity: 3, grossCents: 3000, costCents: 900 }],
      },
    ],
    [],
    "net",
  );
  assert.equal(report.total.orderCount, 3);
  assert.equal(report.total.averageTicketCents, 1000);
  assert.equal(report.total.grossCents, 3000);
  assert.equal(report.total.taxCents, 0);
  assert.equal(report.total.ratio, 3000 / 900);
});

test("pack price and pack size produce the unit cost used by recipes", () => {
  assert.equal(unitCostFromPack(540, 12), 45);
  assert.equal(recipeCostCents([{ quantity: 2, unitCostCents: 45 }, { quantity: 1, unitCostCents: 20 }]), 110);
  assert.throws(() => unitCostFromPack(100, 0));
});

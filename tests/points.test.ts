import assert from "node:assert/strict";
import test from "node:test";
import { allocateCustomerCode, normalizeCustomerCode, randomCustomerCode } from "../src/lib/customer-code.ts";
import { awardPointsForLines, choosePointsAction, earnPoints, redemptionPlan, roundToNickel } from "../src/lib/points.ts";

test("customer codes are 8 hexadecimal characters", () => {
  for (let i = 0; i < 30; i += 1) {
    assert.match(randomCustomerCode(), /^[0-9A-F]{8}$/);
  }
});

test("customer codes ignore spaces and reject anything else", () => {
  assert.equal(normalizeCustomerCode("3fa9 c01b"), "3FA9C01B");
  assert.equal(normalizeCustomerCode("3FA9-C01B"), "3FA9C01B");
  assert.equal(normalizeCustomerCode("3FA9C01"), null);
  assert.equal(normalizeCustomerCode("3FA9C01BG"), null);
  assert.equal(normalizeCustomerCode("ZZZZZZZZ"), null);
});

test("code allocation retries when the first code is taken", async () => {
  const planned = ["AAAAAAAA", "BBBBBBBB"];
  let index = 0;
  const taken = new Set(["AAAAAAAA"]);
  const code = await allocateCustomerCode(async (value) => taken.has(value), () => planned[index++] ?? "CCCCCCCC");
  assert.equal(code, "BBBBBBBB");
  assert.equal(index, 2);
});

test("code allocation gives up after repeated collisions", async () => {
  await assert.rejects(
    () => allocateCustomerCode(async () => true, () => "AAAAAAAA"),
    /Could not generate a customer code/,
  );
});

test("points add up per item, and a line keeps only its highest tier", () => {
  const twoBurgers = earnPoints([
    { itemId: "commodore-burger", name: "Commodore", quantity: 2, unitCents: 849 },
    { itemId: "canned-soda", name: "Soda", quantity: 1, unitCents: 200 },
  ]);
  assert.equal(twoBurgers.points, 2);
  assert.equal(twoBurgers.rows.map((row) => row.label).join(", "), "2 × Commodore = 2, Soda (<$3) = 0");

  assert.equal(earnPoints([{ itemId: "coastal-cob", name: "Coastal Cob", quantity: 1, unitCents: 299 }]).points, 0);
  assert.equal(earnPoints([{ itemId: "beach-stix", name: "Beach Stix", quantity: 1, unitCents: 325 }]).points, 1);

  const paradise = earnPoints([{ itemId: "commodore-burger", name: "Commodore", quantity: 1, unitCents: 1299, paradise: true }]);
  assert.equal(paradise.points, 5);
  const twoCombos = earnPoints([{ itemId: "commodore-burger", name: "Commodore", quantity: 2, unitCents: 1299, paradise: true }]);
  assert.equal(twoCombos.points, 10);

  assert.equal(earnPoints([{ itemId: "bermuda-beach-stix", name: "Bermuda Beach Stix", quantity: 3, unitCents: 649, bermuda: true }]).points, 30);
  const bermudaCombo = earnPoints([{ itemId: "bermuda-commodore", name: "Bermuda Commodore", quantity: 1, unitCents: 1749, bermuda: true, paradise: true }]);
  assert.equal(bermudaCombo.points, 10);

  assert.equal(earnPoints([{ itemId: "the-skipper", name: "The Skipper", quantity: 1, unitCents: 1699 }]).points, 5);
  assert.equal(earnPoints([{ itemId: "the-captain-g", name: "The Captain G", quantity: 2, unitCents: 0 }]).points, 10);
  assert.equal(earnPoints([{ itemId: "presidential-suite", name: "The Presidential Suite", quantity: 1, unitCents: 1899, bermuda: true }]).points, 10);

  assert.equal(awardPointsForLines([{ itemId: "commodore-burger", name: "Commodore", quantity: 2, unitCents: 849 }], { promo: true }), 50);
  assert.equal(awardPointsForLines([{ itemId: "the-skipper", name: "The Skipper", quantity: 1, unitCents: 1699 }], { promo: true, promoPoints: 40 }), 40);
});

test("award and use points are mutually exclusive", () => {
  assert.equal(choosePointsAction({ award: true, use: false, promo: false }), "award");
  assert.equal(choosePointsAction({ award: false, use: true, promo: false }), "use");
  assert.equal(choosePointsAction({ award: false, use: false, promo: true }), "promo");
  assert.equal(choosePointsAction({ award: true, use: true, promo: false }), "conflict");
  assert.equal(choosePointsAction({ award: false, use: true, promo: true }), "conflict");
  assert.equal(choosePointsAction({ award: false, use: false, promo: false }), "none");
});

test("redemption rounds each pre-tax line to the nearest nickel, then adds", () => {
  assert.equal(roundToNickel(849), 850);
  assert.equal(roundToNickel(325), 325);
  assert.equal(roundToNickel(822.5), 825);
  assert.equal(roundToNickel(851), 850);
  assert.equal(roundToNickel(0), 0);

  const lines = [{ lineCents: 849 }, { lineCents: 325 }];
  const covered = redemptionPlan(235, lines);
  assert.equal(covered.ok, true);
  assert.equal(covered.needed, 235);
  assert.equal(covered.shortfall, 0);

  const oneBurger = redemptionPlan(170, [{ lineCents: 849 }]);
  assert.equal(oneBurger.needed, 170);
  const stix = redemptionPlan(65, [{ lineCents: 325 }]);
  assert.equal(stix.needed, 65);

  const perLine = redemptionPlan(0, [{ lineCents: 847 }, { lineCents: 847 }]);
  assert.equal(perLine.needed, 338);

  const short = redemptionPlan(40, [{ lineCents: 849 }]);
  assert.equal(short.ok, false);
  assert.equal(short.message, "Not enough points — charge the customer");
  assert.equal(short.balance, 40);
  assert.equal(short.needed, 170);
  assert.equal(short.shortfall, 130);
});

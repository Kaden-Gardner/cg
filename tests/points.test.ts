import assert from "node:assert/strict";
import test from "node:test";
import { allocateCustomerCode, normalizeCustomerCode, randomCustomerCode } from "../src/lib/customer-code.ts";
import { awardPointsForLines, choosePointsAction, pointsNeededForCents, redemptionPlan } from "../src/lib/points.ts";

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

test("points use the highest tier only", () => {
  assert.equal(awardPointsForLines([{ itemId: "commodore-burger" }]), 1);
  assert.equal(awardPointsForLines([{ itemId: "the-skipper" }]), 5);
  assert.equal(awardPointsForLines([{ itemId: "the-captain-g" }]), 5);
  assert.equal(awardPointsForLines([{ itemId: "bermuda-commodore", bermuda: true }]), 10);
  assert.equal(awardPointsForLines([{ itemId: "presidential-suite", bermuda: true }]), 10);
  assert.equal(awardPointsForLines([
    { itemId: "the-skipper" },
    { itemId: "bermuda-beach-stix", bermuda: true },
  ]), 10);
  assert.equal(awardPointsForLines([{ itemId: "commodore-burger" }], { promo: true }), 50);
  assert.equal(awardPointsForLines([{ itemId: "the-skipper" }], { promo: true, promoPoints: 40 }), 40);
});

test("award and use points are mutually exclusive", () => {
  assert.equal(choosePointsAction({ award: true, use: false, promo: false }), "award");
  assert.equal(choosePointsAction({ award: false, use: true, promo: false }), "use");
  assert.equal(choosePointsAction({ award: false, use: false, promo: true }), "promo");
  assert.equal(choosePointsAction({ award: true, use: true, promo: false }), "conflict");
  assert.equal(choosePointsAction({ award: false, use: true, promo: true }), "conflict");
  assert.equal(choosePointsAction({ award: false, use: false, promo: false }), "none");
});

test("redemption covers the total at five cents a point and refuses a shortfall", () => {
  assert.equal(pointsNeededForCents(849), 170);
  assert.equal(pointsNeededForCents(850), 170);
  assert.equal(pointsNeededForCents(851), 171);
  assert.equal(pointsNeededForCents(1), 1);
  assert.equal(pointsNeededForCents(0), 0);

  const covered = redemptionPlan(170, 849);
  assert.equal(covered.ok, true);
  assert.equal(covered.needed, 170);
  assert.equal(covered.shortfall, 0);

  const short = redemptionPlan(40, 849);
  assert.equal(short.ok, false);
  assert.equal(short.message, "Not enough points — charge the customer");
  assert.equal(short.balance, 40);
  assert.equal(short.needed, 170);
  assert.equal(short.shortfall, 130);
});

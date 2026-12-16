import assert from "node:assert/strict";
import test from "node:test";
import { planStockAction } from "../src/lib/stock.ts";

test("completing an order deducts once, and a later complete is not a second deduct", () => {
  assert.equal(planStockAction({ from: "READY", to: "COMPLETED", stockDeducted: false, deductOn: "COMPLETED" }), "deduct");
  assert.equal(planStockAction({ from: "READY", to: "COMPLETED", stockDeducted: true, deductOn: "COMPLETED" }), "none");
});

test("start preparing deducts only when that setting is on", () => {
  assert.equal(planStockAction({ from: "RECEIVED", to: "PREPARING", stockDeducted: false, deductOn: "PREPARING" }), "deduct");
  assert.equal(planStockAction({ from: "RECEIVED", to: "PREPARING", stockDeducted: false, deductOn: "COMPLETED" }), "none");
});

test("the completed path still deducts if preparing was supposed to and did not", () => {
  assert.equal(planStockAction({ from: "READY", to: "COMPLETED", stockDeducted: false, deductOn: "PREPARING" }), "deduct");
  assert.equal(planStockAction({ from: "PREPARING", to: "READY", stockDeducted: true, deductOn: "PREPARING" }), "none");
});

test("cancelling or refunding a completed order restores stock only when it was deducted", () => {
  assert.equal(planStockAction({ from: "COMPLETED", to: "CANCELLED", stockDeducted: true, deductOn: "COMPLETED" }), "restore");
  assert.equal(planStockAction({ from: "COMPLETED", to: "CANCELLED", stockDeducted: false, deductOn: "COMPLETED" }), "none");
  assert.equal(planStockAction({ from: "PREPARING", to: "CANCELLED", stockDeducted: true, deductOn: "PREPARING" }), "restore");
  assert.equal(planStockAction({ from: "RECEIVED", to: "CANCELLED", stockDeducted: false, deductOn: "COMPLETED" }), "none");
});

test("skipping a status is illegal and does not move stock", () => {
  assert.equal(planStockAction({ from: "RECEIVED", to: "COMPLETED", stockDeducted: false, deductOn: "COMPLETED" }), "illegal");
  assert.equal(planStockAction({ from: "CANCELLED", to: "COMPLETED", stockDeducted: false, deductOn: "COMPLETED" }), "illegal");
});

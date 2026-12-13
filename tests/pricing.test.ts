import assert from "node:assert/strict";
import test from "node:test";
import { quote, type Selection } from "../src/lib/pricing.ts";

function base(overrides: Partial<Selection> & { itemId: string }): Selection {
  return {
    quantity: 1,
    doubleDecker: false,
    paradise: false,
    miniMeal: false,
    bacon: false,
    meat: null,
    pocketStyle: false,
    side: null,
    drink: null,
    instructions: "",
    ...overrides,
  };
}

test("commodore double paradise bacon prices the upgrades", () => {
  const priced = quote(base({
    itemId: "commodore-burger",
    doubleDecker: true,
    paradise: true,
    bacon: true,
    side: "beach-stix",
    drink: "cola",
  }));
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  assert.equal(priced.line.unitCents, 999 + 325 + 450 + 225);
  assert.equal(priced.line.lineCents, 1999);
  assert.ok(priced.line.details.includes("Double Decker"));
  assert.ok(priced.line.details.includes("Paradise Combo"));
  assert.ok(priced.line.details.includes("Beach Stix"));
  assert.ok(priced.line.details.includes("Cola"));
  assert.ok(priced.line.details.includes("Admiral's Choice Bacon"));
});

test("bahama double decker is 3.75", () => {
  const priced = quote(base({ itemId: "bahama-burger", doubleDecker: true }));
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  assert.equal(priced.line.unitCents, 1049 + 375);
  assert.ok(priced.line.details.includes("Double Decker (2 patties + 2 tortillas)"));
});

test("mini meal replaces the entree price and can add bacon", () => {
  const priced = quote(base({
    itemId: "sandbar-porkie",
    miniMeal: true,
    bacon: true,
    side: "coastal-cob",
    drink: "orange",
  }));
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  assert.equal(priced.line.unitCents, 749 + 225);
  assert.ok(priced.line.details.includes("Small Coastal Cob"));
});

test("mini meal cannot also be a double decker", () => {
  const priced = quote(base({
    itemId: "commodore-burger",
    miniMeal: true,
    doubleDecker: true,
    side: "beach-stix",
    drink: "cola",
  }));
  assert.equal(priced.ok, false);
});

test("sunrise pockets are not a paradise combo", () => {
  const priced = quote(base({
    itemId: "sunrise-pockets",
    paradise: true,
    meat: "ham",
    side: "beach-stix",
    drink: "cola",
  }));
  assert.equal(priced.ok, false);
});

test("breakfast meat and yacht dog pocket style are recorded", () => {
  const pocket = quote(base({ itemId: "yacht-dog", pocketStyle: true }));
  assert.equal(pocket.ok, true);
  if (pocket.ok) assert.ok(pocket.line.details.includes("Pocket Style"));
  const kolache = quote(base({ itemId: "sunrise-pockets", meat: "sausage", quantity: 2 }));
  assert.equal(kolache.ok, true);
  if (kolache.ok) {
    assert.equal(kolache.line.lineCents, 499 * 2);
    assert.ok(kolache.line.details.includes("Sausage"));
  }
});

test("skipper includes a drink choice and the fixed combo", () => {
  const missing = quote(base({ itemId: "the-skipper" }));
  assert.equal(missing.ok, false);
  const priced = quote(base({ itemId: "the-skipper", drink: "root-beer" }));
  assert.equal(priced.ok, true);
  if (!priced.ok) return;
  assert.equal(priced.line.unitCents, 1599);
  assert.ok(priced.line.details.includes("Beach Stix"));
  assert.ok(priced.line.details.includes("Root Beer"));
});

test("captain g is not orderable and bermuda boardwalk allows both meats", () => {
  assert.equal(quote(base({ itemId: "the-captain-g" })).ok, false);
  const burrito = quote(base({ itemId: "bermuda-boardwalk-burrito", meat: "both" }));
  assert.equal(burrito.ok, true);
  if (!burrito.ok) return;
  assert.equal(burrito.line.bermuda, true);
  assert.equal(burrito.line.unitCents, 1349);
  assert.ok(burrito.line.details.includes("Bermuda Style"));
  assert.ok(burrito.line.details.includes("Sausage & Ham"));
});

test("presidential suite and soda require a drink", () => {
  assert.equal(quote(base({ itemId: "presidential-suite" })).ok, false);
  const suite = quote(base({ itemId: "presidential-suite", drink: "lemon-lime" }));
  assert.equal(suite.ok, true);
  if (suite.ok) assert.equal(suite.line.unitCents, 1999);
  const soda = quote(base({ itemId: "canned-soda", drink: "diet-cola" }));
  assert.equal(soda.ok, true);
  if (soda.ok) assert.equal(soda.line.unitCents, 199);
});

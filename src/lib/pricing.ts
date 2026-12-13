import { findItem, type MenuItem } from "./menu";
import { cleanText } from "./text";
import type { LineSnapshot } from "./types";

export const BACON_ADDON_CENTS = 225;
export const PARADISE_CENTS = 450;
export const MINI_MEAL_CENTS = 749;

export const SIDES = [
  { id: "beach-stix", label: "Beach Stix" },
  { id: "portside-potatoes", label: "Portside Potatoes" },
  { id: "coastal-cob", label: "Coastal Cob" },
] as const;

export const DRINKS = [
  { id: "cola", label: "Cola" },
  { id: "diet-cola", label: "Diet Cola" },
  { id: "lemon-lime", label: "Lemon-Lime" },
  { id: "root-beer", label: "Root Beer" },
  { id: "orange", label: "Orange" },
] as const;

export type SideId = (typeof SIDES)[number]["id"];
export type DrinkId = (typeof DRINKS)[number]["id"];
export type MeatChoice = "sausage" | "ham" | "both";

export type Selection = {
  itemId: string;
  quantity: number;
  doubleDecker: boolean;
  paradise: boolean;
  miniMeal: boolean;
  bacon: boolean;
  meat: MeatChoice | null;
  pocketStyle: boolean;
  side: SideId | null;
  drink: DrinkId | null;
  instructions: string;
};

export type QuoteResult = { ok: true; line: LineSnapshot } | { ok: false; error: string };

const SIDE_IDS = new Set<string>(SIDES.map((side) => side.id));
const DRINK_IDS = new Set<string>(DRINKS.map((drink) => drink.id));

function fail(error: string): QuoteResult {
  return { ok: false, error };
}

function sideLabel(id: SideId): string {
  return SIDES.find((side) => side.id === id)?.label ?? id;
}

function drinkLabel(id: DrinkId): string {
  return DRINKS.find((drink) => drink.id === id)?.label ?? id;
}

export function priceFields(item: Pick<MenuItem, "doubleDeckerCents" | "paradise" | "paradiseCents" | "miniMeal" | "miniMealCents" | "baconAddon" | "baconAddonCents">) {
  return {
    doubleDeckerCents: item.doubleDeckerCents ?? null,
    paradiseCents: item.paradiseCents ?? (item.paradise ? PARADISE_CENTS : null),
    miniMealCents: item.miniMealCents ?? (item.miniMeal ? MINI_MEAL_CENTS : null),
    baconAddonCents: item.baconAddonCents ?? (item.baconAddon ? BACON_ADDON_CENTS : null),
  };
}

export function recipeOptionKeys(selection: Selection): string[] {
  const keys = [selection.miniMeal ? "mini" : "base"];
  if (selection.doubleDecker) keys.push("double");
  if (selection.bacon) keys.push("bacon");
  if (selection.pocketStyle) keys.push("pocket");
  if (selection.meat === "sausage" || selection.meat === "both") keys.push("meat:sausage");
  if (selection.meat === "ham" || selection.meat === "both") keys.push("meat:ham");
  if (selection.side) keys.push(`${selection.miniMeal ? "mini-side" : "side"}:${selection.side}`);
  if (selection.miniMeal) keys.push("mini-drink");
  else if (selection.paradise) keys.push("drink");
  return keys;
}

export function emptySelection(item: MenuItem): Selection {
  return {
    itemId: item.id,
    quantity: 1,
    doubleDecker: false,
    paradise: false,
    miniMeal: false,
    bacon: false,
    meat: item.meatMode ? "sausage" : null,
    pocketStyle: false,
    side: null,
    drink: null,
    instructions: "",
  };
}

function isSelection(value: unknown): value is Selection {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<Selection>;
  return (
    typeof row.itemId === "string" &&
    typeof row.quantity === "number" &&
    typeof row.doubleDecker === "boolean" &&
    typeof row.paradise === "boolean" &&
    typeof row.miniMeal === "boolean" &&
    typeof row.bacon === "boolean" &&
    typeof row.pocketStyle === "boolean" &&
    typeof row.instructions === "string" &&
    (row.meat === null || row.meat === "sausage" || row.meat === "ham" || row.meat === "both") &&
    (row.side === null || (typeof row.side === "string" && SIDE_IDS.has(row.side))) &&
    (row.drink === null || (typeof row.drink === "string" && DRINK_IDS.has(row.drink)))
  );
}

export function quote(input: unknown, source?: MenuItem): QuoteResult {
  if (!isSelection(input)) return fail("That item couldn't be read. Choose it again.");
  const item = source ?? findItem(input.itemId);
  if (source && source.id !== input.itemId) return fail("That item couldn't be read. Choose it again.");
  if (!item || !item.orderable || item.priceCents == null) return fail("That item isn't available to order.");
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 8) {
    return fail("Quantity must be between 1 and 8.");
  }
  const prices = priceFields(item);
  if (input.doubleDecker && prices.doubleDeckerCents == null) return fail("Double Decker isn't offered on that item.");
  if (input.paradise && prices.paradiseCents == null) return fail("Paradise Combo isn't offered on that item.");
  if (input.miniMeal && prices.miniMealCents == null) return fail("Mini Meal isn't offered on that item.");
  if (input.paradise && input.miniMeal) return fail("Choose either a Paradise Combo or a Mini Meal.");
  if (input.doubleDecker && input.miniMeal) return fail("Mini Meal is a smaller portion, so it can't be a Double Decker.");
  if (input.bacon && prices.baconAddonCents == null) return fail("Admiral's Choice Bacon is already the whole item.");
  if (input.pocketStyle && !item.pocketStyle) return fail("Pocket Style is only for the Yacht Dog.");

  if (item.meatMode) {
    const allowed = item.meatMode === "and-or" ? ["sausage", "ham", "both"] : ["sausage", "ham"];
    if (!input.meat || !allowed.includes(input.meat)) return fail("Choose sausage or ham.");
  } else if (input.meat !== null) {
    return fail("That item doesn't take a sausage or ham choice.");
  }

  const sideRequired = input.paradise || input.miniMeal;
  if (sideRequired) {
    if (!input.side) return fail("Choose a side — Beach Stix, Portside Potatoes, or Coastal Cob.");
  } else if (input.side !== null) {
    return fail("A side choice is only part of a Paradise Combo or Mini Meal.");
  }

  const drinkRequired = sideRequired || item.chooseDrink;
  if (drinkRequired) {
    if (!input.drink) return fail(item.drinkPrompt ?? "Choose a drink.");
  } else if (input.drink !== null) {
    return fail("A drink choice isn't part of that item.");
  }

  const instructions = cleanText(input.instructions, 180);
  if (instructions === null) return fail("Special instructions need to be plain text.");

  let unit = item.priceCents;
  if (input.miniMeal && prices.miniMealCents != null) unit = prices.miniMealCents;
  else {
    if (input.doubleDecker && prices.doubleDeckerCents != null) unit += prices.doubleDeckerCents;
    if (input.paradise && prices.paradiseCents != null) unit += prices.paradiseCents;
  }
  if (input.bacon && prices.baconAddonCents != null) unit += prices.baconAddonCents;

  const details: string[] = [];
  if (item.bermuda) details.push("Bermuda Style");
  if (item.includedNotes) details.push(...item.includedNotes);
  if (input.doubleDecker && item.doubleDeckerNote) details.push(item.doubleDeckerNote);
  if (input.miniMeal) details.push("Mini Meal");
  if (input.paradise) details.push("Paradise Combo");
  if (input.side) details.push(input.miniMeal ? `Small ${sideLabel(input.side)}` : sideLabel(input.side));
  else if (item.includedSide) details.push(item.includedSide);
  if (input.drink) details.push(drinkLabel(input.drink));
  if (input.meat === "sausage") details.push("Sausage");
  if (input.meat === "ham") details.push("Ham");
  if (input.meat === "both") details.push("Sausage & Ham");
  if (input.pocketStyle) details.push("Pocket Style");
  if (input.bacon) details.push(item.baconIncluded ? "Extra Admiral's Choice Bacon" : "Admiral's Choice Bacon");

  return {
    ok: true,
    line: {
      itemId: item.id,
      name: item.name,
      quantity: input.quantity,
      unitCents: unit,
      lineCents: unit * input.quantity,
      costCents: 0,
      optionKeys: recipeOptionKeys(input),
      usage: [],
      bermuda: item.bermuda,
      details,
      instructions,
    },
  };
}

import bcrypt from "bcryptjs";
import type { MenuItem } from "./menu";
import { MENU } from "./menu";
import { priceFields } from "./pricing";
import { TRAILER_CODE, TRAILER_NAME } from "./trailer";
import { prisma } from "./prisma";
import { unitCostFromPack } from "./money";

const INVENTORY: {
  id: string;
  name: string;
  unit: string;
  packSize: number;
  packPriceCents: number;
  onHand: number;
  low: number;
}[] = [
  { id: "bun", name: "Burger bun", unit: "bun", packSize: 8, packPriceCents: 320, onHand: 10, low: 24 },
  { id: "patty", name: "Smash patty", unit: "each", packSize: 10, packPriceCents: 1500, onHand: 80, low: 20 },
  { id: "cheese", name: "Cheese slice", unit: "slice", packSize: 24, packPriceCents: 480, onHand: 60, low: 16 },
  { id: "bacon", name: "Bacon", unit: "slice", packSize: 16, packPriceCents: 800, onHand: 48, low: 16 },
  { id: "tortilla", name: "Tortilla", unit: "each", packSize: 12, packPriceCents: 300, onHand: 40, low: 12 },
  { id: "lettuce", name: "Lettuce leaf", unit: "each", packSize: 10, packPriceCents: 400, onHand: 30, low: 8 },
  { id: "pork", name: "Smoked pork", unit: "each", packSize: 8, packPriceCents: 1200, onHand: 24, low: 6 },
  { id: "hotdog", name: "Hot dog", unit: "each", packSize: 8, packPriceCents: 400, onHand: 24, low: 8 },
  { id: "dough", name: "Kolache dough", unit: "each", packSize: 12, packPriceCents: 600, onHand: 36, low: 12 },
  { id: "egg", name: "Egg", unit: "each", packSize: 12, packPriceCents: 360, onHand: 36, low: 12 },
  { id: "potato", name: "Potato", unit: "each", packSize: 10, packPriceCents: 500, onHand: 30, low: 8 },
  { id: "sausage", name: "Sausage", unit: "each", packSize: 10, packPriceCents: 600, onHand: 30, low: 8 },
  { id: "ham", name: "Ham", unit: "slice", packSize: 10, packPriceCents: 600, onHand: 30, low: 8 },
  { id: "fries", name: "Fries", unit: "each", packSize: 20, packPriceCents: 800, onHand: 40, low: 10 },
  { id: "corn", name: "Corn cob", unit: "each", packSize: 12, packPriceCents: 480, onHand: 24, low: 6 },
  { id: "soda", name: "Canned soda", unit: "each", packSize: 12, packPriceCents: 600, onHand: 36, low: 12 },
  { id: "pepperjack", name: "Pepper jack", unit: "slice", packSize: 20, packPriceCents: 600, onHand: 40, low: 10 },
  { id: "jalapeno", name: "Jalapeño", unit: "oz", packSize: 16, packPriceCents: 400, onHand: 20, low: 4 },
  { id: "relish", name: "Jalapeño relish", unit: "oz", packSize: 8, packPriceCents: 320, onHand: 16, low: 4 },
];

const BASE: Record<string, [string, number][]> = {
  "the-skipper": [["bun", 1], ["patty", 2], ["cheese", 2], ["bacon", 3], ["fries", 1], ["soda", 1]],
  "commodore-burger": [["bun", 1], ["patty", 1], ["cheese", 1]],
  "bahama-burger": [["tortilla", 1], ["patty", 1], ["cheese", 1]],
  "bahama-wrap": [["lettuce", 1], ["patty", 1], ["cheese", 1]],
  "sandbar-porkie": [["bun", 1], ["pork", 1]],
  "yacht-dog": [["bun", 1], ["hotdog", 1]],
  "boardwalk-burrito": [["tortilla", 1], ["egg", 2], ["potato", 1]],
  "sunrise-pockets": [["dough", 1], ["egg", 1], ["potato", 0.5]],
  "beach-stix": [["fries", 1]],
  "portside-potatoes": [["potato", 1], ["cheese", 1]],
  "coastal-cob": [["corn", 1]],
  "admirals-bacon": [["bacon", 3]],
  "canned-soda": [["soda", 1]],
  "presidential-suite": [["bun", 1], ["patty", 3], ["bacon", 4], ["pepperjack", 2], ["jalapeno", 1], ["potato", 1], ["soda", 1]],
  "bermuda-commodore": [["bun", 1], ["patty", 3], ["bacon", 3], ["pepperjack", 2], ["jalapeno", 1]],
  "bermuda-bahama-burger": [["tortilla", 2], ["patty", 3], ["bacon", 3], ["pepperjack", 2], ["jalapeno", 1]],
  "bermuda-bahama-wrap": [["lettuce", 2], ["patty", 3], ["bacon", 3], ["pepperjack", 2], ["jalapeno", 1]],
  "bermuda-sandbar-porkie": [["bun", 1], ["pork", 2], ["bacon", 3], ["pepperjack", 2], ["jalapeno", 1]],
  "bermuda-boardwalk-burrito": [["tortilla", 1], ["egg", 2], ["potato", 1], ["bacon", 2], ["pepperjack", 1], ["jalapeno", 1]],
  "bermuda-sunrise-pockets": [["dough", 1], ["egg", 1], ["bacon", 2], ["pepperjack", 1], ["jalapeno", 0.5]],
  "bermuda-yacht-dog": [["bun", 1], ["hotdog", 1], ["bacon", 2], ["pepperjack", 1], ["relish", 1]],
  "bermuda-beach-stix": [["fries", 1], ["bacon", 2], ["pepperjack", 1], ["jalapeno", 0.5]],
  "bermuda-portside-potatoes": [["potato", 1], ["bacon", 2], ["pepperjack", 1], ["jalapeno", 0.5]],
};

const DOUBLE: Record<string, [string, number][]> = {
  "commodore-burger": [["patty", 1]],
  "bahama-burger": [["patty", 1], ["tortilla", 1]],
  "bahama-wrap": [["patty", 1]],
};

const FULL_SIDES: [string, [string, number][]][] = [
  ["side:beach-stix", [["fries", 1]]],
  ["side:portside-potatoes", [["potato", 1]]],
  ["side:coastal-cob", [["corn", 1]]],
];

const MINI_SIDES: [string, [string, number][]][] = [
  ["mini-side:beach-stix", [["fries", 0.5]]],
  ["mini-side:portside-potatoes", [["potato", 0.5]]],
  ["mini-side:coastal-cob", [["corn", 0.5]]],
];

function linesFor(item: MenuItem): { optionKey: string; inventoryItemId: string; quantity: number }[] {
  const prices = priceFields(item);
  const rows: { optionKey: string; inventoryItemId: string; quantity: number }[] = [];
  const add = (optionKey: string, pairs: [string, number][]) => {
    for (const [inventoryItemId, quantity] of pairs) rows.push({ optionKey, inventoryItemId, quantity });
  };
  add("base", BASE[item.id] ?? []);
  if (prices.miniMealCents != null) {
    add("mini", (BASE[item.id] ?? []).map(([id, qty]) => [id, Math.max(0.25, qty / 2)] as [string, number]));
    for (const [key, pairs] of MINI_SIDES) add(key, pairs);
    add("mini-drink", [["soda", 1]]);
  }
  if (prices.doubleDeckerCents != null) add("double", DOUBLE[item.id] ?? [["patty", 1]]);
  if (prices.baconAddonCents != null) add("bacon", [["bacon", 2]]);
  if (item.pocketStyle) add("pocket", [["dough", 1]]);
  if (item.meatMode) {
    add("meat:sausage", [["sausage", 1]]);
    add("meat:ham", [["ham", 1]]);
  }
  if (prices.paradiseCents != null) {
    for (const [key, pairs] of FULL_SIDES) add(key, pairs);
    add("drink", [["soda", 1]]);
  }
  return rows;
}

let seeding: Promise<void> | null = null;

export function ensureSeed(): Promise<void> {
  seeding ??= runSeed().catch((error) => {
    seeding = null;
    throw error;
  });
  return seeding;
}

async function runSeed() {
  const trailer = await prisma.customer.findUnique({ where: { code: TRAILER_CODE }, select: { id: true } });
  if (!trailer) {
    await prisma.customer.create({
      data: { id: "ss-retirement", code: TRAILER_CODE, displayName: TRAILER_NAME, email: null, passwordHash: "", pointsBalance: 0 },
    });
  }
  if ((await prisma.settings.count()) === 0) {
    await prisma.settings.create({ data: { id: 1 } });
  }
  if ((await prisma.counter.count()) === 0) {
    await prisma.counter.create({ data: { id: "ticket", value: 0 } });
  }
  if ((await prisma.channelFee.count()) === 0) {
    await prisma.channelFee.createMany({
      data: [
        { channel: "TRUCK", label: "Truck / App" },
        { channel: "DOORDASH", label: "DoorDash", commissionPercent: 15 },
        { channel: "UBER_EATS", label: "Uber Eats", commissionPercent: 15 },
        { channel: "GRUBHUB", label: "Grubhub", commissionPercent: 15 },
        { channel: "OTHER", label: "Other" },
      ],
    });
  }
  if ((await prisma.menuItem.count()) === 0) {
    for (const item of INVENTORY) {
      const unitCost = unitCostFromPack(item.packPriceCents, item.packSize);
      await prisma.inventoryItem.create({
        data: {
          id: item.id,
          name: item.name,
          unit: item.unit,
          packSize: item.packSize,
          packPriceCents: item.packPriceCents,
          unitCostCents: unitCost,
          quantityOnHand: item.onHand,
          lowStockThreshold: item.low,
        },
      });
      await prisma.inventoryCostHistory.create({
        data: {
          inventoryItemId: item.id,
          packPriceCents: item.packPriceCents,
          packSize: item.packSize,
          unitCostCents: unitCost,
          quantityAdded: item.onHand,
          note: "Opening stock",
        },
      });
    }
    for (const [index, item] of MENU.entries()) {
      const prices = priceFields(item);
      await prisma.menuItem.create({
        data: {
          id: item.id,
          name: item.name,
          category: item.category,
          description: item.description,
          priceCents: item.priceCents,
          priceLabel: item.priceLabel,
          badge: item.badge,
          emoji: item.emoji,
          sortOrder: index,
          orderable: item.orderable,
          bermuda: item.bermuda,
          featured: item.featured ?? false,
          doubleDeckerCents: prices.doubleDeckerCents,
          doubleDeckerNote: item.doubleDeckerNote,
          paradiseCents: prices.paradiseCents,
          miniMealCents: prices.miniMealCents,
          baconAddonCents: prices.baconAddonCents,
          baconIncluded: item.baconIncluded,
          meatMode: item.meatMode,
          pocketStyle: item.pocketStyle,
          chooseDrink: item.chooseDrink,
          drinkPrompt: item.drinkPrompt,
          includedSide: item.includedSide,
          includedNotes: item.includedNotes ?? undefined,
        },
      });
      const recipes = linesFor(item);
      if (recipes.length) {
        await prisma.recipeLine.createMany({
          data: recipes.map((line) => ({
            menuItemId: item.id,
            inventoryItemId: line.inventoryItemId,
            optionKey: line.optionKey,
            quantity: line.quantity,
          })),
        });
      }
    }
  }
  await seedManager();
}

async function seedManager() {
  if ((await prisma.employee.count()) > 0) return;
  const employeeId = process.env.SEED_MANAGER_EMPLOYEE_ID?.trim().toUpperCase();
  const email = process.env.SEED_MANAGER_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_MANAGER_PASSWORD ?? "";
  const name = process.env.SEED_MANAGER_NAME?.trim() || "Manager";
  if (!employeeId || !email || password.length < 8) return;
  await prisma.employee.create({
    data: {
      employeeId,
      email,
      name,
      role: "MANAGER",
      passwordHash: await bcrypt.hash(password, 10),
      notifyEmail: true,
    },
  });
}

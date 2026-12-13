import type { MenuItem as DbMenuItem } from "@prisma/client";
import type { MeatMode, MenuItem } from "./menu";
import { money } from "./format";

export function toMenuItem(row: DbMenuItem): MenuItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    priceCents: row.priceCents,
    priceLabel: row.priceCents == null ? "TBD" : money(row.priceCents),
    badge: row.badge ?? undefined,
    emoji: row.emoji,
    options: [],
    orderable: row.orderable && row.active,
    bermuda: row.bermuda,
    featured: row.featured,
    doubleDeckerCents: row.doubleDeckerCents ?? undefined,
    doubleDeckerNote: row.doubleDeckerNote ?? undefined,
    paradiseCents: row.paradiseCents,
    miniMealCents: row.miniMealCents,
    baconAddonCents: row.baconAddonCents,
    paradise: row.paradiseCents != null,
    miniMeal: row.miniMealCents != null,
    baconAddon: row.baconAddonCents != null,
    baconIncluded: row.baconIncluded,
    meatMode: (row.meatMode as MeatMode | null) ?? undefined,
    pocketStyle: row.pocketStyle,
    chooseDrink: row.chooseDrink,
    drinkPrompt: row.drinkPrompt ?? undefined,
    includedSide: row.includedSide ?? undefined,
    includedNotes: Array.isArray(row.includedNotes) ? (row.includedNotes as string[]) : undefined,
  };
}

export function liveOptions(item: MenuItem): string[] {
  const tags: string[] = [];
  if (item.includedSide) tags.push(`Includes ${item.includedSide}${item.chooseDrink ? " & a drink" : ""}`);
  if (item.doubleDeckerCents != null) {
    const extra = item.doubleDeckerNote?.toLowerCase().includes("tortilla") ? " (2 patties + 2 tortillas)" : "";
    tags.push(`Double Decker +${money(item.doubleDeckerCents)}${extra}`);
  }
  if (item.paradiseCents != null) tags.push(`Paradise Combo +${money(item.paradiseCents)}`);
  if (item.miniMealCents != null) tags.push(`Mini Meal ${money(item.miniMealCents)}`);
  if (item.baconAddonCents != null) tags.push(`+ Admiral's Bacon ${money(item.baconAddonCents)}`);
  if (item.pocketStyle) tags.push("Pocket Version Available");
  if (item.meatMode === "and-or") tags.push("Sausage &/or Ham");
  else if (item.meatMode) tags.push("Sausage or Ham");
  if (!item.orderable) tags.push("Official Recipe Coming Soon");
  return tags;
}

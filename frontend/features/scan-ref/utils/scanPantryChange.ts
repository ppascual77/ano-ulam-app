import type { GroceryItem } from "@/frontend/core/grocery/utils/buildGroceryList";
import { groupGroceryItems, inPantry, pantryMatch } from "@/frontend/core/grocery/utils/groupGroceryItems";
import type { PantryIngredient } from "@/frontend/core/pantry/types";

/** Where an ingredient comes from: the photo, added by hand, the basics
 *  taken as given (empty pantry), or the pantry itself. */
export type Source = "ref" | "added" | "basic" | "pantry";
export type SourceOf = (ingredientId: string) => { source: Source; label: string } | null;

const WATER = /^water\b/i;
export const isWater = (item: GroceryItem) => WATER.test(item.canonicalName);

export type ScanPantryChange = {
  /** Go in: what these meals use that the scan found. Never the whole ref:
   *  Home's check-in only clears what a cooked meal used. */
  added: PantryIngredient[];
  /** Come out: in the pantry, but they said it isn't enough. */
  removed: PantryIngredient[];
  /** Left to buy once that's done (what the grocery list will show). */
  toBuy: GroceryItem[];
  /** What went in, as the user knows it, each once. */
  fromRef: string[];
  basics: string[];
};

/** What saving meals (or keeping a plan) from a scan does to the pantry, so
 *  the grocery list knows what's at home. `need`: ids marked "To buy" by hand. */
export function scanPantryChange(items: GroceryItem[], pantry: PantryIngredient[], sourceOf: SourceOf, need: ReadonlySet<string> = new Set()): ScanPantryChange {
  const out = new Set(items.flatMap((item) => (item.ingredientId && need.has(item.ingredientId) ? (pantryMatch(pantry, item)?.id ?? []) : [])));
  const kept = pantry.filter((p) => !out.has(p.id));
  const added: PantryIngredient[] = [];
  const fromRef = new Set<string>();
  const basics = new Set<string>();
  for (const item of items) {
    const id = item.ingredientId;
    if (!id || need.has(id) || isWater(item) || inPantry(kept, item)) continue;
    const from = sourceOf(id);
    if (!from || from.source === "pantry") continue;
    added.push({ id, name: item.canonicalName });
    (from.source === "basic" ? basics : fromRef).add(from.label);
  }
  return {
    added,
    removed: pantry.filter((p) => out.has(p.id)),
    toBuy: groupGroceryItems(items, [...kept, ...added]).toBuy,
    fromRef: [...fromRef],
    basics: [...basics],
  };
}

/** "We put 2 items on your grocery list and the rest in your pantry." */
export function changeMessage({ toBuy, added }: ScanPantryChange): string {
  if (toBuy.length === 0) return "You have everything you need.";
  return `We put ${toBuy.length} ${toBuy.length === 1 ? "item" : "items"} on your grocery list${added.length ? " and the rest in your pantry" : ""}.`;
}

import type { PantryIngredient } from "@/frontend/core/pantry/types";
import type { FoundItem } from "../store/useScanSessionStore";

type List = { found: FoundItem[]; removed: string[] };

const sameNames = (a: string[], b: string[]) => a.length > 0 && a.length === b.length && a.every((n) => b.includes(n));

/** Another photo (the freezer, after the fridge) onto the same list: what's
 *  in both is listed once. Clearly seen this time, it's no longer asked about,
 *  and it's back if it had been taken off. */
export function mergeFound({ found, removed }: List, more: FoundItem[]): List {
  const list = [...found];
  const back = new Set<string>();
  for (const item of more) {
    const at = list.findIndex((d) => d.key === item.key || sameNames(d.names, item.names));
    if (at < 0) {
      list.push(item);
    } else if (!item.unsure) {
      list[at] = { ...list[at], unsure: false };
      back.add(list[at].key);
    }
  }
  return { found: list, removed: removed.filter((k) => !back.has(k)) };
}

/** What saving the list to the pantry puts in: one ingredient per item not there yet. The
 *  catalog has twins ("eggs" and "Chicken egg, raw"): the one more meals use.
 *  `unknown`: how many no ingredient stands for, so they can't go in. */
export function pantryPicks(items: PantryIngredient[][], pantry: PantryIngredient[], mealsUsing: (id: string) => number): { picks: PantryIngredient[]; unknown: number } {
  const have = new Set(pantry.map((p) => p.id));
  const picks: PantryIngredient[] = [];
  let unknown = 0;
  for (const twins of items) {
    if (twins.length === 0) unknown++;
    if (twins.length === 0 || twins.some((t) => have.has(t.id))) continue;
    const pick = twins.reduce((best, t) => (mealsUsing(t.id) > mealsUsing(best.id) ? t : best));
    have.add(pick.id);
    picks.push(pick);
  }
  return { picks, unknown };
}

/** "Carrot, broccoli and eggs"; a long list ends in "and 6 more". */
export function namesLine(names: string[], most: number): string {
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const shown = names.slice(0, names.length > most + 1 ? most : names.length).map((n, i) => (i ? lower(n) : n));
  const more = names.length - shown.length;
  if (more) return `${shown.join(", ")} and ${more} more`;
  return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}

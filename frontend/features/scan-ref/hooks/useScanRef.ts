import { useCallback, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getIngredientCatalog, getMealIngredientIndex, type CatalogIngredient } from "@/api/meals";
import { useRealMeals } from "@/frontend/core/meals/hooks/useRealMeals";
import { usePantry } from "@/frontend/core/pantry/hooks/usePantry";
import { usePantryMatches } from "@/frontend/core/pantry/hooks/usePantryMatches";
import { pantryProteinGroups, proteinGroupOf } from "@/frontend/core/pantry/matching";
import { pantryName } from "@/frontend/core/pantry/pantryName";
import { grocerySection, type GrocerySectionKey } from "@/frontend/core/grocery/utils/groceryLabels";
import type { PantryIngredient } from "@/frontend/core/pantry/types";
import { usePlannerPool } from "@/frontend/features/meal-planner/hooks/usePlannerPool";
import { HOME_BASICS, QUICK_ADDS } from "../constants/homeItems";
import { useScanSessionStore, type FoundItem } from "../store/useScanSessionStore";
import { buildScanPlan } from "../utils/buildScanPlan";
import { pantryPicks } from "../utils/scanList";
import type { Source, SourceOf } from "../utils/scanPantryChange";

const PLAN_SERVINGS = 2;
const NO_PANTRY: PantryIngredient[] = [];

// The scan's list (what was found, minus removals, plus adds) and what comes
// of it: the By Pantry matches (usePantryMatches, over the list and the
// pantry together) and the 5-day plan. Looking changes nothing; saving is
// useScanCommit's.
export function useScanRef() {
  const { day, found, removed, confirmed, added, basics, photos, begin, addPhoto, change, decideBasics } = useScanSessionStore();
  const { data: pantry = NO_PANTRY, isSuccess: pantryReady } = usePantry();
  // Decided once per scan: saving a meal fills the pantry, and the rest of
  // the basics still count.
  useEffect(() => {
    if (day && basics === null && pantryReady) decideBasics(pantry.length === 0);
  }, [day, basics, pantryReady, pantry.length, decideBasics]);

  // Both shared with By Pantry (same query keys).
  const { data: catalog, isLoading: loadingCatalog, refetch: refetchCatalog } = useQuery({ queryKey: ["ingredients", "matching"], queryFn: getIngredientCatalog, staleTime: 10 * 60 * 1000 });
  const { data: index, refetch: refetchIndex } = useQuery({ queryKey: ["meals", "ingredient-index"], queryFn: getMealIngredientIndex, staleTime: 5 * 60 * 1000 });
  const { data: meals, isLoading: loadingMeals, refetch: refetchMeals } = useRealMeals();
  const { pool } = usePlannerPool();

  const byName = useMemo(() => new Map((catalog ?? []).map((row) => [row.canonical_name, row])), [catalog]);
  const byId = useMemo(() => new Map((catalog ?? []).map((row) => [row.id, row])), [catalog]);
  const { items, unsure } = useMemo(() => {
    const kept = found.filter((d) => !removed.includes(d.key));
    const asking = (d: FoundItem) => !!d.unsure && !confirmed.includes(d.key);
    // One they named themselves is in `added`, under its real name.
    return { items: kept.filter((d) => d.label && !asking(d)), unsure: kept.filter(asking) };
  }, [found, removed, confirmed]);

  // The check screen's rows. Unticked ones keep their place.
  const isOn = (d: FoundItem) => !removed.includes(d.key) && (!d.unsure || confirmed.includes(d.key));
  const sectionOf = (d: FoundItem): GrocerySectionKey | "other" => {
    const row = d.names.map((n) => byName.get(n)).find(Boolean);
    return row ? grocerySection(row.category) : "other";
  };
  const sureRows = found.filter((d) => !d.unsure).map((d) => ({ ...d, on: isOn(d), section: sectionOf(d) }));
  // One they named is in `added` now.
  const unsureRows = found.filter((d) => d.unsure && (d.label || !confirmed.includes(d.key))).map((d) => ({ ...d, on: isOn(d) }));

  const { have, sources } = useMemo(() => {
    const sources = new Map<string, { source: Source; label: string }>();
    const have: PantryIngredient[] = [];
    // First one in wins: chicken in the photo and in the pantry is one
    // chicken, seen in the ref.
    const put = (item: PantryIngredient, source: Source, label: string) => {
      if (sources.has(item.id)) return;
      sources.set(item.id, { source, label });
      have.push(item);
    };
    const putNamed = (names: string[], source: Source, label: string) =>
      names.forEach((n) => {
        const row = byName.get(n);
        if (row) put({ id: row.id, name: row.canonical_name }, source, label);
      });
    items.forEach((d) => putNamed(d.names, "ref", d.label));
    added.forEach((a) => put(a, "added", pantryName(a.name)));
    pantry.forEach((p) => put(p, "pantry", pantryName(p.name)));
    HOME_BASICS.filter((p) => basics?.includes(p.label)).forEach((p) => putNamed(p.names, "basic", p.label));
    return { have, sources };
  }, [items, added, pantry, basics, byName]);

  // Where an ingredient is, directly or through a generic item ("Chicken"
  // is behind any fresh cut, as in matchMeals). null: they don't have it.
  const sourceOf: SourceOf = useMemo(() => {
    const groups = new Map<string, { source: Source; label: string }>();
    for (const p of have) {
      for (const g of pantryProteinGroups([{ name: p.name, category: byId.get(p.id)?.category }])) if (!groups.has(g)) groups.set(g, sources.get(p.id)!);
    }
    return (id) => {
      const row = byId.get(id);
      const group = proteinGroupOf(row?.canonical_name, row?.category);
      return sources.get(id) ?? (group ? groups.get(group) : undefined) ?? null;
    };
  }, [have, sources, byId]);

  const matches = usePantryMatches(have);

  // The scanned (or just added) items each meal uses, by label.
  const usesByMeal = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const meal of index ?? []) {
      const from = meal.meal_ingredients.map((mi) => sourceOf(mi.ingredient_id));
      map.set(meal.id, [...new Set(from.flatMap((f) => (f && (f.source === "ref" || f.source === "added") ? [f.label] : [])))]);
    }
    return map;
  }, [index, sourceOf]);

  // What saving the list to the pantry would put in, the ones added by hand
  // included.
  const toPantry = useMemo(() => {
    const uses = new Map<string, number>();
    for (const meal of index ?? []) for (const { ingredient_id } of meal.meal_ingredients) uses.set(ingredient_id, (uses.get(ingredient_id) ?? 0) + 1);
    const rowsOf = (names: string[]) => names.flatMap((n) => byName.get(n) ?? []).map((row) => ({ id: row.id, name: row.canonical_name }));
    return pantryPicks([...items.map((d) => rowsOf(d.names)), ...added.map((a) => [a])], pantry, (id) => uses.get(id) ?? 0);
  }, [items, added, pantry, index, byName]);

  const plan = useMemo(
    () => buildScanPlan({ matches: matches.results, pool, scannedUses: (id) => usesByMeal.get(id)?.length ?? 0, servings: PLAN_SERVINGS }),
    [matches.results, pool, usesByMeal],
  );

  const suggestions = useMemo(
    () => QUICK_ADDS.map((n) => byName.get(n)).filter((row): row is CatalogIngredient => !!row && !sources.has(row.id)),
    [byName, sources],
  );

  const add = useCallback(
    (item: PantryIngredient) => {
      const now = useScanSessionStore.getState();
      // Something removed by mistake, or that the scan wasn't sure of: it's
      // the found item.
      const seen = now.found.find((d) => d.names.includes(item.name));
      if (seen) return change({ removed: now.removed.filter((k) => k !== seen.key), confirmed: [...now.confirmed, seen.key] });
      if (!now.added.some((p) => p.id === item.id)) change({ added: [...now.added, item] });
    },
    [change],
  );

  return {
    /** There's a list from today. */
    hasList: !!day,
    begin,
    addPhoto,
    /** Everything the photos showed, removed or not. */
    foundCount: found.length,
    items,
    photos,
    sureRows,
    unsureRows,
    /** Not counted until they say yes (confirm). */
    unsure,
    confirm: (key: string) => change({ confirmed: [...useScanSessionStore.getState().confirmed, key] }),
    confirmedCount: found.filter((d) => d.unsure && confirmed.includes(d.key)).length,
    added,
    pantry,
    pantryReady,
    /** In the pantry already, and not from the photos: shown on its own. */
    alsoInPantry: pantry.filter((p) => sources.get(p.id)?.source === "pantry"),
    toPantry,
    basics: basics ?? [],
    /** Shown while any is ticked, or the pantry has nothing else. */
    asksBasics: !!basics && (basics.length > 0 || pantry.length === 0),
    /** Basics taken off (with an empty pantry they start as all of them). */
    basicsRemoved: basics?.length || pantry.length === 0 ? HOME_BASICS.length - (basics?.length ?? 0) : 0,
    /** Items on the list, pantry and basics included. */
    count: items.length + added.length + pantry.length + (basics?.length ?? 0),
    removedCount: removed.length,
    /** Ticks or unticks a found item. */
    toggle: (key: string) => {
      const now = useScanSessionStore.getState();
      const item = now.found.find((d) => d.key === key);
      if (!item) return;
      const without = (keys: string[]) => keys.filter((k) => k !== key);
      if (isOn(item)) change(item.unsure ? { confirmed: without(now.confirmed) } : { removed: [...now.removed, key] });
      else change({ removed: without(now.removed), ...(item.unsure && { confirmed: [...now.confirmed, key] }) });
    },
    add,
    removeAdded: (id: string) => change({ added: added.filter((p) => p.id !== id) }),
    toggleBasic: (label: string) => change({ basics: basics?.includes(label) ? basics.filter((b) => b !== label) : [...(basics ?? []), label] }),
    catalog,
    loadingCatalog,
    suggestions,
    sources,
    sourceOf,
    matches,
    meals: meals ?? [],
    isLoading: matches.isLoading || loadingMeals || basics === null,
    /** Done loading, but something the matches need never came (offline):
     *  no meals then doesn't mean nothing fits. */
    failed: !catalog || !index || !meals,
    retry: () => {
      if (!catalog) void refetchCatalog();
      if (!index) void refetchIndex();
      if (!meals) void refetchMeals();
    },
    usesByMeal,
    plan,
  };
}

export type ScanRef = ReturnType<typeof useScanRef>;

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getIngredientCatalog, getMealIngredientIndex, type CatalogIngredient } from "@/api/meals";
import { useRealMeals } from "@/frontend/core/meals/hooks/useRealMeals";
import { usePantry } from "@/frontend/core/pantry/hooks/usePantry";
import { usePantryMatches } from "@/frontend/core/pantry/hooks/usePantryMatches";
import { pantryProteinGroups, proteinGroupOf } from "@/frontend/core/pantry/matching";
import { pantryName } from "@/frontend/core/pantry/pantryName";
import type { PantryIngredient } from "@/frontend/core/pantry/types";
import { usePlannerPool } from "@/frontend/features/meal-planner/hooks/usePlannerPool";
import { MISSED_SUGGESTIONS, SAMPLE_DETECTIONS, SAMPLE_PANTRY } from "../mock/sampleScan";
import { buildScanPlan } from "../utils/buildScanPlan";

const PLAN_SERVINGS = 2;

/** Where an ingredient comes from, in the meal sheet. */
export type Source = "ref" | "added" | "pantry";

// The scan's list (what was found, minus removals, plus adds) and what comes
// of it: the By Pantry matches (usePantryMatches, over the list and the saved
// pantry together) and the 5-day plan. Nothing here is saved: the list lives
// as long as the screen does.
export function useScanRef() {
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [added, setAdded] = useState<PantryIngredient[]>([]);
  const { data: savedPantry = [] } = usePantry();
  // Both shared with By Pantry (same query keys).
  const { data: catalog, isLoading: loadingCatalog } = useQuery({ queryKey: ["ingredients", "matching"], queryFn: getIngredientCatalog, staleTime: 10 * 60 * 1000 });
  const { data: index } = useQuery({ queryKey: ["meals", "ingredient-index"], queryFn: getMealIngredientIndex, staleTime: 5 * 60 * 1000 });
  const { data: meals, isLoading: loadingMeals } = useRealMeals();
  const { pool } = usePlannerPool();

  const byName = useMemo(() => new Map((catalog ?? []).map((row) => [row.canonical_name, row])), [catalog]);
  const items = useMemo(() => SAMPLE_DETECTIONS.filter((d) => !removed.has(d.key)), [removed]);
  const pantry = useMemo(
    () => (savedPantry.length > 0 ? savedPantry.map((p) => ({ label: pantryName(p.name), names: [p.name] })) : SAMPLE_PANTRY),
    [savedPantry],
  );

  const { have, sources, labels } = useMemo(() => {
    const sources = new Map<string, Source>();
    const labels = new Map<string, string>();
    const have: PantryIngredient[] = [];
    const put = (name: string, source: Source, label?: string) => {
      const row = byName.get(name);
      if (!row || sources.has(row.id)) return;
      sources.set(row.id, source);
      if (label) labels.set(row.id, label);
      have.push({ id: row.id, name: row.canonical_name });
    };
    items.forEach((d) => d.names.forEach((n) => put(n, "ref", d.label)));
    added.forEach((a) => put(a.name, "added", pantryName(a.name)));
    pantry.forEach((p) => p.names.forEach((n) => put(n, "pantry")));
    return { have, sources, labels };
  }, [items, added, pantry, byName]);

  const matches = usePantryMatches(have);

  // The scanned (or just added) items each meal uses, by label. A generic
  // "Chicken" is behind any fresh cut, as in matchMeals.
  const usesByMeal = useMemo(() => {
    const catalogById = new Map((catalog ?? []).map((row) => [row.id, row]));
    const groupLabels = new Map<string, string>();
    for (const p of have) {
      const source = sources.get(p.id);
      if (source === "pantry") continue;
      for (const g of pantryProteinGroups([{ name: p.name, category: catalogById.get(p.id)?.category }])) groupLabels.set(g, labels.get(p.id) ?? pantryName(p.name));
    }
    const map = new Map<string, string[]>();
    for (const meal of index ?? []) {
      const used = new Set<string>();
      for (const mi of meal.meal_ingredients) {
        const source = sources.get(mi.ingredient_id);
        const group = proteinGroupOf(mi.ingredient?.canonical_name, mi.ingredient?.category);
        const label = source && source !== "pantry" ? labels.get(mi.ingredient_id) : !source && group ? groupLabels.get(group) : undefined;
        if (label) used.add(label);
      }
      map.set(meal.id, [...used]);
    }
    return map;
  }, [index, catalog, have, sources, labels]);

  const plan = useMemo(
    () => buildScanPlan({ matches: matches.results, pool, scannedUses: (id) => usesByMeal.get(id)?.length ?? 0, servings: PLAN_SERVINGS }),
    [matches.results, pool, usesByMeal],
  );

  const suggestions = useMemo(
    () => MISSED_SUGGESTIONS.map((n) => byName.get(n)).filter((row): row is CatalogIngredient => !!row && !sources.has(row.id)),
    [byName, sources],
  );

  return {
    items,
    added,
    pantry,
    /** Items on the list, pantry included. */
    count: items.length + added.length + pantry.length,
    removedCount: removed.size,
    remove: (key: string) => setRemoved((prev) => new Set(prev).add(key)),
    restore: () => setRemoved(new Set()),
    add: (item: PantryIngredient) => {
      // Something removed by mistake: put the found item back.
      const found = SAMPLE_DETECTIONS.find((d) => d.names.includes(item.name));
      if (found) return setRemoved((prev) => new Set([...prev].filter((k) => k !== found.key)));
      setAdded((prev) => (prev.some((p) => p.id === item.id) ? prev : [...prev, item]));
    },
    removeAdded: (id: string) => setAdded((prev) => prev.filter((p) => p.id !== id)),
    catalog,
    loadingCatalog,
    suggestions,
    sources,
    matches,
    meals: meals ?? [],
    isLoading: matches.isLoading || loadingMeals,
    usesByMeal,
    plan,
  };
}

export type ScanRef = ReturnType<typeof useScanRef>;

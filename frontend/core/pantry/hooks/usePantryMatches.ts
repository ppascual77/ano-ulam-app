import { useMemo } from "react";
import { useAvoidFilter } from "@/frontend/core/preferences/hooks/useAvoidFilter";
import { useQuery } from "@tanstack/react-query";
import { getIngredientsForMatching, getMealIngredientIndex } from "@/api/meals";
import { PANTRY_MIN_FOR_SUGGESTIONS, type PantryIngredient } from "../types";
import { pantryGroupOf, type PantryGroup } from "../pantryGroups";
import { matchMeals, pantryProteinGroups, proteinGroupOf, proteinKindOf, type ProteinKind, type MatchTier, type MissingIngredient, type PantryMealMatch } from "../matching";

export type { MatchTier, MissingIngredient, PantryMealMatch };

/** The one ingredient that would move the most "almost" meals to cook-now. */
export type UnlockTip = { ingredient: MissingIngredient; mealIds: string[] };

export type PantryMatchSummary = {
  /** Meals that are a real match (see matchMeals). */
  matchedMeals: number;
  /** Average share (0-100) of a matched meal's ingredients you already have. */
  averageMatch: number;
  /** Every matched meal, closest first (see matchMeals). */
  results: PantryMealMatch[];
  /** How many matches are in each tier. */
  tierCounts: Record<MatchTier, number>;
  /** The single buy that unlocks the most meals, or null. */
  unlock: UnlockTip | null;
  /** Ingredient ids the pantry covers: its own, plus every fresh cut of an
   *  animal it has a generic item of (so a meal's details agree with the match). */
  coveredIds: Set<string>;
  /** Ingredients still to add before meal ideas unlock: 0 once the pantry
   *  has PANTRY_MIN_FOR_SUGGESTIONS, or any protein (beef alone is enough:
   *  "you have beef, here's what to cook"). */
  needed: number;
  /** The pantry's protein items by animal (catalog names), for "Start with
   *  your beef tapa" when there's just one. */
  proteinItems: Partial<Record<ProteinKind, string[]>>;
};

/** How well the catalog's meals match the pantry, by ingredient id. */
export function usePantryMatches(pantry: PantryIngredient[]) {
  const { data: index, isLoading } = useQuery({
    queryKey: ["meals", "ingredient-index"],
    queryFn: getMealIngredientIndex,
    staleTime: 5 * 60 * 1000,
  });

  // Each pantry item's category, for the protein groups (shares the
  // ingredient search's catalog query).
  const { data: catalog, isLoading: loadingCatalog } = useQuery({
    queryKey: ["ingredients", "matching"],
    queryFn: getIngredientsForMatching,
    staleTime: 10 * 60 * 1000,
  });

  // Pro: meals with an ingredient to avoid aren't suggested.
  const { isAvoided } = useAvoidFilter();

  const summary = useMemo<PantryMatchSummary>(() => {
    const have = new Set(pantry.map((p) => p.id));
    const rowById = new Map((catalog ?? []).map((row) => [row.id, row]));
    const groups = pantryProteinGroups(
      pantry.map((p) => ({ name: rowById.get(p.id)?.canonical_name ?? p.name, category: rowById.get(p.id)?.category })),
    );
    const results = matchMeals(index ?? [], have, (id) => isAvoided({ id }), groups);
    const proteinItems: Partial<Record<ProteinKind, string[]>> = {};
    for (const p of pantry) {
      const kind = proteinKindOf(rowById.get(p.id)?.category);
      if (kind) (proteinItems[kind] ??= []).push(rowById.get(p.id)?.canonical_name ?? p.name);
    }
    const hasProtein = Object.keys(proteinItems).length > 0;
    const needed = hasProtein ? 0 : Math.max(PANTRY_MIN_FOR_SUGGESTIONS - pantry.length, 0);
    // Only generic items ("Chicken") cover other cuts; a pork chop doesn't
    // make the details say you have pork belly.
    const coveredIds = new Set(have);
    if (groups.size > 0) {
      for (const row of catalog ?? []) {
        const group = proteinGroupOf(row.canonical_name, row.category);
        if (group && groups.has(group)) coveredIds.add(row.id);
      }
    }
    const tierCounts: Record<MatchTier, number> = { cookNow: 0, almost: 0, trip: 0 };
    for (const r of results) tierCounts[r.tier]++;
    // Meals one ingredient short of cooking, grouped by that ingredient.
    const unlocks = new Map<string, UnlockTip>();
    for (const r of results) {
      if (r.tier === "cookNow" || r.missing.length !== 1) continue;
      const ing = r.missing[0];
      const tip = unlocks.get(ing.id) ?? { ingredient: ing, mealIds: [] };
      tip.mealIds.push(r.mealId);
      unlocks.set(ing.id, tip);
    }
    const unlock = [...unlocks.values()].sort((a, b) => b.mealIds.length - a.mealIds.length)[0] ?? null;
    return {
      tierCounts,
      unlock,
      coveredIds,
      needed,
      proteinItems,
      matchedMeals: results.length,
      averageMatch: results.length ? Math.round(results.reduce((sum, r) => sum + r.have / (r.have + r.need), 0) / results.length * 100) : 0,
      results,
    };
  }, [index, catalog, pantry, isAvoided]);

  return { ...summary, isLoading: isLoading || loadingCatalog };
}

/** Each pantry item's tab group, from its catalog category (shares the
 *  ingredient search's catalog query). */
export function usePantryGroups(pantry: PantryIngredient[]) {
  const { data: catalog } = useQuery({
    queryKey: ["ingredients", "matching"],
    queryFn: getIngredientsForMatching,
    staleTime: 10 * 60 * 1000,
  });
  return useMemo(() => {
    const categoryById = new Map((catalog ?? []).map((row) => [row.id, row.category]));
    return new Map<string, PantryGroup>(pantry.map((p) => [p.id, pantryGroupOf(categoryById.get(p.id))]));
  }, [catalog, pantry]);
}

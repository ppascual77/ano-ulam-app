import { useMemo } from "react";
import { useAvoidFilter } from "@/frontend/core/preferences/hooks/useAvoidFilter";
import { useQuery } from "@tanstack/react-query";
import { getIngredientsForMatching, getMealIngredientIndex } from "@/api/meals";
import type { PantryIngredient } from "../types";
import { pantryGroupOf, type PantryGroup } from "../pantryGroups";
import { matchMeals, type MatchTier, type MissingIngredient, type PantryMealMatch } from "../matching";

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
};

/** How well the catalog's meals match the pantry, by ingredient id. */
export function usePantryMatches(pantry: PantryIngredient[]) {
  const { data: index, isLoading } = useQuery({
    queryKey: ["meals", "ingredient-index"],
    queryFn: getMealIngredientIndex,
    staleTime: 5 * 60 * 1000,
  });

  // Pro: meals with an ingredient to avoid aren't suggested.
  const { isAvoided } = useAvoidFilter();

  const summary = useMemo<PantryMatchSummary>(() => {
    const have = new Set(pantry.map((p) => p.id));
    const results = matchMeals(index ?? [], have, (id) => isAvoided({ id }));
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
      matchedMeals: results.length,
      averageMatch: results.length ? Math.round(results.reduce((sum, r) => sum + r.have / (r.have + r.need), 0) / results.length * 100) : 0,
      results,
    };
  }, [index, pantry, isAvoided]);

  return { ...summary, isLoading };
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

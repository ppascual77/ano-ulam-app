import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getMealIdsUsingIngredient, getPricedLines } from "@/api/priceWatch";
import { useRealMeals } from "@/frontend/core/meals/hooks/useRealMeals";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import type { PriceItem } from "../utils/prices";
import { scoreBestValue } from "../utils/bestValue";
import { priceKeys } from "../queryKeys";
import { usePriceItems } from "./usePriceItems";

const BEST_VALUE_LIMIT = 5;
const MEALS_FOR_LIMIT = 8;

export type BestValueMeal = {
  meal: MealType;
  /** The meal's biggest drop this week (the card's chip). */
  drop: { name: string; pct: number };
  /** Estimated ₱ the meal costs less than last week: the net change across
   *  all of its DA-linked ingredients, increases included. Estimated: each
   *  line's price is its cheapest source, which is the DA price only some of
   *  the time. Always at least MIN_NET_SAVING (other meals are left out). */
  saving: number;
};

// Each linked ingredient's % change this week: the mean of its DA
// commodities' (e.g. Bangus ← Large and Medium), so one big mover among
// several doesn't overstate it.
export function ingredientChanges(items: PriceItem[]): Map<string, number> {
  const all = new Map<string, number[]>();
  for (const i of items) {
    if (!i.ingredientId || i.pctChange == null) continue;
    all.set(i.ingredientId, [...(all.get(i.ingredientId) ?? []), i.pctChange]);
  }
  return new Map([...all].map(([id, pcts]) => [id, pcts.reduce((a, b) => a + b, 0) / pcts.length]));
}

// "This week's best value meals": meals that cost meaningfully less than
// last week overall, biggest saving first (see scoreBestValue). Only the
// price lines are fetched; the meals themselves come from the catalog the
// app already has, without ingredients (Meal Details fetches those).
export function useBestValueMeals() {
  const items = usePriceItems();
  const catalog = useRealMeals();
  const changes = useMemo(() => ingredientChanges(items.data ?? []), [items.data]);
  // Every changed ingredient, rises too (they count against a meal's
  // saving). Sorted, so the same set is always the same cache entry.
  const ingredientIds = useMemo(
    () => ([...changes.values()].some((pct) => pct < 0) ? [...changes].filter(([, pct]) => pct !== 0).map(([id]) => id).sort() : []),
    [changes],
  );

  const priced = useQuery({
    queryKey: priceKeys.pricedLines(ingredientIds),
    queryFn: () => getPricedLines(ingredientIds),
    enabled: ingredientIds.length > 0,
    staleTime: 10 * 60 * 1000,
  });

  const meals = useMemo<BestValueMeal[]>(() => {
    if (!priced.data || !catalog.data) return [];
    const byId = new Map(catalog.data.map((meal) => [meal.id, meal]));
    return scoreBestValue(changes, priced.data.lines, priced.data.ingredients)
      .flatMap(({ mealId, drop, saving }) => {
        const meal = byId.get(mealId);
        return meal ? [{ meal, drop, saving }] : [];
      })
      .slice(0, BEST_VALUE_LIMIT);
  }, [changes, priced.data, catalog.data]);

  return {
    meals,
    loading: items.isLoading || (ingredientIds.length > 0 && (priced.isLoading || catalog.isLoading)),
  };
}

// "Meals with …" in the ingredient detail sheet. Unlinked commodities have
// no meals to show.
export function useMealsForIngredient(ingredientId: string | null) {
  const catalog = useRealMeals();
  const ids = useQuery({
    queryKey: priceKeys.mealsFor(ingredientId),
    queryFn: () => getMealIdsUsingIngredient(ingredientId!),
    enabled: !!ingredientId,
  });
  const data = useMemo<MealType[] | undefined>(() => {
    if (!ids.data || !catalog.data) return undefined;
    const byId = new Map(catalog.data.map((meal) => [meal.id, meal]));
    return ids.data.flatMap((id) => byId.get(id) ?? []).slice(0, MEALS_FOR_LIMIT);
  }, [ids.data, catalog.data]);
  return { data, isLoading: ids.isLoading || catalog.isLoading };
}

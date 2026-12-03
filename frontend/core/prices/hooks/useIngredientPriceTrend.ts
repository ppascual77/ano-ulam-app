import { useMemo } from "react";
import { isFrozenDa } from "@/supabase/functions/_shared/pricing";
import type { DaPriceSourceType, IngredientType } from "@/frontend/core/meals/mealTypes";
import { usePriceItems } from "./usePriceItems";
import { daSourceSetsPrice, mealCostChange, pickTrendSource, trendLow, type MealCostChange } from "../utils/ingredientTrend";
import type { DailyPoint, PriceItem } from "../utils/prices";

export type IngredientPriceTrend = {
  /** The DA commodity the card follows, as Price Watch shows it. */
  item: PriceItem;
  source: DaPriceSourceType;
  /** This meal's amount at today's vs last week's price; null when DA
   *  doesn't set this ingredient's price (see mealCostChange). */
  mealCost: MealCostChange | null;
  low: DailyPoint | null;
};

// The ingredient sheet's price trend: null (no card) unless one of its DA
// prices has a 30-day history worth showing. Reads Price Watch's own list
// (usually cached already from Home), so both show the same numbers.
export function useIngredientPriceTrend(ingredient: IngredientType | null): IngredientPriceTrend | null {
  const linked = !!ingredient?.daPriceSources?.some((d) => d.commodityId && !isFrozenDa(d));
  const items = usePriceItems({ enabled: linked });

  return useMemo(() => {
    if (!ingredient || !linked || !items.data) return null;
    const picked = pickTrendSource(ingredient.daPriceSources ?? [], items.data);
    if (!picked) return null;
    const setsPrice = daSourceSetsPrice(ingredient, picked.source);
    return {
      ...picked,
      mealCost: mealCostChange(ingredient.price ?? 0, picked.item, picked.source.date, setsPrice),
      low: trendLow(picked.item.daily),
    };
  }, [ingredient, linked, items.data]);
}

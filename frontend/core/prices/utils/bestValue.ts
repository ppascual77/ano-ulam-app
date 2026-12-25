import type { PricedIngredient, PricedMealLine } from "@/api/priceWatch";
import { computeItemTotals, convertQuantityToBasis } from "@/supabase/functions/_shared/pricing";

// A meal only counts as "best value" when it's at least this much cheaper
// than last week overall (increases included).
export const MIN_NET_SAVING = 5;

export type BestValueScore = {
  mealId: string;
  /** The meal's biggest drop this week (the card's chip). */
  drop: { name: string; pct: number };
  /** Estimated ₱ the meal costs less than last week (see BestValueMeal). */
  saving: number;
};

/** What a line costs in its recipe, or null when it can't be priced. */
function linePrice(line: PricedMealLine, ingredient: PricedIngredient): number | null {
  if (line.quantity_amount == null || line.quantity_unit == null) return null;
  if (!convertQuantityToBasis(line.quantity_amount, line.quantity_unit, ingredient).ok) return null;
  return computeItemTotals(ingredient, line.quantity_amount, line.quantity_unit, line.price_quantity_amount, line.price_quantity_unit).price;
}

// Every meal using a dropped ingredient, scored by its NET change this week:
// a pepper that dropped 1% doesn't make a meal cheaper if its garlic went
// up 3%. Only meals at least MIN_NET_SAVING cheaper overall make the cut,
// biggest saving first. `changes`: each ingredient's % change this week.
export function scoreBestValue(changes: Map<string, number>, lines: PricedMealLine[], ingredients: PricedIngredient[]): BestValueScore[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const scores = new Map<string, { drop: BestValueScore["drop"] | null; saving: number }>();
  for (const line of lines) {
    const pct = changes.get(line.ingredient_id);
    const ingredient = byId.get(line.ingredient_id);
    if (pct == null || !ingredient) continue;
    const score = scores.get(line.meal_id) ?? { drop: null, saving: 0 };
    if (pct < 0 && (!score.drop || pct < score.drop.pct)) {
      score.drop = { name: ingredient.display_name ?? ingredient.canonical_name, pct };
    }
    // The line's price now is after the change; last week's was now / (1 + pct).
    const price = linePrice(line, ingredient);
    if (price != null) score.saving += price / (1 + pct / 100) - price;
    scores.set(line.meal_id, score);
  }
  return [...scores]
    .flatMap(([mealId, { drop, saving }]) => (drop && saving >= MIN_NET_SAVING ? [{ mealId, drop, saving }] : []))
    .sort((a, b) => b.saving - a.saving);
}

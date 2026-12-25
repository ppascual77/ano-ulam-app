import { supabase } from "@/lib/supabase";
import type { MealIngredientRow } from "@/api/meals";
import type { IngredientRow } from "@/api/ingredients";

// Price Watch reads DA commodities directly (da_commodities + daily_prices,
// filled by Admin → DA Daily Prices), not `ingredients`: one row here is
// one DA commodity, e.g. "Bangus, Large". Nutrition comes from the
// ingredient a commodity is linked to, when it is.

const PAGE_SIZE = 1000; // PostgREST's default max rows per request

export async function getPriceWatchCommodities() {
  const { data, error } = await supabase
    .from("da_commodities")
    .select(
      "id, commodity, specification, section, unit, unit_size, ingredient_id, latest_price, latest_price_date, ingredient:ingredients(calories, protein, carbohydrates, fat, basis_amount, basis_unit)",
    )
    .not("latest_price", "is", null)
    .order("commodity");
  if (error) throw error;
  return data;
}

// Daily prices of just these commodities on or after `since` (YYYY-MM-DD),
// oldest first: enough for a week-over-week change without loading every
// commodity (see getDailyPricesSince).
export async function getDailyPricesFor(commodityIds: string[], since: string) {
  if (commodityIds.length === 0) return [];
  const { data, error } = await supabase
    .from("daily_prices")
    .select("da_commodity_id, price, price_date")
    .in("da_commodity_id", commodityIds)
    .gte("price_date", since)
    .order("price_date");
  if (error) throw error;
  return data;
}

// Every daily price on or after `since` (YYYY-MM-DD). ~200 rows per DA day,
// so this pages past PostgREST's row cap.
export async function getDailyPricesSince(since: string) {
  const rows: { da_commodity_id: string; price: number; price_date: string }[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("daily_prices")
      .select("da_commodity_id, price, price_date")
      .gte("price_date", since)
      .order("price_date")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

export type PricedMealLine = Pick<
  MealIngredientRow,
  "meal_id" | "ingredient_id" | "quantity_amount" | "quantity_unit" | "price_quantity_amount" | "price_quantity_unit"
>;
export type PricedIngredient = Pick<
  IngredientRow,
  | "id" | "canonical_name" | "display_name" | "basis_amount" | "basis_unit" | "grams_per_piece" | "grams_per_ml"
  | "calories" | "protein" | "carbohydrates" | "fat" | "estimated_price" | "estimated_price_unit"
>;

// The recipe lines using any of `ingredientIds`, and those ingredients'
// prices once each: just enough to work out what a price change does to each
// meal. Ids only: the caller matches meals to the catalog it already has
// (which also leaves out archived and unapproved ones). Paged past
// PostgREST's row cap.
export async function getPricedLines(ingredientIds: string[]): Promise<{ lines: PricedMealLine[]; ingredients: PricedIngredient[] }> {
  if (ingredientIds.length === 0) return { lines: [], ingredients: [] };
  const loadLines = async () => {
    const rows: PricedMealLine[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("meal_ingredients")
        .select("meal_id, ingredient_id, quantity_amount, quantity_unit, price_quantity_amount, price_quantity_unit")
        .in("ingredient_id", ingredientIds)
        .order("id")
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      rows.push(...data);
      if (data.length < PAGE_SIZE) return rows;
    }
  };
  const loadIngredients = async () => {
    const { data, error } = await supabase
      .from("ingredients")
      .select(
        "id, canonical_name, display_name, basis_amount, basis_unit, grams_per_piece, grams_per_ml, calories, protein, carbohydrates, fat, estimated_price, estimated_price_unit",
      )
      .in("id", ingredientIds);
    if (error) throw error;
    return data;
  };
  const [lines, ingredients] = await Promise.all([loadLines(), loadIngredients()]);
  return { lines, ingredients };
}

// Ids of the meals that use an ingredient, through meal_ingredients (real
// links), not a text search of ingredient names. The caller matches them to
// the catalog.
export async function getMealIdsUsingIngredient(ingredientId: string): Promise<string[]> {
  const { data, error } = await supabase.from("meal_ingredients").select("meal_id").eq("ingredient_id", ingredientId);
  if (error) throw error;
  return [...new Set(data.map((row) => row.meal_id))];
}

import { supabase } from "@/lib/supabase";
import type { Database } from "@/lib/database.types";

export type TrendingMealRow = Database["public"]["Functions"]["get_trending_meals"]["Returns"][number];

// How many people saved each catalog meal in the last day and week, most
// saved first. Totals only, never who saved: a meal with under 5 savers in
// the week isn't listed and a day count under 5 comes back as 0
// (migration 20261205000000_trending_meals).
export async function getTrendingMeals(limit = 10): Promise<TrendingMealRow[]> {
  const { data, error } = await supabase.rpc("get_trending_meals", { p_limit: limit });
  if (error) throw error;
  return data ?? [];
}

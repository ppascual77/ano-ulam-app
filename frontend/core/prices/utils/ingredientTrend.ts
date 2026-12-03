import { daSetsPrice, isFrozenDa } from "@/supabase/functions/_shared/pricing";
import type { DaPriceSourceType, IngredientType } from "@/frontend/core/meals/mealTypes";
import { addDays, toIsoDate, type DailyPoint, type PriceItem } from "./prices";

// The ingredient sheet's price trend card (Meal Details → ingredient → its
// DA price over the last 30 days). Pure, so the rules below are unit tested.

/** PriceTrendChart's window. */
export const TREND_RANGE_DAYS = 30;
/** Prices spanning less than this aren't a trend yet: no card. */
export const MIN_TREND_SPAN_DAYS = 7;

/** The points PriceTrendChart draws: the last 30 days, oldest first. */
export function trendWindow(daily: DailyPoint[], today = toIsoDate(new Date())): DailyPoint[] {
  const since = addDays(today, -TREND_RANGE_DAYS);
  return daily.filter((p) => p.date >= since);
}

/** Whether the chart has a real line to show: 2+ prices at least a week apart. */
export function hasTrendHistory(item: Pick<PriceItem, "daily">, today?: string): boolean {
  const points = trendWindow(item.daily, today);
  if (points.length < 2) return false;
  return points.at(-1)!.date >= addDays(points[0].date, MIN_TREND_SPAN_DAYS);
}

const counts = (s: DaPriceSourceType) => daSetsPrice({ specification: s.specification, latest_price_date: s.date });

/** Which of the ingredient's DA prices the card follows: the one its price
 *  can come from (cheapest counted), or when DA stopped reporting all of
 *  them, the cheapest of those, shown for reference. Frozen ones never (they
 *  are reference only in the sources too) and only with enough history.
 *  null: no card. */
export function pickTrendSource(
  sources: DaPriceSourceType[],
  items: PriceItem[],
  today?: string,
): { source: DaPriceSourceType; item: PriceItem } | null {
  const byId = new Map(items.map((i) => [i.id, i]));
  const candidates = sources.flatMap((source) => {
    if (!source.commodityId || isFrozenDa(source)) return [];
    const item = byId.get(source.commodityId);
    return item && hasTrendHistory(item, today) ? [{ source, item }] : [];
  });
  if (candidates.length === 0) return null;
  const counted = candidates.filter((c) => counts(c.source));
  const pool = counted.length > 0 ? counted : candidates;
  return pool.reduce((best, c) => (c.source.pricePerUnit < best.source.pricePerUnit ? c : best));
}

/** Whether this DA price is the one the ingredient is priced from: counted,
 *  and the cheapest of every counted price, store listings included (same
 *  pick as the sources' "Our pick", cheapestPriceOption in api/ingredients). */
export function daSourceSetsPrice(
  ingredient: Pick<IngredientType, "daPriceSources" | "priceSources">,
  source: DaPriceSourceType,
): boolean {
  if (!counts(source)) return false;
  const prices = [
    ...(ingredient.daPriceSources ?? []).filter(counts).map((d) => d.pricePerUnit),
    ...(ingredient.priceSources ?? []).map((s) => s.pricePerUnit),
  ];
  return source.pricePerUnit <= Math.min(...prices);
}

export type MealCostChange = { today: number; weekAgo: number };

/** What the meal's amount of this ingredient costs at today's DA price and
 *  at last week's. `cost` is the line's cost (already scaled to the
 *  servings), priced from the DA price of `sourceDate`; scaling it by the
 *  price ratios keeps any unit conversion behind it (per piece → per kg).
 *  null when this DA price doesn't set the ingredient's price, there's no
 *  week-ago price, or the price it was priced from isn't in the history. */
export function mealCostChange(cost: number, item: PriceItem, sourceDate: string, setsPrice: boolean): MealCostChange | null {
  if (!setsPrice || item.stale || item.weekAgoPrice == null || cost <= 0) return null;
  const base = item.daily.find((p) => p.date === sourceDate)?.price;
  if (!base) return null;
  return { today: (cost * item.latestPrice) / base, weekAgo: (cost * item.weekAgoPrice) / base };
}

/** The lowest price in the chart's window (the earliest, on a tie). */
export function trendLow(daily: DailyPoint[], today?: string): DailyPoint | null {
  const points = trendWindow(daily, today);
  return points.reduce<DailyPoint | null>((low, p) => (low == null || p.price < low.price ? p : low), null);
}

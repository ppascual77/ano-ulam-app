// Community "Trending" and "N people saved this today": anonymous save
// totals from the database (api/trending.ts), matched to catalog meals and
// worded here. No React, so it's unit tested (frontend/tests/trending.test.mjs).

// The database never returns a count under this (get_trending_meals), so
// one person's save can't be singled out. Kept here for the wording only.
export const TRENDING_MIN_SAVES = 5;

// Meal cards show "Trending #N" for the top few only.
export const TRENDING_BADGE_RANKS = 3;

export type TrendingRow = { meal_id: string; saves_today: number; saves_week: number };

export type TrendingEntry<M> = {
  meal: M;
  /** 1-based, among the meals that matched the catalog. */
  rank: number;
  /** 0 when fewer than TRENDING_MIN_SAVES people saved it today. */
  savesToday: number;
  savesWeek: number;
};

// Exact under 100, then rounded down so big numbers don't read as precise:
// 120+, 1.2k.
export function formatSaveCount(n: number): string {
  if (n < 100) return String(n);
  if (n < 1000) return `${Math.floor(n / 10) * 10}+`;
  return `${Math.floor(n / 100) / 10}k`;
}

// The rows in their order, each with its catalog meal. A row whose meal the
// catalog doesn't have (just archived, not loaded yet) is dropped and the
// ranks close up.
export function joinTrending<M extends { id?: string | null }>(rows: TrendingRow[], meals: M[]): TrendingEntry<M>[] {
  const byId = new Map(meals.filter((m) => m.id).map((m) => [m.id as string, m]));
  const entries: TrendingEntry<M>[] = [];
  for (const row of rows) {
    const meal = byId.get(row.meal_id);
    if (!meal) continue;
    entries.push({ meal, rank: entries.length + 1, savesToday: row.saves_today, savesWeek: row.saves_week });
  }
  return entries;
}

// Today's count when there is one, else the week's.
export function isToday(entry: TrendingEntry<unknown>): boolean {
  return entry.savesToday >= TRENDING_MIN_SAVES;
}

// Under a meal in the trending strip.
export function trendingSavesLine(entry: TrendingEntry<unknown>): string {
  return isToday(entry)
    ? `${formatSaveCount(entry.savesToday)} saves today`
    : `${formatSaveCount(entry.savesWeek)} saves this week`;
}

// Picking up speed: today alone is at least twice a usual day's share of
// the week (today's count x 7 >= the week's x 2). Only with a count for today.
export function isRising(entry: TrendingEntry<unknown>): boolean {
  return isToday(entry) && entry.savesToday * 7 >= entry.savesWeek * 2;
}

// The strip's title: "today" once any meal has a count for today (rows come
// sorted by today's count, so the first one tells).
export function trendingTitle(entries: TrendingEntry<unknown>[]): string {
  return entries.length > 0 && isToday(entries[0]) ? "Trending today" : "Trending this week";
}

// The community card's two lines, for the top meal.
export function communityPickLines(entry: TrendingEntry<{ name: string }>): { headline: string; detail: string } {
  return isToday(entry)
    ? { headline: `${formatSaveCount(entry.savesToday)} people saved this today`, detail: entry.meal.name }
    : { headline: "Trending this week", detail: `${entry.meal.name} · ${formatSaveCount(entry.savesWeek)} saves` };
}

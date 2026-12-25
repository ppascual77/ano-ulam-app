// Community "Trending" and "N people saved this today": anonymous save
// totals from the database (api/trending.ts), matched to catalog meals and
// worded here. No React, so it's unit tested (frontend/tests/trending.test.mjs).

// The database never returns a count under this (get_trending_meals), so
// one person's save can't be singled out. Kept here for the wording only.
export const TRENDING_MIN_SAVES = 5;

// Meal cards show "Trending #N" for the top few only.
export const TRENDING_BADGE_RANKS = 3;

// How many meals the strip shows, trending or most saved.
export const TRENDING_LIMIT = 10;

export type TrendingRow = { meal_id: string; saves_today: number; saves_week: number };

export type TrendingEntry<M> = {
  meal: M;
  /** 1-based, among the meals that matched the catalog. */
  rank: number;
  /** 0 when fewer than TRENDING_MIN_SAVES people saved it today. */
  savesToday: number;
  savesWeek: number;
  /** All-time saves, only on the "Most saved" stand-in (mostSavedEntries). */
  savesTotal?: number;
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

// What the strip shows when nothing is trending: the meals with the most
// saves of all time (meals.save_count, as Home's Community Favorites).
// Meals nobody saved are left out.
export function mostSavedEntries<M extends { save_count?: number }>(meals: M[], limit = TRENDING_LIMIT): TrendingEntry<M>[] {
  return meals
    .filter((meal) => (meal.save_count ?? 0) > 0)
    .sort((a, b) => (b.save_count ?? 0) - (a.save_count ?? 0))
    .slice(0, limit)
    .map((meal, i) => ({ meal, rank: i + 1, savesToday: 0, savesWeek: 0, savesTotal: meal.save_count }));
}

// Today's count when there is one, else the week's.
export function isToday(entry: TrendingEntry<unknown>): boolean {
  return entry.savesToday >= TRENDING_MIN_SAVES;
}

// Under a meal in the trending strip.
export function trendingSavesLine(entry: TrendingEntry<unknown>): string {
  if (entry.savesTotal != null) return `${formatSaveCount(entry.savesTotal)} ${entry.savesTotal === 1 ? "save" : "saves"}`;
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
// sorted by today's count, so the first one tells). "Most saved" for the
// all-time stand-in.
export function trendingTitle(entries: TrendingEntry<unknown>[]): string {
  if (entries[0]?.savesTotal != null) return "Most saved";
  return entries.length > 0 && isToday(entries[0]) ? "Trending today" : "Trending this week";
}

// The community card's two lines, for the top meal.
export function communityPickLines(entry: TrendingEntry<{ name: string }>): { headline: string; detail: string } {
  return isToday(entry)
    ? { headline: `${formatSaveCount(entry.savesToday)} people saved this today`, detail: entry.meal.name }
    : { headline: "Trending this week", detail: `${entry.meal.name} · ${formatSaveCount(entry.savesWeek)} saves` };
}

// Community trending: wording and matching of the anonymous save totals.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import {
  communityPickLines,
  formatSaveCount,
  isRising,
  joinTrending,
  mostSavedEntries,
  trendingSavesLine,
  trendingTitle,
} from "@/frontend/core/meals/trending";

const meals = [
  { id: "a", name: "Sinigang na Baboy" },
  { id: "b", name: "Adobong Manok" },
  { id: "c", name: "Tortang Talong" },
];

test("save counts: exact under 100, rounded down above", () => {
  assert.equal(formatSaveCount(5), "5");
  assert.equal(formatSaveCount(99), "99");
  assert.equal(formatSaveCount(128), "120+");
  assert.equal(formatSaveCount(999), "990+");
  assert.equal(formatSaveCount(1000), "1k");
  assert.equal(formatSaveCount(1290), "1.2k");
});

test("join: keeps the database's order, drops meals not in the catalog, ranks close up", () => {
  const entries = joinTrending(
    [
      { meal_id: "b", saves_today: 12, saves_week: 30 },
      { meal_id: "gone", saves_today: 8, saves_week: 20 },
      { meal_id: "a", saves_today: 0, saves_week: 48 },
    ],
    meals,
  );
  assert.deepEqual(
    entries.map((e) => [e.meal.id, e.rank]),
    [["b", 1], ["a", 2]],
  );
});

test("wording: today's count when there is one, else the week's", () => {
  const [today, week] = joinTrending(
    [
      { meal_id: "a", saves_today: 12, saves_week: 30 },
      { meal_id: "b", saves_today: 0, saves_week: 48 },
    ],
    meals,
  );
  assert.equal(trendingSavesLine(today), "12 saves today");
  assert.equal(trendingSavesLine(week), "48 saves this week");
  assert.deepEqual(communityPickLines(today), { headline: "12 people saved this today", detail: "Sinigang na Baboy" });
  assert.deepEqual(communityPickLines(week), { headline: "Trending this week", detail: "Adobong Manok · 48 saves" });
  assert.equal(trendingTitle([today, week]), "Trending today");
  assert.equal(trendingTitle([week]), "Trending this week");
});

test("rising: today well above a usual day's share of the week", () => {
  const [hot, steady, weekOnly] = joinTrending(
    [
      { meal_id: "a", saves_today: 12, saves_week: 30 },
      { meal_id: "b", saves_today: 5, saves_week: 40 },
      { meal_id: "c", saves_today: 0, saves_week: 48 },
    ],
    meals,
  );
  assert.equal(isRising(hot), true);
  assert.equal(isRising(steady), false);
  assert.equal(isRising(weekOnly), false);
});

test("a day count under 5 never reads as today's", () => {
  const [entry] = joinTrending([{ meal_id: "c", saves_today: 3, saves_week: 9 }], meals);
  assert.equal(trendingSavesLine(entry), "9 saves this week");
  assert.equal(isRising(entry), false);
});

test("most saved: all-time order, unsaved meals left out, capped, never rising", () => {
  const catalog = [
    { id: "a", save_count: 1 },
    { id: "b", save_count: 128 },
    { id: "c", save_count: 0 },
    { id: "d" },
    { id: "e", save_count: 51 },
  ];
  const entries = mostSavedEntries(catalog);
  assert.deepEqual(
    entries.map((e) => [e.meal.id, e.rank, trendingSavesLine(e)]),
    [["b", 1, "120+ saves"], ["e", 2, "51 saves"], ["a", 3, "1 save"]],
  );
  assert.equal(trendingTitle(entries), "Most saved");
  assert.equal(entries.some(isRising), false);
  assert.equal(mostSavedEntries(catalog, 2).length, 2);
  assert.deepEqual(mostSavedEntries([]), []);
});

// The ingredient sheet's price trend card: when it shows, which DA price it
// follows, and the meal's cost at today's vs last week's price.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import {
  daSourceSetsPrice,
  hasTrendHistory,
  mealCostChange,
  pickTrendSource,
  trendLow,
} from "@/frontend/core/prices/utils/ingredientTrend";
import { addDays, toIsoDate } from "@/frontend/core/prices/utils/prices";

const today = toIsoDate(new Date());
const daysAgo = (n) => addDays(today, -n);
// One price a day, the last one today.
const series = (prices) => prices.map((price, i) => ({ date: daysAgo(prices.length - 1 - i), price }));
const item = (id, prices, extra = {}) => {
  const daily = series(prices);
  return { id, daily, latestPrice: prices.at(-1), latestDate: today, weekAgoPrice: prices.at(-8) ?? null, stale: false, ...extra };
};
const source = (commodityId, pricePerUnit, extra = {}) => ({
  commodityId, commodity: commodityId, specification: "", pricePerUnit, unit: "kg", date: today, ...extra,
});

test("trend: 2+ prices a week apart is a trend, less is not", () => {
  assert.equal(hasTrendHistory({ daily: series([340, 342, 344, 345, 346, 347, 348, 350]) }, today), true);
  assert.equal(hasTrendHistory({ daily: series([340, 342, 344]) }, today), false, "only 2 days apart");
  assert.equal(hasTrendHistory({ daily: [{ date: today, price: 340 }] }, today), false);
  assert.equal(hasTrendHistory({ daily: [{ date: daysAgo(40), price: 300 }, { date: daysAgo(35), price: 310 }] }, today), false, "older than the chart's 30 days");
});

test("trend: follows the cheapest counted DA price, never a frozen one", () => {
  const week = [350, 351, 352, 353, 354, 355, 356, 357];
  const items = [item("local", week), item("frozen", week), item("pricey", week)];
  const picked = pickTrendSource(
    [source("pricey", 400), source("frozen", 200, { specification: "Frozen" }), source("local", 340)],
    items,
    today,
  );
  assert.equal(picked?.source.commodityId, "local");
});

test("trend: DA stopped reporting every source, still shown for reference", () => {
  const old = item("old", [300, 301, 302, 303, 304, 305, 306, 307]);
  const picked = pickTrendSource([source("old", 307, { date: daysAgo(20) })], [old], today);
  assert.equal(picked?.source.commodityId, "old");
});

test("trend: no card without a DA link, an id, or history", () => {
  assert.equal(pickTrendSource([], [], today), null);
  assert.equal(pickTrendSource([source(undefined, 300)], [], today), null, "mock meals have no commodity id");
  assert.equal(pickTrendSource([source("new", 300)], [item("new", [300, 301])], today), null, "only 2 days of prices");
});

test("trend: a cheaper store listing means DA doesn't set the price", () => {
  const da = source("liempo", 342);
  assert.equal(daSourceSetsPrice({ daPriceSources: [da], priceSources: [] }, da), true);
  assert.equal(daSourceSetsPrice({ daPriceSources: [da], priceSources: [{ pricePerUnit: 320 }] }, da), false);
  assert.equal(daSourceSetsPrice({ daPriceSources: [da], priceSources: [{ pricePerUnit: 360 }] }, da), true);
  const stale = source("liempo", 300, { date: daysAgo(20) });
  assert.equal(daSourceSetsPrice({ daPriceSources: [stale], priceSources: [] }, stale), false);
});

test("trend: the meal's cost scales with the DA price it was priced from", () => {
  // 300 g at ₱342/kg = ₱102.60; a week ago ₱364/kg.
  const liempo = item("liempo", [364, 363, 360, 355, 350, 347, 344, 342]);
  const change = mealCostChange(102.6, liempo, today, true);
  assert.equal(change.today.toFixed(2), "102.60");
  assert.equal(change.weekAgo.toFixed(2), "109.20");

  // Priced from yesterday's ₱344 (the daily job hasn't run yet today).
  const lagging = mealCostChange(103.2, liempo, daysAgo(1), true);
  assert.equal(lagging.today.toFixed(2), "102.60");

  assert.equal(mealCostChange(102.6, liempo, today, false), null, "a store listing sets the price");
  assert.equal(mealCostChange(102.6, { ...liempo, weekAgoPrice: null }, today, true), null);
  assert.equal(mealCostChange(102.6, { ...liempo, stale: true }, today, true), null);
  assert.equal(mealCostChange(102.6, liempo, daysAgo(60), true), null, "priced from a date not in the history");
});

test("trend: the month's low is the earliest lowest price in the window", () => {
  const low = trendLow([{ date: daysAgo(40), price: 100 }, ...series([340, 331, 335, 331, 342])], today);
  assert.deepEqual(low, { date: daysAgo(3), price: 331 });
});

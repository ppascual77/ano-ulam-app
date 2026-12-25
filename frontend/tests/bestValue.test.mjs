// This week's best value meals: scored from price lines only.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { MIN_NET_SAVING, scoreBestValue } from "@/frontend/core/prices/utils/bestValue";
import { computeItemTotals, convertQuantityToBasis } from "@/supabase/functions/_shared/pricing";

const ingredient = (id, pricePerKg, extra = {}) => ({
  id, canonical_name: `${id}, raw`, display_name: null, basis_amount: 100, basis_unit: "g", grams_per_piece: null, grams_per_ml: null,
  calories: 100, protein: 1, carbohydrates: 1, fat: 1, estimated_price: pricePerKg, estimated_price_unit: "kg", ...extra,
});
const line = (meal_id, ingredient_id, grams, extra = {}) => ({
  meal_id, ingredient_id, quantity_amount: grams, quantity_unit: "g", price_quantity_amount: null, price_quantity_unit: null, ...extra,
});

test("best value: the net change counts, rises included", () => {
  const changes = new Map([["pork", -20], ["garlic", 50]]);
  const ingredients = [ingredient("pork", 400), ingredient("garlic", 300)];
  // 500 g pork: ₱200 now, ₱250 last week. 100 g garlic: ₱30 now, ₱20 then.
  const [a, ...rest] = scoreBestValue(changes, [line("a", "pork", 500), line("a", "garlic", 100), line("b", "garlic", 100)], ingredients);
  assert.equal(a.mealId, "a");
  assert.ok(Math.abs(a.saving - 40) < 1e-9);
  assert.deepEqual(a.drop, { name: "pork, raw", pct: -20 });
  assert.deepEqual(rest, [], "a meal with only a rise is left out");
});

test("best value: small savings are left out, biggest first", () => {
  const changes = new Map([["pork", -20]]);
  const lines = [line("small", "pork", 40), line("mid", "pork", 200), line("big", "pork", 1000)];
  assert.deepEqual(scoreBestValue(changes, lines, [ingredient("pork", 400)]).map((s) => s.mealId), ["big", "mid"]);
});

test("best value: a line that can't be priced adds nothing", () => {
  const changes = new Map([["egg", -20], ["pork", -10]]);
  const lines = [
    line("a", "egg", 3, { quantity_unit: "piece" }), // no grams_per_piece
    line("a", "egg", null, { quantity_unit: null }), // to taste
    line("a", "pork", 1000),
  ];
  const [a] = scoreBestValue(changes, lines, [ingredient("egg", 200), ingredient("pork", 400)]);
  assert.ok(Math.abs(a.saving - (400 / 0.9 - 400)) < 1e-9);
  assert.equal(a.drop.name, "egg, raw", "still the biggest drop, as before");
});

// The scoring this replaced walked whole nested meals. Same results.
test("best value: matches the previous nested-meal scoring", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 50; run++) {
    const ingredients = Array.from({ length: 12 }, (_, i) =>
      ingredient(`i${i}`, 50 + rnd() * 600, { display_name: rnd() < 0.5 ? `I${i}` : null, grams_per_piece: rnd() < 0.5 ? 50 : null, grams_per_ml: rnd() < 0.5 ? 0.9 : null }));
    const byId = new Map(ingredients.map((i) => [i.id, i]));
    const changes = new Map(ingredients.slice(0, 8).map((i) => [i.id, Math.round((rnd() * 60 - 35) * 10) / 10]));
    const lines = Array.from({ length: 80 }, () => {
      const unit = ["g", "ml", "piece"][Math.floor(rnd() * 3)];
      return line(`m${Math.floor(rnd() * 15)}`, `i${Math.floor(rnd() * 12)}`, unit === "piece" ? 1 + Math.floor(rnd() * 5) : Math.round(rnd() * 800), {
        quantity_unit: unit, ...(rnd() < 0.2 ? { price_quantity_amount: 500, price_quantity_unit: "g" } : {}),
      });
    });
    const nested = [...new Set(lines.map((l) => l.meal_id))].map((id) => ({ id, lines: lines.filter((l) => l.meal_id === id) }));
    const before = nested
      .map(({ id, lines }) => {
        let drop = null, saving = 0;
        for (const mi of lines) {
          const pct = changes.get(mi.ingredient_id);
          if (pct == null) continue;
          const ing = byId.get(mi.ingredient_id);
          if (pct < 0 && (!drop || pct < drop.pct)) drop = { name: ing.display_name ?? ing.canonical_name, pct };
          const price = convertQuantityToBasis(mi.quantity_amount, mi.quantity_unit, ing).ok
            ? computeItemTotals(ing, mi.quantity_amount, mi.quantity_unit, mi.price_quantity_amount, mi.price_quantity_unit).price : null;
          if (price != null) saving += price / (1 + pct / 100) - price;
        }
        return { mealId: id, drop, saving };
      })
      .filter((s) => s.drop && s.saving >= MIN_NET_SAVING)
      .sort((a, b) => b.saving - a.saving);
    assert.deepEqual(scoreBestValue(changes, lines, ingredients), before);
  }
});

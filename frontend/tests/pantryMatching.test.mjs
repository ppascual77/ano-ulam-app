// Suggest by Pantry's matching rules (frontend/core/pantry/matching.ts).
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { matchMeals } from "@/frontend/core/pantry/matching";

// A meal from [id, role] pairs; the id doubles as the name.
const meal = (id, ingredients) => ({
  id,
  meal_ingredients: ingredients.map(([ing, role]) => ({ ingredient_id: ing, ingredient: { canonical_name: ing, role } })),
});
const adobo = meal("adobo", [["chicken", "main"], ["garlic", "pantry"], ["soy", "pantry"], ["vinegar", "pantry"], ["water", "pantry"]]);
const sinigang = meal("sinigang", [
  ["pork", "main"], ["kangkong", "main"], ["radish", "main"], ["sitaw", "main"], ["eggplant", "main"],
  ["tomato", "main"], ["tamarind", "main"], ["onion", "pantry"], ["salt", "pantry"],
]);
const tinola = meal("tinola", [["chicken", "main"], ["sayote", "main"], ["ginger", "main"], ["garlic", "pantry"], ["onion", "pantry"]]);
const catalog = [adobo, sinigang, tinola];
const run = (have) => Object.fromEntries(matchMeals(catalog, new Set(have)).map((r) => [r.mealId, r.tier]));

test("basics alone match nothing", () => {
  assert.deepEqual(run(["garlic", "soy", "vinegar", "onion", "salt"]), {});
});

test("every main, a basic or two short: cook now (water never counts)", () => {
  assert.equal(run(["chicken", "garlic"]).adobo, "cookNow");
});

test("one main short: almost; two mains short of three: still a trip", () => {
  assert.equal(run(["chicken", "sayote", "garlic", "onion"]).tinola, "almost");
  assert.equal(run(["chicken"]).tinola, "trip"); // 1 of 3 mains: a real start
});

test("one main of a seven-main stew isn't a match; two is a trip", () => {
  assert.equal(run(["pork", "onion", "salt"]).sinigang, undefined);
  assert.equal(run(["pork", "kangkong"]).sinigang, "trip");
});

test("closest first", () => {
  const order = matchMeals(catalog, new Set(["chicken", "sayote", "pork", "kangkong"])).map((r) => r.mealId);
  assert.deepEqual(order, ["adobo", "tinola", "sinigang"]);
});

test("avoided meals are left out", () => {
  assert.deepEqual(matchMeals(catalog, new Set(["chicken"]), (id) => id === "adobo").map((r) => r.mealId), ["tinola"]);
});

// Proteins come from the ingredient's category.
const withCat = (id, ingredients) => ({
  id,
  meal_ingredients: ingredients.map(([ing, role, category]) => ({ ingredient_id: ing, ingredient: { canonical_name: ing, role, category } })),
});
const caldereta = withCat("caldereta", [["beef", "main", "beef"], ["potato", "main", "root vegetable"], ["bell pepper", "main", "vegetable"], ["garlic", "pantry", "aromatics"]]);
const menudo = withCat("menudo", [["pork", "main", "pork"], ["potato", "main", "root vegetable"], ["carrot", "main", "root vegetable"], ["egg", "main", "egg"]]);
const torta = withCat("torta", [["egg", "main", "egg"], ["eggplant", "main", "vegetable"]]);
const ginisa = withCat("ginisa", [["potato", "main", "root vegetable"], ["carrot", "main", "root vegetable"], ["sayote", "main", "vegetable"]]);

test("a dish missing its protein is a trip, however close the rest is", () => {
  const r = Object.fromEntries(matchMeals([menudo], new Set(["potato", "carrot", "egg"])).map((m) => [m.mealId, m]));
  assert.equal(r.menudo.tier, "trip");
  assert.equal(r.menudo.missing[0].protein, true);
});

test("eggs are the protein only when there's no meat", () => {
  assert.equal(matchMeals([torta], new Set(["eggplant"]))[0].tier, "trip");
  assert.deepEqual(matchMeals([menudo], new Set(["pork", "potato", "carrot"]))[0].missing.map((m) => !!m.protein), [false]);
});

test("dishes with your protein come first; chips count them", async () => {
  const { pantryProteins } = await import("@/frontend/core/pantry/matching");
  const results = matchMeals([ginisa, caldereta], new Set(["beef", "potato", "carrot"]));
  assert.deepEqual(results.map((r) => r.mealId), ["caldereta", "ginisa"]);
  assert.deepEqual(pantryProteins(results), [{ kind: "beef", label: "Beef", count: 1 }]);
});

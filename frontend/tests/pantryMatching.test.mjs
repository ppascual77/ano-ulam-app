// Suggest by Pantry's matching rules (frontend/core/pantry/matching.ts).
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { matchMeals, pantryProteinGroups, proteinGroupOf } from "@/frontend/core/pantry/matching";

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

// Interchangeable cuts (proteinGroupOf): a meal from [id, role, category].
const cmeal = (id, ingredients) => ({
  id,
  meal_ingredients: ingredients.map(([ing, role, category]) => ({ ingredient_id: ing, ingredient: { canonical_name: ing, role, category } })),
});
const tinolaWhole = cmeal("tinola", [["Whole chicken, raw", "main", "Poultry"], ["Ginger, raw", "main", "Aromatics"], ["Garlic", "pantry", "Aromatics"]]);
const igado = cmeal("igado", [["Pork liver, raw", "main", "Pork"], ["Pork loin, raw", "main", "Pork"], ["Garlic", "pantry", "Aromatics"]]);
const kaldereta = cmeal("kaldereta", [["Beef chuck, raw", "main", "Beef"], ["Potato", "main", "Vegetables"]]);
const gambas = cmeal("gambas", [["Shrimp, raw", "main", "Shellfish"], ["Garlic", "pantry", "Aromatics"]]);
const tortaEgg = cmeal("torta", [["Chicken egg, raw", "main", "Egg"], ["Eggplant", "main", "Vegetables"]]);
const groupsOf = (items) => pantryProteinGroups(items.map(([name, category]) => ({ name, category })));
const cookWith = (meals, items) =>
  Object.fromEntries(matchMeals(meals, new Set(items.map(([n]) => n)), undefined, groupsOf(items)).map((r) => [r.mealId, r]));

test("generic chicken counts for whole chicken in full", () => {
  const r = cookWith([tinolaWhole], [["Chicken", "Poultry"], ["Ginger, raw", "Aromatics"], ["Garlic", "Aromatics"]]);
  assert.equal(r.tinola.tier, "cookNow");
  assert.deepEqual(r.tinola.yourProteins, ["chicken"]);
  assert.equal(r.tinola.missing.length, 0);
});

test("another cut doesn't match; generic beef counts in full", () => {
  // Sirloin and potato for a chuck stew: the chuck is still missing, and the
  // dish isn't counted as yours.
  const sirloin = cookWith([kaldereta], [["Beef sirloin, raw", "Beef"], ["Potato", "Vegetables"]]).kaldereta;
  assert.equal(sirloin.tier, "trip");
  assert.deepEqual(sirloin.yourProteins, []);
  assert.equal(cookWith([kaldereta], [["Beef, cooked", "Beef"], ["Potato", "Vegetables"]]).kaldereta.tier, "cookNow");
  assert.equal(cookWith([kaldereta], [["Beef chuck, raw", "Beef"], ["Potato", "Vegetables"]]).kaldereta.tier, "cookNow");
});

test("a pork chop doesn't list lechon kawali; chicken wings don't list every chicken dish", () => {
  const kawali = cmeal("kawali", [["Pork belly, raw", "main", "Pork"], ["Salt", "pantry", "Seasonings"]]);
  assert.equal(cookWith([kawali], [["pork chop", "Pork"], ["Salt", "Seasonings"]]).kawali, undefined);
  assert.equal(cookWith([tinolaWhole], [["chicken wings", "Poultry"], ["Garlic", "Aromatics"]]).tinola, undefined);
  assert.equal(cookWith([kawali], [["Pork belly, raw", "Pork"], ["Salt", "Seasonings"]]).kawali.tier, "cookNow");
});

test("tapa and offal don't count as beef for a stew", () => {
  assert.deepEqual(cookWith([kaldereta], [["Beef tapa", "Beef"], ["Potato", "Vegetables"]]).kaldereta.yourProteins, []);
  assert.deepEqual(cookWith([kaldereta], [["Beef liver, raw", "Beef"], ["Potato", "Vegetables"]]).kaldereta.yourProteins, []);
});

test("offal only matches itself, and doesn't count for other cuts", () => {
  // Generic pork covers the loin, but igado still needs the liver itself.
  const r = cookWith([igado], [["Pork", "Pork"], ["Garlic", "Aromatics"]]);
  assert.deepEqual(r.igado.missing.map((m) => m.name), ["Pork liver, raw"]);
});

test("seafood is never grouped", () => {
  assert.equal(cookWith([gambas], [["Squid, raw", "Mollusk"], ["Garlic", "Aromatics"]]).gambas, undefined);
});

test("eggs: generic eggs count in full; boiled, salted and quail only themselves", () => {
  assert.equal(cookWith([tortaEgg], [["Eggs", "Egg"], ["Eggplant", "Vegetables"]]).torta.tier, "cookNow");
  // Boiled eggs can't make a torta.
  assert.deepEqual(cookWith([tortaEgg], [["Chicken egg, boiled", "Egg"], ["Eggplant", "Vegetables"]]).torta.yourProteins, []);
  assert.equal(cookWith([tortaEgg], [["Salted duck egg, cooked", "Egg"], ["Eggplant", "Vegetables"]]).torta.tier, "trip");
  assert.equal(proteinGroupOf("Quail eggs, raw", "Egg"), null);
});

test("proteinGroupOf: duck isn't chicken, ready-made isn't a fresh cut", () => {
  assert.equal(proteinGroupOf("Duck breast, raw", "Poultry"), null);
  assert.equal(proteinGroupOf("Native chicken, raw", "Poultry"), "chicken");
  assert.equal(proteinGroupOf("Corned beef, canned", "Beef"), null);
  // Shown in the pantry as plain "Beef": counts as beef.
  assert.equal(proteinGroupOf("Beef, cooked", "Beef"), "beef");
  assert.equal(proteinGroupOf("Chicken breast, cooked", "Poultry"), "chicken");
  assert.equal(proteinGroupOf("Beef oxtail, raw", "Beef"), "beef");
  assert.equal(proteinGroupOf("Pork tail, raw", "Pork"), null);
  assert.equal(proteinGroupOf("Tilapia, raw", "Fish"), "fish");
  assert.equal(proteinGroupOf("Tuna, canned in oil", "Fish"), null);
});

test("the dish's protein alone lists it as a trip; one onion still doesn't", () => {
  const stew = cmeal("stew", [
    ["Beef chuck, raw", "main", "Beef"], ["Potato", "main", "Vegetables"], ["Carrot", "main", "Vegetables"],
    ["Bell pepper", "main", "Vegetables"], ["Tomato sauce", "main", "Condiments & Sauces"], ["Onion", "pantry", "Aromatics"],
  ]);
  const r = cookWith([stew], [["Beef chuck, raw", "Beef"], ["Garlic", "Aromatics"]]);
  assert.equal(r.stew.tier, "trip");
  assert.deepEqual(r.stew.yourProteins, ["beef"]);
  assert.equal(r.stew.proteinOnly, true);
  // With a real start (beef + 2 more mains) it's an ordinary trip.
  assert.equal(cookWith([stew], [["Beef chuck, raw", "Beef"], ["Potato", "Vegetables"], ["Carrot", "Vegetables"]]).stew.proteinOnly, false);
  assert.equal(cookWith([stew], [["Potato", "Vegetables"], ["Onion", "Aromatics"]]).stew, undefined);
});

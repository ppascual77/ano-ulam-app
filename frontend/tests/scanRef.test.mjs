// Scan my ref: what saving from a scan does to the pantry, and when Home may
// ask if a saved meal was cooked. Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { changeMessage, scanPantryChange } from "@/frontend/features/scan-ref/utils/scanPantryChange";
import { buildGroceryList } from "@/frontend/core/grocery/utils/buildGroceryList";
import { pantryHas } from "@/frontend/core/pantry/hooks/usePantry";
import { missingLine } from "@/frontend/features/scan-ref/utils/missingLine";
import { mergeFound, namesLine, pantryPicks } from "@/frontend/features/scan-ref/utils/scanList";
import { scanNote } from "@/frontend/features/scan-ref/utils/scanNote";
import { askableAge } from "@/frontend/core/pantry/store/useNudgeStore";

const item = (name) => ({ id: name.toLowerCase(), name, canonicalName: name, ingredientId: name, price: 10, usedPrice: 10, category: "main", meals: 1, qty: "1", buy: "1", section: "produce" });
const from = { "Whole chicken": { source: "ref", label: "Chicken" }, Tomato: { source: "ref", label: "Tomatoes" }, Salt: { source: "basic", label: "Salt" }, Garlic: { source: "pantry", label: "Garlic" } };
const sourceOf = (id) => from[id] ?? null;
const meal = ["Whole chicken", "Tomato", "Salt", "Garlic", "Pechay", "Water"].map(item);
const garlic = { id: "Garlic", name: "Garlic" };
const names = (list) => list.map((i) => i.name);

test("only what the meals use goes in, and only what's missing is to buy", () => {
  const change = scanPantryChange(meal, [garlic], sourceOf);
  assert.deepEqual(names(change.added), ["Whole chicken", "Tomato", "Salt"]);
  assert.deepEqual(names(change.toBuy), ["Pechay"]);
  assert.deepEqual(change.removed, []);
  assert.equal(changeMessage(change), "We put 1 item on your grocery list and the rest in your pantry.");
});

test("already in the pantry: not added again, so Undo leaves it", () => {
  const change = scanPantryChange(meal, [garlic, { id: "Tomato", name: "Tomato" }], sourceOf);
  assert.ok(!names(change.added).includes("Tomato"));
});

test("marked Need: to buy, not added, and out of the pantry if it was there", () => {
  const change = scanPantryChange(meal, [garlic], sourceOf, new Set(["Tomato", "Garlic"]));
  assert.ok(!names(change.added).includes("Tomato"));
  assert.deepEqual(change.removed, [garlic]);
  assert.deepEqual(names(change.toBuy), ["Tomato", "Garlic", "Pechay"]);
});

test("Home doesn't ask about a meal saved today", () => {
  assert.equal(askableAge(new Date(2026, 10, 18, 9).toISOString(), "2026-11-18"), null);
  assert.equal(askableAge(new Date(2026, 10, 17, 23).toISOString(), "2026-11-18"), 1);
});

test("a pantry name covers its own kinds, not what's made from it", () => {
  const has = (pantry, name) => pantryHas([{ id: "x", name: pantry }], name);
  for (const [p, n] of [["tomato", "Tomato, raw"], ["Vinegar", "Coconut vinegar"], ["Chicken", "Chicken thigh, raw"], ["Soy sauce", "Soy sauce, dark"], ["eggs", "salted eggs"]]) assert.ok(has(p, n), `${p}: ${n}`);
  for (const [p, n] of [["tomato", "Sardines, canned in tomato sauce"], ["tomato", "Tomato paste"], ["Chicken", "Chicken broth cubes"], ["Chicken", "Chicken egg, raw"], ["Garlic", "garlic powder"]]) assert.ok(!has(p, n), `${p}: ${n}`);
});

test("pieces, pcs and large add up as one count", () => {
  const eggs = (qty, count) => ({ ingredients: [{ name: "Egg", qty, count, category: "Egg", type: "main", price: 10 }] });
  const [item] = buildGroceryList([eggs("2 pieces", { amount: 2, label: "piece" }), eggs("2 pcs"), eggs("1 large", { amount: 1, label: "large" })]);
  assert.equal(item.buy, "5 pieces");
});

test("the camera says how many scans are left", () => {
  const note = (tier, left, leftToday = null) => scanNote({ tier, max: 30, left, leftToday });
  assert.equal(scanNote(null), "");
  assert.equal(note("free", 1), "Your first scan is free");
  assert.equal(note("free", 0), "You've used your free scan");
  assert.equal(note("tryout", 5), "5 scans left");
  assert.equal(note("tryout", 0), "No scans left");
  const trial = (left) => scanNote({ tier: "tryout", max: 5, left, leftToday: null }, true);
  assert.equal(trial(5), "5 trial scans left, then 30 a month");
  assert.equal(trial(1), "1 trial scan left, then 30 a month");
  assert.equal(trial(0), "No trial scans left, then 30 a month");
  assert.equal(note("pro", 30, 10), "30 scans left this month");
  assert.equal(note("pro", 1, 1), "1 scan left this month");
  assert.equal(note("pro", 20, 0), "No more scans today");
  assert.equal(note("pro", 0, 0), "No scans left this month");
});

const seen = (label, names, unsure = false) => ({ key: label.toLowerCase(), label, names, unsure });

test("another photo joins the list: the same food once, sure if either was", () => {
  const fridge = [seen("Eggs", ["eggs"]), seen("Mango", ["Ripe mango"], true), seen("Octopus", ["Octopus"]), seen("Tofu", ["Tofu"])];
  const freezer = [seen("Pork belly", ["Pork belly, raw"]), seen("Egg", ["eggs"]), seen("Mango", ["Ripe mango"]), seen("Octopus", ["Octopus"]), seen("Tofu", ["Tofu"], true)];
  const { found, removed } = mergeFound({ found: fridge, removed: ["octopus", "tofu"] }, freezer);
  assert.deepEqual(found.map((d) => d.label), ["Eggs", "Mango", "Octopus", "Tofu", "Pork belly"]);
  assert.equal(found[1].unsure, false);
  // Clearly there: back on the list. Only maybe there: stays off.
  assert.deepEqual(removed, ["tofu"]);
});

test("two foods no meal uses aren't taken for the same one", () => {
  assert.equal(mergeFound({ found: [seen("Lasagna", [])], removed: [] }, [seen("Cheesecake", [])]).found.length, 2);
});

test("add to pantry: one per item, the twin more meals use, none already there", () => {
  const ing = (id) => ({ id, name: id });
  const uses = { eggs: 3, "Chicken egg, raw": 40 };
  const { picks, unknown } = pantryPicks([[ing("eggs"), ing("Chicken egg, raw")], [ing("garlic"), ing("Garlic, raw")], [], [ing("Tofu")], [ing("Tofu")]], [ing("Garlic, raw")], (id) => uses[id] ?? 0);
  assert.deepEqual(names(picks), ["Chicken egg, raw", "Tofu"]);
  assert.equal(unknown, 1);
});

test("what a meal is missing, in words", () => {
  const line = (tier, ...missing) => missingLine({ tier, missing: missing.map((name) => ({ id: name, name })) });
  assert.equal(line("cookNow"), "You have everything");
  assert.equal(line("cookNow", "Bay leaf"), "Without bay leaf");
  assert.equal(line("almost", "Sesame oil", "Oyster sauce"), "Buy sesame oil and oyster sauce");
  assert.equal(line("trip", "Sesame oil", "Oyster sauce", "Salt", "Garlic"), "Buy sesame oil, oyster sauce and 2 more");
});

test("the pantry question names the items, and shortens a long list", () => {
  assert.equal(namesLine(["Eggs"], 3), "Eggs");
  assert.equal(namesLine(["Carrot", "Broccoli", "Eggs"], 3), "Carrot, broccoli and eggs");
  // One over the limit is named: "and 1 more" is no shorter.
  assert.equal(namesLine(["A", "B", "C", "D"], 3), "A, b, c and d");
  assert.equal(namesLine(["A", "B", "C", "D", "E"], 3), "A, b, c and 2 more");
});

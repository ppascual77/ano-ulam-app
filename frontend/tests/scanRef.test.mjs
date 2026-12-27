// Scan my ref: what saving from a scan does to the pantry, and when Home may
// ask if a saved meal was cooked. Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { changeMessage, scanPantryChange } from "@/frontend/features/scan-ref/utils/scanPantryChange";
import { buildGroceryList } from "@/frontend/core/grocery/utils/buildGroceryList";
import { pantryHas } from "@/frontend/core/pantry/hooks/usePantry";
import { freeScanUsed, proScansUsed, takeFreeScan, takeProScan } from "@/frontend/core/pro/scanCounts";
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

test("a free account scans once, ever; another account has its own", async () => {
  assert.equal(await takeFreeScan("a"), true);
  assert.equal(await freeScanUsed("a"), true);
  assert.equal(await takeFreeScan("a"), false);
  assert.equal(await takeFreeScan("b"), true);
});

test("Pro scans 50 times a month, starting over on the 1st", async () => {
  const dec = new Date(2026, 11, 31);
  for (let i = 0; i < 50; i++) assert.equal(await takeProScan("p", 50, dec), true);
  assert.equal(await takeProScan("p", 50, dec), false);
  assert.equal(await proScansUsed("p", dec), 50);
  assert.equal(await proScansUsed("q", dec), 0);
  assert.equal(await takeProScan("p", 50, new Date(2027, 0, 1)), true);
  assert.equal(await proScansUsed("p", new Date(2027, 0, 1)), 1);
});

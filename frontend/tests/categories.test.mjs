// Home's Categories tiles as a filter (frontend/core/budget/utils/categories.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

import { inCategory, isMainlyMerienda, mealTimeFit } from "@/frontend/core/budget/utils/categories";

const flan = { category: "luto", tags: ["holiday_sweet", "snack"] };
const champorado = { category: "luto", tags: ["breakfast", "snack"] };
const pancit = { category: "luto", tags: ["lunch", "dinner", "snack"] };
const adobo = { category: "luto", tags: ["lunch", "dinner"] };

test("Merienda holds every meal tagged as a snack, and only those", () => {
  assert.deepEqual([flan, champorado, pancit, adobo].map((m) => inCategory(m, "merienda")), [true, true, true, false]);
  assert.equal(inCategory({ category: "luto", tags: null }, "merienda"), false);
});

test("a snack that's also lunch keeps its place in Lunch", () => {
  assert.equal(inCategory(pancit, "lunch"), true);
  assert.equal(inCategory(flan, "lunch"), false);
});

test("Merienda opens on what isn't lunch or dinner too", () => {
  const order = [pancit, flan, champorado].sort((a, b) => mealTimeFit(b, "merienda") - mealTimeFit(a, "merienda"));
  assert.deepEqual(order, [flan, champorado, pancit]);
});

test("only those leave Browse's home-cooked row", () => {
  assert.deepEqual([flan, champorado, pancit, adobo].map(isMainlyMerienda), [true, true, false, false]);
});

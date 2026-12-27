// The meal planner's low-budget note.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { lowBudget } from "@/frontend/features/meal-planner/utils/lowBudget";

test("low budget: none at ₱175 per person per day and up, or with no budget", () => {
  assert.equal(lowBudget(875, 1, 5), null);
  assert.equal(lowBudget(1500, 1, 5), null);
  assert.equal(lowBudget(0, 1, 5), null);
});
test("low budget: amber under ₱175, down to ₱70", () => {
  assert.deepEqual(lowBudget(500, 1, 5), { level: "low", perDay: 100, suggested: 1500 });
  assert.equal(lowBudget(874, 1, 5).level, "low");
  assert.equal(lowBudget(350, 1, 5).level, "low");
});
test("low budget: red under ₱70", () => {
  assert.equal(lowBudget(349, 1, 5).level, "tight");
  assert.equal(lowBudget(300, 1, 5).perDay, 60);
});
test("low budget: scales with people and days, and the suggestion clears it", () => {
  const low = lowBudget(2800, 4, 7);
  assert.deepEqual(low, { level: "low", perDay: 100, suggested: 8400 });
  assert.equal(lowBudget(low.suggested, 4, 7), null);
});

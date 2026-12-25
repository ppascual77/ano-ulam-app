// Suggest by Budget, preferences, nutrition goals and the meal planner.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { matchBudget, parseBudget, fitsPreferences } from "@/frontend/core/budget/utils/budgetMatch";
import { generatePlan, swapOptions, dayTotals, planDates } from "@/frontend/features/meal-planner/utils/generatePlan";
import { fitsGoals } from "@/frontend/core/nutrition/goalFit";

const meal = (o) => ({ id: o.id ?? "m" + Math.random(), name: "x", price: "200", serving_size: 4, calories: 2000, protein: 100, carbs: 200, fats: 80, ingredients: [], allergens: [], dietary_tags: [], ...o });
const pm = (id, price, slots, cal = 500, pro = 25) => ({ id, name: id, price: String(price), serving_size: 1, calories: cal, protein: pro, carbs: 50, fats: 15, slots });

test("budget: ₱300 for 2 => meals costing 270..330 for 2, closest first", () => {
  const meals = [meal({ id: "a", price: "600", serving_size: 4 }), meal({ id: "b", price: "560", serving_size: 4 }), meal({ id: "c", price: "700", serving_size: 4 }), meal({ id: "d", price: "0" })];
  const r = matchBudget(meals, 300, 2, []);
  assert.deepEqual(r.map((x) => x.meal.id), ["a", "b"]);
  assert.equal(r[0].cost, 300);
});
test("budget: allergens excluded, case-insensitive", () => {
  const r = matchBudget([meal({ id: "a", price: "600", allergens: ["Shellfish"] })], 300, 2, ["shellfish"]);
  assert.equal(r.length, 0);
});
test("budget: parseBudget", () => {
  assert.equal(parseBudget("₱1,500"), 1500);
  assert.equal(parseBudget("abc"), null);
  assert.equal(parseBudget("0"), null);
  assert.equal(parseBudget("1.2.3"), null);
});
test("preferences: vegetarian accepts vegan; pescatarian accepts both", () => {
  assert.ok(fitsPreferences(meal({ dietary_tags: ["vegan"] }), { allergens: [], dietary_focus: "vegetarian" }));
  assert.ok(!fitsPreferences(meal({ dietary_tags: [] }), { allergens: [], dietary_focus: "vegetarian" }));
});

test("planner: plan stays inside budget every day, lunch != dinner", () => {
  const pool = [pm("b1", 40, ["breakfast"]), pm("b2", 60, ["breakfast"]), pm("l1", 80, ["lunch", "dinner"]), pm("l2", 90, ["lunch", "dinner"]), pm("l3", 120, ["lunch", "dinner"]), pm("d1", 100, ["dinner"])];
  const plan = generatePlan({ pool, budget: 2500, servings: 2, targets: null, from: new Date(2026, 10, 20), length: 5 });
  assert.ok(plan);
  assert.equal(plan.days.length, 5);
  for (const d of plan.days) {
    assert.ok(dayTotals(d, 2).cost <= 500 + 1e-9);
    assert.notEqual(d.meals[1].meal.id, d.meals[2].meal.id);
  }
});
test("planner: an impossible budget returns null", () => {
  const pool = [pm("b1", 100, ["breakfast"]), pm("l1", 100, ["lunch"]), pm("d1", 100, ["dinner"]), pm("d2", 120, ["dinner"])];
  assert.equal(generatePlan({ pool, budget: 100, servings: 1, targets: null }), null);
});
test("planner: a meal tagged breakfast and lunch never fills both on one day", () => {
  const pool = [pm("x", 50, ["breakfast", "lunch"]), pm("x2", 50, ["breakfast", "lunch"]), pm("d1", 50, ["dinner"])];
  const plan = generatePlan({ pool, budget: 1000, servings: 1, targets: null, length: 5 });
  assert.ok(plan);
  const dupes = plan.days.filter((d) => d.meals[0].meal.id === d.meals[1].meal.id).length;
  assert.equal(dupes, 0, `breakfast == lunch on ${dupes} of 5 days`);
});
test("planner: 7-day plan has 7 consecutive dates", () => {
  const ds = planDates(new Date(2026, 10, 28), 7);
  assert.equal(ds.length, 7);
  assert.equal(ds[6].getDate(), 4);
});
test("goals: fits within 20% calories and 85% protein of a third", () => {
  const goals = { calories: 1800, protein: 90, carbs: null, fat: null, goal: null };
  assert.ok(fitsGoals({ calories: 600, protein: 30, serving_size: 1 }, goals));
  assert.ok(!fitsGoals({ calories: 800, protein: 30, serving_size: 1 }, goals));
  assert.ok(!fitsGoals({ calories: 600, protein: 20, serving_size: 1 }, goals));
});

test("planner: swap never offers a dish already in the day", () => {
  const pool = [pm("x", 50, ["breakfast", "lunch"]), pm("y", 50, ["breakfast", "lunch"]), pm("d1", 50, ["dinner"]), pm("d2", 50, ["dinner"])];
  const plan = generatePlan({ pool, budget: 2000, servings: 1, targets: null, length: 5 });
  const day = plan.days[0];
  const lunch = day.meals[1].meal.id;
  assert.ok(!swapOptions(pool, plan, 0, "breakfast").some((m) => m.id === lunch));
});

// ---- Rice (BUG-9) -----------------------------------------------------------
test("rice: one cup from the catalog's raw rice (55 g raw, ₱/kg)", async () => {
  const { riceCupFrom } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const cup = riceCupFrom({ calories: "358.7", protein: "7", carbohydrates: "80", fat: "1", basis_amount: "100", basis_unit: "g", estimated_price: "53.92", estimated_price_unit: "kg" });
  assert.ok(Math.abs(cup.calories - 197.3) < 0.1);
  assert.ok(Math.abs(cup.carbs - 44) < 0.01);
  assert.ok(Math.abs(cup.price - 2.9656) < 0.001);
  assert.equal(riceCupFrom({ calories: 1, protein: 1, carbohydrates: 1, fat: 1, basis_amount: 100, basis_unit: "ml", estimated_price: 1, estimated_price_unit: "kg" }), null);
  assert.equal(riceCupFrom(null), null);
});

test("rice: real rice grains and noodles are the dish's own carb; rice paper, flour, wrappers aren't", async () => {
  const { isOwnCarbIngredient } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  for (const name of ["White rice, cooked", "Rice, white, raw", "Glutinous rice, raw", "Brown rice, raw", "Fried rice, sinangag", "Miswa noodles, dried", "Spaghetti, dried", "Macaroni, dried", "Rice noodles, cooked"]) {
    assert.ok(isOwnCarbIngredient(name), name);
  }
  for (const name of ["White bread, sliced", "Rolled oats, raw"]) assert.ok(isOwnCarbIngredient(name), name);
  for (const name of ["rice paper", "Rice flour", "Vinegar, rice", "Lumpia wrapper", "Breadcrumbs", "Bread crumbs", "Chicken, fried (Breaded)", "Pork, belly"]) {
    assert.ok(!isOwnCarbIngredient(name), name);
  }
});

test("rice: counted with any meal, breakfast too, never with a dish that has its own carb", async () => {
  const { riceCupsFor } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const rice = { cups: 2, cup: { calories: 200, protein: 4, carbs: 44, fats: 0.5, price: 3 } };
  assert.equal(riceCupsFor("breakfast", pm("b", 50, ["breakfast"]), rice), 2);
  assert.equal(riceCupsFor("breakfast", { ...pm("s", 50, ["breakfast"]), ownCarb: true }, rice), 0);
  assert.equal(riceCupsFor("lunch", pm("l", 50, ["lunch"]), rice), 2);
  assert.equal(riceCupsFor("dinner", { ...pm("p", 50, ["dinner"]), ownCarb: true }, rice), 0);
  assert.equal(riceCupsFor("lunch", pm("l", 50, ["lunch"]), { ...rice, cups: 0 }), 0);
  assert.equal(riceCupsFor("lunch", pm("l", 50, ["lunch"]), null), 0);
});

test("rice: day totals add it per person, cost for everyone; the budget includes it", async () => {
  const { dayTotals: totals, generatePlan: gen } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const rice = { cups: 1, cup: { calories: 200, protein: 4, carbs: 44, fats: 0.5, price: 3 } };
  const day = { date: new Date(), meals: [{ slot: "breakfast", meal: pm("b", 40, ["breakfast"]) }, { slot: "lunch", meal: pm("l", 80, ["lunch"]) }, { slot: "dinner", meal: { ...pm("d", 90, ["dinner"]), ownCarb: true } }] };
  const t = totals(day, 2, rice);
  // Breakfast and lunch get a cup each; dinner has its own carb.
  assert.equal(t.calories, 1500 + 400);
  assert.equal(t.carbs, 150 + 88);
  assert.equal(t.cost, (40 + 80 + 90 + 6) * 2);
  // Without rice the same day costs ₱6 less: a budget exactly at the no-rice
  // cost can't fit the rice.
  const pool = [pm("b1", 40, ["breakfast"]), pm("l1", 80, ["lunch"]), pm("d1", 90, ["dinner"])];
  assert.ok(gen({ pool, budget: 210 * 2, servings: 2, targets: null, from: new Date(2026, 10, 20), length: 1 }));
  assert.equal(gen({ pool, budget: 210 * 2, servings: 2, targets: null, from: new Date(2026, 10, 20), length: 1, rice: { ...rice, cups: 1 } }), null);
});

// ---- Fitting days to the goal (BUG-9 part 2) --------------------------------------
test("goal: no penalty inside 85-115% kcal with protein >= 85%; grows outside", async () => {
  const { goalPenalty } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const t = { calories: 2000, protein: 100, carbs: 250, fats: 70 };
  assert.ok(goalPenalty({ calories: 2000, protein: 100 }, t) < 0.01);
  assert.ok(goalPenalty({ calories: 1750, protein: 90 }, t) < 0.1);
  assert.ok(goalPenalty({ calories: 1400, protein: 100 }, t) > 1.5);
  assert.ok(goalPenalty({ calories: 2000, protein: 60 }, t) > 2);
  assert.ok(goalPenalty({ calories: 2600, protein: 100 }, t) > 1);
});

test("goal: a day's gap says how short (or over) it is, null on target", async () => {
  const { dayGoalGap } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const t = { calories: 2050, protein: 100, carbs: 250, fats: 70 };
  assert.equal(dayGoalGap({ calories: 1900, protein: 95 }, t), null);
  assert.deepEqual(dayGoalGap({ calories: 1650, protein: 95 }, t), { kcal: -400, proteinShort: 0 });
  assert.deepEqual(dayGoalGap({ calories: 2000, protein: 70 }, t), { kcal: 0, proteinShort: 30 });
  assert.equal(dayGoalGap({ calories: 1000, protein: 10 }, null), null);
});

test("goal: with a goal, the planner picks the combination that lands on target", async () => {
  const { generatePlan: gen, dayTotals: totals } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  // Small and big options per slot; only big ones reach 2,000 kcal, and there
  // are enough of them to fill 3 days without repeats (like the catalog).
  const pool = ["b", "l", "d"].flatMap((s, si) => {
    const slot = ["breakfast", "lunch", "dinner"][si];
    return [
      ...[1, 2, 3].map((n) => pm(`${s}-small${n}`, 40, [slot], 300, 15)),
      ...[1, 2, 3].map((n) => pm(`${s}-big${n}`, 90, [slot], 680, 38)),
    ];
  });
  const targets = { calories: 2000, protein: 100, carbs: 250, fats: 70 };
  const plan = gen({ pool, budget: 300 * 3, servings: 1, targets, from: new Date(2026, 10, 20), length: 3 });
  for (const d of plan.days) {
    const t = totals(d, 1);
    assert.ok(t.calories >= 1700 && t.calories <= 2300, `day at ${t.calories} kcal`);
  }
});

// ---- Skipped meals and household rice ------------------------------------------
test("skips: each day plans only its meals, and the whole budget goes to them", async () => {
  const { dayBudgetOf, regenerateDay } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const pool = [pm("l1", 80, ["lunch"]), pm("l2", 90, ["lunch"]), pm("d1", 100, ["dinner"]), pm("d2", 90, ["dinner"])];
  // No breakfasts in the catalog: fine when none is planned.
  const daySlots = [["dinner", "lunch"], ["lunch"]];
  const plan = generatePlan({ pool, budget: 600, servings: 1, targets: null, length: 2, daySlots });
  assert.deepEqual(plan.days.map((d) => d.meals.map((m) => m.slot)), [["lunch", "dinner"], ["lunch"]]);
  assert.deepEqual(plan.days.map((d) => dayBudgetOf(plan, d)), [400, 200]);
  assert.deepEqual(regenerateDay(pool, plan, 1).map((m) => m.slot), ["lunch"]);
  assert.equal(generatePlan({ pool, budget: 600, servings: 1, targets: null, length: 2 }), null);
});
test("skips: the goal shrinks to the planned meals", async () => {
  const { targetsForMeals } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const t = { calories: 2100, protein: 90, carbs: 240, fats: 60 };
  assert.deepEqual(targetsForMeals(t, ["lunch", "dinner"]), { calories: 1400, protein: 60, carbs: 160, fats: 40 });
  assert.equal(targetsForMeals(t, ["breakfast", "lunch", "dinner"]), t);
  assert.equal(targetsForMeals(null, ["lunch"]), null);
});
test("skips: up next never points back at breakfast when dinner is skipped", async () => {
  const { upNextMeal } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const meals = ["breakfast", "lunch"].map((slot) => ({ slot, meal: pm(slot, 1, [slot]) }));
  const at = (h) => upNextMeal(meals, new Date(2026, 11, 11, h));
  assert.deepEqual([at(8).slot, at(12).slot, at(19).slot, at(19).passed], ["breakfast", "lunch", "lunch", true]);
  assert.equal(upNextMeal([meals[1]], new Date(2026, 11, 11, 8)).slot, "lunch");
});
test("rice: others' cups change the cost, never your nutrition", () => {
  const cup = { calories: 200, protein: 4, carbs: 44, fats: 1, price: 3 };
  const day = { date: new Date(), meals: [{ slot: "lunch", meal: pm("l", 50, ["lunch"]) }, { slot: "dinner", meal: { ...pm("p", 50, ["dinner"]), ownCarb: true } }] };
  const same = dayTotals(day, 2, { cups: 1, cup });
  const more = dayTotals(day, 2, { cups: 1, others: 2, cup });
  assert.equal(same.cost, 206);
  assert.equal(more.cost, 209);
  assert.equal(more.calories, same.calories);
  assert.equal(dayTotals(day, 2, { cups: 0, others: 2, cup }).calories, 1000);
});

test("goal: a day that fits is found even when almost nothing does", async () => {
  // One pair out of 60 x 60 is both affordable and on goal.
  const many = (slot) => Array.from({ length: 59 }, (_, i) => pm(`${slot}${i}`, 40 + i, [slot], 200, 5));
  const pool = [...many("lunch"), ...many("dinner"), pm("L", 70, ["lunch"], 700, 30), pm("D", 70, ["dinner"], 700, 30)];
  const targets = { calories: 2100, protein: 90, carbs: 200, fats: 60 };
  const plan = generatePlan({ pool, budget: 140, servings: 1, targets, length: 1, daySlots: [["lunch", "dinner"]] });
  assert.deepEqual(plan.days[0].meals.map((m) => m.meal.id), ["L", "D"]);
});
test("advice: says what budget reaches the goal, and that budget does", async () => {
  const { planAdvice, daysOnGoal, FALLBACK_RICE_CUP } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const slots = ["breakfast", "lunch", "dinner"];
  const pool = slots.flatMap((s) => [1, 2, 3].flatMap((i) => [pm(`${s}lo${i}`, 30, [s], 200, 8), pm(`${s}hi${i}`, 70, [s], 690, 31)]));
  const targets = { calories: 2050, protein: 90, carbs: 250, fats: 60 };
  const input = { pool, budget: 600, servings: 1, targets, length: 5 };
  const advice = planAdvice(input, FALLBACK_RICE_CUP);
  assert.equal(advice.onGoal, 0);
  assert.ok(advice.budget > 600);
  const fixed = generatePlan({ ...input, budget: advice.budget });
  assert.equal(daysOnGoal(fixed, targets), 5);
  assert.equal(planAdvice({ ...input, budget: advice.budget }, FALLBACK_RICE_CUP), null);
  // No goal, but too little for any plan.
  assert.equal(planAdvice({ ...input, targets: null, budget: 100 }, FALLBACK_RICE_CUP).onGoal, null);
});

// ---- Merienda ---------------------------------------------------------------------
const MEALS4 = ["breakfast", "lunch", "merienda", "dinner"];
const days4 = (n) => Array.from({ length: n }, () => MEALS4);
const pool4 = (snacks) => [
  ...["breakfast", "lunch", "dinner"].flatMap((s) => [pm(`${s}1`, 60, [s], 500, 28), pm(`${s}2`, 70, [s], 600, 30), pm(`${s}3`, 80, [s], 700, 32)]),
  ...snacks,
];
test("merienda: off unless a day asks for it", () => {
  const plan = generatePlan({ pool: pool4([pm("s1", 20, ["merienda"], 300, 8)]), budget: 1500, servings: 1, targets: null });
  assert.ok(plan.days.every((d) => d.meals.length === 3 && !d.noMerienda));
});
test("merienda: its cost comes out of the same budget, between lunch and dinner", async () => {
  const { dayBudgetOf } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const pool = pool4([pm("s1", 20, ["merienda"], 300, 8), pm("s2", 30, ["merienda"], 350, 9), pm("feast", 190, ["merienda"], 400, 9)]);
  const plan = generatePlan({ pool, budget: 1300, servings: 1, targets: null, daySlots: days4(5) });
  for (const d of plan.days) {
    assert.deepEqual(d.meals.map((m) => m.slot), MEALS4);
    const sum = d.meals.reduce((n, m) => n + Number(m.meal.price), 0);
    assert.equal(dayTotals(d, 1).cost, sum);
    assert.ok(sum <= dayBudgetOf(plan, d) + 1e-9);
    assert.notEqual(d.meals[2].meal.id, "feast");
  }
});
test("merienda: half a meal's share of the budget and of the goal", async () => {
  const { dayBudgetOf, targetsForMeals } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const plan = generatePlan({ pool: pool4([pm("s1", 20, ["merienda"], 300, 8)]), budget: 1300, servings: 1, targets: null, length: 2, daySlots: [MEALS4, ["breakfast", "lunch", "dinner"]] });
  assert.deepEqual(plan.days.map((d) => Math.round(dayBudgetOf(plan, d))), [700, 600]);
  const t = { calories: 2100, protein: 105, carbs: 210, fats: 70 };
  assert.equal(targetsForMeals(t, MEALS4), t);
  assert.deepEqual(targetsForMeals(t, ["lunch", "merienda", "dinner"]), { calories: 1500, protein: 75, carbs: 150, fats: 50 });
});
test("merienda: the main meals make room for its calories", () => {
  // 500 + 500 + 500 + 480 is on goal; three 700s and the snack are far over.
  const targets = { calories: 1980, protein: 90, carbs: 200, fats: 60 };
  const plan = generatePlan({ pool: pool4([pm("s1", 20, ["merienda"], 480, 6)]), budget: 2000, servings: 1, targets, daySlots: days4(5) });
  for (const d of plan.days) {
    const { calories, protein } = dayTotals(d, 1);
    assert.equal(calories, d.meals.reduce((n, m) => n + m.meal.calories, 0));
    assert.ok(calories >= 1980 * 0.85 && calories <= 1980 * 1.15, String(calories));
    assert.ok(protein >= 90 * 0.85);
  }
});
test("merienda: no rice with it, even a dish that gets rice at dinner", async () => {
  const { riceCupsFor, mealCost } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const lumpia = pm("lumpia", 50, ["merienda", "dinner"]);
  const rice = { cups: 1, cup: { calories: 200, protein: 4, carbs: 44, fats: 1, price: 3 } };
  assert.deepEqual([riceCupsFor("merienda", lumpia, rice), riceCupsFor("dinner", lumpia, rice)], [0, 1]);
  assert.deepEqual([mealCost("merienda", lumpia, 2, rice), mealCost("dinner", lumpia, 2, rice)], [100, 106]);
});
test("merienda: no snack that fits leaves the plan standing, and says so", async () => {
  const { wantedSlots } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  for (const snacks of [[], [pm("feast", 190, ["merienda"], 400, 9)]]) {
    const plan = generatePlan({ pool: pool4(snacks), budget: 1300, servings: 1, targets: null, daySlots: days4(5) });
    assert.ok(plan.days.every((d) => d.meals.length === 3 && d.noMerienda));
    assert.deepEqual(wantedSlots(plan.days[0]), MEALS4);
  }
  // Too tight for the main meals either way.
  assert.equal(generatePlan({ pool: pool4([pm("s1", 5, ["merienda"])]), budget: 300, servings: 1, targets: null, daySlots: days4(5) }), null);
});
test("merienda: only light snacks", async () => {
  const { plannerSlotsOf } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  assert.deepEqual(plannerSlotsOf(meal({ tags: ["snack"], calories: 377 })), ["merienda"]);
  assert.deepEqual(plannerSlotsOf(meal({ tags: ["snack"], calories: 1279 })), []);
  assert.deepEqual(plannerSlotsOf(meal({ tags: ["dinner", "snack", "lunch"], calories: 476 })), ["lunch", "merienda", "dinner"]);
});
test("merienda: up next from 3 to 5, and never on a day without it", async () => {
  const { upNextMeal } = await import("@/frontend/features/meal-planner/utils/generatePlan");
  const day = (slots) => slots.map((slot) => ({ slot, meal: pm(slot, 1, [slot]) }));
  const at = (slots, h) => upNextMeal(day(slots), new Date(2026, 11, 25, h)).slot;
  assert.deepEqual([14, 15, 16, 17].map((h) => at(MEALS4, h)), ["lunch", "merienda", "merienda", "dinner"]);
  assert.equal(at(["breakfast", "lunch", "dinner"], 15), "dinner");
});
test("merienda: swaps stay light snacks within the day's budget", () => {
  const pool = pool4([pm("s1", 20, ["merienda"], 300, 8), pm("s2", 30, ["merienda"], 350, 9), pm("s3", 900, ["merienda"], 350, 9)]);
  const plan = generatePlan({ pool, budget: 1300, servings: 1, targets: null, daySlots: days4(5) });
  const other = plan.days[0].meals[2].meal.id === "s1" ? "s2" : "s1";
  assert.deepEqual(swapOptions(pool, plan, 0, "merienda").map((m) => m.id), [other]);
});

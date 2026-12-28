import type { PantryMealMatch } from "@/frontend/core/pantry/matching";
import { mealCost, planDates, type MealPlan, type MealSlot, type PlannerMeal } from "@/frontend/features/meal-planner/utils/generatePlan";

// A week built around what was scanned: the meals that need the fewest new
// groceries and use the most of the ref, no repeats, proteins mixed. Meals
// ready to cook land on the first days, so the shopping can wait.

const DAYS = 5;
const SLOTS: MealSlot[] = ["lunch", "dinner"];
// What each thing costs a candidate (lower is picked first).
const NEW_MAIN = 1;
const NEW_BASIC = 0.5;
const SAME_PROTEIN = 0.9;
const USES_SCANNED = -0.7;
const BUDGET_STEP = 50;

export type ScanPlanMeal = { match: PantryMealMatch; meal: PlannerMeal };

type Input = {
  matches: PantryMealMatch[];
  pool: PlannerMeal[];
  /** How many scanned items a meal uses. */
  scannedUses: (mealId: string) => number;
  servings: number;
  from?: Date;
};

export type ScanPlan = { plan: MealPlan; byMeal: Map<string, PantryMealMatch> };

export function buildScanPlan({ matches, pool, scannedUses, servings, from = new Date() }: Input): ScanPlan | null {
  const poolById = new Map(pool.map((m) => [m.id, m]));
  const left: ScanPlanMeal[] = matches.flatMap((match) => {
    const meal = poolById.get(match.mealId);
    // Every slot is lunch or dinner, and every meal uses something scanned.
    return meal && SLOTS.every((s) => meal.slots.includes(s)) && scannedUses(match.mealId) > 0 ? [{ match, meal }] : [];
  });
  const need = DAYS * SLOTS.length;
  if (left.length < need) return null;

  const buying = new Set<string>();
  const proteins = new Map<string, number>();
  const proteinOf = (m: PantryMealMatch) => m.proteins[0] ?? "none";
  const picked: ScanPlanMeal[] = [];
  while (picked.length < need) {
    let best = 0;
    let bestCost = Infinity;
    left.forEach(({ match }, i) => {
      const fresh = match.missing.filter((ing) => !buying.has(ing.id));
      const cost =
        fresh.reduce((sum, ing) => sum + (ing.main ? NEW_MAIN : NEW_BASIC), 0) +
        (proteins.get(proteinOf(match)) ?? 0) * SAME_PROTEIN +
        scannedUses(match.mealId) * USES_SCANNED;
      if (cost < bestCost) {
        best = i;
        bestCost = cost;
      }
    });
    const [next] = left.splice(best, 1);
    next.match.missing.forEach((ing) => buying.add(ing.id));
    proteins.set(proteinOf(next.match), (proteins.get(proteinOf(next.match)) ?? 0) + 1);
    picked.push(next);
  }

  // Ready meals first, then the shortest lists; next to a meal with the same
  // protein, the next one with another goes in between when there is one.
  const queue = picked.sort((a, b) => a.match.missing.length - b.match.missing.length);
  const ordered: ScanPlanMeal[] = [];
  while (queue.length) {
    const last = ordered[ordered.length - 1];
    const ready = queue[0].match.tier === "cookNow";
    const i = queue.findIndex((q) => (!ready || q.match.tier === "cookNow") && (!last || proteinOf(q.match) !== proteinOf(last.match)));
    ordered.push(...queue.splice(Math.max(i, 0), 1));
  }

  // The planner measures a plan against a budget; this one never had one, so
  // it gets what its meals cost, rounded up.
  const cost = ordered.reduce((sum, { meal }) => sum + mealCost("lunch", meal, servings), 0);
  return {
    byMeal: new Map(ordered.map(({ match }) => [match.mealId, match])),
    plan: {
      budget: Math.max(1, Math.ceil(cost / BUDGET_STEP)) * BUDGET_STEP,
      servings,
      targets: null,
      rice: null,
      days: planDates(from, DAYS).map((date, d) => ({
        date,
        meals: SLOTS.map((slot, s) => ({ slot, meal: ordered[d * SLOTS.length + s].meal })),
      })),
    },
  };
}

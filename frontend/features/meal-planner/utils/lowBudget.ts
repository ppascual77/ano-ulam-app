// Pesos per person, per day. Under TIGHT there may be no plan at all; under
// LOW there's one, but from a handful of meals. SUGGESTED is what the note
// offers instead.
export const TIGHT_BUDGET_PER_DAY = 70;
export const LOW_BUDGET_PER_DAY = 175;
export const SUGGESTED_BUDGET_PER_DAY = 300;

export type LowBudget = {
  level: "low" | "tight";
  /** What the budget comes to per person, per day. */
  perDay: number;
  /** The whole plan's budget at the suggested amount. */
  suggested: number;
};

/** Whether a budget is low for this many people and days; null when it's
 *  fine (or not entered yet). */
export function lowBudget(budget: number, servings: number, days: number): LowBudget | null {
  const shares = Math.max(1, servings) * Math.max(1, days);
  const perDay = budget / shares;
  if (budget <= 0 || perDay >= LOW_BUDGET_PER_DAY) return null;
  return { level: perDay < TIGHT_BUDGET_PER_DAY ? "tight" : "low", perDay, suggested: SUGGESTED_BUDGET_PER_DAY * shares };
}

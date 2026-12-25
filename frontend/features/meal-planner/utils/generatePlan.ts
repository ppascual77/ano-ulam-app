import type { MealType } from "@/frontend/core/meals/mealTypes";
import { isMerienda } from "@/frontend/core/budget/utils/categories";
import { mealTimesOf } from "@/frontend/core/meals/utils/mealTimes";
import type { MacroTargets } from "@/frontend/core/nutrition/macros";

/** The three main meals, and merienda: an optional snack, off by default. */
export type MealSlot = "breakfast" | "lunch" | "merienda" | "dinner";

/** A catalog meal scaled to one serving, with the slots it can fill
 *  (plannerSlotsOf). `ownCarb`: it already has rice, noodles, bread or oats in
 *  it (silog, pancit, toast), so no cup of rice is counted with it. */
export type PlannerMeal = MealType & { slots: MealSlot[]; ownCarb?: boolean };

/** The most calories a serving can have to be planned as merienda: several
 *  snack dishes are a full meal's worth (mango graham, spam musubi). */
export const MERIENDA_MAX_KCAL = 500;

/** The slots a meal can fill: its meal-time tags, and merienda for a snack
 *  that's light enough. `serving` is the meal scaled to one serving. */
export function plannerSlotsOf(serving: MealType): MealSlot[] {
  const light = isMerienda(serving) && serving.calories <= MERIENDA_MAX_KCAL;
  return inSlotOrder([...mealTimesOf(serving.tags), ...(light ? (["merienda"] as const) : [])]);
}

// ---- Rice ---------------------------------------------------------------------
// Filipino ulam is eaten with rice, and no recipe counts it, so plans fell far
// short of a calorie goal (BUG-9). "Include rice" counts cups of cooked rice
// per person with every meal that goes with rice (any slot; not a dish that
// already has rice, noodles, bread or oats), in the day's nutrition, its cost
// and the grocery list.

/** Cups of cooked rice per person with each meal that goes with rice (0 = off). */
export type RiceCups = 0 | 1 | 2;
export const RICE_CUP_OPTIONS: RiceCups[] = [0, 1, 2];
/** A new plan's default. */
export const DEFAULT_RICE_CUPS: RiceCups = 1;
/** Raw rice in one cup of cooked rice. */
export const RICE_RAW_GRAMS_PER_CUP = 55;

/** One cup of cooked rice for one person. */
export type RiceCup = { calories: number; protein: number; carbs: number; fats: number; price: number };
/** The catalog rice it's priced from, for the grocery list's Rice line. */
export type RiceIngredient = { id: string; name: string; displayName: string | null; category: string | null };
/** A plan's rice: how many cups, one cup's numbers, and the catalog rice
 *  (absent while it loads: the grocery list then has no Rice line yet). */
export type PlanRice = {
  /** Your cups per meal: what your calories and macro goal count. */
  cups: RiceCups;
  /** Everyone else's cups per meal, added together. Absent: they each eat
   *  as much as you. Only the cost and the grocery list use it. */
  others?: number;
  cup: RiceCup;
  ingredient?: RiceIngredient;
};

/** The most rice one person is planned for, for everyone else's total. */
const MAX_CUPS_EACH = 3;
export const maxOthersCups = (servings: number) => MAX_CUPS_EACH * Math.max(0, servings - 1);

/** Everyone else's cups per meal: their own total, or the same as you each. */
export const othersCups = (cups: number, others: number | null | undefined, servings: number) =>
  servings <= 1 ? 0 : Math.min(others ?? cups * (servings - 1), maxOthersCups(servings));

/** Cups cooked per meal, for everyone. */
export const potCups = (rice: Pick<PlanRice, "cups" | "others"> | null | undefined, servings: number) =>
  rice ? rice.cups + othersCups(rice.cups, rice.others, servings) : 0;

type RiceRow = {
  calories: number | string | null;
  protein: number | string | null;
  carbohydrates: number | string | null;
  fat: number | string | null;
  basis_amount: number | string | null;
  basis_unit: string | null;
  estimated_price: number | string | null;
  estimated_price_unit: string | null;
};

/** One cup from the catalog's raw rice (macros per gram basis, price per kg),
 *  so it follows the daily DA price. null when the row can't say. */
export function riceCupFrom(row: RiceRow | null | undefined): RiceCup | null {
  if (!row || row.basis_unit !== "g" || row.estimated_price_unit !== "kg") return null;
  const basis = Number(row.basis_amount);
  const values = [row.calories, row.protein, row.carbohydrates, row.fat, row.estimated_price].map(Number);
  if (!(basis > 0) || values.some((v) => !Number.isFinite(v) || v < 0)) return null;
  const [calories, protein, carbs, fats, pricePerKg] = values;
  const per = RICE_RAW_GRAMS_PER_CUP / basis;
  return {
    calories: calories * per,
    protein: protein * per,
    carbs: carbs * per,
    fats: fats * per,
    price: (pricePerKg * RICE_RAW_GRAMS_PER_CUP) / 1000,
  };
}

/** Used until the catalog's rice loads (or if it can't): USDA white rice,
 *  ₱54/kg. */
export const FALLBACK_RICE_CUP: RiceCup = riceCupFrom({
  calories: 358.7,
  protein: 7.04,
  carbohydrates: 80.31,
  fat: 1.03,
  basis_amount: 100,
  basis_unit: "g",
  estimated_price: 54,
  estimated_price_unit: "kg",
})!;

// An ingredient that is the dish's own carb: rice, noodles, bread (toast,
// sandwiches) or oats. Not rice paper (lumpia is eaten with rice), rice flour,
// rice vinegar, wrappers or breadcrumbs (a breaded dish still goes with rice).
const OWN_CARB =
  /\b(white|brown|glutinous|fried) rice\b|^rice, (white|brown)\b|sinangag|noodles?\b|spaghetti|macaroni|pasta\b|\bbread\b|pandesal|\boats?\b/i;
const NOT_OWN_CARB = /flour|paper|vinegar|wrapper|crumb/i;
export const isOwnCarbIngredient = (name: string) => OWN_CARB.test(name) && !NOT_OWN_CARB.test(name);

/** Whether rice is eaten with this meal: at any main meal, breakfast too
 *  (daing, torta), unless the dish has its own carb. Never at merienda. */
export const goesWithRice = (slot: MealSlot, meal: PlannerMeal) => slot !== "merienda" && !meal.ownCarb;

/** Cups of rice counted with this meal (per person). */
export function riceCupsFor(slot: MealSlot, meal: PlannerMeal, rice: PlanRice | null | undefined): number {
  if (!rice || rice.cups === 0 || !goesWithRice(slot, meal)) return 0;
  return rice.cups;
}

/** A plan's length when nothing else says (free accounts; Pro can pick 7
 *  in the planner or Settings). A plan's own length is plan.days.length. */
export const PLAN_DAYS = 5;
export const PLAN_LENGTHS = [5, 7] as const;
export const SLOTS: MealSlot[] = ["breakfast", "lunch", "merienda", "dinner"];
/** What a day plans when nothing says otherwise. */
export const MAIN_SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner"];
export const SLOT_LABELS: Record<MealSlot, string> = { breakfast: "Breakfast", lunch: "Lunch", merienda: "Merienda", dinner: "Dinner" };

/** Which meals a day plans, always in the day's order. */
export const inSlotOrder = (slots: readonly MealSlot[]) => SLOTS.filter((slot) => slots.includes(slot));

/** Merienda's size next to a main meal, in the budget and the daily goal. */
const MERIENDA_PART = 0.5;
/** How many main meals' worth of food these are: lunch, merienda and dinner
 *  are 2.5. A day's budget goes by this. */
export const slotParts = (slots: readonly MealSlot[]) => slots.reduce((sum, slot) => sum + (slot === "merienda" ? MERIENDA_PART : 1), 0);
/** The share of a full day these meals are (all three main ones: 1, with or
 *  without merienda, which then takes its part out of theirs). */
export const goalShare = (slots: readonly MealSlot[]) => slotParts(slots) / (MAIN_SLOTS.length + (slots.includes("merienda") ? MERIENDA_PART : 0));
export const slotsOf = (day: Pick<PlanDay, "meals">) => day.meals.map((m) => m.slot);
/** What the day was asked to plan: its meals, and the merienda that had to
 *  be left out. */
export const wantedSlots = (day: PlanDay) => (day.noMerienda ? inSlotOrder([...slotsOf(day), "merienda"]) : slotsOf(day));

// Which of today's meals is up next, by the time of day: breakfast until
// 10, lunch until 3, merienda until 5, then dinner ("Tonight"; from 3 on a
// day without merienda, see upNextMeal). Home's plan card and Profile's plan
// banner.
export function upNextSlot(now = new Date()): MealSlot {
  const h = now.getHours();
  return h < 10 ? "breakfast" : h < 15 ? "lunch" : h < 17 ? "merienda" : "dinner";
}

/** The day's meal that's up next, skipping ones that aren't planned. With
 *  nothing left today, its last meal, as `passed`. */
export function upNextMeal(meals: PlannedMeal[], now = new Date()): PlannedMeal & { passed: boolean } {
  const from = SLOTS.indexOf(upNextSlot(now));
  const next = meals.find((m) => SLOTS.indexOf(m.slot) >= from);
  return next ? { ...next, passed: false } : { ...meals[meals.length - 1], passed: true };
}

export type PlannedMeal = { slot: MealSlot; meal: PlannerMeal };
export type PlanDay = {
  date: Date;
  meals: PlannedMeal[];
  /** Merienda was asked for, but no snack fit the budget and preferences. */
  noMerienda?: boolean;
};
export type MealPlan = {
  days: PlanDay[];
  budget: number;
  servings: number;
  targets: MacroTargets | null;
  /** null/absent: no rice counted (also plans built before "Include rice"). */
  rice?: PlanRice | null;
};

// Per-person price of one serving (catalog prices cover serving_size).
export const perServing = (meal: PlannerMeal) => Number(meal.price) / (meal.serving_size ?? 1);

/** One meal's cost for everyone, with its rice. */
export const mealCost = (slot: MealSlot, meal: PlannerMeal, servings: number, rice?: PlanRice | null) =>
  perServing(meal) * servings + (goesWithRice(slot, meal) ? potCups(rice, servings) * (rice?.cup.price ?? 0) : 0);

/** A day's share of the budget, by how many of the plan's meals it has
 *  (merienda is half a meal, slotParts). */
export const dayBudgetOf = (plan: MealPlan, day: PlanDay) =>
  (plan.budget * slotParts(slotsOf(day))) / plan.days.reduce((sum, d) => sum + slotParts(slotsOf(d)), 0);

/** The daily goal for a day that plans only some meals (a third each, like
 *  fitsGoals; see goalShare for merienda): the rest is eaten somewhere else.
 *  With all three main meals it's the whole goal, merienda counted in it. */
export function targetsForMeals<T extends MacroTargets | null>(targets: T, slots: readonly MealSlot[]): T {
  const share = goalShare(slots);
  if (!targets || share >= 1) return targets;
  const part = (n: number) => Math.round(n * share);
  return { calories: part(targets.calories), protein: part(targets.protein), carbs: part(targets.carbs), fats: part(targets.fats) } as T;
}

// The day's totals for one person (macros) and for everyone (cost), with
// the plan's rice.
export function dayTotals(day: PlanDay, servings: number, rice?: PlanRice | null) {
  return day.meals.reduce(
    (sum, { slot, meal }) => {
      const cups = riceCupsFor(slot, meal, rice);
      const cup = rice?.cup;
      return {
        calories: sum.calories + meal.calories + (cup ? cups * cup.calories : 0),
        protein: sum.protein + meal.protein + (cup ? cups * cup.protein : 0),
        carbs: sum.carbs + meal.carbs + (cup ? cups * cup.carbs : 0),
        fats: sum.fats + meal.fats + (cup ? cups * cup.fats : 0),
        cost: sum.cost + mealCost(slot, meal, servings, rice),
      };
    },
    { calories: 0, protein: 0, carbs: 0, fats: 0, cost: 0 },
  );
}

// Small seeded RNG (mulberry32), so the same inputs on the same day give the
// same plan: easier to test than a fresh shuffle every time.
function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

// Today plus the next length - 1 calendar days.
export function planDates(from = new Date(), length: number = PLAN_DAYS): Date[] {
  const start = startOfDay(from);
  return Array.from({ length }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    return date;
  });
}

// ---- Fitting a day to the goal --------------------------------------------------
// On target: calories within 85-115% of the goal and protein at 85% or more,
// for one person (rice included). Off target scores far worse than any repeat,
// so the planner only settles for a repeat-free day that misses when nothing
// within budget lands.
export const GOAL_BAND = { low: 0.85, high: 1.15 } as const;
const OFF_TARGET_WEIGHT = 10;
const CLOSENESS_WEIGHT = 0.3;

type DayNutrition = { calories: number; protein: number };

/** How far a day is from the goal: 0 inside the band, growing outside it
 *  (plus a small pull toward the exact goal). Lower is better. */
export function goalPenalty(totals: DayNutrition, targets: MacroTargets): number {
  const kcal = totals.calories / targets.calories;
  const protein = totals.protein / targets.protein;
  const kcalOff = kcal < GOAL_BAND.low ? GOAL_BAND.low - kcal : kcal > GOAL_BAND.high ? kcal - GOAL_BAND.high : 0;
  const proteinOff = protein < GOAL_BAND.low ? GOAL_BAND.low - protein : 0;
  return (kcalOff + proteinOff) * OFF_TARGET_WEIGHT + Math.abs(1 - kcal) * CLOSENESS_WEIGHT;
}

/** A day that misses the goal, and by how much (one person, rounded), or
 *  null when it's on target. `kcal` is negative when short. */
export type GoalGap = { kcal: number; proteinShort: number } | null;
export function dayGoalGap(totals: DayNutrition, targets: MacroTargets | null): GoalGap {
  if (!targets) return null;
  const low = targets.calories * GOAL_BAND.low;
  const high = targets.calories * GOAL_BAND.high;
  const kcal = totals.calories < low ? totals.calories - targets.calories : totals.calories > high ? totals.calories - targets.calories : 0;
  const proteinShort = totals.protein < targets.protein * GOAL_BAND.low ? targets.protein - totals.protein : 0;
  if (kcal === 0 && proteinShort === 0) return null;
  return { kcal: Math.round(kcal), proteinShort: Math.round(proteinShort) };
}

type GenerateInput = {
  pool: PlannerMeal[];
  budget: number;
  servings: number;
  targets: MacroTargets | null;
  from?: Date;
  /** Extra seed: "Regenerate" passes a new one for a different plan from
   *  the same inputs (otherwise the same inputs on the same day give the
   *  same plan). */
  seed?: number;
  /** Days in the plan (PLAN_LENGTHS). */
  length?: number;
  rice?: PlanRice | null;
  /** The meals each day plans, by day (at least one); the three main ones if absent. */
  daySlots?: MealSlot[][];
};

type PickDayInput = {
  bySlot: Record<MealSlot, PlannerMeal[]>;
  /** The meals this day plans. */
  slots: MealSlot[];
  servings: number;
  dayBudget: number;
  targets: MacroTargets | null;
  /** How often each meal is already in the plan (repeats score worse). */
  used: Map<string, number>;
  random: () => number;
  rice: PlanRice | null;
  /** Look for the cheapest day instead (still on goal first), for what a
   *  budget would have to be. */
  cheapest?: boolean;
};

// Per slot, the dishes a day is picked from: enough to find a day that fits
// when there is one, few enough to try every combination on a phone.
const BEST_VALUE = 25;
const CHEAPEST = 10;
const ANY = 20;
// A day off the goal loses to any on it, short of heavy repeats.
const MISS_PENALTY = 6;
const REPEAT_PENALTY = 1.5;
// With merienda there's a fourth list to combine: these keep a day about as
// quick to plan as one without. The snacks are the best value, the cheapest
// and the least repeated ones.
const WITH_MERIENDA = { bestValue: 18, cheapest: 8, any: 12 };
const MERIENDA_LIST = { bestValue: 1, cheapest: 1, any: 2 };
// A snack may cost up to this many times its share of the day's budget, so
// it never crowds out the main meals.
const MERIENDA_COST_ROOM = 2;

// Every combination of the day's meals (one per slot, from a shortlist) is
// tried, merienda included: within budget, then on goal, then least
// repetitive. Random picks
// used to miss days that fit (264 combinations at ₱150 a person hit a 2,050
// kcal goal; 400 random tries found one day in seven).
function pickDay({ bySlot, slots, servings, dayBudget, targets, used, random, rice, cheapest = false }: PickDayInput): PlannedMeal[] | null {
  const merienda = slots.includes("merienda");
  const snackBudget = ((dayBudget * MERIENDA_PART) / slotParts(slots)) * MERIENDA_COST_ROOM;
  const shortlists = slots.map((slot) => {
    const size = !merienda ? { bestValue: BEST_VALUE, cheapest: CHEAPEST, any: ANY } : slot === "merienda" ? MERIENDA_LIST : WITH_MERIENDA;
    const choices = slot === "merienda" ? bySlot[slot].filter((meal) => mealCost(slot, meal, servings, rice) <= snackBudget) : bySlot[slot];
    const all = choices.map((meal) => {
      const cups = riceCupsFor(slot, meal, rice);
      return {
        slot,
        meal,
        cost: mealCost(slot, meal, servings, rice),
        calories: meal.calories + cups * (rice?.cup.calories ?? 0),
        protein: meal.protein + cups * (rice?.cup.protein ?? 0),
        repeat: (used.get(meal.id as string) ?? 0) * REPEAT_PENALTY + random() * 0.4,
        value: 0,
      };
    });
    if (targets) {
      for (const c of all) c.value = (c.calories / targets.calories + c.protein / targets.protein) / Math.max(1, c.cost);
    }
    const chosen = new Set(all.slice().sort((x, y) => y.value - x.value || x.repeat - y.repeat).slice(0, size.bestValue));
    for (const c of all.slice().sort((x, y) => x.cost - y.cost).slice(0, size.cheapest)) chosen.add(c);
    let extra = 0;
    for (const c of all.slice().sort((x, y) => x.repeat - y.repeat)) {
      if (extra >= size.any) break;
      if (!chosen.has(c)) {
        chosen.add(c);
        extra++;
      }
    }
    return [...chosen].sort((x, y) => x.cost - y.cost);
  });
  if (shortlists.some((list) => list.length === 0)) return null;
  // The least the slots after each one can cost, to stop early.
  const restMin = shortlists.map((_, i) => shortlists.slice(i + 1).reduce((sum, list) => sum + list[0].cost, 0));

  type Candidate = (typeof shortlists)[number][number];
  let best: Candidate[] | null = null;
  let bestScore = Infinity;
  const picked: Candidate[] = [];
  const visit = (depth: number, cost: number, calories: number, protein: number, repeat: number) => {
    // The rest can only add to the score: skip what can't win any more.
    if ((cheapest ? cost / servings + repeat * 7 : repeat) >= bestScore) return;
    if (depth === shortlists.length) {
      let score = repeat;
      if (targets) {
        score += goalPenalty({ calories, protein }, targets);
        if (dayGoalGap({ calories, protein }, targets)) score += MISS_PENALTY;
      }
      // On goal first, then pesos (a repeat weighs about ₱10 a person).
      if (cheapest) score = (score - repeat) * 1000 + cost / servings + repeat * 7;
      if (score < bestScore) {
        bestScore = score;
        best = picked.slice();
      }
      return;
    }
    for (const c of shortlists[depth]) {
      const total = cost + c.cost;
      if (total + restMin[depth] > dayBudget) break; // Cheapest first: the rest cost more.
      // No dish twice in one day (a meal tagged for breakfast and lunch,
      // e.g. silog, could otherwise fill both).
      if (picked.some((other) => other.meal.id === c.meal.id)) continue;
      picked.push(c);
      visit(depth + 1, total, calories + c.calories, protein + c.protein, repeat + c.repeat);
      picked.pop();
    }
  };
  visit(0, 0, 0, 0, 0);
  return (best as Candidate[] | null)?.map(({ slot, meal }) => ({ slot, meal })) ?? null;
}

const groupBySlot = (pool: PlannerMeal[]) =>
  Object.fromEntries(SLOTS.map((slot) => [slot, pool.filter((m) => m.slots.includes(slot))])) as Record<MealSlot, PlannerMeal[]>;

// "Regenerate day": a fresh set of meals for one day of an existing plan,
// avoiding the day's current meals and the rest of the week's where it can.
// null when nothing fits.
export function regenerateDay(pool: PlannerMeal[], plan: MealPlan, dayIndex: number): PlannedMeal[] | null {
  const used = new Map<string, number>();
  plan.days.forEach((day, i) =>
    day.meals.forEach(({ meal }) => used.set(meal.id as string, (used.get(meal.id as string) ?? 0) + (i === dayIndex ? 3 : 1))),
  );
  return pickDay({
    bySlot: groupBySlot(pool),
    slots: slotsOf(plan.days[dayIndex]),
    servings: plan.servings,
    dayBudget: dayBudgetOf(plan, plan.days[dayIndex]),
    targets: targetsForMeals(plan.targets, slotsOf(plan.days[dayIndex])),
    used,
    random: Math.random,
    rice: plan.rice ?? null,
  });
}

// Builds a plan of `length` days (5, or 7 for Pro; the main meals, and
// merienda when asked for) within budget: each day may spend a share of it by
// its meals. Keeps each day's best combination: under budget first, then
// (with a macro goal) closest to the calorie and protein targets, and least
// repetitive. Merienda is picked with the rest, so what it costs and has in
// it is counted like any meal's; when no snack fits, the day is planned
// without one (PlanDay.noMerienda) rather than not at all. Returns null when
// no day can be filled within budget.
export function generatePlan({ pool, budget, servings, targets, from = new Date(), seed = 0, length = PLAN_DAYS, rice = null, daySlots }: GenerateInput): MealPlan | null {
  const dates = planDates(from, length);
  const bySlot = groupBySlot(pool);
  const wanted = dates.map((_, i) => inSlotOrder(daySlots?.[i] ?? MAIN_SLOTS));
  if (wanted.some((slots) => slots.length === 0 || slots.some((slot) => slot !== "merienda" && bySlot[slot].length === 0))) return null;

  // The days with their meals, or the index of the first that can't be filled.
  const fill = (slotsByDay: MealSlot[][]): PlanDay[] | number => {
    const parts = slotsByDay.reduce((sum, slots) => sum + slotParts(slots), 0);
    const random = seededRandom(Math.round(budget) * 31 + servings * 7 + startOfDay(from).getTime() / 86400000 + seed);
    const used = new Map<string, number>();
    const days: PlanDay[] = [];
    for (const [i, date] of dates.entries()) {
      const slots = slotsByDay[i];
      const dayBudget = (budget * slotParts(slots)) / parts;
      const meals = pickDay({ bySlot, slots, servings, dayBudget, targets: targetsForMeals(targets, slots), used, random, rice });
      if (!meals) return i;
      for (const { meal } of meals) used.set(meal.id as string, (used.get(meal.id as string) ?? 0) + 1);
      days.push({ date, meals, ...(wanted[i].length > slots.length && { noMerienda: true }) });
    }
    return days;
  };

  let slotsByDay = wanted;
  for (;;) {
    const days = fill(slotsByDay);
    if (typeof days !== "number") return { days, budget, servings, targets, rice };
    if (!slotsByDay.some((slots) => slots.includes("merienda"))) return null;
    // Days planning the same meals fail alike, so they lose merienda
    // together. A day failing on its main meals gets the snacks' budget back.
    const failed = slotsByDay[days];
    const drop = failed.includes("merienda") ? (slots: MealSlot[]) => slots.join() === failed.join() : () => true;
    slotsByDay = slotsByDay.map((slots) => (drop(slots) ? slots.filter((slot) => slot !== "merienda") : slots));
  }
}

/** How many of the plan's days land on `targets` (per person, a day). */
export const daysOnGoal = (plan: MealPlan, targets: MacroTargets) =>
  plan.days.filter((d) => !dayGoalGap(dayTotals(d, plan.servings, plan.rice), targetsForMeals(targets, slotsOf(d)))).length;

// Suggested budgets are rounded up to this.
const BUDGET_STEP = 50;

// The least budget that gets every day planned, and on goal when there is
// one; null when no budget does.
function budgetThatWorks(input: GenerateInput): number | null {
  const { pool, servings, targets, length = PLAN_DAYS, rice = null, daySlots } = input;
  const bySlot = groupBySlot(pool);
  // No snack to plan at all: the budget is for the main meals.
  const slotsByDay = Array.from({ length }, (_, i) =>
    inSlotOrder(daySlots?.[i] ?? MAIN_SLOTS).filter((slot) => slot !== "merienda" || bySlot.merienda.length > 0),
  );
  const used = new Map<string, number>();
  const random = seededRandom(1);
  let perMeal = 0;
  for (const slots of slotsByDay) {
    const meals = pickDay({ bySlot, slots, servings, dayBudget: Infinity, targets: targetsForMeals(targets, slots), used, random, rice, cheapest: true });
    if (!meals) return null;
    for (const { meal } of meals) used.set(meal.id as string, (used.get(meal.id as string) ?? 0) + 1);
    // A day's share of the budget goes by its meals, so the priciest day
    // per meal decides.
    perMeal = Math.max(perMeal, meals.reduce((sum, m) => sum + mealCost(m.slot, m.meal, servings, rice), 0) / slotParts(slots));
  }
  let budget = perMeal * slotsByDay.reduce((sum, slots) => sum + slotParts(slots), 0);
  // The real planner has the last word.
  for (let i = 0; i < 4; i++) {
    const rounded = Math.ceil(budget / BUDGET_STEP) * BUDGET_STEP;
    const plan = generatePlan({ ...input, budget: rounded });
    if (plan && (!targets || daysOnGoal(plan, targets) === plan.days.length)) return rounded;
    budget *= 1.1;
  }
  return null;
}

export type PlanAdvice = {
  /** Days that would hit the goal; null when there'd be no plan at all. */
  onGoal: number | null;
  days: number;
  /** A budget that would fix it, when one would. */
  budget: number | null;
  /** One more cup of rice a meal would fix it on this budget. */
  moreRice: boolean;
};

/** What's wrong with a plan before it's built: no plan on this budget, or
 *  days that would miss the goal. null when it's all fine. */
export function planAdvice(input: GenerateInput, cup: RiceCup): PlanAdvice | null {
  const days = input.length ?? PLAN_DAYS;
  const works = (plan: MealPlan | null) => !!plan && (!input.targets || daysOnGoal(plan, input.targets) === plan.days.length);
  const plan = generatePlan(input);
  if (works(plan)) return null;
  const cups = input.rice?.cups ?? 0;
  const moreRice = !!plan && cups < 2 && works(generatePlan({ ...input, rice: { cup, ...input.rice, cups: (cups + 1) as RiceCups } }));
  const budget = budgetThatWorks(input);
  return {
    onGoal: plan && input.targets ? daysOnGoal(plan, input.targets) : null,
    days,
    budget: budget !== null && budget > input.budget ? budget : null,
    moreRice,
  };
}

// Other meals for a slot (the Swap sheet), cheapest first, excluding the
// day's current pick. Kept to ones that keep the day within budget.
export function swapOptions(pool: PlannerMeal[], plan: MealPlan, dayIndex: number, slot: MealSlot): PlannerMeal[] {
  const day = plan.days[dayIndex];
  const current = day.meals.find((m) => m.slot === slot)?.meal;
  const othersCost = day.meals
    .filter((m) => m.slot !== slot)
    .reduce((sum, m) => sum + mealCost(m.slot, m.meal, plan.servings, plan.rice), 0);
  const dayBudget = dayBudgetOf(plan, day);
  // Not the current pick, nor a dish already in another of the day's slots.
  const inDay = new Set(day.meals.map(({ meal }) => meal.id));
  return pool
    .filter((meal) => meal.slots.includes(slot) && !inDay.has(meal.id))
    .filter((meal) => othersCost + mealCost(slot, meal, plan.servings, plan.rice) <= dayBudget)
    .sort((a, b) => perServing(a) - perServing(b));
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const MONTH_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

// "Today" for the first day, else the short weekday ("Sun").
export const dayLabel = (date: Date, index: number) => (index === 0 ? "Today" : WEEKDAY.format(date));
export const monthDay = (date: Date) => MONTH_DAY.format(date);
export const formatPeso = (n: number) => `₱${Math.round(n).toLocaleString("en-PH")}`;

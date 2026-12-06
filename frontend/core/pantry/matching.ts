// How the catalog's meals match a pantry, as plain functions (no React), so
// the rules are unit tested (frontend/tests/pantryMatching.test.mjs).
//
// Only main ingredients decide whether a meal is a match. Pantry basics
// (role "pantry": salt, garlic, soy sauce, oil) are in nearly every recipe,
// so having them proves nothing: before 2026-12-06 a pantry of basics alone
// matched almost the whole catalog, with meals missing two whole mains
// filed under "Almost".

// Water is in many recipes but isn't something you "have", so it never
// counts toward (or against) a match.
const WATER = /^water$/i;

/** How ready a meal is to cook from the pantry (see matchTier). */
export type MatchTier = "cookNow" | "almost" | "trip";

export type MissingIngredient = { id: string; name: string; main: boolean };

export type PantryMealMatch = {
  mealId: string;
  tier: MatchTier;
  /** What you'd still need (catalog id and name), main ingredients first. */
  missing: MissingIngredient[];
  /** Ingredients of this meal you have / still need (water excluded). */
  have: number;
  need: number;
  /** have / (have + need), 0-100. */
  percent: number;
  /** Main ingredients of this meal you have / it has in all. */
  mainsHave: number;
  mainsTotal: number;
};

/** One meal as getMealIngredientIndex returns it (the fields used here). */
export type IndexedMeal = {
  id: string;
  meal_ingredients: { ingredient_id: string; ingredient: { canonical_name: string | null; role: string | null } | null }[];
};

// "Cook now": every main ingredient, missing at most a couple of basics.
export const COOK_NOW_MAX_MISSING_BASICS = 2;
// "Almost": one main short (or every main but a few basics), and no more
// than this many things to get in all.
export const ALMOST_MAX_MISSING = 3;
// "Need a trip": you have a real start on it: at least this share of its
// mains, or two of them. One onion's worth of a ten-main stew isn't a start.
export const TRIP_MIN_MAIN_SHARE = 1 / 3;
export const TRIP_MIN_MAINS = 2;

export function matchTier(missing: { main: boolean }[]): MatchTier {
  const mainsMissing = missing.filter((m) => m.main).length;
  if (mainsMissing === 0 && missing.length <= COOK_NOW_MAX_MISSING_BASICS) return "cookNow";
  if (mainsMissing <= 1 && missing.length <= ALMOST_MAX_MISSING) return "almost";
  return "trip";
}

/** Every meal that's a real match for the pantry, best first. */
export function matchMeals(index: IndexedMeal[], haveIds: Set<string>, isAvoided: (mealId: string) => boolean = () => false) {
  const results: PantryMealMatch[] = [];
  for (const meal of index) {
    if (isAvoided(meal.id)) continue;
    // One entry per distinct ingredient (a recipe can list one twice).
    const ingredients = new Map<string, MissingIngredient>();
    for (const mi of meal.meal_ingredients) {
      const name = mi.ingredient?.canonical_name ?? "";
      if (WATER.test(name) || ingredients.has(mi.ingredient_id)) continue;
      ingredients.set(mi.ingredient_id, { id: mi.ingredient_id, name, main: mi.ingredient?.role === "main" });
    }
    if (ingredients.size === 0) continue;

    let have = 0;
    let mainsHave = 0;
    let mainsTotal = 0;
    const missing: MissingIngredient[] = [];
    for (const [id, info] of ingredients) {
      if (info.main) mainsTotal++;
      if (haveIds.has(id)) {
        have++;
        if (info.main) mainsHave++;
      } else missing.push(info);
    }

    // A meal of basics only (rare: plain garlic rice) matches on basics;
    // anything else needs at least one of its mains in the pantry.
    if (mainsTotal > 0 ? mainsHave === 0 : have === 0) continue;

    const tier = matchTier(missing);
    if (tier === "trip" && mainsHave < TRIP_MIN_MAINS && mainsHave / mainsTotal < TRIP_MIN_MAIN_SHARE) continue;

    missing.sort((a, b) => Number(b.main) - Number(a.main));
    results.push({
      mealId: meal.id,
      tier,
      missing,
      have,
      need: missing.length,
      percent: Math.round((have / ingredients.size) * 100),
      mainsHave,
      mainsTotal,
    });
  }
  // Closest first: the most of its mains you have, then fewest things to get.
  const mainShare = (r: PantryMealMatch) => (r.mainsTotal ? r.mainsHave / r.mainsTotal : 1);
  results.sort((a, b) => mainShare(b) - mainShare(a) || a.need - b.need || b.have - a.have);
  return results;
}

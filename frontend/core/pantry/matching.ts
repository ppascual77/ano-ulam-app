// How the catalog's meals match a pantry, as plain functions (no React), so
// the rules are unit tested (frontend/tests/pantryMatching.test.mjs).
//
// Three kinds of ingredient (2026-12-06):
// - the protein a dish is built around (beef, chicken, fish...), from the
//   ingredient's category. People pick dinner by it ("I have beef, what can
//   I make?"), so a dish missing its protein is a trip whatever else you
//   have, and dishes with a protein you have come first in every tier.
// - other mains (role "main": vegetables, noodles...).
// - pantry basics (role "pantry": salt, garlic, soy sauce, oil). They're in
//   nearly every recipe, so having them proves nothing: before this a pantry
//   of basics alone matched almost the whole catalog, with meals missing two
//   whole mains filed under "Almost".

// Water is in many recipes but isn't something you "have", so it never
// counts toward (or against) a match.
const WATER = /^water$/i;

/** How ready a meal is to cook from the pantry (see matchTier). */
export type MatchTier = "cookNow" | "almost" | "trip";

/** The proteins By Pantry tells apart (its "Cook with" chips). */
export type ProteinKind = "beef" | "pork" | "chicken" | "fish" | "seafood" | "egg";

export const PROTEIN_KINDS: { kind: ProteinKind; label: string }[] = [
  { kind: "beef", label: "Beef" },
  { kind: "pork", label: "Pork" },
  { kind: "chicken", label: "Chicken" },
  { kind: "fish", label: "Fish" },
  { kind: "seafood", label: "Seafood" },
  { kind: "egg", label: "Egg" },
];

const PROTEIN_BY_CATEGORY: Record<string, ProteinKind> = {
  beef: "beef",
  pork: "pork",
  poultry: "chicken",
  fish: "fish",
  shellfish: "seafood",
  mollusk: "seafood",
  egg: "egg",
};

export function proteinKindOf(category: string | null | undefined): ProteinKind | null {
  return PROTEIN_BY_CATEGORY[category?.trim().toLowerCase() ?? ""] ?? null;
}

// Cuts of one animal (2026-12-06). A specific cut matches only dishes with
// that cut: chicken wings recommend wing dishes, a pork chop never makes
// lechon kawali. A generic item ("Chicken", "Beef") names no cut, so it
// counts for any fresh cut. The "Cook with" chips group by animal either
// way (a Beef chip for beef tapa); they group, they don't widen. Not offal (igado needs liver, and liver shouldn't unlock every chicken
// dish), and not cured, cooked or canned ones (beef tapa is its own meal,
// not kaldereta). Picked out by name, which covers the catalog's names.
// "Cooked" alone doesn't count: the pantry hides it ("Beef, cooked" shows as
// "Beef"), so people pick it meaning beef in general.
const OWN_THING =
  /\b(liver|gizzard|heart|kidney|tongue|tripe|feet|skin|neck|back|backfat|marrow|blood|intestines?|ear|snout|spleen|tail|tapa|tocino|corned|longganisa|chorizo|sausage|bacon|chicharon|lechon|sisig|ham|fried|roasted|canned|dried|smoked)\b/;

/** The group of interchangeable proteins an ingredient belongs to, or null
 *  when only that exact ingredient will do. Seafood is never grouped
 *  (shrimp, squid, crab and mussels aren't swappable); eggs are chicken
 *  eggs, raw or boiled, not salted, duck or quail. */
export function proteinGroupOf(name: string | null | undefined, category: string | null | undefined): ProteinKind | null {
  const kind = proteinKindOf(category);
  if (!kind || kind === "seafood") return null;
  const n = (name ?? "").trim().toLowerCase();
  if (kind === "egg") return /^(chicken )?eggs?\b/.test(n) && !/yolk|salted|duck|quail|balut/.test(n) ? "egg" : null;
  if (kind === "chicken" && /\bduck\b/.test(n)) return null;
  return OWN_THING.test(n) ? null : kind;
}

// The generic items: the animal alone, raw or cooked ("Chicken", "Beef,
// cooked", shown as "Beef"), and raw chicken eggs.
const GENERIC = /^(beef|pork|chicken|fish|(chicken )?eggs?)(, (raw|cooked))?$/;

/** Whether an item names no particular cut (see GENERIC). */
export function isGenericProtein(name: string | null | undefined, category: string | null | undefined): boolean {
  const n = (name ?? "").trim().toLowerCase();
  if (proteinGroupOf(n, category) == null || !GENERIC.test(n)) return false;
  return !/^(chicken )?eggs?, cooked$/.test(n);
}

/** The animals the pantry has a generic item of ("Chicken", "Beef"): those
 *  count for any fresh cut of it. */
export function pantryProteinGroups(items: { name: string | null | undefined; category: string | null | undefined }[]): Set<ProteinKind> {
  const groups = new Set<ProteinKind>();
  for (const item of items) {
    const group = proteinGroupOf(item.name, item.category);
    if (group && isGenericProtein(item.name, item.category)) groups.add(group);
  }
  return groups;
}

export type MissingIngredient = {
  id: string;
  name: string;
  main: boolean;
  /** The dish's protein (see starIds): without it, it's a trip. */
  protein?: boolean;
};

export type PantryMealMatch = {
  mealId: string;
  tier: MatchTier;
  /** What you'd still need (catalog id and name), protein first, then mains. */
  missing: MissingIngredient[];
  /** Ingredients of this meal you have / still need (water excluded). */
  have: number;
  need: number;
  /** have / (have + need), 0-100. */
  percent: number;
  /** Main ingredients of this meal you have / it has in all. */
  mainsHave: number;
  mainsTotal: number;
  /** The proteins this dish is built around (none for a vegetable dish). */
  proteins: ProteinKind[];
  /** Which of them are in your pantry: these dishes come first. */
  yourProteins: ProteinKind[];
  /** A trip listed only because you have its protein (no real start on the
   *  rest): By Pantry shows these as "Got beef? Try these". */
  proteinOnly: boolean;
};

/** One meal as getMealIngredientIndex returns it (the fields used here). */
export type IndexedMeal = {
  id: string;
  meal_ingredients: {
    ingredient_id: string;
    ingredient: { canonical_name: string | null; role: string | null; category?: string | null } | null;
  }[];
};

// "Cook now": every main ingredient, missing at most a couple of basics.
export const COOK_NOW_MAX_MISSING_BASICS = 2;
// "Almost": one main short (never the protein), and no more than this many
// things to get in all.
export const ALMOST_MAX_MISSING = 3;
// "Need a trip": you have a real start on it: at least this share of its
// mains, or two of them. One onion's worth of a ten-main stew isn't a start.
// Having the dish's protein always counts as a start (2026-12-06).
export const TRIP_MIN_MAIN_SHARE = 1 / 3;
export const TRIP_MIN_MAINS = 2;

export function matchTier(missing: { main: boolean; protein?: boolean }[]): MatchTier {
  if (missing.some((m) => m.protein)) return "trip";
  const mainsMissing = missing.filter((m) => m.main).length;
  if (mainsMissing === 0 && missing.length <= COOK_NOW_MAX_MISSING_BASICS) return "cookNow";
  if (mainsMissing <= 1 && missing.length <= ALMOST_MAX_MISSING) return "almost";
  return "trip";
}

/** Every meal that's a real match for the pantry: in each tier, dishes with
 *  a protein you have first, then the closest. haveGroups: the pantry's
 *  generic proteins (pantryProteinGroups): "Chicken" in the pantry counts
 *  for a dish's "Whole chicken"; chicken wings count only for wings. */
export function matchMeals(
  index: IndexedMeal[],
  haveIds: Set<string>,
  isAvoided: (mealId: string) => boolean = () => false,
  haveGroups: Set<ProteinKind> = new Set(),
) {
  const results: PantryMealMatch[] = [];
  for (const meal of index) {
    if (isAvoided(meal.id)) continue;
    // One entry per distinct ingredient (a recipe can list one twice).
    const ingredients = new Map<string, MissingIngredient & { kind: ProteinKind | null; group: ProteinKind | null }>();
    for (const mi of meal.meal_ingredients) {
      const name = mi.ingredient?.canonical_name ?? "";
      if (WATER.test(name) || ingredients.has(mi.ingredient_id)) continue;
      const kind = proteinKindOf(mi.ingredient?.category);
      // A protein is a main whatever its role says (some canned ones were
      // seeded as "pantry").
      ingredients.set(mi.ingredient_id, {
        id: mi.ingredient_id,
        name,
        main: mi.ingredient?.role === "main" || kind != null,
        kind,
        group: proteinGroupOf(name, mi.ingredient?.category),
      });
    }
    if (ingredients.size === 0) continue;
    // In the pantry: that ingredient, or a generic item of its animal.
    const had = (i: { id: string; group: ProteinKind | null }) => haveIds.has(i.id) || (i.group != null && haveGroups.has(i.group));

    // The dish's protein: its meat or seafood; eggs only when there's
    // neither (tortang talong yes, the egg in pork menudo no).
    const all = [...ingredients.values()];
    const meat = all.filter((i) => i.kind && i.kind !== "egg");
    const stars = meat.length ? meat : all.filter((i) => i.kind === "egg");
    for (const s of stars) s.protein = true;
    // A dish with two meats (chicken-pork adobo) still works with either.
    const haveStar = stars.some(had);
    if (haveStar) for (const s of stars) s.protein = false;

    let have = 0;
    let mainsHave = 0;
    let mainsTotal = 0;
    const missing: MissingIngredient[] = [];
    for (const info of all) {
      if (info.main) mainsTotal++;
      if (had(info)) {
        have++;
        if (info.main) mainsHave++;
      } else missing.push({ id: info.id, name: info.name, main: info.main, ...(info.protein ? { protein: true } : {}) });
    }

    // A meal of basics only (rare: plain garlic rice) matches on basics;
    // anything else needs at least one of its mains in the pantry.
    if (mainsTotal > 0 ? mainsHave === 0 : have === 0) continue;

    const tier = matchTier(missing);
    // A trip needs a real start, except when you have the dish's protein:
    // that alone decides dinner ("I have beef, what can I make?"), so it's
    // listed, as a trip, with everything else to get.
    const noRealStart = tier === "trip" && mainsHave < TRIP_MIN_MAINS && mainsHave / mainsTotal < TRIP_MIN_MAIN_SHARE;
    if (noRealStart && !haveStar) continue;

    const proteins = [...new Set(stars.map((s) => s.kind as ProteinKind))];
    const yourProteins = [...new Set(stars.filter(had).map((s) => s.kind as ProteinKind))];
    missing.sort((a, b) => Number(!!b.protein) - Number(!!a.protein) || Number(b.main) - Number(a.main));
    results.push({
      mealId: meal.id,
      tier,
      missing,
      have,
      need: missing.length,
      percent: Math.round((have / ingredients.size) * 100),
      mainsHave,
      mainsTotal,
      proteins,
      yourProteins,
      proteinOnly: noRealStart,
    });
  }
  const mainShare = (r: PantryMealMatch) => (r.mainsTotal ? r.mainsHave / r.mainsTotal : 1);
  results.sort(
    (a, b) =>
      Number(b.yourProteins.length > 0) - Number(a.yourProteins.length > 0) ||
      mainShare(b) - mainShare(a) ||
      a.need - b.need ||
      b.have - a.have,
  );
  return results;
}

/** The proteins in the pantry that some match is built around, most dishes
 *  first: the "Cook with" chips. */
export function pantryProteins(results: PantryMealMatch[]): { kind: ProteinKind; label: string; count: number }[] {
  const counts = new Map<ProteinKind, number>();
  for (const r of results) for (const k of r.yourProteins) counts.set(k, (counts.get(k) ?? 0) + 1);
  return PROTEIN_KINDS.filter((p) => counts.has(p.kind))
    .map((p) => ({ ...p, count: counts.get(p.kind)! }))
    .sort((a, b) => b.count - a.count);
}

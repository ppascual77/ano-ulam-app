// The composer's recipe picker: which recipes a search finds, and in what
// order. No React, so it's unit tested (frontend/tests/recipeSearch.test.mjs).

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Recipes whose name has every typed word (each starting a word of the
 *  name; accents don't matter), the ones starting with it first. */
export function searchRecipes<T extends { name: string }>(recipes: T[], query: string): T[] {
  const typed = wordsOf(query);
  if (typed.length === 0) return [];
  const leads: T[] = [];
  const rest: T[] = [];
  for (const recipe of recipes) {
    const words = wordsOf(recipe.name);
    if (!typed.every((t) => words.some((word) => word.startsWith(t)))) continue;
    (words[0]?.startsWith(typed[0]) ? leads : rest).push(recipe);
  }
  return [...leads, ...rest];
}

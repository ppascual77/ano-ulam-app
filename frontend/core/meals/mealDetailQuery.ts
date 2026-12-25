import { queryOptions } from "@tanstack/react-query";
import { getMeal, type MealWithIngredients } from "@/api/meals";
import { mealRowToMealType } from "./utils/mealAdapter";

// One full meal (ingredients, steps), under one key for every screen that
// opens or reads it: Meal Details, related meals, Cook Mode's resume, the
// plan's grocery list and pantry notes. So a meal is fetched once, not once
// per screen. Pass `enabled` (or a real id) from the caller.
export const mealDetailQuery = (id: string | null | undefined) =>
  queryOptions({
    queryKey: ["meals", "detail", id ?? null] as const,
    queryFn: () => getMeal(id as string),
  });

/** `select` for callers that want the app's meal shape. Module level, so its
 *  identity is stable and the result isn't rebuilt every render. */
export const toFullMeal = (row: MealWithIngredients) => mealRowToMealType(row, row.meal_ingredients);

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getMeal } from "@/api/meals";
import { mealRowToMealType } from "@/frontend/core/meals/utils/mealAdapter";
import { useCookResume } from "../../store/useCookResume";
import { MealDetailSheet } from "./MealDetailSheet";

// A cook timer notification tapped while that meal's details aren't open
// (another screen, or the app was closed): opens the meal's details from
// anywhere, which then open cook mode on the timer's step (useCookResume).
// Rendered once in the root layout.
export function GlobalCookResume() {
  const target = useCookResume((s) => s.global);
  const closeGlobal = useCookResume((s) => s.closeGlobal);
  const query = useQuery({
    queryKey: ["meals", "cook-resume", target?.mealId ?? null],
    queryFn: () => getMeal(target!.mealId),
    enabled: !!target,
  });
  const meal = useMemo(() => (target && query.data ? mealRowToMealType(query.data, query.data.meal_ingredients) : null), [target, query.data]);
  return <MealDetailSheet meal={meal} onClose={closeGlobal} />;
}

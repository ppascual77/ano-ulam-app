import { useRealMeals } from "@/frontend/core/meals/hooks/useRealMeals";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import type { PostRecipe } from "@/api/posts";

// Opens a post's recipe in Meal Details, through the screen's own
// useMealDetail. Starts from the catalog's copy of it (its name and photo
// show at once; the full recipe swaps in), or what the post knows when the
// catalog isn't loaded yet.
export function useOpenPostRecipe(open: (meal: MealType) => void) {
  const { data: catalog } = useRealMeals();
  return (recipe: PostRecipe) =>
    open(
      catalog?.find((meal) => meal.id === recipe.id) ?? {
        id: recipe.id,
        name: recipe.name,
        image_url: recipe.image_url,
        description: "",
        price: "0.00",
        calories: 0,
        protein: 0,
        carbs: 0,
        fats: 0,
      },
    );
}

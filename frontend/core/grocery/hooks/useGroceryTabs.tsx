import { useMemo } from "react";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";
import { usePantry } from "@/frontend/core/pantry/hooks/usePantry";
// The one link into the Meal Planner: the "Meal plan" list shows only when
// the user has built a plan.
import { usePlannerStore } from "@/frontend/features/meal-planner/store/usePlannerStore";
import { useSavedMealPlan } from "@/frontend/features/meal-planner/hooks/useSavedMealPlan";
import type { GroceryListTab } from "../components/FullGroceryListSheet";
import { GroceryMealPicker } from "../components/GroceryMealPicker";
import { usePlanGroceryList } from "./usePlanGroceryList";
import { useSavedGroceryList } from "./useSavedGroceryList";

export type GroceryTabKey = "saved" | "plan";
type KeyedTab = GroceryListTab & { key: GroceryTabKey; loading: boolean };

// The user's grocery lists: saved meals, and the meal plan once there is one
// (Profile's Grocery tab, and the sheet opened from anywhere).
// `defaultTab`: the one to start on. Saved meals, unless only the plan has
// anything to buy for; undefined until that's known.
export function useGroceryTabs() {
  const saved = useSavedGroceryList();
  // Loads the account's saved plan, so its list shows without opening the
  // planner first.
  const { loading: planLoading } = useSavedMealPlan();
  const plan = usePlannerStore((s) => s.plan);
  const isPro = useIsPro();
  const length = plan?.days.length ?? 0;
  const planDays = useMemo(() => (isPro ? Array.from({ length }, (_, i) => i) : [0]), [isPro, length]);
  const planGrocery = usePlanGroceryList(plan, planDays, !!plan);
  const { data: pantry = [] } = usePantry();

  const tabs: KeyedTab[] = [
    {
      key: "saved",
      label: "Saved meals",
      items: saved.items,
      total: saved.total,
      loading: saved.loading,
      emptyText: "Save home-cooked meals and their ingredients will show up here.",
      header: <GroceryMealPicker picker={saved.picker} />,
    },
  ];
  if (plan) {
    tabs.push({
      key: "plan",
      label: "Meal plan",
      items: planGrocery.items,
      total: planGrocery.total,
      loading: planGrocery.loading,
      emptyText: "Your meal plan's ingredients will show up here.",
    });
  }

  let defaultTab: GroceryTabKey | undefined;
  if (saved.items.length > 0) defaultTab = "saved";
  else if (!saved.loading && !planLoading) defaultTab = plan ? "plan" : "saved";

  return { tabs, defaultTab, pantry, planLoading };
}

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { showGlobalToast } from "@/frontend/components/ui/GlobalToast";
import { track } from "@/frontend/core/analytics/analytics";
import { buildGroceryList, type GroceryItem } from "@/frontend/core/grocery/utils/buildGroceryList";
import { mealDetailQuery, toFullMeal } from "@/frontend/core/meals/mealDetailQuery";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { usePantryActions } from "@/frontend/core/pantry/hooks/usePantry";
import { useSavedMealActions } from "@/frontend/core/saved/hooks/useSavedMeals";
import { savedKeys } from "@/frontend/core/saved/queryKeys";
import { savedKeyOf, type SavedMeal } from "@/frontend/core/saved/types";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { useSavedMealPlan } from "@/frontend/features/meal-planner/hooks/useSavedMealPlan";
import { usePlannerStore } from "@/frontend/features/meal-planner/store/usePlannerStore";
import type { MealPlan } from "@/frontend/features/meal-planner/utils/generatePlan";
import { useScanSessionStore } from "../store/useScanSessionStore";
import { changeMessage, scanPantryChange, type ScanPantryChange } from "../utils/scanPantryChange";
import type { ScanRef } from "./useScanRef";

const NONE: ReadonlySet<string> = new Set();

// Saving from a scan: the meal (or the plan) goes where it always goes, and
// the ref items it uses go in the pantry, so the grocery list, which only
// knows the pantry, lists what's really missing. One Undo takes back both.
export function useScanCommit(scan: ScanRef) {
  const queryClient = useQueryClient();
  const userId = useAuth().session?.user.id ?? null;
  const saved = useSavedMealActions();
  const pantryActions = usePantryActions();
  const savedPlan = useSavedMealPlan();
  // A meal that may get saved without us (from its details, or once a guest
  // has signed in): its ref items follow when it is.
  const watching = useRef<{ meal: MealType; need: ReadonlySet<string> } | null>(null);

  const changeFor = (items: GroceryItem[], need: ReadonlySet<string> = NONE) => scanPantryChange(items, scan.pantry, scan.sourceOf, need);
  const fullMeal = async (meal: MealType) => (meal.ingredients?.length || !meal.id ? meal : toFullMeal(await queryClient.fetchQuery(mealDetailQuery(meal.id))));

  // Only what this added comes back out: chicken that was already in the
  // pantry stays there.
  const apply = (change: ScanPantryChange) => {
    pantryActions.removeMany(change.removed.map((p) => p.id));
    pantryActions.addMany(change.added);
    return () => {
      pantryActions.removeMany(change.added.map((p) => p.id));
      pantryActions.addMany(change.removed);
    };
  };

  // Its place in the saved list, once the save has really gone through.
  const entryOf = (meal: MealType) => (queryClient.getQueryData<SavedMeal[]>(savedKeys.list(userId)) ?? []).find((e) => e.meal_catalog_id === savedKeyOf(meal) && !e.saved_id.startsWith("pending-"));

  useEffect(() => {
    const wait = watching.current;
    // The signed-in pantry has to be in first, or this would write over it.
    if (!wait || !userId || !scan.pantryReady || !entryOf(wait.meal)) return;
    watching.current = null;
    void fullMeal(wait.meal).then((full) => apply(changeFor(buildGroceryList([full]), wait.need))).catch(() => {});
  }, [saved.saved, userId, scan.pantryReady]);

  const saveMeal = async (meal: MealType, need: ReadonlySet<string> = NONE) => {
    if (!userId) {
      watching.current = { meal, need };
      void saved.save(meal);
      return;
    }
    watching.current = null;
    let full: MealType;
    try {
      full = await fullMeal(meal);
    } catch {
      showGlobalToast({ message: "Couldn't load this meal. Check your connection and try again.", tone: "error" });
      return;
    }
    const already = !!entryOf(meal);
    // Says why itself on failure (the free limit's sheet included).
    if (!already && (await saved.save(full, undefined, true))) return;
    if (!already) track("meal_saved", {});
    const change = changeFor(buildGroceryList([full]), need);
    track("scan_meal_saved", { to_buy: change.toBuy.length, marked_need: need.size, from_ref: change.fromRef.length });
    const undoPantry = apply(change);
    showGlobalToast({
      tone: "success",
      message: `${already ? "Updated" : "Meal saved"}! ${changeMessage(change)}`,
      action: {
        label: "Undo",
        inSheet: true,
        onPress: () => {
          undoPantry();
          const entry = already ? undefined : entryOf(meal);
          if (entry) void saved.unsave(entry, true);
        },
      },
    });
  };

  /** The whole list into the pantry, when they ask for it (saving a meal
   *  only puts in what that meal uses). */
  const addToPantry = () => {
    const { picks, unknown } = scan.toPantry;
    if (!picks.length) return;
    const ids = picks.map((p) => p.id);
    const session = useScanSessionStore.getState();
    pantryActions.addMany(picks);
    session.change({ pantried: [...session.pantried, ...ids] });
    track("scan_pantry_added", { items: picks.length, not_in_catalog: unknown });
    showGlobalToast({
      tone: "success",
      message: `Added ${picks.length} ${picks.length === 1 ? "item" : "items"} to your pantry.${unknown ? ` ${unknown} ${unknown === 1 ? "isn't" : "aren't"} in our ingredients yet.` : ""}`,
      action: { label: "Undo", onPress: () => takeOut(ids) },
    });
  };
  /** Off the list, so out of the pantry too, if "Add to pantry" put it there. */
  const takeOut = (ids: string[]) => {
    const { pantried, change } = useScanSessionStore.getState();
    const out = ids.filter((id) => pantried.includes(id));
    if (!out.length) return;
    pantryActions.removeMany(out);
    change({ pantried: pantried.filter((id) => !out.includes(id)) });
  };

  /** Keeps the plan as the account's plan (one at a time). `items`: its
   *  whole grocery list. False when it couldn't be saved. */
  const keepPlan = async (plan: MealPlan, items: GroceryItem[], need: ReadonlySet<string>): Promise<boolean> => {
    const before = usePlannerStore.getState();
    const beforeRow = savedPlan.row;
    usePlannerStore.setState({ plan, stage: "plan", budget: String(plan.budget), servings: plan.servings, targets: null, goal: null, riceOthers: null });
    const putBack = () => {
      const { plan, stage, budget, servings, targets, goal, riceOthers } = before;
      usePlannerStore.setState({ plan, stage, budget, servings, targets, goal, riceOthers });
    };
    if (!(await savedPlan.save(plan, null))) {
      putBack();
      showGlobalToast({ message: "Couldn't save your plan. Check your connection.", tone: "error" });
      return false;
    }
    const change = changeFor(items, need);
    const undoPantry = apply(change);
    showGlobalToast({
      tone: "success",
      message: `Your 5 days are set! ${changeMessage(change)}`,
      action: {
        label: "Undo",
        inSheet: true,
        onPress: () => {
          undoPantry();
          putBack();
          void savedPlan.restore(beforeRow).then((ok) => {
            if (!ok) showGlobalToast({ message: "Couldn't undo your plan. Check your connection.", tone: "error" });
          });
        },
      },
    });
    return true;
  };

  return {
    savedFor: saved.savedFor,
    unsave: saved.unsave,
    changeFor,
    saveMeal,
    addToPantry,
    takeOut,
    keepPlan,
    /** Its details are open: if it gets saved there, its ref items follow. */
    watch: (meal: MealType | null) => {
      watching.current = meal && !entryOf(meal) ? { meal, need: NONE } : null;
    },
    /** A plan is running already (keeping one replaces it). */
    currentPlan: usePlannerStore((s) => s.plan),
    planReady: !savedPlan.loading && scan.pantryReady,
  };
}

export type ScanCommit = ReturnType<typeof useScanCommit>;

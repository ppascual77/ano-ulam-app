import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { realMealKeys } from "@/frontend/core/meals/hooks/useRealMeals";
import { savedKeys } from "../queryKeys";
import { listSavedMeals, saveMeal, syncSavedMeal, unsaveMeal, updateSavedServings } from "../savedMeals";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { useIsPro, useProStore } from "@/frontend/core/pro/store/useProStore";
import { SAVED_MEALS_LIMIT, savedKeyOf, savedMealsLimit, type SavedMeal } from "../types";
import { announceRemoved, announceSaveError, announceSaved } from "../store/useSaveFeedbackStore";
import { useLoginGateStore } from "@/frontend/features/auth/store/useLoginGateStore";
import { track } from "@/frontend/core/analytics/analytics";

// Only free accounts ever hit it in practice (Pro's cap is a technical one).
export const SAVED_LIMIT_MESSAGE = `You've reached the free limit of ${SAVED_MEALS_LIMIT} saved meals. Remove one, or go Pro for unlimited.`;
const SAVE_FAILED_MESSAGE = "Couldn't update your saved meals. Please try again.";

// The one saved-meals list every save button reads (MealCard, Discover,
// Meal Details, Profile's Saved tab), so a save anywhere shows everywhere.
// Saved to the account (public.saved_meals); a guest has none: saving opens
// the login sheet (useLoginGateStore), from any screen.
export function useSavedMeals() {
  const userId = useAuth().session?.user.id ?? null;
  return useQuery({
    queryKey: savedKeys.list(userId),
    queryFn: () => (userId ? listSavedMeals() : Promise.resolve([])),
    staleTime: Infinity,
  });
}

// Lookup + actions on the shared list. Save/unsave are optimistic (the
// bookmark flips right away) and revert on failure. Save/unsave feedback
// (the flight to Profile, the dot, the toasts, errors included) is shown
// from here, the same for every caller (see useSaveFeedbackStore), so
// callers don't toast those. Other actions resolve to an error message for
// the caller to toast, or null; save/unsave resolve to one too, for callers
// that track the request.
export function useSavedMealActions() {
  const queryClient = useQueryClient();
  const userId = useAuth().session?.user.id ?? null;
  const { data: saved = [] } = useSavedMeals();

  const byKey = useMemo(() => new Map(saved.map((entry) => [entry.meal_catalog_id, entry])), [saved]);
  const savedFor = useCallback((meal: MealType | null | undefined) => (meal ? byKey.get(savedKeyOf(meal)) : undefined), [byKey]);

  const limit = savedMealsLimit(useIsPro());

  const read = () => queryClient.getQueryData<SavedMeal[]>(savedKeys.list(userId)) ?? [];
  const write = (next: SavedMeal[]) => queryClient.setQueryData(savedKeys.list(userId), next);

  // The catalog's save count (its popularity) is kept by the database; nudge
  // the cached copy so the count under the bookmark moves right away, and
  // the next refetch brings the real number.
  const bumpSaveCount = (meal: MealType, delta: 1 | -1) =>
    queryClient.setQueryData<MealType[]>(realMealKeys.list, (meals) =>
      meals?.map((m) =>
        (meal.id ? m.id === meal.id : savedKeyOf(m) === savedKeyOf(meal))
          ? { ...m, save_count: Math.max((m.save_count ?? 0) + delta, 0) }
          : m,
      ),
    );

  // `quiet`: an Undo putting a meal back, which needs no "saved" feedback.
  const save = async (meal: MealType, servings?: number, quiet = false): Promise<string | null> => {
    // A guest has nowhere to save to: the app-wide login sheet instead,
    // which saves this meal once they've signed in (GlobalLoginGate).
    if (!userId) {
      useLoginGateStore.getState().open("save", meal);
      return null;
    }
    const before = read();
    const key = savedKeyOf(meal);
    if (before.some((entry) => entry.meal_catalog_id === key)) return null;
    if (before.length >= limit) {
      announceSaveError(SAVED_LIMIT_MESSAGE, true);
      return SAVED_LIMIT_MESSAGE;
    }
    // Placeholder entry until the real one comes back.
    const optimistic: SavedMeal = {
      ...meal,
      saved_id: `pending-${key}`,
      meal_catalog_id: key,
      date_saved: new Date().toISOString(),
      serving_size: servings ?? meal.serving_size ?? 1,
      catalog_status: "active",
    };
    write([optimistic, ...before]);
    // On the optimistic flip, so the flight leaves with the bookmark.
    if (!quiet) void announceSaved(meal);
    try {
      const entry = await saveMeal(meal, servings);
      write(read().map((e) => (e.meal_catalog_id === key ? entry : e)));
      bumpSaveCount(meal, 1);
      if (!quiet) track("meal_saved", {});
      return null;
    } catch (error) {
      write(read().filter((e) => e.meal_catalog_id !== key));
      const isLimit = error instanceof Error && error.message === "limit";
      const message = isLimit ? SAVED_LIMIT_MESSAGE : SAVE_FAILED_MESSAGE;
      announceSaveError(message, isLimit);
      return message;
    }
  };

  // `quiet`: the caller says what happened itself (Home's nudge unsaving
  // the meals that got cooked, with one Undo for all of them).
  const unsave = async (entry: SavedMeal, quiet = false): Promise<string | null> => {
    const before = read();
    write(before.filter((e) => e.saved_id !== entry.saved_id));
    try {
      await unsaveMeal(entry.saved_id);
      bumpSaveCount(entry, -1);
      if (!quiet) announceRemoved(entry, () => void save(entry, entry.serving_size, true));
      return null;
    } catch {
      write(before);
      announceSaveError(SAVE_FAILED_MESSAGE, false);
      return SAVE_FAILED_MESSAGE;
    }
  };

  // Save or unsave, whichever applies.
  const toggle = (meal: MealType) => {
    const entry = savedFor(meal);
    return entry ? unsave(entry) : save(meal);
  };

  // Not optimistic: the caller shows "Updating…" / "Syncing…" meanwhile.
  const updateServings = async (entry: SavedMeal, meal: MealType, servings: number): Promise<string | null> => {
    try {
      const updated = await updateSavedServings(entry.saved_id, meal, servings);
      write(read().map((e) => (e.saved_id === entry.saved_id ? updated : e)));
      return null;
    } catch {
      return "Couldn't update the servings. Please try again.";
    }
  };

  const sync = async (entry: SavedMeal): Promise<string | null> => {
    try {
      const synced = await syncSavedMeal(entry.saved_id);
      write(read().map((e) => (e.saved_id === entry.saved_id ? synced : e)));
      return null;
    } catch {
      return "Couldn't sync this meal. Please try again.";
    }
  };

  return { saved, savedFor, save, unsave, toggle, updateServings, sync };
}

/** Free with more saves than the free limit (Pro ended, IMP-9): everything
 *  stays saved, the SAVED_MEALS_LIMIT newest stay usable, and the older ones
 *  are locked: not on the grocery list, shown locked in Saved. Unsaving a
 *  newer one frees a place, so the next older one unlocks (that's how you
 *  choose). The saved_ids of the locked ones; empty for Pro, or until
 *  RevenueCat has answered (so a subscriber never sees locks flash). */
export function useLockedSaves(): Set<string> {
  const { data: saved = [] } = useSavedMeals();
  const isPro = useIsPro();
  const checked = useProStore((s) => s.checked);
  return useMemo(
    () => (isPro || !checked || saved.length <= SAVED_MEALS_LIMIT ? EMPTY_LOCKS : new Set(saved.slice(SAVED_MEALS_LIMIT).map((e) => e.saved_id))),
    [isPro, checked, saved],
  );
}
const EMPTY_LOCKS = new Set<string>();

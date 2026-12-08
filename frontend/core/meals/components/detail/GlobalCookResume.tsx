import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRootNavigationState } from "expo-router";
import { Linking } from "react-native";
import { getMeal } from "@/api/meals";
import { mealRowToMealType } from "@/frontend/core/meals/utils/mealAdapter";
import { mealIdFromLink, openMealFromLink, useCookResume } from "../../store/useCookResume";
import { MealDetailSheet } from "./MealDetailSheet";

// A cook timer notification tapped while that meal's details aren't open
// (another screen, or the app was closed): opens the meal's details from
// anywhere, which then open cook mode on the timer's step (useCookResume).
// Also opens a shared meal's link (openMealFromLink), without cook mode.
// Rendered once in the root layout. From a cold start the request comes in
// while the app is still starting and switching screens, and iOS quietly
// drops a sheet presented mid-transition: so it opens once navigation is
// ready and a beat later (SETTLE_MS), when the first screen is in place.
const SETTLE_MS = 700;
export function GlobalCookResume() {
  const target = useCookResume((s) => s.global);
  const closeGlobal = useCookResume((s) => s.closeGlobal);
  const navReady = !!useRootNavigationState()?.key;
  // A cold start from a meal link: the link that launched the app. Expo
  // Router's native intent doesn't always see it (Expo Go never passes it),
  // so it's read here too; a meal already opened isn't opened twice.
  useEffect(() => {
    void Linking.getInitialURL()
      .then((url) => {
        const id = url ? mealIdFromLink(url) : null;
        if (id) openMealFromLink(id);
      })
      .catch(() => {});
  }, []);
  const [settled, setSettled] = useState<number | null>(null);
  useEffect(() => {
    if (!target || !navReady) return;
    const timer = setTimeout(() => setSettled(target.at), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [target?.at, navReady]);
  const query = useQuery({
    queryKey: ["meals", "cook-resume", target?.mealId ?? null],
    queryFn: () => getMeal(target!.mealId),
    enabled: !!target,
  });
  const ready = !!target && settled === target.at;
  const meal = useMemo(
    () => (ready && query.data ? mealRowToMealType(query.data, query.data.meal_ingredients) : null),
    [ready, query.data],
  );
  return <MealDetailSheet meal={meal} onClose={closeGlobal} />;
}

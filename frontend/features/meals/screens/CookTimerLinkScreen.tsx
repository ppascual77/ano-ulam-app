import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Screen } from "@/frontend/components/ui";
import { resumeCookStep } from "@/frontend/core/meals/store/useCookResume";

// anoulam://cook-timer?meal=<mealKey>&step=<n>: a tap on the lock-screen timer
// (iOS Live Activity, Android running notification). Not a page: it hands the
// meal and step to the same routing as a tapped "Time's up" (cook mode on
// that step, from wherever the app was) and steps straight back. Opened cold,
// there's nothing to go back to, so Home is under it.
export default function CookTimerLinkScreen() {
  const { meal, step } = useLocalSearchParams<{ meal?: string; step?: string }>();
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/home");
    const n = Number(step);
    if (meal && Number.isInteger(n) && n >= 0) resumeCookStep(meal, n);
  }, [meal, step]);
  return <Screen>{null}</Screen>;
}

import { useEffect } from "react";
import { router } from "expo-router";
import { listenForPushTaps } from "../push";
import { track } from "@/frontend/core/analytics/analytics";
import { openMealFromLink, resumeCookStep } from "@/frontend/core/meals/store/useCookResume";

// Where an admin's own push (Admin > Send Notification) can land.
const ANNOUNCEMENT_ROUTES = {
  home: "/home",
  price_watch: "/price-watch",
  discover: "/discover",
  meal_planner: "/meal-planner",
} as const;

// Where a tapped push lands. A cook timer's alert goes to its step. Price pushes (the Pro daily drop alert, the
// Saturday best buys) open Price Watch; Sunday's new meals open Home; the
// day's community news opens Discover or the recipe; "Your
// recipe is live" just opens the
// app, where the reward celebration plays. Rendered once in the root layout,
// inside the navigator's tree, so it can navigate.
export function PushTapRouter() {
  useEffect(
    () =>
      listenForPushTaps((data) => {
        track("push_opened", { type: typeof data.type === "string" ? data.type : "unknown" });
        if (data.type === "cook_timer" || data.type === "cook_timer_check") {
          // A step timer's "time's up" or its doneness check: back to that
          // step's cook mode, from wherever the app is (see useCookResume).
          if (typeof data.mealKey === "string" && typeof data.step === "number") resumeCookStep(data.mealKey, data.step);
        } else if (data.type === "price_drop" || data.type === "weekly_best_buys") {
          // A beat, so a cold start's navigator is mounted first.
          setTimeout(() => router.navigate("/price-watch"), 300);
        } else if (data.type === "new_meals") {
          // Sunday's new meals: Home, where they show in the lists.
          setTimeout(() => router.navigate("/home"), 300);
        } else if (data.type === "community") {
          // The day's new posts and recipes: one recipe opens itself, else
          // Discover, on Community or Recipes.
          if (typeof data.mealId === "string") openMealFromLink(data.mealId);
          else {
            const tab = data.tab === "recipes" ? "recipes" : "community";
            setTimeout(() => router.navigate({ pathname: "/discover", params: { tab, at: String(Date.now()) } }), 300);
          }
        } else if (data.type === "recipe_submitted") {
          // Admins: a user's recipe is waiting for review.
          setTimeout(() => router.navigate("/review-recipes"), 300);
        } else if (data.type === "post_moderation") {
          // A post of theirs hidden, removed or restored: Profile → Created,
          // where it shows with its label.
          setTimeout(() => router.navigate({ pathname: "/profile", params: { tab: "recipes", at: String(Date.now()) } }), 300);
        } else if (data.type === "announcement") {
          // Written by an admin. A screen this version doesn't know just opens the app.
          const route = ANNOUNCEMENT_ROUTES[data.screen as keyof typeof ANNOUNCEMENT_ROUTES];
          if (route) setTimeout(() => router.navigate(route), 300);
        }
      }),
    [],
  );
  return null;
}

import { mealIdFromLink, openMealFromLink } from "@/frontend/core/meals/store/useCookResume";

// Links the system hands the app, before any screen renders (Expo Router's
// native intent). Only special-cases a shared meal's link:
// anoulam://meal/<id>, from its page on anoulam.app. The meal's details open
// from the app-wide host (openMealFromLink, as a tapped cook timer does):
// with the app already open, over whatever is on screen (no navigation);
// from a cold start, over the app's usual first screen (GlobalCookResume
// also reads a cold start's link, since this isn't always given it). A meal
// link with a bad or cut-off id never lands on "not found": it just opens
// the app. Everything else goes where it was going.
const MEAL_LINK = /(?:^|\/)meal\//i;

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (!MEAL_LINK.test(path)) return path;
  const id = mealIdFromLink(path);
  if (id) openMealFromLink(id);
  return initial ? "/" : null;
}

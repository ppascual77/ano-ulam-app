import { create } from "zustand";
import { useCookTimers } from "./useCookTimers";

// A tapped cook timer notification ("Time's up", "Check the pork") takes the
// cook back to that step, from wherever they are:
//   - that meal's cook mode is open: it goes to the step (useCookTimers' jump)
//   - that meal's details are open (any screen's sheet): it opens cook mode
//     on the step
//   - anywhere else, or a cold start: the app-wide host (GlobalCookResume)
//     opens the meal's details, which then open cook mode on the step
// A request nobody picks up (the meal couldn't load) is dropped after a while.

type Resume = { mealKey: string; step: number; at: number };

type CookResumeState = {
  /** Meals whose details are open now, with cook mode ready to open. */
  openDetails: string[];
  /** Waiting for that meal's details to open cook mode on the step. */
  pending: Resume | null;
  /** For the app-wide host: open this meal's details. */
  global: { mealId: string; at: number } | null;
  registerDetails: (mealKey: string) => () => void;
  /** That meal's details took the request (cook mode is opening). */
  take: () => void;
  closeGlobal: () => void;
};

const GIVE_UP_MS = 15_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const useCookResume = create<CookResumeState>((set, get) => ({
  openDetails: [],
  pending: null,
  global: null,
  registerDetails: (mealKey) => {
    set((s) => ({ openDetails: [...s.openDetails, mealKey] }));
    return () =>
      set((s) => {
        const at = s.openDetails.indexOf(mealKey);
        return at < 0 ? s : { openDetails: [...s.openDetails.slice(0, at), ...s.openDetails.slice(at + 1)] };
      });
  },
  take: () => set({ pending: null }),
  closeGlobal: () => set({ global: null }),
}));

/** A cook timer notification was tapped: back to its step. */
export function resumeCookStep(mealKey: string, step: number) {
  if (useCookTimers.getState().openMeal === mealKey) return useCookTimers.getState().requestJump(mealKey, step);
  const at = Date.now();
  const detailsOpen = useCookResume.getState().openDetails.includes(mealKey);
  useCookResume.setState({
    pending: { mealKey, step, at },
    // Only a meal with an id can be opened from nowhere.
    ...(detailsOpen || !UUID.test(mealKey) ? {} : { global: { mealId: mealKey, at } }),
  });
  setTimeout(() => {
    if (useCookResume.getState().pending?.at === at) useCookResume.setState({ pending: null });
  }, GIVE_UP_MS);
}

/** The meal id in a meal link (anoulam://meal/<id>, or Expo Go's
 *  exp://…/--/meal/<id>), or null. */
export function mealIdFromLink(url: string): string | null {
  const match = /(?:^|\/)meal\/([^/?#]*)/i.exec(url);
  const id = match ? decodeURIComponent(match[1]).trim().toLowerCase() : "";
  return UUID.test(id) ? id : null;
}

/** A meal link (anoulam://meal/<id>, from a shared meal's web page; see
 *  app/+native-intent and GlobalCookResume): open its details from
 *  wherever the app is, with the same app-wide host. The same meal asked
 *  for again within a few seconds (both ways of catching a cold start's
 *  link) only opens once. */
export function openMealFromLink(mealId: string) {
  if (!UUID.test(mealId)) return;
  const current = useCookResume.getState().global;
  if (current?.mealId === mealId && Date.now() - current.at < 5000) return;
  useCookResume.setState({ global: { mealId, at: Date.now() } });
}

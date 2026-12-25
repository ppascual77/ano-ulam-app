import { create } from "zustand";
import { track, type EarnPlace } from "@/frontend/core/analytics/analytics";
import type { EarnProChoice } from "../earnOffer";

type EarnRequest = { choice: EarnProChoice; place: EarnPlace; resume: string | null };

type EarnFlowStore = {
  /** What EarnFlowHost is taking the person to; null: nothing. */
  request: EarnRequest | null;
  /** The celebration's button after a post made this way, naming what they
   *  go back to ("See every match"). */
  resume: string | null;
  finish: (resume?: string | null) => void;
  clearResume: () => void;
};

// Earning Pro from wherever it was offered: the pick closes its prompt,
// then EarnFlowHost signs a guest in and opens the composer (or Add a
// Recipe) over the screen they were on. Event-driven, so a store.
export const useEarnFlowStore = create<EarnFlowStore>((set) => ({
  request: null,
  resume: null,
  finish: (resume = null) => set({ request: null, resume }),
  clearResume: () => set({ resume: null }),
}));

let lastPick: { place: EarnPlace; resume: string | null } = { place: "feature_sheet", resume: null };

/** A reward was tapped in a prompt: logs it, and remembers where, for the
 *  openEarnProChoice that follows once the prompt has closed. */
export function noteEarnPick(choice: EarnProChoice, place: EarnPlace, resume: string | null = null) {
  lastPick = { place, resume };
  track("earn_pro_picked", { choice, place });
}

/** Goes to where the picked reward is earned: a guest signs in first, a food
 *  post opens the composer over the current screen, a recipe opens Add a
 *  Recipe. Call it once the prompt has fully closed. */
export function openEarnProChoice(choice: EarnProChoice) {
  useEarnFlowStore.setState({ request: { choice, ...lastPick }, resume: null });
}

import { create } from "zustand";

// Whether the launch intro (LaunchIntro) is still up. "pending": deciding
// whether to play (it shows the splash meanwhile), "playing", or "done".
// Anything that animates on its own at launch (a page's first-visit intro)
// waits for "done", so it isn't spent unseen under the intro.
export type LaunchIntroPhase = "pending" | "playing" | "done";

export const useLaunchIntroStore = create<{ phase: LaunchIntroPhase }>(() => ({ phase: "pending" }));

export const setLaunchIntroPhase = (phase: LaunchIntroPhase) => useLaunchIntroStore.setState({ phase });

/** True while the launch intro covers the app. */
export const useLaunchIntroShowing = () => useLaunchIntroStore((s) => s.phase !== "done");

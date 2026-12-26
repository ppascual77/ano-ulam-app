import { create } from "zustand";

// Hides the bottom nav (BottomNav) while a full-screen moment covers the
// app, e.g. Home's welcome intro right after onboarding: the nav floats
// over the screen, so it would sit on top of the intro's cover. Whoever
// hides it shows it again (Home, once the welcome intro has finished).
//
// `reelShowing`: Discover is on its dark Recipes reel (not Community), so the
// bar turns to dark glass there. Only read on /discover.
type TabBarState = {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  reelShowing: boolean;
  setReelShowing: (reelShowing: boolean) => void;
};

export const useTabBarStore = create<TabBarState>((set) => ({
  hidden: false,
  setHidden: (hidden) => set({ hidden }),
  reelShowing: true,
  setReelShowing: (reelShowing) => set({ reelShowing }),
}));

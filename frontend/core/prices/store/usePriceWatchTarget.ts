import { create } from "zustand";

// A DA commodity to open in Price Watch once the tab is showing, set by
// "Open in Price Watch" in an ingredient's price trend. Meal Details is its
// own Modal, so it closes first and the tab picks this up after (an event,
// not a fetch, hence a store).
type PriceWatchTarget = {
  commodityId: string | null;
  open: (commodityId: string) => void;
  clear: () => void;
};

export const usePriceWatchTarget = create<PriceWatchTarget>((set) => ({
  commodityId: null,
  open: (commodityId) => set({ commodityId }),
  clear: () => set({ commodityId: null }),
}));

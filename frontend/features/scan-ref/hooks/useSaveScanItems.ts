import { track } from "@/frontend/core/analytics/analytics";
import { usePantryActions } from "@/frontend/core/pantry/hooks/usePantry";
import { useScanSessionStore, type PantryOffer } from "../store/useScanSessionStore";

// A scan's items into the pantry, from the meals screen's line or Home's
// question. Kept track of, so unticking one on the list takes it back out.
export function useSaveScanItems() {
  const pantry = usePantryActions();
  return {
    save: ({ picks, unknown }: PantryOffer, from: "meals" | "home") => {
      const { pantried, change } = useScanSessionStore.getState();
      pantry.addMany(picks);
      change({ pantried: [...pantried, ...picks.map((p) => p.id)] });
      track("scan_pantry_added", { from, items: picks.length, not_in_catalog: unknown });
    },
    /** Also their answer: Home doesn't ask about this list anymore. */
    undo: ({ picks }: PantryOffer) => {
      const ids = picks.map((p) => p.id);
      const { pantried, change } = useScanSessionStore.getState();
      pantry.removeMany(ids);
      change({ pantried: pantried.filter((id) => !ids.includes(id)), askedPantry: true });
    },
  };
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { dayKey } from "@/frontend/core/pantry/store/useNudgeStore";
import type { PantryIngredient } from "@/frontend/core/pantry/types";
import { SAMPLE_PANTRY } from "../mock/sampleScan";

// Today's scan and the changes made to its list, kept on the phone until
// midnight: scans are limited, so closing the screen mustn't cost one.
const STORAGE_KEY = "anoulam.todaysScan";

type Session = {
  /** The day it was taken; null: no scan yet. */
  day: string | null;
  /** Keys of the found items taken off the list. */
  removed: string[];
  /** Added by hand. */
  added: PantryIngredient[];
  /** With an empty pantry, the basics we take as given (labels), minus the
   *  ones they said they don't have. null: not decided yet. */
  basics: string[] | null;
};

type ScanSessionStore = Session & {
  load: () => Promise<void>;
  /** A new photo: a fresh list. */
  begin: () => void;
  change: (patch: Partial<Omit<Session, "day">>) => void;
  decideBasics: (pantryEmpty: boolean) => void;
};

const EMPTY: Session = { day: null, removed: [], added: [], basics: null };

export const useScanSessionStore = create<ScanSessionStore>((set, get) => {
  const update = (patch: Partial<Session>) => {
    set(patch);
    const { day, removed, added, basics } = get();
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ day, removed, added, basics })).catch(() => {});
  };
  return {
    ...EMPTY,
    load: async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        const saved = raw ? (JSON.parse(raw) as Session) : null;
        set(saved?.day === dayKey(new Date()) ? { ...EMPTY, ...saved } : EMPTY);
      } catch {
        // Unreadable: no scan to reopen.
      }
    },
    begin: () => update({ ...EMPTY, day: dayKey(new Date()) }),
    change: update,
    decideBasics: (pantryEmpty) => update({ basics: pantryEmpty ? SAMPLE_PANTRY.map((p) => p.label) : [] }),
  };
});

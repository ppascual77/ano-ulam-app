import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { dayKey } from "@/frontend/core/pantry/store/useNudgeStore";
import type { PantryIngredient } from "@/frontend/core/pantry/types";
import type { RefPhotoItem } from "@/api/refScans";
import { HOME_BASICS } from "../constants/homeItems";
import { mergeFound } from "../utils/scanList";

// Today's scan and the changes made to its list, kept on the phone until
// midnight: scans are limited, so closing the screen mustn't cost one.
const STORAGE_KEY = "anoulam.todaysScan";

export type FoundItem = {
  key: string;
  /** Empty: food it couldn't name, only describe (`seen`). */
  label: string;
  /** What it saw and where. */
  seen?: string;
  /** The scan wasn't sure: asked about, and left out until they say yes. */
  unsure?: boolean;
  /** Catalog names it counts as. The catalog has a few twins ("eggs" and
   *  "Chicken egg, raw") and recipes use either, so one item covers all. */
  names: string[];
};

export const toFoundItems = (items: RefPhotoItem[]): FoundItem[] =>
  items.map(({ name, seen, sure, catalog }) => ({ key: name.toLowerCase() || `?${seen}`, label: name, seen, unsure: !sure, names: catalog }));

type Session = {
  /** The day it was taken; null: no scan yet. */
  day: string | null;
  /** What the photos showed. */
  found: FoundItem[];
  /** Keys of the found items taken off the list. */
  removed: string[];
  /** Keys of the unsure ones they've answered: right, or named by them. */
  confirmed: string[];
  /** Added by hand. */
  added: PantryIngredient[];
  /** With an empty pantry, the basics we take as given (labels), minus the
   *  ones they said they don't have. null: not decided yet. */
  basics: string[] | null;
  /** Ids "Save to your pantry?" put in: taken off the list, they come back out. */
  pantried: string[];
  /** Home has asked that about this list, or they took it back (Undo). */
  askedPantry: boolean;
};

/** The list's items that aren't in the pantry yet. `unknown`: how many can't go in. */
export type PantryOffer = { picks: PantryIngredient[]; unknown: number };

type ScanSessionStore = Session & {
  /** The photos on this list, while the app stays open: never saved. */
  photos: string[];
  /** What Home asks about once they've left the scan (ScanPantryPrompt). */
  leftWith: PantryOffer | null;
  setLeftWith: (offer: PantryOffer | null) => void;
  load: () => Promise<void>;
  /** A new photo: a fresh list. */
  begin: (found: FoundItem[], photo: string) => void;
  /** Another photo, onto the same list. */
  addPhoto: (found: FoundItem[], photo: string) => void;
  change: (patch: Partial<Omit<Session, "day" | "found">>) => void;
  decideBasics: (pantryEmpty: boolean) => void;
};

const EMPTY: Session = { day: null, found: [], removed: [], confirmed: [], added: [], basics: null, pantried: [], askedPantry: false };

export const useScanSessionStore = create<ScanSessionStore>((set, get) => {
  const update = (patch: Partial<Session>) => {
    set(patch);
    const { day, found, removed, confirmed, added, basics, pantried, askedPantry } = get();
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ day, found, removed, confirmed, added, basics, pantried, askedPantry })).catch(() => {});
  };
  return {
    ...EMPTY,
    photos: [],
    leftWith: null,
    setLeftWith: (leftWith) => set({ leftWith }),
    load: async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        const saved = raw ? (JSON.parse(raw) as Session) : null;
        if (saved?.day === dayKey(new Date())) set({ ...EMPTY, ...saved });
        else set({ ...EMPTY, photos: [] });
      } catch {
        // Unreadable: no scan to reopen.
      }
    },
    begin: (found, photo) => {
      set({ photos: [photo] });
      update({ ...EMPTY, found, day: dayKey(new Date()) });
    },
    addPhoto: (found, photo) => {
      set({ photos: [...get().photos, photo] });
      update({ ...mergeFound(get(), found), day: dayKey(new Date()), askedPantry: false });
    },
    change: update,
    decideBasics: (pantryEmpty) => update({ basics: pantryEmpty ? HOME_BASICS.map((p) => p.label) : [] }),
  };
});

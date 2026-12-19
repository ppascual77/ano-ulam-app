import type { ImageSource } from "expo-image";
import { colors } from "@/frontend/constants/theme";

// Each partner's look on its card: their logo and their brand colors (from
// the logo), so the card reads as their ad and not as an AnoUlam screen.
// Kept apart from sponsors.ts so its rules stay plain logic (unit tested
// without images). A partner without an entry here gets no card.
export type SponsorBrand = {
  /** Round logo mark, square PNG (shown in a circle). */
  logo: ImageSource | number;
  /** Card gradient, top left to bottom right. */
  gradient: readonly [string, string, string];
  /** Their accent: name, ring, chips, button. */
  accent: string;
  /** Soft text on the dark card (chip labels). */
  soft: string;
  /** Text on the accent (the button). */
  onAccent: string;
};

export const SPONSOR_BRANDS: Record<string, SponsorBrand> = {
  "macro-eats-manila": {
    logo: require("@/assets/sponsors/macro-eats-manila.png"),
    gradient: [colors.macroEats.DEFAULT, colors.macroEats.mid, colors.macroEats.deep],
    accent: colors.macroEats.gold,
    soft: colors.macroEats.cream,
    onAccent: colors.macroEats.mid,
  },
};

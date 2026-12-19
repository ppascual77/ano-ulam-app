import type { ImageSource } from "expo-image";
import { colors } from "@/frontend/constants/theme";

// Each partner's look on its card. Kept apart from sponsors.ts so its rules
// stay plain logic (unit tested without images). A partner without an entry
// here gets no card.
//
// The card itself is AnoUlam's (white, the app's type and spacing) so it
// reads as part of the app and not as a banner people learn to skip. The
// partner brings three things: their product photo (it does the selling),
// their logo (small, beside their name) and one color, used only on the
// action so the eye lands there.
export type SponsorBrand = {
  /** Wide product photo, 2:1, shown across the card's top. A clean
   *  studio shot of the product reads best (no text baked in). */
  photo: ImageSource | number;
  /** Round logo mark, square PNG (shown in a small circle). */
  logo: ImageSource | number;
  /** Their color: the button (white label on it) and the promo code.
   *  Dark enough for white text and for text on white. */
  accent: string;
};

export const SPONSOR_BRANDS: Record<string, SponsorBrand> = {
  "macro-eats-manila": {
    photo: require("@/assets/sponsors/macro-eats-manila-product.jpg"),
    logo: require("@/assets/sponsors/macro-eats-manila.png"),
    accent: colors.macroEats.DEFAULT,
  },
};

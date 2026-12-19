// Sponsored placements: partner businesses shown in the app for a set run
// of days (Settings > About > Partner with AnoUlam pitches them). Kept in
// code, not the database: there are only a few partners, a change reaches
// store builds with an OTA update, and nobody but the developer edits them.
//
// The rules every placement follows:
// - Labeled "Sponsored", always.
// - Never for Pro: "No ads" is one of Pro's features (proContent.ts).
// - Only while the deal runs (startsOn..endsOn, Manila calendar days). Before
//   a deal is signed, startsOn stays null and only admins see the card, with
//   a "Preview" tag, so it can be screenshotted for the pitch.
// - Only on meals it fits (see `matches`): an ad for chicken breast belongs
//   on a chicken breast recipe, nowhere else.
import type { IngredientType } from "@/frontend/core/meals/mealTypes";

export type SponsorPlacement = "ready_made";

export type Sponsor = {
  /** Stable id for analytics (sponsor_shown / sponsor_tapped). */
  id: string;
  placement: SponsorPlacement;
  /** The business, as they write it. */
  name: string;
  /** The card's one headline, written for the screen it's on: a question
   *  the cook is asking right then ("Too tired to cook this tonight?"). */
  headline: string;
  /** One line under it: what they get. */
  pitch: string;
  /** Where they serve, beside their name ("Metro Manila delivery"). */
  area: string;
  /** Up to three facts in a strip, like the meal's own stat cards. Take
   *  them from the partner's own ads, never guess. */
  stats: { value: string; label: string }[];
  /** A promo code for AnoUlam cooks, so the partner can count orders, and
   *  what it gets them ("10% off"). */
  promo?: { code: string; offer: string };
  /** The button's label ("Pre-order"). */
  cta: string;
  /** Where a tap goes (their order form or Messenger). Empty: not tappable yet. */
  url: string;
  /** First and last day of the run, "YYYY-MM-DD" in Manila. null: not signed yet. */
  startsOn: string | null;
  endsOn: string | null;
  /** Whether the meal's ingredients fit this sponsor. */
  matches: (ingredients: IngredientType[]) => boolean;
};

const CHICKEN_BREAST = /chicken[^,]*breast|breast[^,]*chicken|chicken,.*breast|dibdib/i;

export const SPONSORS: Sponsor[] = [
  {
    id: "macro-eats-manila",
    placement: "ready_made",
    name: "Macro Eats Manila",
    headline: "Too tired to cook this tonight?",
    pitch: "Get the chicken breast ready-made. Sous vide and ready to eat.",
    // From their own ads (Facebook, Jun 2026): 50g protein, 260-280
    // calories, four flavors (Cajun, Salt & Pepper, Garlic, Taco), delivery
    // only in Metro Manila.
    area: "Metro Manila delivery",
    stats: [
      { value: "50g", label: "Protein" },
      { value: "260–280", label: "Calories" },
      { value: "4", label: "Flavors" },
    ],
    promo: undefined, // agreed with them, e.g. { code: "ANOULAM10", offer: "10% off" }
    cta: "Pre-order",
    url: "", // their pre-order form or Messenger link
    startsOn: null,
    endsOn: null,
    matches: (ingredients) =>
      ingredients.some((it) => CHICKEN_BREAST.test(it.name) || (!!it.displayName && CHICKEN_BREAST.test(it.displayName))),
  },
];

/** Today's date in Manila as "YYYY-MM-DD" (the phone's own zone may differ). */
export function manilaDay(now: Date): string {
  // Manila is UTC+8 all year (no daylight saving).
  return new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function isRunning(sponsor: Pick<Sponsor, "startsOn" | "endsOn">, now: Date): boolean {
  if (!sponsor.startsOn) return false;
  const day = manilaDay(now);
  return day >= sponsor.startsOn && (!sponsor.endsOn || day <= sponsor.endsOn);
}

export type SponsorMatch = { sponsor: Sponsor; preview: boolean };

/** The sponsor to show in `placement` on a meal, if any. Running deals
 *  first; an unsigned or ended one only for admins, as a preview. */
export function findSponsor(
  placement: SponsorPlacement,
  ingredients: IngredientType[] | undefined,
  opts: { now: Date; isPro: boolean; isAdmin: boolean; sponsors?: Sponsor[] },
): SponsorMatch | null {
  if (opts.isPro || !ingredients?.length) return null;
  const fitting = (opts.sponsors ?? SPONSORS).filter((s) => s.placement === placement && s.matches(ingredients));
  const live = fitting.find((s) => isRunning(s, opts.now));
  if (live) return { sponsor: live, preview: false };
  if (opts.isAdmin && fitting[0]) return { sponsor: fitting[0], preview: true };
  return null;
}

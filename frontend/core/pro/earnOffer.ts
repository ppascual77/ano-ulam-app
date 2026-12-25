import type { ProRewardProgress } from "@/api/proRewards";
import { POST_REWARD_DAYS, RECIPE_REWARD_DAYS } from "./proContent";

// The rules for offering free Pro (a first photo post, a first approved
// recipe), in one place: every prompt asks useEarnOffer, which feeds this.
// No React here, so frontend/tests/earnOffer.test.mjs can check it.

export type EarnProChoice = "recipe" | "post";

export type EarnOffer = {
  /** Not signed in: they sign in first, then earn. */
  guest: boolean;
  /** The first photo post is still to be claimed. */
  post: boolean;
  /** "in_review": submitted and waiting, so there's nothing more to do. */
  recipe: "open" | "in_review" | "done";
  /** Days still to come: 14, or 7 with one reward left. */
  days: number;
};

/** What free Pro this person can still earn; null: nothing (both earned, or
 *  already paying). A guest can earn everything: it's checked again once
 *  they've signed in. */
export function earnOffer({
  signedIn,
  paysForPro,
  progress,
  recipePending,
}: {
  signedIn: boolean;
  paysForPro: boolean;
  /** undefined while it loads (or for a guest). */
  progress: ProRewardProgress | undefined;
  recipePending: boolean;
}): EarnOffer | null {
  if (paysForPro) return null;
  if (!signedIn) return { guest: true, post: true, recipe: "open", days: POST_REWARD_DAYS + RECIPE_REWARD_DAYS };
  if (!progress) return null;
  const post = !progress.hasPhotoPost;
  const recipe = progress.approvedRecipes > 0 ? "done" : recipePending ? "in_review" : "open";
  if (!post && recipe === "done") return null;
  return { guest: false, post, recipe, days: (post ? POST_REWARD_DAYS : 0) + (recipe === "done" ? 0 : RECIPE_REWARD_DAYS) };
}

/** What to lead with: the food post (Pro starts right away), else the
 *  recipe; null when all that's left is a recipe waiting on review. */
export function leadChoice(offer: EarnOffer | null): EarnProChoice | null {
  if (!offer) return null;
  if (offer.post) return "post";
  return offer.recipe === "open" ? "recipe" : null;
}

/** "Up to 14 days", or "7 days" with one reward left. */
export const daysLabel = (offer: EarnOffer) => (offer.days > POST_REWARD_DAYS ? `Up to ${offer.days} days` : `${offer.days} days`);

/** The one-time splash's words, for whichever reward leads. */
export function splashCopy(offer: EarnOffer) {
  const recipeOnly = leadChoice(offer) === "recipe";
  return {
    pill: `${daysLabel(offer)} of Pro, free`,
    title: recipeOnly ? "Your recipe can earn you Pro" : "Your ulam can earn you Pro",
    body: recipeOnly
      ? `${RECIPE_REWARD_DAYS} days of Pro once your recipe is approved.`
      : "Share what you cook. Get unlimited searches, weekly meal plans and every match, free.",
    button: recipeOnly ? "Add a recipe" : "Share a food post",
  };
}

/** Home's card, after the splash was put off. */
export function homeCardCopy(offer: EarnOffer) {
  const label = daysLabel(offer);
  return {
    title: `Earn ${label.charAt(0).toLowerCase()}${label.slice(1)} of Pro`,
    body: leadChoice(offer) === "recipe" ? "Share your first recipe." : "Share a photo of your ulam to start.",
  };
}

type EarnMoment = {
  offer: EarnOffer | null;
  /** Both the store and the account's earned days have answered. */
  proKnown: boolean;
  isPro: boolean;
  /** The seen list has loaded (phone and account). */
  seenLoaded: boolean;
  splashSeen: boolean;
};

/** Whether the splash is due. `returning`: onboarding wasn't finished in
 *  this launch, so someone brand new sees it on their second visit. */
export const splashDue = ({ offer, proKnown, isPro, seenLoaded, splashSeen, returning }: EarnMoment & { returning: boolean }) =>
  returning && proKnown && !isPro && seenLoaded && !splashSeen && leadChoice(offer) !== null;

/** Whether Home shows the quiet card: after the splash, until it's put away
 *  or a reward is earned. */
export const homeCardDue = ({ offer, proKnown, isPro, seenLoaded, splashSeen, cardSeen }: EarnMoment & { cardSeen: boolean }) =>
  proKnown && !isPro && seenLoaded && splashSeen && !cardSeen && leadChoice(offer) !== null;

/** What a daily limit sheet says under its title. */
export function limitBody({ guest, limit, freeLimit, what }: { guest: boolean; limit: number | null; freeLimit: number; what: string }) {
  if (guest && limit != null && freeLimit > limit) {
    return `Guests get ${limit} ${what} a day. Sign in free for ${freeLimit}, or go Pro for no limit.`;
  }
  return `${guest ? "Guests" : "Free accounts"} get ${limit ?? ""} ${what} a day, and they reset at midnight. Pro has no daily limit.`;
}

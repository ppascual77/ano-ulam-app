import { PostHog } from "posthog-react-native";
import { useAuthStore } from "@/frontend/features/auth/store/useAuthStore";
import { useProStore } from "@/frontend/core/pro/store/useProStore";

// Product analytics (PostHog): the events in docs/analytics.md, plus session
// replay. No personal data: events are tied to the Supabase user id (a random
// id for guests), and every one carries whether the person is Pro and how old
// their account is.
//
// Session replay needs the native @posthog/react-native-plugin (in builds
// made after 2026-11-20) and "Record user sessions" on in the PostHog
// project, which also sets the sampling. Recordings show layout and taps
// only: every piece of text (inputs and plain text alike, so names, posts,
// searches and recipes) and every image is masked, and console logs and
// network requests aren't captured.
//
// Off without EXPO_PUBLIC_POSTHOG_KEY, and in development (so testing
// doesn't skew the numbers) unless EXPO_PUBLIC_POSTHOG_IN_DEV=1.
const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";
const ENABLED = !!KEY && (!__DEV__ || process.env.EXPO_PUBLIC_POSTHOG_IN_DEV === "1");

let client: PostHog | null = null;
function posthog(): PostHog | null {
  if (!ENABLED) return null;
  if (!client) {
    try {
      client = new PostHog(KEY!, {
        host: HOST,
        captureAppLifecycleEvents: false, // app_opened is ours
        enableSessionReplay: true,
        sessionReplayConfig: {
          maskAllTextInputs: true, // all text, not only inputs
          maskAllImages: true,
          maskAllSandboxedViews: true, // iOS system pickers
          captureLog: false,
          captureNetworkTelemetry: false, // request URLs carry search text
        },
        personProfiles: "identified_only",
        disableGeoip: true,
      });
    } catch {
      return null; // never let analytics break the app
    }
  }
  return client;
}

/** Whose scans they are; tryout: earned Pro or the free trial. */
type ScanPlanTier = "free" | "tryout" | "pro";
export type ProSource =
  | "results_wall"
  | "limit_sheet"
  | "saved_limit"
  | "settings"
  | "locked_day"
  | "macro_goal"
  | "micros"
  | "feature"
  | "ad"
  | "other";

/** Where a way to earn Pro free was offered. */
export type EarnPlace =
  | "pro_page"
  | "limit_sheet"
  | "feature_sheet"
  | "ad"
  | "splash"
  | "home_card"
  | "recipe_review"
  | "celebration"
  | "discover"
  | "settings";

type Events = {
  pro_wall_shown: { screen: "browse" | "mood" | "budget" | "pantry" | "see_all"; hidden_count: number };
  limit_sheet_shown: { kind: "search" | "budget" | "pantry" | "saved_meals" | "narration" | "scan" };
  pro_page_opened: { source: ProSource };
  pro_ad_shown: { feature: string };
  // Earning Pro free: offered, picked, put off, and a post made from it.
  earn_pro_shown: { place: EarnPlace };
  earn_pro_picked: { place: EarnPlace; choice: "recipe" | "post" };
  earn_pro_dismissed: { place: "splash" | "home_card" };
  earn_pro_posted: { place: EarnPlace; has_photo: boolean };
  trial_started: { plan: string; source: ProSource };
  purchase_completed: { plan: string; source: ProSource };
  app_opened: Record<string, never>;
  push_permission: { state: "quiet" | "granted" | "denied"; source: "sign_in" | "recipe_submitted" | "settings" | "android_prompt" | "cook_timer" };
  push_opened: { type: string };
  pro_mismatch: { plan: string; status: string; minutes_since_purchase: number; db: "none" | "ended" };
  // Core usage (IMP-17). Counts and on/off only: never what was typed or named.
  search: { has_query: boolean; filter_count: number; result_count: number };
  meal_saved: Record<string, never>;
  // Scan my ref, in order. Counts only: never which ingredients or meals.
  scan_opened: { resumed: boolean };
  scan_sign_in_asked: Record<string, never>;
  scan_taken: { from: "camera" | "library"; found: number; not_sure: number; not_in_catalog: number; unnamed: number; plan: ScanPlanTier; seconds: number };
  scan_failed: { reason: "nothing_found" | "error"; plan: ScanPlanTier; seconds: number };
  scan_limit_hit: { reason: "limit" | "day_limit" | "tries" | "busy"; plan: ScanPlanTier };
  scan_checked: { found: number; removed: number; confirmed: number; skipped: number; added: number; basics_removed: number };
  scan_plan_soon_tapped: Record<string, never>;
  scan_meals_shown: { cook_now: number; almost: number; trip: number };
  scan_meal_opened: { tier: "cookNow" | "almost" | "trip" };
  scan_meal_saved: { to_buy: number; marked_need: number; from_ref: number };
  scan_cook_started: { tier: "cookNow" | "almost" | "trip" };
  plan_built: { days: number; servings: number; goal: boolean; merienda: boolean; regenerate: boolean; found: boolean };
  recipe_submitted: { ingredient_count: number; step_count: number; has_photo: boolean };
  cook_mode_started: { narration: boolean; has_audio: boolean };
  // A step timer started: by a tap, or by hands-free after the step was read.
  cook_timer_started: { auto: boolean; seconds: number };
  grocery_item_ticked: Record<string, never>;
  food_post_created: { has_photo: boolean };
  // Own Profile's tabs: is anyone opening Grocery and Pantry from here?
  profile_tab_viewed: { tab: "saved" | "recipes" | "grocery" | "pantry" | "posts"; via: "tab_bar" | "stats" | "link" };
};

function accountAgeDays(): number | null {
  const created = useAuthStore.getState().session?.user.created_at;
  if (!created) return null;
  return Math.floor((Date.now() - new Date(created).getTime()) / 86_400_000);
}

export function track<E extends keyof Events>(event: E, properties: Events[E]) {
  const ph = posthog();
  if (!ph) return;
  try {
    ph.capture(event, {
      ...properties,
      is_pro: useProStore.getState().isPro,
      signed_in: !!useAuthStore.getState().session,
      account_age_days: accountAgeDays(),
    });
  } catch {
    // Analytics must never break the app.
  }
}

// The Pro page's latest source, so a purchase made from it is credited there.
let lastProSource: ProSource = "other";
export function trackProPageOpened(source: ProSource) {
  lastProSource = source;
  track("pro_page_opened", { source });
}
export const proSourceForPurchase = () => lastProSource;

/** Sign-in (root layout): events from here on belong to this account. */
export function identifyUser(userId: string) {
  try {
    posthog()?.identify(userId);
  } catch {
    // ignore
  }
}

/** Sign-out: a fresh anonymous id, so the next person isn't joined to this account. */
export function resetUser() {
  try {
    posthog()?.reset();
  } catch {
    // ignore
  }
}

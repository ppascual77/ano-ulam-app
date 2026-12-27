# Analytics

What to measure once real users are on the app, and the events that needs. Started 2026-11-08.

**PostHog is in the app** (added 2026-11-14, `posthog-react-native` 4.85.1, the same tool as the
web app): `frontend/core/analytics/analytics.ts` logs exactly the events below, nothing
automatic (no screen views, autocaptured taps or GeoIP); the Pro funnel events and, since
2026-12-02, the core usage events, plus session replay (added 2026-11-20,
see below). It's off until
`EXPO_PUBLIC_POSTHOG_KEY` is set (`.env` and EAS), and off in development unless
`EXPO_PUBLIC_POSTHOG_IN_DEV=1`. `EXPO_PUBLIC_POSTHOG_HOST` defaults to the US cloud
(`https://us.i.posthog.com`; EU projects use `https://eu.i.posthog.com`). Guests keep one
anonymous id across launches; signing in identifies them by the Supabase user id, signing out
starts a new anonymous id. App Store privacy: declare Usage Data → Product Interaction, linked to
the user, not used for tracking. Revenue and subscriptions already
report themselves in RevenueCat's dashboard (trials, conversions, renewals, churn): use that
for money, and the tool below for behaviour. Never log personal data (names, emails, what someone
typed in a search); the Supabase user id is enough to tie events to an account.

**Session replay** (added 2026-11-20) records how people move through the app, on iOS and
Android. It needs the native `@posthog/react-native-plugin` (2.13.1; the older
`posthog-react-native-session-replay` package is deprecated), so only builds made after it was
added record. It also needs "Record user sessions" on in the PostHog project settings, which is
where sampling and the minimum length are set. Recordings show layout and taps only: all text
(inputs and plain text, so names, posts, searches and recipes) and all images are masked, and
console logs and network requests aren't captured. Because nothing personal is visible, App
Privacy stays at Usage Data → Product Interaction (Play: App activity → App interactions). If
text is ever unmasked, names and user content would have to be declared too. The masking and
on/off switch are JS config, so they can change by OTA update; the plugin itself can't.

## Pro: the results wall and limits

The free tier's limits (decided 2026-11-08, see `docs/integration-status.md`, "STUDY: the results
depth cap"): 10 results per result row, Pantry search or See All; 10 meal searches, 3 Suggest by
Budget and 3 Suggest by Pantry a day.

### Questions to answer

1. **Upgrade rate from the "See every match with Pro" card**, compared with the other ways into
   Pro: Settings, locked planner days, the macro goal lock, locked micronutrients, the saved-meals
   limit sheet, the daily limit sheet. Which entry points actually sell Pro?
2. **Do free users who hit the wall come back the next day?** The real test of "not too
   restrictive": compare next-day (and 7-day) return for free users who saw the card or a limit
   sheet against free users who didn't.
3. **First-week churn.** New users who hit limits early tend to churn fastest. If accounts that
   hit a limit in their first week return less than those that didn't, try a softer first week,
   e.g. no caps for a new account's first 7 days.

Also worth knowing: how often free users reach the card at all (if rarely, the cap barely
matters), and, if built, whether a blurred preview of the locked meals lifts taps on the card.

### Events to log

| Event | When | Properties |
| --- | --- | --- |
| `pro_wall_shown` | The "See every match with Pro" card appears (once per wall) | `screen` (browse, mood, budget, pantry, see_all), `hidden_count` |
| `limit_sheet_shown` | A daily limit sheet or the saved-meals limit sheet opens | `kind` (search, budget, pantry, saved_meals, narration, scan: Pro runs out of scans too) |
| `pro_ad_shown` | The Pro ad comes up (20th and 50th tap of the day, see `useProAdStore`) | `feature` (planLength, avoid, goals, alerts, narration, saves, scan, micronutrients, limits) |
| `pro_page_opened` | The Pro page opens | `source` (results_wall, limit_sheet, saved_limit, settings, locked_day, feature, ad, micros, other) |
| `earn_pro_shown` | A way to earn Pro free is on screen (added 2026-12-25; not the "or earn it free" pill, which goes with `pro_wall_shown`) | `place` (pro_page, limit_sheet, feature_sheet, ad, splash, home_card, recipe_review) |
| `earn_pro_picked` | One is tapped | `place` (the above, plus celebration, discover, settings), `choice` (post, recipe) |
| `earn_pro_dismissed` | "Maybe later" or ✕ | `place` (splash, home_card) |
| `earn_pro_posted` | A food post is made from one of them (not from Discover's own prompt) | `place`, `has_photo` (only a photo earns the days) |
| `trial_started` / `purchase_completed` | Apple's purchase goes through | `plan`, `source` (the `pro_page_opened` source it came from) |
| `app_opened` | The app starts or comes to the front | (the common ones below) |
| `push_permission` | Notification permission changes (quiet at sign-in, banners via "Notify me" or Settings, refused) | `state` (quiet, granted, denied), `source` (sign_in, recipe_submitted, settings) |
| `push_opened` | A push is tapped | `type` (recipe_approved, price_drop, weekly_best_buys, new_meals, community, recipe_submitted, announcement: written by an admin in Send Notification) |
| `pro_mismatch` | An alarm, not a metric: RevenueCat says subscribed, but 10+ minutes after the purchase or renewal the database's `users.pro_until` isn't running (once per account per launch, `useProStore`) | `plan`, `status`, `minutes_since_purchase`, `db` (none: never written, ended: not renewed) |

### Core usage (added 2026-12-02, IMP-17)

What people actually do in the app, so retention and the Pro questions above can be read against
real use. Counts and on/off only: no meal names, search text, recipe text or post text.

| Event | When | Properties |
| --- | --- | --- |
| `search` | A Browse search returns (400 ms after typing or a filter change stops, counted like the daily limit) | `has_query`, `filter_count`, `result_count` |
| `meal_saved` | A meal is saved (not an Undo putting one back) | (the common ones below) |
| `plan_built` | The planner builds a plan (Generate or Regenerate) | `days`, `servings`, `goal` (aimed at a nutrition goal), `merienda` (at least one day has a snack), `regenerate`, `found` (false: no plan fit the budget) |
| `recipe_submitted` | Add a Recipe is submitted for review | `ingredient_count`, `step_count`, `has_photo` |
| `cook_mode_started` | Cook mode opens | `narration` (speaker on as it opened), `has_audio` (the meal has narration) |
| `grocery_item_ticked` | A grocery item is ticked as bought (it goes into the pantry) | (the common ones below) |
| `food_post_created` | A new Food Post is shared (not an edit) | `has_photo` |
| `profile_tab_viewed` | Your own Profile switches tab (added 2026-12-06, to learn whether Grocery and Pantry get opened from Profile now that every tab is labelled) | `tab` (saved, recipes, grocery, pantry), `via` (tab_bar, stats: the header's counts, link: a deep link such as the save toast's View) |

### Scan my ref (added 2026-12-27)

A funnel, in the order it happens. Counts only: never which ingredients or meals.

| Event | When | Properties |
| --- | --- | --- |
| `scan_opened` | The scan screen opens | `resumed` (true: back to today's scan, no new photo) |
| `scan_sign_in_asked` | A guest taps the shutter and is asked to sign in | (the common ones) |
| `scan_taken` | A photo was read and food was found | `from` (camera, library), `found`, `not_sure` (items the scan was unsure of), `not_in_catalog` (items no meal can use yet), `unnamed` (seen, but it couldn't tell what), `plan` (free, tryout: earned Pro or the free trial, pro), `seconds` (from the shutter to the list) |
| `scan_failed` | A photo gave no list | `reason` (nothing_found, error), `plan`, `seconds` |
| `limit_sheet_shown` | Out of scans | `kind`: scan |
| `scan_limit_hit` | With it: which limit | `reason` (limit: none left, day_limit: Pro's 10 today, tries: 30 today, busy: the whole app's 2,000), `plan` |
| `scan_checked` | "See what I can cook" on the check screen | `found`, `removed` (wrong finds taken off), `confirmed` (unsure ones they said yes to or named), `skipped` (unsure ones left unanswered, so left out), `added` (missed ones added), `basics_removed` |
| `scan_plan_soon_tapped` | "Plan my week" is tapped while it says Coming soon (who wants it?) | (the common ones) |
| `scan_meals_shown` | The meals show | `cook_now`, `almost`, `trip` (how many of each) |
| `scan_meal_opened` | A meal's sheet opens | `tier` (cookNow, almost, trip) |
| `scan_meal_saved` | A meal is saved from the scan (with `meal_saved`, unless it was already saved) | `to_buy`, `marked_need` (switched to Need by hand), `from_ref` (put in the pantry) |
| `scan_cook_started` | "Start cooking" from the sheet | `tier` |

Questions: do people finish (`scan_taken` → `scan_meals_shown` → saved or cooking)? Is the reading good
enough (`removed` and `added` per `scan_checked`)? Does the free scan sell Pro (`limit_sheet_shown`
kind scan → `trial_started`)? Are 30 a month and 5 for the trial right (`scan_limit_hit` by `plan`), and
what do scans cost (`scan_taken` + `scan_failed`, about ₱0.50 each)?

**The `pro_mismatch` alarm** (added 2026-11-22). The database's limits (saved meals, daily
searches, narration) read `users.pro_until`, which only the `revenuecat-webhook` edge function
writes. If the webhook breaks (a wrong auth secret, the App filter, a failing deploy: BUG-6 and
BUG-7 of the 2026-11-21 test run), a paying user still sees Pro in the app but hits Free limits
from the database. Set up once in PostHog: a Trends insight on `pro_mismatch` (total count,
daily), then Alerts on it, "is above 0", notify by email. When it fires: check the webhook's
recent deliveries in RevenueCat (Integrations → Webhooks) and the edge function logs in Supabase,
fix the cause, then resend the failed events from RevenueCat so `pro_until` catches up.

Push questions: do price pushes bring people back (`push_opened` → `app_opened` sessions), does
the free weekly line lead to `pro_page_opened` (and Pro), and how many quiet users upgrade to
banners. The server already logs every price push sent (`price_alert_log.recipients`).

Each event carries the user id (or an anonymous id for guests), `is_pro`, `signed_in` and
`account_age_days` (null for guests), so the questions above are straight funnels and retention cohorts:

- (1) `pro_page_opened` → `trial_started` / `purchase_completed`, split by `source`.
- (2) Free users with a `pro_wall_shown` or `limit_sheet_shown` on day N: share with an
  `app_opened` on day N+1 (and within 7 days), against free users without one.
- (3) The same, limited to accounts in their first 7 days.

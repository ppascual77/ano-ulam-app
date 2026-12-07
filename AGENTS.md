# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.
On Expo SDK 58 (RN 0.88, React 19.3) since 2026-10-26. Since 2026-11-07 we develop in our own EAS
dev build (`expo-dev-client`, `eas build --profile development --platform ios`, then
`npx expo start --dev-client`): Sign in with Apple and App Store purchases (RevenueCat) only work
there. Adding or upgrading a native package means a new dev build; JS changes just reload.
OTA updates (expo-updates, since 2026-11-15): JS/asset-only changes reach store builds with
`eas update --channel production --environment production --message "..."`, no review.
`runtimeVersion` follows the app version, so an update only reaches builds of the same version.
Anything native (new package, plugin, permission, icon) still needs a new build + review, and
the version in app.json bumped so old builds don't pull JS that expects missing native code
(versions, review rules and the current release plan: `docs/releases.md`). Expo
Go still opens the app (without purchases: RevenueCat isn't started there, see `useProStore`), but it
only runs the one SDK it was built for and auto-updates, so it no longer decides when we upgrade. Check a native
package's iOS dependencies resolve on CocoaPods before upgrading it (react-native-purchases is
pinned to 10.16.0 for that reason).

SDK 58 notes:
- RN's strict TS API is on: type refs as `ViewInstance` / `ScrollViewInstance` /
  `TextInputInstance` (from `react-native`), not `View` / `ScrollView` / `TextInput`. No deep
  imports from `react-native/Libraries/*` or from packages' `build/` folders.
- Image sources are typed `ImageSource | number` from `expo-image` (RN's `ImageSourcePropType`
  no longer fits expo-image's `source` prop).
- gesture-handler is v3. The existing `Gesture.Pan()/Tap()` builder code is v3's legacy API and
  still works; v3's hook API (`usePanGesture` etc.) is the new style but don't mix the two in
  one gesture relation.
- Node must be an even LTS (22.13+, 24.3+) or 26+; odd releases like 25 are unsupported.

# Folder structure

Four top-level trees, kept deliberately separate: `frontend/` (all UI/app code), `api/` (backend
query functions), `supabase/` (Supabase project config/SQL), `lib/` (infrastructure shared by the
other two). This split was made when backend work started (2026-08-23) so the query layer and
Supabase project config don't get tangled with UI code.

- `frontend/` — everything below was a project root before the 2026-08-23 restructure; internal
  conventions are unchanged, only the `frontend/` prefix is new.
  - `app/` — Expo Router routing ONLY. File path = route. Route files re-export their screen from
    `features/*/screens/`, e.g. `frontend/app/index.tsx` is just
    `export { default } from "@/frontend/features/home/screens/HomeScreen";` — no UI/logic lives
    directly in `app/`. Exception: `_layout.tsx` files (providers, fonts, tab bar setup) stay in
    `app/` as-is since there's no feature to colocate them with. The Expo Router app-directory
    root is repointed at `frontend/app` via the `expo-router` config plugin in `app.json`
    (`["expo-router", { "root": "./frontend/app" }]`).
  - `features/<name>/` — one folder per *routable* domain, holds everything needed to render that
    domain's screen(s):
    - `screens/` — the actual screen component(s) that `app/` re-exports
    - `components/` — UI used only within this feature
    - `hooks/` — as needed, e.g. `useAuth.ts` wrapping calls into the top-level `api/<domain>.ts`
      for that feature's backend data. Backend query functions themselves live in `api/`, not
      here — see below.
    - `store/` — as needed, for a Zustand store backing state that's event-driven rather than a
      normal fetch (e.g. `auth/store/useAuthStore.ts` holding the Supabase session, updated via
      `onAuthStateChange` rather than a query). Most features won't need this — reach for
      TanStack Query hooks first; only add a store when the data genuinely isn't request/response.
    Current features: `home/`, `onboarding/`, `auth/`, `browse/`, `discover/`, `meal-planner/`,
    `price-watch/`, `meals/`, `partner/` (Partner with AnoUlam, from Settings > About). Create a new feature folder only when actually building that
    feature — don't pre-scaffold empty ones.
  - `core/<name>/` — a shared *business domain* with no screen of its own, consumed by one or
    more `features/*` screens (e.g. `core/meals/`, used by Home's Recommendations/Community
    Favorites and eventually Discover). Holds everything for that domain in one place — types,
    calculation/rule functions, mock data, `queryKeys.ts` + `hooks/` for backend data (wrapping
    calls into the top-level `api/<domain>.ts`), *and* its presentational components (in a
    `components/` subfolder, e.g. `core/meals/components/MealCard.tsx`) — rather than splitting
    logic and UI into separate top-level trees. If a domain's logic/components are only ever used
    by a single feature, keep them inside that feature instead of creating a `core/` folder for
    it — this is for things actually shared across features.
  - `components/ui/` — generic, app-agnostic primitives (`Screen`, `AppText`, `Button`, `Card`).
    No feature/business logic here. Exported via `components/ui/index.ts` — import as
    `import { Button } from "@/frontend/components/ui"`.
  - `components/navigation/` — app-wide navigation chrome (`BottomNav`) that isn't a generic
    primitive and isn't tied to one business domain, so it doesn't fit `components/ui/` or a
    `core/<name>/`.
  - `tests/` — unit tests for pure logic (`npm run test:unit`, Node's test runner on the
    TypeScript as is; `loader.mjs` resolves `@/` and stubs native modules). Only for logic with
    no React Native UI: scaling, budget matching, the planner, price math, limits.
  - `constants/theme.ts` — raw brand values (hex colors, font names) for contexts that can't take
    a `className` (StatusBar config, splash screen, chart libraries). Keep in sync with the color
    values in `tailwind.config.js` by hand — small enough duplication that a build-time sync
    isn't worth the complexity.
- `api/` — pure Supabase query/mutation functions, one file per domain (`api/meals.ts`,
  `api/auth.ts`, `api/budget.ts`, `api/pantry.ts`). Plain async functions wrapping
  `supabase.from(...)`, importing the client from `@/lib/supabase` and types from
  `@/lib/database.types` — no React or TanStack Query here. Consumed by the `hooks/` in
  `frontend/core/<domain>/` or `frontend/features/<name>/`. Created per-domain as backend work
  reaches it, not pre-scaffolded. Despite the name, this runs **on the device**: it's the
  counterpart of the web app's `ano-ulam-reference/frontend/src/api/*Service.ts`, not of the
  web's `api/` server.
- `supabase/` — Supabase CLI project config: `migrations/*.sql` (versioned schema changes,
  CLI-managed, not dashboard-only), `seed.sql` (dev seed data), `functions/` (Edge Functions,
  see below), `security-tests/` (security tests: `npm run test:db` builds a throwaway PostgreSQL from
  every migration and checks RLS, grants, limits, rewards and pushes per role; a new table or
  security definer function gets its checks in `security-tests/security.test.sh` in the same change).
- `supabase/functions/`: the actual **server side**: small HTTP endpoints Supabase hosts
  (Deno), the counterpart of the web app's `ai/` service and the parts of its Hono `api/` that
  needed secrets. Use one **only** when the code needs a secret key (OpenAI, USDA) or long-running
  work; everything else is a plain `api/<domain>.ts` function hitting `supabase.from(...)`
  directly. Screens/hooks never call an edge function themselves: they go through an `api/*.ts`
  function that calls `invokeEdgeFunction` from `lib/supabase.ts`. Edge functions deploy
  separately from the app (`supabase functions deploy <name>`, or the dashboard's editor) and
  need a redeploy whenever their code changes. Migrations are a separate step (SQL).
- **Scheduled work** runs outside the app: the daily DA price import is a GitHub Actions job
  (`.github/workflows/da-daily-prices.yml`, it fetches DA's PDFs because DA throttles Supabase's
  servers; each run also re-picks every DA-linked ingredient's price and recomputes the meals using them, with the same math as the app from `supabase/functions/_shared/pricing.ts`), and the Price Watch pushes are `pg_cron` jobs in the database (`cron.job`). Push
  notifications are sent from the database too (`pg_net` to Expo's push service, tokens in
  `push_tokens`); the app only asks permission and saves the token (`frontend/core/notifications`). The one
  notification the app schedules itself is a Cook Mode step timer's "time's up" (a local notification,
  `useCookTimers`), kept quiet while its own Cook Mode is open in front, which rings it itself.

  | Web app (`ano-ulam-reference`)        | This repo                 | Runs where |
  | ------------------------------------- | ------------------------- | ---------- |
  | `frontend/src/api/*Service.ts`        | `api/*.ts`                | Device     |
  | `api/` Hono server (DB access)        | none, app queries Supabase directly | n/a |
  | `ai/` service (holds OpenAI key)      | `supabase/functions/*`    | Server     |

  With no server in front of the database, **RLS is the security boundary**. Shared reference
  data (meals, meal_ingredients, ingredients, DA prices, meal images) is admin-only to write
  (`public.is_admin()`, the `app_metadata` role); regular users can only write their own
  pending recipe (`20261109000000_rls_lockdown`). A new table needs its own policies in the
  same migration that creates it.
- `lib/` — infrastructure shared by both `api/` and `frontend/`: `supabase.ts` (the
  `createClient<Database>(...)` instance), `database.types.ts` (generated wholesale by
  `supabase gen types typescript`, regenerated on every schema change), `queryClient.ts` (shared
  TanStack Query client config).
- `plugins/`: local Expo config plugins, listed in `app.json`'s `plugins` (build-time native
  config only, no app code). `withOptionalPortrait.js` marks the portrait screen as an optional
  Android feature, since Play refuses to review a release that requires it. Changing a plugin
  means a new build.
- `modules/`: local Expo native modules (Swift + Kotlin with a JS wrapper), linked
  automatically. `live-timer/` puts cook timers on the lock screen (iOS Live Activity, Android
  running notification); its JS calls do nothing in builds without it, so OTAs stay safe.
  Changing native code means a new build.
- `targets/`: extra iOS targets made at prebuild by `@bacons/apple-targets` (needs
  `ios.appleTeamId` in `app.json`). `live-timer/` is the Live Activity widget (SwiftUI); its
  `LiveTimerAttributes.swift` must match the copy in `modules/live-timer/ios/`. Changing a target
  means a new build. Plan and behavior: `docs/live-activity-plan.md`.
- `@/*` path alias resolves to the project root (see `tsconfig.json`) — prefer
  `@/frontend/features/home/screens/HomeScreen` (or `@/api/meals`, `@/lib/supabase`) over
  relative `../../` imports for anything outside the current file's own folder.

# UI conventions

- Style with NativeWind `className` (Tailwind syntax), not `StyleSheet.create`, to match the
  web app's styling mental model.
- Reach for `components/ui` primitives before writing raw `<View>`/`<Text>`/`<Pressable>` in a
  screen. If a screen needs a new variant, extend the primitive's variant map rather than
  one-off styling inline.
- Every screen's root should be `<Screen>` (handles safe-area insets + base padding), not a
  raw `<View>`.
- Import `Text` and `TextInput` from `@/frontend/components/ui/Text`, never from
  `react-native`. Below the default text size they shrink with the phone like any app; from the
  default up they size text in three fixed levels (Regular at the default, Bigger up to 1.25x,
  Largest above: reading text 1 / 1.15 / 1.3x,
  22-24px headings 1 / 1.1 / 1.15x, 30px+ display never grows), so there are only three layouts to
  check. The size comes from the `text-*` size token or a style `fontSize`; keep `Text.tsx`'s token
  table in step with `tailwind.config.js`.
  Big display text that must fit a narrow phone (360pt wide) also gets
  `numberOfLines={1} adjustsFontSizeToFit`.
- Before creating any new component (in `components/ui` or inside a `features/*/components/`),
  check whether something close enough already exists — in `components/ui` first, then in the
  current feature's own `components/`, then in sibling features if the need looks generic
  enough to belong in `components/ui` instead. If something close exists, ask whether to reuse
  it (extending its variants/props if needed) or whether a separate component is actually
  warranted, rather than creating a new one by default.
- Never invent a color or size value inline. Colors, font sizes, and font weights must come
  from the tokens already defined in `tailwind.config.js` (`primary`, `accent`, `ink`/
  `ink.subtle`/`ink.emphasis`, `text-hero`/`text-heading`/`text-subheading`/`text-body`/
  `text-sub`, `font-inter-*`). If a screen seems to need a color or size that isn't one of
  these tokens, stop and ask whether to add it to `tailwind.config.js` (and
  `constants/theme.ts`) rather than reaching for an arbitrary Tailwind value
  (e.g. `text-[13px]`, `bg-[#123456]`) or a default Tailwind color (e.g. `text-gray-500`).

# Git workflow

- `main` is always deployable/demoable. Always branch out from `main`, never from another
  feature branch.
- Before starting new work, ask what kind of change it is — feat / improvement / fix / chore /
  etc. — and use that to name the branch: `<type>/<short-desc>`, e.g. `feat/onboarding-screen`,
  `fix/font-loading-flash`, `chore/upgrade-expo-sdk`. Don't guess the type silently.
- Solo project, so branching is about keeping diffs reviewable and history legible, not process
  for its own sake.
- Commit messages: short imperative subject line (`add meal suggestion card`, `fix splash
  screen flash on cold start`), no strict conventional-commits prefix required.

# Cook timers on the lock screen: plan

Planned 2026-12-03; built 2026-12-03 on `feat/live-timer` (custom SwiftUI widget, our logo, Android
in the same release). For the 1.2.0 build (a native change: new build, store review).

Where it lives: `targets/live-timer/` (the widget), `modules/live-timer/` (the native module:
Swift + Kotlin, and its JS wrapper), `frontend/core/meals/store/liveTimerSync.ts` (mirrors the
timer store), `frontend/core/meals/utils/liveTimerPayload.ts` (what each meal shows, unit tested),
`frontend/app/cook-timer.tsx` (the tap link).

## Why

People close the app while something simmers. Today the only reminder is the "Time's up"
notification at the end. A live countdown on the lock screen and Dynamic Island (iOS), and a
running countdown notification (Android), keeps the timer in sight without opening the app, and
tapping it lands back in cook mode on that step (the tap routing built on 2026-12-03,
`useCookResume`).

## What the cook sees

One live countdown per meal, for the timer that ends soonest (others count in a small "+1").

| | iPhone lock screen | Dynamic Island | Android |
| --- | --- | --- | --- |
| Running | Meal photo or icon, "Adobo · Step 3", "Chicken", big countdown, progress bar | Compact: timer icon + countdown. Expanded: as the lock screen | Ongoing notification: "Chicken · Step 3", countdown, Pause / Stop |
| Paused | Same, countdown frozen and greyed, "Paused" | Frozen time | Frozen time, Resume / Stop |
| Doneness cue | "Look for: golden" under the countdown, the whole run | Expanded shows it | "Look for: golden" as the text |
| Time's up | "Time's up: chicken" in orange, stays a few minutes | Orange bell | Replaced by the existing "Time's up" alert |
| Tap | Opens cook mode on that step | Same | Same |

Gone when the timer is stopped, extended ends normally, or a few minutes after time's up.
Follows the app's look: white, brand green and orange, Inter where the system allows, no springs.

## How

### iOS: Live Activity (ActivityKit, iOS 16.2+)

- **Library, pick one at the start** (check each against Expo SDK 58 and CocoaPods first, as
  AGENTS.md asks for any native package):
  1. [`expo-live-activity`](https://github.com/software-mansion-labs/expo-live-activity)
     (Software Mansion Labs): a config plugin + ready layout with a countdown (`date` as the end
     time, `timerType` circular or digital on the island). Least native code, less design control.
  2. A custom widget target: `@bacons/apple-targets` to add a SwiftUI widget extension, plus a
     small Expo module to start, update and end the activity. Full control over the layout; Swift
     to write and maintain.
  3. [`react-native-live-activity`](https://github.com/woobottle/react-native-live-activity)
     (woobottle): one JS API for iOS Live Activities and Android live notifications, native iOS
     countdowns. Third party, so check upkeep.
  Lean: start with option 1; move to option 2 only if its layout can't look like our capsule.
- **The countdown is drawn by iOS** (`Text(timerInterval:)` from the end time), so the app never
  updates it every second. Updates only on real changes: start, pause, resume, extra time, check
  time, time's up, stop. That keeps us inside iOS's update budget.
- **Pause:** iOS's live countdown keeps ticking even when told to pause inside a Live Activity, so
  paused shows a fixed "4:32" text instead of the live timer.
- **Time's up while the app is closed:** the app can't update the activity then. The activity is
  given its end time as its "stale date", and the layout shows "Time's up" once it passes, so it
  flips by itself. The existing local notification still rings.
- **Tap:** the widget's link is `anoulam://cook?meal=<mealKey>&step=<n>`; the root layout passes
  it to `resumeCookStep` (already built).
- **Info.plist:** `NSSupportsLiveActivities = YES` (through the config plugin).

### Android: a live countdown notification

- An ongoing notification with the system chronometer counting down to the end time
  (`setUsesChronometer` + `setChronometerCountDown`, Android 7+), so Android draws the countdown,
  same idea as iOS.
- **No Pause / Stop buttons (decided while building):** with the app closed, a button could pause
  the notification but couldn't move the scheduled "Time's up" alert, which would still ring at
  the old time. A tap opens cook mode, where pause and stop keep everything in step.
- `expo-notifications` doesn't expose the chronometer, so it needs a small native Kotlin Expo
  module (or option 3 above, if picked for iOS too). Android 16+ "Live Updates" styling can come
  later.
- Its own channel ("Running timers": silent, low importance), separate from the "Time's up"
  channel that rings.

### Notifications: what stays

The live countdown is the display; it can't make a sound (a Live Activity can't play one, and the
Android ongoing notification is silent on purpose). So:

- **"Time's up" notification: stays.** It's the alarm that calls the cook back to the stove.
- **The quiet "Check the pork" notification: goes** (Patrick's call, 2026-12-03) wherever the
  live countdown shows. The app can't change a Live Activity at the check moment while it's
  closed, so the question doesn't pop up at check time: the countdown shows a steady
  "Look for: no longer pink" line under the time for the whole run (the step's doneness cue).
  Only "Time's up" buzzes. In-app, the check-in card under the timer stays as it is. Builds
  without the live countdown (Live Activities off in Settings, older builds) keep the buzz.
- **Android's ongoing notification is removed at time's up**, so only the "Time's up" alert is
  left (`setTimeoutAfter` to the end time, so it goes even with the app closed).

### Staying in sync

Nothing counts down on its own: the in-app timer, the Live Activity and Android's chronometer all
show "end time minus now" from the same `endAt` in the timer store, drawn from the phone's clock,
so they match to the second. Every change (pause, resume, extra time, stop, "Yes, it's done")
updates `endAt` once in the store, and `liveTimer.ts` pushes it to the live countdown right away.

- **Neither has buttons** (taps open cook mode), so a lock-screen timer never changes a timer on
  its own: nothing to reconcile.

### App side (JS)

- One module, `frontend/core/meals/liveTimer.ts`, called from the timer store
  (`useCookTimers`): `start`, `pause`, `resume`, `addTime`, `finish`, `doneEarly`, `stop`, and the
  timers restored at launch (`restoreTimers`). It picks the soonest timer per meal and starts,
  updates or ends the live activity / notification.
- Does nothing where the native module isn't there (Expo Go, older builds), the same guard as
  `nativeFeatures.ts`, so an OTA can never crash an old build.
- Cook mode's hands-free flow is unchanged; this only mirrors the store.
- Analytics: `live_timer_shown` (platform), `live_timer_opened`.

## Release

1. Native change: new dev build first (`eas build --profile development`), then store builds.
2. Bump the app version to **1.2.0** in `app.json` (runtime follows it, so 1.1.0 builds never get
   JS that expects the module).
3. `npx expo install --check` and `npx expo-doctor` before building (the build 10 crash).
4. App Store review notes: say the Live Activity shows cook timers the user started.
5. No iOS OTA while 1.2.0 is in review.

## Test list (for docs/to-test.md when built)

- Start a timer, lock the phone: countdown on the lock screen and Dynamic Island, right time.
- Pause / resume / +1 min from the banner: the activity follows within a second.
- Two timers: shows the soonest, "+1"; when it ends, the next one takes over.
- Close the app fully mid-timer: the activity keeps counting and flips to "Time's up" by itself.
- Tap the activity from the lock screen, from another app, with the app closed: cook mode on
  that step.
- Live Activities turned off in iOS Settings: nothing breaks, notifications still come.
- Android: ongoing notification counts down; it goes at time's up.
- In sync: the in-app timer, lock screen and Dynamic Island / Android notification show the same
  second, after pause, resume and +1 min.
- The "Time's up" alert still rings with the live countdown showing; no separate check buzz, and
  "Look for: …" shows on a step with a doneness cue. Live Activities off in Settings: the check
  buzz still comes.
- Reduce Motion, large text, a 360pt-wide phone.

## Decisions for Patrick (before starting)

- Library: option 1 (fastest) or option 2 (fully our design)?
- Meal photo on the lock screen, or our icon (photos need downloading into the widget)?
- Android in the same release, or iOS first?

# Releases and OTA updates

How store builds and OTA updates (`eas update`) fit together, and the plan for the
December 2026 release, while iOS and Android sit on different app versions.

## How updates reach phones

- `runtimeVersion` follows the app version (`"policy": "appVersion"` in `app.json`). An update
  published from code at version 1.2.0 only reaches installed builds of version 1.2.0, and the
  same for 1.1.0. One `eas update` never spans two versions.
- An update is JavaScript and assets only. It must run on the native code inside the build it
  reaches: no package, plugin, permission, icon or native module that build doesn't have.
  Before publishing, check the build's commit has every native package the update imports
  (`npx eas-cli build:list` shows each build's commit).
- Publish command: `eas update --channel production --environment production --message "..."`.
  Add `--platform ios` or `--platform android` to send it to one platform only.
  Without a computer: GitHub → Actions → Publish OTA → Run workflow
  (`.github/workflows/publish-ota.yml`), which publishes `main` to the platform you pick.
- **No iOS update for a version while a build of that version is in App Store review.** The
  reviewer's device would pull it and review something other than what was submitted. Updates
  for other versions are fine during a review (they can't reach the reviewer's build), and so are
  Android-only updates.

## Where things stand (2026-12-06)

| Users | Version | Build | Built from |
|---|---|---|---|
| iPhone, App Store | 1.1.0 | 13 | `a00bcb3` (on `main`) |
| iPhone, in review | 1.2.0 | 15 | `6abc1d0` (`feat/live-timer`) |
| Android, Google Play | 1.2.0 | 7 | `6abc1d0` (`feat/live-timer`) |

`main` is still version 1.1.0. `feat/live-timer` (the lock-screen cook timer, 1.2.0) isn't merged
yet: merging it would make every update from `main` a 1.2.0 update, cutting iPhone 1.1.0 users
off until 1.2.0 is approved.

## The release plan: earn-Pro block + Partner pages

Two JavaScript-only changes go out together: `claude/loving-allen-nzmfcl` (the "Or earn Pro free"
block in Pro prompts) and `feat/partner-section` (Partner with AnoUlam). Checked: no native
changes, every package they import is in both the 1.1.0 and 1.2.0 builds, and both merge cleanly
into `main` and `feat/live-timer`.

| Step | What | Reaches | When |
|---|---|---|---|
| 1 | Merge both branches into `main`, publish with `--platform ios` | iPhone 1.1.0 | Now (1.2.0's review isn't affected) |
| 2 | Merge both branches into `feat/live-timer`, publish with `--platform android` | Android 1.2.0 | Now |
| 3 | Publish from `feat/live-timer` with `--platform ios` | iPhone 1.2.0 | After iOS 1.2.0 is approved |
| 4 | Merge `feat/live-timer` into `main` | Back to one branch and one version | After iOS 1.2.0 is approved |

Step 1 is iOS-only on purpose: Android production launched on 1.2.0, so the only Android 1.1.0
installs are leftover closed testers, and they aren't worth an update.

Skipping step 3 would leave iPhone users who upgrade to 1.2.0 without these changes, since the
reviewed build doesn't include them.

## After step 4

- One branch (`main`) at version 1.2.0. Future updates are a single `eas update` from `main` for
  both platforms.
- iPhone users who haven't installed 1.2.0 stay on 1.1.0. They keep everything they have
  (including this release), but no longer get new updates until the App Store updates their app,
  which automatic updates usually do within a week or two.
- The next native change (new package, plugin, permission, icon) means a new build, the version
  in `app.json` bumped to 1.3.0, and a new review, then the same split until it's approved.

## Scan your ref (1.3.0, on `feat/scan-my-ref-mock`)

Needs a new build and review: `expo-camera` is a new native package and the camera permission text
changed. Merging it makes `main` 1.3.0, so from then on updates from `main` only reach 1.3.0 builds.
In this order, before the build goes out:

1. Apply `20261227132844_ref_scans.sql` and `20261227142640_ref_scan_limits.sql`. **Done 2026-12-27.**
2. Deploy `scan-ref` (it uses the `OPENAI_API_KEY` secret that's already there; **done 2026-12-27**) and redeploy
   `revenuecat-webhook --no-verify-jwt`, which now records free trials (**done 2026-12-27**). A trial
   that started before the redeploy counts as paid Pro until RevenueCat's next event for it.
3. **Before releasing (the owner asked to be reminded):** check the OpenAI account's limits, then set
   a monthly budget and an alert there. (The credits ran out on 2026-12-27 and were topped up the same day.) (A scan measured about ₱0.50 on GPT-6.1 Terra, so the 2,000 a day cap is about ₱1,000): the database's daily cap is the first
   stop, this is the second.
4. Privacy, before the build goes to review:
   - anoulam.app/privacy: written on `privacy-ref-scans` in the `ano-ulam` repo. Merge and deploy it.
     It says OpenAI doesn't train on the photos: true unless data sharing is on in the OpenAI
     account (Settings → Data controls → Sharing), so check it's off.
   - App Store Connect → App Privacy → **Photos or Videos**: collected, for App Functionality,
     linked to the user, not used for tracking. (OpenAI can keep a photo up to 30 days, so it counts
     as collected even though we don't store it.)
   - Play Console → Data safety → **Photos**: collected, not processed ephemerally (same reason),
     optional, for App functionality. "Shared": No, as OpenAI only processes it for us; read
     Google's service provider definition on the form before answering.
5. Build, test on both phones (`docs/to-test.md`), submit.

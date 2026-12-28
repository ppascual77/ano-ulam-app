# To test before release

Things built but not fully tested on a device yet, and the checks to run before TestFlight or
the App Store. Tick them off as they pass; add a line under any that fails. Started 2026-11-08.

Test in the dev build (`npx expo start --dev-client`), signed in, with the sandbox tester
(`patrickgbpascual+sandbox2@gmail.com`, renewal rate 3 minutes) unless it says otherwise.
RevenueCat's dashboard hides test data: switch on **Sandbox data** (top right) to see it.

## Floating bottom nav

- [ ] **Frost.** iPhone: photos behind the bar show as soft color through the white. Android:
      near-solid white. Labels stay readable over bright and dark photos.
- [ ] **Discover.** Dark frost on Recipes, white on Community, switching with the tabs and on a swipe.
      View Recipe, "Swipe up for next meal" and the save rail all sit clear above the bar.
- [ ] **Nothing stuck behind it.** Scroll to the very end of Home, Browse, Community, Price Watch, each
      Profile tab and a See all list. Profile's + floats above the bar.
- [ ] **After the welcome intro.** The bar fades in with its frost, not see-through.
- [ ] **Android with three buttons.** The bar sits above the system buttons.
- [ ] **Largest text size.** All five labels stay on one line inside the bar.

## Admin: Send Notification

Needs the `20261225123249_admin_push` migration applied.

- [ ] **Test push.** Profile avatar menu → Send Notification: write a message, "Send a test to me".
      It arrives on your own phone only, and a tap opens the screen picked under Opens.
- [ ] **Everyone is locked until tested.** "Send to everyone" is off until a test of that exact
      message; editing the text turns it off again.
- [ ] **Send to everyone.** Asks once more, then shows the message under Sent with the number of
      phones. The same message again the same day is refused.

## Session replay (PostHog)

- [ ] **Off.** After using a 1.3.0 build for a minute, nothing new appears in PostHog → Replay.

## Pro in the database (webhook)

- [ ] **Purchase reaches the database.** Buy Monthly. Within a few seconds RevenueCat → Integrations
      → Webhooks shows a successful delivery, and `users.pro_until` for your account is about 3
      minutes ahead.
- [ ] **Saved meals past 10 while Pro.** With Pro on, save an 11th and 12th meal: both save.
- [ ] **Daily limits off while Pro.** With Pro on, do more than 10 Browse searches and more than 5
      Suggest by Budget in a day: no limit sheet.
- [ ] **Cancel and expiry reach the database.** Cancel in Apple's screen, let it run out. After
      expiry, `pro_until` is in the past, and saving an 11th meal is refused (Free again).
- [ ] **Restore moves Pro.** Sign in to a second AnoUlam account on the same phone and tap Restore
      purchases: Pro moves to it (RevenueCat "Transfer"), and `pro_until` updates on both accounts.

## Pro rewards

- [ ] **First approved recipe: 7 days.** From a test account, submit a recipe; approve it as admin.
      `pro_rewards` gets one `recipe` row, `users.pro_reward_until` is 7 days out, and the app
      (after reopening Settings) shows **Earned Pro · EARNED**, with Pro features unlocked.
- [ ] **Second approved recipe: nothing.** Approve another from the same account: no new row, the
      date doesn't move.
- [ ] **First photo post: 7 days.** Same account, post a Food Post with a photo: one `photo_post`
      row, `pro_reward_until` moves 7 more days out (stacks on the recipe's days).
- [ ] **Second photo post, and posts without a photo: nothing.**
- [ ] **Earned Pro ends on time.** (Shorten it by hand in the database to a few minutes ahead to
      test.) Pro switches off when it ends; the Earned card goes away.
- [ ] **Earn Pro sheet** shows "Done" for each claimed reward and only the days still to earn.
- [ ] **Reward celebration:** after a first photo post (once the composer closes), and on the next
      app open after a first recipe is approved: dimmed screen, gift medallion pops with rings and a
      haptic, "+7" counts up, "days of Pro", the right line and "Pro is on until …". Shows once per
      reward (not again on reopening). Reduce motion: fades, final number.
- [ ] **First post nudge:** new post, photo reward unclaimed: the accent bar above the toolbar
      ("Add a photo to earn 7 days of Pro", gift wiggles once), Add photo opens the picker, the
      Photo pill is orange; with a photo it turns into "Nice! This post earns you 7 days of Pro"
      (check pops); a GIF/sticker brings the ask back. Not shown when editing, after the reward, or
      to paying subscribers. The bar rides on the keyboard.
- [ ] **Recipe in review screen:** green check medallion, the track filling to "In review" with a
      breathing dot, the "Approval earns you 7 days of Pro" pill only while that reward is open.
- [ ] **Create sheet** (free user): both rows tagged "+7 DAYS PRO" with a line saying what earns
      it; after a first photo post the Food Post tag is gone right away and Pro turns on; after a
      first approved recipe the recipe tag is gone (next time the sheet opens).

## Push notifications (recipe approved)

Needs a new dev build (`expo-notifications` is native) with push set up: answer yes to "Setup Push
Notifications" when `eas build --profile development --platform ios` asks.

- [ ] **Quiet by default:** fresh install (or delete and reinstall), sign in: no prompt, and a
      `push_tokens` row appears. Settings → Notifications shows Push notifications on, "Arriving
      quietly in Notification Center", and "Show as banners with sound" (iOS's prompt). An approval
      push lands in Notification Center without a banner, with iOS's Keep / Turn off choice.
- [ ] **The ask:** submit a recipe as a non-admin account. The review screen shows "Notify me when
      it's live" (also while quiet); tapping it shows iOS's prompt. Allow: the button turns into "We'll notify you when
      it's live" and a row appears in `push_tokens` for that account.
- [ ] **The push, with the reward:** approve that account's first recipe as admin (app in the
      background). "Your recipe is live! 🎉 … You've earned 7 days of Pro!" arrives; tapping it opens
      the app and the reward celebration plays.
- [ ] **Later approvals:** a second approved recipe says "… is now on AnoUlam for everyone to cook."
- [ ] **App open:** approving while the app is open still shows the banner.
- [ ] **Settings → Notifications → Push notifications:** off, approve another: no push. On again: pushes resume. With
      notifications refused in iOS Settings, the toggle shows off and turning it on opens iOS Settings.
- [ ] **Log out:** the phone's `push_tokens` row is gone; another account signing in on the same
      phone gets its own pushes, not the old account's.
- [ ] **Refused:** tapping "Don't Allow" hides the button and never asks again.

## Push notifications (Price Watch)

Sent by the database on a schedule (11:30 and 16:30 PH daily, Saturday 08:00 PH). To trigger one by
hand, ask Claude to run `send_daily_price_alert()` / `send_weekly_best_buys()` (each sends once per
DA day / week; `price_alert_log` records it).

- [ ] **Daily drop alert (Pro):** with Pro on, "🔻 <item> is N% cheaper · Now ₱X/kg, down from ₱Y a
      week ago" arrives; tapping it opens Price Watch, including from a closed app. Free accounts
      get no daily alert.
- [ ] **Not every day:** a day with no drop of 5% or more sends nothing; the same item isn't alerted
      twice within 3 days; the 16:30 run doesn't repeat the 11:30 one.
- [ ] **Weekly best buys (Saturday):** Pro gets "Pork Rind/Skin ₱58/kg less · …" (3 items, pesos);
      Free gets the top item plus "Get alerts the day prices drop with Pro". Tapping opens Price Watch.
- [ ] **Names read well:** meat items say the animal ("Chicken Neck", "Pork Rind/Skin").
- [ ] **Settings → Notifications:** Price drop alerts (PRO badge; locked for Free, opens the Pro
      page titled "Get price drop alerts") and Weekly best buys show under Push notifications while
      it's on; each switch stops its push; Push notifications off stops both.
- [ ] **The Pro section** no longer has the old "Price alerts" row.

## Security lockdown

The RLS lockdown (`20261109000000`) is live since 2026-11-13 (SQL checks passed). On a phone:

- [ ] **Add a Recipe as a regular account:** submit one with a cover photo and 3+ ingredients; it
      shows under Created as in review with its photo; edit it while pending; delete it (photo gone).
- [ ] **Admin screens as the admin account:** Review Recipes approve/reject, Manage Meals edit and
      archive, Manage Ingredients edit, Seed Meal save with a photo, DA Daily Prices manual import.
      Any "permission denied" / "row-level security" error means a missing policy.

- [ ] **Profile edits still work:** bio, Settings toggles (show saved, newsletter), preferences,
      onboarding preferences save, Apple sign-in saving the name.
- [ ] **Can't make yourself Pro:** updating `tier`, `pro_until` or `pro_reward_until` as a signed-in
      user is refused (checked once with SQL on 2026-11-08; recheck after any users migration).

## App Store subscriptions

- [ ] **Free trial offered once.** New sandbox tester (or Reset Eligibility): the Pro page says
      "Start 3-day free trial". After any Pro on the account it says "Subscribe for ₱99.00/month".
- [ ] **Purchase animation:** padlock tugs during Apple's sheet, opens on success, fades away on
      cancel. With Reduce motion: no tugging, lock just opens.
- [ ] **Guest buying:** signed out, tapping Start on the Pro page asks to sign in first, then
      carries on to Apple's sheet.
- [ ] **Plan card states:** Free trial → Active → Cancelled ("Pro until …") → Expired (grey, taps to
      the Pro page, gone after 30 days).
- [ ] **Manage in the App Store** opens Apple's screen; a cancel or plan switch there shows on the
      card when it closes.
- [ ] **Yearly** purchase, and switching Monthly → Yearly in Apple's screen (Yearly is level 1, so
      it starts right away).
- [ ] **Restore purchases** on a fresh install finds an active subscription; with none, says so.
- [ ] **Prices** on the Pro page come from the App Store (₱99.00 / ₱599.00), and in another
      country's currency on a tester set to that region.
- [ ] **Release build (preview/production) has the RevenueCat key**: add
      `EXPO_PUBLIC_REVENUECAT_IOS_KEY` as an EAS environment variable first, or the Pro page
      shows no store prices and buying fails.
- [ ] **TestFlight purchase** (real build, sandbox account): the whole flow again outside the dev
      build.

## Sign-in

- [ ] **Sign in with Apple** on a fresh account: name saved, overlay shows, no glimpse of the old
      screen. Second sign-in: name kept.
- [ ] **Google sign-in** in the dev build (redirect back to the app, not localhost).
- [ ] **Log out** shows the full-screen overlay and lands on Home.
- [ ] **Delete account** (deployed 2026-11-12): with a throwaway account, Settings → Delete account
      removes the user, their recipes and photos, their posts, and signs out to a guest. Try it on an
      account that has a recipe, a food post with a photo and saved meals.

## Meal Planner and Pro locks

- [ ] **Free:** days 2+ locked (orange lock), day actions locked, "Shop the whole week" locked,
      macro goal card locked: each opens the Pro page with its own title.
- [ ] **Macro goal card** (Free): premium accent card, bars fill in, light sweep; Reduce motion
      turns both off.
- [ ] **Grocery buttons:** "Today's grocery list" shows the viewed day ("Grocery list for Wed,
      Nov 12" on another day); the week list shows the whole plan (Pro).
- [ ] **Locked micronutrients** in meal details open the Pro page inside the meal sheet and return
      to the meal when closed.

## Results depth cap (free accounts)

- [ ] **Suggest by Budget:** a group with more than 10 results shows 5, Show More to 10, then the
      "See every match with Pro" card (+N more); See All lists the same 10. Pro sees everything.
- [ ] **Browse:** a category row with more than 10 ends in the Pro card; fewer than 10, no card.
- [ ] **Pantry results:** the first 10 matches straight down the list (Cook now first), then the
      Pro row under the list; a protein chip doesn't unlock more (locked beef dishes stay locked).
- [ ] **The card opens the Pro page** titled "See every match"; searches still count once each.
- [ ] **Blurred peek:** the card shows the next locked meal's photo blurred (carousels: filling the
      card; Pantry and See All: one thumbnail with a lock), readable text on top, nothing about the
      meal legible.

## Home, Profile and Discover polish

- [ ] **Community Favorites** (Home): the 5-tile magazine spread (hero, tall + two small, full-width
      closer), rank numerals, saves pill top right, blocks rise in turn; tapping opens the meal;
      fewer than 5 favorites still lays out.
- [ ] **Profile**: the plan banner shows only while a plan runs today (free: day 1 only) and opens
      the planner on today; the floating + opens Create (glass, no pulse); Created shows
      RECIPES · n and FOOD POSTS · n with post cards; the Profile tab's selected state doesn't touch
      its label.
- [ ] **Profile redesign** (2026-11-13): green textured header behind the clock with a light
      "Profile." and a white Settings circle; its curve crosses the middle of the 92px avatar
      (free and Pro, whose accent ring shows on the green); the clock turns dark and the strip
      white once the white page is under it. Saved · Recipes · Posts count up once and switch tab
      on tap (Posts goes to Created; a new or deleted post updates it). Empty bio shows the dashed
      "Add a bio" chip; editing shows the counter only in the last 10 characters, red when over,
      and a light tap on save. Tab bar: with four tabs only the active one has its label, it widens
      as the pill slides (no bounce); a selection tick on change; content slides 12px from the side
      of the tab picked (fade only with Reduce motion). Scrolled down: the avatar shrinks a little,
      the tabs pin just *below* the status bar with the small avatar + name above them, the + shrinks
      while scrolling down and comes back on scrolling up. Someone else's profile and the official
      one: tabs and mini header match, nothing else broke.
- [ ] **Add Ingredients sheet** (2026-11-13, Home and Profile's Pantry tab): pill search field;
      before typing, Quick add chips (garlic, red onion, egg, white rice, chicken thigh, tomato,
      only the ones not added) and, after removing something, Recently removed. Results show the
      everyday name (no icons), the alias under it when that's what matched ("bawang"
      finds Garlic), no Main/Staple tag; a nonsense search says "No 'x' yet" with the bawang hint.
      Tapping a result or chip: the chip arcs up into the tray's first slot (~0.35s) with a light
      tap, the tray count rolls, the keyboard stays up and the chip is visible above it. With 5+
      items the tray shows the newest 4 and "+N more"; that opens all of them wrapped in a short
      box that scrolls down, with "Show less" (add 20+ to check the search results still fit). Reduce
      motion: no flight, the chip fades in. Footer: "Add N more to see meals" (outline) under 3
      items, then "Show N meals", which closes the sheet and opens the results (counts toward the
      daily limit; the limit sheet shows when out). Removing a chip slides the rest over.
- [ ] **Staples checklist**: grouped under Sauces & oil / Seasonings / Aromatics with Select
      all / none; "Untick what you don't have."; the button reads "Add N staples" and
      changes as you untick (Done when nothing new); ticking eases the box in and draws the check.
- [ ] **Home pantry chips**: no Edit/Done toggle, every chip always has its x and it's easy to
      hit; removing slides the others into place; "+N more" / "Show less" still fold a long tab. Empty pantry: only the
      one "Add ingredients" button (no arrow, no header button); the header button shows once
      something is added, same label.
- [ ] **Discover tabs**: glass capsule over the reel, white glass on Community, thumb slides, the +
      lines up with it and opens Create in one tap; Community posts scroll under the tabs.

## Add a Recipe flow (2026-11-13)

- [ ] **Draft survives:** type a name and two ingredients, then (a) swipe back, (b) background the
      app and kill it within a second of typing. Reopening Add a Recipe asks "Continue your
      <name>?" with "You last worked on it …"; Continue restores everything (same step, photo,
      quantities, steps); Start over gives a blank form; tapping outside the sheet continues. Prices
      on restored lines are today's. A second account on the same phone doesn't see the draft.
- [ ] **✕ with something typed** asks "Save as a draft?": Save draft closes and the draft is there
      next time; Discard closes and it's gone; tapping outside stays on the form. ✕ on an untouched
      form just closes. No stuck overlay after either.
- [ ] **Blocked states:** signed out shows the sign-in prompt (art, Apple/Google buttons) and signing
      in lands on the form; at 5 recipes the limit sheet opens over a blank screen, "See my recipes"
      opens Profile on Created, dismissing it closes the screen.
- [ ] **Four steps:** Details, Ingredients, Steps, Review. Step 1 shows one full-width Next. The bar
      fills as you advance, finished steps show a check and are tappable (also forward when earlier
      steps are complete), the header shows the recipe name once typed. Each step slides 16px in
      from the side you're heading (fade only with Reduce motion), no slide on first open.
- [ ] **Every step opens the same way:** a dotted title and one line ("The basics", "What goes
      in it", "How to cook it", "Ready to share"), the same spacing between blocks on all four.
- [ ] **Details:** cover tile is the meal card's shape (5:3) and the crop matches it; Take photo asks
      for the camera (the custom permission text needs the next dev build), Library opens photos;
      Retake / Change photo once set. Prep time is one row: 15 30 45 60 90 and Custom; Custom turns
      into the minutes box itself (focused, number pad), a preset turns it back; reopening a draft
      with e.g. 25 min shows it in Custom; empty prep on Next turns the row red and shakes it.
      Difficulty (switch) and Servings (stepper, 1 to 10, starts at 4) sit side by side with labels
      above, fitting the smallest iPhone. The name counter appears only from 40 characters, red at
      50. Missing name/description still shake.
- [ ] **Ingredients:** Quick add chips (garlic, onion, soy sauce, vinegar, oil, salt, pepper,
      ginger, tomato, minus what's added) under the empty search. A new line slides in at the
      bottom with a light tap, its Qty box focused and scrolled above the keyboard. The
      Requirements box: a three-part bar filling as each rule is met, "n of 3", and one line naming
      the next thing to do (amber after a failed Next), then "Ready. Price and nutrition are
      counted." The summary above the keyboard: Total cost · Per serving (n) · Calories in three
      equal columns with dividers, labels above, numbers rolling without shifting the columns.
- [ ] **Steps:** soft cards, number in a green circle, 16px text. Return moves to the next step
      (adds one from the last non-empty step, up to 12). Long-press a card to lift it (light tick),
      or drag the grip; long-press inside a step being edited still moves the cursor, not the card.
      Mention "garlic" or "bawang" with garlic in the list: a Garlic tag appears under the step.
- [ ] **Review:** card rises in with a small scale-up (no bounce); View Details opens the full
      preview sheet, ingredients in it open their sheet on top. Submit shows a spinner; on success
      it shrinks into an orange dot and the Submitted screen's medallion pops. Turn off Wi-Fi first:
      an error toast at the top, the button reads "Try again", the draft is still saved.

## Meal details: cook mode and share (2026-11-13, needs a new dev build)

New native packages: `react-native-view-shot`, `expo-sharing`, `expo-keep-awake`. Run
`eas build --profile development --platform ios` before testing share and cook mode.

- [ ] **Rolling numbers:** changing servings rolls the price under the name and the Calories card.
- [ ] **Cook mode:** "Start cooking" beside Steps. Slides up over the meal page (fade with Reduce
      motion), dark status bar, "n / N" and a segment bar, one step per page in large text; swipe or
      Next/Back, a light tick per change; Done on the last closes back to the meal where it was.
      Leave it open 2+ minutes: the screen doesn't dim or lock. Not shown in the Add a Recipe preview.
- [ ] **Share:** share icon on the photo (not on admin screens, unpublished own recipes or the
      recipe preview); spinner while it builds the image, then the share sheet with a 4:5 card: photo,
      name with the orange dot, "₱47 per serving", kcal per serving, prep time, serves N, AnoUlam mark.
      Share to Messages/IG; cancel the share sheet: nothing else happens. Airplane mode with an
      uncached photo: the card still shares after ~2.5s.

## Cook timers on the lock screen (2026-12-03, 1.2.0: needs a new dev build)

Plan: docs/live-activity-plan.md. iPhone with Dynamic Island for the island checks; any Android 8+.

- [ ] **iPhone:** start a timer, lock the phone: the lock screen shows our logo, "Adobo · Step 3",
      the label, a countdown and an orange bar. The Dynamic Island shows a timer icon and the
      countdown; long press for the expanded view.
- [ ] **Same second everywhere:** the in-app timer, lock screen and island match, also after
      pause (grey, frozen), resume and +1 min from the banner.
- [ ] **Two timers in one meal:** the soonest shows, "+1 more timer"; when it ends, the next takes
      over.
- [ ] **Time's up with the app open:** orange "Time's up" on the lock screen for a few minutes,
      then it goes (or at once when the banner is dismissed).
- [ ] **App fully closed mid-timer:** the countdown keeps going and flips to "Time's up" by itself;
      the "Time's up" alert still rings.
- [ ] **Doneness step:** the question shows under the countdown the whole run, and the quiet
      "Check the …" buzz doesn't come. With Live Activities off (Settings > AnoUlam), the buzz
      comes again.
- [ ] **Tap it** (lock screen, island, from another app, app closed): cook mode on that step.
- [ ] **Stopped or "Yes, it's done":** the lock-screen timer goes at once.
- [ ] **Android:** a silent "Running timers" notification counts down (chronometer), the
      question as its text; it goes at the end time, when "Time's up" rings. Tap: cook mode on
      that step. Notifications off: nothing shows, nothing breaks.

## Cook mode narration (2026-11-18, JS only, migration 20261118000000 live)

Every approved meal is narrated (`narrate-meal`, Google TTS, voice en-US-Chirp3-HD-Charon). No new
build: `expo-audio` is already in it.

- [ ] **Speaker button** beside the meal name in cook mode, off (crossed-out speaker) at first.
      Tap: it turns green and the current step is read aloud. Swipe or Next: the old step stops
      and the new one plays. Tap again: it stops. Close cook mode mid-step: the voice stops.
- [ ] **Remembered:** turn it on, close, open another meal's cook mode: it starts reading at once.
- [ ] **Speaker animates:** while a step is spoken, the green speaker's icon morphs into a thin
      white scribbled tangle that keeps re-forming, slowly turns and gently breathes (a different
      tangle each time); while loading, after a step ends, or on Replay's pause it's the volume icon
      again. Reduce motion: always the icon. Speaker off: the crossed-out speaker.
- [ ] **Read-along:** while a step is read, its words start faint and darken left to right, roughly
      with the voice, all dark when it ends. Speaker off: the text is plain dark as before.
- [ ] **Opens at once:** tap Start cooking on a long recipe: cook mode starts sliding up on the
      tap (no pause), with the wave loader where the step goes; the text appears as the slide ends.
- [ ] **Loader while loading:** on opening and on reaching a step (speaker on), Suggest's orange
      rolling wave shows where the text goes. When the voice starts it straightens, squeezes into
      an orange dot, the faint text fades in, and the dot hops up and falls (gravity, no bounce,
      a small squash on landing) onto the end of the first sentence as its orange period. First
      sentence ending in ! or ?, or Reduce motion: the wave straightens and fades instead. Slow connection: after 2.5s the text shows anyway. Replay: no
      loader.
- [ ] **Orange period:** each step's first sentence ends in an orange "." (also with the speaker
      off): on the baseline like a period, not centered like a bullet, at every text size. The
      flying dot lands exactly on it (no jump when the real period takes over).
- [ ] **No leftover fill:** when hands-free moves on, the next step's Next step starts empty (no
      flash of green).
- [ ] **Bordered Next step** while a step is read. When the reading ends, Replay slides in beside
      it (smooth, no bounce) and Next step fills with solid green over 5s (the label turns white as the fill passes), presses itself (dips and comes back) with a light tap when full, then 1s later
      moves on by itself and the next step is read. Last step: Replay + Done, never closes alone.
- [ ] **Replay** reads the step again (words go faint again) and stops the countdown until it ends.
- [ ] **Hands-free** pill beside the speaker (only with the speaker on), on every time cook mode
      opens. Off: no fill, no moving on, Replay and Next step still split. Close and reopen: on.
- [ ] Tapping Next, Back or swiping during the countdown cancels it cleanly (no double jump).
- [ ] 360pt-wide phone and Largest text: the header (close, name, Hands-free, speaker) fits.
- [ ] **Silent switch on:** it still plays (you turned it on). Music playing: it gets quieter
      during a step instead of stopping. The Surprise me slot sound still follows the silent switch.
- [ ] **No narration:** a user-submitted recipe (pending or approved) shows no speaker button.
- [ ] **Steps edited** in Edit Meal: within a minute the new steps play, never the old ones.
- [ ] **Daily limit (free account / guest):** first meal of the day with the speaker on reads as
      usual. Close, reopen the same meal: still reads. A different meal: plain text, no reading, and
      a "Read aloud · PRO" chip where the speaker was; tap it: the narration feature sheet (reel,
      "This is one of N things Pro unlocks. See them all"); Get Pro closes cook mode and opens the
      Pro page. Speaker off at the start: nothing is used until you tap it on. Next day: reads again.
- [ ] **Saved meals (Profile > Saved):** Start cooking on a meal saved before narration reads too
      (its audio is looked up live, only when the steps still match).
- [ ] **Pro changes catch up:** clear earned Pro in the database, background the app, come back:
      it's Free (no Settings visit needed).
- [ ] **Pro:** every meal reads, no lock. The Pro page lists "Cook mode, read aloud: 1 meal a day /
      Every meal".
- [ ] **Settings > Pro features:** a "Cook mode, read aloud" row (PRO badge) after Price drop alerts,
      fading in with the others. Free: a lock, "1 meal a day free…"; tap: the feature sheet with a
      mini cook mode reel (words darken one by one, Next step fills green, presses itself, next
      step), then Unlock Pro opens the Pro page titled "Cook with your hands free". Pro: a switch
      that is the speaker's remembered setting (turn it off here: cook mode opens silent).
- [ ] **Free vs Pro** (Pro page and the unlock screen's list): the "Cook mode, read aloud" row.
- [ ] **Android:** the same on the emulator dev build.

## Pro feature sheets where you run into Pro (2026-11-18)

Each shows the animated feature sheet (reel, what it is, "This is one of N things Pro unlocks.
See them all", Get Pro / Not now) instead of going straight to the Pro page. Free account.

- [ ] **Cook mode:** out of today's narration, the "Read aloud · PRO" chip opens the narration reel.
- [ ] **Meal details:** tap the locked fiber, sugar and sodium section, and the same lock in an
      ingredient's sheet: the new nutrients reel (rows locked, then each % bar fills). Get Pro
      opens the Pro page inside the meal sheet.
- [ ] **Price Watch:** a bell right of "This week's fresh picks" with a small lock: the price
      alerts reel. Pro: a green ringing bell (alerts on) or a crossed-out one (off); a tap toggles
      with a toast; with notifications off it says to turn them on in Settings.
- [ ] **Meal Planner:** tap a locked day (day 2 on): the plan-your-week reel; Get Pro opens the
      Pro page titled for the locked days.
- [ ] **Saved meals cap:** saving past 10 (from a card and from Meal details): the new saves reel
      (counter climbs to 10 / 10, the cap slides away, "and counting", 11, 12...). "Manage saved
      meals" under Not now (not inside Meal details).
- [ ] **See them all** opens the plain Pro page from each.

## Photo uploads and the RLS audit (2026-11-13)

- [x] **Post photos upload as images** (2026-11-13: 294 KB, image/jpeg; buckets are image-only now).
- [ ] **Avatar and recipe cover still upload** under the image-only rule: change your avatar, submit
      a recipe with a cover photo.
- [ ] **Posting state:** a photo post shows "Preparing your photo…" then "Posting…", the form is
      locked and the sheet can't be closed until it's done; a failed post shows the error toast.
- [ ] **Deleting still cleans up:** delete your own pending recipe (its photo folder goes) and a post
      with a photo.
- [ ] **Moderated posts:** a removed post stays visible (labelled) on its author's own profile,
      hidden for everyone else; admin Reported Posts still lists it.

## Security hardening (2026-11-14, migration 20261114010000 live)

Database rules checked live on 2026-11-14 (faked counts reset, outside image/avatar URLs and
`tel:` links refused, `is_pro` closed). These are the app paths that must still work:

- [ ] **Submit a recipe with a cover photo** from a non-admin account: it saves, the photo shows.
      Then as admin, **Approve** it: the price and macros are recalculated (they may change if the
      phone's numbers were off) and it goes live.
- [ ] **Change avatar** and **back to initials**: both save.
- [ ] **Food Post with a photo, a GIF, a sticker, and a link:** each posts; tapping the link opens
      the browser; tapping a link in a caption opens it too.
- [ ] **Google sign-in, browser fallback** (Expo Go, or a build without the native module): signs
      in (now PKCE: the redirect carries a code, not tokens).
- [ ] **/seed-meal still reaches the admin edge functions** (service key gate rewritten): run one
      import, or any step that calls import-meal-from-url / estimate-pack-sizes.
- [ ] **Admin screens' AI tools** (Seed Meal, ingredient grounding) work signed in as admin.

## Body stats on the account (2026-11-13)

- [ ] **Old phone copy moves in:** on a phone that had set a nutrition goal before, open Settings
      (or the planner) and the goal setup: the stats are still filled in. Delete and reinstall the
      app, sign in: the setup still prefills (it's on the account now).
- [ ] **Saving:** change weight in the setup and tap Calculate; reopen: the new weight is there.
      On a second phone with the same account: same stats.
- [ ] **Privacy page** (Settings → Privacy) lists Body stats (optional) and dated November 2026.

## Pro feature reels (Settings, free account)

- [ ] **Each locked Pro feature opens its reel sheet:** Price drop alerts (a phone lock screen,
      today's real drops arriving as notifications with a soft tap), Meal plan length (the week
      filling with real meal photos, "5-day plan" then "7-day plan"), Ingredients to avoid (the
      chip tapped, meals with it shrinking away, "N meals … hidden"), Nutrition goals (protein and
      calorie bars filling to the goal line, "Fits your goals" popping on). Each loops smoothly.
- [ ] **The button** says "Try Pro free for 3 days" (or "Get Pro" after any Pro) and opens the Pro
      page titled for that feature; "Not now" closes. The content stays while the sheet slides away.
- [ ] **Reduce motion:** each reel shows its finished frame, no loop, no haptic.
- [ ] **Settings is otherwise unchanged:** Meal preferences rows (Dietary focus / Food allergies with
      what's set) open the preferences sheet; the account card shows PRO / Free / Guest only; the
      Earned Pro card has the days-left bar and the 2×2 "what's included" checklist.

## Pro ad (free account or guest)

To test sooner: in `useProAdStore.ts` set `GRACE_MS` to 0 and `AD_TAP_SLOTS` to `[5, 10]`
(revert before committing).

- [ ] **Never when the app opens**, and not on the first day after install. It comes up a beat
      after the 20th tap of the day, then the 50th. Scrolls and drags don't count as taps.
- [ ] **Waits for a calm moment:** not over a sheet (meal details, cook mode), not with the keyboard
      up, not on onboarding, the Pro page or Add recipe. A slot that couldn't show tries again on
      later taps.
- [ ] **Skip** fills up over 5 seconds. Until it's full: tapping it, dragging the handle, tapping
      the backdrop and Android back all do nothing. Get Pro and See all work right away.
- [ ] **Rotation:** each of the 8 (7 reels plus the text-only "No daily limits") comes up once before
      any repeats.
- [ ] **Holds off** for an hour after any other Pro sheet (a daily limit, a locked feature).
- [ ] **Never for Pro** (including earned Pro), and the Pro page's compare table shows "No ads".

## Pro rewards taken back (migration 20261118020000_pro_reward_revoke)

Needs an account that hasn't claimed the photo reward yet (reset in Supabase: delete its
`pro_rewards` rows and clear `users.pro_reward_until`).

- [ ] **Composer:** with a photo in a first post, under "Nice! This post earns you 7 days of Pro":
      "Keep the post up to keep them."
- [ ] **Delete that post** (Profile > Created, or Discover): the confirm says it earned 7 days of
      Pro and deleting takes them back. Confirm: Pro ends (Settings shows Free) and the "earn Pro
      with a photo post" pitch doesn't come back. Any other post deletes as before (Profile: no
      confirm; Discover: "This cannot be undone.").
- [ ] **Edit out the photo** of that post and Save: "Remove the photo?" with the same line.
      Cancel keeps editing; "Remove and save" saves and Pro ends. Swapping in a new photo asks nothing.
- [ ] **Recipe:** deleting the approved recipe that earned 7 days adds the line to "Delete this
      recipe?"; Pro ends after. Editing it back to review doesn't take anything.
- [ ] **Both rewards:** with the recipe's days and the post's days stacked, deleting the post
      leaves the recipe's days (Settings' earned Pro end moves back 7 days, not to now).
- [ ] **Subscribed, or the days already over:** no warning anywhere; deletes as normal.
- [ ] **Moderation:** an admin hiding the rewarded post ends its days too.

## Onboarding and preferences

- [ ] **Scan your ref slide:** second in onboarding and in the tour from Settings; the GIF shakes, the
      spirals spin, and nothing is cut off on a common Android size.
- [ ] **Onboarding:** no goals preselected, no "None" chips, Clear appears once something is
      picked, glass sign-in buttons on the last slide, the 7-days-free note under the benefits.
- [ ] **Preferences** in Settings and Home's sheet: no "None" chip, dietary focus can be cleared,
      saved preferences still filter meals.
- [ ] **Login gate sheets** (save, post) show the 7-days-free note; the Pro gate doesn't.
- [ ] **Guest saving from anywhere** (Home cards, Pantry results, meal details from Home, Browse,
      Discover): the login sheet opens, no error toast. Signing in saves that meal straight away;
      swiping the sheet away saves nothing. Inside meal details the sheet opens over the meal.

## Community moderation

- [ ] **Report:** someone else's post → ⋯ → Report post: pick a reason (Send stays disabled until
      one is picked), optional note, Send. Toast "Thanks for reporting", the post leaves your feed
      (and stays gone after refresh). Your own posts have no Report.
- [ ] **3 reports hide it for everyone** (needs 3 accounts): it disappears from other users' feeds
      and shows as HIDDEN in Admin → Reported Posts; Restore brings it back.
- [ ] **Admin Remove** from a post's ⋯ menu (admin account): confirmation, then gone for everyone;
      the poster sees it in their Profile with "Removed by AnoUlam. Only you can see this post."
- [ ] **Reported Posts screen:** reasons summary and notes, Remove / Dismiss, the list and feeds
      update after each.
- [ ] **Poster can't undo a removal** by editing the post (edit still saves the caption).

## Pantry loop and price rises (2026-11-17: PRs #64, #65, then the saved-meals rework)

JS only, no new build. All of it runs in Expo Go (`npx expo start --tunnel`, press `s` if it
says "development build"), signed in with Google or as a guest. Build 11 (the current dev build)
can't open the app until it has `expo-updates`, so use Expo Go until the next dev build.

**Grocery list: the pantry decides** (saved = on the list)

- [ ] **Every saved meal is on the list.** The photo row says "Cooking N" with no on/off tap;
      each ring fills as that meal's ingredients reach the pantry, a check when all are in your pantry.
- [ ] **Tick:** the item moves to **In your cart** ("N picked up · go to your pantry when you close the list") and shows in Profile →
      Pantry right away. The first tick in an app session says "X added to your pantry" (Undo
      unticks it and takes it out).
- [ ] **Untick** (in the cart): "X is back on your list", out of the pantry. Undo re-ticks it.
- [ ] **Close and reopen:** what you ticked is now under **At home** ("N items you already have"), not
      in the total or the left/picked counts. Same on the other tab (saved and plan share the
      pantry).
- [ ] **Removed from the pantry goes back to To buy:** remove an item in Profile → Pantry, open
      the list: it's under To buy. (The bug from 2026-11-17.)
- [ ] **+ To buy** on an At home row: to To buy and out of the pantry ("X moved to To buy"); Undo
      puts it back.
- [ ] **Different names:** with "Vinegar" in the pantry, a recipe's "Coconut vinegar" sits under
      At home with "Using your Vinegar" under it (Profile's preview too).
- [ ] **Free plan, day 2 or later:** Home's planner card says "Day 2 of your plan is Pro" and
      opens the plan with the later days locked. **A plan that ended** (overnight, or after
      moving the date) opens the setup screen, budget and people filled in.
- [ ] **Fast ticking:** tick 6 to 8 items quickly, close the app within a second or two, reopen.
      The pantry has exactly those.
- [ ] Meal Planner's day / whole plan switch: an item ticked in one shows in the cart in the other
      during the visit, At home after. A new plan starts with whatever is in the pantry.
- [ ] Water never shows. Home's cart badge matches the sheet's To buy. Ticking the last item still
      plays the all-done moment.

**Start Cooking:** Done on the last step just closes it, whatever the time. No pantry question.

**Home: "Cooked any of your saved meals?"**

Needs saved meals that use something in your pantry (tick a few of their items on the grocery
list first).

- [ ] **Shows** about a second after Home settles. Never during the welcome intro, over another
      sheet, or on another tab. Lists saved meals using something in the pantry, with "Saved
      today / yesterday / N days ago". **Saved 3+ days ago starts ticked**, newer ones unticked.
- [ ] **Cooked · N** is disabled with nothing ticked. It slides to "Anything used up?"; Back
      returns.
- [ ] **Defaults** on "Anything used up?": loose mains (meat, vegetables) ticked; a pack bigger
      than the meal used and **eggs** unticked with "Some left in the pack"; an item another saved
      meal uses unticked with **"Also in X"**; one a planned meal from today on needs unticked
      with "Still needed for X tonight / tomorrow / on Wed"; oil, garlic, laurel under "Basics ·
      these usually last", unticked. Only pantry items, each once, never water.
- [ ] **Update pantry · N:** the ticked items leave the pantry and **the cooked meals are
      unsaved** (gone from Saved and the grocery list). One toast: "Sinigang done · 3 items taken
      out of your pantry" / "2 meals done · ...". No separate "Removed from your saved meals"
      toasts. **Undo** re-saves the meals and puts the items back.
- [ ] **Keep everything** (nothing ticked): only unsaves the meals ("X done · off your list").
- [ ] **Once a day:** after answering, skipping or swiping down, not again that day (move the
      phone's date forward to see it the next day).
- [ ] **Every 3 days after 3 skips** in a row: day 4 and 5 quiet, asks on day 6 (3 days after the
      last skip). Answering goes back to daily.

**Meal plan days clean up on their own**

Make a plan, tick its items on the plan's grocery list, then move the phone's date forward a day.

- [ ] **Home's header line:** under the greeting, a pill "Tuesday's plan is done, so we took
      **chicken and kangkong** out of your pantry" (names in yellow; past 3 names "and N more";
      several days: "Your past plan days are done, ...") with an **Undo** button. Too long for
      the pill: the text glides sideways to the end and back (Reduce motion: cut off with "…").
- [ ] With a price drop too, the two pills take turns **every 10 seconds**, rolling up like a
      reel (one line up and out, the next up from below, no bounce), the cleanup first, only
      while Home is on screen. Reduce motion: they swap in place.
- [ ] **Undo** puts the items back ("Put back in your pantry") and leaves only the price pill.
      Without Undo it stays for 12 hours, also after closing and reopening the app.
- [ ] Only loose mains go. Packs, eggs, basics, anything a later plan day or a saved meal needs
      stay. Nothing to take: no note.
- [ ] **Once per day passed:** reopening Home the same day, no second note. A plan's **last day**
      still gets cleaned the day after (even though the planner has moved on).
- [ ] First run after installing: only looks back 2 days, so an old plan doesn't empty the pantry.

**Onboarding pantry basics** (delete Expo Go's data or the app to see onboarding fresh)

- [ ] A "Your pantry" slide before the account pitch, basics ticked except Oyster sauce. Footer:
      "N basics go to your pantry. Change them anytime in Profile." / nothing ticked: "Nothing
      ticked: you can add basics to your pantry anytime."
- [ ] **Continue without an account:** the ticked basics are in Profile → Pantry.
- [ ] **Sign in with Google:** the basics end up on the account's pantry (check the database).
      Cancel sign-in, then continue as guest: there, not doubled.
- [ ] A grocery list for a meal with soy sauce or garlic puts them under At home, not To buy.

**Price Watch "went up" board**

- [ ] Swipe once from the green "DROPPED · NCR TODAY" board: a red-orange "WENT UP · NCR TODAY"
      board. The caption switches to "Prices that went up this week" there and back after.
- [ ] Prices roll from last week's to today's when it comes into view, all increases, spread
      across food groups, biggest first. Tapping a row opens that item.

**Across all of it**

- [ ] **Guest to account:** a guest's pantry (onboarding basics, anything ticked) moves to the
      account on sign-in, and the grocery list shows those items under At home.
- [ ] **Bigger / Largest text:** both steps of the nudge sheet, the plan-day note and the basics
      slide don't clip; long meal names cut off on one line.
- [ ] **Reduce motion:** row fade-ins and the nudge's sideways step become plain fades or none.

## First run (2026-11-18)

Delete the app's data (or reinstall) to see it as a new user. Expo Go works.

- [ ] **Pantry slide, "In your kitchen":** one bordered panel with three small uppercase groups
      (Sauces & oil, Seasonings, Aromatics), two columns of check boxes (filled green with a
      check, or a plain outline), hairlines between groups, "8 of 11 selected" with Select all /
      Clear all above it. No illustrations or pulses.
- [ ] **No budget slide:** after "In your kitchen" comes the account pitch. Home opens in full
      (empty "Magkano budget?", Categories, Recommendations), nothing suggested, no daily
      suggestion used.
- [ ] **Welcome intro landing:** the dot flies into the middle of the By Budget / By Pantry
      switch; the switch swells a little with an orange wash, then an orange line runs once
      round its border (starting top center) and fades. "Categories." keeps its period
      throughout. Check on a small phone with the price line showing: the switch is on screen.
- [ ] About 2 seconds later, the "Two ways to find your ulam" spotlight on the switch, once.
- [ ] **Grocery list hint:** until the first tick ever, a yellow line under the summary: "Tick
      items as you shop. They move to your pantry, and we'll ask once you've cooked." Gone after
      a tick, also on reopening.
- [ ] Bigger / Largest text: the kitchen slide and the spotlight card don't clip.

## Store setup (no device needed)

- [ ] EU countries still off (148 countries) on the app and both subscriptions.
- [ ] Each subscription has its review screenshot, and the first group goes to review with an app
      version.
- [ ] Small Business Program approved (Apple's email).
- [ ] Paywall promises match what's built (price drop alerts is a push; "Weekly savings" is off
      the paywall since 2026-11-18): check the Pro page, upgrade sheet and unlock screen wording.
- [ ] BIR registration before Apple's first payout (`docs/compliance.md`).

## Suggest by Pantry: one list, proteins first (2026-12-06)

- [ ] **One list:** results open as one list with Cook now / Almost / Need a trip sections; each
      header (dot, name, count, hint) stays pinned while its section scrolls, on iOS and Android.
      Empty sections don't show.
- [ ] **Basics alone match nothing:** a pantry of only garlic, onion, soy sauce, salt shows "Nothing
      yet with just these". Add beef: beef dishes appear.
- [ ] **Protein first:** with beef, chicken and a few vegetables, beef and chicken dishes lead
      each section, tagged "Your beef" / "Your chicken". A dish missing its meat (pork menudo with no
      pork) is under Need a trip, its pork chip darker and bold.
- [ ] **Almost is short:** every Almost meal misses at most one main (never the meat) and at most 3
      things in all; Need a trip has no meal where you have only one of many mains.
- [ ] **Cook with chips:** one per protein in the pantry (Egg too), with counts; tapping one
      narrows every section and its count, hides the "Your …" tags; All brings everything back;
      leaving and reopening starts on All. No proteins in the pantry: no chips.
- [ ] **"I have it"** on a missing chip still checks, then moves the meal to the section it fits.
- [ ] **Home card counts** match the section counts on the results screen.

## Profile tabs labelled (2026-12-06)

- [ ] **Own profile:** Saved · Created · Grocery · Pantry, each icon over its label, equal columns;
      the green pill slides to the tapped tab, its label bold green. Pinned (scrolled) bar the same.
- [ ] **Text sizes:** at Regular, Bigger and Largest (Settings > Display > Text Size / Font size)
      on a narrow phone, every label on one line and whole (Largest "Grocery" ~67px of a 73px column).
- [ ] **Someone else's / official profile:** Saved · Created and Recipes · Posts, same look.
- [ ] **profile_tab_viewed** reaches PostHog (EXPO_PUBLIC_POSTHOG_IN_DEV=1): tab bar taps
      `via: tab_bar`, the header counts `via: stats`, the save toast's View `via: link`.

## Earning Pro, offered everywhere (2026-12-25, JS only)

Checked in a browser with made-up data; these need a phone, iOS and Android each.

- [ ] **Splash, existing user** (free or guest): open the app, wait on Home. It shows once, also after
      a restart, and never over a sheet, Surprise me or the keyboard.
- [ ] **Splash, new user**: not in the launch that finished onboarding; on the next one.
- [ ] **Maybe later** leaves the Home card; its ✕ hides it for good. Settings → Replay page intros
      brings neither back.
- [ ] **Results wall → Pro page → Share a food post**: the Pro page slides away, then the composer
      opens (iOS: the one to watch, two modals in a row). Post a photo: celebration, "See every
      match", the same search with nothing locked.
- [ ] **Same from a meal's page** (locked fiber → Get Pro → Share a food post): the meal closes, the
      composer opens, and opening another meal doesn't start on the Pro page.
- [ ] **Guest**: out of searches → Sign in and earn Pro → sign in → composer. With an account that
      already posted: a toast instead of the composer.
- [ ] **Recipe submitted**: "Don't want to wait?" shows only while the photo post is unclaimed.
- [ ] **Recipe in review, post already claimed**: paywalls say it's in review; no splash or Home card.
- [ ] **On Pro** (trial, earned or paid): no splash or Home card.

## Merienda category (2026-12-25, JS only)

- [ ] **Home:** the Categories row swipes, Fast food peeking in at the edge; a sideways swipe never
      picks a tile, and an up/down one still scrolls the page.
- [ ] **Merienda** picked: the highlight sits exactly on the tile, also while swiping. Leche flan and
      champorado come before pancit and lumpia.
- [ ] **Fast food** tapped while half hidden slides fully into view.
- [ ] **Suggest by Budget** results: the same row filters them.
- [ ] **Browse:** search "flan": it's under Merienda, and not under Home-cooked too.
- [ ] Largest text size: every label fits its tile.

## Merienda in the meal plan (2026-12-25, JS only)

- [ ] **Which meals?** Merienda sits between Lunch and Dinner, off. On, it's remembered next time; the
      last main meal can't be switched off, merienda or not.
- [ ] **Eating out some days?** Merienda can be on or off for one day; the summary says which day differs.
- [ ] **The plan:** four tabs fit on a small phone and at the largest text size; the cost card shows four
      amounts that add up to the day's; no rice pill on the snack.
- [ ] **With a nutrition goal:** the day's calories include the snack and stay on goal.
- [ ] **Swap** on the snack only offers light snacks. **Regenerate day** keeps a snack.
- [ ] **Grocery list:** the snack's ingredients are in it; rice isn't counted for it.
- [ ] **Home and Profile, 3 to 5 p.m.:** the snack is up next; Home's three other meals fit side by side.
- [ ] **Reopen the app:** the plan comes back with its snacks. A plan made before this opens as it was.
- [ ] **Nothing fits** (a very low budget): the plan is made, with "No merienda this time".

## Community feed edge to edge (2026-12-26, JS only)

- [ ] **Community:** posts and photos touch both screen edges, with a thin gray band between posts; the
      rating, recipe card and heart line up with the text.
- [ ] **Community pick** (when something is trending) and AnoUlam's posts at the end are edge to edge too.
- [ ] **Loading:** nothing shifts sideways when the posts arrive.
- [ ] **Profile > Created** and the AnoUlam profile still show rounded cards.

## Scan your ref's intro (2026-12-27, JS only)

- [ ] **First time the camera opens:** "One photo. Ulam ideas.", the camera moves in until the ref fills the
      frame, the corners turn green, its things get named, then the dot flies down and becomes the
      shutter, exactly in its ring (no jump or second circle).
- [ ] **Once only:** not on the next visit, nor when today's scan reopens on its list.
- [ ] **Tap to skip** and Android's back button go straight to the camera. Settings → Replay page intros
      brings it back.
- [ ] **Reduce motion** on: no intro, the shutter is there from the start.

## Scan your ref, the real scan (2026-12-27, needs the 1.3.0 build and the steps in `docs/releases.md`)

- [ ] **Real refs:** scan 5 or more (bright, dark, messy, nearly empty). Is the list right? Anything
      made up? Do the names match our ingredients?
- [ ] **Camera:** first open asks for permission, after the intro. Say no: "Camera is off" shows, its
      button leads to Settings, and it works on coming back. The gallery button works either way.
- [ ] **A photo held sideways,** and a landscape one from the gallery, are read the right way up.
- [ ] **First scan** asks about sending the photo to OpenAI, once. "Not now" sends nothing.
- [ ] **First time, fresh install (both buttons once went dead on an iPhone):** open the scan, "Not now",
      leave, come back, allow the camera. The shutter and the photos button both work. Again with "Don't
      allow" for the camera, then turned on in Settings; and cancelling the photo picker.
- [ ] **The checklist:** unticked items stay, crossed out, and don't count. "Is this right?" ones start
      unticked. Tapping a photo opens it.
- [ ] **Another photo:** after the fridge, "Another photo" and the freezer. One list, nothing twice, and
      each photo used one scan. "Start over" makes a new list instead.
- [ ] **The pantry line above the meals:** Save turns it into "✓ N items in your pantry" with Undo, and Home
      doesn't ask. Undo takes them back out, and Home still doesn't ask. Ignored: Home asks.
- [ ] **Leaving the scan** (the back button, a swipe from the edge, Android's back): Home asks "Save these to
      your pantry?" once. Save: Profile → Pantry has them; Undo takes them back out, and so does unticking
      one on the list. "Not now": not asked again for that list, but a new photo asks again. Nothing new:
      it doesn't ask.
- [ ] **The "?" in "Did we get it right?"** has only its dot in orange, on iPhone and Android, at large text too.
- [ ] **A photo with no food:** "We couldn't spot any food", and the scan isn't used up.
- [ ] **Airplane mode:** "We couldn't read that one", and Try again works once back online.
- [ ] **Limits:** a free account gets 1; a sandbox trial shows 5; paid Pro shows 30 a month.
- [ ] **No meals match:** untick all but one odd item, then See what I can cook: "Nothing to cook just yet"
      with an Add ingredients button that goes back to the list, never a blank page. Offline with nothing
      loaded yet: "We couldn't load the meals" and Retry works once back online.
- [ ] **Leaving while it's reading,** then coming back: the list is there.
- [ ] **Not sure about these:** the check list asks about each unsure find ("Butter?": yes or no; "What's
      this?": Name it opens the search with the keyboard, and the pick replaces it). Skipped ones
      aren't used for meals.
- [ ] **Free scan used, the next day:** Home's Scan your ref and Settings → Pro features have a lock;
      a tap opens the sheet with the ref photo turning into meals. On the same day Home says "Go back
      to today's scan" and opens the list.
- [ ] **Free trial wording:** the sheet and the Pro page say 5 in the trial, then 30 a month; on a
      trial the camera says "5 trial scans left, then 30 a month".
- [ ] **While a photo is read:** the wave turns into circles, an apple, the wave, a banana, a mango and
      over, as one white line, smooth on an older Android. With Reduce Motion: just the bar.
- [ ] **Pro ad:** Scan your ref comes up in the rotation, and never over the camera.

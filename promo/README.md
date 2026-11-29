# AnoUlam promo video

A standalone [Remotion](https://www.remotion.dev/) project (React → MP4) for the shape-morph promo.
It has its own `package.json` and is excluded from the app's `tsconfig.json`. Nothing here ships in the app.

```sh
cd promo
npm install
npm run studio          # live preview with a scrubber
npm run render          # → out/promo.mp4, all beats built so far (1080×1920, 60 fps)
npm run render:beat1    # or one beat on its own
```

In a cloud session, add
`--browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`
to the render command so it uses the pre-installed Chromium.

## Storyboard (about 20 s, 9:16)

1. **Beat 1 (built):** a green pill drops in under gravity, squashes, hops once, stretches into a
   search bar, the green condenses into the send button, "Pork adobo for dinner?" types itself, send is tapped.
2. **Beat 2 (built, numbers pending in `src/meal.ts`):** the bar grows into a meal card, the input
   row stays pinned at the bottom, the photo zooms past full size and settles, the details rise in
   one after another, the ₱ per serving counts up and lands, the chips pop in.
3. The card collapses into a ₱ coin that bounces three times, then flips into a Price Watch pill.
4. The pill splits into the weekly planner grid; seven tiles drop in, staggered.
5. The grid pulls into one squircle, passes through a pill, becomes a pantry/recipe icon.
6. It becomes the app icon; name and store badges.

**Outro (built):** the card's contents dissolve, green floods out from the send button, the card
shrinks to a pill, the pill crouches, jumps and becomes the AnoUlam icon in the air, lands with a
bounce; "Ano ulam mo ngayon?" rises in word by word, then a "Download AnoUlam" pill pops in.
It currently follows beat 2 directly; beats 3–5 slot in between when built.

## Motion rules

- **One shape, never cut.** Width, height and corner radius animate; contents cross-fade with a light blur.
- **Overshoot 5–10%, at most two swings.** Presets in `src/theme.ts` (`bouncy`, `morph`, `squash`).
- **Container leads, contents follow** about 60–100 ms (4–6 frames at 60 fps) later.
- **Gravity is real physics** (`src/physics.ts`): constant acceleration, restitution 0.3, squash
  on each impact scaled by impact speed, smear stretch at peak speed in place of motion blur.
- **Size morphs interpolate by ratio** (`small * (big/small)^(1-t)`), so a spring's overshoot is a
  gentle dip around the target size instead of collapsing a big shape to nothing.
- Colours come from the app's `tailwind.config.js`; keep `src/theme.ts` in step by hand.

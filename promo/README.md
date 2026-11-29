# AnoUlam promo video

A standalone [Remotion](https://www.remotion.dev/) project (React → MP4) for the shape-morph promo.
It has its own `package.json` and is excluded from the app's `tsconfig.json`. Nothing here ships in the app.

```sh
cd promo
npm install
npm run studio          # live preview with a scrubber
npm run render          # → out/promo.mp4, the full 50 s reel (1080×1920, 60 fps)
```

In a cloud session, use `./render.sh Promo` (or any scene id) instead: it points Remotion at the
pre-installed Chromium.

**Before posting:** put Pork Adobo's real catalog numbers in `src/meal.ts` and set
`isPlaceholder: false`. Until then every frame carries a "DRAFT · sample meal numbers" tag.

## The reel (50 s, one continuous morph)

Each scene starts from the exact shape the previous one ends on (`src/Root.tsx` lists them in order).

| Time | Scene | File | What happens |
|---|---|---|---|
| 0:00 | Search | `Beat1.tsx` | A green ball drops in and bounces under gravity (four bounces, each half as fast), squashing on every landing, then stretches into a search bar; "Pork adobo for dinner?" types itself. |
| 0:03 | Meal card | `Beat2.tsx` | The bar grows into the Pork Adobo card; photo zooms past full size, price counts up. |
| 0:06 | Budget | `scenes/Budget.tsx` | The card shrinks into an app-icon tile; the dish blurs out and a budget dial fades in turned ~30°, swings back past straight and settles (like the reference's compass), the orange budget marker landing last. Four meals fill the ring one by one, each nudging the dial before it settles. |
| 0:12 | Price Watch | `scenes/PriceWatch.tsx` | The tile shrinks into a dark Dynamic Island, opens into a notification, grows into a DA price card whose line draws itself; a second notification morphs the line. |
| 0:20 | Planner | `scenes/Planner.tsx` | The card shrinks to a ball that bursts into seven day tiles; they land, grow into the week, Regenerate flips every meal in a wave, then the tiles melt (gooey) into one blob. |
| 0:28 | Pantry | `scenes/Pantry.tsx` | Ingredients pop up around the blob, get tapped and fly in; the blob jiggles and morphs circle → clover → star → circle, then opens into "Meals you can cook now". |
| 0:36 | Every day | `scenes/Everyday.tsx` | The card spins in as a squircle (compass-style overshoot), opens into a meal card, cards swipe through and land back on the adobo card. |
| 0:45 | Outro | `Outro.tsx` | The card collapses into a pill that jumps and becomes the app icon; "Ano ulam mo ngayon?" and "Download AnoUlam". |

Scene copy follows the app's own wording where it exists ("Planned for your budget", "Straight from
the Department of Agriculture", "You have everything", "Missing one or two things", "Regenerate").

## Motion rules

- **One shape, never cut.** Width, height and corner radius animate; contents cross-fade with a light blur.
- **Overshoot 5–10%, at most two swings.** Presets in `src/theme.ts` (`bouncy`, `morph`, `squash`).
- **Container leads, contents follow** about 60–100 ms (4–6 frames at 60 fps) later.
- **Gravity is real physics** (`src/physics.ts`): constant acceleration, restitution 0.3, squash
  on each impact scaled by impact speed, smear stretch at peak speed in place of motion blur.
- **Scene handoffs** (`Handoff` in `src/kit.tsx`): the previous scene's last frame, frozen, dissolves
  on top while the new scene's first shape sits underneath in the same place.
- **Shape morphs** (`blobPath`): a superformula outline; petal count only changes while the shape is round.
- **Size morphs interpolate by ratio** (`small * (big/small)^(1-t)`), so a spring's overshoot is a
  gentle dip around the target size instead of collapsing a big shape to nothing.
- Colours come from the app's `tailwind.config.js`; keep `src/theme.ts` in step by hand.

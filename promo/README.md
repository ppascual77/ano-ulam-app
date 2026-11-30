# AnoUlam promo reel

A standalone [Remotion](https://www.remotion.dev/) project (React → MP4). It has its own `package.json`
and is excluded from the app's `tsconfig.json`; nothing here ships in the app.

```sh
cd promo
npm install
npm run studio            # live preview with a scrubber
npx remotion render Reel out/anoulam-reel.mp4
```

In a cloud session use `./render.sh Reel` (or any section id below): it points Remotion at the
pre-installed Chromium.

**Before posting:** the meal numbers (`src/meal.ts`), the recipe (`src/recipe.ts`) and the prices in
the notifications and Price Watch boards are samples. While `MEAL.isPlaceholder` is true every
frame carries a "DRAFT · sample meal numbers" tag.

## The reel (1080×1920, 60 fps, ~62 s, sound effects only)

One continuous morph: each section starts from the exact shape the previous one ends on
(`src/Root.tsx` lists them). Content is drawn at 85% (`PROMO_SCALE`).

| Section | File | What happens |
|---|---|---|
| Opening | `Beat1.tsx` | A ball drops and bounces, stretches into the search bar, "Pork adobo for dinner?" types, send is tapped. |
| Search | `scenes/Search.tsx` | The bar becomes a white box; the button becomes a searching magnifier; a check. |
| Meal | `scenes/Meal.tsx` | The check opens into the dish. |
| Macros | `scenes/Macros.tsx` | A ring splits into protein/carbs/fat arcs; the macros card counts up. |
| Savings | `scenes/Savings.tsx` | The arcs collapse to a dot that orbits and traces a ring, a Face ID-style turn, a check, a flip to a ₱ coin that drops into an orange piggy bank. |
| Verified | `scenes/Verified.tsx` | The piggy pulls into a ball; a dot traces a turning scalloped badge in the app's verified blue, then its check. |
| SaveMeal | `scenes/SaveMeal.tsx` | The badge becomes a compact Save Meal button: tap, the app's wave loader, Saved. |
| Ingredients | `scenes/Ingredients.tsx` | The button grows into the ingredients card; a tap scales 4 → 6 servings, quantities roll. |
| Voice | `scenes/Voice.tsx` | The card becomes Start cooking: tap, it turns into an orange dot, then the app's voice orb. |
| Notify | `scenes/Notify.tsx` | The orb winds up, bounces, becomes the Dynamic Island and the app's pushes; the tapped best-buys opens Price Watch's drops board. |
| Finale | `scenes/Finale.tsx` | Swipes to the went-up board, then "Price Watch", then every feature in the same style, faster and faster, landing on AnoUlam; "Get it on" App Store and Google Play. |

## Sound

`scripts/make-sfx.py` synthesises the effects into `public/sfx/` (crisp pops, taps, a clunk, key
clicks, split-flap clacks; no music, nothing airy). Each section exports its cues (`*_SFX`), timed
from the same constants as its animation, and `SfxTrack` (`src/sfx.tsx`) places them.

## Motion rules

- **One shape, never cut.** Width, height and corner radius animate; contents cross-fade with a light blur.
- **Container leads, contents follow** a few frames later.
- **Real gravity** (`src/physics.ts`); size morphs interpolate by ratio so overshoot never collapses a shape.
- Colours come from the app's `tailwind.config.js` (copied into `src/theme.ts`).

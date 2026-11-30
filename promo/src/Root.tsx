import { AbsoluteFill, Composition, Series } from "remotion";
import { Beat1, BEAT1_SFX, CUT_AFTER_TAP, TAP_AT } from "./Beat1";
import { DraftTag } from "./kit";
import { Finale, FINALE_FRAMES, FINALE_SFX } from "./scenes/Finale";
import { Ingredients, INGREDIENTS_FRAMES, INGREDIENTS_SFX } from "./scenes/Ingredients";
import { Macros, MACROS_FRAMES, MACROS_SFX } from "./scenes/Macros";
import { Meal, MEAL_FRAMES, MEAL_SFX } from "./scenes/Meal";
import { Notify, NOTIFY_FRAMES, NOTIFY_SFX } from "./scenes/Notify";
import { SaveMeal, SAVE_FRAMES, SAVE_SFX } from "./scenes/SaveMeal";
import { Savings, SAVINGS_FRAMES, SAVINGS_SFX } from "./scenes/Savings";
import { Search, SEARCH_FRAMES, SEARCH_SFX } from "./scenes/Search";
import { Verified, VERIFIED_FRAMES, VERIFIED_SFX } from "./scenes/Verified";
import { Voice, VOICE_FRAMES, VOICE_SFX } from "./scenes/Voice";
import { SfxTrack } from "./sfx";
import { COLORS, FPS, HEIGHT, PROMO_SCALE, WIDTH } from "./theme";

// The reel, in order. Every section starts from the exact shape the one before it ends
// on, so it plays as one continuous morph.
const SECTIONS = [
  { id: "Opening", component: Beat1, frames: TAP_AT + CUT_AFTER_TAP, sfx: BEAT1_SFX }, // ball -> search bar, typed, tap
  { id: "Search", component: Search, frames: SEARCH_FRAMES, sfx: SEARCH_SFX }, // magnifier -> check
  { id: "Meal", component: Meal, frames: MEAL_FRAMES, sfx: MEAL_SFX }, // the dish
  { id: "Macros", component: Macros, frames: MACROS_FRAMES, sfx: MACROS_SFX }, // ring of macros + card
  { id: "Savings", component: Savings, frames: SAVINGS_FRAMES, sfx: SAVINGS_SFX }, // dot orbit, spin, check, coin, piggy
  { id: "Verified", component: Verified, frames: VERIFIED_FRAMES, sfx: VERIFIED_SFX }, // ball -> dot traces the badge
  { id: "SaveMeal", component: SaveMeal, frames: SAVE_FRAMES, sfx: SAVE_SFX }, // Save Meal, tap, wave, Saved
  { id: "Ingredients", component: Ingredients, frames: INGREDIENTS_FRAMES, sfx: INGREDIENTS_SFX }, // list, servings roll
  { id: "Voice", component: Voice, frames: VOICE_FRAMES, sfx: VOICE_SFX }, // Start cooking -> voice orb
  { id: "Notify", component: Notify, frames: NOTIFY_FRAMES, sfx: NOTIFY_SFX }, // island, notifications, Price Watch
  { id: "Finale", component: Finale, frames: FINALE_FRAMES, sfx: FINALE_SFX }, // boards, features, AnoUlam, stores
];
const TOTAL = SECTIONS.reduce((n, s) => n + s.frames, 0);

// Each section drawn at PROMO_SCALE in the middle of the frame, over the same background.
const Scaled = ({ children }: { children: React.ReactNode }) => (
  <AbsoluteFill style={{ backgroundColor: COLORS.background }}>
    <AbsoluteFill style={{ transform: `scale(${PROMO_SCALE})`, transformOrigin: "50% 50%" }}>{children}</AbsoluteFill>
  </AbsoluteFill>
);

const Reel = () => (
  <AbsoluteFill>
    <Series>
      {SECTIONS.map(({ id, component: C, frames, sfx }) => (
        <Series.Sequence key={id} durationInFrames={frames}>
          <Scaled>
            <C />
          </Scaled>
          <SfxTrack cues={sfx} />
        </Series.Sequence>
      ))}
    </Series>
    <DraftTag />
  </AbsoluteFill>
);

const video = { fps: FPS, width: WIDTH, height: HEIGHT };

export const Root = () => (
  <>
    <Composition id="Reel" component={Reel} durationInFrames={TOTAL} {...video} />
    {/* each section on its own, at full size, for working on it */}
    {SECTIONS.map(({ id, component, frames }) => (
      <Composition key={id} id={id} component={component} durationInFrames={id === "Opening" ? Math.round(4 * FPS) : frames} {...video} />
    ))}
  </>
);

import { AbsoluteFill, Composition, Sequence, Series } from "remotion";
import { Beat1, CUT_AFTER_TAP, TAP_AT } from "./Beat1";
import { Finale, FINALE_FRAMES } from "./scenes/Finale";
import { BlackEnd, BLACK_END_FRAMES } from "./scenes/BlackEnd";
import { Ingredients, INGREDIENTS_FRAMES } from "./scenes/Ingredients";
import { Macros, MACROS_FRAMES } from "./scenes/Macros";
import { Meal, MEAL_FRAMES } from "./scenes/Meal";
import { BORN, Notify, NOTIFY_FRAMES } from "./scenes/Notify";
import { Timer, TIMER_FRAMES } from "./scenes/Timer";
import { CookModeSlide, MOCK_LOOP, MOCK_SIZE } from "./mocks/CookModeSlide";
import { SaveMeal, SAVE_FRAMES } from "./scenes/SaveMeal";
import { Savings, SAVINGS_FRAMES } from "./scenes/Savings";
import { Search, SEARCH_FRAMES } from "./scenes/Search";
import { Verified, VERIFIED_FRAMES } from "./scenes/Verified";
import { Voice, VOICE_FRAMES } from "./scenes/Voice";
import { COLORS, FPS, HEIGHT, PROMO_SCALE, WIDTH } from "./theme";

// After the timer the island is already up, so the notifications section starts just
// before its first notification opens out of the island.
const NOTIFY_SKIP = BORN[0] - 2;
const NotifyFromIsland = () => (
  <Sequence from={-NOTIFY_SKIP} layout="none">
    <Notify />
  </Sequence>
);

// The reel, in order. Every section starts from the exact shape the one before it ends
// on, so it plays as one continuous morph.
const SECTIONS = [
  { id: "Opening", component: Beat1, frames: TAP_AT + CUT_AFTER_TAP }, // ball -> search bar, typed, tap
  { id: "Search", component: Search, frames: SEARCH_FRAMES }, // magnifier -> check
  { id: "Meal", component: Meal, frames: MEAL_FRAMES }, // the dish
  { id: "Macros", component: Macros, frames: MACROS_FRAMES }, // ring of macros + card
  { id: "Savings", component: Savings, frames: SAVINGS_FRAMES }, // dot orbit, spin, check, coin, piggy
  { id: "Verified", component: Verified, frames: VERIFIED_FRAMES }, // ball -> dot traces the badge
  { id: "SaveMeal", component: SaveMeal, frames: SAVE_FRAMES }, // Save Meal, tap, wave, Saved
  { id: "Ingredients", component: Ingredients, frames: INGREDIENTS_FRAMES }, // list, servings roll
  { id: "Voice", component: Voice, frames: VOICE_FRAMES }, // Start cooking -> voice orb
  { id: "Timer", component: Timer, frames: TIMER_FRAMES }, // step timer -> Live Activity -> the island
  { id: "Notify", component: NotifyFromIsland, frames: NOTIFY_FRAMES - NOTIFY_SKIP }, // notifications, Price Watch
  { id: "Finale", component: Finale, frames: FINALE_FRAMES }, // boards, features, AnoUlam, stores
  { id: "Outro", component: BlackEnd, frames: BLACK_END_FRAMES }, // quick switch to black, white logo, confetti from its dot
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
      {SECTIONS.map(({ id, component: C, frames }) => (
        <Series.Sequence key={id} durationInFrames={frames}>
          <Scaled>
            <C />
          </Scaled>
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);

const video = { fps: FPS, width: WIDTH, height: HEIGHT };

export const Root = () => (
  <>
    <Composition id="Reel" component={Reel} durationInFrames={TOTAL} {...video} />
    {/* the opening through search, up to the cut to Pork Adobo */}
    <Composition
      id="OpeningToMeal"
      component={() => (
        <Series>
          {SECTIONS.slice(0, 2).map(({ id, component: C, frames }) => (
            <Series.Sequence key={id} durationInFrames={frames}>
              <Scaled>
                <C />
              </Scaled>
            </Series.Sequence>
          ))}
        </Series>
      )}
      durationInFrames={SECTIONS[0].frames + SECTIONS[1].frames}
      {...video}
    />
    {/* mock: a proposed onboarding slide for cook mode (two loops) */}
    <Composition id="MockCookModeSlide" component={CookModeSlide} durationInFrames={MOCK_LOOP * 2} fps={FPS} width={MOCK_SIZE.w} height={MOCK_SIZE.h} />
    {/* each section on its own, drawn at the same scale as in the reel */}
    {SECTIONS.map(({ id, component: C, frames }) => (
      <Composition
        key={id}
        id={id}
        component={() => (
          <Scaled>
            <C />
          </Scaled>
        )}
        durationInFrames={id === "Opening" ? Math.round(4 * FPS) : frames}
        {...video}
      />
    ))}
  </>
);

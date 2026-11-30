import { AbsoluteFill, Composition, Series } from "remotion";
import { Beat1, TAP_AT } from "./Beat1";
import { Beat2, BEAT2_FRAMES, CUT_AFTER_TAP } from "./Beat2";
import { DraftTag } from "./kit";
import { Outro, OUTRO_FRAMES } from "./Outro";
import { Budget, BUDGET_FRAMES } from "./scenes/Budget";
import { Everyday, EVERYDAY_FRAMES } from "./scenes/Everyday";
import { Pantry, PANTRY_FRAMES } from "./scenes/Pantry";
import { Planner, PLANNER_FRAMES } from "./scenes/Planner";
import { PriceWatch, PRICE_FRAMES } from "./scenes/PriceWatch";
import { Search, SEARCH_FRAMES } from "./scenes/Search";
import { Meal, MEAL_FRAMES } from "./scenes/Meal";
import { Macros, MACROS_FRAMES } from "./scenes/Macros";
import { Savings, SAVINGS_FRAMES } from "./scenes/Savings";
import { Sources, SOURCES_FRAMES } from "./scenes/Sources";
import { Verified, VERIFIED_FRAMES } from "./scenes/Verified";
import { SaveMeal, SAVE_FRAMES } from "./scenes/SaveMeal";
import { Ingredients, INGREDIENTS_FRAMES } from "./scenes/Ingredients";
import { Steps, STEPS_FRAMES } from "./scenes/Steps";
import { FPS, HEIGHT, WIDTH } from "./theme";

// Every scene starts from the exact shape the one before it ends on, so the
// whole reel is one continuous morph with no cuts.
const SCENES = [
  { id: "Beat1", component: Beat1, frames: TAP_AT + CUT_AFTER_TAP }, // search bar (beat 2 takes over mid-tap)
  { id: "Beat2", component: Beat2, frames: BEAT2_FRAMES }, // Pork Adobo card
  { id: "Budget", component: Budget, frames: BUDGET_FRAMES }, // ₱ coin -> weekly budget bar
  { id: "PriceWatch", component: PriceWatch, frames: PRICE_FRAMES }, // island -> DA price card
  { id: "Planner", component: Planner, frames: PLANNER_FRAMES }, // seven days -> gooey blob
  { id: "Pantry", component: Pantry, frames: PANTRY_FRAMES }, // blob morphs, meals you can cook
  { id: "Everyday", component: Everyday, frames: EVERYDAY_FRAMES }, // spin-in carousel back to adobo
  { id: "Outro", component: Outro, frames: OUTRO_FRAMES }, // app icon + tagline
];
const TOTAL = SCENES.reduce((n, s) => n + s.frames, 0); // 3000 = 50 s

const Promo = () => (
  <AbsoluteFill>
    <Series>
      {SCENES.map(({ id, component: C, frames }) => (
        <Series.Sequence key={id} durationInFrames={frames}>
          <C />
        </Series.Sequence>
      ))}
    </Series>
    <DraftTag />
  </AbsoluteFill>
);

const MealMacros = () => (
  <Series>
    <Series.Sequence durationInFrames={MEAL_FRAMES}>
      <Meal />
    </Series.Sequence>
    <Series.Sequence durationInFrames={MACROS_FRAMES}>
      <Macros />
    </Series.Sequence>
  </Series>
);

const IngredientsSteps = () => (
  <Series>
    <Series.Sequence durationInFrames={INGREDIENTS_FRAMES}>
      <Ingredients />
    </Series.Sequence>
    <Series.Sequence durationInFrames={STEPS_FRAMES}>
      <Steps />
    </Series.Sequence>
  </Series>
);

const video = { fps: FPS, width: WIDTH, height: HEIGHT };

export const Root = () => (
  <>
    <Composition id="Promo" component={Promo} durationInFrames={TOTAL} {...video} />
    {/* new single-element sections, not in the reel yet */}
    <Composition id="Search" component={Search} durationInFrames={SEARCH_FRAMES} {...video} />
    <Composition id="MealMacros" component={MealMacros} durationInFrames={MEAL_FRAMES + MACROS_FRAMES} {...video} />
    <Composition id="Savings" component={Savings} durationInFrames={SAVINGS_FRAMES} {...video} />
    <Composition id="Sources" component={Sources} durationInFrames={SOURCES_FRAMES} {...video} />
    <Composition id="Verified" component={Verified} durationInFrames={VERIFIED_FRAMES} {...video} />
    <Composition id="SaveMeal" component={SaveMeal} durationInFrames={SAVE_FRAMES} {...video} />
    <Composition id="Ingredients" component={Ingredients} durationInFrames={INGREDIENTS_FRAMES} {...video} />
    <Composition id="Steps" component={Steps} durationInFrames={STEPS_FRAMES} {...video} />
    <Composition id="IngredientsSteps" component={IngredientsSteps} durationInFrames={INGREDIENTS_FRAMES + STEPS_FRAMES} {...video} />
    {SCENES.map(({ id, component, frames }) => (
      <Composition key={id} id={id} component={component} durationInFrames={id === "Beat1" ? Math.round(4 * FPS) : frames} {...video} />
    ))}
  </>
);

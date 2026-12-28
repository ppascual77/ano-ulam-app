import { useEffect } from "react";
import Animated, { Easing, type SharedValue, useAnimatedProps, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { colors } from "@/frontend/constants/theme";
import { LEAVES, SHAPES, SHAPE_POINTS } from "../utils/fruitShapes";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// The wave of the app's loading buttons (Spinner's "wave"), with somewhere
// to go: circles, an apple, the wave again, a banana, a mango, and over.
// null: the wave.
const STEPS = [null, SHAPES.circles, SHAPES.apple, null, SHAPES.banana, SHAPES.mango];
const GROWN = [
  { step: 2, leaf: LEAVES.apple },
  { step: 5, leaf: LEAVES.mango },
];
// How long each one stays, then turns into the next. A photo takes 4 to 6
// seconds to read: about once around.
const HOLD_MS = 430;
const TURN_MS = 450;
const STEP_MS = HOLD_MS + TURN_MS;
const LOOP_MS = STEP_MS * STEPS.length;
// Once it has popped in, so the first wave is seen too.
const START_MS = 500;
// Whole waves per loop, so it starts over without a jump.
const ROLLS = Math.round(LOOP_MS / 1100);
const WAVES = 3;
const WAVE_HALF = 74;
const WAVE_HEIGHT = 9;
const STROKE = 4.5;
// The hand-drawn wobble of the app's doodles: a new take this often.
const TAKE_MS = 130;
const WOBBLE = 0.6;
const WIDTH = 180;
const HEIGHT = 128;

/** Which step the loop is in, and how far it has turned into the next. */
function where(clock: number) {
  "worklet";
  const at = clock * STEPS.length;
  const step = Math.min(STEPS.length - 1, Math.floor(at));
  const t = Math.max(0, ((at - step) * STEP_MS - HOLD_MS) / TURN_MS);
  // Goes a little past, then settles.
  const u = t - 1;
  const c = 1.4;
  const turned = t <= 0 ? 0 : 1 + (c + 1) * u * u * u + c * u * u;
  return { step, next: (step + 1) % STEPS.length, t, turned };
}

function Leaf({ clock, step, leaf }: { clock: SharedValue<number>; step: number; leaf: number[] }) {
  const props = useAnimatedProps(() => {
    const w = where(clock.value);
    const s = w.step === step ? Math.max(0, 1 - w.t * 3) : w.next === step ? Math.max(0, w.turned * 2 - 1) : 0;
    if (s <= 0.02) return { d: "M0 0", opacity: 0 };
    // Grows out of the stem.
    const p = leaf.map((v, i) => (leaf[i % 2] + (v - leaf[i % 2]) * s).toFixed(1));
    return { d: `M${p[0]} ${p[1]} C${p.slice(2, 8).join(" ")} C${p.slice(8).join(" ")} Z`, opacity: 1 };
  });
  return <AnimatedPath animatedProps={props} fill="none" stroke={colors.white} strokeWidth={STROKE} strokeLinejoin="round" />;
}

// The scan's loading character: one line that keeps turning into things
// you'd find in a ref.
export function FruitWave() {
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.value = withDelay(START_MS, withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1, false));
  }, [clock]);

  const line = useAnimatedProps(() => {
    const { step, next, turned } = where(clock.value);
    const a = STEPS[step];
    const b = STEPS[next];
    const take = Math.floor((clock.value * LOOP_MS) / TAKE_MS) % 2 === 0 ? 0 : 2.4;
    let d = "";
    for (let i = 0; i < SHAPE_POINTS; i++) {
      const wx = -WAVE_HALF + (2 * WAVE_HALF * i) / (SHAPE_POINTS - 1);
      const wy = -WAVE_HEIGHT * Math.sin(2 * Math.PI * ((WAVES * i) / (SHAPE_POINTS - 1) + clock.value * ROLLS));
      const ax = a ? a[i * 2] + WOBBLE * Math.sin(i * 0.55 + take) : wx;
      const ay = a ? a[i * 2 + 1] + WOBBLE * Math.cos(i * 0.7 + take) : wy;
      const bx = b ? b[i * 2] + WOBBLE * Math.sin(i * 0.55 + take) : wx;
      const by = b ? b[i * 2 + 1] + WOBBLE * Math.cos(i * 0.7 + take) : wy;
      d += `${i ? "L" : "M"}${(ax + (bx - ax) * turned).toFixed(1)} ${(ay + (by - ay) * turned).toFixed(1)}`;
    }
    return { d };
  });

  return (
    <Svg width={WIDTH} height={HEIGHT} viewBox={`${-WIDTH / 2} ${-HEIGHT / 2} ${WIDTH} ${HEIGHT}`}>
      {GROWN.map(({ step, leaf }) => (
        <Leaf key={step} clock={clock} step={step} leaf={leaf} />
      ))}
      <AnimatedPath animatedProps={line} fill="none" stroke={colors.white} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

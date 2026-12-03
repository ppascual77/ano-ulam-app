import { useEffect, useMemo } from "react";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { addDays, trendOf, type PriceItem } from "@/frontend/core/prices/utils/prices";
import { trendWindow } from "@/frontend/core/prices/utils/ingredientTrend";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
// "row": a price row's tiny week line in its trend color. "card": the
// ingredient sheet's price card, the chart's 30 days in the chart's colors
// (green line, accent dot on today), so it reads as a preview of the chart.
const VARIANTS = {
  row: { w: 44, h: 28, pad: 3, drawMs: 520, stroke: 2.2, dot: 2.8 },
  card: { w: 112, h: 44, pad: 5, drawMs: 700, stroke: 2, dot: 4 },
} as const;
const DOT_SPRING = { damping: 7, stiffness: 240, mass: 0.5 };

// The points of the last 7 days (plus the price before them, so a week with
// one new price still draws a line). Flat when there's only one price.
function weekPoints(item: PriceItem): number[] {
  const latest = item.daily.at(-1);
  if (!latest) return [];
  const cutoff = addDays(latest.date, -7);
  const start = Math.max(0, item.daily.findIndex((p) => p.date >= cutoff) - 1);
  const prices = item.daily.slice(start).map((p) => p.price);
  return prices.length > 1 ? prices : [prices[0], prices[0]];
}

function points(item: PriceItem, variant: keyof typeof VARIANTS): number[] {
  if (variant === "row") return weekPoints(item);
  const prices = trendWindow(item.daily).map((p) => p.price);
  return prices.length > 1 ? prices : [prices[0] ?? item.latestPrice, prices[0] ?? item.latestPrice];
}

// A tiny price chart, drawn in from the left when it appears (`delay`
// staggers a list or follows a sheet's entrance), ending in a dot on
// today's price. Instant with Reduce motion.
export function PriceSparkline({ item, delay = 0, variant = "row" }: { item: PriceItem; delay?: number; variant?: keyof typeof VARIANTS }) {
  const reduce = useReduceMotion();
  const v = VARIANTS[variant];
  const { w: W, h: H, pad: PAD } = v;
  const { d, length, end } = useMemo(() => {
    const pts = points(item, variant);
    const lo = Math.min(...pts);
    const span = Math.max(...pts) - lo || 1;
    const xy = pts.map((p, i) => [PAD + (i * (W - PAD * 2)) / (pts.length - 1), H - PAD - ((p - lo) / span) * (H - PAD * 2)] as const);
    // A flat week sits in the middle instead of on the floor.
    const flat = pts.every((p) => p === pts[0]);
    const line = flat ? xy.map(([x]) => [x, H / 2] as const) : xy;
    let len = 0;
    for (let i = 1; i < line.length; i++) len += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    return {
      d: line.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" "),
      length: Math.ceil(len) + 1,
      end: line.at(-1)!,
    };
  }, [item, variant, W, H, PAD]);

  const drawn = useSharedValue(reduce ? 1 : 0);
  const dot = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) {
      drawn.value = 1;
      dot.value = 1;
      return;
    }
    drawn.value = 0;
    drawn.value = withDelay(
      delay,
      withTiming(1, { duration: v.drawMs, easing: variant === "card" ? Easing.inOut(Easing.cubic) : Easing.out(Easing.cubic) }),
    );
    if (variant === "card") {
      dot.value = 0;
      dot.value = withDelay(delay + v.drawMs, withSpring(1, DOT_SPRING));
    }
  }, [item, delay, reduce, drawn, dot, variant, v.drawMs]);
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }));
  // Row: the dot just appears at the end. Card: it springs in, like the chart's.
  const dotProps = useAnimatedProps(() => ({
    r: variant === "card" ? v.dot * dot.value : v.dot,
    opacity: variant === "card" || drawn.value > 0.95 ? 1 : 0,
  }));
  const color = variant === "card" ? colors.primary : colors.trend[trendOf(item.pctChange)];
  const dotColor = variant === "card" ? colors.accent : color;

  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <AnimatedPath
        d={d}
        stroke={color}
        strokeWidth={v.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={length}
        animatedProps={lineProps}
      />
      <AnimatedCircle cx={end[0]} cy={end[1]} fill={dotColor} animatedProps={dotProps} />
    </Svg>
  );
}

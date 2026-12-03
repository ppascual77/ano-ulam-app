import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
  SlideInUp,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { Bell, Check, Eye, Pause, Play, Timer, X } from "lucide-react-native";
import { useShallow } from "zustand/react/shallow";
import { Text } from "@/frontend/components/ui/Text";
import { Button } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { extraLabel, formatClock, type StepTime } from "../../utils/stepTimers";
import { checkMark, timeLeft, timerState, useCookTimers, type CookTimer, type TimerSpec } from "../../store/useCookTimers";

// Cook mode's step timers, one capsule everywhere (the mock Patrick approved,
// 2026-12-03):
//   ready     white, outlined, the time and a green Start
//   running   an orange line runs clockwise along the border from the top
//             left as time passes; from halfway the capsule itself warms
//             with an orange tint that deepens to time's up
//   paused    grey, the line stops, the time blinks softly
//   done      the line closes the loop, holds a beat, then the capsule turns
//             solid orange (keeping the width it ran at), the bell swings
//             twice and it pulses 3 times. Extra time is in the banner.
//   check     (a step that says how to tell it's done) a green dot on the
//             border marks the check point; when the line reaches it the dot
//             pops and a card asks the step's question under the timer
//   early     "Yes, it's done": a quiet green "Done early", no ring
// The same capsule, smaller, sits under the progress bar for timers running
// on other steps.

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const EASE = Easing.out(Easing.cubic);

// Raw values for animated styles and the SVG (classes can't reach them).
const hexRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",");
const ACCENT_RGB = hexRgb(colors.accent);
const PRIMARY_RGB = hexRgb(colors.primary);
const INK_RGB = hexRgb(colors.ink.emphasis);
/** The tint's strength at time's up. */
const HEAT_MAX = 0.24;

// Done's sequence (ms after the line closes the loop).
const FLOOD_DELAY = 200;
const FLOOD_MS = 300;
const PULSE_DELAY = 550;
const PULSE_MS = 1100;
const PULSES = 3;

/** Re-renders every half second while `active`, for the countdown text. */
function useClock(active: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setTick((n) => n + 1), 500);
    return () => clearInterval(timer);
  }, [active]);
}

/** 0 -> 1 over the timer's run: animated on the UI thread while it runs
 *  (linear, to the end time), held while paused, full when done. */
function useTimerProgress(timer: CookTimer | undefined) {
  const progress = useSharedValue(0);
  const state = timer ? timerState(timer) : null;
  useEffect(() => {
    cancelAnimation(progress);
    if (!timer) {
      progress.value = 0;
      return;
    }
    if (timer.done) {
      progress.value = 1;
      return;
    }
    const left = timeLeft(timer);
    progress.value = timer.total > 0 ? 1 - left / timer.total : 0;
    if (state === "running") progress.value = withTiming(1, { duration: left * 1000, easing: Easing.linear });
  }, [state, timer?.endAt, timer?.total, timer?.left]);
  return progress;
}

// The border line: a capsule path from the top left (after its curve),
// clockwise, drawn as far as `progress` over a faint track.
function TimerEdge({
  width,
  height,
  progress,
  state,
  strokeWidth,
  mark,
  markOpen,
}: {
  width: number;
  height: number;
  progress: SharedValue<number>;
  state: "running" | "paused" | "done";
  strokeWidth: number;
  /** The check point along the run (0 to 1), or null. */
  mark: number | null;
  /** The line has reached it: the dot pops once. */
  markOpen: boolean;
}) {
  const inset = strokeWidth / 2 + 0.25;
  const w = width - inset * 2;
  const h = height - inset * 2;
  const r = h / 2;
  const d = `M ${inset + r} ${inset} H ${inset + w - r} A ${r} ${r} 0 0 1 ${inset + w - r} ${inset + h} H ${inset + r} A ${r} ${r} 0 0 1 ${inset + r} ${inset}`;
  const length = 2 * Math.max(w - 2 * r, 0) + 2 * Math.PI * r;
  const line = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - progress.value),
    // No dot of round cap before it's begun.
    strokeOpacity: progress.value > 0.002 ? 1 : 0,
  }));
  // Done: the closed line fades as the capsule floods orange.
  const fade = useSharedValue(1);
  useEffect(() => {
    fade.value = state === "done" ? withDelay(FLOOD_DELAY, withTiming(0, { duration: 250 })) : 1;
  }, [state]);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const pop = useSharedValue(1);
  useEffect(() => {
    if (markOpen) pop.value = withSequence(withTiming(2.1, { duration: 160, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 260, easing: EASE }));
  }, [markOpen]);
  const dotProps = useAnimatedProps(() => ({ r: 3.6 * pop.value }));
  if (width <= 0) return null;
  // Where the check point falls on the path: top edge, right curve, bottom
  // edge, left curve, in drawing order.
  let dot: [number, number] | null = null;
  if (mark != null) {
    const flat = Math.max(w - 2 * r, 0);
    let at = mark * length;
    if (at <= flat) dot = [inset + r + at, inset];
    else if ((at -= flat) <= Math.PI * r) dot = [inset + w - r + r * Math.cos(-Math.PI / 2 + at / r), inset + r + r * Math.sin(-Math.PI / 2 + at / r)];
    else if ((at -= Math.PI * r) <= flat) dot = [inset + w - r - at, inset + h];
    else {
      at -= flat;
      dot = [inset + r + r * Math.cos(Math.PI / 2 + at / r), inset + r + r * Math.sin(Math.PI / 2 + at / r)];
    }
  }
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width, height }, fadeStyle]}>
      <Svg width={width} height={height}>
        <Path d={d} fill="none" stroke={state === "paused" ? `rgba(${INK_RGB},0.12)` : `rgba(${PRIMARY_RGB},0.16)`} strokeWidth={strokeWidth - 0.5} />
        <AnimatedPath
          d={d}
          fill="none"
          stroke={state === "paused" ? colors.ink.subtle : colors.accent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={[length, length]}
          animatedProps={line}
        />
        {dot && <AnimatedCircle cx={dot[0]} cy={dot[1]} fill={colors.primary} stroke={colors.white} strokeWidth={1.5} animatedProps={dotProps} />}
      </Svg>
    </Animated.View>
  );
}

// The capsule's background, border line and done motion, shared by the
// step's timer and the small one on other steps.
function CapsuleShell({
  timer,
  height,
  strokeWidth,
  reduceMotion,
  className,
  children,
}: {
  timer: CookTimer;
  height: number;
  strokeWidth: number;
  reduceMotion: boolean;
  className: string;
  children: ReactNode;
}) {
  const state = timerState(timer);
  const progress = useTimerProgress(timer);
  const [size, setSize] = useState({ width: 0, height });
  // Done keeps the width it ran at, so it doesn't jump in size.
  const runWidth = useRef(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (state !== "done") runWidth.current = w;
    if (w !== size.width || h !== size.height) setSize({ width: w, height: h });
  };

  // From halfway, an orange tint deepening to time's up (eased in).
  const heat = useAnimatedStyle(() => {
    const k = Math.min(1, Math.max(0, (progress.value - 0.5) / 0.5));
    const e = k * k * (3 - 2 * k);
    return { backgroundColor: `rgba(${ACCENT_RGB},${(e * HEAT_MAX).toFixed(3)})` };
  });

  // Done: orange floods in, then the capsule pulses with a halo, 3 times.
  const flood = useSharedValue(state === "done" ? 1 : 0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(pulse);
    if (state !== "done") {
      flood.value = 0;
      pulse.value = 0;
      return;
    }
    // Finished unseen: shown done, without the show.
    if (!timer.ringing || reduceMotion) {
      flood.value = 1;
      return;
    }
    flood.value = withDelay(FLOOD_DELAY, withTiming(1, { duration: FLOOD_MS, easing: EASE }));
    pulse.value = withDelay(PULSE_DELAY, withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: PULSE_MS, easing: Easing.out(Easing.quad) })), PULSES, false));
  }, [state]);
  const floodStyle = useAnimatedStyle(() => ({ opacity: flood.value }));
  const bumpStyle = useAnimatedStyle(() => {
    // A quick swell early in each pulse, then back.
    const p = pulse.value;
    const bump = p < 0.18 ? p / 0.18 : p < 0.4 ? 1 - (p - 0.18) / 0.22 : 0;
    return { transform: [{ scale: 1 + 0.045 * bump }] };
  });
  const haloStyle = useAnimatedStyle(() => ({
    opacity: pulse.value > 0 ? 0.5 * (1 - pulse.value) : 0,
    transform: [{ scaleX: 1 + (12 / Math.max(size.width, 1)) * 2 * pulse.value }, { scaleY: 1 + (12 / height) * 2 * pulse.value }],
  }));

  const bg = state === "paused" ? "bg-ink-emphasis/5" : state === "early" ? "bg-tinted-bg" : "bg-white";
  return (
    <Animated.View style={bumpStyle}>
      <Animated.View
        pointerEvents="none"
        style={[{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: 999, backgroundColor: colors.accent }, haloStyle]}
      />
      <View
        onLayout={onLayout}
        className={`flex-row items-center overflow-hidden rounded-full ${bg} ${className}`}
        style={{ height, minWidth: state === "done" && runWidth.current > 0 ? runWidth.current : undefined }}
      >
        {state === "running" && <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }, heat]} />}
        <Animated.View
          pointerEvents="none"
          style={[{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, backgroundColor: colors.accent }, floodStyle]}
        />
        {state !== "early" && (
          <TimerEdge
            width={size.width}
            height={size.height}
            progress={progress}
            state={state}
            strokeWidth={strokeWidth}
            mark={checkMark(timer)}
            markOpen={timer.check?.state === "open"}
          />
        )}
        {children}
      </View>
    </Animated.View>
  );
}

/** The bell, swinging twice when it rings. */
function RingingBell({ size, color, ringing, reduceMotion }: { size: number; color: string; ringing: boolean; reduceMotion: boolean }) {
  const swing = useSharedValue(0);
  useEffect(() => {
    if (!ringing || reduceMotion) return;
    const step = (deg: number) => withTiming(deg, { duration: 90, easing: Easing.inOut(Easing.quad) });
    swing.value = withDelay(PULSE_DELAY, withRepeat(withSequence(step(16), step(-12), step(7), step(-3), step(0)), 2, false));
  }, [ringing]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -size * 0.38 }, { rotate: `${swing.value}deg` }, { translateY: size * 0.38 }] }));
  return (
    <Animated.View style={style}>
      <Bell color={color} size={size} strokeWidth={2.4} />
    </Animated.View>
  );
}

/** Paused: the time blinks softly. */
function BlinkingText({ blink, reduceMotion, children, className }: { blink: boolean; reduceMotion: boolean; children: string; className: string }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(opacity);
    opacity.value = 1;
    if (blink && !reduceMotion) opacity.value = withRepeat(withSequence(withTiming(0.35, { duration: 800 }), withTiming(1, { duration: 800 })), -1, false);
  }, [blink]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={style}>
      <Text className={className} style={{ fontVariant: ["tabular-nums"] }}>
        {children}
      </Text>
    </Animated.View>
  );
}

function IconButton({ onPress, label, children }: { onPress: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} className="h-9 w-9 items-center justify-center rounded-full active:bg-ink-emphasis/10">
      {children}
    </Pressable>
  );
}

const CHIP_HEIGHT = 44;

/** Hands-free's lead-in on the next timer: its Start fills up over the
 *  seconds left ("Starts in 4"), a tap starts it now, ✕ is "Not yet". */
type LeadIn = { startsAt: number; onNotYet: () => void };

function LeadInChip({ time, leadIn, onStart, reduceMotion }: { time: StepTime; leadIn: LeadIn; onStart: () => void; reduceMotion: boolean }) {
  useClock(true);
  const fill = useSharedValue(0);
  useEffect(() => {
    const left = Math.max(0, leadIn.startsAt - Date.now());
    fill.value = 0;
    fill.value = withTiming(1, { duration: left, easing: Easing.linear });
    return () => cancelAnimation(fill);
  }, [leadIn.startsAt]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const seconds = Math.max(1, Math.ceil((leadIn.startsAt - Date.now()) / 1000));
  return (
    <Animated.View
      entering={reduceMotion ? FadeIn.duration(200) : FadeIn.duration(250)}
      className="h-11 flex-row items-center gap-2.5 self-start rounded-full border-2 border-primary/20 bg-white pl-3.5 pr-1"
    >
      <Timer color={colors.primary} size={18} strokeWidth={2.4} />
      <Text className="font-inter-bold text-body-lg text-ink-emphasis">{time.short}</Text>
      <Pressable
        onPress={onStart}
        accessibilityRole="button"
        accessibilityLabel={`${time.short} timer starts in ${seconds} seconds. Start it now`}
        className="ml-0.5 h-9 flex-row items-center overflow-hidden rounded-full bg-primary/40 active:opacity-80"
      >
        <Animated.View pointerEvents="none" className="absolute bottom-0 left-0 top-0 bg-primary" style={fillStyle} />
        <View className="flex-row items-center gap-1.5 pl-3 pr-3.5">
          <Play color={colors.white} fill={colors.white} size={11} />
          <Text className="font-inter-semibold text-small text-white" style={{ fontVariant: ["tabular-nums"] }}>
            {`Starts in ${seconds}`}
          </Text>
        </View>
      </Pressable>
      <IconButton onPress={leadIn.onNotYet} label="Not yet, start it later myself">
        <X color={colors.ink.emphasis} size={16} strokeWidth={2.6} />
      </IconButton>
    </Animated.View>
  );
}

/** One time in the step: ready to start, or the timer itself. */
function StepTimerChip({
  time,
  timer,
  onStart,
  leadIn,
  reduceMotion,
}: {
  time: StepTime;
  timer: CookTimer | undefined;
  onStart: () => void;
  leadIn: LeadIn | null;
  reduceMotion: boolean;
}) {
  const { pause, resume, stop } = useCookTimers(useShallow((s) => ({ pause: s.pause, resume: s.resume, stop: s.stop })));
  const state = timer ? timerState(timer) : null;
  useClock(state === "running");

  if (!timer && leadIn) return <LeadInChip time={time} leadIn={leadIn} onStart={onStart} reduceMotion={reduceMotion} />;

  if (!timer) {
    return (
      <Animated.View
        entering={reduceMotion ? FadeIn.duration(200) : FadeInDown.duration(320).easing(EASE)}
        className="h-11 flex-row items-center gap-2.5 self-start rounded-full border-2 border-primary/20 bg-white pl-3.5 pr-1"
      >
        <Timer color={colors.primary} size={18} strokeWidth={2.4} />
        <Text className="font-inter-bold text-body-lg text-ink-emphasis">
          {time.short}
          {time.hint && <Text className="font-inter-regular text-small text-ink-subtle">{` ${time.hint}`}</Text>}
        </Text>
        <Pressable
          onPress={onStart}
          accessibilityRole="button"
          accessibilityLabel={`Start a ${time.short} timer`}
          className="ml-0.5 h-9 flex-row items-center gap-1.5 rounded-full bg-primary pl-3 pr-3.5 active:opacity-80"
        >
          <Play color={colors.white} fill={colors.white} size={11} />
          <Text className="font-inter-semibold text-small text-white">Start</Text>
        </Pressable>
      </Animated.View>
    );
  }

  if (state === "early") {
    return (
      <Animated.View entering={FadeIn.duration(200)} className="self-start">
        <CapsuleShell timer={timer} height={CHIP_HEIGHT} strokeWidth={2.5} reduceMotion={reduceMotion} className="gap-2.5 pl-3.5 pr-1">
          <Check color={colors.primary} size={18} strokeWidth={2.8} />
          <Text className="font-inter-bold text-body-lg text-primary">
            Done early
            <Text className="font-inter-regular text-small text-ink-subtle">{` at ${formatClock(timer.early ?? 0)}`}</Text>
          </Text>
          <IconButton onPress={() => stop(timer.id)} label="Dismiss timer">
            <X color={colors.ink.emphasis} size={16} strokeWidth={2.6} />
          </IconButton>
        </CapsuleShell>
      </Animated.View>
    );
  }

  const done = state === "done";
  const paused = state === "paused";
  return (
    <View className="self-start">
      <CapsuleShell timer={timer} height={CHIP_HEIGHT} strokeWidth={2.5} reduceMotion={reduceMotion} className="gap-2.5 pl-3.5 pr-1">
        {done ? (
          <RingingBell size={18} color={colors.white} ringing={timer.ringing} reduceMotion={reduceMotion} />
        ) : (
          <Timer color={paused ? colors.ink.subtle : colors.primary} size={18} strokeWidth={2.4} />
        )}
        {done ? (
          <Animated.View entering={FadeIn.delay(reduceMotion ? 0 : FLOOD_DELAY + 100).duration(250)} className="flex-1">
            <Text className="font-inter-bold text-body-lg text-white">Done</Text>
          </Animated.View>
        ) : (
          <BlinkingText blink={paused} reduceMotion={reduceMotion} className={`font-inter-bold text-body-lg ${paused ? "text-ink-subtle" : "text-ink-emphasis"}`}>
            {formatClock(timeLeft(timer))}
          </BlinkingText>
        )}
        <View className="ml-0.5 flex-row items-center">
          {!done && (
            <IconButton onPress={() => (paused ? resume(timer.id) : pause(timer.id))} label={paused ? "Resume timer" : "Pause timer"}>
              {paused ? (
                <Play color={colors.ink.emphasis} fill={colors.ink.emphasis} size={14} />
              ) : (
                <Pause color={colors.ink.emphasis} fill={colors.ink.emphasis} size={14} />
              )}
            </IconButton>
          )}
          <IconButton onPress={() => stop(timer.id)} label={done ? "Dismiss timer" : "Stop timer"}>
            <X color={done ? colors.white : colors.ink.emphasis} size={16} strokeWidth={2.6} />
          </IconButton>
        </View>
      </CapsuleShell>
    </View>
  );
}

/** Check time: the step's own question, under its timer. The timer keeps
 *  running while it's open; ignored, it folds away at time's up. */
function CheckCard({ timer, reduceMotion }: { timer: CookTimer; reduceMotion: boolean }) {
  const { answerCheck, doneEarly } = useCookTimers(useShallow((s) => ({ answerCheck: s.answerCheck, doneEarly: s.doneEarly })));
  if (!timer.check) return null;
  return (
    <Animated.View
      entering={reduceMotion ? FadeIn.duration(200) : FadeInDown.duration(320).easing(EASE)}
      exiting={FadeOut.duration(150)}
      className="mt-2.5 rounded-2xl border border-ink-emphasis/10 bg-white p-3"
      style={{ shadowColor: colors.black, shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}
      accessibilityLiveRegion="polite"
    >
      <View className="flex-row items-start gap-2.5">
        <View className="h-8 w-8 items-center justify-center rounded-full bg-tinted-bg">
          <Eye color={colors.primary} size={16} strokeWidth={2.2} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-regular text-small text-ink-subtle">{`Check the ${timer.label.toLowerCase()}`}</Text>
          <Text className="font-inter-bold text-body-lg text-ink-emphasis">{timer.check.question}</Text>
        </View>
      </View>
      <View className="mt-3 flex-row gap-1.5">
        <Pressable
          onPress={() => doneEarly(timer.id)}
          accessibilityRole="button"
          className="h-10 flex-1 items-center justify-center rounded-full bg-primary active:opacity-80"
        >
          <Text className="font-inter-semibold text-small text-white">Yes, it&apos;s done</Text>
        </Pressable>
        <Pressable
          onPress={() => answerCheck(timer.id)}
          accessibilityRole="button"
          className="h-10 flex-1 items-center justify-center rounded-full bg-ink-emphasis/5 active:bg-ink-emphasis/10"
        >
          <Text className="font-inter-semibold text-small text-ink-emphasis">Not yet</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

/** A step's times, under its text: one capsule each, side by side. */
export function StepTimers({
  times,
  specFor,
  onStart,
  leadIn,
  reduceMotion,
}: {
  times: StepTime[];
  /** The timer's id and labels for the step's `i`th time. */
  specFor: (i: number) => TimerSpec;
  onStart: (spec: TimerSpec) => void;
  /** Hands-free is about to start the `index`th time's timer. */
  leadIn?: (LeadIn & { index: number }) | null;
  reduceMotion: boolean;
}) {
  const ids = times.map((_, i) => specFor(i).id);
  const timers = useCookTimers(useShallow((s) => ids.map((id) => s.timers[id])));
  if (times.length === 0) return null;
  return (
    <View className="mt-6 flex-row flex-wrap gap-2">
      {times.map((time, i) => {
        const timer = timers[i];
        const asking = timer?.check?.state === "open" && !timer.done && timer.early == null;
        return (
          <View key={ids[i]} className={asking ? "w-full" : ""}>
            <StepTimerChip
              time={time}
              timer={timer}
              onStart={() => onStart(specFor(i))}
              leadIn={leadIn && leadIn.index === i ? leadIn : null}
              reduceMotion={reduceMotion}
            />
            {asking && <CheckCard timer={timer} reduceMotion={reduceMotion} />}
          </View>
        );
      })}
    </View>
  );
}

function AwayPill({ timer, onPress, reduceMotion }: { timer: CookTimer; onPress: () => void; reduceMotion: boolean }) {
  const state = timerState(timer);
  useClock(state === "running");
  const done = state === "done";
  const left = formatClock(timeLeft(timer));
  return (
    <Animated.View entering={reduceMotion ? FadeIn.duration(200) : FadeInDown.springify().damping(14)} exiting={FadeOut.duration(150)}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${timer.label} timer, ${done ? "done" : `${left} left`}. Go to step ${timer.step + 1}`}
      >
        <CapsuleShell timer={timer} height={32} strokeWidth={2} reduceMotion={reduceMotion} className="gap-1.5 pl-2.5 pr-3">
          {done ? (
            <RingingBell size={14} color={colors.white} ringing={timer.ringing} reduceMotion={reduceMotion} />
          ) : (
            <Timer color={state === "paused" ? colors.ink.subtle : colors.primary} size={14} strokeWidth={2.4} />
          )}
          <Text className={`font-inter-bold text-small ${done ? "text-white" : state === "paused" ? "text-ink-subtle" : "text-primary"}`} style={{ fontVariant: ["tabular-nums"] }}>
            {done ? "Done" : left}
          </Text>
          <Text className={`font-inter-regular text-small ${done ? "text-white" : "text-ink-subtle"}`}>{timer.label}</Text>
        </CapsuleShell>
      </Pressable>
    </Animated.View>
  );
}

/** Under the progress bar: this meal's timers that belong to other steps
 *  (the one on screen shows in the step itself). Tap one to go to its step. */
export function AwayTimers({ mealKey, step, onGo, reduceMotion }: { mealKey: string; step: number; onGo: (step: number) => void; reduceMotion: boolean }) {
  const away = useCookTimers(
    useShallow((s) =>
      Object.values(s.timers)
        .filter((t) => t.mealKey === mealKey && t.step !== step && t.early == null)
        .sort((a, b) => a.step - b.step),
    ),
  );
  if (away.length === 0) return null;
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} className="mt-2">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-5 py-1">
        {away.map((t) => (
          <AwayPill key={t.id} timer={t} onPress={() => onGo(t.step)} reduceMotion={reduceMotion} />
        ))}
      </ScrollView>
    </Animated.View>
  );
}

/** Time's up, over the top of cook mode: one at a time, oldest first. */
export function TimerBanner({
  timer,
  currentStep,
  top,
  onGo,
  reduceMotion,
}: {
  timer: CookTimer | null;
  currentStep: number;
  top: number;
  onGo: (step: number) => void;
  reduceMotion: boolean;
}) {
  const { addTime, stop } = useCookTimers(useShallow((s) => ({ addTime: s.addTime, stop: s.stop })));
  if (!timer) return null;
  return (
    <Animated.View
      key={timer.id}
      entering={reduceMotion ? FadeIn.duration(200) : SlideInUp.springify().damping(18)}
      exiting={reduceMotion ? FadeOut.duration(150) : FadeOutUp.duration(200)}
      className="absolute left-3 right-3 z-20 rounded-3xl border border-ink-emphasis/10 bg-white p-3"
      style={{ top, shadowColor: colors.black, shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 12 }}
      accessibilityLiveRegion="assertive"
    >
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-accent">
          <RingingBell size={18} color={colors.white} ringing reduceMotion={reduceMotion} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-bold text-body-lg text-ink-emphasis">{`Time's up: ${timer.label.toLowerCase()}`}</Text>
          <Text className="font-inter-regular text-small text-ink-subtle">{`Step ${timer.step + 1} · ${timer.short} timer`}</Text>
        </View>
      </View>
      <View className="mt-3 flex-row gap-1.5">
        <View className="flex-1">
          <Button variant="muted" label={extraLabel(timer.extra)} accessibilityLabel={`Add ${extraLabel(timer.extra).slice(1)}`} onPress={() => addTime(timer.id, timer.extra)} />
        </View>
        {timer.step !== currentStep && (
          <View className="flex-1">
            <Button variant="muted" label="Go to step" onPress={() => onGo(timer.step)} />
          </View>
        )}
        <View className="flex-1">
          <Button label="Done" onPress={() => stop(timer.id)} />
        </View>
      </View>
    </Animated.View>
  );
}

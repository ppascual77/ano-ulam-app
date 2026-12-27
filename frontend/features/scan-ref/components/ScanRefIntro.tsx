import { type RefObject, useEffect } from "react";
import { StyleSheet, View, type ViewInstance } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, FadeInDown, interpolate, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { INTRO_DOT_REST_MS, PageIntro, type IntroSize } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { ViewfinderCorners } from "./ViewfinderCorners";

const SAMPLE_PHOTO = require("@/assets/scan/open-ref.jpg");
const PHOTO_SIZE = { width: 905, height: 948 };

// A quick glance at what Scan your ref does, which also shows how to take
// the photo, on the camera's black:
//   0.0s   "One photo. / Ulam ideas." rises in
//   0.3s   a camera frame opens, the ref small and crooked in it
//   0.9s   the camera straightens and moves in until the ref fills the frame
//   2.0s   the corners lock on, in green
//   2.2s   a light passes down it, and what's inside gets named on the way
//   3.2s   "Get every shelf in the frame." gives way to "no typing needed!"
//   4.1s   everything collapses into one dot
//   4.82s  (once the dot has settled) the cover fades to the camera as the
//          dot flies down and becomes its shutter (see PageIntro)
const FRAME_AT = 300;
const AIM_AT = 900;
const AIM_MS = 1100;
const LOCK_AT = AIM_AT + AIM_MS;
const BEAM_AT = LOCK_AT + 200;
const BEAM_MS = 900;
const BEAM = 56;
const BEAM_COLORS = ["rgba(223,243,227,0)", "rgba(223,243,227,0.45)"] as const;
const NOTE_AT = 3200;
const COLLAPSE_AT = 4100;
const COLLAPSE_MS = 380;
const DOT_AT = COLLAPSE_AT + 60;
const FLY_AT = DOT_AT + INTRO_DOT_REST_MS;
const POP_SPRING = { damping: 11, stiffness: 220, mass: 0.6 };

// The camera finding the ref: too far and off to one side, then straight
// at it, then close enough to fill the frame.
const AIM = [0, 0.45, 1];
const AIM_SCALE = [0.5, 0.58, 1];
const AIM_X = [0.15, 0, 0];
const AIM_Y = [0.1, 0, 0];
const AIM_TILT = [7, 0, 0];

// Where each name sits on the photo (its center, 0 to 1), over the thing
// itself; it pops in as the light gets there.
const FOUND = [
  { label: "Rice", x: 0.5, y: 0.41 },
  { label: "Eggs", x: 0.25, y: 0.63 },
  { label: "Mango", x: 0.78, y: 0.65 },
  { label: "Tomatoes", x: 0.23, y: 0.87 },
  { label: "Chicken", x: 0.73, y: 0.86 },
];
// Room to center a label of any length on its spot.
const LABEL_BOX = 140;

const collapsePoint = (size: IntroSize) => ({ x: size.w / 2, y: size.h / 2 });

function FoundName({ label, delay }: { label: string; delay: number }) {
  const pop = useSharedValue(0);
  useEffect(() => {
    pop.value = withDelay(delay, withSpring(1, POP_SPRING));
  }, [pop, delay]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 2), transform: [{ scale: 0.5 + 0.5 * pop.value }] }));
  return (
    <Animated.View style={style}>
      <View className="flex-row items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 shadow-sm">
        <View className="h-1.5 w-1.5 rounded-full bg-trend-down" />
        <Text className="font-inter-bold text-small text-primary">{label}</Text>
      </View>
    </Animated.View>
  );
}

function RefScene({ size }: { size: IntroSize }) {
  // As wide as fits, but never so tall it meets the note or "Tap to skip".
  const aspect = PHOTO_SIZE.width / PHOTO_SIZE.height;
  const height = Math.min((size.w * 0.8) / aspect, size.h * 0.42);
  const width = height * aspect;

  const frame = useSharedValue(0);
  const aim = useSharedValue(0);
  const lock = useSharedValue(0);
  const beam = useSharedValue(0);
  const note = useSharedValue(0);
  const collapse = useSharedValue(0);
  useEffect(() => {
    frame.value = withDelay(FRAME_AT, withTiming(1, { duration: 350, easing: Easing.out(Easing.cubic) }));
    aim.value = withDelay(AIM_AT, withTiming(1, { duration: AIM_MS, easing: Easing.inOut(Easing.cubic) }));
    lock.value = withDelay(LOCK_AT, withSpring(1, POP_SPRING));
    beam.value = withDelay(BEAM_AT, withTiming(1, { duration: BEAM_MS, easing: Easing.linear }));
    note.value = withDelay(NOTE_AT, withSpring(1, POP_SPRING));
    collapse.value = withDelay(COLLAPSE_AT, withTiming(1, { duration: COLLAPSE_MS, easing: Easing.in(Easing.cubic) }));
  }, [frame, aim, lock, beam, note, collapse]);
  const frameStyle = useAnimatedStyle(() => ({ opacity: frame.value, transform: [{ scale: 0.94 + 0.06 * frame.value }] }));
  const refStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(aim.value, AIM, AIM_X) * width },
      { translateY: interpolate(aim.value, AIM, AIM_Y) * height },
      { rotate: `${interpolate(aim.value, AIM, AIM_TILT)}deg` },
      { scale: interpolate(aim.value, AIM, AIM_SCALE) },
    ],
  }));
  // Green corners close in over the white ones.
  const lockStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, lock.value * 2), transform: [{ scale: 1.08 - 0.08 * lock.value }] }));
  const searchStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - lock.value * 2) }));
  const beamStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, 8 * beam.value, 8 * (1 - beam.value))),
    transform: [{ translateY: beam.value * height - BEAM }],
  }));
  const tipStyle = useAnimatedStyle(() => ({ opacity: frame.value * Math.max(0, 1 - note.value * 2) }));
  const noteStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, note.value * 2 - 0.6)), transform: [{ scale: 0.6 + 0.4 * note.value }, { rotate: "-4deg" }] }));
  // The whole scene shrinks into the middle of the screen (where the dot
  // appears) and fades.
  const collapseStyle = useAnimatedStyle(() => ({ opacity: 1 - collapse.value, transform: [{ scale: 1 - 0.85 * collapse.value }] }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, collapseStyle]}>
      <Animated.View entering={FadeInDown.duration(500)} style={{ alignItems: "center", marginTop: size.h * 0.12 }}>
        <Text className="font-inter-medium text-subheading text-white/60">One photo.</Text>
        <Text className="font-inter-extrabold text-subhero tracking-display text-white">
          Ulam ideas<Text className="text-accent">.</Text>
        </Text>
      </Animated.View>

      <Animated.View style={[{ width, height, alignSelf: "center", marginTop: size.h * 0.045 }, frameStyle]}>
        <View className="flex-1 overflow-hidden rounded-3xl bg-ink-emphasis">
          <Animated.View style={[{ width: "100%", height: "100%" }, refStyle]}>
            <View className="flex-1 overflow-hidden rounded-3xl">
              <Image source={SAMPLE_PHOTO} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            </View>
          </Animated.View>
          <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0, height: BEAM }, beamStyle]}>
            <LinearGradient colors={BEAM_COLORS} style={{ flex: 1 }} />
            <View className="h-0.5 bg-tinted-bg" />
          </Animated.View>
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, searchStyle]}>
          <ViewfinderCorners />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, lockStyle]}>
          <ViewfinderCorners locked />
        </Animated.View>
        {FOUND.map(({ label, x, y }) => (
          <View key={label} className="absolute items-center" style={{ width: LABEL_BOX, left: x * width - LABEL_BOX / 2, top: y * height - 12 }}>
            <FoundName label={label} delay={BEAM_AT + y * BEAM_MS} />
          </View>
        ))}
      </Animated.View>

      <View className="mt-5 h-12 items-center">
        <Animated.View style={tipStyle}>
          <Text className="font-inter-semibold text-body text-white">Get every shelf in the frame.</Text>
        </Animated.View>
        <Animated.View style={[{ position: "absolute", top: 0 }, noteStyle]}>
          <Text className="font-handwritten text-heading-lg text-brand-orange">no typing needed!</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

type ScanRefIntroProps = {
  active: boolean;
  targetRef: RefObject<ViewInstance | null>;
  onDone: () => void;
};

export function ScanRefIntro({ active, targetRef, onDone }: ScanRefIntroProps) {
  return (
    <PageIntro
      active={active}
      targetRef={targetRef}
      onDone={onDone}
      dotStart={collapsePoint}
      dotAt={DOT_AT}
      flyAt={FLY_AT}
      landColor={colors.white}
      tone="dark"
      accessibilityLabel="Scan your ref: take one photo of your open ref, every shelf in the frame, and get ulam ideas from what's inside, no typing needed."
    >
      {(size) => <RefScene size={size} />}
    </PageIntro>
  );
}

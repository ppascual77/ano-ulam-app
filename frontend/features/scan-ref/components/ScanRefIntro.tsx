import { type RefObject, useEffect } from "react";
import { StyleSheet, View, type ViewInstance } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { INTRO_DOT_REST_MS, PageIntro, type IntroSize } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";

// A quick glance at what Scan your ref does, on the camera's black:
//   0.0s   "One photo. / Ulam ideas." rises in
//   0.35s  an open ref springs in, already in the camera's corners
//   0.8s   a light passes down it, and what's inside gets named on the way
//   2.0s   "no typing needed!" (handwritten) pops in
//   2.9s   everything collapses into one dot
//   3.62s  (once the dot has settled) the cover fades to the camera as the
//          dot flies down and becomes its shutter (see PageIntro)
const PHOTO = require("@/assets/scan/scan-hero.jpg");
const PHOTO_ASPECT = 506 / 540;
const PHOTO_AT = 350;
const BEAM_AT = 800;
const BEAM_MS = 1100;
const BEAM = 56;
const BEAM_COLORS = ["rgba(223,243,227,0)", "rgba(223,243,227,0.45)"] as const;
const NOTE_AT = 2000;
const COLLAPSE_AT = 2900;
const COLLAPSE_MS = 380;
const DOT_AT = COLLAPSE_AT + 60;
const FLY_AT = DOT_AT + INTRO_DOT_REST_MS;
const POP_SPRING = { damping: 11, stiffness: 220, mass: 0.6 };

// Where each name sits on the photo (its center, 0 to 1), over the thing
// itself; it pops in as the light gets there.
const FOUND = [
  { label: "Eggs", x: 0.27, y: 0.29 },
  { label: "Chicken", x: 0.74, y: 0.35 },
  { label: "Tomatoes", x: 0.38, y: 0.66 },
  { label: "Milk", x: 0.6, y: 0.48 },
  { label: "Peppers", x: 0.8, y: 0.79 },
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
  const height = Math.min((size.w * 0.78) / PHOTO_ASPECT, size.h * 0.42);
  const frame = { width: height * PHOTO_ASPECT, height };

  const photo = useSharedValue(0);
  const beam = useSharedValue(0);
  const note = useSharedValue(0);
  const collapse = useSharedValue(0);
  useEffect(() => {
    photo.value = withDelay(PHOTO_AT, withSpring(1, POP_SPRING));
    beam.value = withDelay(BEAM_AT, withTiming(1, { duration: BEAM_MS, easing: Easing.linear }));
    note.value = withDelay(NOTE_AT, withSpring(1, POP_SPRING));
    collapse.value = withDelay(COLLAPSE_AT, withTiming(1, { duration: COLLAPSE_MS, easing: Easing.in(Easing.cubic) }));
  }, [photo, beam, note, collapse]);
  const photoStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, photo.value * 2), transform: [{ scale: 0.85 + 0.15 * photo.value }] }));
  const beamStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, 8 * beam.value, 8 * (1 - beam.value)),
    transform: [{ translateY: beam.value * height - BEAM }],
  }));
  const noteStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, note.value), transform: [{ scale: 0.6 + 0.4 * note.value }, { rotate: "-4deg" }] }));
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

      <Animated.View style={[frame, { alignSelf: "center", marginTop: size.h * 0.045 }, photoStyle]}>
        <View className="flex-1 overflow-hidden rounded-3xl">
          <Image source={PHOTO} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0, height: BEAM }, beamStyle]}>
            <LinearGradient colors={BEAM_COLORS} style={{ flex: 1 }} />
            <View className="h-0.5 bg-tinted-bg" />
          </Animated.View>
        </View>
        {FOUND.map(({ label, x, y }) => (
          <View key={label} className="absolute items-center" style={{ width: LABEL_BOX, left: x * frame.width - LABEL_BOX / 2, top: y * height - 12 }}>
            <FoundName label={label} delay={BEAM_AT + y * BEAM_MS} />
          </View>
        ))}
      </Animated.View>

      <Animated.View style={[{ alignItems: "center", marginTop: 24 }, noteStyle]}>
        <Text className="font-handwritten text-heading-lg text-brand-orange">no typing needed!</Text>
      </Animated.View>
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
      accessibilityLabel="Scan your ref: take one photo of your open ref and get ulam ideas from what's inside, no typing needed."
    >
      {(size) => <RefScene size={size} />}
    </PageIntro>
  );
}

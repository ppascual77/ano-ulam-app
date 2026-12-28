import { useEffect, useMemo } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { Text } from "@/frontend/components/ui/Text";
import { usePreferredMeals } from "@/frontend/core/meals/hooks/usePreferredMeals";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import { FoundChip } from "@/frontend/features/scan-ref/components/FoundChip";
import { ViewfinderCorners } from "@/frontend/features/scan-ref/components/ViewfinderCorners";
import { REEL_HEIGHT, useReelTick } from "./useReelTick";

// Scan your ref: a light passes down a photo of an open ref, what's inside
// gets named, then the photo steps aside for meals made with it. Reduce
// motion: the photo with its meals.
const BEAT_MS = 400;
const BEAM_BEAT = 1;
const NAMES_FROM = 2;
const ASIDE_BEAT = 8;
const MEALS_FROM = 9;
const BEATS = 18;

const PHOTO = { width: 184, height: 193 };
const ASIDE_SCALE = 0.68;
const ASIDE_X = -88;
const MEALS_WIDTH = 156;
const BEAM = 44;
const BEAM_COLORS = ["rgba(223,243,227,0)", "rgba(223,243,227,0.45)"] as const;
const EASE = Easing.out(Easing.cubic);
const MOVE = { duration: 420, easing: Easing.inOut(Easing.cubic) };

// Over the thing itself in the photo (its middle, 0 to 1), top to bottom.
const FOUND = [
  { label: "Rice", x: 0.5, y: 0.4 },
  { label: "Eggs", x: 0.26, y: 0.63 },
  { label: "Tomatoes", x: 0.28, y: 0.87 },
  { label: "Chicken", x: 0.74, y: 0.74 },
];
const LABEL_BOX = 120;
// Meals that make sense for that ref.
const FROM_THIS_REF = /chicken|manok|tinola|torta|itlog|egg|sarciado|afritada/i;
const MEALS = 3;

function MealRow({ meal, shown, reduce }: { meal: MealType; shown: boolean; reduce: boolean }) {
  const at = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    at.value = reduce ? (shown ? 1 : 0) : withTiming(shown ? 1 : 0, { duration: shown ? 320 : 200, easing: EASE });
  }, [shown, reduce, at]);
  const style = useAnimatedStyle(() => ({ opacity: at.value, transform: [{ translateX: (1 - at.value) * 24 }] }));
  return (
    <Animated.View style={style}>
      <View className="flex-row items-center gap-2 rounded-xl bg-white p-1.5 shadow-sm">
        <Image source={resolveMealImage(meal)} style={{ width: 44, height: 44, borderRadius: 8 }} contentFit="cover" />
        <Text numberOfLines={2} className="flex-1 font-inter-semibold text-small text-ink-emphasis">
          {meal.name}
        </Text>
      </View>
    </Animated.View>
  );
}

export function ScanReel({ active, reduceMotion }: { active: boolean; reduceMotion: boolean }) {
  const { meals } = usePreferredMeals();
  const picks = useMemo(() => {
    const withPhoto = meals.filter((m) => m.image_url);
    const fitting = withPhoto.filter((m) => FROM_THIS_REF.test(m.name));
    return [...fitting, ...withPhoto.filter((m) => !fitting.includes(m))].slice(0, MEALS);
  }, [meals]);
  const tick = useReelTick(active && !reduceMotion, BEAT_MS);
  const beat = reduceMotion ? BEATS - 1 : tick % BEATS;
  const aside = beat >= ASIDE_BEAT;

  const move = useSharedValue(reduceMotion ? 1 : 0);
  const beam = useSharedValue(0);
  useEffect(() => {
    move.value = reduceMotion ? 1 : withTiming(aside ? 1 : 0, MOVE);
  }, [aside, reduceMotion, move]);
  const beaming = !reduceMotion && beat >= BEAM_BEAT && beat < ASIDE_BEAT;
  useEffect(() => {
    beam.value = 0;
    if (beaming) beam.value = withDelay(60, withTiming(1, { duration: 1700, easing: Easing.linear }));
  }, [beaming, beam]);

  const photoStyle = useAnimatedStyle(() => ({ transform: [{ translateX: ASIDE_X * move.value }, { scale: 1 - (1 - ASIDE_SCALE) * move.value }] }));
  const beamStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, 8 * beam.value, 8 * (1 - beam.value))),
    transform: [{ translateY: beam.value * PHOTO.height - BEAM }],
  }));

  return (
    <View style={{ height: REEL_HEIGHT }} className="items-center justify-center overflow-hidden rounded-3xl bg-mood-bg">
      <Animated.View style={[PHOTO, photoStyle]}>
        <View className="flex-1 overflow-hidden rounded-2xl bg-ink-emphasis">
          <Image source={require("@/assets/scan/open-ref.jpg")} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0, height: BEAM }, beamStyle]}>
            <LinearGradient colors={BEAM_COLORS} style={{ flex: 1 }} />
            <View className="h-0.5 bg-tinted-bg" />
          </Animated.View>
          <ViewfinderCorners locked={beat >= NAMES_FROM + FOUND.length} />
        </View>
        {FOUND.map(({ label, x, y }, i) => (
          <View key={label} className="absolute items-center" style={{ width: LABEL_BOX, left: x * PHOTO.width - LABEL_BOX / 2, top: y * PHOTO.height - 11 }}>
            <FoundChip label={label} shown={beat >= NAMES_FROM + i} />
          </View>
        ))}
      </Animated.View>
      <View pointerEvents="none" className="absolute bottom-0 right-4 top-0 justify-center gap-2" style={{ width: MEALS_WIDTH }}>
        {picks.map((meal, i) => (
          <MealRow key={meal.id ?? meal.name} meal={meal} shown={beat >= MEALS_FROM + i} reduce={reduceMotion} />
        ))}
      </View>
    </View>
  );
}

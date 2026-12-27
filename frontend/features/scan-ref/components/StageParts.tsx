import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { ArrowLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { Easing, FadeIn, FadeInDown } from "react-native-reanimated";
import { AppText } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { PHOTO_SIZE, SAMPLE_PHOTO, type Box } from "../mock/sampleScan";

const EASE = Easing.out(Easing.cubic);
const STAGGER_MS = 45;
const STAGGER_CAP = 9;

/** A list row's entrance: up and in, one after another. */
export function useRowEntrance() {
  const reduce = useReduceMotion();
  return (index: number) =>
    reduce ? FadeIn.duration(150) : FadeInDown.delay(Math.min(index, STAGGER_CAP) * STAGGER_MS).duration(300).easing(EASE);
}

// The results screens' header (see PantryResultsScreen): back arrow, dotted
// title, one line under it.
export function StageHeader({ title, subtitle, onBack }: { title: string; subtitle: ReactNode; onBack: () => void }) {
  return (
    <View className="flex-row items-start gap-3 px-5 pb-3 pt-2">
      <Pressable onPress={onBack} hitSlop={10} className="h-8 justify-center" accessibilityRole="button" accessibilityLabel="Back">
        <ArrowLeft color={colors.ink.emphasis} size={20} />
      </Pressable>
      <View className="flex-1">
        <AppText variant="sectionTitle" dot>
          {title}
        </AppText>
        <Text className="mt-0.5 font-inter-regular text-body text-ink-subtle">{subtitle}</Text>
      </View>
    </View>
  );
}

// Pinned under a stage's scroll, clear of the home indicator.
export function StageFooter({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View entering={FadeIn.delay(120).duration(260)}>
      <View style={{ paddingBottom: Math.max(insets.bottom, 16) }} className="border-t border-ink-emphasis/10 bg-white px-5 pt-3">
        {children}
      </View>
    </Animated.View>
  );
}

/** The part of the photo an item was found in, filling a square. */
export function PhotoCrop({ box, size }: { box: Box; size: number }) {
  // Close enough to fill the square, so a wide item doesn't bring in the
  // shelf below it.
  const side = Math.min(Math.max(box.w, box.h) * 0.86, Math.min(box.w, box.h) * 1.3);
  const scale = size / side;
  const at = (start: number, length: number, full: number) => -Math.min(Math.max(start + length / 2 - side / 2, 0), full - side) * scale;
  return (
    <View style={{ width: size, height: size }} className="overflow-hidden rounded-xl bg-ink-emphasis/5">
      <Image
        source={SAMPLE_PHOTO}
        style={{
          position: "absolute",
          width: PHOTO_SIZE.width * scale,
          height: PHOTO_SIZE.height * scale,
          left: at(box.x, box.w, PHOTO_SIZE.width),
          top: at(box.y, box.h, PHOTO_SIZE.height),
        }}
        contentFit="fill"
      />
    </View>
  );
}

import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { ScanLine } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { ProBadge } from "@/frontend/core/pro/components/ProBadge";
import { dayKey } from "@/frontend/core/pantry/store/useNudgeStore";
import { useScanSessionStore } from "../store/useScanSessionStore";

const HERO = require("@/assets/scan/scan-hero.jpg");
// The hero's own shape, so its corner brackets aren't cut off.
const PHOTO = { width: 113, height: 120 };
const SWEEP_MS = 1900;
const REST_MS = 1400;

// Home's By Pantry invitation to scan: the brand green card, with a tilted
// ref photo a light keeps passing over.
export function ScanRefCard() {
  const reduce = useReduceMotion();
  const { day, load } = useScanSessionStore();
  useEffect(() => {
    void load();
  }, [load]);
  const again = day === dayKey(new Date());
  const sweep = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    sweep.value = withRepeat(withSequence(withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.cubic) }), withDelay(REST_MS, withTiming(0, { duration: 0 }))), -1);
  }, [reduce, sweep]);
  const beam = useAnimatedStyle(() => ({
    opacity: reduce ? 0 : Math.min(1, 6 * sweep.value, 6 * (1 - sweep.value)),
    transform: [{ translateY: sweep.value * PHOTO.height }],
  }));

  return (
    <View className="mb-6 rounded-3xl bg-primary shadow-sm">
      <Pressable
        onPress={() => router.push("/scan-ref")}
        accessibilityRole="button"
        accessibilityLabel={again ? "Back to today's scan" : "Scan my ref. Take a photo of your ref and we'll show you what you can cook"}
        className="overflow-hidden rounded-3xl bg-primary p-5 active:opacity-90"
      >
        <View className="flex-row items-center gap-4">
          <View className="flex-1 gap-2">
            <View className="flex-row">
              <ProBadge />
            </View>
            <Text className="font-inter-extrabold text-heading tracking-display text-white">
              Scan my ref<Text className="text-brand-orange">.</Text>
            </Text>
            <Text className="font-inter-regular text-small text-white/85">Take a photo of your ref. We&apos;ll show you what you can cook.</Text>
          </View>
          <View style={[PHOTO, { transform: [{ rotate: "5deg" }] }]} className="overflow-hidden rounded-2xl border-2 border-white bg-white/20">
            <Image source={HERO} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0, height: 2, backgroundColor: colors.brandOrange }, beam]} />
          </View>
        </View>
        <View className="mt-4 flex-row items-center justify-center gap-2 rounded-xl bg-white py-3.5">
          <ScanLine color={colors.primary} size={20} strokeWidth={2.25} />
          <Text className="font-inter-semibold text-subheading text-primary">{again ? "Back to today's scan" : "Scan my ref"}</Text>
        </View>
      </Pressable>
    </View>
  );
}

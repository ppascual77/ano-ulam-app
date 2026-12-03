import { useEffect, useState } from "react";
import { View } from "react-native";
import { Image, type ImageSource } from "expo-image";
import Animated, { Easing, FadeIn, FadeInDown, ZoomIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import { Check } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Button, Confetti } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";

// "Cooked it." after Done on cook mode's last step (Patrick, 2026-12-03: a
// moment to enjoy finishing, nothing saved). Over cook mode, the sequence:
//   0ms     white fades in; the meal's photo springs in as a plate
//   250ms   the orange check pops onto the plate; confetti bursts from it
//           (twice) with the app's "ta-da" and a success buzz
//   350ms+  the heading, the meal and what this cook took rise in
// With Reduce motion: no confetti or springs, a plain fade.

const PLATE = 136;
const SECOND_BURST_MS = 380;

type Props = {
  mealName: string;
  servings: number;
  image?: ImageSource | number | null;
  /** How long cook mode was open, in minutes. */
  minutes: number;
  steps: number;
  /** Timers started while cooking. */
  timers: number;
  reduceMotion: boolean;
  onClose: () => void;
};

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1 items-center">
      <Text className="font-inter-extrabold text-heading text-primary" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
      <Text className="font-inter-regular text-small text-ink-subtle">{label}</Text>
    </View>
  );
}

export function CookedCelebration({ mealName, servings, image, minutes, steps, timers, reduceMotion, onClose }: Props) {
  const tada = useAudioPlayer(require("@/assets/sounds/confetti.wav"));
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (reduceMotion) return;
    const first = setTimeout(() => {
      setBurst(1);
      // UI sounds follow the silent switch (narration may have turned that off).
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" })
        .catch(() => {})
        .then(() => tada.play());
    }, 250);
    const second = setTimeout(() => setBurst(2), 250 + SECOND_BURST_MS);
    return () => {
      clearTimeout(first);
      clearTimeout(second);
    };
  }, []);

  const rise = (step: number) => (reduceMotion ? FadeIn.duration(200) : FadeInDown.delay(350 + step * 90).duration(420).easing(Easing.out(Easing.cubic)));

  return (
    <Animated.View entering={FadeIn.duration(220)} className="flex-1 items-center bg-white px-6" accessibilityViewIsModal>
      <View className="flex-1" />
      <View style={{ width: PLATE, height: PLATE }}>
        <Animated.View
          entering={reduceMotion ? FadeIn.duration(200) : ZoomIn.springify().damping(12)}
          className="overflow-hidden rounded-full border-4 border-white bg-tinted-bg"
          style={{ width: PLATE, height: PLATE, shadowColor: colors.black, shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}
        >
          {image != null && <Image source={image} style={{ width: "100%", height: "100%" }} contentFit="cover" />}
        </Animated.View>
        <Animated.View
          entering={reduceMotion ? FadeIn.duration(200) : ZoomIn.delay(250).springify().damping(10)}
          className="absolute h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-accent"
          style={{ right: -2, bottom: 4 }}
        >
          <Check color={colors.white} size={20} strokeWidth={3} />
        </Animated.View>
        {/* Bursts from the plate's middle. */}
        <View pointerEvents="none" className="absolute" style={{ left: PLATE / 2, top: PLATE / 2 }}>
          <Confetti burstId={burst} direction="up" />
        </View>
      </View>

      <Animated.View entering={rise(0)} className="mt-6 items-center">
        <Text className="font-inter-extrabold text-heading-lg tracking-display text-ink-emphasis" accessibilityRole="header">
          Cooked it<Text className="text-accent">.</Text>
        </Text>
        <Text className="mt-1 text-center font-inter-regular text-body-lg text-ink-subtle">
          {mealName} for {servings} {servings === 1 ? "serving" : "servings"}
        </Text>
      </Animated.View>

      <Animated.View entering={rise(1)} className="mt-7 w-full flex-row rounded-3xl bg-tinted-bg px-2 py-4">
        <Stat value={`${minutes}`} label={minutes === 1 ? "minute" : "minutes"} />
        <Stat value={`${steps}`} label={steps === 1 ? "step" : "steps"} />
        {timers > 0 && <Stat value={`${timers}`} label={timers === 1 ? "timer" : "timers"} />}
      </Animated.View>

      <View className="flex-1" />
      <Animated.View entering={rise(2)} className="w-full pb-2">
        <Button label="Back to the recipe" onPress={onClose} />
      </Animated.View>
    </Animated.View>
  );
}

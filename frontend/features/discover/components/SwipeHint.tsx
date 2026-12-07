import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { ArrowLeft } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Button } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";

const PEEK_WIDTH = 28;
const NUDGE = 10;

type SwipeHintProps = {
  /** Space kept clear at the top for the tabs row. */
  topInset: number;
  onDismiss: () => void;
};

// First visit to Recipes only: the reel dims, the Community feed peeks in at
// the right edge, and an arrow nudges left with "Swipe left for Community".
// Swiping left (handled by DiscoverScreen's pan, which also covers this
// overlay) or "Got it" dismisses it for good. Reduce motion: no nudge.
export function SwipeHint({ topInset, onDismiss }: SwipeHintProps) {
  const reduceMotion = useReduceMotion();
  const nudge = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    nudge.value = withRepeat(withSequence(withTiming(-NUDGE, { duration: 420 }), withTiming(0, { duration: 420 })), -1);
  }, [reduceMotion]);
  const arrowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.value }] }));

  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} className="absolute inset-0">
      <View className="absolute inset-0 bg-black/60" />

      {/* The Community feed, peeking in from the right. */}
      <Animated.View
        entering={reduceMotion ? undefined : SlideInRight.delay(150).duration(380)}
        pointerEvents="none"
        className="absolute right-0 gap-2.5 rounded-l-2xl bg-web-divider py-3 pl-2"
        style={{ top: topInset + 16, bottom: 96, width: PEEK_WIDTH }}
      >
        <View className="h-24 rounded-l-lg bg-white" />
        <View className="h-24 rounded-l-lg bg-white" />
        <View className="h-24 rounded-l-lg bg-white" />
      </Animated.View>

      <View className="absolute inset-0 items-center justify-center gap-3.5 px-10" style={{ paddingRight: PEEK_WIDTH + 24 }}>
        <Animated.View style={arrowStyle}>
          <ArrowLeft color={colors.white} size={40} strokeWidth={2.4} />
        </Animated.View>
        <Text accessibilityRole="header" className="text-center font-inter-extrabold text-heading text-white">
          Swipe left for Community
        </Text>
        <Text className="text-center font-inter-regular text-body text-white/85">
          Real meals from home cooks, right next to the recipes. You can also tap the tab up top.
        </Text>
        <View className="mt-1">
          <Button label="Got it" variant="muted" shape="pill" onPress={onDismiss} />
        </View>
      </View>
    </Animated.View>
  );
}

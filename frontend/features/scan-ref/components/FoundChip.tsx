import { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Text } from "@/frontend/components/ui/Text";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";

const POP = { damping: 13, stiffness: 240, mass: 0.7 };

// One found name, popping in. Its place is kept from the start, so nothing
// around it jumps.
export function FoundChip({ label, unsure, shown }: { label: string; unsure?: boolean; shown: boolean }) {
  const reduce = useReduceMotion();
  const pop = useSharedValue(0);
  useEffect(() => {
    pop.value = !shown ? 0 : reduce ? 1 : withSpring(1, POP);
  }, [shown, pop, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 1.6), transform: [{ scale: 0.6 + 0.4 * pop.value }] }));
  return (
    <Animated.View style={style}>
      <View className={`flex-row items-center gap-1.5 rounded-full px-2.5 shadow-sm ${unsure ? "bg-notice-bg" : "bg-white"}`}>
        <View className={`h-1.5 w-1.5 rounded-full ${unsure ? "bg-accent" : "bg-trend-down"}`} />
        <Text className={`font-inter-bold text-small ${unsure ? "text-notice-text" : "text-primary"}`}>
          {label}
          {unsure ? "?" : ""}
        </Text>
      </View>
    </Animated.View>
  );
}

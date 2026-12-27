import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { Easing, FadeIn, FadeInDown } from "react-native-reanimated";
import { AppText } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";

const EASE = Easing.out(Easing.cubic);
const STAGGER_MS = 45;
const STAGGER_CAP = 9;

/** A list row's entrance: up and in, one after another. */
export function useRowEntrance() {
  const reduce = useReduceMotion();
  return (index: number) =>
    reduce ? FadeIn.duration(150) : FadeInDown.delay(Math.min(index, STAGGER_CAP) * STAGGER_MS).duration(300).easing(EASE);
}

/** Back, and at most one thing to do on the right. */
export function StageNav({ onBack, action }: { onBack: () => void; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="h-11 flex-row items-center justify-between px-5">
      <Pressable onPress={onBack} hitSlop={12} className="-ml-1.5 h-11 justify-center active:opacity-60" accessibilityRole="button" accessibilityLabel="Back">
        <ChevronLeft color={colors.ink.emphasis} size={24} />
      </Pressable>
      {action && (
        <Pressable onPress={action.onPress} hitSlop={12} className="h-11 justify-center active:opacity-60" accessibilityRole="button">
          <Text className="font-inter-medium text-body text-ink-emphasis">{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

// A stage's header: back, then its dotted title and one line under it.
export function StageHeader({ title, subtitle, onBack }: { title: string; subtitle: ReactNode; onBack: () => void }) {
  return (
    <View className="pb-2">
      <StageNav onBack={onBack} />
      <View className="px-5">
        <AppText variant="sectionTitle" dot>
          {title}
        </AppText>
        <Text className="mt-1 font-inter-regular text-body text-ink-subtle">{subtitle}</Text>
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

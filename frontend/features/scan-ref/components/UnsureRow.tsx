import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { Check, X } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import type { FoundItem } from "../store/useScanSessionStore";

const SETTLE = LinearTransition.duration(220).easing(Easing.out(Easing.cubic));

// Something the scan saw but isn't sure of: its guess, with where it saw it,
// to say yes or no to. No guess: "What's this?", to name from the search.
export function UnsureRow({ item, onYes, onName, onNo }: { item: FoundItem; onYes: () => void; onName: () => void; onNo: () => void }) {
  const reduce = useReduceMotion();
  const what = item.label || item.seen || "this";
  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} layout={reduce ? undefined : SETTLE}>
      <View className="flex-row items-center gap-3 rounded-2xl border border-ink-emphasis/10 bg-white py-3 pl-4 pr-3">
        <View className="flex-1">
          <Text className="font-inter-bold text-body text-ink-emphasis">{item.label ? `${item.label}?` : "What's this?"}</Text>
          {!!item.seen && <Text className="font-inter-regular text-small tracking-normal text-ink-subtle">{item.seen}</Text>}
        </View>
        {item.label ? (
          <Pressable onPress={onYes} hitSlop={4} accessibilityRole="button" accessibilityLabel={`Yes, it's ${what}`} className="h-10 w-10 items-center justify-center rounded-full bg-tinted-bg active:opacity-60">
            <Check color={colors.primary} size={18} />
          </Pressable>
        ) : (
          <Pressable onPress={onName} hitSlop={4} accessibilityRole="button" accessibilityLabel={`Name it: ${what}`} className="h-10 items-center justify-center rounded-full bg-tinted-bg px-4 active:opacity-60">
            <Text className="font-inter-semibold text-small text-primary">Name it</Text>
          </Pressable>
        )}
        <Pressable onPress={onNo} hitSlop={4} accessibilityRole="button" accessibilityLabel={`No, leave out ${what}`} className="h-10 w-10 items-center justify-center rounded-full bg-ink-emphasis/5 active:opacity-60">
          <X color={colors.ink.emphasis} size={18} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

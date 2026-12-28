import { type ReactNode, useEffect, useRef } from "react";
import { Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Check, Plus } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";

const TICK = { damping: 14, stiffness: 320, mass: 0.6 };

// The tick, or the empty box it leaves. Only a tap springs it in.
function Tick({ on }: { on: boolean }) {
  const reduce = useReduceMotion();
  const scale = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!on || reduce) return;
    scale.value = 0.5;
    scale.value = withSpring(1, TICK);
  }, [on, reduce, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <View className="h-5 w-5 items-center justify-center">
      {on ? (
        <Animated.View style={style}>
          <Check color={colors.primary} size={18} strokeWidth={2.6} />
        </Animated.View>
      ) : (
        <View className="h-[18px] w-[18px] rounded border-[1.5px] border-ink-placeholder" />
      )}
    </View>
  );
}

/** Two columns of rows. */
export function RowGrid({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap justify-between">{children}</View>;
}

/** One ingredient, ticked or not. It stays put when unticked, crossed out, so
 *  a wrong tap is one more tap to fix. */
export function TickRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onToggle();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      className="min-h-11 w-[47.5%] flex-row items-center gap-2.5 border-b border-ink-emphasis/10 py-2 active:opacity-60"
    >
      <Tick on={on} />
      <Text numberOfLines={2} className={`flex-1 font-inter-medium text-body ${on ? "text-ink-emphasis" : "text-ink-subtle line-through"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Something to add, in the same grid. */
export function AddRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Add ${label}`} className="min-h-11 w-[47.5%] flex-row items-center gap-2.5 border-b border-ink-emphasis/10 py-2 active:opacity-60">
      <View className="h-5 w-5 items-center justify-center">
        <Plus color={colors.primary} size={18} />
      </View>
      <Text numberOfLines={2} className="flex-1 font-inter-medium text-body text-ink-emphasis">
        {label}
      </Text>
    </Pressable>
  );
}

/** Something the scan wasn't sure of: its guess and where it saw it, unticked
 *  until they say so. No guess (`onName`): they name it. */
export function UnsureRow({ label, seen, on, onToggle, onName }: { label: string; seen?: string; on: boolean; onToggle: () => void; onName?: () => void }) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        (onName ?? onToggle)();
      }}
      accessibilityRole={onName ? "button" : "checkbox"}
      accessibilityState={onName ? undefined : { checked: on }}
      accessibilityLabel={`${onName ? "Name this" : label}${seen ? `. ${seen}` : ""}`}
      className="flex-row gap-2.5 border-b border-ink-emphasis/10 py-3 active:opacity-60"
    >
      {onName ? <View className="w-5" /> : <Tick on={on} />}
      <View className="flex-1">
        <Text className="font-inter-medium text-body text-ink-emphasis">{onName ? "What's this?" : label}</Text>
        {!!seen && <Text className="font-inter-regular text-small tracking-normal text-ink-subtle">{seen}</Text>}
      </View>
      {onName && <Text className="self-center font-inter-semibold text-body text-primary">Name it</Text>}
    </Pressable>
  );
}

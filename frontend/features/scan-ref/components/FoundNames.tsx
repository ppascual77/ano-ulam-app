import { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Text } from "@/frontend/components/ui/Text";

const APPEAR = { duration: 260, easing: Easing.out(Easing.cubic) };

function Name({ text, shown }: { text: string; shown: boolean }) {
  const at = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    at.value = withTiming(shown ? 1 : 0, APPEAR);
  }, [shown, at]);
  const style = useAnimatedStyle(() => ({ opacity: at.value }));
  return (
    <Animated.View style={style}>
      <Text className="font-inter-medium text-body-lg text-white">{text}</Text>
    </Animated.View>
  );
}

// What was found, as one sentence written name by name. Each name's place is
// kept from the start, so nothing jumps.
export function FoundNames({ names, more, found }: { names: string[]; more: number; found: number }) {
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const last = names.length - 1;
  return (
    <View className="flex-row flex-wrap" style={{ columnGap: 5 }}>
      {names.map((name, i) => (
        <Name key={name} text={`${i ? lower(name) : name}${i < last || more ? "," : ""}`} shown={i < found} />
      ))}
      {more > 0 && <Name text={`and ${more} more`} shown={found > last + 1} />}
    </View>
  );
}

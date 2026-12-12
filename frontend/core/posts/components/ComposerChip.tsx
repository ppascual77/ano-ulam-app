import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeIn, LinearTransition, ZoomIn } from "react-native-reanimated";
import { X } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";

// Arrives quickly and settles slowly, with no bounce.
const SETTLE = Easing.bezier(0.22, 1, 0.36, 1);
const GROW = LinearTransition.duration(320).easing(SETTLE);
const HEIGHT = 40;
const MAX_LABEL_WIDTH = 150;

// One optional thing to add to a post (its place, recipe or rating), in a row
// under the poster's name. Empty, it's an outlined pill saying what it adds;
// added, the same pill fills in and says what was picked, with an x to take
// it off. It stays where it is, and the pills beside it glide to make room.
export function ComposerChip({
  icon,
  label,
  value,
  expanded,
  onPress,
  onRemove,
}: {
  icon: ReactNode;
  label: string;
  value?: string | null;
  /** For a chip that opens something below it. */
  expanded?: boolean;
  onPress: () => void;
  onRemove: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const filled = !!value;
  return (
    <Animated.View
      layout={reduceMotion ? undefined : GROW}
      style={{ height: HEIGHT }}
      className={`flex-row items-center overflow-hidden rounded-full border ${
        filled ? "border-web-divider bg-web-divider" : expanded ? "border-web-ink-faint bg-white" : "border-web-divider bg-white"
      }`}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={filled ? `${label}: ${value}` : `${label}, optional`}
        accessibilityHint={filled ? "Changes it" : undefined}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        style={{ height: HEIGHT, paddingLeft: 12, paddingRight: filled ? 2 : 14, gap: 6 }}
        className="flex-row items-center active:opacity-60"
      >
        {/* Keyed, so filling in gives the icon a small pop and fades the
            words across. */}
        <Animated.View key={`icon-${filled}`} entering={reduceMotion ? undefined : ZoomIn.duration(240).easing(SETTLE)}>
          {icon}
        </Animated.View>
        <Animated.View key={value || label} entering={reduceMotion ? undefined : FadeIn.duration(240)}>
          <Text
            numberOfLines={1}
            style={{ maxWidth: MAX_LABEL_WIDTH }}
            className="font-inter-semibold text-body text-web-ink-soft"
          >
            {value || label}
          </Text>
        </Animated.View>
      </Pressable>
      {filled && (
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`Remove: ${value}`}
          style={{ height: HEIGHT, width: 36 }}
          className="items-center justify-center active:opacity-60"
        >
          <X color={colors.webInk.body} size={14} />
        </Pressable>
      )}
    </Animated.View>
  );
}

// Who's posting, and the post's place and recipe in a line under the name:
// "cooked Pork Sinigang at Manam".
export function ComposerAuthor({ name, recipe, place, avatar }: { name: string; recipe?: string; place?: string; avatar: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const said = [recipe, place].filter(Boolean).join("|");
  return (
    <View className="flex-row items-center gap-3">
      {avatar}
      <View className="flex-1">
        <Animated.View layout={reduceMotion ? undefined : GROW}>
          <Text numberOfLines={1} className="font-inter-bold text-body-lg text-web-ink">
            {name}
          </Text>
        </Animated.View>
        {!!said && (
          <Animated.View key={said} entering={reduceMotion ? undefined : FadeIn.duration(320)}>
            <Text numberOfLines={2} className="font-inter-regular text-body text-web-ink-body">
              {recipe ? "cooked " : "ate at "}
              <Text className="font-inter-semibold text-web-ink">{recipe ?? place}</Text>
              {!!recipe && !!place && (
                <>
                  {" at "}
                  <Text className="font-inter-semibold text-web-ink">{place}</Text>
                </>
              )}
            </Text>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

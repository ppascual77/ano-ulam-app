import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { Text } from "@/frontend/components/ui/Text";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** The 1-10 row and the space above it. */
const SCORES_HEIGHT = 56;
const OPEN_MS = 280;
const CLOSE_MS = 200;
// How long the picked score is seen lit up before the row closes.
export const SHOW_PICK_MS = 320;

// The composer's 1-10, under the rating chip: slides open (the scores rise
// in, one just after the other) and closed. With Reduce motion it all just
// appears.
export function RatingScores({ open, value, onPick }: { open: boolean; value: number | null; onPick: (score: number) => void }) {
  const reduceMotion = useReduceMotion();
  // 0 closed, 1 open.
  const progress = useSharedValue(0);
  useEffect(() => {
    const duration = reduceMotion ? 0 : open ? OPEN_MS : CLOSE_MS;
    progress.value = withTiming(open ? 1 : 0, { duration, easing: Easing.out(Easing.cubic) });
  }, [open, reduceMotion, progress]);
  const scoresStyle = useAnimatedStyle(() => ({ height: SCORES_HEIGHT * progress.value }));

  return (
    <Animated.View
      style={[{ overflow: "hidden" }, scoresStyle]}
      pointerEvents={open ? "auto" : "none"}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Rating out of 10"
        style={{ height: SCORES_HEIGHT, paddingTop: 12 }}
        className="flex-row gap-1"
      >
        {SCORES.map((score, index) => (
          <Score
            key={score}
            score={score}
            index={index}
            picked={score === value}
            progress={progress}
            reduceMotion={reduceMotion}
            onPress={() => onPick(score)}
          />
        ))}
      </View>
    </Animated.View>
  );
}

function Score({
  score,
  index,
  picked,
  progress,
  reduceMotion,
  onPress,
}: {
  score: number;
  index: number;
  picked: boolean;
  progress: SharedValue<number>;
  reduceMotion: boolean;
  onPress: () => void;
}) {
  const press = useSharedValue(1);
  const style = useAnimatedStyle(() => {
    // Each one starts a little after the one before it.
    const start = index * 0.05;
    const shown = interpolate(progress.value, [start, start + 0.5], [0, 1], Extrapolation.CLAMP);
    return { opacity: shown, transform: [{ translateY: (1 - shown) * 8 }, { scale: press.value }] };
  });
  return (
    <Animated.View style={[{ flex: 1 }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          if (!reduceMotion) press.value = withTiming(0.9, { duration: 80 });
        }}
        onPressOut={() => {
          press.value = reduceMotion ? 1 : withSpring(1, { damping: 10, stiffness: 260 });
        }}
        accessibilityRole="radio"
        accessibilityState={{ checked: picked }}
        accessibilityLabel={`${score} out of 10`}
        className={`h-11 items-center justify-center rounded-lg ${picked ? "bg-accent" : "bg-category-breakfast"}`}
      >
        <Text className={`text-body ${picked ? "font-inter-bold text-white" : "font-inter-semibold text-notice-text"}`}>{score}</Text>
      </Pressable>
    </Animated.View>
  );
}

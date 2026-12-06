import { Pressable, View } from "react-native";
import { Star } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// The composer's optional "Rate this meal": a row of 1-10. Tapping the
// picked score again clears it. Shows on the post as RatingBadge.
export function RatingPicker({ value, onChange }: { value: number | null; onChange: (rating: number | null) => void }) {
  return (
    <View className="mt-4 gap-3 rounded-2xl border border-web-divider p-3.5">
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-semibold text-body text-web-ink">
          Rate this meal <Text className="font-inter-regular text-web-ink-body">(optional)</Text>
        </Text>
        {value != null && (
          <View className="flex-row items-center gap-1">
            <Star color={colors.accent} fill={colors.accent} size={14} />
            <Text className="font-inter-bold text-body text-web-ink">
              {value}
              <Text className="font-inter-medium text-web-ink-body">/10</Text>
            </Text>
          </View>
        )}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Rating out of 10" className="flex-row gap-1">
        {SCORES.map((score) => {
          const picked = score === value;
          return (
            <Pressable
              key={score}
              onPress={() => onChange(picked ? null : score)}
              accessibilityRole="radio"
              accessibilityState={{ checked: picked }}
              accessibilityLabel={`${score} out of 10`}
              className={`h-10 flex-1 items-center justify-center rounded-lg ${picked ? "bg-accent" : "bg-category-breakfast"}`}
            >
              <Text className={`text-body ${picked ? "font-inter-bold text-white" : "font-inter-semibold text-notice-text"}`}>
                {score}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text className="font-inter-regular text-small text-web-ink-body">
        {value == null ? "Shows on your post as a badge." : "Shows on your post as a badge. Tap it again to clear."}
      </Text>
    </View>
  );
}

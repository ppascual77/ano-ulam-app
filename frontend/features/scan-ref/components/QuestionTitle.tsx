import { View } from "react-native";
import { AppText } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";

// How much of a title's line, from the bottom, holds the "?"'s dot; and the
// whole line again, measured from that part. Without its full height the
// phone cuts the orange "?" short from the top, not down to its dot.
const QUESTION_DOT = "37%";
const WHOLE_LINE = `${100 / 0.37}%` as const;

// The titles' orange dot, for a question: the question mark's own dot. An
// orange "?" over the dark one, cut to its bottom part, so the two line up at
// any text size.
export function QuestionTitle({ text, variant = "sectionTitle" }: { text: string; variant?: "sectionTitle" | "sectionSubtitle" }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${text}?`} className="flex-row items-end">
      <AppText variant={variant} className="shrink">
        {text}
      </AppText>
      <View>
        <AppText variant={variant}>?</AppText>
        <View className="absolute bottom-0 left-0 right-0 overflow-hidden" style={{ height: QUESTION_DOT }}>
          <View className="absolute bottom-0 left-0 right-0" style={{ height: WHOLE_LINE }}>
            <AppText variant={variant}>
              <Text className="text-accent">?</Text>
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}

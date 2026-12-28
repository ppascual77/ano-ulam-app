import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Bookmark } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { formatMealPrice } from "@/frontend/core/prices/utils/prices";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import type { PantryMealMatch } from "@/frontend/core/pantry/matching";
import { missingLine } from "../utils/missingLine";

// A meal from the scan: what of theirs it uses, and what's missing, in words.
// Saying "I have that" is in its sheet (ScanMealSheet).
export function ScanMealRow({ meal, match, uses, saved, last, onToggleSave, onPress }: { meal: MealType; match: PantryMealMatch; uses: string[]; saved: boolean; last: boolean; onToggleSave: () => void; onPress: () => void }) {
  const missing = missingLine(match);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${meal.name}. ${missing}`} className={`flex-row gap-3.5 py-3 active:opacity-80 ${last ? "" : "border-b border-ink-emphasis/10"}`}>
      <Image source={resolveMealImage(meal)} style={{ width: 84, height: 84, borderRadius: 8 }} contentFit="cover" />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-start gap-3">
          <Text numberOfLines={2} className="flex-1 font-inter-semibold text-body-lg text-ink-emphasis">
            {meal.name}
          </Text>
          <Pressable onPress={onToggleSave} hitSlop={12} accessibilityRole="button" accessibilityLabel={saved ? `Unsave ${meal.name}` : `Save ${meal.name}`}>
            <Bookmark color={colors.primary} fill={saved ? colors.primary : "none"} size={20} />
          </Pressable>
        </View>
        <View className="mt-0.5 flex-row items-baseline gap-3">
          <Text numberOfLines={1} className="flex-1 font-inter-regular text-body text-primary">
            Uses your {uses.join(", ").toLowerCase()}
          </Text>
          <Text className="font-inter-semibold text-body text-ink-emphasis">{formatMealPrice(meal.price, meal.buffer_price)}</Text>
        </View>
        <Text numberOfLines={2} className="mt-0.5 font-inter-regular text-body text-ink-subtle">
          {missing}
        </Text>
      </View>
    </Pressable>
  );
}

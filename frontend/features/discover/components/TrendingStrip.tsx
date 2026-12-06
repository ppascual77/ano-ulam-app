import { Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { Bookmark, Flame } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { trendingSavesLine, trendingTitle, type TrendingEntry } from "@/frontend/core/meals/trending";

const TILE_WIDTH = 138;
const TILE_HEIGHT = 104;

type TrendingStripProps = {
  entries: TrendingEntry<MealType>[];
  onOpenMeal: (meal: MealType) => void;
};

// Top of the Community feed: the most saved meals today (or this week),
// ranked, with how many saved each. Totals only, never who.
export function TrendingStrip({ entries, onOpenMeal }: TrendingStripProps) {
  if (entries.length === 0) return null;
  return (
    <View className="border-b border-web-divider pb-4 pt-1">
      <View className="mb-2.5 flex-row items-center gap-1.5 px-4">
        <Flame color={colors.accent} size={16} />
        <Text className="font-inter-bold text-subheading text-web-ink">{trendingTitle(entries)}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
        {entries.map((entry) => (
          <Pressable
            key={entry.meal.id}
            onPress={() => onOpenMeal(entry.meal)}
            accessibilityRole="button"
            accessibilityLabel={`Number ${entry.rank}, ${entry.meal.name}, ${trendingSavesLine(entry)}`}
            style={{ width: TILE_WIDTH }}
            className="active:opacity-80"
          >
            <View className="overflow-hidden rounded-2xl">
              <Image source={resolveMealImage(entry.meal)} style={{ width: TILE_WIDTH, height: TILE_HEIGHT }} contentFit="cover" />
              <View className="absolute left-2 top-2 rounded-full bg-white px-2 py-0.5">
                <Text className="font-inter-bold text-small text-ink-emphasis">#{entry.rank}</Text>
              </View>
            </View>
            <Text numberOfLines={2} className="mt-2 font-inter-semibold text-body text-web-ink">
              {entry.meal.name}
            </Text>
            <View className="mt-0.5 flex-row items-center gap-1">
              <Bookmark color={colors.primary} size={12} />
              <Text className="font-inter-regular text-small text-web-ink-body">{trendingSavesLine(entry)}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

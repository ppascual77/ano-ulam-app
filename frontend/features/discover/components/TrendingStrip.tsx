import { Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { Flame } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { trendingSavesLine, trendingTitle, type TrendingEntry } from "@/frontend/core/meals/trending";

const CARD_WIDTH = 220;
const THUMB = 64;

type TrendingStripProps = {
  entries: TrendingEntry<MealType>[];
  onOpenMeal: (meal: MealType) => void;
};

// Top of the Community feed: the most saved meals today (or this week),
// ranked, with how many saved each, as compact cards (photo + rank, name,
// saves). Totals only, never who.
export function TrendingStrip({ entries, onOpenMeal }: TrendingStripProps) {
  if (entries.length === 0) return null;
  return (
    <View className="pb-4 pt-1">
      <View className="mb-3 flex-row items-center gap-1.5 px-4">
        <Flame color={colors.accent} size={16} />
        <Text className="font-inter-bold text-subheading text-web-ink">{trendingTitle(entries)}</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Top padding leaves room for the rank badge that pokes out.
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, gap: 10 }}
      >
        {entries.map((entry) => (
          <Pressable
            key={entry.meal.id}
            onPress={() => onOpenMeal(entry.meal)}
            accessibilityRole="button"
            accessibilityLabel={`Number ${entry.rank}, ${entry.meal.name}, ${trendingSavesLine(entry)}`}
            style={{ width: CARD_WIDTH }}
            className="flex-row items-center gap-3 rounded-2xl border border-web-divider p-2 active:opacity-80"
          >
            <View>
              <Image
                source={resolveMealImage(entry.meal)}
                style={{ width: THUMB, height: THUMB, borderRadius: 10 }}
                contentFit="cover"
              />
              <View
                className={`absolute -left-1.5 -top-1.5 h-6 w-6 items-center justify-center rounded-full border-2 border-white ${
                  entry.rank === 1 ? "bg-accent" : "bg-ink-emphasis"
                }`}
              >
                <Text className="font-inter-bold text-sub text-white">{entry.rank}</Text>
              </View>
            </View>
            <View className="flex-1 gap-0.5">
              <Text numberOfLines={2} className="font-inter-semibold text-body text-web-ink">
                {entry.meal.name}
              </Text>
              <Text numberOfLines={1} className="font-inter-regular text-small text-web-ink-body">
                {trendingSavesLine(entry)}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

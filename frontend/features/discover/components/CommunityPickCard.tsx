import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Bookmark, TrendingUp } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Button } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { communityPickLines, isToday, type TrendingEntry } from "@/frontend/core/meals/trending";
import { useSavedMealActions } from "@/frontend/core/saved/hooks/useSavedMeals";

type CommunityPickCardProps = {
  entry: TrendingEntry<MealType>;
  onOpenMeal: (meal: MealType) => void;
};

// Between the Community feed's posts: "12 people saved this today" for the
// day's most saved meal ("Trending this week" when today is quiet). A count
// of people, never who: no names or avatars.
export function CommunityPickCard({ entry, onOpenMeal }: CommunityPickCardProps) {
  const saved = useSavedMealActions();
  const isSaved = !!saved.savedFor(entry.meal);
  const today = isToday(entry);
  const { headline, detail } = communityPickLines(entry);

  return (
    <View className="border-b border-web-divider px-4 py-3.5">
      <View className={`gap-3 rounded-2xl p-3.5 ${today ? "bg-notice-positive-bg" : "bg-category-breakfast"}`}>
        <View className="flex-row items-center gap-2">
          <View className={`h-7 w-7 items-center justify-center rounded-full ${today ? "bg-tinted-bg" : "bg-white"}`}>
            {today ? <Bookmark color={colors.primary} size={14} /> : <TrendingUp color={colors.accent} size={14} />}
          </View>
          <Text className={`font-inter-semibold text-small uppercase ${today ? "text-primary" : "text-ink-emphasis"}`}>
            Community pick
          </Text>
        </View>

        <Pressable
          onPress={() => onOpenMeal(entry.meal)}
          accessibilityRole="button"
          accessibilityLabel={`${headline}: ${detail}`}
          className="flex-row items-center gap-3 active:opacity-80"
        >
          <Image source={resolveMealImage(entry.meal)} style={{ width: 72, height: 72, borderRadius: 14 }} contentFit="cover" />
          <View className="flex-1 gap-1">
            <Text className="font-inter-bold text-subheading text-ink-emphasis">{headline}</Text>
            <Text numberOfLines={1} className="font-inter-regular text-body text-web-ink-soft">
              {detail}
            </Text>
          </View>
        </Pressable>

        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button label="View recipe" onPress={() => onOpenMeal(entry.meal)} />
          </View>
          <View className="flex-1">
            <Button label={isSaved ? "Saved" : "Save it too"} variant="tinted" onPress={() => void saved.toggle(entry.meal)} />
          </View>
        </View>
      </View>
    </View>
  );
}

import { Pressable, View } from "react-native";
import { Bookmark } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { communityPickLines, isToday, trendingSavesLine, type TrendingEntry } from "@/frontend/core/meals/trending";
import { SkeletonImage } from "@/frontend/core/posts/components/PostParts";
import { useSavedMealActions } from "@/frontend/core/saved/hooks/useSavedMeals";

type CommunityPickCardProps = {
  entry: TrendingEntry<MealType>;
  onOpenMeal: (meal: MealType) => void;
};

// After the Community feed's first post: a compact card for the day's most
// saved meal ("12 people saved this today"; "Trending this week" when today
// is quiet). Tap to open it; the bookmark saves it too. A count of people,
// never who: no names or avatars.
export function CommunityPickCard({ entry, onOpenMeal }: CommunityPickCardProps) {
  const saved = useSavedMealActions();
  const isSaved = !!saved.savedFor(entry.meal);
  const today = isToday(entry);
  const { headline } = communityPickLines(entry);
  // The meal's name, then "12 people saved this today" (or "40 saves this week").
  const title = entry.meal.name;
  const subtitle = today ? headline : trendingSavesLine(entry);

  return (
    <View className="mt-3 flex-row items-center gap-3 rounded-2xl border border-ink-emphasis/10 bg-white p-3">
      <Pressable
        onPress={() => onOpenMeal(entry.meal)}
        accessibilityRole="button"
        accessibilityLabel={`Community pick: ${title}, ${subtitle}`}
        className="flex-1 flex-row items-center gap-3 active:opacity-80"
      >
        <SkeletonImage key={entry.meal.id} source={resolveMealImage(entry.meal)} style={{ width: 64, height: 64, borderRadius: 12, overflow: "hidden" }} />
        <View className="flex-1 gap-0.5">
          <Text className="font-inter-semibold text-small uppercase text-primary">
            {today ? "Community pick" : "Trending this week"}
          </Text>
          <Text numberOfLines={1} className="font-inter-semibold text-body-lg text-web-ink">
            {title}
          </Text>
          <Text numberOfLines={1} className="font-inter-regular text-small text-web-ink-body">
            {subtitle}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={() => void saved.toggle(entry.meal)}
        accessibilityRole="button"
        accessibilityLabel={isSaved ? "Saved" : "Save it too"}
        accessibilityState={{ selected: isSaved }}
        className={`h-11 w-11 items-center justify-center rounded-full ${isSaved ? "bg-primary" : "bg-tinted-bg"}`}
      >
        <Bookmark color={isSaved ? colors.white : colors.primary} fill={isSaved ? colors.white : "none"} size={18} />
      </Pressable>
    </View>
  );
}

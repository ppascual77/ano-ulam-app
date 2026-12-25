import { ScrollView, View } from "react-native";
import Animated, { Easing, FadeInRight } from "react-native-reanimated";
import { Bookmark, TrendingUp } from "lucide-react-native";
import { Breathing } from "@/frontend/components/ui/Breathing";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { MealPhotoTile } from "@/frontend/core/meals/components/card/MealPhotoTile";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { isRising, trendingSavesLine, trendingTitle, type TrendingEntry } from "@/frontend/core/meals/trending";

const TILE = { width: 172, height: 184 };
const STAGGER_MS = 70;

const rank = (n: number) => String(n).padStart(2, "0");

// The strip's shape while it loads: the title and the first tiles (the last
// one runs off the edge, like the real row), so the posts under it don't
// jump down when it arrives.
function TrendingSkeleton() {
  return (
    <View className="pb-4 pt-1" accessibilityLabel="Loading trending meals">
      <Breathing>
        <View className="mb-3 h-6 justify-center px-4">
          <View className="h-4 w-36 rounded bg-web-divider" />
        </View>
        <View className="flex-row gap-2 overflow-hidden pl-4">
          {[0, 1, 2].map((i) => (
            <View key={i} style={TILE} className="shrink-0 rounded-2xl bg-web-divider" />
          ))}
        </View>
      </Breathing>
    </View>
  );
}

type TrendingStripProps = {
  /** Still loading: shows the placeholder until there are entries. */
  loading?: boolean;
  entries: TrendingEntry<MealType>[];
  onOpenMeal: (meal: MealType) => void;
};

// Top of the Community feed: the most saved meals today ("Trending today",
// or this week when today is quiet; "Most saved", all time, when nothing is
// trending), in the same photo tiles as Home's
// Community Favorites ("01." with the accent dot), all one size: the
// numeral is the ranking. Today's saves sit big at the bottom (a bookmark
// and "7 saves today"), and a filled "Rising" chip takes the top right when
// it's picking up speed (no total-saves pill here: today's count is the
// point). The tiles slide in one after another, eased (Reduce motion: none).
// Totals only, never who.
export function TrendingStrip({ loading = false, entries, onOpenMeal }: TrendingStripProps) {
  const reduceMotion = useReduceMotion();
  if (entries.length === 0) return loading ? <TrendingSkeleton /> : null;
  return (
    <View className="pb-4 pt-1">
      <View className="mb-3 flex-row items-center gap-1.5 px-4">
        <Bookmark color={colors.accent} fill={colors.accent} size={15} />
        <Text accessibilityRole="header" className="font-inter-bold text-subheading text-web-ink">
          {trendingTitle(entries)}
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        {entries.map((entry, i) => {
          const saves = trendingSavesLine(entry);
          const rising = isRising(entry);
          return (
            <Animated.View
              key={entry.meal.id}
              style={{ width: TILE.width }}
              entering={
                reduceMotion
                  ? undefined
                  : FadeInRight.delay(i * STAGGER_MS)
                      .duration(320)
                      .easing(Easing.out(Easing.cubic))
              }
            >
              <MealPhotoTile
                meal={entry.meal}
                size="medium"
                height={TILE.height}
                stat={rank(entry.rank)}
                topRight={
                  rising ? (
                    <View className="h-6 flex-row items-center gap-1 rounded-full bg-accent px-2">
                      <TrendingUp color={colors.white} size={12} strokeWidth={2.8} />
                      <Text className="font-inter-semibold text-small text-white">Rising</Text>
                    </View>
                  ) : null
                }
                caption={
                  <View className="flex-row items-center gap-1.5">
                    <Bookmark color={colors.white} fill={colors.white} size={14} strokeWidth={2.5} />
                    <Text numberOfLines={1} className="flex-shrink font-inter-bold text-body text-white">
                      {saves}
                    </Text>
                  </View>
                }
                onPress={() => onOpenMeal(entry.meal)}
                accessibilityLabel={`Number ${entry.rank}, ${entry.meal.name}, ${saves}${rising ? ", rising" : ""}`}
              />
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

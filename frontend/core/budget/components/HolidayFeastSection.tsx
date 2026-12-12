import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, FadeIn, FadeInDown } from "react-native-reanimated";
import { ChevronRight, Star } from "lucide-react-native";
import { Breathing } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import {
  MealPhotoTile,
  type MealPhotoTileSize,
} from "@/frontend/core/meals/components/card/MealPhotoTile";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import { useFullMeal } from "@/frontend/core/meals/hooks/useFullMeal";
import { usePreferredMeals } from "@/frontend/core/meals/hooks/usePreferredMeals";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import {
  HOLIDAY_MAIN_TAG,
  HOLIDAY_SWEET_TAG,
  holidayCountdown,
} from "@/frontend/core/meals/utils/holiday";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import {
  HangingOrnaments,
  ORNAMENTS_HEIGHT,
  ORNAMENTS_WIDTH,
  SnowDots,
} from "./HolidayDecor";

const GAP = 8;
const HERO_HEIGHT = 210;
const PAIR_HEIGHT = 180;
const CLOSER_HEIGHT = 160;
const SWEET_PHOTO_HEIGHT = 84;
const SWEETS_PER_ROW = 3;
const EASE = Easing.out(Easing.cubic);
const BAND = [colors.festive.red, colors.festive.redDeep] as const;

const chunk = <T,>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, i * size + size),
  );

const peso = (n: number) => `₱${Math.round(n).toLocaleString("en-PH")}`;

// meal.price is the whole dish (every recipe's ingredients together), as on
// every meal card. Under a main's name, the way party trays say it: how many
// it's good for, and that split into one plate.
function feedsLabel(meal: MealType): string {
  const price = Number(meal.price) || 0;
  const servings = meal.serving_size ?? 0;
  return servings > 0
    ? `Good for ${servings} · ${peso(price / servings)} a plate`
    : "Whole dish";
}

function MainTile({
  meal,
  size,
  height,
  onPress,
}: {
  meal: MealType;
  size: MealPhotoTileSize;
  height: number;
  onPress: () => void;
}) {
  const price = peso(Number(meal.price) || 0);
  return (
    <MealPhotoTile
      meal={meal}
      size={size}
      height={height}
      stat={price}
      caption={feedsLabel(meal)}
      // New feast dishes have few saves yet; a "0" pill would undersell them.
      topRight={null}
      onPress={onPress}
      accessibilityLabel={`${meal.name}, ${price} for the whole dish, ${feedsLabel(meal)}`}
    />
  );
}

// A Sweets card: the photo on a blush backing, the name, then the whole
// dish's price with a round red arrow.
function SweetCard({ meal, onPress }: { meal: MealType; onPress: () => void }) {
  const price = peso(Number(meal.price) || 0);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${meal.name}, ${price} for the whole dish`}
      className="flex-1 gap-2 rounded-2xl border border-web-divider bg-white p-1.5 active:opacity-90"
    >
      <View
        className="overflow-hidden rounded-xl bg-festive-blush"
        style={{ height: SWEET_PHOTO_HEIGHT }}
      >
        <Image
          source={resolveMealImage(meal)}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          transition={250}
        />
      </View>
      <View className="flex-1 justify-between gap-1 px-1 pb-1">
        <Text
          numberOfLines={2}
          className="font-inter-semibold text-small text-ink-emphasis"
        >
          {meal.name}
        </Text>
        <View className="flex-row items-center justify-between">
          <Text className="font-inter-extrabold text-body text-festive-red">
            {price}
          </Text>
          <View className="h-6 w-6 items-center justify-center rounded-full bg-festive-red">
            <ChevronRight color={colors.white} size={14} strokeWidth={2.75} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

// The countdown in the band: a white pill with a red star.
function CountdownChip({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-1.5 self-start rounded-full bg-white px-3 py-1.5">
      <Star color={colors.festive.red} fill={colors.festive.red} size={12} />
      <Text className="font-inter-semibold text-small text-festive-red">
        {label}
      </Text>
    </View>
  );
}

function FeastSkeleton() {
  // White at low opacity: grey blocks wouldn't show on the red.
  const block = "rounded-2xl bg-white/10";
  return (
    <Breathing style={{ gap: GAP }}>
      <View style={{ height: HERO_HEIGHT }} className={block} />
      <View className="flex-row" style={{ gap: GAP }}>
        <View style={{ height: PAIR_HEIGHT }} className={`flex-1 ${block}`} />
        <View style={{ height: PAIR_HEIGHT }} className={`flex-1 ${block}`} />
      </View>
    </Breathing>
  );
}

// Home's "Handa for the Holidays", between Recommendations and Community
// Favorites: the feast-day dishes for Noche Buena and Media Noche.
//
// Edge to edge, one deep red block: glossy baubles, a gold star and a gift
// hanging at its top right, faint snow dots, the title and, in December, a
// countdown, then the dishes right on the red: the mains as
// one spread (the priciest, the showpiece, as a wide hero; the rest in
// pairs; an odd one out full width), then "Sweets." as white cards. Every tile leads with the whole
// dish's price, like every meal card; mains add how many it's good for and
// what that comes to a plate.
//
// Meals come from tags (see core/meals/utils/holiday.ts), filtered by the
// user's preferences like every Home section. With none to show, the
// section hides rather than showing an empty band.
export function HolidayFeastSection() {
  const reduceMotion = useReduceMotion();
  const { meals, isLoading } = usePreferredMeals();
  const { mains, sweets } = useMemo(() => {
    const has = (meal: MealType, tag: string) =>
      (meal.tags ?? []).includes(tag);
    return {
      mains: meals
        .filter((m) => has(m, HOLIDAY_MAIN_TAG))
        .sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0)),
      sweets: meals
        .filter((m) => has(m, HOLIDAY_SWEET_TAG) && !has(m, HOLIDAY_MAIN_TAG))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  }, [meals]);
  const countdown = useMemo(() => holidayCountdown(new Date()), []);
  const [band, setBand] = useState({ width: 0, height: 0 });
  const [selected, setSelected] = useState<MealType | null>(null);
  const { meal: detailMeal, loading: detailLoading } = useFullMeal(selected);

  if (!isLoading && mains.length === 0 && sweets.length === 0) return null;

  const [hero, ...rest] = mains;
  const pairs = chunk(rest, 2);
  const enter = (i: number) =>
    reduceMotion
      ? FadeIn.duration(200)
      : FadeInDown.delay(i * 70)
          .duration(360)
          .easing(EASE);
  const open = (meal: MealType) => () => setSelected(meal);
  let block = 0;

  return (
    // Edge to edge: -mx-5 undoes Home's px-5, so the band runs the full
    // screen width; the content's own px-5 lines it up with the page.
    // Rounded corners, clipped so the gradient and ornaments follow them.
    <View className="-mx-5 overflow-hidden rounded-3xl">
      <LinearGradient
        colors={BAND}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        onLayout={(e) =>
          setBand({
            width: e.nativeEvent.layout.width,
            height: e.nativeEvent.layout.height,
          })
        }
        style={{ paddingBottom: 24 }}
      >
        <SnowDots width={band.width} height={band.height} />
        <View style={{ position: "absolute", top: 0, right: 4 }}>
          <HangingOrnaments />
        </View>

        {/* The title keeps clear of the ornaments on its right, and the
            dishes start below them. */}
        <View
          className="gap-3 pl-5 pt-5"
          style={{
            paddingRight: ORNAMENTS_WIDTH - 24,
            minHeight: ORNAMENTS_HEIGHT - 6,
          }}
        >
          <View className="gap-1">
            <Text className="font-inter-extrabold text-heading tracking-display text-white">
              Handa for the Holidays
              {/* The section-title dot, in gold: orange won't read on red. */}
              <Text className="text-festive-gold">.</Text>
            </Text>
            <Text className="font-inter-regular text-body leading-5 text-festive-cream">
              Feast-day dishes for Christmas Eve and New Year's Eve
            </Text>
          </View>
          {countdown && <CountdownChip label={countdown} />}
        </View>

        {/* The dishes, straight on the red, lined up with the page's px-5. */}
        <View className="gap-5 px-5 pt-2">
          {isLoading ? (
            <FeastSkeleton />
          ) : (
            <>
              {mains.length > 0 && (
                <View style={{ gap: GAP }}>
                  <Animated.View entering={enter(block++)}>
                    <MainTile
                      meal={hero}
                      size="large"
                      height={HERO_HEIGHT}
                      onPress={open(hero)}
                    />
                  </Animated.View>
                  {pairs.map((pair) => (
                    <Animated.View
                      key={pair[0].id}
                      entering={enter(block++)}
                      className="flex-row"
                      style={{ gap: GAP }}
                    >
                      {pair.map((meal) => (
                        <View key={meal.id} style={{ flex: 1 }}>
                          <MainTile
                            meal={meal}
                            size="medium"
                            height={
                              pair.length === 2 ? PAIR_HEIGHT : CLOSER_HEIGHT
                            }
                            onPress={open(meal)}
                          />
                        </View>
                      ))}
                    </Animated.View>
                  ))}
                </View>
              )}

              {sweets.length > 0 && (
                <View className="gap-2.5">
                  <Text className="font-inter-extrabold text-subheading tracking-tight text-white">
                    Sweets
                    <Text className="text-festive-gold">.</Text>
                  </Text>
                  <View style={{ gap: GAP }}>
                    {chunk(sweets, SWEETS_PER_ROW).map((row) => (
                      <Animated.View
                        key={row[0].id}
                        entering={enter(block++)}
                        className="flex-row"
                        style={{ gap: GAP }}
                      >
                        {row.map((meal) => (
                          <SweetCard
                            key={meal.id}
                            meal={meal}
                            onPress={open(meal)}
                          />
                        ))}
                        {/* A short last row keeps the cards the same width. */}
                        {Array.from(
                          { length: SWEETS_PER_ROW - row.length },
                          (_, i) => (
                            <View key={`gap-${i}`} style={{ flex: 1 }} />
                          ),
                        )}
                      </Animated.View>
                    ))}
                  </View>
                </View>
              )}
            </>
          )}
        </View>
      </LinearGradient>

      <MealDetailSheet
        meal={detailMeal}
        loading={detailLoading}
        onClose={() => setSelected(null)}
      />
    </View>
  );
}

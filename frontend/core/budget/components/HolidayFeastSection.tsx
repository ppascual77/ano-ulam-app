import { useMemo, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown } from "react-native-reanimated";
import { Star } from "lucide-react-native";
import { AppText, Breathing } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { MealPhotoTile, type MealPhotoTileSize } from "@/frontend/core/meals/components/card/MealPhotoTile";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import { useFullMeal } from "@/frontend/core/meals/hooks/useFullMeal";
import { usePreferredMeals } from "@/frontend/core/meals/hooks/usePreferredMeals";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { HOLIDAY_MAIN_TAG, HOLIDAY_SWEET_TAG, holidayCountdown } from "@/frontend/core/meals/utils/holiday";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { Garland, Parol } from "./HolidayDecor";

const GAP = 6;
const HERO_HEIGHT = 210;
const PAIR_HEIGHT = 180;
const CLOSER_HEIGHT = 160;
const SWEET_HEIGHT = 140;
const SWEETS_PER_ROW = 3;
const EASE = Easing.out(Easing.cubic);

const chunk = <T,>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));

const servesLabel = (meal: MealType) => (meal.serving_size ? `per serving · serves ${meal.serving_size}` : "per serving");

function FeastTile({ meal, size, height, onPress }: { meal: MealType; size: MealPhotoTileSize; height: number; onPress: () => void }) {
  return (
    <MealPhotoTile
      meal={meal}
      size={size}
      height={height}
      stat={`₱${meal.price}`}
      caption={servesLabel(meal)}
      // New feast dishes have few saves yet; a "0" pill would undersell them.
      topRight={null}
      onPress={onPress}
      accessibilityLabel={`${meal.name}, ₱${meal.price} per serving`}
    />
  );
}

// The countdown under the subtitle: a white pill with a red star.
function CountdownChip({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-1.5 self-start rounded-full border border-festive-gold bg-white px-3 py-1.5">
      <Star color={colors.festive.red} fill={colors.festive.red} size={12} />
      <Text className="font-inter-semibold text-small text-festive-red">{label}</Text>
    </View>
  );
}

function FeastSkeleton() {
  const block = "rounded-2xl bg-ink-emphasis/5";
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
// Favorites: the feast-day dishes for Noche Buena and Media Noche, in one
// spread on a warm cream panel set apart from the white sections around it.
//
// Layout, top to bottom: a string of lights along the panel's top edge, the
// title with a parol beside it, a countdown chip in December, then the mains
// (the priciest, the showpiece, as a wide hero; the rest in pairs; an odd
// one out full width), then "Sweets." as a row of small tiles. Every tile
// leads with its per-serving price, the question a feast plan starts with.
//
// Meals come from tags (see core/meals/utils/holiday.ts), filtered by the
// user's preferences like every Home section. With none to show, the
// section hides rather than showing an empty panel.
export function HolidayFeastSection() {
  const reduceMotion = useReduceMotion();
  const { meals, isLoading } = usePreferredMeals();
  const { mains, sweets } = useMemo(() => {
    const has = (meal: MealType, tag: string) => (meal.tags ?? []).includes(tag);
    return {
      mains: meals.filter((m) => has(m, HOLIDAY_MAIN_TAG)).sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0)),
      sweets: meals.filter((m) => has(m, HOLIDAY_SWEET_TAG) && !has(m, HOLIDAY_MAIN_TAG)).sort((a, b) => a.name.localeCompare(b.name)),
    };
  }, [meals]);
  const countdown = useMemo(() => holidayCountdown(new Date()), []);
  const [selected, setSelected] = useState<MealType | null>(null);
  const { meal: detailMeal, loading: detailLoading } = useFullMeal(selected);

  if (!isLoading && mains.length === 0 && sweets.length === 0) return null;

  const [hero, ...rest] = mains;
  const pairs = chunk(rest, 2);
  const enter = (i: number) => (reduceMotion ? FadeIn.duration(200) : FadeInDown.delay(i * 70).duration(360).easing(EASE));
  const open = (meal: MealType) => () => setSelected(meal);
  let block = 0;

  return (
    <View className="overflow-hidden rounded-3xl bg-festive-cream">
      <Garland />

      <View className="gap-4 px-4 pb-4">
        <View className="flex-row items-start gap-3">
          <View className="flex-1 gap-2 pt-1">
            <View>
              <AppText variant="sectionTitle" dot>
                Handa for the Holidays
              </AppText>
              <AppText variant="caption">Feast-day dishes for Christmas Eve and New Year's Eve</AppText>
            </View>
            {countdown && <CountdownChip label={countdown} />}
          </View>
          <Parol size={48} />
        </View>

        {isLoading ? (
          <FeastSkeleton />
        ) : (
          <>
            {mains.length > 0 && (
              <View style={{ gap: GAP }}>
                <Animated.View entering={enter(block++)}>
                  <FeastTile meal={hero} size="large" height={HERO_HEIGHT} onPress={open(hero)} />
                </Animated.View>
                {pairs.map((pair) => (
                  <Animated.View key={pair[0].id} entering={enter(block++)} className="flex-row" style={{ gap: GAP }}>
                    {pair.map((meal) => (
                      <View key={meal.id} style={{ flex: 1 }}>
                        <FeastTile
                          meal={meal}
                          size="medium"
                          height={pair.length === 2 ? PAIR_HEIGHT : CLOSER_HEIGHT}
                          onPress={open(meal)}
                        />
                      </View>
                    ))}
                  </Animated.View>
                ))}
              </View>
            )}

            {sweets.length > 0 && (
              <View className="gap-2">
                <AppText variant="sheetSection" dot>
                  Sweets
                </AppText>
                <View style={{ gap: GAP }}>
                  {chunk(sweets, SWEETS_PER_ROW).map((row) => (
                    <Animated.View key={row[0].id} entering={enter(block++)} className="flex-row" style={{ gap: GAP }}>
                      {row.map((meal) => (
                        <View key={meal.id} style={{ flex: 1 }}>
                          <FeastTile meal={meal} size="small" height={SWEET_HEIGHT} onPress={open(meal)} />
                        </View>
                      ))}
                      {/* A short last row keeps the tiles the same width. */}
                      {Array.from({ length: SWEETS_PER_ROW - row.length }, (_, i) => (
                        <View key={`gap-${i}`} style={{ flex: 1 }} />
                      ))}
                    </Animated.View>
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </View>

      <MealDetailSheet meal={detailMeal} loading={detailLoading} onClose={() => setSelected(null)} />
    </View>
  );
}

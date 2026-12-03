import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import Animated, { FadeInDown } from "react-native-reanimated";
import { AppText, BottomSheet, DotLabel } from "@/frontend/components/ui";
import { MacroSection } from "@/frontend/core/meals/components/detail/MacroSection";
import { RelatedMealCard } from "@/frontend/core/meals/components/detail/RelatedMealCard";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { useMealsForIngredient } from "@/frontend/core/prices/hooks/usePriceMeals";
import type { PriceItem } from "@/frontend/core/prices/utils/prices";
import { PRICE_CARD as CARD, PriceSummary, enterPriceBlock as enter } from "@/frontend/core/prices/components/PriceSummary";

const MEALS_PAGE = 4;

// The opening sequence lives in PriceSummary (price, trend); the blocks
// below continue its stagger.

// "Bangus, Large" → "Bangus", "Sardines (Tamban)" → "Sardines".
const baseName = (name: string) => name.split(/[,(]/)[0].trim();

type DetailBodyProps = {
  item: PriceItem;
  onOpenMeal: (meal: MealType) => void;
};

// The sheet's content. Keyed per open by PriceDetailSheet, so mounting it
// plays the whole opening sequence again.
function DetailBody({ item, onOpenMeal }: DetailBodyProps) {
  const [shownMeals, setShownMeals] = useState(MEALS_PAGE);
  const meals = useMealsForIngredient(item.ingredientId);
  const mealList = meals.data ?? [];
  const mealsLoading = !!item.ingredientId && meals.isLoading;

  const name = baseName(item.name);

  return (
    <View className="gap-4 px-5 pb-8 pt-6">
      <PriceSummary item={item} />

      {item.nutrition && (
        <Animated.View entering={enter(3)} className={CARD}>
          <View className="mb-3 flex-row items-center justify-between">
            <DotLabel>Nutrition</DotLabel>
            <Text className="font-inter-regular text-small text-ink-subtle">per {item.nutrition.basis}</Text>
          </View>
          <MacroSection
            calories={item.nutrition.calories}
            protein={item.nutrition.protein}
            carbs={item.nutrition.carbs}
            fats={item.nutrition.fats}
          />
        </Animated.View>
      )}

      {/* Last: what to make with it, same cards as Meal Details' related
          meals. Always shown, so it never just disappears while loading. */}
      <Animated.View entering={enter(4)} className="mt-4">
        <AppText variant="sectionTitle" dot>
          {`What to cook with ${name}`}
        </AppText>
        <AppText variant="caption" className="mb-3">
          Recipes that use it, so you know what to buy it for.
        </AppText>

        {mealsLoading ? (
          <View className="flex-row flex-wrap justify-between gap-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <View key={i} style={{ width: "48%", height: 170 }} className="rounded-xl bg-ink-emphasis/5" />
            ))}
          </View>
        ) : mealList.length === 0 ? (
          <Text className="font-inter-regular text-body text-ink-subtle">No recipes with {name.toLowerCase()} yet.</Text>
        ) : (
          <>
            <View className="flex-row flex-wrap justify-between gap-y-3">
              {mealList.slice(0, shownMeals).map((meal, i) => (
                // Cards pop in one by one, also as "View more" adds a page.
                <Animated.View
                  key={meal.id}
                  entering={FadeInDown.delay((i % MEALS_PAGE) * 70).duration(360)}
                  style={{ width: "48%" }}
                >
                  <RelatedMealCard meal={meal} width="100%" onPress={() => onOpenMeal(meal)} />
                </Animated.View>
              ))}
            </View>
            {shownMeals < mealList.length && (
              <Pressable onPress={() => setShownMeals((n) => n + MEALS_PAGE)} className="mt-3 self-center" hitSlop={8}>
                <Text className="font-inter-semibold text-body text-primary">View more</Text>
              </Pressable>
            )}
          </>
        )}
      </Animated.View>
    </View>
  );
}

type PriceDetailSheetProps = {
  /** null closes the sheet. */
  item: PriceItem | null;
  onClose: () => void;
  onClosed?: () => void;
  onOpenMeal: (meal: MealType) => void;
};

export function PriceDetailSheet({ item, onClose, onClosed, onOpenMeal }: PriceDetailSheetProps) {
  // Keep showing the last item while the sheet slides closed.
  const [shown, setShown] = useState<PriceItem | null>(item);
  // Bumped on every open, so reopening even the same item replays the
  // opening sequence (DetailBody is keyed by it).
  const [openCount, setOpenCount] = useState(0);
  useEffect(() => {
    if (item) {
      setShown(item);
      setOpenCount((n) => n + 1);
    }
  }, [item]);

  return (
    <BottomSheet
      visible={!!item}
      onClose={onClose}
      onClosed={onClosed}
      fitContent
      heightPercent={0.85}
    >
      {shown && (
        <DetailBody
          key={`${shown.id}-${openCount}`}
          item={shown}
          onOpenMeal={onOpenMeal}
        />
      )}
    </BottomSheet>
  );
}

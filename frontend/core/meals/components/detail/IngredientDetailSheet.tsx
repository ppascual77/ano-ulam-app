import { useEffect, useState } from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";
import { Text } from "@/frontend/components/ui/Text";
import Animated from "react-native-reanimated";
import { AppText, BottomSheet } from "@/frontend/components/ui";
import { capitalize } from "../../utils/dietary";
import { MicronutrientSection, NutritionSection, SourcesSection } from "./IngredientDetailSections";
import { IngredientPriceTrendSheet } from "./IngredientPriceTrendSheet";
import { PriceTrendTeaser } from "./PriceTrendTeaser";
import { useIngredientPriceTrend } from "@/frontend/core/prices/hooks/useIngredientPriceTrend";
import { riseIn, useCountUp } from "./sheetMotion";
import type { IngredientType } from "../../mealTypes";

type IngredientDetailSheetProps = {
  /** Already scaled to the meal's current servings by the caller (qty,
   *  price, macros), so this sheet never re-applies the servings math.
   *  null closes the sheet. */
  ingredient: IngredientType | null;
  onClose: () => void;
  /** Cap on the sheet's height, as a fraction of the screen. It sizes to its
   *  content below that and scrolls above it. MealDetailSheet sets this
   *  relative to its own height. */
  maxHeightPercent: number;
  /** A free user tapping locked micronutrients: open the Pro upsell. */
  onLockedPro?: () => void;
  /** The meal it's in, for the price trend's "In your <meal>". */
  mealName?: string;
  /** Passed to the price trend sheet (see IngredientPriceTrendSheet). */
  onOpenPriceWatch?: (commodityId: string) => void;
  onLockedAlerts?: () => void;
};

// The price trend sits a bit taller than this sheet, so it covers it and
// reads as the next step on top.
const TREND_EXTRA_HEIGHT = 0.13;
const TREND_MAX_HEIGHT = 0.9;

/** "₱20" counting up from ₱0 as the sheet opens, with the centavos smaller
 *  and fixed beside it. */
function EstimatedCost({ price }: { price: number }) {
  const [whole, cents] = price.toFixed(2).split(".");
  const shown = useCountUp(Number(whole), 160, 420);
  return (
    <View className="items-end">
      <Text className="font-inter-extrabold text-heading tracking-display text-primary">
        ₱{shown}
        <Text className="text-subheading tracking-normal">.{cents}</Text>
      </Text>
      <Text className="mt-1.5 font-inter-semibold text-sub uppercase tracking-wide text-ink-subtle">Est. cost</Text>
    </View>
  );
}

// Opened by tapping an ingredient card in MealDetailContent. Always rendered
// "inline" inside MealDetailSheet's own overlay slot: it sits on top of an
// already-open sheet, and two native Modals don't stack reliably (see
// BottomSheet's `overlay` / `presentation` docs).
export function IngredientDetailSheet({
  ingredient,
  onClose,
  maxHeightPercent,
  onLockedPro,
  mealName,
  onOpenPriceWatch,
  onLockedAlerts,
}: IngredientDetailSheetProps) {
  // Keep the last ingredient rendered while the sheet animates closed, so
  // it doesn't go blank before it's off-screen (same as MealDetailSheet).
  // `opens` keys the content, so every open remounts it and replays the
  // open choreography (see sheetMotion.ts).
  const [rendered, setRendered] = useState(ingredient);
  const [opens, setOpens] = useState(0);
  useEffect(() => {
    if (ingredient) {
      setRendered(ingredient);
      setOpens((n) => n + 1);
    }
  }, [ingredient]);

  const hasPrice = rendered?.price != null && rendered.price > 0;
  // Its DA price over the last 30 days, when there's one worth showing.
  const trend = useIngredientPriceTrend(rendered);
  const [trendOpen, setTrendOpen] = useState(false);
  // Closing (or switching) the ingredient closes its trend too.
  useEffect(() => {
    setTrendOpen(false);
  }, [ingredient]);
  const openTrend = () => {
    void Haptics.selectionAsync();
    setTrendOpen(true);
  };

  return (
    <>
      {/* fitContent: only as tall as this ingredient's sections need (a pantry
          item with no price is much shorter), capped at maxHeightPercent. */}
      <BottomSheet
        visible={!!ingredient}
        onClose={onClose}
        heightPercent={maxHeightPercent}
        presentation="inline"
        fitContent
      >
        {rendered && (
          <View key={opens} className="px-5 pt-6 pb-8">
            {/* The name with the amount under it on the left and the
                estimated cost as the one big figure on the right
                (top-aligned, so a wrapped name keeps it on its first line). */}
            <Animated.View entering={riseIn(0)}>
              <View className="flex-row items-start gap-4">
                <View className="flex-1">
                  <AppText variant="sectionTitle" dot>
                    {capitalize(rendered.name)}
                  </AppText>
                  {/* Amount used, then the conversion behind it (e.g. "150g
                      per piece") after a centered dot. */}
                  <Text className="mt-1.5 font-inter-regular text-body text-ink">
                    {rendered.qty}
                    {rendered.bridgeLabel && <Text className="text-ink-subtle">{`  ·  ${rendered.bridgeLabel}`}</Text>}
                  </Text>
                </View>
                {hasPrice && <EstimatedCost price={rendered.price!} />}
              </View>
            </Animated.View>

            {/* Right under the est. cost it explains. Between the header and
                Nutrition in the rise-in stagger. */}
            {trend && (
              <Animated.View entering={riseIn(0.5)}>
                <PriceTrendTeaser item={trend.item} onPress={openTrend} />
              </Animated.View>
            )}

            <NutritionSection item={rendered} />
            <MicronutrientSection item={rendered} onLockedPro={onLockedPro} />
            <SourcesSection item={rendered} />
          </View>
        )}
      </BottomSheet>
      {/* After the ingredient sheet, so it opens on top of it. */}
      {rendered && (
        <IngredientPriceTrendSheet
          trend={trendOpen ? trend : null}
          ingredientName={rendered.name}
          qty={rendered.qty}
          mealName={mealName}
          onClose={() => setTrendOpen(false)}
          maxHeightPercent={Math.min(TREND_MAX_HEIGHT, maxHeightPercent + TREND_EXTRA_HEIGHT)}
          onOpenPriceWatch={onOpenPriceWatch}
          onLockedAlerts={onLockedAlerts}
        />
      )}
    </>
  );
}

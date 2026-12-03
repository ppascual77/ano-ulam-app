import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import Animated from "react-native-reanimated";
import { ArrowUpRight, ChevronLeft, Lightbulb } from "lucide-react-native";
import { BottomSheet, DotLabel } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { PriceAlertBell } from "@/frontend/core/prices/components/PriceAlertBell";
import { PRICE_CARD, PriceSummary, enterPriceBlock } from "@/frontend/core/prices/components/PriceSummary";
import type { IngredientPriceTrend } from "@/frontend/core/prices/hooks/useIngredientPriceTrend";
import { formatPeso, formatShortDate, unitSuffix } from "@/frontend/core/prices/utils/prices";
import { capitalize } from "../../utils/dietary";

type IngredientPriceTrendSheetProps = {
  /** null closes the sheet. */
  trend: IngredientPriceTrend | null;
  /** The ingredient as the meal names it, on the back button. */
  ingredientName: string;
  /** The amount the meal uses ("300 g"), for the meal cost card. */
  qty: string;
  /** For "In your <meal>"; "In this meal" without it. */
  mealName?: string;
  onClose: () => void;
  maxHeightPercent: number;
  /** Shows "Open in Price Watch"; the caller closes Meal Details and opens
   *  this commodity there. */
  onOpenPriceWatch?: (commodityId: string) => void;
  /** Shows the price alert row; a free user's tap calls this to open the
   *  caller's inline Pro sheet (see PriceAlertBell's `onLocked`). */
  onLockedAlerts?: () => void;
};

const peso2 = (n: number) => `₱${n.toFixed(2)}`;

/** "₱6.60 less than last week (₱109.20)", in the trend color. */
function CostDelta({ today, weekAgo }: { today: number; weekAgo: number }) {
  const diff = Math.round((today - weekAgo) * 100) / 100;
  if (diff === 0) return <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">Same as last week</Text>;
  return (
    <Text className={`mt-0.5 font-inter-bold text-small ${diff < 0 ? "text-trend-down" : "text-trend-up"}`}>
      {peso2(Math.abs(diff))} {diff < 0 ? "less" : "more"}
      <Text className="font-inter-regular text-ink-subtle">{` than last week (${peso2(weekAgo)})`}</Text>
    </Text>
  );
}

function TrendBody({ trend, ingredientName, qty, mealName, onClose, onOpenPriceWatch, onLockedAlerts }: Omit<IngredientPriceTrendSheetProps, "trend" | "maxHeightPercent"> & { trend: IngredientPriceTrend }) {
  const { item, mealCost, low } = trend;
  const lowNote = low
    ? low.date === item.latestDate
      ? "Today's price is the lowest in 30 days."
      : `Lowest in 30 days: ${formatPeso(low.price)}${unitSuffix(item)} on ${formatShortDate(low.date)}.`
    : null;

  return (
    <View className="pb-8">
      {/* Back to the ingredient it came from, which is still open under it. */}
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={`Back to ${ingredientName}`}
        hitSlop={8}
        className="ml-3 mt-3 flex-row items-center gap-0.5 self-start rounded-xl px-1.5 py-1 active:bg-primary/5"
      >
        <ChevronLeft color={colors.primary} size={18} />
        <Text className="font-inter-semibold text-body text-primary">{capitalize(ingredientName)}</Text>
      </Pressable>

      <View className="gap-4 px-5 pt-3">
        <PriceSummary item={item} />

        {/* What the change means for this meal, when DA prices it. */}
        {mealCost ? (
          <Animated.View entering={enterPriceBlock(3)} className="rounded-3xl bg-tinted-bg p-4">
            <DotLabel className="mb-2">{mealName ? `In your ${mealName}` : "In this meal"}</DotLabel>
            <View className="flex-row items-baseline justify-between gap-3">
              <Text className="flex-1 font-inter-regular text-body text-ink">{qty} at today&apos;s price</Text>
              <Text className="font-inter-extrabold text-heading tracking-display text-primary" style={{ fontVariant: ["tabular-nums"] }}>
                {peso2(mealCost.today)}
              </Text>
            </View>
            <CostDelta today={mealCost.today} weekAgo={mealCost.weekAgo} />
            {lowNote && (
              <View className="mt-3 flex-row gap-2 border-t border-primary/15 pt-3">
                <Lightbulb color={colors.primary} size={16} />
                <Text className="flex-1 font-inter-regular text-small text-ink">{lowNote}</Text>
              </View>
            )}
          </Animated.View>
        ) : (
          lowNote && (
            <Animated.View entering={enterPriceBlock(3)} className="flex-row gap-2 px-1">
              <Lightbulb color={colors.ink.subtle} size={16} />
              <Text className="flex-1 font-inter-regular text-small text-ink-subtle">{lowNote}</Text>
            </Animated.View>
          )
        )}

        {onLockedAlerts && (
          <Animated.View entering={enterPriceBlock(4)} className={`${PRICE_CARD} flex-row items-center gap-3 py-3`}>
            <View className="flex-1">
              <Text className="font-inter-semibold text-body text-ink-emphasis">Price drop alerts</Text>
              <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">A push the day market prices drop</Text>
            </View>
            <PriceAlertBell onLocked={onLockedAlerts} />
          </Animated.View>
        )}

        {onOpenPriceWatch && (
          <Animated.View entering={enterPriceBlock(5)}>
            <Pressable
              onPress={() => onOpenPriceWatch(item.id)}
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-1.5 rounded-full border border-primary py-3 active:bg-primary/5"
            >
              <Text className="font-inter-semibold text-body text-primary">Open in Price Watch</Text>
              <ArrowUpRight color={colors.primary} size={16} />
            </Pressable>
          </Animated.View>
        )}

        <Text className="text-center font-inter-regular text-small text-ink-subtle">
          Dept. of Agriculture daily price monitoring, Metro Manila wet markets.
        </Text>
      </View>
    </View>
  );
}

// Meal Details → ingredient → its price trend. Opens on top of the
// ingredient sheet (same overlay slot, rendered after it), so Back returns
// to the ingredient and the meal stays underneath. Inline, never a native
// Modal: two don't stack (see BottomSheet's `overlay`).
export function IngredientPriceTrendSheet({ trend, maxHeightPercent, ...rest }: IngredientPriceTrendSheetProps) {
  // Keep the last trend rendered while the sheet slides closed, and replay
  // the opening sequence on every open (same as IngredientDetailSheet).
  const [rendered, setRendered] = useState(trend);
  const [opens, setOpens] = useState(0);
  useEffect(() => {
    if (trend) {
      setRendered(trend);
      setOpens((n) => n + 1);
    }
  }, [trend]);

  return (
    <BottomSheet visible={!!trend} onClose={rest.onClose} heightPercent={maxHeightPercent} presentation="inline" fitContent>
      {rendered && <TrendBody key={opens} trend={rendered} {...rest} />}
    </BottomSheet>
  );
}

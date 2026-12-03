import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import Animated from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { ArrowUpRight, BellRing, ChevronRight, Lightbulb } from "lucide-react-native";
import { BottomSheet, DotLabel } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { ProBadge } from "@/frontend/core/pro/components/ProBadge";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";
import { PriceAlertBell } from "@/frontend/core/prices/components/PriceAlertBell";
import { PRICE_CARD, PriceSummary, enterPriceBlock } from "@/frontend/core/prices/components/PriceSummary";
import { TREND_BG, TREND_TEXT, TrendIcon } from "@/frontend/core/prices/components/TrendIcon";
import type { IngredientPriceTrend } from "@/frontend/core/prices/hooks/useIngredientPriceTrend";
import { formatPeso, formatShortDate, trendOf, unitSuffix } from "@/frontend/core/prices/utils/prices";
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

/** "In your <meal>": what this ingredient costs the meal today, how that
 *  moved since last week (a trend pill, like the price card above it), and
 *  the 30-day low when there is one. */
function MealCostCard({ today, weekAgo, qty, mealName, lowNote }: { today: number; weekAgo: number; qty: string; mealName?: string; lowNote: string | null }) {
  const diff = Math.round((today - weekAgo) * 100) / 100;
  const trend = trendOf(diff);
  return (
    <View className="rounded-3xl bg-tinted-bg p-4">
      <DotLabel>{mealName ? `In your ${mealName}` : "In this meal"}</DotLabel>

      <View className="mt-3 flex-row items-end justify-between gap-3">
        <View className="flex-1">
          <Text className="font-inter-semibold text-body text-ink-emphasis">{qty}</Text>
          <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">at today&apos;s price</Text>
        </View>
        <Text className="font-inter-extrabold text-heading tracking-display text-primary" style={{ fontVariant: ["tabular-nums"] }}>
          {peso2(today)}
        </Text>
      </View>

      <View className="mt-3 flex-row items-center justify-between gap-3 border-t border-primary/15 pt-3">
        <View className={`flex-row items-center gap-1 rounded-full px-3 py-1.5 ${TREND_BG[trend]}`}>
          <TrendIcon pct={diff} />
          <Text className={`font-inter-bold text-small ${TREND_TEXT[trend]}`}>
            {diff === 0 ? "Same as last week" : `${peso2(Math.abs(diff))} ${diff < 0 ? "less" : "more"}`}
          </Text>
        </View>
        {diff !== 0 && (
          <Text className="font-inter-regular text-small text-ink-subtle">
            Last week <Text className="font-inter-semibold text-ink">{peso2(weekAgo)}</Text>
          </Text>
        )}
      </View>

      {lowNote && (
        <View className="mt-3 flex-row items-center gap-2.5 rounded-2xl bg-white px-3 py-2.5">
          <View className="h-7 w-7 items-center justify-center rounded-full bg-primary/10">
            <Lightbulb color={colors.primary} size={14} />
          </View>
          <Text className="flex-1 font-inter-regular text-small text-ink">{lowNote}</Text>
        </View>
      )}
    </View>
  );
}

/** Price drop alerts. Free: an orange Pro strip, like the other Pro
 *  invitations, opening the alerts feature sheet. Pro: the on/off bell. */
function AlertsRow({ onLocked }: { onLocked: () => void }) {
  const isPro = useIsPro();
  if (!isPro) {
    return (
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          onLocked();
        }}
        accessibilityRole="button"
        accessibilityLabel="Price drop alerts, a Pro feature. A push the day market prices drop."
        className="flex-row items-center gap-3 rounded-2xl bg-accent/10 px-4 py-3 active:opacity-70"
      >
        <View className="h-9 w-9 items-center justify-center rounded-full bg-accent">
          <BellRing color={colors.white} size={18} />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="font-inter-semibold text-body text-ink-emphasis">Price drop alerts</Text>
            <ProBadge />
          </View>
          <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">A push the day market prices drop</Text>
        </View>
        <ChevronRight color={colors.accent} size={18} />
      </Pressable>
    );
  }
  return (
    <View className={`${PRICE_CARD} flex-row items-center gap-3 py-3`}>
      <View className="flex-1">
        <Text className="font-inter-semibold text-body text-ink-emphasis">Price drop alerts</Text>
        <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">A push the day market prices drop</Text>
      </View>
      <PriceAlertBell onLocked={onLocked} />
    </View>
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
      <View className="gap-4 px-5 pt-5">
        {/* Back to the ingredient it came from, which is still open under it. */}
        <PriceSummary item={item} onBack={onClose} backLabel={`Back to ${capitalize(ingredientName)}`} />

        {/* What the change means for this meal, when DA prices it. */}
        {mealCost ? (
          <Animated.View entering={enterPriceBlock(3)}>
            <MealCostCard today={mealCost.today} weekAgo={mealCost.weekAgo} qty={qty} mealName={mealName} lowNote={lowNote} />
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
          <Animated.View entering={enterPriceBlock(4)}>
            <AlertsRow onLocked={onLockedAlerts} />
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

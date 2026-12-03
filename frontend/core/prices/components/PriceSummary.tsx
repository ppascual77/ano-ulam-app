import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import Animated, { FadeInDown } from "react-native-reanimated";
import { ArrowLeft } from "lucide-react-native";
import { AppText, DotLabel } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { useCountTo } from "@/frontend/core/prices/hooks/useCountTo";
import { formatPeso, formatShortDate, trendOf, unitLabel, type PriceItem } from "@/frontend/core/prices/utils/prices";
import { priceWatchCategories } from "@/frontend/features/price-watch/constants/categories";
import { PriceTrendChart } from "./PriceTrendChart";
import { TREND_BG, TREND_TEXT, TrendIcon } from "./TrendIcon";

// A DA commodity's price at a glance: what it is, today's price and its
// 30-day chart. The top of Price Watch's detail sheet, and the ingredient
// price trend sheet in Meal Details, so both read the same.
//
// The opening sequence, like the showreel's price scene, replayed on every
// mount:
//   0ms     blocks rise in one after another (STAGGER_MS apart)
//   250ms   the price counts down from last week's to today's
//   ~0.5s   the 30-day line draws itself, then the latest price lands as
//           the accent dot
const STAGGER_MS = 90;
const ENTER_MS = 420;
const COUNT_DELAY_MS = 250;
const COUNT_MS = 900;
const CHART_DELAY_MS = 500;

/** Entrance for the `step`th block of a price sheet. PriceSummary takes
 *  steps 0 to 2; a sheet's own blocks below it continue from 3. */
export const enterPriceBlock = (step: number) => FadeInDown.delay(step * STAGGER_MS).duration(ENTER_MS);

// Each block of the sheet sits in its own soft card, so the layout reads
// in clear chunks: price, trend, nutrition.
export const PRICE_CARD = "rounded-3xl border border-ink-emphasis/10 bg-white p-4";

type PriceSummaryProps = {
  item: PriceItem;
  /** A back arrow beside the name, like every other page's header (the
   *  ingredient price trend sheet, back to its ingredient). */
  onBack?: () => void;
  /** The back arrow's screen reader label. */
  backLabel?: string;
};

export function PriceSummary({ item, onBack, backLabel = "Back" }: PriceSummaryProps) {
  const from = item.weekAgoPrice ?? item.latestPrice;
  const price = useCountTo(from, item.latestPrice, COUNT_DELAY_MS, COUNT_MS);
  // Whole pesos while counting when both ends are whole, so no cents flash by.
  const wholePesos = Number.isInteger(from) && Number.isInteger(item.latestPrice);
  const shownPrice = wholePesos ? Math.round(price) : Math.round(price * 100) / 100;
  const trend = trendOf(item.pctChange);
  const category = priceWatchCategories.find((c) => c.id === item.category)?.label ?? item.category;

  return (
    <>
      {/* What it is. */}
      <Animated.View entering={enterPriceBlock(0)} className="mb-1">
        {onBack ? (
          // With a way back: the page header every screen uses, the arrow
          // beside the dotted title, and what it is and how fresh under it.
          <View className="flex-row items-start gap-3">
            <Pressable onPress={onBack} hitSlop={10} className="h-8 justify-center" accessibilityRole="button" accessibilityLabel={backLabel}>
              <ArrowLeft color={colors.ink.emphasis} size={20} />
            </Pressable>
            <View className="flex-1">
              <AppText variant="sectionTitle" dot>
                {item.name}
              </AppText>
              <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">
                {item.specification ? `${category} · ${item.specification}` : category}
              </Text>
              <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">
                {item.stale ? "Last reported " : "As of "}
                <Text className="font-inter-semibold text-accent">{formatShortDate(item.latestDate)}</Text>
              </Text>
            </View>
          </View>
        ) : (
          <>
            {/* Category on the left, how fresh the price is on the right
                ("Last reported" once DA stopped listing it). */}
            <View className="mb-1 flex-row items-center justify-between">
              <DotLabel>{category}</DotLabel>
              <Text className="font-inter-regular text-small text-ink-subtle">
                {item.stale ? "Last reported " : "As of "}
                <Text className="font-inter-semibold text-accent">{formatShortDate(item.latestDate)}</Text>
              </Text>
            </View>
            <AppText variant="sectionTitle" dot>
              {item.name}
            </AppText>
            {!!item.specification && <AppText variant="caption">{item.specification}</AppText>}
          </>
        )}
      </Animated.View>

      {/* What it costs: today's price, then how it moved vs last week. */}
      <Animated.View entering={enterPriceBlock(1)} className={PRICE_CARD}>
        <DotLabel>{item.stale ? "Last price" : "Today's price"}</DotLabel>
        <View className="mt-2 flex-row items-baseline gap-2">
          {/* Counts down (or up) from last week's price to today's. */}
          <Text style={{ fontVariant: ["tabular-nums"] }} className="font-inter-extrabold text-subhero tracking-display text-ink-emphasis">
            {formatPeso(shownPrice)}
          </Text>
          <Text className="font-inter-regular text-body text-ink-subtle">{unitLabel(item)}</Text>
        </View>

        {(item.pctChange != null || item.weekAgoPrice != null) && (
          <View className="mt-3 flex-row items-center justify-between border-t border-ink-emphasis/10 pt-3">
            {item.pctChange != null ? (
              <View className={`flex-row items-center gap-1 rounded-full px-3 py-1.5 ${TREND_BG[trend]}`}>
                <TrendIcon pct={item.pctChange} />
                <Text className={`font-inter-bold text-body ${TREND_TEXT[trend]}`}>
                  {item.pctChange === 0 ? "Stable" : `${item.pctChange > 0 ? "+" : ""}${item.pctChange}%`} vs last week
                </Text>
              </View>
            ) : (
              <View />
            )}
            {item.weekAgoPrice != null && (
              <Text className="font-inter-regular text-small text-ink-subtle">
                Last week <Text className="font-inter-semibold text-ink">{formatPeso(item.weekAgoPrice)}</Text>
              </Text>
            )}
          </View>
        )}
      </Animated.View>

      <Animated.View entering={enterPriceBlock(2)} className={PRICE_CARD}>
        <DotLabel className="mb-3">30-day trend</DotLabel>
        <PriceTrendChart daily={item.daily} drawDelay={CHART_DELAY_MS} />
      </Animated.View>
    </>
  );
}

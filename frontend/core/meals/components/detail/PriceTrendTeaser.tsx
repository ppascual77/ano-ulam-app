import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { ChevronRight } from "lucide-react-native";
import { DotLabel } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { PriceSparkline } from "@/frontend/core/prices/components/PriceSparkline";
import { TREND_BG, TREND_TEXT, TrendIcon } from "@/frontend/core/prices/components/TrendIcon";
import { formatPeso, formatShortDate, trendOf, unitSuffix, type PriceItem } from "@/frontend/core/prices/utils/prices";

/** When the sparkline starts drawing: once the card has risen in. */
const SPARK_DELAY_MS = 300;

// The ingredient sheet's price card, under the est. cost it explains: the
// DA price today, its change vs last week and a preview of the 30-day line.
// The whole card opens the price trend sheet. Shown only when there's a
// history (useIngredientPriceTrend). Once DA stopped reporting it, it reads
// as reference: last price and when, no change.
export function PriceTrendTeaser({ item, onPress }: { item: PriceItem; onPress: () => void }) {
  const trend = trendOf(item.pctChange);
  const cta = item.stale ? "See price history" : "See 30-day price trend";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.stale ? "Last palengke price" : "Palengke price"} ${formatPeso(item.latestPrice)}${unitSuffix(item)}. ${cta}`}
      className="mt-6 overflow-hidden rounded-2xl border border-primary/10 bg-white active:bg-primary/5"
    >
      <View className="flex-row items-center gap-3 py-3.5 pl-4 pr-3.5">
        <View className="flex-1">
          <DotLabel>{item.stale ? "Last palengke price" : "Palengke price"}</DotLabel>
          <Text className="mt-1.5 font-inter-extrabold text-subheading text-ink-emphasis" style={{ fontVariant: ["tabular-nums"] }}>
            {formatPeso(item.latestPrice)}
            <Text className="font-inter-regular text-small text-ink-subtle"> {unitSuffix(item)}</Text>
          </Text>
          {item.stale ? (
            <View className="mt-1.5 self-start rounded-full bg-ink-emphasis/5 px-2.5 py-1">
              <Text className="font-inter-semibold text-small text-ink-subtle">Last reported {formatShortDate(item.latestDate)}</Text>
            </View>
          ) : (
            item.pctChange != null && (
              <View className={`mt-1.5 flex-row items-center gap-1 self-start rounded-full px-2.5 py-1 ${TREND_BG[trend]}`}>
                <TrendIcon pct={item.pctChange} size={12} />
                <Text className={`font-inter-bold text-small ${TREND_TEXT[trend]}`}>
                  {item.pctChange === 0 ? "Same as last week" : `${Math.abs(item.pctChange)}% vs last week`}
                </Text>
              </View>
            )
          )}
        </View>
        <PriceSparkline item={item} variant="card" delay={SPARK_DELAY_MS} />
      </View>
      <View className="flex-row items-center justify-between border-t border-ink-emphasis/5 bg-primary/5 py-3 pl-4 pr-3.5">
        <Text className="font-inter-semibold text-body text-primary">{cta}</Text>
        <ChevronRight color={colors.primary} size={16} />
      </View>
    </Pressable>
  );
}

import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { formatPeso, formatShortDate, trendOf, unitSuffix, type PriceItem } from "@/frontend/core/prices/utils/prices";
import { PriceSparkline } from "@/frontend/core/prices/components/PriceSparkline";
import { TREND_TEXT } from "@/frontend/core/prices/components/TrendIcon";

const TREND_BG = { down: "bg-trend-down/10", up: "bg-trend-up/10", flat: "bg-trend-flat/15" } as const;

// "↓ 4.3%", "↑ 1.5%", or "Steady" (no change, or no week-ago price).
export function changeLabel(pct: number | null) {
  const trend = trendOf(pct);
  if (trend === "flat" || pct == null) return "Steady";
  return `${trend === "down" ? "↓" : "↑"} ${Math.abs(pct)}%`;
}

// The week's change as a small tinted pill.
export function ChangePill({ pct }: { pct: number | null }) {
  const trend = trendOf(pct);
  return (
    <View className={`self-end rounded-full px-2 py-0.5 ${TREND_BG[trend]}`}>
      <Text className={`font-inter-bold text-sub ${TREND_TEXT[trend]}`}>{changeLabel(pct)}</Text>
    </View>
  );
}

type PriceRowProps = {
  item: PriceItem;
  onPress: () => void;
  /** Shown instead of the commodity name (a kind inside a folded family). */
  title?: string;
  /** Staggers the sparkline's draw in a list. */
  delay?: number;
  /** No divider under it (the last row of a list). */
  last?: boolean;
};

// One commodity, compact: its week as a sparkline, the name (and DA's
// specification), today's price with its unit, and the change pill. Rows
// sit on hairlines instead of each in its own box. An item DA stopped
// reporting shows "Last reported <date>" instead of a change ("Steady" would
// claim it's still being tracked).
export function PriceRow({ item, onPress, title, delay, last = false }: PriceRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title ?? item.name}, ${formatPeso(item.latestPrice)} ${unitSuffix(item)}, ${
        item.stale ? `last reported ${formatShortDate(item.latestDate)}` : changeLabel(item.pctChange)
      }`}
      className={`flex-row items-center gap-4 py-4 active:opacity-70 ${last ? "" : "border-b border-ink-emphasis/5"}`}
    >
      <PriceSparkline item={item} delay={delay} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text numberOfLines={1} className="font-inter-semibold text-body text-ink-emphasis">
          {title ?? item.name}
        </Text>
        {!!item.specification && (
          <Text numberOfLines={1} className="font-inter-regular text-sub text-ink-subtle">
            {item.specification}
          </Text>
        )}
      </View>
      <View className="items-end gap-1.5">
        <Text className="font-inter-extrabold text-body text-ink-emphasis">
          {formatPeso(item.latestPrice)}
          <Text className="font-inter-medium text-sub text-ink-subtle">{unitSuffix(item)}</Text>
        </Text>
        {item.stale ? (
          <Text className="font-inter-medium text-sub text-ink-subtle">Last reported {formatShortDate(item.latestDate)}</Text>
        ) : (
          <ChangePill pct={item.pctChange} />
        )}
      </View>
    </Pressable>
  );
}

import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import type { MatchTier } from "../matching";

// The readiness colors: ready, nearly, a trip.
export const TIER_COLOR: Record<MatchTier, string> = { cookNow: colors.trend.down, almost: colors.trend.flat, trip: colors.accent };
export const TIER_TITLE: Record<MatchTier, string> = { cookNow: "Cook now", almost: "Almost", trip: "Need a trip" };
export const TIERS: MatchTier[] = ["cookNow", "almost", "trip"];

// The pantry matches split by readiness, three equal tiles so a lone "1"
// reads as clearly as "76". The same tiles on Home's "What can you make?"
// card ("summary": tap one to open that tier) and as the results screen's
// tabs ("tabs"): seeing them again where they now switch the list makes the
// tabs recognisable at a glance. They replaced a pale segmented switch
// people read as a caption and missed (2026-12-06).
export function TierTiles({
  counts,
  selected,
  onSelect,
  variant = "summary",
}: {
  counts: Record<MatchTier, number>;
  /** The tier shown in full (the summary's lead, the open tab). */
  selected: MatchTier;
  onSelect?: (tier: MatchTier) => void;
  variant?: "summary" | "tabs";
}) {
  if (variant === "summary") {
    return (
      <View className="flex-row rounded-2xl bg-white py-3">
        {TIERS.map((t, i) => (
          <Pressable
            key={t}
            disabled={!onSelect}
            onPress={() => onSelect?.(t)}
            accessibilityRole="button"
            accessibilityLabel={`${counts[t]} ${TIER_TITLE[t]}`}
            className={`flex-1 items-center gap-1.5 active:opacity-60 ${i > 0 ? "border-l border-ink-emphasis/10" : ""} ${counts[t] === 0 ? "opacity-40" : ""}`}
          >
            <Text className={`font-inter-extrabold text-subheading tracking-display ${t === selected ? "text-ink-emphasis" : "text-ink"}`}>{counts[t]}</Text>
            <TierLabel tier={t} small />
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <View className="flex-row gap-2" accessibilityRole="tablist">
      {TIERS.map((t) => {
        const on = t === selected;
        return (
          <Pressable
            key={t}
            onPress={() => onSelect?.(t)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${TIER_TITLE[t]}, ${counts[t]} meal${counts[t] === 1 ? "" : "s"}`}
            // Plain style for the colors: a toggled border class is the kind
            // of conditional NativeWind style that has misbehaved before.
            style={{ borderColor: on ? TIER_COLOR[t] : "transparent", backgroundColor: on ? colors.white : colors.moodBg }}
            className="flex-1 items-center gap-1.5 rounded-2xl border-2 pb-3 pt-2.5 active:opacity-70"
          >
            <Text
              className={`font-inter-extrabold text-heading tracking-display ${counts[t] === 0 && !on ? "opacity-40" : ""}`}
              style={{ color: on ? TIER_COLOR[t] : colors.ink.emphasis }}
            >
              {counts[t]}
            </Text>
            <TierLabel tier={t} strong={on} />
            {/* A notch pointing down at the list: this tile is what's below. */}
            {on && (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  bottom: -7,
                  width: 12,
                  height: 12,
                  backgroundColor: colors.white,
                  borderColor: TIER_COLOR[t],
                  borderRightWidth: 2,
                  borderBottomWidth: 2,
                  transform: [{ rotate: "45deg" }],
                }}
              />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function TierLabel({ tier, strong = false, small = false }: { tier: MatchTier; strong?: boolean; small?: boolean }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: TIER_COLOR[tier] }} />
      <Text numberOfLines={1} className={`${small ? "text-sub" : "text-small"} ${strong ? "font-inter-bold text-ink-emphasis" : "font-inter-semibold text-ink-subtle"}`}>
        {TIER_TITLE[tier]}
      </Text>
    </View>
  );
}

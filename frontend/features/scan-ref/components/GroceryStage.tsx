import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { Carrot, Drumstick, House, Package, type LucideIcon } from "lucide-react-native";
import { LoadingState } from "@/frontend/components/ui";
import { RollingText } from "@/frontend/components/ui/RollingText";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { Fold } from "@/frontend/core/grocery/components/FullGroceryListSheet";
import { GroceryRow, formatPeso } from "@/frontend/core/grocery/components/GroceryRow";
import type { GroceryItem } from "@/frontend/core/grocery/utils/buildGroceryList";
import { GROCERY_SECTIONS, GROCERY_SECTION_LABELS, type GrocerySectionKey } from "@/frontend/core/grocery/utils/groceryLabels";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { StageFooter, StageHeader, useRowEntrance } from "./StageParts";

const ICONS: Record<GrocerySectionKey, LucideIcon> = { produce: Carrot, meat: Drumstick, packaged: Package };

// What the plan's list will be, in the app's own grocery rows: what to buy,
// and what's at home with how much the meals need of it. Ticking comes with
// the real list, once the plan is kept.
export function GroceryStage({
  toBuy,
  atHome,
  loading,
  keep,
  onOutOf,
  onBack,
}: {
  toBuy: GroceryItem[];
  atHome: GroceryItem[];
  loading: boolean;
  /** The "Keep this plan" button. */
  keep: ReactNode;
  onOutOf: (item: GroceryItem) => void;
  onBack: () => void;
}) {
  const reduce = useReduceMotion();
  const enter = useRowEntrance();
  const [homeOpen, setHomeOpen] = useState(false);
  const total = toBuy.reduce((sum, i) => sum + i.price, 0);
  const layout = reduce ? undefined : LinearTransition.duration(240);

  let order = 0;
  return (
    <View className="flex-1">
      <StageHeader title="Grocery list" subtitle="Only what you don't have" onBack={onBack} />
      {loading ? (
        <LoadingState label="Writing your list…" />
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8 pt-1" showsVerticalScrollIndicator={false}>
          <View className="flex-row items-end justify-between rounded-3xl bg-mood-bg px-4 py-4">
            <View>
              <Text className="font-inter-medium text-small text-ink-subtle">Estimated total</Text>
              <Text className="font-inter-extrabold text-heading-lg tracking-display text-primary">~₱{formatPeso(total, 0)}</Text>
            </View>
            <View className="items-end">
              <RollingText value={toBuy.length} rank={toBuy.length} className="font-inter-extrabold text-heading text-ink-emphasis" />
              <Text className="font-inter-medium text-small text-ink-subtle">to buy</Text>
            </View>
          </View>
          {GROCERY_SECTIONS.map((key) => {
            const rows = toBuy.filter((i) => i.section === key);
            const Icon = ICONS[key];
            if (rows.length === 0) return null;
            return (
              <Animated.View key={key} layout={layout} style={{ marginTop: 24 }}>
                <View className="flex-row items-center gap-2.5 px-2 pb-1">
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-tinted-bg">
                    <Icon color={colors.primary} size={15} strokeWidth={2} />
                  </View>
                  <Text className="font-inter-bold text-body-lg text-ink-emphasis">{GROCERY_SECTION_LABELS[key]}</Text>
                  <Text className="font-inter-semibold text-body text-ink-placeholder">{rows.length}</Text>
                </View>
                {rows.map((item) => (
                  <Animated.View key={item.id} entering={enter(order++)} layout={layout}>
                    <GroceryRow item={item} checked={false} onToggle={() => {}} wrap preview />
                  </Animated.View>
                ))}
              </Animated.View>
            );
          })}
          {atHome.length > 0 && (
            <View className="mt-3">
              <Fold
                Icon={House}
                tone="neutral"
                title="At home"
                subtitle="In your ref or pantry, not in the total"
                count={atHome.length}
                open={homeOpen}
                onToggle={() => setHomeOpen((open) => !open)}
              >
                <Text className="px-2 pb-0.5 pt-3 font-inter-regular text-small text-ink-subtle">Not enough for the week? Tap + To buy.</Text>
                {atHome.map((item) => (
                  <Animated.View key={item.id} exiting={reduce ? undefined : FadeOut.duration(160)} layout={layout}>
                    <GroceryRow item={item} checked={false} onToggle={() => {}} wrap atHome onOutOfIt={item.ingredientId ? () => onOutOf(item) : undefined} />
                  </Animated.View>
                ))}
              </Fold>
            </View>
          )}
        </ScrollView>
      )}
      <StageFooter>{keep}</StageFooter>
    </View>
  );
}

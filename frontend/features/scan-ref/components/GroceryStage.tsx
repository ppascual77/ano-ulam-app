import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Carrot, Drumstick, Package, type LucideIcon } from "lucide-react-native";
import { Button, LoadingState } from "@/frontend/components/ui";
import { RollingText } from "@/frontend/components/ui/RollingText";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { GroceryRow, formatPeso } from "@/frontend/core/grocery/components/GroceryRow";
import type { GroceryItem } from "@/frontend/core/grocery/utils/buildGroceryList";
import { GROCERY_SECTIONS, GROCERY_SECTION_LABELS, type GrocerySectionKey } from "@/frontend/core/grocery/utils/groceryLabels";
import { StageFooter, StageHeader, useRowEntrance } from "./StageParts";

const ICONS: Record<GrocerySectionKey, LucideIcon> = { produce: Carrot, meat: Drumstick, packaged: Package };

// The plan's groceries with everything at home left off, in the app's own
// grocery rows (store sections, amounts, real prices).
export function GroceryStage({ items, loading, onBack, onDone }: { items: GroceryItem[]; loading: boolean; onBack: () => void; onDone: () => void }) {
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const enter = useRowEntrance();
  const total = items.reduce((sum, i) => sum + i.price, 0);
  const left = items.length - checked.size;
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withTiming(items.length ? checked.size / items.length : 0, { duration: 320, easing: Easing.out(Easing.cubic) });
  }, [checked, items.length, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  const toggle = (id: string) => {
    void Haptics.selectionAsync();
    setChecked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  let order = 0;
  return (
    <View className="flex-1">
      <StageHeader title="Grocery list" subtitle="Only what your ref is missing" onBack={onBack} />
      {loading ? (
        <LoadingState label="Writing your list…" />
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8 pt-1" showsVerticalScrollIndicator={false}>
          <View className="rounded-3xl bg-mood-bg px-4 py-4">
            <View className="flex-row items-end justify-between">
              <View>
                <Text className="font-inter-medium text-small text-ink-subtle">Estimated total</Text>
                <Text className="font-inter-extrabold text-heading-lg tracking-display text-primary">₱{formatPeso(total, 0)}</Text>
              </View>
              <View className="items-end">
                <RollingText value={left} rank={left} className="font-inter-extrabold text-heading text-ink-emphasis" />
                <Text className="font-inter-medium text-small text-ink-subtle">left to buy</Text>
              </View>
            </View>
            <View className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-primary/10">
              <Animated.View style={[{ height: "100%" }, fillStyle]}>
                <View className="flex-1 rounded-full bg-primary" />
              </Animated.View>
            </View>
          </View>
          {GROCERY_SECTIONS.map((key) => {
            const rows = items.filter((i) => i.section === key);
            const Icon = ICONS[key];
            if (rows.length === 0) return null;
            return (
              <View key={key} className="mt-6">
                <View className="flex-row items-center gap-2.5 px-2 pb-1">
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-tinted-bg">
                    <Icon color={colors.primary} size={15} strokeWidth={2} />
                  </View>
                  <Text className="font-inter-bold text-body-lg text-ink-emphasis">{GROCERY_SECTION_LABELS[key]}</Text>
                  <Text className="font-inter-semibold text-body text-ink-placeholder">{rows.length}</Text>
                </View>
                {rows.map((item) => (
                  <Animated.View key={item.id} entering={enter(order++)}>
                    <GroceryRow item={item} checked={checked.has(item.id)} onToggle={() => toggle(item.id)} wrap />
                  </Animated.View>
                ))}
              </View>
            );
          })}
        </ScrollView>
      )}
      <StageFooter>
        <Button label="Done" onPress={onDone} />
      </StageFooter>
    </View>
  );
}

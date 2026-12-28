import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated from "react-native-reanimated";
import { ArrowRight, CookingPot, ShoppingCart, type LucideIcon } from "lucide-react-native";
import { Button } from "@/frontend/components/ui";
import { RollingText } from "@/frontend/components/ui/RollingText";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import type { MissingIngredient, PantryMealMatch } from "@/frontend/core/pantry/matching";
import { pantryNameLower } from "@/frontend/core/pantry/pantryName";
import { MealImage } from "@/frontend/features/meal-planner/components/ImagePlaceholder";
import { CARD_SHADOW } from "@/frontend/features/meal-planner/components/PlannerInputs";
import { SLOT_LABELS, dayLabel, monthDay } from "@/frontend/features/meal-planner/utils/generatePlan";
import type { ScanRef } from "../hooks/useScanRef";
import type { ScanPlan } from "../utils/buildScanPlan";
import { StageFooter, StageHeader, useRowEntrance } from "./StageParts";

const BUY_SHOWN = 3;

function Stat({ Icon, value, label }: { Icon: LucideIcon; value: number; label: string }) {
  return (
    <View className="flex-1 flex-row items-center gap-3 rounded-2xl bg-mood-bg px-4 py-3">
      <Icon color={colors.primary} size={22} />
      <View>
        <RollingText value={value} rank={value} className="font-inter-extrabold text-heading text-ink-emphasis" />
        <Text className="font-inter-medium text-small text-ink-subtle">{label}</Text>
      </View>
    </View>
  );
}

function buyLine(missing: MissingIngredient[]) {
  const names = missing.slice(0, BUY_SHOWN).map((m) => pantryNameLower(m.name));
  const more = missing.length - names.length;
  return `Buy ${names.join(", ")}${more > 0 ? ` +${more}` : ""}`;
}

// The week: a card a day, each meal with what it uses from the ref and what
// it still needs.
export function PlanStage({
  scan,
  scanPlan,
  buyCount,
  keep,
  onBack,
  onGrocery,
  onOpen,
}: {
  scan: ScanRef;
  scanPlan: ScanPlan;
  buyCount: number;
  /** The "Keep this plan" button. */
  keep: ReactNode;
  onBack: () => void;
  onGrocery: () => void;
  onOpen: (meal: MealType, match: PantryMealMatch) => void;
}) {
  const enter = useRowEntrance();
  const { plan, byMeal } = scanPlan;
  // As the list is now: something added from a meal's sheet counts at once.
  const matchOf = (id: string) => scan.matches.results.find((r) => r.mealId === id) ?? byMeal.get(id)!;
  const cards = new Map(scan.meals.map((m) => [m.id, m]));
  const ready = [...byMeal.keys()].filter((id) => matchOf(id).tier === "cookNow").length;
  return (
    <View className="flex-1">
      <StageHeader title="Your 5 days, from your ref" subtitle={`Lunch and dinner for ${plan.servings}`} onBack={onBack} />
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pb-8 pt-1" showsVerticalScrollIndicator={false}>
        <View className="flex-row gap-3">
          <Stat Icon={CookingPot} value={ready} label="ready to cook" />
          <Stat Icon={ShoppingCart} value={buyCount} label="things to buy" />
        </View>
        {plan.days.map((day, d) => (
          <Animated.View key={day.date.toISOString()} entering={enter(d * 2)}>
            <View className="rounded-3xl bg-white px-4 pb-1 pt-4" style={CARD_SHADOW}>
              <View className="flex-row items-baseline gap-2">
                <Text className="font-inter-extrabold text-subheading text-ink-emphasis">{dayLabel(day.date, d)}</Text>
                <Text className="font-inter-regular text-small text-ink-subtle">{monthDay(day.date)}</Text>
              </View>
              {day.meals.map(({ slot, meal }, i) => {
                const match = matchOf(meal.id as string);
                const uses = scan.usesByMeal.get(meal.id as string) ?? [];
                const now = match.tier === "cookNow";
                return (
                  <Pressable
                    key={slot}
                    onPress={() => onOpen(cards.get(meal.id) ?? meal, match)}
                    accessibilityRole="button"
                    className={`flex-row items-center gap-3 py-3 active:opacity-80 ${i > 0 ? "border-t border-ink-emphasis/5" : ""}`}
                  >
                    <MealImage meal={meal} height={64} width={64} />
                    <View className="flex-1">
                      <View className="flex-row items-center justify-between">
                        <Text className="font-inter-bold text-sub uppercase tracking-widest text-accent">{SLOT_LABELS[slot]}</Text>
                        {now && (
                          <View className="rounded-full bg-tinted-bg px-2 py-1">
                            <Text className="font-inter-bold text-sub text-primary">Cook now</Text>
                          </View>
                        )}
                      </View>
                      <Text numberOfLines={1} className="mt-0.5 font-inter-bold text-body-lg text-ink-emphasis">
                        {meal.name}
                      </Text>
                      <Text numberOfLines={1} className="font-inter-regular text-small text-primary">
                        Uses your {uses.join(", ").toLowerCase()}
                      </Text>
                      {match.missing.length > 0 && (
                        <Text numberOfLines={1} className="font-inter-regular text-small text-ink-subtle">
                          {buyLine(match.missing)}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>
        ))}
      </ScrollView>
      <StageFooter>
        <View className="gap-2.5">
          {keep}
          <Button label="See grocery list" variant="muted" icon={<ArrowRight color={colors.primary} size={18} />} iconPosition="right" onPress={onGrocery} />
        </View>
      </StageFooter>
    </View>
  );
}

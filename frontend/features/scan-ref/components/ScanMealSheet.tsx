import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import Animated from "react-native-reanimated";
import { Check, CookingPot, ShoppingCart } from "lucide-react-native";
import { AppText, BottomSheet, Breathing, Button } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import { buildGroceryList, type GroceryItem } from "@/frontend/core/grocery/utils/buildGroceryList";
import { mealDetailQuery, toFullMeal } from "@/frontend/core/meals/mealDetailQuery";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import { resumeCookStep } from "@/frontend/core/meals/store/useCookResume";
import type { PantryMealMatch } from "@/frontend/core/pantry/matching";
import type { ScanCommit } from "../hooks/useScanCommit";
import type { ScanRef } from "../hooks/useScanRef";
import { isWater, type Source } from "../utils/scanPantryChange";
import { useRowEntrance } from "./StageParts";

const SOURCE_LABEL: Record<Source, string> = { ref: "In your ref", added: "You added", basic: "At home", pantry: "At home" };
const PHOTO_HEIGHT = 200;
const NONE: ReadonlySet<string> = new Set();

export type OpenedMeal = { meal: MealType; match: PantryMealMatch };

// A quick look before cooking: what each ingredient needs, and whether it's
// at home. A photo can't tell how much is left, so a tap switches a row
// between home and "To buy". Its buttons act once it has slid away (two Modals
// can't stack).
export function ScanMealSheet({
  opened,
  scan,
  commit,
  onClose,
  onRecipe,
}: {
  opened: OpenedMeal | null;
  scan: ScanRef;
  commit: ScanCommit;
  onClose: () => void;
  onRecipe: (meal: MealType) => void;
}) {
  // Kept through the close slide, so the content doesn't vanish early.
  const [shown, setShown] = useState(opened);
  // Marked "To buy" by hand, for this meal.
  const [need, setNeed] = useState(NONE);
  useEffect(() => {
    if (!opened) return;
    setShown(opened);
    setNeed(NONE);
  }, [opened]);
  const after = useRef<(() => void) | null>(null);
  const enter = useRowEntrance();
  const { data: full } = useQuery({ ...mealDetailQuery(shown?.meal.id), select: toFullMeal, enabled: !!shown });

  const leave = (then: () => void) => {
    after.current = then;
    onClose();
  };

  // The grocery list's own items, so this says what the list will.
  const items = useMemo(() => (full ? buildGroceryList([full]).filter((i) => !isWater(i)) : []), [full]);
  const change = commit.changeFor(items, need);
  const buying = new Set(change.toBuy.map((i) => i.id));
  // What's missing last, in the order it opened with: a tap doesn't move it.
  const startsMissing = new Set(shown?.match.missing.map((m) => m.id));
  const rows = [...items].sort((a, b) => Number(startsMissing.has(a.ingredientId ?? "")) - Number(startsMissing.has(b.ingredientId ?? "")));
  const home = items.length - buying.size;
  const saved = !!shown && !!commit.savedFor(shown.meal);

  const toggle = (item: GroceryItem) => {
    const id = item.ingredientId;
    if (!id) return;
    void Haptics.selectionAsync();
    if (!buying.has(item.id)) return setNeed((prev) => new Set(prev).add(id));
    if (need.has(id)) return setNeed((prev) => new Set([...prev].filter((n) => n !== id)));
    scan.add({ id, name: item.canonicalName });
  };

  return (
    <BottomSheet
      visible={!!opened}
      onClose={onClose}
      fitContent
      heightPercent={0.88}
      handleClassName="bg-white"
      onClosed={() => {
        after.current?.();
        after.current = null;
      }}
    >
      {shown && (
        <View>
          <Image source={resolveMealImage(shown.meal)} style={{ width: "100%", height: PHOTO_HEIGHT }} contentFit="cover" transition={200} />
          <View className="px-5 pb-5 pt-4">
            <AppText variant="sectionTitle" dot>
              {shown.meal.name}
            </AppText>
            {items.length === 0 ? (
              <Breathing className="gap-3 py-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <View key={i} className="h-7 rounded-lg bg-ink-emphasis/5" />
                ))}
              </Breathing>
            ) : (
              <>
                <Text className="mt-0.5 font-inter-regular text-body text-ink-subtle">
                  You have{" "}
                  <Text className="font-inter-bold text-primary">
                    {home} of {items.length}
                  </Text>{" "}
                  ingredients. Amounts are good for {full?.serving_size ?? 1}. Not enough of something? Tap it to buy more.
                </Text>
                <View className="mt-3">
                  {rows.map((item, i) => {
                    const buy = buying.has(item.id);
                    const source = (item.ingredientId ? scan.sourceOf(item.ingredientId)?.source : undefined) ?? "pantry";
                    return (
                      <Animated.View key={item.id} entering={enter(i)}>
                        <Pressable
                          onPress={() => toggle(item)}
                          accessibilityRole="switch"
                          accessibilityState={{ checked: !buy }}
                          accessibilityLabel={`${item.name}, ${item.qty}. ${buy ? "To buy" : SOURCE_LABEL[source]}`}
                          className={`min-h-11 flex-row items-center gap-3 py-2 active:opacity-60 ${i > 0 ? "border-t border-ink-emphasis/5" : ""}`}
                        >
                          {buy ? (
                            <View className="h-6 w-6 rounded-full border-2 border-accent/50" />
                          ) : (
                            <View className="h-6 w-6 items-center justify-center rounded-full bg-tinted-bg">
                              <Check color={colors.primary} size={13} strokeWidth={3} />
                            </View>
                          )}
                          <View className="flex-1">
                            <Text className="font-inter-semibold text-body text-ink-emphasis">{item.name}</Text>
                            <Text numberOfLines={1} className="font-inter-regular text-small text-ink-subtle">
                              {item.qty}
                            </Text>
                          </View>
                          <Text className={`text-small ${buy ? "font-inter-bold text-accent" : source === "ref" || source === "added" ? "font-inter-semibold text-primary" : "font-inter-regular text-ink-subtle"}`}>
                            {buy ? "To buy" : SOURCE_LABEL[source]}
                          </Text>
                        </Pressable>
                      </Animated.View>
                    );
                  })}
                </View>
              </>
            )}
            <View className="mt-4 gap-2.5">
              <Button label="Start cooking" icon={<CookingPot color={colors.white} size={20} />} onPress={() => {
                  track("scan_cook_started", { tier: shown.match.tier });
                  leave(() => shown.meal.id && resumeCookStep(shown.meal.id, 0));
                }} />
              <Button
                label={saved ? "Update my grocery list" : buying.size > 0 ? `Save meal, ${buying.size} to buy` : "Save this meal"}
                variant="outline"
                icon={<ShoppingCart color={colors.primary} size={18} />}
                disabled={items.length === 0}
                onPress={() => leave(() => void commit.saveMeal(shown.meal, need))}
              />
              <Pressable onPress={() => leave(() => onRecipe(shown.meal))} accessibilityRole="button" hitSlop={8} className="items-center py-2 active:opacity-60">
                <Text className="font-inter-semibold text-body text-ink-subtle">See full recipe</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import Animated, { FadeIn } from "react-native-reanimated";
import { Check, CookingPot } from "lucide-react-native";
import { AppText, BottomSheet, Breathing, Button } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { groceryName } from "@/frontend/core/grocery/utils/groceryLabels";
import { mealDetailQuery, toFullMeal } from "@/frontend/core/meals/mealDetailQuery";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import { resumeCookStep } from "@/frontend/core/meals/store/useCookResume";
import type { PantryMealMatch } from "@/frontend/core/pantry/matching";
import type { ScanRef, Source } from "../hooks/useScanRef";
import { useRowEntrance } from "./StageParts";

const SOURCE_LABEL: Record<Source, string> = { ref: "In your ref", added: "You added", pantry: "Pantry" };
const WATER = /^water$/i;
const PHOTO_HEIGHT = 200;

export type OpenedMeal = { meal: MealType; match: PantryMealMatch };

// A quick look before cooking: which ingredients are in the ref, in the
// pantry, or still needed. Its buttons lead to the real cook mode and meal
// details, once it has slid away (two Modals can't stack).
export function ScanMealSheet({ opened, scan, onClose, onRecipe }: { opened: OpenedMeal | null; scan: ScanRef; onClose: () => void; onRecipe: (meal: MealType) => void }) {
  // Kept through the close slide, so the content doesn't vanish early.
  const [shown, setShown] = useState(opened);
  useEffect(() => {
    if (opened) setShown(opened);
  }, [opened]);
  const after = useRef<(() => void) | null>(null);
  const enter = useRowEntrance();
  const { data: full } = useQuery({ ...mealDetailQuery(shown?.meal.id), select: toFullMeal, enabled: !!shown });

  const leave = (then: () => void) => {
    after.current = then;
    onClose();
  };

  const missing = new Set(shown?.match.missing.map((m) => m.id));
  // One row per ingredient, what's missing last.
  const rows = [...new Map((full?.ingredients ?? []).filter((i) => i.ingredientId && !WATER.test(i.name)).map((i) => [i.ingredientId as string, i])).values()].sort(
    (a, b) => Number(missing.has(a.ingredientId!)) - Number(missing.has(b.ingredientId!)),
  );
  const total = shown ? shown.match.have + shown.match.need : 0;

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
            <Text className="mt-0.5 font-inter-regular text-body text-ink-subtle">
              <Text className="font-inter-bold text-primary">
                {shown.match.have} of {total}
              </Text>{" "}
              ingredients at home{shown.match.need === 0 ? ". Ready to cook." : ""}
            </Text>
            <View className="mt-3">
              {rows.length === 0 ? (
                <Breathing className="gap-3 py-2">
                  {Array.from({ length: Math.min(total, 6) }, (_, i) => (
                    <View key={i} className="h-7 rounded-lg bg-ink-emphasis/5" />
                  ))}
                </Breathing>
              ) : (
                rows.map((ing, i) => {
                  const need = missing.has(ing.ingredientId!);
                  // Had through a generic item ("Chicken" for a whole one).
                  const source = scan.sources.get(ing.ingredientId!) ?? "ref";
                  return (
                    <Animated.View key={ing.ingredientId} entering={enter(i)}>
                      <View className={`min-h-11 flex-row items-center gap-3 py-2 ${i > 0 ? "border-t border-ink-emphasis/5" : ""}`}>
                        {need ? (
                          <View className="h-6 w-6 rounded-full border-2 border-accent/50" />
                        ) : (
                          <Animated.View entering={FadeIn.delay(180 + i * 45).duration(200)}>
                            <View className="h-6 w-6 items-center justify-center rounded-full bg-tinted-bg">
                              <Check color={colors.primary} size={13} strokeWidth={3} />
                            </View>
                          </Animated.View>
                        )}
                        <Text className="flex-1 font-inter-semibold text-body text-ink-emphasis">{groceryName(ing.name, ing.displayName)}</Text>
                        <Text className={`text-small ${need ? "font-inter-bold text-accent" : source === "pantry" ? "font-inter-regular text-ink-subtle" : "font-inter-semibold text-primary"}`}>
                          {need ? "Need" : SOURCE_LABEL[source]}
                        </Text>
                      </View>
                    </Animated.View>
                  );
                })
              )}
            </View>
            <View className="mt-4 gap-2.5">
              <Button label="Start cooking" icon={<CookingPot color={colors.white} size={20} />} onPress={() => leave(() => shown.meal.id && resumeCookStep(shown.meal.id, 0))} />
              <Button label="See full recipe" variant="muted" onPress={() => leave(() => onRecipe(shown.meal))} />
            </View>
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

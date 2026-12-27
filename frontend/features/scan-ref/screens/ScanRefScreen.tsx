import { useEffect, useMemo, useState } from "react";
import { BackHandler, View } from "react-native";
import { router } from "expo-router";
import Animated, { FadeIn, FadeInLeft, FadeInRight } from "react-native-reanimated";
import { Screen } from "@/frontend/components/ui";
import { showGlobalToast } from "@/frontend/components/ui/GlobalToast";
import { usePlanGroceryList } from "@/frontend/core/grocery/hooks/usePlanGroceryList";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import { useMealDetail } from "@/frontend/core/meals/hooks/useMealDetail";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import type { PantryMealMatch } from "@/frontend/core/pantry/matching";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { GeneratingView } from "@/frontend/features/meal-planner/components/GeneratingView";
import { CameraStage } from "../components/CameraStage";
import { CookStage } from "../components/CookStage";
import { GroceryStage } from "../components/GroceryStage";
import { PlanStage } from "../components/PlanStage";
import { ReviewStage } from "../components/ReviewStage";
import { ScanMealSheet, type OpenedMeal } from "../components/ScanMealSheet";
import { StageHeader } from "../components/StageParts";
import { useScanRef } from "../hooks/useScanRef";

type Stage = "camera" | "review" | "cook" | "building" | "plan" | "grocery";
// Where Back goes from each stage (camera leaves the screen).
const BACK: Record<Exclude<Stage, "camera">, Stage> = { review: "camera", cook: "review", building: "review", plan: "review", grocery: "plan" };
const SLIDE_MS = 260;

const BUILD_STEPS = (count: number) => [
  { title: "Reading your list", detail: `Going through ${count} items`, doneDetail: `${count} items, pantry included` },
  { title: "Matching meals to your ref", detail: "Meals that use what you have go first", doneDetail: "Put what you have first" },
  { title: "Filling in the rest", detail: "Keeping the week varied", doneDetail: "Kept the week varied" },
  { title: "Writing your grocery list", detail: "Only what's missing", doneDetail: "Left off what you have" },
];

// MOCK (see mock/sampleScan): "Scan my ref". Camera, check the list, then
// Cook now (By Pantry's matches) or Plan my week (5 days and what to buy).
export default function ScanRefScreen() {
  const scan = useScanRef();
  const reduce = useReduceMotion();
  const [{ stage, forward }, setAt] = useState<{ stage: Stage; forward: boolean }>({ stage: "camera", forward: true });
  const [opened, setOpened] = useState<OpenedMeal | null>(null);
  const detail = useMealDetail();

  const go = (next: Stage) => setAt({ stage: next, forward: true });
  const back = () => (stage === "camera" ? router.back() : setAt({ stage: BACK[stage], forward: false }));
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  // Fetched as soon as the plan is being built, so the count and list are in.
  const planning = stage === "building" || stage === "plan" || stage === "grocery";
  const plan = scan.plan?.plan ?? null;
  const allDays = useMemo(() => plan?.days.map((_, i) => i) ?? [], [plan]);
  const grocery = usePlanGroceryList(plan, allDays, planning);
  // Exactly what the plan's meals are missing, by the same match that chose
  // them, so the list and each meal's "Buy" line always agree.
  const toBuy = useMemo(() => {
    const missing = new Set([...(scan.plan?.byMeal.values() ?? [])].flatMap((m) => m.missing.map((ing) => ing.id)));
    return { count: missing.size, items: grocery.items.filter((i) => i.ingredientId && missing.has(i.ingredientId)) };
  }, [scan.plan, grocery.items]);

  const open = (meal: MealType, match: PantryMealMatch) => setOpened({ meal, match });
  const entering = reduce || stage === "camera" || stage === "building" ? FadeIn.duration(220) : (forward ? FadeInRight : FadeInLeft).duration(SLIDE_MS);

  return (
    <Screen padded={false} edges={stage === "camera" ? [] : ["top"]} dismissKeyboardOnTap={false}>
      <Animated.View key={stage} entering={entering} style={{ flex: 1 }}>
        {stage === "camera" && <CameraStage onClose={back} onDone={() => go("review")} />}
        {stage === "review" && <ReviewStage scan={scan} onBack={back} onCook={() => go("cook")} onPlan={() => go("building")} />}
        {stage === "cook" && <CookStage scan={scan} onBack={back} onPlan={() => go("building")} onOpen={open} />}
        {stage === "building" && (
          <View className="flex-1">
            <StageHeader title="Plan my week" subtitle="From your ref first, then the rest of the catalog" onBack={back} />
            <GeneratingView
              budgetLabel=""
              hasMacros={false}
              meals={plan?.days.flatMap((d) => d.meals.map((m) => m.meal)) ?? []}
              stepList={BUILD_STEPS(scan.count)}
              subtitle="Building five days around what's in your ref."
              failed={!plan}
              onDone={() => {
                if (plan) return go("plan");
                showGlobalToast({ message: "Not enough meals use these. Add a few more items.", tone: "error" });
                back();
              }}
            />
          </View>
        )}
        {stage === "plan" && <PlanStage scan={scan} buyCount={toBuy.count} onBack={back} onGrocery={() => go("grocery")} onOpen={open} />}
        {stage === "grocery" && <GroceryStage items={toBuy.items} loading={grocery.loading} onBack={back} onDone={() => router.back()} />}
      </Animated.View>
      <ScanMealSheet opened={opened} scan={scan} onClose={() => setOpened(null)} onRecipe={detail.open} />
      <MealDetailSheet meal={detail.meal} loading={detail.loading} onClose={detail.close} pantryIds={scan.matches.coveredIds} />
    </Screen>
  );
}

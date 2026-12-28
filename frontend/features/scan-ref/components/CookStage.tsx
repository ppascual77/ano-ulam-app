import { useEffect } from "react";
import { ScrollView, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { CalendarDays, CookingPot, Plus } from "lucide-react-native";
import { Button, ErrorState, LoadingState } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import type { MatchTier, PantryMealMatch } from "@/frontend/core/pantry/hooks/usePantryMatches";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { EmptyState } from "@/frontend/features/profile/components/EmptyState";
import type { ScanCommit } from "../hooks/useScanCommit";
import type { ScanRef } from "../hooks/useScanRef";
import { ScanMealRow } from "./ScanMealRow";
import { ScanPantryLine } from "./ScanPantryLine";
import { StageFooter, StageHeader, useRowEntrance } from "./StageParts";

const TRIPS_SHOWN = 4;
const TIERS: { tier: MatchTier; label: string }[] = [
  { tier: "cookNow", label: "Ready to cook" },
  { tier: "almost", label: "Almost there" },
  { tier: "trip", label: "Needs a quick shop" },
];

// By Pantry's matches for the scanned list, readiest first.
export function CookStage({
  scan,
  commit,
  onBack,
  onPlan,
  onOpen,
}: {
  scan: ScanRef;
  commit: ScanCommit;
  onBack: () => void;
  /** Absent: no plan from a scan (see PLAN_FROM_SCAN). */
  onPlan?: () => void;
  onOpen: (meal: MealType, match: PantryMealMatch) => void;
}) {
  const reduce = useReduceMotion();
  const enter = useRowEntrance();
  const byId = new Map(scan.meals.map((m) => [m.id, m]));
  const uses = (id: string) => scan.usesByMeal.get(id) ?? [];

  const toggleSave = (meal: MealType) => {
    const entry = commit.savedFor(meal);
    void (entry ? commit.unsave(entry) : commit.saveMeal(meal));
  };

  // Only dishes that use something from the photo (or just added).
  const rowsOf = (tier: MatchTier) => scan.matches.results.filter((r) => r.tier === tier && byId.has(r.mealId) && uses(r.mealId).length > 0);
  const counts = { cook_now: rowsOf("cookNow").length, almost: rowsOf("almost").length, trip: Math.min(rowsOf("trip").length, TRIPS_SHOWN) };
  useEffect(() => {
    if (!scan.isLoading && !scan.failed) track("scan_meals_shown", counts);
    // Once, as they first show: not again as things are added.
  }, [scan.isLoading, scan.failed]);
  let order = 0;
  const n = counts.cook_now;
  const close = counts.almost + counts.trip;
  const title = scan.isLoading
    ? "Finding meals"
    : scan.failed
      ? "We couldn't load the meals"
      : n > 0
        ? `You can cook ${n} meal${n === 1 ? "" : "s"} now`
        : close > 0
          ? "Just a few things missing"
          : "Nothing to cook just yet";
  return (
    <View className="flex-1">
      <StageHeader
        title={title}
        subtitle={!scan.isLoading && n > 0 && close > 0 ? `${close} more ${close === 1 ? "is" : "are"} close, using what's in your ref.` : "Using what's in your ref."}
        onBack={onBack}
      />
      {scan.isLoading ? (
        <LoadingState label="Peeking in your ref…" />
      ) : scan.failed ? (
        <ErrorState message="Check your connection and try again. Your list is still here." onRetry={scan.retry} />
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8" showsVerticalScrollIndicator={false}>
          {scan.pantryReady && <ScanPantryLine offer={scan.toPantry} />}
          {n + close === 0 && (
            <EmptyState
              Icon={CookingPot}
              iconColor={colors.primary}
              title="We need a bit more"
              body="No meals match your list yet. Add more ingredients, or a photo of your freezer, and we'll look again."
              action={{ label: "Add ingredients", Icon: Plus, onPress: onBack }}
            />
          )}
          {TIERS.map(({ tier, label }) => {
            const all = rowsOf(tier);
            const rows = tier === "trip" ? [...all].sort((a, b) => a.missing.length - b.missing.length).slice(0, TRIPS_SHOWN) : all;
            if (rows.length === 0) return null;
            return (
              <View key={tier}>
                <Text accessibilityRole="header" className="mt-5 font-inter-bold text-subheading tracking-tight text-ink-emphasis">
                  {label}
                </Text>
                {rows.map((match, i) => {
                  const meal = byId.get(match.mealId)!;
                  return (
                    <Animated.View key={match.mealId} entering={enter(order++)} exiting={FadeOut.duration(180)} layout={reduce ? undefined : LinearTransition.duration(240)}>
                      <ScanMealRow meal={meal} match={match} uses={uses(match.mealId)} saved={!!commit.savedFor(meal)} last={i === rows.length - 1} onToggleSave={() => toggleSave(meal)} onPress={() => onOpen(meal, match)} />
                    </Animated.View>
                  );
                })}
              </View>
            );
          })}
        </ScrollView>
      )}
      {onPlan && (
        <StageFooter>
          <Button label="Plan my week with these" variant="outline" icon={<CalendarDays color={colors.primary} size={18} />} onPress={onPlan} />
        </StageFooter>
      )}
    </View>
  );
}

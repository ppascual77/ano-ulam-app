import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { CalendarDays } from "lucide-react-native";
import { Button, LoadingState } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { TIER_COLOR } from "@/frontend/core/pantry/components/PantryMatchCard";
import type { MatchTier, MissingIngredient, PantryMealMatch } from "@/frontend/core/pantry/hooks/usePantryMatches";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { MatchRow } from "@/frontend/features/pantry/screens/PantryResultsScreen";
import type { ScanCommit } from "../hooks/useScanCommit";
import type { ScanRef } from "../hooks/useScanRef";
import { StageFooter, StageHeader, useRowEntrance } from "./StageParts";

// How long a tapped "+ Bay leaf" shows its check before the meal moves.
const HAVE_IT_MS = 650;
const TRIPS_SHOWN = 4;
const TIERS: { tier: MatchTier; label: string; hint: string }[] = [
  { tier: "cookNow", label: "Cook now", hint: "You have the main ingredients" },
  { tier: "almost", label: "Almost", hint: "Missing just a little" },
  { tier: "trip", label: "Needs a quick shop", hint: "A few things to buy" },
];

// By Pantry's matches for the scanned list, in the same rows as "Meals you
// can cook", readiest first.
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
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());
  const byId = new Map(scan.meals.map((m) => [m.id, m]));
  const uses = (id: string) => scan.usesByMeal.get(id) ?? [];

  const toggleSave = (meal: MealType) => {
    const entry = commit.savedFor(meal);
    void (entry ? commit.unsave(entry) : commit.saveMeal(meal));
  };

  const haveIt = (ing: MissingIngredient) => {
    void Haptics.selectionAsync();
    setJustAdded((prev) => new Set(prev).add(ing.id));
    setTimeout(
      () => {
        scan.add({ id: ing.id, name: ing.name });
        setJustAdded((prev) => new Set([...prev].filter((id) => id !== ing.id)));
      },
      reduce ? 0 : HAVE_IT_MS,
    );
  };

  // Only dishes that use something from the photo (or just added).
  const rowsOf = (tier: MatchTier) => scan.matches.results.filter((r) => r.tier === tier && byId.has(r.mealId) && uses(r.mealId).length > 0);
  const counts = { cook_now: rowsOf("cookNow").length, almost: rowsOf("almost").length, trip: Math.min(rowsOf("trip").length, TRIPS_SHOWN) };
  useEffect(() => {
    if (!scan.isLoading) track("scan_meals_shown", counts);
    // Once, as they first show: not again as things are added.
  }, [scan.isLoading]);
  let order = 0;
  const n = counts.cook_now;
  return (
    <View className="flex-1">
      <StageHeader
        title={scan.isLoading ? "Finding meals" : n > 0 ? `${n} meal${n === 1 ? "" : "s"} you can cook now` : "Just a few things missing"}
        subtitle="Tap a meal to see what you have and what to buy"
        onBack={onBack}
      />
      {scan.isLoading ? (
        <LoadingState label="Peeking in your ref…" />
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8" showsVerticalScrollIndicator={false}>
          {TIERS.map(({ tier, label, hint }) => {
            const all = rowsOf(tier);
            const rows = tier === "trip" ? [...all].sort((a, b) => a.missing.length - b.missing.length).slice(0, TRIPS_SHOWN) : all;
            if (rows.length === 0) return null;
            return (
              <View key={tier}>
                <View className="flex-row items-center gap-2 border-b border-ink-emphasis/10 pb-1.5 pt-4">
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: TIER_COLOR[tier] }} />
                  <Text accessibilityRole="header" className="font-inter-extrabold text-subheading text-ink-emphasis">
                    {label}
                  </Text>
                  <Text numberOfLines={1} className="ml-auto flex-shrink font-inter-regular text-small text-ink-subtle">
                    {hint}
                  </Text>
                </View>
                {rows.map((match, i) => {
                  const meal = byId.get(match.mealId)!;
                  return (
                    <Animated.View key={match.mealId} entering={enter(order++)} exiting={FadeOut.duration(180)} layout={reduce ? undefined : LinearTransition.duration(240)}>
                      <MatchRow
                        meal={meal}
                        match={match}
                        last={i === rows.length - 1}
                        yourProtein={null}
                        uses={uses(match.mealId)}
                        saved={!!commit.savedFor(meal)}
                        justAdded={justAdded}
                        onToggleSave={() => toggleSave(meal)}
                        onSaveBurst={() => {}}
                        onHaveIt={haveIt}
                        onPress={() => onOpen(meal, match)}
                      />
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

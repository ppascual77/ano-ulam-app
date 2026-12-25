import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { Pencil } from "lucide-react-native";
import { GOAL_OPTIONS, type Goal, type MacroTargets } from "@/frontend/core/nutrition/macros";
import { SLOT_LABELS, formatPeso, monthDay, othersCups, planDates, potCups, type MealSlot, type PlanAdvice, type RiceCups } from "../utils/generatePlan";
import { CARD, CARD_SHADOW, PanelBackdrop } from "./PlannerInputs";
import { changedDays, dayNames } from "./PlannerMealsPage";

type PlannerSummaryProps = {
  budget: number;
  servings: number;
  days: number;
  meals: MealSlot[];
  dayMeals: Record<string, MealSlot[]>;
  riceCups: RiceCups;
  /** null: everyone eats the same as you. */
  riceOthers: number | null;
  targets: MacroTargets | null;
  goal: Goal | null;
  /** Free: the macro goal is Pro, so it isn't listed. */
  goalLocked: boolean;
  /** Opens the setup step that sets it. */
  onEdit: (step: number) => void;
};

const cupsText = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`;

function mealsText(meals: MealSlot[]) {
  const names = meals.map((slot, i) => (i === 0 ? SLOT_LABELS[slot] : SLOT_LABELS[slot].toLowerCase()));
  return names.length === 1 ? `Just ${names[0].toLowerCase()}` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// The total leads, then who eats what (never a people count beside a cup
// count: "the other 2 3").
function riceText(cups: number, others: number | null, servings: number): { value: string; note?: string } {
  const theirs = othersCups(cups, others, servings);
  const total = cups + theirs;
  if (total === 0) return { value: "Skipping the rice" };
  const value = `${cupsText(total)} per meal`;
  if (servings === 1) return { value };
  if (others === null) return { value, note: `${cupsText(cups)} each` };
  return { value, note: `${cups} for you, ${theirs} for ${servings === 2 ? "the other person" : "everyone else"}` };
}

function Row({ label, value, note, divided, onPress }: { label: string; value: string; note?: string; divided?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}${note ? `. ${note}` : ""}. Edit`}
      className={`flex-row items-center gap-3 py-4 active:opacity-60 ${divided ? "border-t border-ink-emphasis/10" : ""}`}
    >
      <View className="flex-1 gap-0.5">
        <Text className="font-inter-regular text-small text-ink-subtle">{label}</Text>
        <Text className="font-inter-bold text-body-lg text-ink-emphasis">{value}</Text>
        {note && <Text className="font-inter-regular text-small text-ink-subtle">{note}</Text>}
      </View>
      <Text className="font-inter-semibold text-body text-primary">Edit</Text>
    </Pressable>
  );
}

// The setup's last step: everything chosen, the budget leading. Tapping any
// of it goes back to the step that sets it.
export function PlannerSummary({
  budget,
  servings,
  days,
  meals,
  dayMeals,
  riceCups,
  riceOthers,
  targets,
  goal,
  goalLocked,
  onEdit,
}: PlannerSummaryProps) {
  const dates = planDates(new Date(), days);
  const changed = changedDays(dates, meals, dayMeals);
  const goalLabel = GOAL_OPTIONS.find((o) => o.value === goal)?.label;
  const riceRow = riceText(riceCups, riceOthers, servings);
  const noRice = meals.includes("merienda") && potCups({ cups: riceCups, others: riceOthers ?? undefined }, servings) > 0 ? "Not with merienda" : null;
  const rice = { ...riceRow, note: [riceRow.note, noRice].filter(Boolean).join(" · ") || undefined };
  const people = servings === 1 ? "Just for you" : `Cooking for ${servings}`;

  return (
    <View className="gap-4">
      <Pressable
        onPress={() => onEdit(1)}
        accessibilityRole="button"
        accessibilityLabel={`Budget ${formatPeso(budget)}. ${people}. Edit`}
        className="overflow-hidden rounded-3xl p-5 active:opacity-90"
      >
        <PanelBackdrop />
        <View className="flex-row items-center justify-between gap-3">
          <Text className="shrink font-inter-semibold text-body-lg text-home-name">You&apos;re working with</Text>
          <View className="flex-row items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5">
            <Pencil color={colors.white} size={12} />
            <Text className="font-inter-semibold text-small text-white">Edit</Text>
          </View>
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit className="mt-1 font-inter-extrabold text-subhero tracking-display text-white">
          {formatPeso(budget)}
        </Text>
        <Text className="mt-1 font-inter-semibold text-body-lg text-white">{people}</Text>
      </Pressable>

      <View className={`${CARD} py-1`} style={CARD_SHADOW}>
        <Row label="You're set for" value={`${days} days`} note={`From today until ${monthDay(dates[dates.length - 1])}`} onPress={() => onEdit(2)} />
        <Row
          label="We'll plan your"
          value={mealsText(meals)}
          note={changed.length > 0 ? `With a few changes for ${dayNames(changed)}` : undefined}
          divided
          onPress={() => onEdit(3)}
        />
        <Row label="Rice on the side" {...rice} divided onPress={() => onEdit(4)} />
        {!goalLocked && (
          <Row
            label={servings > 1 ? "Your goal, just for you" : "Your goal"}
            value={targets ? `${targets.calories.toLocaleString("en-PH")} kcal · ${targets.protein}g protein` : "No goal this time"}
            note={targets ? goalLabel : undefined}
            divided
            onPress={() => onEdit(4)}
          />
        )}
      </View>
    </View>
  );
}

/** One way to fix the plan: what it is, what it gets you, and a button. */
function FixOption({ title, detail, action, onPress }: { title: string; detail: string; action: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      className="flex-row items-center gap-3 rounded-2xl bg-white p-4 active:opacity-80"
    >
      <View className="flex-1 gap-0.5">
        <Text className="font-inter-extrabold text-subheading text-ink-emphasis">{title}</Text>
        <Text className="font-inter-regular text-small text-ink-subtle">{detail}</Text>
      </View>
      <View className="rounded-full bg-primary px-4 py-2.5">
        <Text className="font-inter-bold text-body text-white">{action}</Text>
      </View>
    </Pressable>
  );
}

// Before planning: how far this setup gets, and the one-tap ways to get all
// the way there.
export function PlanAdviceCard({
  advice,
  budget,
  servings,
  onUseBudget,
  onMoreRice,
}: {
  advice: PlanAdvice;
  budget: number;
  servings: number;
  onUseBudget: (budget: number) => void;
  onMoreRice: () => void;
}) {
  const { onGoal, days } = advice;
  const hasFix = advice.moreRice || advice.budget !== null;
  const extra = advice.budget === null ? 0 : Math.max(1, Math.round((advice.budget - budget) / servings / days));
  return (
    <View className="gap-4 rounded-3xl bg-tinted-bg p-5">
      <View className="gap-1">
        <Text className="font-inter-extrabold text-heading-sm tracking-display text-primary">
          {onGoal === null ? "Let's make some room" : onGoal * 2 < days ? "Let's reach your goal" : "You're almost there"}
        </Text>
        <Text className="font-inter-regular text-body text-ink">
          {onGoal === null
            ? `${formatPeso(budget)} is a little tight for ${days} days.`
            : onGoal === 0
              ? `${formatPeso(budget)} won't quite get you to your nutrition goal.`
              : `${onGoal} of your ${days} days hit your nutrition goal.`}
          {!hasFix && (onGoal === null ? " Try a bigger budget or fewer meals." : " Try a bigger budget or a lighter goal.")}
        </Text>
      </View>

      {/* A bar a day, green for the ones on goal. */}
      {onGoal !== null && onGoal > 0 && (
        <View className="flex-row gap-1.5" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: days }, (_, i) => (
            <View key={i} className={`h-2 flex-1 rounded-full ${i < onGoal ? "bg-primary" : "bg-white"}`} />
          ))}
        </View>
      )}

      {hasFix && (
        <View className="gap-2">
          {advice.moreRice && (
            <FixOption
              title="One more cup of rice"
              detail={`All ${days} days on goal, same budget`}
              action="Add"
              onPress={onMoreRice}
            />
          )}
          {advice.budget !== null && (
            <FixOption
              title={`Go for ${formatPeso(advice.budget)}`}
              detail={`All ${days} days ${onGoal === null ? "covered" : "on goal"}, ${formatPeso(extra)} more ${servings > 1 ? "each, per day" : "a day"}`}
              action="Use this"
              onPress={() => onUseBudget(advice.budget!)}
            />
          )}
        </View>
      )}
    </View>
  );
}

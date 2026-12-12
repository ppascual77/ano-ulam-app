import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import Animated, { FadeIn } from "react-native-reanimated";
import { ChartNoAxesColumn, ChevronRight, CloudSun, Cookie, Info, Lock, Moon, Sun, type LucideIcon } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { AppText, BottomSheet, Button, NoticeBanner, Toggle } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import { ProBadge } from "@/frontend/core/pro/components/ProBadge";
import { GOAL_OPTIONS, type Goal, type MacroTargets } from "@/frontend/core/nutrition/macros";
import { SLOTS, SLOT_LABELS, inSlotOrder, planDates, type MealSlot, type PlannerMeal, type RiceCups } from "../utils/generatePlan";
import { CARD, CARD_SHADOW, ChoiceMark } from "./PlannerInputs";

// The planner setup's later steps: which meals to plan (step 3) and the macro
// goal (step 4).

const SLOT_ICONS: Record<MealSlot, LucideIcon> = { breakfast: CloudSun, lunch: Sun, dinner: Moon };
const LONG_DAY = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const SHORT_DAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });

// Turning one meal on or off; the last one on stays on.
const flipSlot = (value: MealSlot[], slot: MealSlot) =>
  value.includes(slot) ? (value.length === 1 ? value : value.filter((s) => s !== slot)) : inSlotOrder([...value, slot]);

const sameSlots = (a: MealSlot[], b: MealSlot[]) => a.join() === b.join();

/** The days that don't plan the usual meals. */
export const changedDays = (dates: Date[], meals: MealSlot[], dayMeals: Record<string, MealSlot[]>) =>
  dates.filter((date) => !sameSlots(dayMeals[date.toDateString()] ?? meals, meals));

// "Sunday", "Sun and Mon", "Sun, Mon and Tue", then just how many.
export function dayNames(dates: Date[]) {
  if (dates.length === 1) return LONG_DAY.format(dates[0]);
  if (dates.length > 3) return `${dates.length} days`;
  const names = dates.map((date) => SHORT_DAY.format(date));
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

type MealsChoiceProps = {
  days: number;
  /** The meals planned every day. */
  meals: MealSlot[];
  onMealsChange: (meals: MealSlot[]) => void;
  /** Days that differ, by date (toDateString). */
  dayMeals: Record<string, MealSlot[]>;
  onDayMealsChange: (dayMeals: Record<string, MealSlot[]>) => void;
  /** The meals a plan can use, for the photos. */
  pool: PlannerMeal[];
};

const SLOT_NOTES: Record<MealSlot, string> = {
  breakfast: "Start the day full",
  lunch: "Recharge at midday",
  dinner: "Wind down after a long day",
};

// The dish each meal is pictured with.
const SLOT_DISH: Record<MealSlot, RegExp> = { breakfast: /silog/i, lunch: /lechon kawali/i, dinner: /sinigang/i };

/** Each meal's picture, from what this user could be served (so never a dish
 *  they avoid); another of that meal's dishes when the usual one isn't. */
function pictureDishes(pool: PlannerMeal[]) {
  return Object.fromEntries(
    SLOTS.map((slot) => [slot, pool.find((meal) => SLOT_DISH[slot].test(meal.name)) ?? pool.find((meal) => meal.slots.includes(slot))]),
  ) as Record<MealSlot, PlannerMeal | undefined>;
}

// The three meals as switches, each with a photo. Off, its tint and
// photo fade. Snacks aren't planned yet, so they only say so. A day that differs is a quiet link under them, opening its
// own sheet.
export function MealsChoice({ days, meals, onMealsChange, dayMeals, onDayMealsChange, pool }: MealsChoiceProps) {
  const dishes = useMemo(() => pictureDishes(pool), [pool]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const dates = planDates(new Date(), days);
  const changed = changedDays(dates, meals, dayMeals);

  return (
    <View className="gap-3">
      {SLOTS.map((slot) => {
        const on = meals.includes(slot);
        const last = on && meals.length === 1;
        const Icon = SLOT_ICONS[slot];
        const dish = dishes[slot];
        return (
          <Pressable
            key={slot}
            onPress={() => onMealsChange(flipSlot(meals, slot))}
            accessibilityRole="switch"
            accessibilityState={{ checked: on, disabled: last }}
            accessibilityLabel={SLOT_LABELS[slot]}
            accessibilityHint={last ? "At least one meal stays on" : undefined}
            className={`min-h-20 flex-row items-center gap-3 rounded-2xl border p-3 active:opacity-80 ${on ? "border-primary/10 bg-primary/5" : "border-ink-emphasis/10 bg-white"}`}
          >
            <View className={`h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-white ${on ? "" : "opacity-40"}`}>
              {dish ? (
                <Image source={resolveMealImage(dish)} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={200} />
              ) : (
                <Icon color={colors.primary} size={24} />
              )}
            </View>
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Icon color={on ? colors.primary : colors.ink.placeholder} size={16} />
                <Text className={`shrink font-inter-bold text-subheading ${on ? "text-ink-emphasis" : "text-ink-subtle"}`}>{SLOT_LABELS[slot]}</Text>
              </View>
              <Text numberOfLines={1} className="font-inter-regular text-small text-ink-subtle">
                {last ? "Keep at least one meal" : on ? SLOT_NOTES[slot] : "Skipped"}
              </Text>
            </View>
            {/* The whole card is the switch; this only shows it. */}
            <View pointerEvents="none" className={last ? "opacity-40" : ""}>
              <Toggle checked={on} onChange={() => {}} />
            </View>
          </Pressable>
        );
      })}
      <View
        accessible
        accessibilityLabel="Snacks, coming soon"
        className="min-h-20 flex-row items-center gap-3 rounded-2xl border border-dashed border-primary/20 bg-white p-3"
      >
        <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/5">
          <Cookie color={colors.ink.placeholder} size={24} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-bold text-subheading text-ink-subtle">Snacks</Text>
          <Text numberOfLines={1} className="font-inter-regular text-small text-ink-subtle">
            For cravings in between
          </Text>
        </View>
        <View className="rounded-full bg-accent/15 px-2.5 py-1">
          <Text className="font-inter-bold text-sub text-accent">Coming soon</Text>
        </View>
      </View>
      <Pressable
        onPress={() => setSheetOpen(true)}
        accessibilityRole="button"
        className="min-h-11 flex-row items-center justify-center gap-1 active:opacity-60"
      >
        <Text className="font-inter-semibold text-body text-primary">
          {changed.length > 0 ? `Adjusted for ${dayNames(changed)}` : "Eating out some days?"}
        </Text>
        <ChevronRight color={colors.primary} size={16} />
      </Pressable>

      <DifferentDaySheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        dates={dates}
        meals={meals}
        dayMeals={dayMeals}
        onChange={onDayMealsChange}
      />
    </View>
  );
}

type DifferentDaySheetProps = {
  visible: boolean;
  onClose: () => void;
  dates: Date[];
  meals: MealSlot[];
  dayMeals: Record<string, MealSlot[]>;
  onChange: (dayMeals: Record<string, MealSlot[]>) => void;
};

// One day at a time: pick it, and only then its meals.
function DifferentDaySheet({ visible, onClose, dates, meals, dayMeals, onChange }: DifferentDaySheetProps) {
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    if (visible) setPicked(null);
  }, [visible]);
  const date = dates.find((d) => d.toDateString() === picked);
  const slots = (picked && dayMeals[picked]) || meals;

  // A day set back to the usual meals is no longer an exception, so it
  // follows them again.
  const flip = (slot: MealSlot) => {
    if (!picked) return;
    const next = flipSlot(slots, slot);
    const { [picked]: _, ...rest } = dayMeals;
    onChange(sameSlots(next, meals) ? rest : { ...rest, [picked]: next });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} fitContent>
      <View className="px-6 pb-8 pt-4">
        <AppText variant="sectionTitle">{date ? `${LONG_DAY.format(date)}'s meals` : "Which day should we adjust?"}</AppText>
        <View className="mt-5 flex-row justify-between">
          {dates.map((d) => {
            const key = d.toDateString();
            const on = key === picked;
            const different = !sameSlots(dayMeals[key] ?? meals, meals);
            return (
              <Pressable
                key={key}
                onPress={() => setPicked(key)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${LONG_DAY.format(d)} ${d.getDate()}${different ? ", different meals" : ""}`}
                className="items-center gap-1.5 py-1"
              >
                <Text numberOfLines={1} className="font-inter-medium text-small text-ink-subtle">
                  {SHORT_DAY.format(d).charAt(0)}
                </Text>
                <View className={`h-10 w-10 items-center justify-center rounded-full ${on ? "bg-primary" : "bg-tinted-bg"}`}>
                  <Text className={`font-inter-bold text-body ${on ? "text-white" : "text-primary"}`}>{d.getDate()}</Text>
                </View>
                {/* Marks a day with its own meals. */}
                <View className={`h-1.5 w-1.5 rounded-full ${different ? "bg-accent" : "bg-white"}`} />
              </Pressable>
            );
          })}
        </View>
        {date && (
          <Animated.View key={picked} entering={FadeIn.duration(200)} className="mt-4 gap-2">
            {SLOTS.map((slot) => {
              const on = slots.includes(slot);
              const Icon = SLOT_ICONS[slot];
              return (
                <Pressable
                  key={slot}
                  onPress={() => flip(slot)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={SLOT_LABELS[slot]}
                  className="min-h-14 flex-row items-center gap-3 active:opacity-70"
                >
                  <Icon color={on ? colors.primary : colors.ink.placeholder} size={22} />
                  <Text className={`flex-1 font-inter-bold text-subheading ${on ? "text-ink-emphasis" : "text-ink-placeholder"}`}>{SLOT_LABELS[slot]}</Text>
                  <ChoiceMark on={on} />
                </Pressable>
              );
            })}
            <View className="mt-3">
              <Button label="Done" onPress={onClose} />
            </View>
          </Animated.View>
        )}
      </View>
    </BottomSheet>
  );
}

type MacroGoalCardProps = {
  targets: MacroTargets | null;
  goal: Goal | null;
  /** Set or edit the macro goal. */
  onPress: () => void;
  /** The targets are your saved nutrition goals (Pro): labelled as such. */
  fromGoals?: boolean;
  /** Free: macro goals are Pro (they're nutrition goals). */
  locked?: boolean;
  onLocked: () => void;
  servings: number;
  riceCups: RiceCups;
  /** Meals planned on each day, for the "adjusted" note. */
  mealsPerDay: number[];
};

// What the goal counts: your own rice, and only the meals being planned.
function goalNote(riceCups: RiceCups, mealsPerDay: number[]) {
  const fewest = Math.min(...mealsPerDay);
  const sameEveryDay = mealsPerDay.every((n) => n === fewest);
  return [
    riceCups === 0 ? "Rice isn't counted." : `Includes your ${riceCups} ${riceCups === 1 ? "cup" : "cups"} of rice per meal.`,
    fewest < SLOTS.length &&
      (sameEveryDay ? `Adjusted for ${fewest} ${fewest === 1 ? "meal" : "meals"} a day.` : "Adjusted on days with fewer meals."),
  ]
    .filter(Boolean)
    .join(" ");
}

export function MacroGoalCard({ targets, goal, onPress, fromGoals = false, locked = false, onLocked, servings, riceCups, mealsPerDay }: MacroGoalCardProps) {
  const goalLabel = GOAL_OPTIONS.find((o) => o.value === goal)?.label;
  const set = !locked && !!targets;
  const note = goalNote(riceCups, mealsPerDay);
  return (
    <Pressable
      onPress={locked ? onLocked : onPress}
      accessibilityRole="button"
      accessibilityLabel={locked ? "Macro goal, a Pro feature. Unlock with Pro" : set ? "Edit macro goal" : "Set a macro goal, optional"}
      className={`gap-3 ${CARD} active:opacity-70`}
      style={CARD_SHADOW}
    >
      <View className="flex-row items-center gap-3">
        <View className="self-start">
          <ChartNoAxesColumn color={colors.primary} size={22} />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="shrink font-inter-bold text-body-lg text-ink-emphasis">{set && fromGoals ? "Your nutrition goals" : set ? "Your macro goal" : "Macro goal"}</Text>
            {locked && <ProBadge />}
          </View>
          <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">
            {targets && set
              ? [`${targets.calories.toLocaleString("en-PH")} kcal`, `${targets.protein}g protein`, goalLabel].filter(Boolean).join(" · ")
              : locked
                ? "Aim every day at your calories and protein"
                : "Optional. Plan around calories and protein"}
          </Text>
          {set && servings === 1 && <Text className="mt-2 font-inter-regular text-small text-ink-subtle">{note}</Text>}
        </View>
        {locked ? <Lock color={colors.ink.subtle} size={16} /> : <ChevronRight color={colors.ink.subtle} size={18} />}
      </View>
      {/* Cooking for more: easy to take the goal as everyone's, so it's
          called out. */}
      {set && servings > 1 && (
        <NoticeBanner
          compact
          icon={
            <View className="pt-0.5">
              <Info color={colors.notice.icon} size={16} />
            </View>
          }
        >
          <Text className="font-inter-regular text-small text-notice-text">
            <Text className="font-inter-bold">For you only.</Text> {note}
          </Text>
        </NoticeBanner>
      )}
    </Pressable>
  );
}

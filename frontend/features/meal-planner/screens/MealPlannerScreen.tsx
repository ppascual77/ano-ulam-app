import { useProStore } from "@/frontend/core/pro/store/useProStore";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, FadeInUp } from "react-native-reanimated";
import { Image } from "expo-image";
import { ArrowLeft, ArrowRight, Pencil, RefreshCw } from "lucide-react-native";
import { AppText, Button, ConfirmSheet, LandingTitle, LoadingState, Screen, Toast, usePageIntro, type ToastState } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import type { SideRice } from "@/frontend/core/meals/components/detail/MealDetailContent";
import { useMealDetail } from "@/frontend/core/meals/hooks/useMealDetail";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import { useDisplayName } from "@/frontend/features/auth/hooks/useDisplayName";
import { usePlannerStore } from "../store/usePlannerStore";
import { usePlannerPool } from "../hooks/usePlannerPool";
import { usePlannerRice } from "../hooks/usePlannerRice";
import { useSavedMealPlan } from "../hooks/useSavedMealPlan";
import { usePlanGroceryList } from "@/frontend/core/grocery/hooks/usePlanGroceryList";
import { useSavedGroceryList } from "@/frontend/core/grocery/hooks/useSavedGroceryList";
import { groupGroceryItems } from "@/frontend/core/grocery/utils/groupGroceryItems";
import { FullGroceryListSheet } from "@/frontend/core/grocery/components/FullGroceryListSheet";
import { GroceryMealPicker } from "@/frontend/core/grocery/components/GroceryMealPicker";
import { usePantry } from "@/frontend/core/pantry/hooks/usePantry";
import { PLAN_DAYS, dayGoalGap, dayLabel, dayTotals, formatPeso, generatePlan, monthDay, mealCost, othersCups, planAdvice, planDates, regenerateDay, riceCupsFor, slotsOf, swapOptions, targetsForMeals, wantedSlots, type MealPlan, type MealSlot, type PlanAdvice, type PlannerMeal, type RiceCups } from "../utils/generatePlan";
import { lowBudget } from "../utils/lowBudget";
import { goalsFromTargets, targetsFromGoals, type MacroTargets } from "@/frontend/core/nutrition/macros";
import { useNutritionGoals } from "@/frontend/core/preferences/hooks/useNutritionGoals";
import { usePreferences } from "@/frontend/core/preferences/hooks/usePreferences";
import { BudgetField, DaysChoice, PeopleCard, RiceChoice, StepBars, StepTitle, parseBudget } from "../components/PlannerInputs";
import { MacroGoalCard, MealsChoice } from "../components/PlannerMealsPage";
import { PlanAdviceCard, PlannerSummary } from "../components/PlannerSummary";
import { MacroGoalSheet } from "@/frontend/core/nutrition/components/MacroGoalSheet";
import { LowBudgetNote } from "../components/LowBudgetNote";
import { GeneratingView } from "../components/GeneratingView";
import { MealPlannerIntro } from "../components/MealPlannerIntro";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { useIntroOnce } from "@/frontend/core/preferences/store/useSeenIntrosStore";
import { DateSelector, GroceryCard, HeroCarousel, NoMeriendaNote, PlanFocusRow, dateRange, RegenerateDayButton, SummaryRow, useMeasuredWidth, type PlanFocus } from "../components/PlanParts";
import { SwapMealSheet } from "../components/PlannerSheets";
import { ProFeatureSheet, type ProFeatureKey } from "@/frontend/core/pro/components/ProFeatureSheet";
import { track } from "@/frontend/core/analytics/analytics";

// Meal Planner: setup in five steps (budget and people; days;
// which meals; rice and an optional macro goal; a summary) -> a short
// timed "Planning your week" checklist -> a 5-day plan from today, from the
// real catalog within budget. The plan is saved to the account and opens
// again until it ends (useSavedMealPlan). Free users get day 1; days 2-5
// are locked, and tapping them (or a day action, or the week's grocery
// list) opens the full Pro page.

// The Pro page's title for each locked thing in the planner.
const LOCKED_DAYS_COPY = (days: number) => ({
  title: `Your next ${days} days are`,
  highlight: "ready",
  subtitle: "Unlock every day of your plan with AnoUlam Pro.",
});

// Plays the "one budget, seven days" intro on opening the planner (setup
// stage only: that's where the "Let's plan your week." header is).
// TODO: gate this behind a first-time-user flag (the auto tour).
const SHOW_INTRO = true;

const SETUP_STEPS = 5;
const ADVICE_DELAY_MS = 350;
// Shorter phones drop the first step's illustration, so both its questions
// fit without scrolling.
const ILLUSTRATION_MIN_HEIGHT = 800;


export default function MealPlannerScreen() {
  const store = usePlannerStore();
  const isPro = useProStore((s) => s.isPro);
  const { pool, isLoading: poolLoading } = usePlannerPool();
  const { cup: riceCup, ingredient: riceIngredient } = usePlannerRice();
  const savedPlan = useSavedMealPlan();
  // "Hello, <first name>!", or just "Hello!" for a guest.
  const { firstName } = useDisplayName();
  // The intro's dot lands as the period of "Let's plan your week.".
  // Never with Reduce motion on (Settings, or the phone's own setting).
  const reduceMotion = useReduceMotion();
  // The setup's steps: budget and people, days, meals, rice and goal, then
  // a summary of them all.
  const [step, setStep] = useState(1);
  const introOnce = useIntroOnce("meal-planner");
  const intro = usePageIntro({
    enabled: SHOW_INTRO && !reduceMotion && store.stage === "setup" && step === 1 && !savedPlan.loading && introOnce.due,
    onFinish: introOnce.markSeen,
  });

  const stepDirection = useRef<1 | -1 | 0>(0);
  const goToStep = (next: number) => {
    stepDirection.current = next > step ? 1 : -1;
    setStep(next);
  };
  // Opened from the summary to change one thing: Done (or back) returns
  // there, not through the other steps.
  const [editing, setEditing] = useState(false);
  const editStep = (next: number) => {
    setEditing(true);
    goToStep(next);
  };
  const toSummary = () => {
    setEditing(false);
    goToStep(SETUP_STEPS);
  };
  const stepBack = () => (editing ? toSummary() : goToStep(step - 1));
  const { height: windowHeight } = useWindowDimensions();
  const pastFirstStep = store.stage === "setup" && (step > 1 || editing);
  // Past the first step, going back (Android's button, like the arrow) is
  // one step back (or to the summary). The iPhone's back swipe would leave the planner, so it
  // waits for the first step.
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !pastFirstStep });
    if (!pastFirstStep) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      stepBack();
      return true;
    });
    return () => sub.remove();
  }, [navigation, pastFirstStep, step, editing]);
  const [macroSheetOpen, setMacroSheetOpen] = useState(false);
  const [featureSheet, setFeatureSheet] = useState<ProFeatureKey | null>(null);
  // Pro: the nutrition goals from Settings, offered as the macro goal.
  const nutritionGoals = useNutritionGoals();
  // Pro: 5 or 7 days per new plan (chosen here or in Settings, one saved
  // preference); everyone else 5.
  const { prefs, update } = usePreferences();
  const planLength = isPro ? prefs.planner_defaults.days : PLAN_DAYS;
  // The meals planned every day, and on one day (its own, when it differs).
  const usualMeals = prefs.planner_defaults.meals;
  const mealsOn = (date: Date) => usePlannerStore.getState().dayMeals[date.toDateString()] ?? usualMeals;
  const riceOthers = othersCups(store.riceCups, store.riceOthers, store.servings);
  // Regenerating or editing a plan keeps the meals its days skip.
  const keepPlanMeals = () => {
    const current = usePlannerStore.getState().plan;
    if (!current) return;
    store.setDayMeals(
      Object.fromEntries(
        current.days.flatMap((day) => {
          const slots = wantedSlots(day);
          return slots.join() === usualMeals.join() ? [] : [[day.date.toDateString(), slots]];
        }),
      ),
    );
  };
  const goalTargets = useMemo(() => (nutritionGoals ? targetsFromGoals(nutritionGoals) : null), [nutritionGoals]);
  // Pro with goals: every new plan aims at them (kept in step if they change
  // in Settings), unless the macro goal is switched off for this visit.
  const [goalsOff, setGoalsOff] = useState(false);
  useEffect(() => {
    if (store.stage !== "setup" || !goalTargets || goalsOff) return;
    const same = store.targets && JSON.stringify(store.targets) === JSON.stringify(goalTargets);
    if (!same) store.setTargets(goalTargets, nutritionGoals?.goal ?? null);
    // store.setTargets is stable; the inputs below are what matter.
  }, [store.stage, goalTargets, goalsOff]);
  const usingGoals = !!goalTargets && !goalsOff && !!store.targets && JSON.stringify(store.targets) === JSON.stringify(goalTargets);
  // ?day=N (Home's "Today's plan"): open on that day of the plan.
  const params = useLocalSearchParams<{ day?: string }>();
  const [selectedDay, setSelectedDay] = useState(() => Math.max(0, Number(params.day) || 0));
  useEffect(() => {
    const day = Number(params.day);
    if (Number.isInteger(day) && day >= 0 && store.plan && day < store.plan.days.length) setSelectedDay(day);
    // On a new link, or once the saved plan has loaded.
  }, [params.day, store.plan?.days.length]);
  // Which of the day's meals is in the hero (and highlighted in the list).
  const [selectedMeal, setSelectedMeal] = useState(0);
  const hero = useMeasuredWidth();
  const insets = useSafeAreaInsets();
  // Which way the last day change went, so the new day slides in from the
  // side you moved towards.
  const dayDirection = useRef<1 | -1>(1);
  const selectDay = (index: number) => {
    dayDirection.current = index < selectedDay ? -1 : 1;
    setSelectedDay(index);
    setSelectedMeal(0);
  };
  const [groceryOpen, setGroceryOpen] = useState(false);
  // Header actions, each confirmed in a sheet first.
  const [confirm, setConfirm] = useState<"regenerate" | "edit" | null>(null);
  const confirmKind = useRef<"regenerate" | "edit" | null>(null);
  if (confirm) confirmKind.current = confirm;
  // What to do once the confirm sheet has finished closing (the loading
  // screen / setup shouldn't appear under a sheet still sliding away).
  const afterConfirm = useRef<(() => void) | null>(null);
  const [swap, setSwap] = useState<{ dayIndex: number; slot: MealSlot } | null>(null);
  const detail = useMealDetail();
  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = (message: string, tone: ToastState["tone"] = "success") => setToast({ id: Date.now(), message, tone });

  const budget = parseBudget(store.budget);
  const plan = store.plan;
  // Two grocery lists, picked by the button that opens the sheet: the day
  // being viewed ("Today's grocery list"), or the whole plan (Pro; Free
  // only sees day 1). Fetched while the plan is on screen, so they're ready
  // when the sheet opens.
  const shownDays = plan?.days.length ?? planLength;
  const groceryDays = useMemo(() => Array.from({ length: shownDays }, (_, i) => i), [shownDays]);
  const grocery = usePlanGroceryList(plan, groceryDays, store.stage === "plan" && isPro);
  // What's at home comes from the pantry, so the day and the whole plan
  // agree without ticks of their own.
  const [groceryScope, setGroceryScope] = useState<"day" | "all">("day");
  const groceryDay = plan ? Math.min(selectedDay, plan.days.length - 1) : 0;
  const groceryDayIndexes = useMemo(() => [groceryDay], [groceryDay]);
  const dayGrocery = usePlanGroceryList(plan, groceryDayIndexes, store.stage === "plan");
  const showDayList = groceryScope === "day" || !isPro;
  // Free, tapping anything locked: straight to the full Pro page, titled for
  // what was tapped (no quick sheet in between).
  const openPro = (copy: { title: string; highlight: string; subtitle: string } = LOCKED_DAYS_COPY(shownDays - 1)) =>
    router.push({ pathname: "/pro", params: { ...copy, source: "locked_day" } });
  // Macro goals are Pro (they're the nutrition goals): a free user's plans
  // never use targets, even ones set before (e.g. while Pro).
  // A plan saved without one still regenerates for the saved nutrition goals.
  const targets = isPro ? (store.targets ?? (goalsOff ? null : goalTargets)) : null;
  const openGrocery = (scope: "day" | "all") => {
    if (scope === "all" && !isPro) return openPro();
    setGroceryScope(scope);
    setGroceryOpen(true);
  };
  // The sheet's other tab: the saved-meals list (same as Profile's).
  const savedGrocery = useSavedGroceryList();
  const { data: pantry = [] } = usePantry();
  // The same count and total the sheet opens with: what's at home is left out.
  const grocerySummary = (list: typeof grocery) => {
    if (list.loading || list.items.length === 0) return null;
    const { toBuy, total } = groupGroceryItems(list.items, pantry);
    return { toBuy: toBuy.length, total };
  };

  // Saves the plan as it now is in the store (after any change). If that
  // fails it stays on screen for this visit.
  const persist = async (next: MealPlan | null = usePlannerStore.getState().plan) => {
    if (!next) return;
    if (!(await savedPlan.save(next, usePlannerStore.getState().goal))) {
      showToast("Couldn't save your plan. Check your connection.", "error");
    }
  };

  // What the plan is built from.
  const planInput = () => {
    const others = store.servings > 1 && store.riceOthers !== null ? riceOthers : undefined;
    return {
      pool,
      budget,
      servings: store.servings,
      targets,
      length: planLength,
      rice: store.riceCups > 0 || others ? { cups: store.riceCups, others, cup: riceCup, ingredient: riceIngredient } : null,
      daySlots: planDates(new Date(), planLength).map(mealsOn),
    };
  };

  // On the summary: whether this can work, worked out once the step has
  // slid in (it plans the week a few times over).
  const [advice, setAdvice] = useState<PlanAdvice | null>(null);
  const onSummary = store.stage === "setup" && step === SETUP_STEPS && !poolLoading && budget > 0;
  const adviceKey = JSON.stringify([budget, store.servings, store.riceCups, store.riceOthers, targets, planLength, usualMeals, store.dayMeals]);
  useEffect(() => {
    setAdvice(null);
    if (!onSummary) return;
    const timer = setTimeout(() => setAdvice(planAdvice(planInput(), riceCup)), ADVICE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [onSummary, adviceKey, pool, riceCup]);

  // Also on the summary: a budget that's low per person, per day. When it's
  // too tight and there's no plan, its note says so in the advice's place.
  const low = step === SETUP_STEPS ? lowBudget(budget, store.servings, planLength) : null;
  const tooTight = low?.level === "tight"; // Building waits for a bigger budget.
  const shownAdvice = tooTight && advice?.onGoal === null ? null : advice;

  // seed: a fresh one from "Regenerate", for a different plan.
  const build = (seed = 0) => {
    if (seed !== 0) keepPlanMeals();
    const next = generatePlan({ ...planInput(), seed });
    store.setPlan(next);
    selectDay(0);
    store.setStage("generating");
    if (next) void persist(next);
    track("plan_built", { days: planLength, servings: store.servings, goal: !!targets, merienda: !!next?.days.some((day) => slotsOf(day).includes("merienda")), regenerate: seed !== 0, found: !!next });
  };

  // The meal's rice in this plan rides along to its details ("Served with
  // rice"), per person.
  const [detailRice, setDetailRice] = useState<SideRice | undefined>(undefined);
  const viewRecipe = (meal: MealPlan["days"][number]["meals"][number]["meal"], slot?: MealSlot) => {
    const cups = plan && slot ? riceCupsFor(slot, meal, plan.rice) : 0;
    const cup = plan?.rice?.cup;
    setDetailRice(cups > 0 && cup ? { cups, calories: cups * cup.calories, carbs: cups * cup.carbs, price: cups * cup.price } : undefined);
    detail.open(meal);
  };

  // The day being viewed, as "today" or e.g. "Fri, Nov 14".
  const groceryDayName = !plan
    ? "today"
    : plan.days[groceryDay].date.toDateString() === new Date().toDateString()
      ? "today"
      : `${dayLabel(plan.days[groceryDay].date, 1)}, ${monthDay(plan.days[groceryDay].date)}`;

  // "Loved your last plan?": opening the planner with no plan running but a
  // past one whose meals are all still in the catalog. Use it again lays the
  // same meals out from today; Make a new plan (or swiping it away) leaves
  // the setup, budget and people already filled in. Asked once per visit,
  // after the intro.
  const previous = savedPlan.previous;
  const [offerAnswered, setOfferAnswered] = useState(false);
  const reuseOnClose = useRef(false);
  const offerVisible = store.stage === "setup" && !savedPlan.loading && !!previous && !offerAnswered && !intro.showing;
  const previousThumbs = useMemo(() => {
    if (!previous) return [];
    const seen = new Set<string>();
    return previous.days
      .flatMap((day) => day.meals.map((m) => m.meal))
      .filter((meal) => {
        const key = meal.id ?? meal.name;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 4);
  }, [previous]);
  const reusePrevious = () => {
    const again = usePlannerStore.getState().plan ? null : savedPlan.previous;
    if (!again) return;
    store.setBudget(String(again.budget));
    store.setServings(again.servings);
    store.setPlan(again);
    selectDay(0);
    store.setStage("plan");
    void persist(again);
    showToast("Your last plan, starting today");
  };

  // A goal set from the plan ("Set your goals"): the same days, budget,
  // people and rice planned again, aiming at it. Swaps are replaced.
  const replan = (nextTargets: MacroTargets) => {
    const current = usePlannerStore.getState().plan;
    if (!current) return;
    const next = generatePlan({
      pool,
      budget: current.budget,
      servings: current.servings,
      targets: nextTargets,
      from: current.days[0].date,
      length: current.days.length,
      rice: current.rice ?? null,
      daySlots: current.days.map(wantedSlots),
    });
    if (!next) return showToast("Couldn't plan these days again. Try Regenerate.", "error");
    store.setPlan(next);
    setSelectedMeal(0);
    void persist(next);
    setPlanTab(null);
    showToast("Planned for your nutrition goal");
  };
  // Budget / Nutrition tabs on the plan (IMP-1): which summary shows, never
  // which meals are planned. null: whichever the plan was built for.
  const [planTab, setPlanTab] = useState<PlanFocus | null>(null);
  // The goal Nutrition measures against: the plan's own, else (Pro) the
  // goals from Settings or this planner.
  const focusTargets = plan?.targets ?? (isPro ? (goalTargets ?? store.targets) : null);
  const planFocus: PlanFocus | null = !isPro || !focusTargets ? null : (planTab ?? (plan?.targets ? "nutrition" : "budget"));
  const shownGoal = planFocus === "budget" ? null : planFocus === "nutrition" ? focusTargets : (plan?.targets ?? null);

  // A swap you can see (IMP-14): the card cross-fades and glows, the day's
  // totals roll with a "−₱12" / "+80 kcal" chip, and the toast says what
  // changed, with Undo (which swaps back the same way).
  const [swapFx, setSwapFx] = useState<{ dayIndex: number; slot: MealSlot; key: number; delta: string | null } | null>(null);
  const applySwap = (dayIndex: number, slot: MealSlot, meal: PlannerMeal, offerUndo: boolean) => {
    const current = usePlannerStore.getState().plan;
    const day = current?.days[dayIndex];
    const before = day?.meals.find((m) => m.slot === slot)?.meal;
    if (!current || !day || !before) return;
    store.swapMeal(dayIndex, slot, meal);
    void persist();
    const peso = Math.round(mealCost(slot, meal, current.servings, current.rice) - mealCost(slot, before, current.servings, current.rice));
    const kcal = Math.round(meal.calories - before.calories);
    const pesoText = peso ? `${formatPeso(Math.abs(peso))} ${peso < 0 ? "less" : "more"}` : null;
    const kcalText = kcal ? `${Math.abs(kcal).toLocaleString("en-PH")} kcal ${kcal < 0 ? "less" : "more"}` : null;
    // The chip follows the tab on screen: kcal on Nutrition, else pesos.
    const delta = shownGoal
      ? kcal
        ? `${kcal < 0 ? "−" : "+"}${Math.abs(kcal).toLocaleString("en-PH")} kcal`
        : null
      : peso
        ? `${peso < 0 ? "−" : "+"}${formatPeso(Math.abs(peso))}`
        : null;
    setSwapFx({ dayIndex, slot, key: Date.now(), delta });
    setSelectedMeal(Math.max(0, day.meals.findIndex((m) => m.slot === slot)));
    setToast({
      id: Date.now(),
      tone: "success",
      image: resolveMealImage(meal),
      message: offerUndo
        ? [`Swapped ${before.name} for ${meal.name}`, pesoText, kcalText].filter(Boolean).join(" · ")
        : `${before.name} is back`,
      action: offerUndo ? { label: "Undo", onPress: () => applySwap(dayIndex, slot, before, false) } : undefined,
    });
  };

  const regenerate = () => {
    if (!plan) return;
    const meals = regenerateDay(pool, plan, selectedDay);
    if (!meals) return showToast("No other meals fit this day's budget", "error");
    store.replaceDay(selectedDay, meals);
    void persist();
    showToast("New meals for this day");
  };



  return (
    <Screen edges={["top"]} padded={false} dismissKeyboardOnTap={false}>
      {/* Opened from Home's "Plan your week" card (no longer a tab). */}
      <View className="flex-row items-center gap-4 px-5 pt-2">
        {/* While planning, back cancels to the setup instead. */}
        <Pressable
          onPress={() => (store.stage === "generating" ? store.setStage("setup") : pastFirstStep ? stepBack() : router.back())}
          hitSlop={10}
          accessibilityLabel="Back"
          className="h-9 w-9 justify-center"
        >
          <ArrowLeft color={colors.webInk.DEFAULT} size={20} />
        </Pressable>
        {store.stage === "setup" && !savedPlan.loading && (
          <>
            <StepBars step={step} of={SETUP_STEPS} />
            {/* As wide as the arrow, so the bars sit centered. */}
            <View className="w-9" />
          </>
        )}
      </View>
      {store.stage === "setup" && savedPlan.loading && (
        <View className="flex-1 justify-center">
          <LoadingState />
        </View>
      )}

      {store.stage === "setup" && !savedPlan.loading && (
        <Animated.View key="setup" entering={FadeInUp.duration(250)} className="flex-1">
          <ScrollView
            key={step}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerClassName="grow px-5 pb-6 pt-4"
          >
            {/* Each step slides in from the side you moved towards. */}
            <Animated.View
              className="flex-1 gap-4"
              entering={stepDirection.current === 0 ? undefined : (stepDirection.current === 1 ? FadeInRight : FadeInLeft).duration(240)}
            >
              {step === 1 && (
                <>
                  {/* Same title style as "Price Watch." and "Browse." (20px
                      from the edge like every screen); its period is where
                      the intro's dot lands. */}
                  <View>
                    <LandingTitle dotRef={intro.targetRef} showDot={intro.landed}>
                      Let&apos;s plan your week
                    </LandingTitle>
                    <AppText variant="caption">
                      {firstName ? (
                        <>
                          Hello, <Text className="font-inter-semibold text-primary">{firstName}</Text>!
                        </>
                      ) : (
                        "Hello!"
                      )}{" "}
                      Start with your budget and who&apos;s eating.
                    </AppText>
                  </View>

                  {/* The meal-planning illustration (onboarding's), between
                      the title and the budget. Still under Reduce motion. */}
                  {windowHeight >= ILLUSTRATION_MIN_HEIGHT && (
                    <View className="items-center">
                      <Image
                        source={require("@/assets/onboarding/slide-3.gif")}
                        style={{ width: 180, height: 174 }}
                        contentFit="contain"
                        autoplay={!reduceMotion}
                        accessibilityIgnoresInvertColors
                      />
                    </View>
                  )}
                  <BudgetField value={store.budget} onChange={store.setBudget} servings={store.servings} />
                  <PeopleCard value={store.servings} onChange={store.setServings} />
                </>
              )}

              {step === 2 && (
                <>
                  <StepTitle title="How many days?" detail="Your plan starts today." />
                  <DaysChoice
                    days={planLength}
                    onChange={(days) => update((current) => ({ ...current, planner_defaults: { ...current.planner_defaults, days } }))}
                    locked={!isPro}
                    onLocked={() => setFeatureSheet("planLength")}
                    budget={budget}
                    servings={store.servings}
                  />
                </>
              )}

              {step === 3 && (
                <>
                  <StepTitle title="Which meals?" detail="Switch off any you don't need. Your budget goes to the rest." />
                  <MealsChoice
                    days={planLength}
                    meals={usualMeals}
                    onMealsChange={(meals) => update((current) => ({ ...current, planner_defaults: { ...current.planner_defaults, meals } }))}
                    dayMeals={store.dayMeals}
                    onDayMealsChange={store.setDayMeals}
                    pool={pool}
                  />
                </>
              )}

              {step === 4 && (
                <>
                  <StepTitle title="How much rice?" detail="We'll count it in your budget and groceries." />
                  <RiceChoice
                    servings={store.servings}
                    cups={store.riceCups}
                    onChange={store.setRiceCups}
                    others={store.riceOthers}
                    onOthersChange={store.setRiceOthers}
                  />
                  <View className="mt-4">
                    <StepTitle title="Any nutrition goal?" detail="We'll pick dishes that get you there." />
                  </View>
                  <MacroGoalCard
                    targets={targets}
                    goal={store.goal}
                    onPress={() => setMacroSheetOpen(true)}
                    fromGoals={usingGoals}
                    locked={!isPro}
                    // The Nutrition goals reel, like the other locks with
                    // one (BUG-10: it went straight to the Pro page).
                    onLocked={() => setFeatureSheet("goals")}
                    servings={store.servings}
                    riceCups={store.riceCups}
                    mealsPerDay={planDates(new Date(), planLength).map(mealsOn)}
                  />
                </>
              )}

              {step === SETUP_STEPS && (
                <>
                  <StepTitle title="Looking good!" detail="One last look before we start planning." />
                  {low && <LowBudgetNote low={low} onUseBudget={(amount) => store.setBudget(amount.toLocaleString("en-PH"))} />}
                  {shownAdvice && (
                    <Animated.View entering={FadeIn.duration(220)}>
                      <PlanAdviceCard
                        advice={shownAdvice}
                        budget={budget}
                        servings={store.servings}
                        onUseBudget={(amount) => {
                          store.setBudget(amount.toLocaleString("en-PH"));
                          showToast(shownAdvice.onGoal === null ? `Nice! That covers all ${planLength} days` : `Nice! All ${planLength} days on goal`);
                        }}
                        onMoreRice={() => {
                          store.setRiceCups(Math.min(2, store.riceCups + 1) as RiceCups);
                          showToast(`Nice! All ${planLength} days on goal`);
                        }}
                      />
                    </Animated.View>
                  )}
                  <PlannerSummary
                    budget={budget}
                    servings={store.servings}
                    days={planLength}
                    meals={usualMeals}
                    dayMeals={store.dayMeals}
                    riceCups={store.riceCups}
                    riceOthers={store.riceOthers}
                    targets={targets}
                    goal={store.goal}
                    goalLocked={!isPro}
                    onEdit={editStep}
                  />
                </>
              )}
            </Animated.View>
          </ScrollView>

          {/* Pinned under the steps, so it's always in reach. */}
          <View className="border-t border-ink-emphasis/5 bg-white px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
            <Button
              label={editing ? "Done" : step < SETUP_STEPS ? "Next" : `Plan my ${planLength} days`}
              icon={editing ? undefined : <ArrowRight color={colors.white} size={18} />}
              iconPosition="right"
              onPress={() => (editing ? toSummary() : step < SETUP_STEPS ? goToStep(step + 1) : build())}
              disabled={budget <= 0 || tooTight || (step === SETUP_STEPS && poolLoading)}
            />
            {low && !tooTight && (
              <AppText variant="caption" className="mt-2 text-center">
                Or keep {formatPeso(budget)} and build anyway.
              </AppText>
            )}
          </View>
        </Animated.View>
      )}

      {store.stage === "generating" && (
        <Animated.View key="generating" entering={FadeIn.duration(250)} className="flex-1">
          <GeneratingView
            budgetLabel={formatPeso(budget)}
            meals={pool}
            hasMacros={!!targets}
            days={planLength}
            onDone={() => store.setStage(plan ? "plan" : "error")}
            failed={!plan}
          />
        </Animated.View>
      )}

      {store.stage === "error" && (
        <Animated.View key="error" entering={FadeIn.duration(250)} className="flex-1 items-center justify-center gap-3 px-8">
          <Text className="text-center font-inter-bold text-heading text-web-ink">Not enough meals fit yet</Text>
          <Text className="text-center font-inter-regular text-body text-web-ink-muted">
            We couldn't find enough meals that fit your preferences and budget.
          </Text>
          <View className="mt-3 w-full">
            <Button
              label="Try Again"
              onPress={() => {
                toSummary();
                store.setStage("setup");
              }}
            />
          </View>
        </Animated.View>
      )}

      {store.stage === "plan" && plan && (
        <Animated.View key="plan" entering={FadeInUp.duration(300)} className="flex-1">
          {/* Title and what the plan was built for on the left; regenerate
              the whole plan and edit its details on the right (each
              confirmed in a sheet first). */}
          <Animated.View entering={FadeInDown.duration(320)} className="flex-row items-center gap-2 px-5 pb-1">
            <View className="flex-1">
              {/* "Your week Nov 22 – 26." in one title, the days in accent
                  orange; shrinks to stay on one line beside the buttons. */}
              <AppText
                variant="sectionTitle"
                numberOfLines={1}
                adjustsFontSizeToFit
                accessibilityLabel={`Your week, ${monthDay(plan.days[0].date)} to ${monthDay(plan.days[plan.days.length - 1].date)}`}
              >
                Your week {dateRange(plan.days[0].date, plan.days[plan.days.length - 1].date).month}{" "}
                <Text className="text-accent">{dateRange(plan.days[0].date, plan.days[plan.days.length - 1].date).days}.</Text>
              </AppText>
            </View>
            <Pressable
              onPress={() => setConfirm("regenerate")}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Regenerate the whole plan"
              className="mt-1 h-9 w-9 items-center justify-center rounded-full border border-ink-emphasis/10 bg-white active:bg-primary/5"
            >
              <RefreshCw color={colors.ink.emphasis} size={16} />
            </Pressable>
            <Pressable
              onPress={() => setConfirm("edit")}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Edit plan details"
              className="mt-1 h-9 w-9 items-center justify-center rounded-full border border-ink-emphasis/10 bg-white active:bg-primary/5"
            >
              <Pencil color={colors.ink.emphasis} size={15} />
            </Pressable>
          </Animated.View>
          {/* One row: Budget | Nutrition (or "Set your goals") on the left,
              how many days land on the goal on the right (only when some
              miss; each missed day's own note says by how much and why). */}
          <Animated.View entering={FadeInDown.delay(60).duration(320)} className="flex-row items-center justify-between gap-3 px-5 pt-3">
            <PlanFocusRow
              focus={planFocus}
              targets={focusTargets}
              locked={!isPro}
              onChange={setPlanTab}
              onSetGoals={() => (isPro ? setMacroSheetOpen(true) : setFeatureSheet("goals"))}
            />
            {(() => {
              if (!shownGoal) return null;
              const onTarget = plan.days.filter((d) => !dayGoalGap(dayTotals(d, plan.servings, plan.rice), targetsForMeals(shownGoal, slotsOf(d)))).length;
              if (onTarget === plan.days.length) return null;
              return (
                <Text className="shrink text-right font-inter-regular text-small text-ink-subtle">
                  <Text className="font-inter-semibold text-ink-emphasis">
                    {onTarget} of {plan.days.length}
                  </Text>{" "}
                  days on goal
                </Text>
              );
            })()}
          </Animated.View>

          <View className="pt-3">
            {/* A locked day (day 2 on, free): the plan-your-week feature sheet,
                its reel showing a whole week planned. */}
            <DateSelector plan={plan} selected={selectedDay} isPremium={isPro} onSelect={selectDay} onLocked={() => setFeatureSheet("planLength")} />
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-4 px-5 pb-10 pt-4">
            {/* Keyed by day: switching days slides the new day in from the
                side you moved towards. */}
            <Animated.View
              key={selectedDay}
              entering={(dayDirection.current === 1 ? FadeInRight : FadeInLeft).duration(240)}
              className="gap-4"
              onLayout={hero.onLayout}
            >
              <SummaryRow
                plan={plan}
                goal={shownGoal}
                fix={
                  !isPro
                    ? undefined
                    : !plan.targets && focusTargets
                      ? { label: "Plan for my goal", onPress: () => replan(focusTargets) }
                      : { label: "Adjust my plan", onPress: () => setConfirm("edit") }
                }
                day={plan.days[Math.min(selectedDay, plan.days.length - 1)]}
                delta={swapFx && swapFx.dayIndex === selectedDay && swapFx.delta ? { text: swapFx.delta, key: swapFx.key } : null}
              />

              {plan.days[Math.min(selectedDay, plan.days.length - 1)].noMerienda && <NoMeriendaNote />}

              {hero.width > 0 && (
                <Animated.View entering={FadeInDown.delay(120).duration(360)}>
                  <HeroCarousel
                    day={plan.days[Math.min(selectedDay, plan.days.length - 1)]}
                    servings={plan.servings}
                    rice={plan.rice}
                    width={hero.width}
                    selected={selectedMeal}
                    onChange={setSelectedMeal}
                    onOpen={(item) => viewRecipe(item.meal, item.slot)}
                    swapLocked={!isPro}
                    swapped={swapFx && swapFx.dayIndex === selectedDay ? { slot: swapFx.slot, key: swapFx.key } : null}
                    onSwap={(item) => (isPro ? setSwap({ dayIndex: selectedDay, slot: item.slot }) : openPro())}
                  />
                </Animated.View>
              )}
            </Animated.View>

            <RegenerateDayButton dayName={groceryDayName} locked={!isPro} onPress={() => (isPro ? regenerate() : openPro())} />
            <GroceryCard
              dayName={groceryDayName}
              day={grocerySummary(dayGrocery)}
              week={isPro ? grocerySummary(grocery) : null}
              weekLocked={!isPro}
              onDay={() => openGrocery("day")}
              onWeek={() => openGrocery("all")}
            />
          </ScrollView>
        </Animated.View>
      )}

      <MacroGoalSheet
        visible={macroSheetOpen}
        initialTargets={store.targets}
        initialGoal={store.goal}
        servings={store.servings}
        onClose={() => setMacroSheetOpen(false)}
        onConfirm={(targets, goal) => {
          store.setTargets(targets, goal);
          // Pro: this is your nutrition goal everywhere (Settings, meals).
          if (isPro) {
            update((current) => ({ ...current, nutrition_goals: goalsFromTargets(targets, goal) }));
            setGoalsOff(false);
          }
          setMacroSheetOpen(false);
          // Set from the plan ("Set your goals"): plan these days for it.
          if (store.stage === "plan" && isPro) replan(targets);
        }}
        onTurnOff={
          store.targets
            ? () => {
                store.setTargets(null);
                if (goalTargets) setGoalsOff(true);
                setMacroSheetOpen(false);
              }
            : undefined
        }
      />

      <ConfirmSheet
        visible={!!confirm}
        tone="primary"
        icon={
          <View className="h-12 w-12 items-center justify-center rounded-full bg-brand-green/10">
            {confirmKind.current === "edit" ? (
              <Pencil color={colors.brandGreen.DEFAULT} size={20} />
            ) : (
              <RefreshCw color={colors.brandGreen.DEFAULT} size={20} />
            )}
          </View>
        }
        title={confirmKind.current === "edit" ? "Edit your plan details?" : "Regenerate your plan?"}
        body={
          confirmKind.current === "edit"
            ? "You'll see everything you set up, ready to change. Building again replaces this plan."
            : `We'll plan a fresh ${shownDays} days with the same budget and settings. Your current meals and swaps will be replaced.`
        }
        confirmLabel={confirmKind.current === "edit" ? "Edit details" : "Regenerate"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          afterConfirm.current = confirm === "edit"
            ? () => {
                keepPlanMeals();
                toSummary();
                store.setStage("setup");
              }
            : () => build(Date.now() % 100000);
          setConfirm(null);
        }}
        onClosed={() => {
          afterConfirm.current?.();
          afterConfirm.current = null;
        }}
      />

      <FullGroceryListSheet
        visible={groceryOpen}
        onClose={() => setGroceryOpen(false)}
        initialTab="plan"
        tabs={[
          {
            key: "plan",
            // Named like the button that opened it.
            label: !showDayList ? "Whole week" : groceryDayName === "today" ? "Today" : groceryDayName,
            loading: showDayList ? dayGrocery.loading : grocery.loading,
            items: showDayList ? dayGrocery.items : grocery.items,
            total: showDayList ? dayGrocery.total : grocery.total,
            emptyText: "Your meal plan's ingredients will show up here.",
          },
          {
            key: "saved",
            label: "Saved meals",
            items: savedGrocery.items,
            total: savedGrocery.total,
            emptyText: "Save home-cooked meals and their ingredients will show up here.",
            header: <GroceryMealPicker picker={savedGrocery.picker} />,
          },
        ]}
        pantry={pantry}
      />


      <SwapMealSheet
        slot={swap?.slot ?? null}
        options={plan && swap ? swapOptions(pool, plan, swap.dayIndex, swap.slot) : []}
        showMacros={!!plan?.targets}
        current={plan && swap ? plan.days[swap.dayIndex]?.meals.find((m) => m.slot === swap.slot)?.meal : null}
        onClose={() => setSwap(null)}
        onSwap={(meal) => {
          if (!swap) return;
          applySwap(swap.dayIndex, swap.slot, meal, true);
          setSwap(null);
        }}
      />

      {/* Opens at the plan's people, like the plan's cards. */}
      <MealDetailSheet
        meal={detail.meal}
        loading={detail.loading}
        onClose={detail.close}
        initialServings={plan?.servings}
        sideRice={detailRice}
      />

      <ConfirmSheet
        visible={offerVisible}
        tone="primary"
        title="Loved your last plan?"
        icon={
          previousThumbs.length > 0 ? (
            <View className="flex-row">
              {previousThumbs.map((meal, i) => (
                <View
                  key={meal.id ?? meal.name}
                  className={`h-14 w-14 overflow-hidden rounded-full border-2 border-white bg-ink-emphasis/5 ${i > 0 ? "-ml-3" : ""}`}
                >
                  <Image source={resolveMealImage(meal)} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                </View>
              ))}
            </View>
          ) : undefined
        }
        body={
          previous
            ? `Cook the same ${previous.days.length} days again, starting today: ${formatPeso(previous.budget)} for ${previous.servings} ${previous.servings === 1 ? "person" : "people"}, at today's prices.`
            : undefined
        }
        confirmLabel="Use it again"
        cancelLabel="Make a new plan"
        onConfirm={() => {
          reuseOnClose.current = true;
          setOfferAnswered(true);
        }}
        onCancel={() => setOfferAnswered(true)}
        onClosed={() => {
          if (!reuseOnClose.current) return;
          reuseOnClose.current = false;
          reusePrevious();
        }}
      />

      <ProFeatureSheet
        feature={featureSheet}
        onClose={() => setFeatureSheet(null)}
        // Get Pro: the Pro page titled for what was tapped (this plan's
        // locked days, or the goals: the sheet's own copy); See them all:
        // the plain Pro page.
        onOpenPro={(copy) =>
          router.push({
            pathname: "/pro",
            params: copy
              ? { ...(featureSheet === "planLength" ? LOCKED_DAYS_COPY(shownDays - 1) : copy), source: "locked_day" }
              : { source: "locked_day" },
          })
        }
      />

      <Toast toast={toast} onHide={() => setToast(null)} />
      {intro.showing && <MealPlannerIntro key={intro.run} active={intro.active} targetRef={intro.targetRef} onDone={intro.finish} />}
    </Screen>
  );
}

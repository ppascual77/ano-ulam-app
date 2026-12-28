import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, View } from "react-native";
import { router } from "expo-router";
import Animated, { FadeIn, FadeInLeft, FadeInRight } from "react-native-reanimated";
import { CalendarCheck } from "lucide-react-native";
import { readRefPhoto } from "@/api/refScans";
import { Button, ConfirmSheet, Screen, usePageIntro } from "@/frontend/components/ui";
import { showGlobalToast } from "@/frontend/components/ui/GlobalToast";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import { usePlanGroceryList } from "@/frontend/core/grocery/hooks/usePlanGroceryList";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import { useMealDetail } from "@/frontend/core/meals/hooks/useMealDetail";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import type { PantryMealMatch } from "@/frontend/core/pantry/matching";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { useIntroOnce } from "@/frontend/core/preferences/store/useSeenIntrosStore";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";
import { GeneratingView } from "@/frontend/features/meal-planner/components/GeneratingView";
import { CameraStage, type ReadResult } from "../components/CameraStage";
import { CookStage } from "../components/CookStage";
import { GroceryStage } from "../components/GroceryStage";
import { PlanStage } from "../components/PlanStage";
import { ReviewStage } from "../components/ReviewStage";
import { ScanMealSheet, type OpenedMeal } from "../components/ScanMealSheet";
import { ScanRefIntro } from "../components/ScanRefIntro";
import { StageHeader } from "../components/StageParts";
import { useScanCommit } from "../hooks/useScanCommit";
import { useScanConsent } from "../hooks/useScanConsent";
import { useScanLimit } from "../hooks/useScanLimit";
import { useScanRef } from "../hooks/useScanRef";
import { toFoundItems, useScanSessionStore, type PantryOffer } from "../store/useScanSessionStore";
import type { ScanPlan } from "../utils/buildScanPlan";
import { preparePhoto, type Shot } from "../utils/preparePhoto";
import { isWater } from "../utils/scanPantryChange";

type Stage = "opening" | "camera" | "review" | "cook" | "building" | "plan" | "grocery";
// Where Back goes from each stage; the others leave the screen (a scan
// stays for the day, so leaving loses nothing).
const BACK: Partial<Record<Stage, Stage>> = { cook: "review", building: "review", plan: "review", grocery: "plan" };
const SLIDE_MS = 260;
const NONE: ReadonlySet<string> = new Set();
// "Plan my week" from a scan: built, but "Coming soon" for now, to keep the
// feature simple. true turns it on.
const PLAN_FROM_SCAN: boolean = false;

const BUILD_STEPS = (count: number) => [
  { title: "Reading your list", detail: `Going through ${count} items`, doneDetail: `${count} items, pantry included` },
  { title: "Matching meals to your ref", detail: "Meals that use what you have go first", doneDetail: "Put what you have first" },
  { title: "Filling in the rest", detail: "Keeping the week varied", doneDetail: "Kept the week varied" },
  { title: "Writing your grocery list", detail: "Only what's missing", doneDetail: "Left off what you have" },
];

// "Scan my ref": camera, check the list, then what they can cook (By Pantry's matches)
// or Plan my week (5 days and what to buy; off, see PLAN_FROM_SCAN). The photo is read on
// the server (api/refScans). Today's scan reopens on its list instead of the camera.
export default function ScanRefScreen() {
  const scan = useScanRef();
  const commit = useScanCommit(scan);
  const limit = useScanLimit(() => setAt({ stage: "review", forward: false }));
  const consent = useScanConsent();
  const isPro = useIsPro();
  const reduce = useReduceMotion();
  const [{ stage, forward }, setAt] = useState<{ stage: Stage; forward: boolean }>({ stage: "opening", forward: true });
  // Once, the first time the camera opens (never with Reduce motion): what a
  // scan does, its dot landing as the shutter.
  const introOnce = useIntroOnce("ref-scan");
  const intro = usePageIntro({ enabled: !reduce && stage === "camera" && introOnce.due, onFinish: introOnce.markSeen });
  // The next photo joins the list (the freezer, after the fridge) or starts it.
  const [another, setAnother] = useState(false);
  const [opened, setOpened] = useState<OpenedMeal | null>(null);
  const detail = useMealDetail();
  // The plan as it was built: adding or saving things doesn't reshuffle it.
  const [built, setBuilt] = useState<ScanPlan | null>(null);
  // "+ To buy" on the plan's list: at home, but not enough of it.
  const [need, setNeed] = useState(NONE);
  const [confirming, setConfirming] = useState(false);
  const [keeping, setKeeping] = useState(false);
  const confirmed = useRef(false);

  useEffect(() => {
    const { load } = useScanSessionStore.getState();
    void load().then(() => {
      const resumed = !!useScanSessionStore.getState().day;
      track("scan_opened", { resumed });
      setAt({ stage: resumed ? "review" : "camera", forward: true });
    });
  }, []);

  // However they leave (a swipe back too), Home asks about the pantry, once per
  // list. Nothing new in it: nothing to ask.
  const offer = useRef<PantryOffer | null>(null);
  offer.current = scan.hasList && scan.pantryReady && scan.toPantry.picks.length ? scan.toPantry : null;
  useEffect(() => {
    const { setLeftWith } = useScanSessionStore.getState();
    setLeftWith(null);
    return () => setLeftWith(useScanSessionStore.getState().askedPantry ? null : offer.current);
  }, []);

  const go = (next: Stage) => setAt({ stage: next, forward: true });
  // Opened from a link, there's nothing behind it.
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/home"));
  const back = () => {
    const to = stage === "camera" && scan.hasList ? "review" : BACK[stage];
    if (to) setAt({ stage: to, forward: false });
    else leave();
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  // Fetched as soon as the plan is being built, so the count and list are in.
  const planning = stage === "building" || stage === "plan" || stage === "grocery";
  const scanPlan = stage === "building" ? scan.plan : built;
  const plan = scanPlan?.plan ?? null;
  const allDays = useMemo(() => plan?.days.map((_, i) => i) ?? [], [plan]);
  const grocery = usePlanGroceryList(plan, allDays, planning);
  const change = commit.changeFor(grocery.items, need);
  const buying = new Set(change.toBuy.map((i) => i.id));
  const atHome = grocery.items.filter((i) => !buying.has(i.id) && !isWater(i));

  const keepPlan = async () => {
    if (!plan) return;
    setKeeping(true);
    const kept = await commit.keepPlan(plan, grocery.items, need);
    setKeeping(false);
    // Home, with the toast: the plan and its list are in their own places now.
    if (kept) leave();
  };
  // A whole planned week is Pro, as in the Meal Planner.
  const onKeep = () => {
    if (!isPro) return router.push({ pathname: "/pro", params: { source: "scan_plan" } });
    if (commit.currentPlan) return setConfirming(true);
    void keepPlan();
  };
  const keep = (
    <Button
      label={isPro ? "Keep this plan" : "Keep this plan with Pro"}
      icon={<CalendarCheck color={colors.white} size={18} />}
      loading={keeping}
      disabled={keeping || grocery.loading || !commit.planReady}
      onPress={onKeep}
    />
  );

  // The list is kept as soon as it's back, so leaving meanwhile loses nothing.
  const readPhoto = async (shot: Shot, from: "camera" | "library"): Promise<ReadResult> => {
    const started = Date.now();
    const how = () => ({ plan: limit.tier, seconds: Math.round((Date.now() - started) / 1000) });
    try {
      const result = await readRefPhoto(await preparePhoto(shot));
      if ("denied" in result) {
        limit.deny(result.denied);
        return { kind: "denied" };
      }
      if (!result.items.length) {
        track("scan_failed", { reason: "nothing_found", ...how() });
        return { kind: "nothing" };
      }
      const items = toFoundItems(result.items);
      if (another) scan.addPhoto(items, shot.uri);
      else scan.begin(items, shot.uri);
      track("scan_taken", { from, another, found: items.length, not_sure: items.filter((d) => d.unsure).length, not_in_catalog: items.filter((d) => d.label && !d.names.length).length, unnamed: items.filter((d) => !d.label).length, ...how() });
      return { kind: "found", items };
    } catch {
      track("scan_failed", { reason: "error", ...how() });
      return { kind: "failed" };
    } finally {
      limit.refresh();
    }
  };

  // Each photo is a scan: out of them, the limit says so before the camera.
  const addPhoto = () => {
    if (!limit.check()) return false;
    setAnother(true);
    return true;
  };

  const open = (meal: MealType, match: PantryMealMatch) => {
    track("scan_meal_opened", { tier: match.tier });
    setOpened({ meal, match });
  };
  const cook = () => {
    track("scan_checked", {
      found: scan.foundCount,
      removed: scan.removedCount,
      confirmed: scan.confirmedCount,
      skipped: scan.unsure.length,
      added: scan.added.length,
      basics_removed: scan.basicsRemoved,
    });
    go("cook");
  };
  const planWeek = PLAN_FROM_SCAN ? () => go("building") : undefined;
  const entering = reduce || stage === "opening" || stage === "camera" || stage === "building" ? FadeIn.duration(220) : (forward ? FadeInRight : FadeInLeft).duration(SLIDE_MS);

  return (
    <Screen padded={false} edges={stage === "camera" ? [] : ["top"]} dismissKeyboardOnTap={false}>
      <Animated.View key={stage} entering={entering} style={{ flex: 1 }}>
        {stage === "camera" && (
          <CameraStage
            note={limit.note}
            another={another}
            shutterRef={intro.targetRef}
            shutterShown={intro.landed}
            askCamera={!intro.showing}
            onBeforeShot={(go) => limit.check() && consent.ask(go)}
            onRead={readPhoto}
            onAnother={addPhoto}
            onClose={back}
            onDone={() => go("review")}
          />
        )}
        {stage === "review" && (
          <ReviewStage
            scan={scan}
            commit={commit}
            onBack={back}
            onRescan={() => {
              setAnother(false);
              go("camera");
            }}
            onAnother={() => addPhoto() && go("camera")}
            onCook={cook}
            onPlan={planWeek}
          />
        )}
        {stage === "cook" && <CookStage scan={scan} commit={commit} onBack={back} onPlan={planWeek} onOpen={open} />}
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
                if (scan.plan) {
                  setBuilt(scan.plan);
                  setNeed(NONE);
                  return go("plan");
                }
                showGlobalToast({ message: "Not enough meals use these. Add a few more items.", tone: "error" });
                back();
              }}
            />
          </View>
        )}
        {stage === "plan" && built && <PlanStage scan={scan} scanPlan={built} buyCount={change.toBuy.length} keep={keep} onBack={back} onGrocery={() => go("grocery")} onOpen={open} />}
        {stage === "grocery" && (
          <GroceryStage
            toBuy={change.toBuy}
            atHome={atHome}
            loading={grocery.loading}
            keep={keep}
            onOutOf={(item) => item.ingredientId && setNeed((prev) => new Set(prev).add(item.ingredientId!))}
            onBack={back}
          />
        )}
      </Animated.View>
      {intro.showing && <ScanRefIntro key={intro.run} active={intro.active} targetRef={intro.targetRef} onDone={intro.finish} />}
      <ScanMealSheet
        opened={opened}
        scan={scan}
        commit={commit}
        onClose={() => setOpened(null)}
        onRecipe={(meal) => {
          commit.watch(meal);
          detail.open(meal);
        }}
      />
      <MealDetailSheet meal={detail.meal} loading={detail.loading} onClose={detail.close} pantryIds={scan.matches.coveredIds} />
      <ConfirmSheet
        visible={confirming}
        title="Replace your current plan?"
        body="You can have one plan at a time. This one starts today."
        confirmLabel="Replace"
        cancelLabel="Keep mine"
        tone="primary"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          confirmed.current = true;
          setConfirming(false);
        }}
        onClosed={() => {
          if (confirmed.current) void keepPlan();
          confirmed.current = false;
        }}
      />
      {limit.sheet}
      {consent.sheet}
    </Screen>
  );
}

import { Fragment, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { BlurView } from "expo-blur";
import { Text } from "@/frontend/components/ui/Text";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  FadeIn,
  SlideInLeft,
  SlideInRight,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Archive,
  Bookmark,
  ShieldCheck,
  Store,
  Clock3,
  Flame,
  ChefHat,
  Minus,
  Pencil,
  Plus,
  User2,
  Users,
  Leaf,
  Info,
  ArrowLeft,
  Trash2,
  TrendingDown,
  Check,
  Share2 as ShareIcon,
  CookingPot,
} from "lucide-react-native";
import {
  AppText,
  Button,
  Card,
  Chips,
  Confetti,
  PulsePressable,
  RollingText,
  SegmentedSwitch,
  Spinner,
  showGlobalToast,
  useBurstOnActivate,
} from "@/frontend/components/ui";
import { CookModeHost, type CookModeHandle } from "./CookMode";
import { useCookResume } from "../../store/useCookResume";
import { findStepTimes, splitByTimes } from "../../utils/stepTimers";
import { MealShareCapture } from "./MealShareCard";
import { canShareImages } from "../../nativeFeatures";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { MealInfoPill } from "../MealInfoPill";
import { MacroSection } from "./MacroSection";
import { GoalShare } from "./GoalShare";
import { useNutritionGoals } from "@/frontend/core/preferences/hooks/useNutritionGoals";
import { CreatedBy } from "@/frontend/core/users/components/CreatedBy";
import { LockedMicronutrients, MicronutrientList, hasMicronutrients, type Micronutrients } from "./MicronutrientList";
import { ProBadge } from "@/frontend/core/pro/components/ProBadge";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";
import { RelatedMeals } from "./RelatedMeals";
import { useLiveSaveCount } from "../../hooks/useLiveSaveCount";
import { resolveMealImage } from "../../resolveMealImage";
import { scaleIngredient } from "../../utils/scaleMeal";
import { groupIngredients, PLAIN_WATER } from "../../utils/ingredientOrder";
import { DIETARY_ICONS, capitalize } from "../../utils/dietary";
import type { IngredientType, MealType } from "../../mealTypes";
import { useDaWeekChanges, type DaWeekChange } from "@/frontend/core/prices/hooks/useDaWeekChanges";
import { formatMealPrice } from "@/frontend/core/prices/utils/prices";
import { buildGroceryList } from "@/frontend/core/grocery/utils/buildGroceryList";
import type { PriceInfo, PriceInfoItem } from "./PriceInfoSheet";
import type { EarnProChoice } from "@/frontend/core/pro/components/EarnProSheet";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { findSponsor } from "@/frontend/core/sponsors/sponsors";
import { ReadyMadeCard } from "@/frontend/core/sponsors/components/ReadyMadeCard";

// Small circular icon buttons (back/edit/like) and the servings +/- steppers
// are visually ~32-36px, under the ~44pt minimum recommended touch target —
// this was reported as taps "intermittently" not registering, which is
// exactly what a target that size feels like rather than an actual bug.
// hitSlop extends the tappable area without changing how the button looks.
const ICON_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };
// The servings stepper's top, the same as the Meal Planner's.
const MAX_SERVINGS = 10;

// Roughly the top third of the screen, like the reference design.
export const HERO_HEIGHT = 320;
// How far the rounded details card rides up over the bottom of the photo.
export const CARD_OVERLAP = 24;
// The card's rounded top: its own strip, outside the scroll, so it can hold
// still (round corners over the photo) while the details scroll under it.
const CARD_CAP = 20;
// Start cooking floats this far above the details' bottom edge (just over
// the Save footer), at the content's right edge.
const COOK_FLOAT_BOTTOM = 8;
const COOK_FLOAT_RIGHT = 24;
// Its shadow while floating, gone once it's docked (fading over the last
// this-many points before it locks in). Only for the solid fallback:
// liquid glass brings its own depth.
const COOK_SHADOW_FADE = 24;
// Start cooking floats as clear liquid glass (iOS 26+) with green words, and
// when it lands in its spot it gives a subtle pulse while fading into the
// plain green button. Without liquid glass it floats as frosted white
// (blurred on iOS) with a shadow, and lands the same way.
const LIQUID_GLASS = isLiquidGlassAvailable();
const PILL = { borderRadius: 999 };
const COOK_LAND_FADE_MS = 220;
const COOK_PULSE = 1.04;
const COOK_PULSE_UP_MS = 110;
const COOK_PULSE_DOWN_MS = 200;
// The photo scrolls up with the card until this much of it is off screen,
// then both stop and the card's contents scroll instead.
const PHOTO_SCROLL_AWAY = 0.75;
// Back and photo buttons are visually 44px.
const PHOTO_BUTTON_SIZE = 44;
// After the lock, this much more scrolling hands the photo strip over from
// the pills to the meal name (pills slide up and out, name slides up in).
const TITLE_HANDOFF = 48;
// How far each slides during the handoff.
const HANDOFF_SLIDE = 16;

// Heading over a recipe section's ingredients ("For the sauce").
function IngredientSectionLabel({ children }: { children: string }) {
  return <Text className="mt-3 font-inter-semibold text-body text-ink-subtle">{children}</Text>;
}

type IngredientRowProps = {
  /** Already scaled (see scaleIngredient). */
  ingredient: IngredientType;
  /** Omitted when there's nothing to show in the detail sheet. */
  onPress?: () => void;
  /** % its DA price dropped vs last week (negative); omitted otherwise. */
  dropPct?: number;
  /** From Pantry results only: whether it's in your pantry. Omitted
   *  everywhere else (no chip). */
  have?: boolean;
};

// An ingredient's DA price change vs last week: the mean of its linked DA
// commodities' (e.g. Bangus Large and Medium), same as best value meals.
// Undefined when none of them has a price from a week back.
function ingredientWeekChange(ingredient: IngredientType, changes: Map<string, DaWeekChange> | undefined) {
  const pcts = (ingredient.daPriceSources ?? []).flatMap((d) => {
    const change = d.commodityId ? changes?.get(d.commodityId) : undefined;
    return change ? [change.pctChange] : [];
  });
  return pcts.length > 0 ? pcts.reduce((a, b) => a + b, 0) / pcts.length : undefined;
}

function IngredientRow({ ingredient, onPress: onPressProp, dropPct, have }: IngredientRowProps) {
  const isWater = PLAIN_WATER.test(ingredient.name.trim());
  const onPress = isWater ? undefined : onPressProp;

  const content = (
    <View className="flex-row items-center justify-between">
      <View className="flex-1 flex-row items-center gap-3 pr-2">
        <View className="flex-1 gap-1">
          {/* Quantity right after the name, a size smaller and a weight
              lighter so the name still leads. One Text (not two side by
              side), so a long quantity wraps onto the next line instead of
              squeezing the name out. Plain Text so semibold is the only
              weight (AppText's caption variant would bring its own). */}
          <Text className="font-inter-semibold text-body leading-5 text-ink-subtle">
            {capitalize(ingredient.name)}
            <Text className="font-inter-light text-small text-ink-subtle">{`  (${ingredient.qty})`}</Text>
          </Text>
          {/* From Pantry results: whether you have it. (No Main / Staple
              chip: every ingredient counts toward price and nutrition, so
              the split told the reader nothing.) */}
          {have != null && !isWater && (
            <View className={`flex-row items-center gap-1 self-start rounded-full px-2 py-1 ${have ? "bg-primary" : "bg-accent/10"}`}>
              {have ? <Check color={colors.white} size={11} strokeWidth={3} /> : null}
              <Text className={`font-inter-bold text-sub ${have ? "text-white" : "text-accent"}`}>{have ? "You have it" : "To buy"}</Text>
            </View>
          )}
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        <View className="items-end">
          {/* Every ingredient counts toward the meal's price now, pantry
              included, so every card shows its share. No price (e.g. "to
              taste") shows nothing rather than an N/A. */}
          {!isWater && ingredient.price != null && ingredient.price > 0 && (
            // Plain Text so extrabold isn't fighting the caption variant's regular weight.
            <Text className="font-inter-extrabold text-body leading-5 text-primary">~₱{ingredient.price.toFixed(2)}</Text>
          )}
          {/* Cheaper at DA markets than last week. */}
          {dropPct != null && (
            <View className="mt-1 flex-row items-center gap-0.5 rounded-full bg-trend-down/10 px-1.5 py-0.5">
              <TrendingDown color={colors.trend.down} size={10} strokeWidth={2.5} />
              <Text className="font-inter-bold text-sub text-trend-down">{Math.max(1, Math.round(-dropPct))}%</Text>
            </View>
          )}
        </View>
        {onPress && <ChevronRight color={colors.ink.subtle} size={14} />}
      </View>
    </View>
  );

  // Each ingredient is its own card rather than a row in one bordered
  // table, so the list reads as separate items. Tapping opens
  // IngredientDetailSheet (via MealDetailSheet) instead of expanding here.
  return (
    <Card variant="outlined">{onPress ? <Pressable onPress={onPress}>{content}</Pressable> : content}</Card>
  );
}

type StatCardProps = {
  icon: ReactNode;
  value: string;
  label: string;
  /** Rolls the value when it changes (up when this goes up), e.g. the
   *  calories as servings change. */
  rank?: number;
};

function StatCard({ icon, value, label, rank }: StatCardProps) {
  return (
    <View className="flex-1 items-center gap-1 rounded-2xl border border-ink-emphasis/10 py-3">
      {icon}
      {rank != null ? (
        <RollingText value={value} rank={rank} className="font-inter-bold text-body text-ink" />
      ) : (
        <AppText variant="bodyBold">{value}</AppText>
      )}
      <AppText variant="caption" className="text-sub">
        {label}
      </AppText>
    </View>
  );
}

/** The cups of rice a meal plan counts with a meal, per person. */
export type SideRice = { cups: number; calories: number; carbs: number; price: number };

// "Served with rice": a meal opened from a plan that counts rice with it.
// The meal's own numbers stay the dish's; this card says what the plan adds
// on the side, so its totals make sense (BUG-9).
function SideRiceCard({ rice }: { rice: SideRice }) {
  const cupsLabel = `${rice.cups} ${rice.cups === 1 ? "cup" : "cups"}`;
  return (
    <View className="mt-4 flex-row items-center gap-3 rounded-2xl border border-primary/10 bg-primary/5 px-3.5 py-3">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
        <CookingPot color={colors.primary} size={20} />
      </View>
      <View className="flex-1">
        <Text className="font-inter-semibold text-body text-ink-emphasis">With {cupsLabel} of rice each</Text>
        <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">
          Counted in your plan: {Math.round(rice.calories)} kcal, {Math.round(rice.carbs)} g carbs, ₱{Math.round(rice.price)} per person
        </Text>
      </View>
    </View>
  );
}

type MealDetailContentProps = {
  meal: MealType;
  /** Consumer save state for the footer. `savedServings` is the servings
   *  the meal was saved at: changing the stepper away from it turns Unsave
   *  into "Update Meal". */
  saved?: {
    isSaved: boolean;
    savedServings?: number;
    /** A save/unsave request is in flight: the button shows a spinner and
     *  ignores taps. */
    busy?: boolean;
    onSave: (servings: number) => void;
    onUnsave: () => void;
    onUpdate: (servings: number) => void;
  };
  /** The viewer's own recipe (Profile > Created): a pending/draft recipe
   *  gets "Edit Recipe", a rejected one "Delete Recipe", instead of Save. */
  recipeOwner?: { onEditRecipe: () => void; onDeleteRecipe: () => void };
  /** Servings the stepper starts at (e.g. a saved meal's). Defaults to the
   *  meal's own serving_size. */
  initialServings?: number;
  /** Opened from a meal plan that counts rice with this meal: its cups per
   *  person and what they add (one person). Shows the "Served with rice"
   *  card. */
  sideRice?: SideRice;
  /** A community recipe's "Created by", tapped: open that profile. Without
   *  it, the row shows but doesn't open anything. */
  onPressPoster?: (posterId: string) => void;
  onSelectMeal?: (meal: MealType) => void;
  /** The top-left arrow over the photo. MealDetailSheet steps back through
   *  related meals with it, then closes. Omitted (no arrow) in preview. */
  onBack?: () => void;
  /** "forward" (picked a related meal) slides in from the left; "back"
   *  slides in from the right; "none" (initial open) plays no slide —
   *  the sheet's own slide-up already covers that. Defaults to "none". */
  direction?: "none" | "forward" | "back";
  /** Admin-only — omitted for every consumer-facing usage of this
   *  component, which renders nothing extra when they're absent. */
  onEdit?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
  /** Tapping an ingredient card. Receives the ingredient already scaled to
   *  the current servings. MealDetailSheet opens IngredientDetailSheet. */
  onSelectIngredient?: (ingredient: IngredientType) => void;
  /** Tapping the price or the totals under the ingredient list, with
   *  the prices at the servings shown. MealDetailSheet opens PriceInfoSheet.
   *  Omitted (nothing tappable) in preview. */
  onOpenPriceInfo?: (info: PriceInfo) => void;
  /** A free user tapping locked micronutrients (they're Pro): open the
   *  upsell. MealDetailSheet shows the full Pro page. */
  onLockedPro?: () => void;
  /** Straight to the Pro page (e.g. from cook mode's own feature sheet). */
  onOpenProPage?: () => void;
  /** A free-Pro reward picked in cook mode's feature sheet, once cook mode
   *  has closed (MealDetailSheet closes too, then opens it). */
  onEarnPro?: (choice: EarnProChoice) => void;
  /** Embedded preview (Add a Recipe's Preview step): no own ScrollView
   *  (it sits inside the form's), no Save footer, no related meals. The
   *  rest (servings, tappable ingredients) works as normal. */
  preview?: boolean;
  /** Opened from Pantry results: the pantry's ingredient ids, so each
   *  ingredient shows "You have it" / "To buy" and a count heads the list.
   *  Omitted everywhere else. */
  pantryIds?: Set<string>;
  /** Admin review of a user-submitted recipe (Review Recipes): the footer
   *  shows Reject / Approve instead of Save, and consumer-only parts are
   *  hidden, same as the other admin actions. */
  review?: { onApprove: () => void; onReject: () => void; busy?: boolean };
};

// Title ending in an orange dot ("Nutrition.", "Chicken Adobo."), like the
// show reel: the meal name and each section header.
function SectionTitle({ children }: { children: string }) {
  return (
    <AppText variant="sectionTitle" dot>
      {children}
    </AppText>
  );
}

type ConsumerFooterProps = Pick<MealDetailContentProps, "meal" | "saved" | "recipeOwner"> & { servings: number };

// Which one button the footer shows, in priority order: own recipe still in
// review / rejected, then saved (Unsave, or Update Meal once the servings
// changed), then Save.
function ConsumerFooter({ meal, servings, saved, recipeOwner }: ConsumerFooterProps) {
  const reduceMotion = useReduceMotion();
  // Confetti when a save lands: once the spinner finishes, not on the
  // optimistic flip (and never for a save that failed and reverted).
  // MealDetailSheet keys the content by meal id, so opening an
  // already-saved related meal doesn't fire it.
  const saveBurstId = useBurstOnActivate(!!saved?.isSaved && !saved.busy);

  if (recipeOwner && (meal.status === "pending" || meal.status === "draft")) {
    return (
      <Button
        label="Edit Recipe"
        icon={<Pencil color={colors.white} size={15} />}
        iconPosition="right"
        onPress={recipeOwner.onEditRecipe}
      />
    );
  }
  if (recipeOwner && meal.status === "rejected") {
    return (
      <Pressable
        onPress={recipeOwner.onDeleteRecipe}
        className="flex-row items-center justify-center gap-2 rounded-xl border border-like py-3.5"
      >
        <Trash2 color={colors.like} size={15} />
        <AppText variant="title" className="text-like">
          Delete Recipe
        </AppText>
      </Pressable>
    );
  }
  if (!saved) return null;

  const servingsChanged = saved.isSaved && saved.savedServings != null && servings !== saved.savedServings;
  if (servingsChanged) {
    return (
      <Button
        label="Update Meal"
        variant="tinted"
        icon={<Bookmark color={colors.primary} size={16} fill={colors.primary} />}
        iconPosition="right"
        onPress={() => saved.onUpdate(servings)}
      />
    );
  }
  return (
    <View>
      <Confetti burstId={saveBurstId} direction="up" />
      {/* Save is the CTA (solid); once saved it turns into a quiet outline
          "Saved" state, which unsaves on tap (with an Undo toast, see
          announceRemoved). A solid "Unsave" used to read as the main action. */}
      <Button
        label={saved.isSaved ? "Saved" : "Save Meal"}
        variant={saved.isSaved ? "outline" : "primary"}
        icon={<Bookmark color={saved.isSaved ? colors.primary : colors.white} size={16} fill={saved.isSaved ? colors.primary : "none"} />}
        iconPosition="right"
        loading={saved.busy}
        // Reduce motion: the twirling spiral instead of the wave.
        loader={reduceMotion ? "spiral" : "wave"}
        // Its own save confetti (above) covers it; unsaving shouldn't burst.
        celebrate={false}
        accessibilityHint={saved.isSaved ? "Removes it from your saved meals" : undefined}
        // Not `disabled`: that dims the button, but it's still the live state.
        onPress={() => {
          if (saved.busy) return;
          if (saved.isSaved) saved.onUnsave();
          else saved.onSave(servings);
        }}
      />
    </View>
  );
}

// The scrollable body rendered inside a full-screen BottomSheet (see
// MealDetailSheet): the photo at the very top, under the status bar, with a
// rounded white card holding the details riding up over its bottom edge.
// Servings scaling is pure math; no rice add-on / pantry-match / price-drop tracking (those need
// data this app doesn't have).
export function MealDetailContent({
  meal,
  saved,
  recipeOwner,
  initialServings,
  sideRice,
  onPressPoster,
  onSelectMeal,
  onBack,
  direction = "none",
  onEdit,
  onArchive,
  onDelete,
  onSelectIngredient,
  onOpenPriceInfo,
  onLockedPro,
  onOpenProPage,
  onEarnPro,
  preview = false,
  review,
  pantryIds,
}: MealDetailContentProps) {
  // Any admin context (manage or review): no consumer-only Save / related
  // meals / Published chip.
  const isAdmin = !!(onEdit || onArchive || onDelete || review);
  // Full screen puts the photo under the status bar, so the buttons on it
  // drop below that. The embedded preview isn't full screen.
  const insets = useSafeAreaInsets();
  const photoButtonsTop = preview ? 16 : insets.top + 8;
  // How far the photo scrolls before stopping: 3/4 of it, but never so far
  // the card's top would slide under the back/like buttons (on notched
  // phones that wins, so a bit less of the photo scrolls away).
  const cardRest = HERO_HEIGHT - CARD_OVERLAP;
  const photoStop = Math.min(HERO_HEIGHT * PHOTO_SCROLL_AWAY, cardRest - (photoButtonsTop + PHOTO_BUTTON_SIZE + 8));
  // Where the card's top ends up once stopped.
  const cardPinTop = cardRest - photoStop;
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // The photo and the card's cap: follow the scroll 1:1 up to photoStop,
  // then hold. Not clamped at 0, so a pull-down bounce drags them along.
  // 0 -> 1 over the TITLE_HANDOFF px of scrolling after the lock.
  const handoff = useDerivedValue(() =>
    Math.min(1, Math.max(0, (scrollY.value - photoStop) / TITLE_HANDOFF)),
  );
  const pillsStyle = useAnimatedStyle(() => ({
    opacity: 1 - handoff.value,
    transform: [{ translateY: -HANDOFF_SLIDE * handoff.value }],
  }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: handoff.value,
    transform: [{ translateY: HANDOFF_SLIDE * (1 - handoff.value) }],
  }));
  // Darkens the photo strip a little so the white name reads on any photo.
  const scrimStyle = useAnimatedStyle(() => ({ opacity: 0.5 * handoff.value }));
  // The name fits between the back button and the right-hand buttons
  // (whose width varies: save count, Edit, Published), never under them.
  const [rightButtonsWidth, setRightButtonsWidth] = useState(PHOTO_BUTTON_SIZE);
  // The back button's pill: wider on a community recipe, which carries its
  // "Created by" in the same pill. Measured, so the pinned name clears it.
  const [backWidth, setBackWidth] = useState(PHOTO_BUTTON_SIZE);
  const { width: screenWidth } = useWindowDimensions();
  const titleLeft = 16 + (onBack ? backWidth + 12 : 0);
  const titleRight = 16 + rightButtonsWidth + 12;

  const pinnedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(scrollY.value, photoStop) }],
  }));
  // Start cooking: floats at the bottom right of the details until its own
  // spot in the Steps header scrolls up to it, then locks into that spot
  // and rides along with the page (scrolling back down lifts it off again).
  // One button drawn over the scroll area, placed on the UI thread from the
  // scroll; the Steps header keeps an invisible copy to hold its place.
  const floatingCook = !preview && !!meal.procedure && meal.procedure.length > 0;
  const stepsTop = useSharedValue(-1);
  const cookSpotTop = useSharedValue(0);
  const cookHeight = useSharedValue(0);
  const scrollAreaHeight = useSharedValue(0);
  // How far above its spot it floats (0 once landed), both in the scroll
  // area's own coordinates.
  const cookAbove = useDerivedValue(() => {
    const spot = photoStop + stepsTop.value + cookSpotTop.value - scrollY.value;
    const floating = scrollAreaHeight.value - COOK_FLOAT_BOTTOM - cookHeight.value;
    return { y: Math.min(floating, spot), gap: Math.max(0, spot - floating) };
  });
  // 0: glass, floating. 1: the plain green button, landed.
  const cookSolid = useSharedValue(0);
  const cookPulse = useSharedValue(1);
  const reduceMotion = useReduceMotion();
  useAnimatedReaction(
    () => cookAbove.value.gap <= 0.5 && stepsTop.value >= 0 && scrollAreaHeight.value > 0,
    (landed, was) => {
      if (landed === was) return;
      cookSolid.value = withTiming(landed ? 1 : 0, { duration: COOK_LAND_FADE_MS, easing: Easing.inOut(Easing.cubic) });
      if (landed && was != null && !reduceMotion) {
        cookPulse.value = withSequence(
          withTiming(COOK_PULSE, { duration: COOK_PULSE_UP_MS, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: COOK_PULSE_DOWN_MS, easing: Easing.inOut(Easing.quad) }),
        );
      }
    },
    [reduceMotion],
  );
  const cookFloatStyle = useAnimatedStyle(() => {
    const lift = Math.min(1, Math.max(0, cookAbove.value.gap / COOK_SHADOW_FADE));
    return {
      opacity: stepsTop.value < 0 || scrollAreaHeight.value === 0 ? 0 : 1,
      transform: [{ translateY: cookAbove.value.y }, { scale: cookPulse.value }],
      shadowOpacity: LIQUID_GLASS ? 0 : 0.18 * lift,
      elevation: LIQUID_GLASS ? 0 : 6 * lift,
    };
  });
  // The green face (fill, white words) over the glass one (green words).
  const cookSolidStyle = useAnimatedStyle(() => ({ opacity: cookSolid.value }));
  const cookGlassWordsStyle = useAnimatedStyle(() => ({ opacity: 1 - cookSolid.value }));
  const [servings, setServings] = useState(initialServings ?? meal.serving_size ?? 1);
  // Cook mode over the page, and the share card being captured.
  // Cook mode keeps its own open state (CookModeHost), so Start cooking
  // doesn't re-render this whole page before it can slide up.
  const cookMode = useRef<CookModeHandle>(null);
  // A tapped timer notification for this meal opens cook mode on its step
  // (useCookResume), once the steps are here to cook from.
  const canCook = !preview && !!meal.procedure && meal.procedure.length > 0;
  const cookKey = meal.id ?? meal.name;
  const resumeStep = useCookResume((s) => (s.pending?.mealKey === cookKey ? s.pending.step : null));
  useEffect(() => {
    if (!canCook) return;
    return useCookResume.getState().registerDetails(cookKey);
  }, [canCook, cookKey]);
  useEffect(() => {
    if (!canCook || resumeStep == null) return;
    useCookResume.getState().take();
    cookMode.current?.open(Math.min(resumeStep, (meal.procedure?.length ?? 1) - 1));
  }, [canCook, resumeStep]);
  const [sharing, setSharing] = useState(false);
  const canShare = canShareImages && !preview && !isAdmin && meal.status !== "pending" && meal.status !== "rejected" && meal.status !== "draft";
  // The photo's bookmark: the same save as the footer button, wherever it
  // shows Save (not admin, not an unpublished own recipe).
  const canSave = !!saved && !isAdmin && (!recipeOwner || meal.status === "approved");
  // From the live catalog: `meal` is a snapshot from when it opened.
  const saveCount = useLiveSaveCount(meal);
  const toggleSave = () => {
    if (!saved || saved.busy) return;
    if (saved.isSaved) saved.onUnsave();
    else saved.onSave(servings);
  };
  // DA week-over-week changes for every ingredient's linked commodities, for
  // the "price went down" indicator on the ingredient rows.
  const daCommodityIds = useMemo(
    () => (meal.ingredients ?? []).flatMap((it) => (it.daPriceSources ?? []).flatMap((d) => (d.commodityId ? [d.commodityId] : []))),
    [meal.ingredients],
  );
  const weekChanges = useDaWeekChanges(daCommodityIds);

  const scale = servings / (meal.serving_size ?? 1);
  // Cook mode's list, at the servings picked here.
  const cookIngredients = useMemo(() => (meal.ingredients ?? []).map((it) => scaleIngredient(it, scale)), [meal.ingredients, scale]);
  const displayCalories = Math.round(meal.calories * scale);
  const displayProtein = Number((meal.protein * scale).toFixed(1));
  const displayCarbs = Number((meal.carbs * scale).toFixed(1));
  const displayFats = Number((meal.fats * scale).toFixed(1));
  // Micronutrients per serving: the ingredients' own (quantity-based)
  // values summed, divided by the recipe's servings. Per serving rather than
  // the shown total, since "% of daily value" only means something for one
  // person's plate; so it doesn't change with the servings stepper.
  const [showMicros, setShowMicros] = useState(false);
  const isPro = useIsPro();
  const isAdminUser = useAuth().isAdmin;
  // A meal prep partner's ready-made version, under the ingredients. Not in
  // the recipe preview or the admin tools (manage / review).
  const readyMade = useMemo(
    () => (preview || isAdmin ? null : findSponsor("ready_made", meal.ingredients, { now: new Date(), isPro, isAdmin: isAdminUser })),
    [preview, isAdmin, meal.ingredients, isPro, isAdminUser],
  );
  // Pro: one serving against the daily nutrition goals (Settings).
  const nutritionGoals = useNutritionGoals();
  const recipeServings = meal.serving_size ?? 1;
  // Water is left out on both sides: no micronutrients to sum or be missing.
  const nonWater = (meal.ingredients ?? []).filter((it) => !PLAIN_WATER.test(it.name.trim()));
  const microIngredients = nonWater.filter(hasMicronutrients);
  const microPerServing = (key: keyof Micronutrients) =>
    microIngredients.some((it) => it[key] != null)
      ? microIngredients.reduce((sum, it) => sum + (it[key] ?? 0), 0) / (meal.serving_size ?? 1)
      : undefined;
  const mealMicros: Micronutrients = { fiber: microPerServing("fiber"), sugar: microPerServing("sugar"), sodium: microPerServing("sodium") };
  const totalIngredients = nonWater.length;

  // "Per serving" view of the Nutrition card: the same batch (ingredients,
  // price and servings stay as they are) with its nutrition split across
  // the servings, as a guide to one plate. Not the same as setting servings
  // to 1, which would also shrink the ingredients. Only offered for more
  // than one serving, since otherwise both views are identical.
  const [perServingView, setPerServingView] = useState(false);
  const showPerServing = perServingView && servings > 1;
  // A quick pop on the donut + legend (and the micronutrients, when open)
  // when the view switches, so the eye
  // catches that the numbers changed. Skipped on first render.
  const macroPulse = useSharedValue(1);
  const pulseReady = useRef(false);
  useEffect(() => {
    if (!pulseReady.current) {
      pulseReady.current = true;
      return;
    }
    macroPulse.value = withSequence(withTiming(1.06, { duration: 110 }), withSpring(1, { damping: 7, stiffness: 220, mass: 0.6 }));
  }, [showPerServing]);
  const macroPulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: macroPulse.value }] }));
  const nutritionDivisor = showPerServing ? servings : 1;
  const shownCalories = Math.round(displayCalories / nutritionDivisor);
  const shownProtein = Number((displayProtein / nutritionDivisor).toFixed(1));
  const shownCarbs = Number((displayCarbs / nutritionDivisor).toFixed(1));
  const shownFats = Number((displayFats / nutritionDivisor).toFixed(1));
  // Micros: amounts follow the view (whole batch or one serving), but the
  // % daily value always measures one serving, since a daily value is about
  // one person's day.
  const shownMicros: Micronutrients = showPerServing
    ? mealMicros
    : {
        fiber: mealMicros.fiber != null ? mealMicros.fiber * servings : undefined,
        sugar: mealMicros.sugar != null ? mealMicros.sugar * servings : undefined,
        sodium: mealMicros.sodium != null ? mealMicros.sodium * servings : undefined,
      };
  const displayPrice = Number((Number(meal.price) * scale).toFixed(2));
  const displayBufferPrice = meal.buffer_price
    ? Number((meal.buffer_price * scale).toFixed(2))
    : null;

  const isFastFood = meal.category === "fast_food";

  // The dish as one grocery list: each ingredient's whole packs, as the
  // grocery list prices them. `leftover` is what those packs cost beyond
  // the share this dish uses, so price + leftover is the bill when starting
  // from an empty pantry. Fast food has no ingredients (empty list).
  const groceryItems = useMemo(
    () => buildGroceryList([{ category: meal.category, ingredients: cookIngredients }]),
    [meal.category, cookIngredients],
  );
  // The bill the price sheet itemises, each line rounded to the peso so the
  // lines add up to the total shown. The total is that sum, and `leftover`
  // the part of it beyond the meal's own price, so the box, the sheet's
  // prices and its itemised bill all agree.
  const billItems = useMemo<PriceInfoItem[]>(
    () =>
      groceryItems
        .filter((item) => item.price > 0)
        .map((item) => ({
          name: item.name,
          buy: item.buy,
          price: Math.round(item.price),
          usedPrice: item.usedPrice,
          estimate: item.estimate,
        }))
        .sort((a, b) => b.price - a.price),
    [groceryItems],
  );
  const billTotal = billItems.reduce((sum, item) => sum + item.price, 0);
  const leftover = Math.max(0, Math.round((billTotal - displayPrice) * 100) / 100);
  const priceInfo: PriceInfo = { cook: displayPrice, cookBuffer: displayBufferPrice, leftover, items: billItems };
  // Only worth explaining when the packs cost noticeably more than the dish.
  const showEmptyPantry = !isFastFood && leftover >= 1;
  const openPriceInfo = onOpenPriceInfo && !isFastFood ? () => onOpenPriceInfo(priceInfo) : undefined;

  const heroPhoto = (
    <View style={{ height: HERO_HEIGHT }}>
      <Image source={resolveMealImage(meal)} style={{ width: "100%", height: HERO_HEIGHT }} contentFit="cover" />
      <Animated.View pointerEvents="none" className="absolute inset-0 bg-ink-emphasis" style={scrimStyle} />

      {/* Diet tags and the nutrition pills sit on the bottom of the photo,
          just above where the details card overlaps it. Once the card locks,
          they slide up and out to make way for the meal name. */}
      <Animated.View
        className="absolute left-4 right-4 flex-row flex-wrap items-center gap-1.5"
        style={[{ bottom: CARD_OVERLAP + 12 }, pillsStyle]}
      >
        {meal.dietary_tags?.map((tag) => {
          const Icon = DIETARY_ICONS[tag] ?? Leaf;
          return (
            <View key={tag} className="flex-row items-center gap-1 rounded-full bg-white/90 px-2 py-2">
              <Icon color={colors.primary} size={11} />
              <Text className="font-inter-medium text-caption text-primary">{capitalize(tag)}</Text>
            </View>
          );
        })}
        {/* One serving's pill: the recipe as written, so the servings
            stepper never changes it. */}
        <MealInfoPill
          meal={{
            calories: meal.calories,
            protein: meal.protein,
            carbs: meal.carbs,
            fats: meal.fats,
            total_time: meal.total_time,
            serving_size: recipeServings,
          }}
        />
      </Animated.View>
    </View>
  );

  const topBar = (
    <>
      {/* Top bar over the photo: back on the left; Published / Edit /
          bookmark on the right. */}
      {onBack && (
        <View className="absolute left-4" style={{ top: photoButtonsTop }}>
          {/* One pill: back, and on a community recipe who made it (tap the
              name for their profile). Never wider than the space left of the
              right-hand buttons. */}
          <View
            onLayout={(e) => setBackWidth(e.nativeEvent.layout.width)}
            className="h-11 flex-row items-center rounded-full bg-ink-emphasis/40"
            style={{ maxWidth: screenWidth - 32 - rightButtonsWidth - 12 }}
          >
            <Pressable onPress={onBack} hitSlop={ICON_HIT_SLOP} accessibilityLabel="Back" className="h-11 w-11 items-center justify-center">
              <ArrowLeft color={colors.white} size={22} />
            </Pressable>
            {!!meal.poster_id && (
              <View className="min-w-0 shrink pr-4">
                <CreatedBy posterId={meal.poster_id} compact onPress={onPressPoster ? () => onPressPoster(meal.poster_id!) : undefined} />
              </View>
            )}
          </View>
        </View>
      )}

      <View
        className="absolute right-4 flex-row items-center gap-2"
        style={{ top: photoButtonsTop }}
        onLayout={(e) => setRightButtonsWidth(e.nativeEvent.layout.width)}
      >
        {/* Only on the viewer's own recipe: every catalog meal is
            approved, so on anything else the chip says nothing. Never in
            admin context, where Edit sits here instead. */}
        {meal.status === "approved" && recipeOwner && !isAdmin && (
          <Chips label="Published" icon={<ShieldCheck color={colors.white} size={10} strokeWidth={2} />} />
        )}

        {onEdit && (
          <Pressable
            onPress={onEdit}
            hitSlop={ICON_HIT_SLOP}
            className="h-11 w-11 items-center justify-center rounded-full bg-ink-emphasis/40"
          >
            <Pencil color={colors.white} size={18} />
          </Pressable>
        )}

        {canShare && (
          <Pressable
            onPress={() => setSharing(true)}
            disabled={sharing}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={`Share ${meal.name}`}
            className="h-11 w-11 items-center justify-center rounded-full bg-ink-emphasis/40"
          >
            {sharing ? <Spinner variant="spiral" size={18} color={colors.white} /> : <ShareIcon color={colors.white} size={18} />}
          </Pressable>
        )}

        {/* Bookmark (same save as the footer button) with how many people
            saved it, once anyone has. Read-only where there's no Save. */}
        {(canSave || saveCount > 0) && (
          <Pressable
            onPress={toggleSave}
            disabled={!canSave}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole={canSave ? "button" : undefined}
            accessibilityLabel={
              canSave ? `${saved?.isSaved ? "Unsave" : "Save"} meal, saved by ${saveCount}` : `Saved by ${saveCount}`
            }
            className={`h-11 min-w-11 flex-row items-center justify-center gap-1.5 rounded-full ${
              saveCount > 0 ? "px-3" : ""
            } ${saved?.isSaved && canSave ? "bg-primary" : "bg-ink-emphasis/40"}`}
          >
            <Bookmark color={colors.white} size={18} fill={saved?.isSaved && canSave ? colors.white : "none"} />
            {saveCount > 0 && <Text className="font-inter-semibold text-body text-white">{saveCount}</Text>}
          </Pressable>
        )}
      </View>
    </>
  );

  const startCookingButton = (
    <Pressable
      onPress={() => cookMode.current?.open()}
      accessibilityRole="button"
      className="flex-row items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 active:opacity-80"
    >
      <ChefHat color={colors.white} size={14} />
      <Text className="font-inter-semibold text-small text-white">Start cooking</Text>
    </Pressable>
  );
  // The floating one: the same size as the plain button (so it lands in its
  // spot exactly), two faces cross-fading over the glass, which stays fully
  // opaque underneath (liquid glass renders badly at partial opacity).
  const floatingStartCooking = (
    <Pressable
      onPress={() => cookMode.current?.open()}
      accessibilityRole="button"
      accessibilityLabel="Start cooking"
      className="flex-row items-center gap-1.5 rounded-full px-3.5 py-2 active:opacity-80"
    >
      {LIQUID_GLASS ? (
        // Clear: the page shows through. Interactive: it flexes under the finger.
        <GlassView glassEffectStyle="clear" isInteractive style={[StyleSheet.absoluteFill, PILL]} />
      ) : Platform.OS === "ios" ? (
        <BlurView intensity={30} tint="light" pointerEvents="none" style={[StyleSheet.absoluteFill, PILL, { overflow: "hidden" }]} />
      ) : (
        <View pointerEvents="none" className="absolute inset-0 rounded-full border border-primary/20 bg-white" />
      )}
      <Animated.View pointerEvents="none" className="absolute inset-0 rounded-full bg-primary" style={cookSolidStyle} />
      {/* Green words on the glass; white ones on the green face. */}
      <Animated.View pointerEvents="none" className="absolute inset-0 flex-row items-center justify-center gap-1.5" style={cookGlassWordsStyle}>
        <ChefHat color={colors.primary} size={14} />
        <Text className="font-inter-semibold text-small text-primary">Start cooking</Text>
      </Animated.View>
      <Animated.View className="flex-row items-center gap-1.5" style={cookSolidStyle}>
        <ChefHat color={colors.white} size={14} />
        <Text className="font-inter-semibold text-small text-white">Start cooking</Text>
      </Animated.View>
    </Pressable>
  );

  // Meal name through the steps: the rounded details card's contents.
  const cardBody = (
    <>
      {/* A community recipe without a back button (no top bar pill to carry
          it): who made it, above its name. */}
      {!!meal.poster_id && !onBack && (
        <View className="mb-3">
          <CreatedBy
            posterId={meal.poster_id}
            tone="page"
            onPress={onPressPoster ? () => onPressPoster(meal.poster_id!) : undefined}
          />
        </View>
      )}
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-3">
          <SectionTitle>{meal.name}</SectionTitle>

          <View className="mt-1.5 flex-row items-center gap-1.5 self-start">
            {!isFastFood ? (
              <>
                <PulsePressable
                  onPress={() => setServings((s) => Math.max(1, s - 1))}
                  hitSlop={ICON_HIT_SLOP}
                  className="h-8 w-8 items-center justify-center rounded-full border border-ink-emphasis/15"
                >
                  <Minus color={colors.ink.subtle} size={10} />
                </PulsePressable>
                <View
                  className="flex-row items-center justify-center gap-1 rounded-full border border-primary/20 bg-primary/10 py-2"
                  style={{ width: 120 }}
                >
                  {servings > 1 ? (
                    <Users color={colors.primary} size={12} />
                  ) : (
                    <User2 color={colors.primary} size={12} />
                  )}
                  {/* Rolls up as servings go up, down as they go down. */}
                  <RollingText
                    value={servings > 1 ? `${servings} Servings` : "Single Serve"}
                    rank={servings}
                    className="font-inter-medium text-caption text-primary"
                  />
                </View>
                <PulsePressable
                  onPress={() => setServings((s) => Math.min(MAX_SERVINGS, s + 1))}
                  hitSlop={ICON_HIT_SLOP}
                  className="h-8 w-8 items-center justify-center rounded-full border border-ink-emphasis/15"
                >
                  <Plus color={colors.ink.subtle} size={10} />
                </PulsePressable>
              </>
            ) : (
              <>
                <View className="flex-row items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-1">
                  <User2 color={colors.primary} size={12} />
                  <Text className="font-inter-medium text-sub text-primary">
                    Single Serve
                  </Text>
                </View>
                {meal.restaurant && (
                  <Chips
                    label={meal.restaurant}
                    icon={
                      <Store
                        color={colors.white}
                        size={10}
                        strokeWidth={2}
                      />
                    }
                    bgClassName="bg-accent"
                  />
                )}
              </>
            )}
          </View>
        </View>

        {/* Tapping it explains the price (PriceInfoSheet). */}
        <Pressable
          onPress={openPriceInfo}
          disabled={!openPriceInfo}
          hitSlop={ICON_HIT_SLOP}
          accessibilityRole={openPriceInfo ? "button" : undefined}
          accessibilityHint={openPriceInfo ? "Explains how this price is worked out" : undefined}
          className="items-end"
        >
          {/* Extra bold, like the ingredient prices. Rolls with the servings
              (up as they go up), so the scaling reads as alive. */}
          <RollingText
            value={formatMealPrice(displayPrice, displayBufferPrice)}
            rank={servings}
            className="font-inter-extrabold text-subheading text-primary"
          />
          <View className="flex-row items-center gap-1">
            <AppText
              variant="caption"
              className="font-inter-light"
              style={{ fontSize: 13 }}
            >
              {/* Same label for restaurant and recipe prices; the price sheet
                  explains what a recipe's covers. */}
              Estimated Price
            </AppText>
            {openPriceInfo && <Info color={colors.ink.subtle} size={12} />}
          </View>
        </Pressable>
      </View>


      <AppText variant="caption" className="mt-3 leading-5">
        {meal.description}
      </AppText>

      <View className="mt-4 flex-row gap-2">
        {!isFastFood && meal.prep_time != null && (
          <StatCard
            icon={<Clock3 color={colors.primary} size={18} />}
            value={`${meal.prep_time} min`}
            label="Prep time"
          />
        )}
        <StatCard
          icon={<Flame color={colors.like} size={18} />}
          value={`${displayCalories}`}
          rank={servings}
          label="Calories"
        />
        {meal.difficulty && (
          <StatCard
            icon={<ChefHat color={colors.primary} size={18} />}
            value={capitalize(meal.difficulty)}
            label="Difficulty"
          />
        )}
      </View>

      {sideRice && sideRice.cups > 0 && <SideRiceCard rice={sideRice} />}

      <View className="mt-5">
        <View className="flex-row items-center justify-between">
          <SectionTitle>Nutrition</SectionTitle>
          {servings > 1 && (
            <SegmentedSwitch
              options={[
                { value: "all", label: `All ${servings}` },
                { value: "perServing", label: "Per serving" },
              ]}
              value={perServingView ? "perServing" : "all"}
              onChange={(v) => setPerServingView(v === "perServing")}
            />
          )}
        </View>
        <View className="mt-2 rounded-2xl border border-ink-emphasis/10 p-3">
          <Animated.View style={macroPulseStyle}>
            <MacroSection calories={shownCalories} protein={shownProtein} carbs={shownCarbs} fats={shownFats} />
          </Animated.View>
          {nutritionGoals && (
            <GoalShare
              goals={nutritionGoals}
              perServing={{
                calories: meal.calories / recipeServings,
                protein: meal.protein / recipeServings,
                carbs: meal.carbs / recipeServings,
                fats: meal.fats / recipeServings,
              }}
            />
          )}
          {/* Optional micronutrients, tucked under the macros. Hidden
              entirely when no ingredient has micronutrient data. */}
          {hasMicronutrients(mealMicros) && (
            <>
              <Pressable
                onPress={() => setShowMicros((v) => !v)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityState={{ expanded: showMicros }}
                className="mt-3 flex-row items-center justify-center gap-1 border-t border-ink-emphasis/10 pt-3"
              >
                <Text className="font-inter-semibold text-body text-primary">
                  {showMicros ? "Hide micronutrients" : "Show micronutrients"}
                </Text>
                {!isPro && <ProBadge />}
                {showMicros ? <ChevronUp color={colors.primary} size={16} /> : <ChevronDown color={colors.primary} size={16} />}
              </Pressable>
              {showMicros && (
                <Animated.View entering={FadeIn.duration(200)} className="mt-3 px-1">
                  {!isPro ? (
                    // Pro: the rows as a preview, numbers hidden.
                    <LockedMicronutrients values={mealMicros} onUnlock={onLockedPro} />
                  ) : (
                    // Same pop as the donut when All / Per serving switches.
                    <Animated.View style={macroPulseStyle}>
                      <Text className="mb-3 font-inter-regular text-small text-ink-subtle">
                        {showPerServing || servings === 1 ? "% of daily value, per serving." : `Totals for ${servings} servings.`}
                        {microIngredients.length < totalIngredients
                          ? ` From ${microIngredients.length} of ${totalIngredients} ingredients.`
                          : ""}
                      </Text>
                      <MicronutrientList
                        values={shownMicros}
                        shareOf={mealMicros}
                        shareNote={showPerServing || servings === 1 ? undefined : "per serving"}
                      />
                    </Animated.View>
                  )}
                </Animated.View>
              )}
            </>
          )}
        </View>
      </View>

      {meal.ingredients && meal.ingredients.length > 0 && (
        <View className="mt-5">
          <View className="flex-row items-center justify-between">
            <SectionTitle>Ingredients</SectionTitle>
            {pantryIds && (() => {
              const counted = meal.ingredients.filter((it) => it.ingredientId && !PLAIN_WATER.test(it.name.trim()));
              const owned = counted.filter((it) => pantryIds.has(it.ingredientId!)).length;
              return (
                <Text className="font-inter-semibold text-small text-ink-subtle">
                  You have <Text className="font-inter-bold text-primary">{owned}</Text> of {counted.length}
                </Text>
              );
            })()}
          </View>

          <View className="mt-2 gap-2">
            {groupIngredients(meal.ingredients).map((group) => (
              <Fragment key={group.section ?? ""}>
                {group.section && <IngredientSectionLabel>{group.section}</IngredientSectionLabel>}
                {group.items.map((ingredient, i) => {
                  const scaled = scaleIngredient(ingredient, scale);
                  const change = ingredientWeekChange(ingredient, weekChanges.data);
                  return (
                    <IngredientRow
                      key={i}
                      ingredient={scaled}
                      dropPct={change != null && change < 0 ? change : undefined}
                      have={pantryIds && ingredient.ingredientId ? pantryIds.has(ingredient.ingredientId) : undefined}
                      // Every ingredient has a sheet to show (at minimum its
                      // price source), so every card is tappable.
                      onPress={onSelectIngredient ? () => onSelectIngredient(scaled) : undefined}
                    />
                  );
                })}
              </Fragment>
            ))}
          </View>

          {/* Receipt-style totals under the list: the dish's price vs buying
              every pack new, and why the two differ. Kept out of the hero so
              the header shows one price. Tapping it opens PriceInfoSheet. */}
          {showEmptyPantry && (
            <Pressable
              onPress={openPriceInfo}
              disabled={!openPriceInfo}
              accessibilityRole={openPriceInfo ? "button" : undefined}
              accessibilityHint={openPriceInfo ? "Explains how this price is worked out" : undefined}
              className="mt-3 gap-1 rounded-xl bg-notice-positive-bg px-3 py-3 active:opacity-80"
            >
              <View className="flex-row items-center justify-between gap-3">
                <Text className="font-inter-regular text-small text-ink">Estimated price</Text>
                <Text className="font-inter-bold text-small text-primary">
                  {formatMealPrice(displayPrice, displayBufferPrice)}
                </Text>
              </View>
              <View className="flex-row items-center justify-between gap-3">
                <Text className="font-inter-regular text-small text-ink">Starting from an empty kitchen</Text>
                <Text className="font-inter-bold text-small text-ink-emphasis">
                  {formatMealPrice(displayPrice + leftover, displayBufferPrice ? displayBufferPrice + leftover : null)}
                </Text>
              </View>
              {/* A link, not a button: findable (icon, body size, brand
                  color) without competing with the screen's real actions.
                  Nothing to open in preview, so no link there. */}
              {openPriceInfo && (
                <View className="mt-2 min-h-11 flex-row items-center gap-1.5 border-t border-ink-emphasis/10 pt-3 pb-1">
                  <Info color={colors.primary} size={14} />
                  <Text className="flex-1 font-inter-semibold text-body text-primary">How'd we get this price?</Text>
                  <ChevronRight color={colors.primary} size={14} />
                </View>
              )}
            </Pressable>
          )}
          {readyMade && <ReadyMadeCard match={readyMade} />}
        </View>
      )}

      {meal.procedure && meal.procedure.length > 0 && (
        <View
          className="mt-5"
          onLayout={floatingCook ? (e) => (stepsTop.value = e.nativeEvent.layout.y) : undefined}
        >
          <View className="flex-row items-center justify-between">
            <SectionTitle>Steps</SectionTitle>
            {!preview && (
              // With the floating button (see cookFloatStyle) this is only its
              // place: invisible, untouchable, measured.
              <View
                pointerEvents={floatingCook ? "none" : "auto"}
                style={floatingCook ? { opacity: 0 } : undefined}
                importantForAccessibility={floatingCook ? "no-hide-descendants" : "auto"}
                accessibilityElementsHidden={floatingCook}
                onLayout={
                  floatingCook
                    ? (e) => {
                        cookSpotTop.value = e.nativeEvent.layout.y;
                        cookHeight.value = e.nativeEvent.layout.height;
                      }
                    : undefined
                }
              >
                {startCookingButton}
              </View>
            )}
          </View>
          {/* A numbered green circle per step, joined to the next one by a
              line running down the left, like a timeline. */}
          <View className="mt-3 rounded-2xl border border-ink-emphasis/10 px-4 pt-4 pb-1">
            {meal.procedure.map((step, i) => {
              const last = i === meal.procedure!.length - 1;
              return (
                <View key={i} className="flex-row gap-3">
                  <View className="items-center">
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-primary">
                      <Text className="font-inter-bold text-body text-white">{i + 1}</Text>
                    </View>
                    {!last && <View className="w-0.5 flex-1 bg-primary" />}
                  </View>
                  {/* Read mid-cook, so large and high-contrast. Plain Text, not
                      AppText: a variant's own text-body would fight
                      text-body-lg over the font size. */}
                  {/* A time in the step ("simmer for 5 minutes") is a link:
                      it opens cook mode on this step, where its timer is. */}
                  <Text className={`flex-1 pt-1 font-inter-regular text-body-lg text-ink ${last ? "pb-3" : "pb-7"}`}>
                    {preview
                      ? step
                      : splitByTimes(step, findStepTimes(step)).map((part, k) =>
                          part.time == null ? (
                            part.text
                          ) : (
                            <Text
                              key={k}
                              onPress={() => cookMode.current?.open(i)}
                              accessibilityRole="link"
                              accessibilityHint="Opens cook mode on this step, with its timer"
                              className="font-inter-semibold text-primary"
                            >
                              {part.text}
                            </Text>
                          ),
                        )}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </>
  );

  const related = (
    <>
      {/* Not for admins: tapping one would swap the sheet to another meal
          while Edit/Archive/Delete stay bound to the meal being managed. */}
      {!isAdmin && !preview && (
        <View className="mb-6">
          <RelatedMeals meal={meal} onSelectMeal={onSelectMeal} />
        </View>
      )}
    </>
  );

  return (
    <Animated.View
      entering={
        direction === "forward" ? SlideInLeft.duration(250) : direction === "back" ? SlideInRight.duration(250) : undefined
      }
      className={preview ? "" : "flex-1"}
    >
      {preview ? (
        <View>
          <View className="relative">
            {heroPhoto}
            {topBar}
          </View>
          <View className="rounded-t-3xl bg-white px-6 pt-5" style={{ marginTop: -CARD_OVERLAP }}>
            {cardBody}
          </View>
        </View>
      ) : (
        // Photo and card scroll up together until photoStop px have scrolled
        // by (3/4 of the photo off screen), then both stop: the photo and the
        // card's rounded cap are held there (pinnedStyle) while the details
        // scroll on under the cap. The cap lives outside the scroll area,
        // which starts right below where it stops: inside, the white content
        // scrolling past would fill in its round corners.
        <View className="flex-1">
          <Animated.View className="absolute left-0 right-0 top-0" style={pinnedStyle}>
            {heroPhoto}
          </Animated.View>
          <Animated.ScrollView
            onScroll={onScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            style={{ position: "absolute", top: cardPinTop + CARD_CAP, left: 0, right: 0, bottom: 0 }}
          >
            {/* Transparent: the photo shows through until it's scrolled. */}
            <View style={{ height: photoStop }} />
            <View className="bg-white px-6">{cardBody}</View>
            <View className="bg-white px-6">{related}</View>
          </Animated.ScrollView>
          <Animated.View
            pointerEvents="none"
            className="absolute left-0 right-0 rounded-t-3xl bg-white"
            style={[{ top: cardRest, height: CARD_CAP }, pinnedStyle]}
          />
          {/* The meal name (and servings under it) on the photo strip once
              the card locks, level with the buttons and between them. */}
          <Animated.View
            pointerEvents="none"
            className="absolute justify-center"
            style={[{ top: photoButtonsTop, left: titleLeft, right: titleRight, height: PHOTO_BUTTON_SIZE }, titleStyle]}
          >
            <Text numberOfLines={1} className="font-inter-bold text-subheading leading-tight text-white">
              {meal.name}
            </Text>
            {/* The servings shown (follows the stepper), lighter and smaller. */}
            <Text numberOfLines={1} className="font-inter-regular text-small text-white/80">
              {servings > 1 ? `${servings} Servings` : "Single Serve"}
            </Text>
          </Animated.View>
          {/* Start cooking, floating over the details (see cookFloatStyle):
              clipped to the scroll area, so once locked in place it scrolls
              out under the card's cap like the rest of the page. */}
          {floatingCook && (
            <View
              pointerEvents="box-none"
              className="overflow-hidden"
              style={{ position: "absolute", top: cardPinTop + CARD_CAP, left: 0, right: 0, bottom: 0 }}
              onLayout={(e) => (scrollAreaHeight.value = e.nativeEvent.layout.height)}
            >
              {/* Rounded like the button and filled on Android, so its shadow
                  (elevation) follows the shape. */}
              <Animated.View
                className={`absolute top-0 rounded-full ${LIQUID_GLASS || Platform.OS === "ios" ? "" : "bg-white"}`}
                style={[
                  { right: COOK_FLOAT_RIGHT, shadowColor: colors.black, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8 },
                  cookFloatStyle,
                ]}
              >
                {floatingStartCooking}
              </Animated.View>
            </View>
          )}
          {/* After the scroll so it stays on top and tappable. */}
          {topBar}
        </View>
      )}

      {!preview && (
        <View className="border-t border-ink-emphasis/10 px-5 py-4 gap-2">
          {onArchive && (
            <Button
              label="Archive meal"
              variant="outline"
              icon={<Archive color={colors.primary} size={16} />}
              onPress={onArchive}
            />
          )}
          {onDelete && (
            <Pressable
              onPress={onDelete}
              className="flex-row items-center justify-center gap-2 rounded-xl border border-like py-3.5"
            >
              <Trash2 color={colors.like} size={16} />
              <AppText variant="title" className="text-like">
                Delete meal
              </AppText>
            </Pressable>
          )}
          {review && (
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Button label="Reject" variant="outline" onPress={review.onReject} disabled={review.busy} />
              </View>
              <View className="flex-1">
                <Button label="Approve" onPress={review.onApprove} loading={review.busy} />
              </View>
            </View>
          )}
          {/* Consumer-only actions: admin context has Edit/Archive/Delete
              instead. */}
          {!isAdmin && <ConsumerFooter meal={meal} servings={servings} saved={saved} recipeOwner={recipeOwner} />}
        </View>
      )}

      {!preview && meal.procedure && meal.procedure.length > 0 && (
        <CookModeHost
          ref={cookMode}
          mealId={meal.id}
          onOpenPro={onOpenProPage ?? onLockedPro}
          onEarnPro={onEarnPro}
          mealName={meal.name}
          steps={meal.procedure}
          stepAudio={meal.procedure_audio}
          ingredients={cookIngredients}
          servings={servings}
        />
      )}
      {sharing && (
        <MealShareCapture
          meal={meal}
          onDone={(shared) => {
            setSharing(false);
            if (!shared) showGlobalToast({ tone: "error", message: "Couldn't share this meal. Try again." });
          }}
        />
      )}
    </Animated.View>
  );
}

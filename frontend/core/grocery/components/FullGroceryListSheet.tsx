import { type ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/frontend/components/ui/Text";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Carrot, Check, ChevronDown, Drumstick, House, Info, Lightbulb, Package, ShoppingCart, type LucideIcon } from "lucide-react-native";
import { useFirstRun, useFirstRunStore } from "@/frontend/core/preferences/store/useFirstRunStore";
import { AppText, BottomSheet, RollingText, SegmentedSwitch, showGlobalToast } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { usePantryActions } from "@/frontend/core/pantry/hooks/usePantry";
import type { PantryIngredient } from "@/frontend/core/pantry/types";
import type { GroceryItem } from "../utils/buildGroceryList";
import { GROCERY_SECTIONS, GROCERY_SECTION_LABELS, type GrocerySectionKey } from "../utils/groceryLabels";
import { GroceryListTiles } from "./GroceryListTiles";
import { GroceryRow, formatPeso } from "./GroceryRow";
import { coveringName, groupGroceryItems } from "../utils/groupGroceryItems";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { track } from "@/frontend/core/analytics/analytics";

const EASE = Easing.out(Easing.cubic);
// A row arriving (a meal saved, an item moved to "To buy", an item
// unchecked from "Got it") or leaving (a meal unsaved): a short fade
// while the rows around it slide to make room or close the gap.
const MOVE_IN = FadeInDown.duration(280);
const ROW_IN = FadeIn.duration(220);
const ROW_OUT = FadeOut.duration(180);
const MOVE_LAYOUT = LinearTransition.duration(260).easing(EASE);
// Checking an item off: it strikes through and fades in place first, then
// after this long leaves for "Got it" (fading out as the rows below slide up).
const CHECK_SETTLE_MS = 450;
const CHECK_OUT = FadeOut.duration(200);
// An opened fold's rows fade in one after another, this far apart (capped,
// so a long list doesn't trickle).
const STAGGER_MS = 25;
const STAGGER_MAX = 10;

const SECTION_ICONS: Record<GrocerySectionKey, LucideIcon> = {
  produce: Carrot,
  meat: Drumstick,
  packaged: Package,
};

// One list in the sheet: saved meals, or the meal plan.
export type GroceryListTab = {
  key: string;
  label: string;
  items: GroceryItem[];
  total: number;
  loading?: boolean;
  /** Shown when the list has no items. */
  emptyText: string;
  /** A second choice inside this tab (the meal plan: one day or the whole
   *  plan), as a small switch under the tabs. */
  scope?: { options: { value: string; label: string }[]; value: string; onChange: (value: string) => void };
  /** Above the list, under the tabs (the saved meals' meal picker). */
  header?: ReactNode;
};

type FullGroceryListSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** After the close animation ends (see BottomSheet's onClosed). */
  onClosed?: () => void;
  /** With more than one, large buttons to pick one show under the title, above the
   *  total (which follows the pick), each with how many items it has to buy. */
  tabs: GroceryListTab[];
  /** Which tab it opens on (defaults to the first). May arrive after
   *  opening, once the lists load: it applies until a tab is set. */
  initialTab?: string;
  pantry: PantryIngredient[];
};

// The first tick of an app session says where ticked items go; after that,
// ticks are quiet (unticks and "+ To buy" always offer an Undo).
let tickHintShown = false;

const COUNT_UP_MS = 600;
// The sheet stops this far under the status bar: nearly full height, since
// it's a long list used while shopping.
const TOP_GAP = 8;

// The total ticks up from 0 each time the sheet opens (or the tab changes),
// like the teaser's grocery list. Other changes (a meal switched on, a
// staple moved to "To buy") tick from the current value to the new one.
function useCountUp(target: number, resetKey: string, run: boolean) {
  const [value, setValue] = useState(target);
  const valueRef = useRef(target);
  const lastReset = useRef<string | null>(null);
  useEffect(() => {
    if (!run) {
      lastReset.current = null;
      return;
    }
    const from = lastReset.current === resetKey ? valueRef.current : 0;
    lastReset.current = resetKey;
    setValue(from);
    let frame = 0;
    const start = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / COUNT_UP_MS);
      valueRef.current = from + (target - from) * (1 - Math.pow(1 - p, 3)); // ease-out cubic
      setValue(valueRef.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, resetKey, run]);
  return value;
}

// ---- summary ------------------------------------------------------------------

type SummaryProps = {
  total: number;
  left: number;
  picked: number;
  count: number;
  /** Whole packs leave some over: the note about why the total is higher. */
  leftover: boolean;
};

// The three answers up top: what it costs, how many are left, how far along.
// The two small print notes sit behind the ⓘ by the total.
function SummaryCard({ total, left, picked, count, leftover }: SummaryProps) {
  const reduceMotion = useReduceMotion();
  const [infoOpen, setInfoOpen] = useState(false);
  const share = count > 0 ? picked / count : 0;
  const fill = useSharedValue(share);
  useEffect(() => {
    fill.value = withTiming(share, { duration: reduceMotion ? 0 : 420, easing: EASE });
  }, [share, reduceMotion]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const allDone = count > 0 && left === 0;

  return (
    <Animated.View layout={reduceMotion ? undefined : MOVE_LAYOUT} className="mt-4 rounded-3xl bg-mood-bg px-4 py-4">
      <View className="flex-row items-end justify-between gap-3">
        <View>
          <Pressable
            onPress={() => setInfoOpen((open) => !open)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="About this estimate"
            accessibilityState={{ expanded: infoOpen }}
            className="flex-row items-center gap-1.5 active:opacity-60"
          >
            <Text className="font-inter-medium text-small text-ink-subtle">Estimated total</Text>
            <Info color={colors.ink.subtle} size={13} />
          </Pressable>
          <Text numberOfLines={1} adjustsFontSizeToFit className="font-inter-extrabold text-heading-lg tracking-display text-primary">
            ~₱{formatPeso(total, 0)}
          </Text>
        </View>
        <View className="items-end">
          <RollingText value={left} rank={left} className="font-inter-extrabold text-heading text-ink-emphasis" />
          <Text className="font-inter-medium text-small text-ink-subtle">left to buy</Text>
        </View>
      </View>

      {/* Plain style on the Animated.View, className on the inner View:
          NativeWind can knock out Reanimated's animated values. */}
      <View className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-primary/10">
        <Animated.View style={[{ height: "100%" }, fillStyle]}>
          <View className="flex-1 rounded-full bg-primary" />
        </Animated.View>
      </View>
      <View className="mt-2 flex-row items-center gap-1">
        {allDone && <Check color={colors.primary} size={14} strokeWidth={3} />}
        <Text className={`font-inter-medium text-small ${allDone ? "text-primary" : "text-ink-subtle"}`}>
          {allDone ? "All picked up" : `${picked} of ${count} picked up`}
        </Text>
      </View>

      {infoOpen && (
        <Animated.View
          entering={reduceMotion ? undefined : FadeIn.duration(200)}
          exiting={reduceMotion ? undefined : FadeOut.duration(150)}
          className="mt-3 gap-1.5 border-t border-ink-emphasis/10 pt-3"
        >
          {leftover && (
            <Text className="font-inter-regular text-small text-ink-subtle">
              Some items only come in whole packs, so this is more than your meals use. The rest stays in your pantry.
            </Text>
          )}
          <Text className="font-inter-regular text-small text-ink-subtle">Prices are a guide only and may vary by store, market and day.</Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}

// ---- folds --------------------------------------------------------------------

type FoldProps = {
  Icon: LucideIcon;
  /** Green for the cart (this trip), neutral for the pantry. */
  tone: "green" | "neutral";
  title: string;
  subtitle: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

// A section folded into one line ("In your cart", "In your pantry"): a
// filled card with a big icon and a count, so it reads as part of the list
// rather than a footnote. Opens in place, the chevron turning as it goes.
function Fold({ Icon, tone, title, subtitle, count, open, onToggle, children }: FoldProps) {
  const reduceMotion = useReduceMotion();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = withTiming(open ? 1 : 0, { duration: reduceMotion ? 0 : 220, easing: EASE });
  }, [open, reduceMotion]);
  const chevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  const green = tone === "green";

  return (
    <Animated.View
      layout={reduceMotion ? undefined : MOVE_LAYOUT}
      className={`mt-4 overflow-hidden rounded-2xl border ${green ? "border-primary/20 bg-tinted-bg/60" : "border-ink-emphasis/10 bg-mood-bg"}`}
    >
      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          onToggle();
        }}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${count}. ${subtitle}`}
        accessibilityState={{ expanded: open }}
        className="flex-row items-center gap-3 px-4 py-4 active:opacity-70"
      >
        <View className={`h-10 w-10 items-center justify-center rounded-xl ${green ? "bg-primary" : "bg-white"}`}>
          <Icon color={green ? colors.white : colors.primary} size={20} strokeWidth={2.25} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-bold text-body-lg text-ink-emphasis">{title}</Text>
          <Text className="font-inter-regular text-small text-ink-subtle">{subtitle}</Text>
        </View>
        <View className={`min-w-7 items-center rounded-full px-2 py-0.5 ${green ? "bg-primary" : "bg-white"}`}>
          <Text className={`font-inter-bold text-small ${green ? "text-white" : "text-ink-emphasis"}`}>{count}</Text>
        </View>
        <Animated.View style={chevronStyle}>
          <ChevronDown color={colors.ink.emphasis} size={20} />
        </Animated.View>
      </Pressable>
      {open && <View className="border-t border-ink-emphasis/5 bg-white px-2 pb-2 pt-1">{children}</View>}
    </Animated.View>
  );
}

function FoldLabel({ children }: { children: ReactNode }) {
  return <Text className="px-2 pb-0.5 pt-3 font-inter-bold text-sub uppercase tracking-wide text-ink-subtle">{children}</Text>;
}

// ---- the sheet ----------------------------------------------------------------

export function FullGroceryListSheet({ visible, onClose, onClosed, tabs, initialTab, pantry }: FullGroceryListSheetProps) {
  const [activeKey, setActiveKey] = useState(initialTab);
  // Item ids ticked on this visit: shown under Got it until the list closes,
  // then (being in the pantry) under At home. Shared by the tabs, since
  // they share the pantry.
  const [tickedNow, setTickedNow] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!visible) return;
    // Each open: the caller's tab, and a fresh trip.
    setActiveKey(initialTab);
    setTickedNow(new Set());
  }, [visible]);
  // Never moves off a tab already set, so a list emptying mid-visit doesn't
  // switch it.
  useEffect(() => {
    if (visible) setActiveKey((current) => current ?? initialTab);
  }, [visible, initialTab]);
  const setTicked = (id: string, on: boolean) =>
    setTickedNow((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pantryActions = usePantryActions();
  const reduceMotion = useReduceMotion();
  const firstRun = useFirstRun();
  // The row just moved drops in from above; other arrivals just fade.
  const [justMoved, setJustMoved] = useState<string | null>(null);
  // Just checked: still shown in place (struck through) until it settles.
  const [settling, setSettling] = useState<Set<string>>(new Set());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // Both folds start closed: the list is what's left to buy.
  const [homeOpen, setHomeOpen] = useState(false);
  const [gotItOpen, setGotItOpen] = useState(false);
  const tab = tabs.find((t) => t.key === activeKey) ?? tabs[0];
  // What's on screen: the tab, and its scope when it has one (keys and the
  // total's count-up follow it).
  const viewKey = tab?.scope ? `${tab.key}:${tab.scope.value}` : (tab?.key ?? "");
  const groups = groupGroceryItems(tab?.items ?? [], pantry, tickedNow);
  // Whole packs cost more than what a recipe uses, and the gap is what's
  // left over in the pantry, which explains why this total is higher than
  // the meals' own prices.
  const leftover = Math.round(groups.total) - Math.round(groups.used) >= 1;
  const shownTotal = useCountUp(groups.total, viewKey, visible);
  const picked = groups.gotIt.length;
  const count = groups.toBuy.length + picked;
  const left = groups.toBuy.length;

  // The last item checked off: a success haptic (only on that tap, not when
  // a list opens already done).
  const lastLeft = useRef<{ key: string; left: number } | null>(null);
  useEffect(() => {
    const prev = lastLeft.current;
    lastLeft.current = { key: viewKey, left };
    if (visible && prev?.key === viewKey && prev.left > 0 && left === 0 && count > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [left, viewKey, visible]);

  if (!tab) return null;
  const asPantry = (item: GroceryItem) => (item.ingredientId ? [{ id: item.ingredientId, name: item.canonicalName }] : []);
  const ids = (item: GroceryItem) => (item.ingredientId ? [item.ingredientId] : []);
  const tick = (item: GroceryItem) => {
    useFirstRunStore.getState().markTickLearned();
    setTicked(item.id, true);
    pantryActions.addMany(asPantry(item));
  };
  const untick = (item: GroceryItem) => {
    setTicked(item.id, false);
    pantryActions.removeMany(ids(item));
  };

  // A tick means bought: it goes in the pantry right away (nothing lost if
  // the app closes), shown under Got it for the rest of this visit. An
  // untick means you don't have it after all: out of the pantry, To buy.
  const handleToggle = (item: GroceryItem) => {
    Haptics.selectionAsync();
    if (tickedNow.has(item.id)) {
      setJustMoved(item.id);
      untick(item);
      showGlobalToast({
        tone: "success",
        message: `${item.name} is back on your list`,
        action: { label: "Undo", inSheet: true, onPress: () => tick(item) },
      });
      return;
    }
    tick(item);
    track("grocery_item_ticked", {});
    setSettling((prev) => new Set(prev).add(item.id));
    timers.current.push(
      setTimeout(() => {
        setSettling((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }, CHECK_SETTLE_MS),
    );
    if (!tickHintShown && item.ingredientId) {
      tickHintShown = true;
      showGlobalToast({
        tone: "success",
        message: `${item.name} added to your pantry`,
        action: { label: "Undo", inSheet: true, onPress: () => untick(item) },
      });
    }
  };

  // "+ To buy" on something at home: you've run out.
  const handleOutOfIt = (item: GroceryItem) => {
    Haptics.selectionAsync();
    setJustMoved(item.id);
    pantryActions.removeMany(ids(item));
    showGlobalToast({
      tone: "success",
      message: `${item.name} moved to To buy`,
      action: { label: "Undo", inSheet: true, onPress: () => pantryActions.addMany(asPantry(item)) },
    });
  };

  // Still to pick up (plus anything checked a moment ago, until it settles),
  // grouped by store section; what's at home; and what's been checked off.
  const toBuy = [...groups.toBuy, ...groups.gotIt.filter((item) => settling.has(item.id))];
  const gotIt = groups.gotIt.filter((item) => !settling.has(item.id));
  const { atHome } = groups;
  const sections = GROCERY_SECTIONS.map((key) => ({ key, rows: toBuy.filter((item) => item.section === key) })).filter(
    (section) => section.rows.length > 0,
  );

  // Keyed per tab too, so switching tabs remounts rows instead of sliding
  // ones the two lists share. `stagger`: the row's place in an opened fold.
  const renderRows = (rows: GroceryItem[], stagger = false, home = false) =>
    rows.map((item, index) => (
      <Animated.View
        key={`${viewKey}:${item.id}`}
        entering={
          reduceMotion
            ? undefined
            : item.id === justMoved
              ? MOVE_IN
              : stagger
                ? FadeIn.duration(200).delay(Math.min(index, STAGGER_MAX) * STAGGER_MS)
                : ROW_IN
        }
        // Set while it settles, so it's in place when the row leaves.
        exiting={reduceMotion ? undefined : settling.has(item.id) ? CHECK_OUT : ROW_OUT}
        layout={reduceMotion ? undefined : MOVE_LAYOUT}
      >
        <GroceryRow
          item={item}
          checked={!home && tickedNow.has(item.id)}
          onToggle={() => handleToggle(item)}
          wrap
          atHome={home}
          usingName={home ? coveringName(pantry, item) : undefined}
          onOutOfIt={home && item.ingredientId ? () => handleOutOfIt(item) : undefined}
        />
      </Animated.View>
    ));

  return (
    <BottomSheet visible={visible} onClose={onClose} onClosed={onClosed} heightPercent={(screenHeight - insets.top - TOP_GAP) / screenHeight}>
      <ScrollView contentContainerClassName="px-6 pb-10 pt-10" showsVerticalScrollIndicator={false}>
        <AppText variant="sectionTitle" dot>Grocery list</AppText>

        {tabs.length > 1 && (
          <View className="mt-4">
            <GroceryListTiles tabs={tabs} value={tab.key} onChange={setActiveKey} pantry={pantry} tickedNow={tickedNow} />
          </View>
        )}

        {count > 0 && <SummaryCard total={shownTotal} left={left} picked={picked} count={count} leftover={leftover} />}

        {/* Until the first tick ever: how the list works, in one line. */}
        {count > 0 && firstRun.loaded && !firstRun.tickLearned && (
          <View className="mt-3 flex-row items-start gap-2.5 rounded-2xl bg-notice-bg px-4 py-3">
            <Lightbulb color={colors.notice.icon} size={16} />
            <Text className="flex-1 font-inter-regular text-small text-ink">
              Tick items as you shop. They move to your pantry, and we&apos;ll ask once you&apos;ve cooked.
            </Text>
          </View>
        )}

        {tab.scope && (
          <Animated.View key={`scope:${tab.key}`} entering={reduceMotion ? undefined : FadeInDown.duration(220)}>
            <View className="mt-3 flex-row items-center gap-3">
              <Text className="font-inter-medium text-small text-ink-subtle">Shop for</Text>
              <SegmentedSwitch options={tab.scope.options} value={tab.scope.value} onChange={tab.scope.onChange} />
            </View>
          </Animated.View>
        )}

        {tab.header}

        {/* Rows already there when a list first shows don't fade in; rows
            that arrive later (a meal switched on) do. Keyed by the view, so
            a tab switch starts over. */}
        <LayoutAnimationConfig key={viewKey} skipEntering skipExiting>
          {tab.items.length === 0 && (
            <Text className="py-8 text-center font-inter-regular text-body text-web-ink-muted">{tab.emptyText}</Text>
          )}

          {/* What to buy, by market section (the order you'd walk it). */}
          {sections.map((section) => {
            const Icon = SECTION_ICONS[section.key];
            return (
              <Animated.View key={`${viewKey}:${section.key}`} layout={reduceMotion ? undefined : MOVE_LAYOUT} className="mt-6">
                <View className="flex-row items-center gap-2.5 px-2 pb-1">
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-tinted-bg">
                    <Icon color={colors.primary} size={15} strokeWidth={2} />
                  </View>
                  <Text className="font-inter-bold text-body-lg text-ink-emphasis">{GROCERY_SECTION_LABELS[section.key]}</Text>
                  <Text className="font-inter-semibold text-body text-ink-placeholder">{section.rows.length}</Text>
                </View>
                {renderRows(section.rows)}
              </Animated.View>
            );
          })}

          {(atHome.length > 0 || gotIt.length > 0) && <View className="h-3" />}

          {/* Checked off on this visit, folded away: the list above keeps
              getting shorter as you shop. Next time they're In your pantry. */}
          {gotIt.length > 0 && (
            <Fold
              Icon={ShoppingCart}
              tone="green"
              title="In your cart"
              subtitle="Picked up this trip · go to your pantry when you close"
              count={gotIt.length}
              open={gotItOpen}
              onToggle={() => setGotItOpen((open) => !open)}
            >
              {renderRows(gotIt, true)}
            </Fold>
          )}

          {/* Already in the pantry: not bought, not in the total. "+ To buy"
              on a row when you've run out. */}
          {atHome.length > 0 && (
            <Fold
              Icon={House}
              tone="neutral"
              title="In your pantry"
              subtitle="Already at home, not in the total"
              count={atHome.length}
              open={homeOpen}
              onToggle={() => setHomeOpen((open) => !open)}
            >
              <FoldLabel>Tap + To buy if you run out</FoldLabel>
              {renderRows(atHome, true, true)}
            </Fold>
          )}
        </LayoutAnimationConfig>
      </ScrollView>
    </BottomSheet>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { Easing, FadeIn, FadeOut, FadeOutLeft, LinearTransition } from "react-native-reanimated";
import { CalendarDays, Camera, CookingPot, Undo2, X } from "lucide-react-native";
import { Button, SearchBar } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import { PantryChip } from "@/frontend/core/pantry/components/PantryChip";
import { PantrySearchResults, QuickAddChips, type OnPick } from "@/frontend/core/pantry/components/PantrySearch";
import { usePantryGroups } from "@/frontend/core/pantry/hooks/usePantryMatches";
import { pantryName } from "@/frontend/core/pantry/pantryName";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import type { ScanRef } from "../hooks/useScanRef";
import { PhotoCrop, StageFooter, StageHeader, useRowEntrance } from "./StageParts";

const SETTLE = LinearTransition.duration(240).easing(Easing.out(Easing.cubic));
const EYEBROW = "font-inter-bold text-sub uppercase tracking-widest text-ink-subtle";

// "See what I can cook" waits like Home's Suggest Meals: the wave rolls (at least this
// long, and until the meals are in), then snaps into confetti.
const THINK_MS = 1200;
// From the wave ending to the meals: its snap (500ms in), then time to see
// the confetti fly.
const CELEBRATE_MS = 1100;

// Not out yet, but a tap still tells us who wants it.
function PlanSoonRow() {
  return (
    <Pressable
      onPress={() => track("scan_plan_soon_tapped", {})}
      accessibilityRole="button"
      accessibilityState={{ disabled: true }}
      accessibilityLabel="Plan my week. Coming soon"
      className="flex-row items-center justify-center gap-2 rounded-xl border border-ink-emphasis/10 bg-ink-emphasis/5 px-5 py-3"
    >
      <CalendarDays color={colors.ink.placeholder} size={20} />
      <Text className="font-inter-semibold text-body-lg text-ink-subtle">Plan my week</Text>
      <View className="rounded-full bg-notice-bg px-2 py-1">
        <Text className="font-inter-bold text-sub text-notice-text">Coming soon</Text>
      </View>
    </Pressable>
  );
}

// "Did we get it right?": what the scan found, each with its bit of the photo, to
// remove or add to before picking a path.
export function ReviewStage({ scan, onBack, onRescan, onCook, onPlan }: { scan: ScanRef; onBack: () => void; onRescan: () => void; onCook: () => void; /** Absent: "Coming soon" (see PLAN_FROM_SCAN). */ onPlan?: () => void }) {
  const [query, setQuery] = useState("");
  const reduce = useReduceMotion();
  const enter = useRowEntrance();
  const groups = usePantryGroups(scan.added);
  const haveIds = useMemo(() => new Set(scan.sources.keys()), [scan.sources]);
  const empty = scan.items.length + scan.added.length === 0;
  // Typing: the search moves to the top and the bottom bar steps aside, so
  // the results have the room above the keyboard.
  const scroll = useRef<ScrollViewInstance>(null);
  const addTop = useRef(0);
  const [typing, setTyping] = useState(false);
  const searching = typing || !!query.trim();
  const layout = reduce ? undefined : SETTLE;

  // See what I can cook, once pressed: thinking (the wave), ready (waiting on the meals
  // if they're slow), then celebrate and go.
  const [cooking, setCooking] = useState<"idle" | "thinking" | "ready" | "celebrating">("idle");
  const onCookRef = useRef(onCook);
  onCookRef.current = onCook;
  useEffect(() => {
    if (cooking === "idle") return;
    // Emptied the list or went to search meanwhile: they're not done here.
    if (empty || searching) return setCooking("idle");
    if (cooking === "ready") {
      if (!scan.isLoading) setCooking("celebrating");
      return;
    }
    const timer = cooking === "thinking" ? setTimeout(() => setCooking("ready"), THINK_MS) : setTimeout(() => onCookRef.current(), reduce ? 0 : CELEBRATE_MS);
    return () => clearTimeout(timer);
  }, [cooking, empty, searching, scan.isLoading, reduce]);

  const pick: OnPick = (ingredient) => {
    void Haptics.selectionAsync();
    scan.add({ id: ingredient.id, name: ingredient.canonical_name });
    setQuery("");
  };
  const remove = (key: string) => {
    void Haptics.selectionAsync();
    scan.remove(key);
  };

  return (
    <View className="flex-1">
      <StageHeader title="Did we get it right?" subtitle="Tap ✕ on anything wrong, and add what we missed" onBack={onBack} />
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName={`px-5 pt-1 ${searching ? "pb-96" : "pb-8"}`}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        <View className="min-h-8 flex-row items-center gap-4">
          <Text className={`flex-1 ${EYEBROW}`}>We saw these · {scan.items.length}</Text>
          {scan.removedCount > 0 && (
            <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)}>
              <Pressable onPress={scan.restore} hitSlop={8} accessibilityRole="button" className="flex-row items-center gap-1.5 active:opacity-60">
                <Undo2 color={colors.primary} size={14} />
                <Text className="font-inter-semibold text-small text-primary">Put back {scan.removedCount}</Text>
              </Pressable>
            </Animated.View>
          )}
          <Pressable onPress={onRescan} hitSlop={8} accessibilityRole="button" className="flex-row items-center gap-1.5 active:opacity-60">
            <Camera color={colors.primary} size={14} />
            <Text className="font-inter-semibold text-small text-primary">New photo</Text>
          </Pressable>
        </View>
        {scan.items.map((d, i) => (
          <Animated.View key={d.key} entering={enter(i)} exiting={reduce ? FadeOut.duration(120) : FadeOutLeft.duration(200)} layout={layout}>
            <View className="flex-row items-center gap-3 border-b border-ink-emphasis/5 py-2">
              <PhotoCrop box={d.box} size={44} />
              <View className="flex-1 flex-row items-center gap-2">
                <Text className="font-inter-semibold text-body-lg text-ink-emphasis">{d.label}</Text>
                {d.unsure && (
                  <View className="rounded-full bg-notice-bg px-2 py-1">
                    <Text className="font-inter-bold text-sub text-notice-text">Not sure</Text>
                  </View>
                )}
              </View>
              <Pressable
                onPress={() => remove(d.key)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${d.label}`}
                className="h-8 w-8 items-center justify-center rounded-full active:bg-ink-emphasis/10"
              >
                <X color={colors.ink.subtle} size={18} />
              </Pressable>
            </View>
          </Animated.View>
        ))}

        <Animated.View layout={layout} onLayout={(e) => (addTop.current = e.nativeEvent.layout.y)}>
          <Text className={`mb-3 mt-6 ${EYEBROW}`}>Did we miss anything?</Text>
          {scan.added.length > 0 && (
            <View className="mb-3 flex-row flex-wrap gap-2">
              {scan.added.map((item) => (
                <PantryChip key={item.id} item={item} group={groups.get(item.id)} onRemove={() => scan.removeAdded(item.id)} />
              ))}
            </View>
          )}
          <SearchBar
            placeholder="Search ingredients"
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery("")}
            onFocus={() => {
              setTyping(true);
              setTimeout(() => scroll.current?.scrollTo({ y: addTop.current, animated: !reduce }), 50);
            }}
            onBlur={() => setTyping(false)}
          />
          <View className="mt-3">
            {query.trim() ? (
              <PantrySearchResults query={query} catalog={scan.catalog} isLoading={scan.loadingCatalog} addedIds={haveIds} onPick={pick} />
            ) : (
              <QuickAddChips title="Quick add" items={scan.suggestions} onPick={pick} />
            )}
          </View>

          {/* An empty pantry would put salt and oil on every list, and a
              photo of the ref can't see them: ask, once per scan. */}
          {scan.basics.length > 0 && (
            <>
              <Text className={`mt-6 ${EYEBROW}`}>Do you have these at home? · {scan.basics.length}</Text>
              <Text className="mb-3 mt-1 font-inter-regular text-small text-ink-subtle">Most homes do. Tap ✕ on anything you ran out of.</Text>
              <View className="flex-row flex-wrap gap-2">
                {scan.basics.map((name) => (
                  <PantryChip key={name} item={{ id: name, name }} onRemove={() => scan.removeBasic(name)} />
                ))}
              </View>
            </>
          )}
          {scan.pantry.length > 0 && (
            <>
              <Text className={`mb-2 mt-6 ${EYEBROW}`}>Also in your pantry · {scan.pantry.length}</Text>
              <Text className="font-inter-regular text-body text-ink">{scan.pantry.map((p) => pantryName(p.name)).join(", ")}</Text>
            </>
          )}
        </Animated.View>
      </ScrollView>
      {!searching && (
        <StageFooter>
          <Text className="mb-3 font-inter-bold text-body text-ink-emphasis">{empty ? "Add at least one ingredient to start" : "All good? Let's find you a meal."}</Text>
          <View className="gap-3">
            <Button
              label="See what I can cook"
              accessibilityRole="button"
              icon={<CookingPot color={colors.white} size={20} />}
              loading={cooking === "thinking" || cooking === "ready"}
              // Reduce motion: the twirling spiral, no wave snap or confetti.
              loader={reduce ? "spiral" : "wave"}
              disabled={empty}
              onPress={() => cooking === "idle" && setCooking("thinking")}
            />
            {onPlan ? (
              <Button label="Plan my week" variant="outline" icon={<CalendarDays color={colors.primary} size={20} />} disabled={empty || cooking !== "idle"} onPress={onPlan} />
            ) : (
              <PlanSoonRow />
            )}
          </View>
        </StageFooter>
      )}
    </View>
  );
}

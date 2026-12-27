import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, View, type ScrollViewInstance, type TextInputInstance } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { Easing, FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { ArrowRight, CalendarDays, Camera, Check, ChevronLeft, ChevronUp, CookingPot, Refrigerator, RotateCcw, Undo2 } from "lucide-react-native";
import { AppText, Button, SearchBar } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import { PantryChip } from "@/frontend/core/pantry/components/PantryChip";
import { PantrySearchResults, QuickChip, type OnPick } from "@/frontend/core/pantry/components/PantrySearch";
import { usePantryGroups } from "@/frontend/core/pantry/hooks/usePantryMatches";
import { pantryName } from "@/frontend/core/pantry/pantryName";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import type { ScanCommit } from "../hooks/useScanCommit";
import type { ScanRef } from "../hooks/useScanRef";
import { StageFooter } from "./StageParts";
import { UnsureRow } from "./UnsureRow";

const SETTLE = LinearTransition.duration(240).easing(Easing.out(Easing.cubic));

// "See what I can cook" waits like Home's Suggest Meals: the wave rolls (at least this
// long, and until the meals are in), then snaps into confetti.
const THINK_MS = 1200;
// From the wave ending to the meals: its snap (500ms in), then time to see
// the confetti fly.
const CELEBRATE_MS = 1100;

// How much of a title's line, from the bottom, holds the "?"'s dot; and the
// whole line again, measured from that part. Without its full height the
// phone cuts the orange "?" short from the top, not down to its dot.
const QUESTION_DOT = "37%";
const WHOLE_LINE = `${100 / 0.37}%` as const;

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

// The titles' orange dot, for a question: the question mark's own dot. An
// orange "?" over the dark one, cut to its bottom part, so the two line up at
// any text size.
function QuestionTitle({ text }: { text: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${text}?`} className="mt-4 flex-row items-end">
      <AppText variant="sectionTitle" className="shrink">
        {text}
      </AppText>
      <View>
        <AppText variant="sectionTitle">?</AppText>
        <View className="absolute bottom-0 left-0 right-0 overflow-hidden" style={{ height: QUESTION_DOT }}>
          <View className="absolute bottom-0 left-0 right-0" style={{ height: WHOLE_LINE }}>
            <AppText variant="sectionTitle">
              <Text className="text-accent">?</Text>
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}

function PillButton({ icon, label, tint = "text-ink-emphasis", disabled = false, onPress }: { icon: ReactNode; label: string; tint?: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={4} accessibilityRole="button" accessibilityState={{ disabled }} className="h-10 flex-row items-center gap-2 rounded-full border border-ink-emphasis/10 bg-white px-4 active:bg-ink-emphasis/5">
      {icon}
      <Text className={`font-inter-semibold text-body ${tint}`}>{label}</Text>
    </Pressable>
  );
}

function SectionTitle({ title, count, action }: { title: string; count?: number; action?: ReactNode }) {
  return (
    <View className="min-h-6 flex-row items-center gap-2">
      <Text className="font-inter-bold text-body-lg text-ink-emphasis">{title}</Text>
      {count != null && (
        <View className="rounded-full bg-tinted-bg px-2 py-1">
          <Text className="font-inter-bold text-sub text-primary">{count}</Text>
        </View>
      )}
      <View className="flex-1 items-end">{action}</View>
    </View>
  );
}

const Divider = () => <View className="my-5 h-px bg-ink-emphasis/10" />;

// "Did we get it right?": what the scan found, to
// remove or add to before picking a path.
export function ReviewStage({ scan, commit, onBack, onRescan, onAnother, onCook, onPlan }: { scan: ScanRef; commit: ScanCommit; onBack: () => void; /** A new list. */ onRescan: () => void; /** Another photo, onto this list. */ onAnother: () => void; onCook: () => void; /** Absent: "Coming soon" (see PLAN_FROM_SCAN). */ onPlan?: () => void }) {
  const [query, setQuery] = useState("");
  const reduce = useReduceMotion();
  const [allQuick, setAllQuick] = useState(false);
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
  // "Name it": the next ingredient picked is what that one is.
  const search = useRef<TextInputInstance>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const namingItem = scan.unsure.find((d) => d.key === naming);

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
    if (namingItem) scan.confirm(namingItem.key);
    setNaming(null);
    setQuery("");
  };
  const remove = (key: string) => {
    void Haptics.selectionAsync();
    scan.remove(key);
    const names = scan.items.find((d) => d.key === key)?.names ?? [];
    commit.takeOut((scan.catalog ?? []).filter((row) => names.includes(row.canonical_name)).map((row) => row.id));
  };

  const quick = scan.suggestions.map((row) => <QuickChip key={row.id} ingredient={row} onPick={pick} tinted />);

  return (
    <View className="flex-1">
      <View className="px-5 pb-3 pt-2">
        <View className="flex-row items-center justify-between">
          <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back" className="h-10 w-10 items-center justify-center rounded-full border border-ink-emphasis/10 bg-white active:bg-ink-emphasis/5">
            <ChevronLeft color={colors.ink.emphasis} size={20} />
          </Pressable>
          <PillButton icon={<RotateCcw color={colors.ink.emphasis} size={16} />} label="Start over" onPress={onRescan} />
        </View>
        <QuestionTitle text="Did we get it right" />
        <Text className="mt-1 font-inter-regular text-body text-ink-subtle">Tap ✕ on anything wrong, and add what we missed.</Text>
      </View>
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName={`px-5 pt-1 ${searching ? "pb-96" : "pb-8"}`}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        <SectionTitle
          title="We found these"
          count={scan.items.length}
          action={
            scan.removedCount > 0 && (
              <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)}>
                <Pressable onPress={scan.restore} hitSlop={8} accessibilityRole="button" className="flex-row items-center gap-1.5 active:opacity-60">
                  <Undo2 color={colors.primary} size={14} />
                  <Text className="font-inter-semibold text-small text-primary">Put back {scan.removedCount}</Text>
                </Pressable>
              </Animated.View>
            )
          }
        />
        <View className="mt-3 flex-row flex-wrap gap-2">
          {scan.items.map((d) => (
            <PantryChip key={d.key} item={{ id: d.key, name: d.label }} onRemove={() => remove(d.key)} />
          ))}
        </View>
        <View className="mt-4 flex-row flex-wrap gap-2">
          <PillButton icon={<Camera color={colors.primary} size={16} />} label="Another photo" tint="text-primary" onPress={onAnother} />
          {scan.toPantry.picks.length > 0 ? (
            <PillButton icon={<Refrigerator color={colors.primary} size={16} />} label="Add to pantry" tint="text-primary" disabled={!scan.pantryReady} onPress={commit.addToPantry} />
          ) : (
            // Nothing left to add (or nothing the pantry knows: no button).
            scan.items.length + scan.added.length > scan.toPantry.unknown && (
              <View className="h-10 flex-row items-center gap-2 px-3">
                <Check color={colors.primary} size={16} />
                <Text className="font-inter-semibold text-body text-ink-subtle">In your pantry</Text>
              </View>
            )
          )}
        </View>

        {scan.unsure.length > 0 && (
          <Animated.View layout={layout} exiting={reduce ? undefined : FadeOut.duration(140)}>
            <Divider />
            <SectionTitle title="Not sure about these" count={scan.unsure.length} />
            <Text className="mb-3 mt-1 font-inter-regular text-small text-ink-subtle">Are these right? We'll leave out any you skip.</Text>
            <View className="gap-2">
              {scan.unsure.map((d) => (
                <UnsureRow
                  key={d.key}
                  item={d}
                  onYes={() => {
                    void Haptics.selectionAsync();
                    scan.confirm(d.key);
                  }}
                  onName={() => {
                    setNaming(d.key);
                    search.current?.focus();
                  }}
                  onNo={() => remove(d.key)}
                />
              ))}
            </View>
          </Animated.View>
        )}

        <Animated.View layout={layout} onLayout={(e) => (addTop.current = e.nativeEvent.layout.y)}>
          <Divider />
          <SectionTitle
            title={namingItem ? "What is it?" : "Did we miss anything?"}
            action={
              namingItem && (
                <Pressable onPress={() => setNaming(null)} hitSlop={8} accessibilityRole="button" className="active:opacity-60">
                  <Text className="font-inter-semibold text-small text-primary">Never mind</Text>
                </Pressable>
              )
            }
          />
          {!!namingItem?.seen && <Text className="mt-1 font-inter-regular text-small text-ink-subtle">{namingItem.seen}</Text>}
          <View className="h-3" />
          {scan.added.length > 0 && (
            <View className="mb-3 flex-row flex-wrap gap-2">
              {scan.added.map((item) => (
                <PantryChip key={item.id} item={item} group={groups.get(item.id)} onRemove={() => {
                    scan.removeAdded(item.id);
                    commit.takeOut([item.id]);
                  }} />
              ))}
            </View>
          )}
          <SearchBar
            ref={search}
            placeholder="Search ingredients to add..."
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery("")}
            onFocus={() => {
              setTyping(true);
              setTimeout(() => scroll.current?.scrollTo({ y: addTop.current, animated: !reduce }), 50);
            }}
            onBlur={() => setTyping(false)}
          />
          {query.trim() ? (
            <View className="mt-3">
              <PantrySearchResults query={query} catalog={scan.catalog} isLoading={scan.loadingCatalog} addedIds={haveIds} onPick={pick} />
            </View>
          ) : (
            scan.suggestions.length > 0 && (
              <View className="mt-5">
                <View className="mb-3 flex-row items-center justify-between">
                  <Text className="font-inter-bold text-body text-ink-emphasis">Quick add</Text>
                  <Pressable onPress={() => setAllQuick((on) => !on)} hitSlop={10} accessibilityRole="button" className="flex-row items-center gap-1 active:opacity-60">
                    <Text className="font-inter-semibold text-small text-primary">{allQuick ? "See less" : "See more"}</Text>
                    {allQuick ? <ChevronUp color={colors.primary} size={14} /> : <ArrowRight color={colors.primary} size={14} />}
                  </Pressable>
                </View>
                {allQuick ? (
                  <View className="flex-row flex-wrap gap-2">{quick}</View>
                ) : (
                  // To the screen's edges, so it reads as a row that scrolls.
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" className="-mx-5" contentContainerClassName="gap-2 px-5">
                    {quick}
                  </ScrollView>
                )}
              </View>
            )
          )}

          {/* An empty pantry would put salt and oil on every list, and a
              photo of the ref can't see them: ask, once per scan. */}
          {scan.basics.length > 0 && (
            <>
              <Divider />
              <SectionTitle title="Ingredients at home" count={scan.basics.length} />
              <Text className="mb-3 mt-1 font-inter-regular text-small text-ink-subtle">Most homes have these. Tap ✕ if you ran out.</Text>
              <View className="flex-row flex-wrap gap-2">
                {scan.basics.map((name) => (
                  <PantryChip key={name} item={{ id: name, name }} onRemove={() => scan.removeBasic(name)} />
                ))}
              </View>
            </>
          )}
          {scan.alsoInPantry.length > 0 && (
            <>
              <Divider />
              <SectionTitle title="Also in your pantry" count={scan.alsoInPantry.length} />
              <Text className="mt-2 font-inter-regular text-body text-ink">{scan.alsoInPantry.map((p) => pantryName(p.name)).join(", ")}</Text>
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

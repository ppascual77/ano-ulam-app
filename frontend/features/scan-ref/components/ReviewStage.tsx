import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, View, type ScrollViewInstance, type TextInputInstance } from "react-native";
import * as Haptics from "expo-haptics";
import { Check } from "lucide-react-native";
import { AppText, Button, SearchBar } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import { GROCERY_SECTIONS, GROCERY_SECTION_LABELS } from "@/frontend/core/grocery/utils/groceryLabels";
import { PantrySearchResults, type OnPick } from "@/frontend/core/pantry/components/PantrySearch";
import { pantryName } from "@/frontend/core/pantry/pantryName";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { HOME_BASICS } from "../constants/homeItems";
import type { ScanCommit } from "../hooks/useScanCommit";
import type { ScanRef } from "../hooks/useScanRef";
import { ScanPhotos } from "./ScanPhotos";
import { StageFooter, StageNav } from "./StageParts";
import { AddRow, RowGrid, TickRow, UnsureRow } from "./TickRow";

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
function PlanSoon() {
  return (
    <Pressable onPress={() => track("scan_plan_soon_tapped", {})} accessibilityRole="button" accessibilityState={{ disabled: true }} className="min-h-11 items-center justify-center">
      <Text className="font-inter-regular text-small tracking-normal text-ink-subtle">Plan my week is coming soon</Text>
    </Pressable>
  );
}

// The titles' orange dot, for a question: the question mark's own dot. An
// orange "?" over the dark one, cut to its bottom part, so the two line up at
// any text size.
function QuestionTitle({ text }: { text: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${text}?`} className="mt-1 flex-row items-end">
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

const Heading = ({ title, hint }: { title: string; hint?: string }) => (
  <View className="mt-7">
    <Text accessibilityRole="header" className="font-inter-bold text-subheading tracking-tight text-ink-emphasis">
      {title}
    </Text>
    {!!hint && <Text className="mt-0.5 font-inter-regular text-body text-ink-subtle">{hint}</Text>}
  </View>
);

const SECTIONS = [...GROCERY_SECTIONS.map((key) => ({ key, label: GROCERY_SECTION_LABELS[key] })), { key: "other" as const, label: "Other" }];
// Quick adds before "See more".
const QUICK_SHOWN = 4;

// "Did we get it right?": the ref as a checklist, in the grocery list's own
// sections. Everything on it is one kind of row: ticked is in, unticked is out.
export function ReviewStage({ scan, commit, onBack, onRescan, onAnother, onCook, onPlan }: { scan: ScanRef; commit: ScanCommit; onBack: () => void; /** A new list. */ onRescan: () => void; /** Another photo, onto this list. */ onAnother: () => void; onCook: () => void; /** Absent: "Coming soon" (see PLAN_FROM_SCAN). */ onPlan?: () => void }) {
  const [query, setQuery] = useState("");
  const reduce = useReduceMotion();
  const [allQuick, setAllQuick] = useState(false);
  const haveIds = useMemo(() => new Set(scan.sources.keys()), [scan.sources]);
  const empty = scan.items.length + scan.added.length === 0;
  // Typing: the search moves to the top and the bottom bar steps aside, so
  // the results have the room above the keyboard.
  const scroll = useRef<ScrollViewInstance>(null);
  const addTop = useRef(0);
  const [typing, setTyping] = useState(false);
  const searching = typing || !!query.trim();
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
  // Off the list: out of the pantry too, if "Add" just put it there.
  const toggle = (row: { key: string; names: string[]; on: boolean }) => {
    scan.toggle(row.key);
    if (row.on) commit.takeOut((scan.catalog ?? []).filter((c) => row.names.includes(c.canonical_name)).map((c) => c.id));
  };
  const toAdd = scan.toPantry.picks.length;
  const quick = allQuick ? scan.suggestions : scan.suggestions.slice(0, QUICK_SHOWN);

  return (
    <View className="flex-1">
      <StageNav onBack={onBack} action={{ label: "Start over", onPress: onRescan }} />
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName={`px-5 ${searching ? "pb-96" : "pb-8"}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <QuestionTitle text="Did we get it right" />
        <Text className="mt-1 font-inter-regular text-body text-ink-subtle">Untick anything that's wrong.</Text>
        <ScanPhotos photos={scan.photos} onAnother={onAnother} />

        {SECTIONS.map(({ key, label }) => {
          const rows = scan.sureRows.filter((d) => d.section === key);
          if (!rows.length) return null;
          return (
            <View key={key} className="mt-5">
              <Text accessibilityRole="header" className="font-inter-semibold text-small tracking-normal text-ink-subtle">
                {label}
              </Text>
              <RowGrid>
                {rows.map((d) => (
                  <TickRow key={d.key} label={d.label} on={d.on} onToggle={() => toggle(d)} />
                ))}
              </RowGrid>
            </View>
          );
        })}

        {/* Nothing left to add: it's in there. (Nothing the pantry knows: no line.) */}
        {(toAdd > 0 || scan.items.length + scan.added.length > scan.toPantry.unknown) && (
          <View className="mt-2 min-h-11 flex-row items-center justify-between">
            <Text className="font-inter-regular text-body text-ink">{toAdd > 0 ? "Keep these in your pantry" : "These are in your pantry"}</Text>
            {toAdd > 0 ? (
              <Pressable onPress={commit.addToPantry} disabled={!scan.pantryReady} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Add ${toAdd} to your pantry`} className="h-11 justify-center active:opacity-60">
                <Text className="font-inter-semibold text-body text-primary">Add {toAdd}</Text>
              </Pressable>
            ) : (
              <Check color={colors.primary} size={18} strokeWidth={2.6} />
            )}
          </View>
        )}

        {scan.unsureRows.length > 0 && (
          <>
            <Heading title="Is this right?" hint="We weren't sure. Tick what you really have." />
            {scan.unsureRows.map((d) => (
              <UnsureRow
                key={d.key}
                label={d.label}
                seen={d.seen}
                on={d.on}
                onToggle={() => toggle(d)}
                onName={
                  d.label
                    ? undefined
                    : () => {
                        setNaming(d.key);
                        search.current?.focus();
                      }
                }
              />
            ))}
          </>
        )}

        <View onLayout={(e) => (addTop.current = e.nativeEvent.layout.y)}>
          <Heading title={namingItem ? "What is it?" : "Anything we missed?"} hint={namingItem?.seen} />
          {namingItem && (
            <Pressable onPress={() => setNaming(null)} hitSlop={8} accessibilityRole="button" className="mt-1 self-start active:opacity-60">
              <Text className="font-inter-semibold text-body text-primary">Never mind</Text>
            </Pressable>
          )}
          <SearchBar
            ref={search}
            flat
            className="mt-3"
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
          {query.trim() ? (
            <View className="mt-3">
              <PantrySearchResults query={query} catalog={scan.catalog} isLoading={scan.loadingCatalog} addedIds={haveIds} onPick={pick} />
            </View>
          ) : (
            <>
              <RowGrid>
                {scan.added.map((item) => (
                  <TickRow
                    key={item.id}
                    label={pantryName(item.name)}
                    on
                    onToggle={() => {
                      scan.removeAdded(item.id);
                      commit.takeOut([item.id]);
                    }}
                  />
                ))}
                {quick.map((row) => (
                  <AddRow key={row.id} label={pantryName(row.canonical_name)} onPress={() => pick(row, null)} />
                ))}
              </RowGrid>
              {scan.suggestions.length > QUICK_SHOWN && (
                <Pressable onPress={() => setAllQuick((on) => !on)} hitSlop={4} accessibilityRole="button" className="min-h-11 justify-center self-start active:opacity-60">
                  <Text className="font-inter-semibold text-body text-primary">{allQuick ? "See less" : "See more"}</Text>
                </Pressable>
              )}
            </>
          )}

          {/* An empty pantry would put salt and oil on every list, and a
              photo of the ref can't see them: ask, once per scan. */}
          {scan.asksBasics && (
            <>
              <Heading title="Always at home" hint="Most homes have these. Untick any you ran out of." />
              <RowGrid>
                {HOME_BASICS.map(({ label }) => (
                  <TickRow key={label} label={label} on={scan.basics.includes(label)} onToggle={() => scan.toggleBasic(label)} />
                ))}
              </RowGrid>
            </>
          )}
          {scan.alsoInPantry.length > 0 && <Heading title="Also in your pantry" hint={scan.alsoInPantry.map((p) => pantryName(p.name)).join(", ")} />}
        </View>
      </ScrollView>
      {!searching && (
        <StageFooter>
          <Button
            label="See what I can cook"
            accessibilityRole="button"
            loading={cooking === "thinking" || cooking === "ready"}
            // Reduce motion: the twirling spiral, no wave snap or confetti.
            loader={reduce ? "spiral" : "wave"}
            disabled={empty}
            onPress={() => cooking === "idle" && setCooking("thinking")}
          />
          {empty ? (
            <Text className="py-3 text-center font-inter-regular text-small tracking-normal text-ink-subtle">Tick or add at least one ingredient first.</Text>
          ) : onPlan ? (
            <View className="mt-3">
              <Button label="Plan my week" variant="outline" disabled={cooking !== "idle"} onPress={onPlan} />
            </View>
          ) : (
            <PlanSoon />
          )}
        </StageFooter>
      )}
    </View>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, SectionList, StyleSheet, View, type ViewInstance } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { router } from "expo-router";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, LinearTransition } from "react-native-reanimated";
import { ArrowLeft, Bookmark, Check, Plus } from "lucide-react-native";
import { AppText, Confetti, LoadingState, Screen, useBurstOnActivate } from "@/frontend/components/ui";
import { useSavedMealActions } from "@/frontend/core/saved/hooks/useSavedMeals";
import { colors } from "@/frontend/constants/theme";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import { useMealDetail } from "@/frontend/core/meals/hooks/useMealDetail";
import { useRealMeals } from "@/frontend/core/meals/hooks/useRealMeals";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { usePantry, usePantryActions } from "@/frontend/core/pantry/hooks/usePantry";
import {
  usePantryMatches,
  type MatchTier,
  type MissingIngredient,
  type PantryMealMatch,
} from "@/frontend/core/pantry/hooks/usePantryMatches";
import { PROTEIN_KINDS, pantryProteins, type ProteinKind } from "@/frontend/core/pantry/matching";
import { TIER_COLOR } from "@/frontend/core/pantry/components/PantryMatchCard";
import { pantryName, pantryNameLower } from "@/frontend/core/pantry/pantryName";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { formatMealPrice } from "@/frontend/core/prices/utils/prices";
import { SeeAllMatchesCard } from "@/frontend/core/pro/components/SeeAllMatchesCard";
import { FREE_RESULTS_CAP } from "@/frontend/core/pro/proContent";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";

const ROW_STAGGER_MS = 50;
const ROW_STAGGER_CAP = 8;
const MISSING_SHOWN = 3;
// Past this many ingredients the dots get too small to count: "7 of 12" alone.
const MAX_DOTS = 12;
const PHOTO = 84;
// How long a tapped "+ kangkong" shows its check before the meal moves.
const HAVE_IT_MS = 650;
const EASE = Easing.out(Easing.cubic);

const TIERS: { tier: MatchTier; label: string; hint: string }[] = [
  { tier: "cookNow", label: "Cook now", hint: "You have everything" },
  { tier: "almost", label: "Almost", hint: "Just one thing to grab" },
  { tier: "trip", label: "Need a trip", hint: "A few things to grab" },
];

const proteinLabel = (kind: ProteinKind) => PROTEIN_KINDS.find((p) => p.kind === kind)?.label ?? kind;

// The sections, in order: the three readiness tiers, then a "Got beef? Try
// these" per protein for dishes listed only because you have their protein
// (proteinOnly), after the trips with a real start. With just one item of
// that protein it's named: "Got beef tapa? Try these".
type SectionDef = { key: string; tier: MatchTier; label: string; hint: string };
function sectionsFor(proteinItems: Partial<Record<ProteinKind, string[]>>): SectionDef[] {
  return [
    ...TIERS.map((t) => ({ key: t.tier, ...t })),
    ...PROTEIN_KINDS.map((p) => {
      const items = proteinItems[p.kind] ?? [];
      const what = items.length === 1 ? pantryNameLower(items[0]) : p.kind === "egg" ? "eggs" : p.label.toLowerCase();
      return { key: `with:${p.kind}`, tier: "trip" as const, label: `Got ${what}? Try these`, hint: "Grab the rest" };
    }),
  ];
}
const sectionKeyOf = (m: PantryMealMatch) => (m.proteinOnly && m.yourProteins[0] ? `with:${m.yourProteins[0]}` : m.tier);

type Row = { match: PantryMealMatch; meal: MealType; order: number };
type Section = SectionDef & { count: number; data: Row[] };

// "See what to cook": every catalog meal that's a real match for the
// pantry, in one list with a section per readiness (Cook now / Almost /
// Need a trip, then "Got beef? Try these" for dishes matched only by their
// protein), dishes with a protein you have first in each. The only
// control is a "Cook with" chip per protein in the pantry, which narrows the
// list to that protein's dishes (not remembered: every visit starts on All).
// One list replaced tabs on 2026-12-06: people missed the tabs and stopped
// at the first one. Tapping a missing chip adds it to the pantry ("I have
// it"), and the meal moves to the section it now fits. Reads the shared
// pantry directly, so it's current from Home or Profile.
export default function PantryResultsScreen() {
  const { data: pantry = [] } = usePantry();
  const pantryActions = usePantryActions();
  // coveredIds: the pantry plus cuts that stand in for its proteins, so a
  // meal's details mark "Whole chicken" as had when the pantry has chicken.
  const { results, coveredIds: pantryIds, proteinItems, isLoading: matching } = usePantryMatches(pantry);
  const { data: meals, isLoading: loadingMeals } = useRealMeals();
  const detail = useMealDetail();
  const savedMeals = useSavedMealActions();
  // The save confetti over the whole screen (see the overlay below): where,
  // relative to the overlay, and a fresh id per burst.
  const overlayRef = useRef<ViewInstance>(null);
  const [burst, setBurst] = useState<{ id: number; x: number; y: number } | null>(null);
  const showBurst = useCallback((x: number, y: number) => {
    overlayRef.current?.measureInWindow((ox, oy) => setBurst({ id: Date.now(), x: x - ox, y: y - oy }));
  }, []);
  const reduce = useReduceMotion();

  const chips = useMemo(() => pantryProteins(results), [results]);
  const [picked, setPicked] = useState<ProteinKind | null>(null);
  // A protein used up meanwhile drops its chip: back to All.
  const protein = picked && chips.some((c) => c.kind === picked) ? picked : null;

  // A free account sees the first FREE_RESULTS_CAP matches (readiest
  // first, straight down the list); the rest sit behind the Pro card at the
  // end. The cap is over the whole list, so a chip can't unlock more.
  const isPro = useIsPro();
  const { sections, hidden, preview } = useMemo(() => {
    const byId = new Map((meals ?? []).map((m) => [m.id, m]));
    const SECTIONS = sectionsFor(proteinItems);
    const ordered: Row[] = [];
    for (const def of SECTIONS) {
      for (const match of results) {
        const meal = sectionKeyOf(match) === def.key ? byId.get(match.mealId) : undefined;
        if (meal) ordered.push({ match, meal, order: ordered.length });
      }
    }
    const fitsMatch = (m: PantryMealMatch) => !protein || m.proteins.includes(protein);
    const fits = (r: Row) => fitsMatch(r.match);
    const visible = ordered.filter((r) => (isPro || r.order < FREE_RESULTS_CAP) && fits(r));
    const locked = ordered.filter((r) => !isPro && r.order >= FREE_RESULTS_CAP && fits(r));
    // Header counts: every match in the section, locked ones included.
    const counts = new Map<string, number>();
    for (const m of results) if (fitsMatch(m)) counts.set(sectionKeyOf(m), (counts.get(sectionKeyOf(m)) ?? 0) + 1);
    return {
      sections: SECTIONS.map((def) => ({ ...def, count: counts.get(def.key) ?? 0, data: visible.filter((r) => sectionKeyOf(r.match) === def.key) })).filter(
        (sec) => sec.data.length > 0,
      ) as Section[],
      hidden: locked.length,
      preview: locked.slice(0, 3).map((r) => r.meal),
    };
  }, [results, meals, isPro, protein, proteinItems]);

  // "I have it": the chip shows its check, then the ingredient joins the
  // pantry and the meal re-sorts into the section it now fits.
  const [justAdded, setJustAdded] = useState<Set<string>>(new Set());
  const haveIt = (ing: MissingIngredient) => {
    void Haptics.selectionAsync();
    setJustAdded((prev) => new Set(prev).add(ing.id));
    setTimeout(
      () => {
        pantryActions.add({ id: ing.id, name: ing.name });
        void pantryActions.persist();
        setJustAdded((prev) => {
          const next = new Set(prev);
          next.delete(ing.id);
          return next;
        });
      },
      reduce ? 0 : HAVE_IT_MS,
    );
  };

  const pick = (kind: ProteinKind | null) => {
    void Haptics.selectionAsync();
    setPicked(kind);
  };

  return (
    <Screen padded={false}>
      <View className="flex-row items-start gap-3 px-5 pb-3 pt-2">
        <Pressable onPress={() => router.back()} hitSlop={10} className="h-8 justify-center" accessibilityLabel="Back">
          <ArrowLeft color={colors.ink.emphasis} size={20} />
        </Pressable>
        <View className="flex-1">
          <AppText variant="sectionTitle" dot>
            Meals you can cook
          </AppText>
          <Text className="mt-0.5 font-inter-regular text-body text-ink-subtle">
            From {pantry.length} ingredient{pantry.length === 1 ? "" : "s"} in your pantry
          </Text>
        </View>
      </View>

      {matching || loadingMeals ? (
        <LoadingState label="Peeking in your pantry…" />
      ) : results.length === 0 ? (
        <Text className="px-5 py-10 text-center font-inter-regular text-body text-ink-subtle">
          Nothing yet with just these. Add a few more and we&apos;ll look again.
        </Text>
      ) : (
        <>
          {chips.length > 0 && (
            <View className="flex-row flex-wrap gap-2 px-5 pb-1">
              <ProteinChip label="All" count={results.length} on={!protein} onPress={() => pick(null)} />
              {chips.map((c) => (
                <ProteinChip key={c.kind} label={c.label} count={c.count} on={protein === c.kind} onPress={() => pick(c.kind)} />
              ))}
            </View>
          )}
          <SectionList
            key={protein ?? "all"}
            sections={sections}
            keyExtractor={(row) => row.match.mealId}
            stickySectionHeadersEnabled
            // NativeWind doesn't map SectionList's contentContainerClassName:
            // px-5 pb-10 as a style.
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
            renderSectionHeader={({ section }) => (
              <View className="flex-row items-center gap-2 border-b border-ink-emphasis/10 bg-white pb-1.5 pt-4">
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: TIER_COLOR[section.tier] }} />
                <Text accessibilityRole="header" className="font-inter-extrabold text-subheading text-ink-emphasis">
                  {section.label}
                </Text>
                <Text className="font-inter-bold text-body text-ink-subtle">{section.count}</Text>
                <Text numberOfLines={1} className="ml-auto flex-shrink font-inter-regular text-small text-ink-subtle">
                  {section.hint}
                </Text>
              </View>
            )}
            ListEmptyComponent={
              hidden > 0 ? undefined : (
                <Text className="py-10 text-center font-inter-regular text-body text-ink-subtle">Nothing with this yet.</Text>
              )
            }
            ListFooterComponent={
              hidden > 0 ? (
                <View className="mt-3">
                  <SeeAllMatchesCard screen="pantry" hiddenCount={hidden} preview={preview} variant="row" />
                </View>
              ) : undefined
            }
            renderItem={({ item, index, section }) => (
              <Animated.View
                entering={reduce ? FadeIn.duration(150) : FadeInDown.delay(Math.min(item.order, ROW_STAGGER_CAP) * ROW_STAGGER_MS).duration(300).easing(EASE)}
                exiting={reduce ? undefined : FadeOut.duration(220)}
                layout={reduce ? undefined : LinearTransition.duration(240)}
              >
                <MatchRow
                  meal={item.meal}
                  match={item.match}
                  last={index === section.data.length - 1}
                  yourProtein={protein ? null : item.match.yourProteins[0] ?? null}
                  saved={!!savedMeals.savedFor(item.meal)}
                  justAdded={justAdded}
                  onToggleSave={() => void savedMeals.toggle(item.meal)}
                  onSaveBurst={showBurst}
                  onHaveIt={haveIt}
                  onPress={() => detail.open(item.meal)}
                />
              </Animated.View>
            )}
          />
        </>
      )}

      {/* Save confetti, drawn over the whole screen at the bookmark that was
          tapped: inside the list it was clipped by the list's top edge. */}
      <View ref={overlayRef} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill}>
        {burst && (
          <View style={{ position: "absolute", left: burst.x, top: burst.y, width: 0, height: 0 }}>
            <Confetti burstId={burst.id} />
          </View>
        )}
      </View>

      {/* The pantry as ids, so the meal shows what you have vs need. */}
      <MealDetailSheet meal={detail.meal} loading={detail.loading} onClose={detail.close} pantryIds={pantryIds} />
    </Screen>
  );
}

// A "Cook with" chip: All, or one protein in the pantry, with how many
// dishes use it.
function ProteinChip({ label, count, on, onPress }: { label: string; count: number; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${label}, ${count} meal${count === 1 ? "" : "s"}`}
      className={`flex-row items-center gap-1.5 rounded-full border-2 px-3.5 py-2 ${on ? "border-primary bg-primary" : "border-ink-emphasis/10 bg-white active:bg-ink-emphasis/5"}`}
    >
      <Text className={`font-inter-bold text-small ${on ? "text-white" : "text-ink-emphasis"}`}>{label}</Text>
      <Text className={`font-inter-semibold text-small ${on ? "text-white/70" : "text-ink-subtle"}`}>{count}</Text>
    </Pressable>
  );
}

// How much of the meal you have, one dot per ingredient: filled for what's
// in your pantry, hollow for what's missing.
function Dots({ have, need }: { have: number; need: number }) {
  const total = have + need;
  return (
    <View className="flex-row items-center gap-1">
      {total <= MAX_DOTS &&
        Array.from({ length: total }).map((_, i) => (
          <View
            key={i}
            style={{
              width: 9,
              height: 9,
              borderRadius: 5,
              backgroundColor: i < have ? colors.primary : colors.white,
              borderWidth: i < have ? 0 : 1.5,
              borderColor: colors.accent,
            }}
          />
        ))}
      <Text className={`font-inter-semibold text-sub text-ink-subtle ${total <= MAX_DOTS ? "ml-1.5" : ""}`}>
        {have} of {total}
      </Text>
    </View>
  );
}

// Also Scan my ref's rows (features/scan-ref).
export function MatchRow({
  meal,
  match,
  last,
  yourProtein,
  uses,
  saved,
  justAdded,
  onToggleSave,
  onSaveBurst,
  onHaveIt,
  onPress,
}: {
  meal: MealType;
  match: PantryMealMatch;
  last: boolean;
  /** A protein of yours this dish uses, tagged "Your beef" (not while a
   *  chip already narrows the list to it). */
  yourProtein: ProteinKind | null;
  /** What this dish uses from a scanned ref, as a line under the dots. */
  uses?: string[];
  saved: boolean;
  justAdded: Set<string>;
  onToggleSave: () => void;
  /** A save landed: where the bookmark is on screen (window coordinates). */
  onSaveBurst: (x: number, y: number) => void;
  onHaveIt: (ing: MissingIngredient) => void;
  onPress: () => void;
}) {
  const shown = match.missing.slice(0, MISSING_SHOWN);
  const more = match.missing.length - shown.length;
  // Confetti when a save lands (not on unsave, not on mount), like every
  // other save button (MealSaveButton). The screen draws it (see
  // PantryResultsScreen's overlay), at this bookmark.
  const saveBurstId = useBurstOnActivate(saved);
  const bookmarkRef = useRef<ViewInstance>(null);
  useEffect(() => {
    if (saveBurstId === 0) return;
    bookmarkRef.current?.measureInWindow((x, y, w, h) => onSaveBurst(x + w / 2, y + h / 2));
    // Only when a new save lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveBurstId]);
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={`${meal.name}, ${match.have} of ${match.have + match.need} ingredients${
        match.missing.length ? `, need ${match.missing.map((m) => pantryNameLower(m.name)).join(", ")}` : ""
      }`}
      className={`flex-row gap-3 py-3 active:opacity-80 ${last ? "" : "border-b border-ink-emphasis/5"}`}
    >
      <View style={{ width: PHOTO, height: PHOTO }} className="overflow-hidden rounded-2xl bg-ink-emphasis/5">
        <Image source={resolveMealImage(meal)} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View className="absolute bottom-1.5 left-1.5 rounded-full bg-ink-emphasis/75 px-2 py-0.5">
          <Text className="font-inter-extrabold text-sub text-white">{formatMealPrice(meal.price, meal.buffer_price)}</Text>
        </View>
      </View>

      <View className="min-w-0 flex-1 gap-2">
        <View className="flex-row items-start gap-2">
          <Text numberOfLines={2} className="flex-1 font-inter-bold text-body-lg text-ink-emphasis">
            {meal.name}
          </Text>
          <View ref={bookmarkRef} collapsable={false}>
            <Pressable onPress={onToggleSave} hitSlop={10} accessibilityLabel={saved ? `Unsave ${meal.name}` : `Save ${meal.name}`}>
              <Bookmark color={colors.primary} fill={saved ? colors.primary : "none"} size={20} />
            </Pressable>
          </View>
        </View>
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Dots have={match.have} need={match.need} />
          {yourProtein && (
            <View className="rounded-full bg-tinted-bg px-2 py-1">
              <Text className="font-inter-bold text-sub text-primary">Your {proteinLabel(yourProtein).toLowerCase()}</Text>
            </View>
          )}
        </View>
        {!!uses?.length && (
          <Text numberOfLines={1} className="font-inter-regular text-small text-primary">
            Uses your {uses.join(", ").toLowerCase()}
          </Text>
        )}
        {match.missing.length === 0 ? (
          <View className="flex-row items-center gap-1">
            <Check color={TIER_COLOR.cookNow} size={14} strokeWidth={3} />
            <Text className="font-inter-bold text-small" style={{ color: TIER_COLOR.cookNow }}>
              You have everything
            </Text>
          </View>
        ) : (
          <View className="flex-row flex-wrap gap-1.5">
            {shown.map((ing) => {
              const added = justAdded.has(ing.id);
              return (
                <Pressable
                  key={ing.id}
                  onPress={() => !added && onHaveIt(ing)}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel={`I have ${pantryNameLower(ing.name)}`}
                  // The dish's missing protein is the reason it's a trip:
                  // a darker, bolder chip than the rest.
                  className={`flex-row items-center gap-1 rounded-full border px-2.5 py-1 ${
                    added
                      ? "border-primary/30 bg-tinted-bg"
                      : ing.protein
                        ? "border-price-rise bg-price-rise/10 active:bg-price-rise/20"
                        : "border-accent/30 bg-accent/5 active:bg-accent/15"
                  }`}
                >
                  {added ? (
                    <Check color={colors.primary} size={12} strokeWidth={3} />
                  ) : (
                    <Plus color={ing.protein ? colors.priceRise : colors.accent} size={12} strokeWidth={3} />
                  )}
                  <Text
                    className={`text-sub ${added ? "font-inter-semibold text-primary" : ing.protein ? "font-inter-extrabold text-price-rise" : "font-inter-semibold text-accent"}`}
                  >
                    {pantryName(ing.name)}
                  </Text>
                </Pressable>
              );
            })}
            {more > 0 && (
              <Pressable onPress={onPress} hitSlop={4} className="rounded-full border border-ink-emphasis/10 px-2.5 py-1">
                <Text className="font-inter-semibold text-sub text-ink-subtle">+{more}</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </Pressable>
  );
}

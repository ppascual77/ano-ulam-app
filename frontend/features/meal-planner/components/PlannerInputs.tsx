import { useRef } from "react";
import { Pressable, View, type TextInputInstance } from "react-native";
import Animated, { FadeInUp, ZoomIn, ZoomOut } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path } from "react-native-svg";
import { Text, TextInput } from "@/frontend/components/ui/Text";
import { Check } from "lucide-react-native";
import { AppText, RollingText, SegmentedSwitch, Stepper } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { PLAN_LENGTHS, maxOthersCups, othersCups, planDates, type RiceCups } from "../utils/generatePlan";

export const MAX_SERVINGS = 10;

// Digits only, shown with thousands separators ("1500" -> "1,500").
export const parseBudget = (text: string) => Number(text.replace(/[^0-9]/g, "")) || 0;
const formatBudget = (text: string) => {
  const digits = text.replace(/[^0-9]/g, "").slice(0, 7);
  return digits ? Number(digits).toLocaleString("en-PH") : "";
};

// One letter, so seven days fit across a narrow phone at any text size.
const WEEKDAY_LETTER = new Intl.DateTimeFormat("en-US", { weekday: "narrow" });
export const CARD = "rounded-3xl border border-ink-emphasis/5 bg-white p-5";
// Barely there (ink.emphasis at 4%): the border does most of the work.
export const CARD_SHADOW = { boxShadow: "0 1px 3px rgba(43, 52, 55, 0.04)" } as const;

// ---- Budget ----------------------------------------------------------------

type BudgetFieldProps = {
  value: string;
  onChange: (value: string) => void;
  servings: number;
};

const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;

// Two soft hills rolling in from the panel's right, stretched to its size.
export function PanelBackdrop() {
  return (
    <View style={FILL} pointerEvents="none">
      <LinearGradient colors={[colors.primary, colors.home.top]} style={FILL} />
      <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="none">
        <Path d="M301 0C283 28 290 62 270 84C250 104 215 108 195 150H360V0Z" fill={colors.home.pale} fillOpacity={0.12} />
        <Path d="M250 150C275 122 300 101 325 101C340 101 352 105 360 109V150Z" fill={colors.home.pale} fillOpacity={0.16} />
      </Svg>
    </View>
  );
}

// The one thing the planner needs, so the one solid block on the page: the
// whole plan's budget as a figure you type straight into, and under it each
// person's share (what it is a day shows on the next step, with the days).
export function BudgetField({ value, onChange, servings }: BudgetFieldProps) {
  const input = useRef<TextInputInstance | null>(null);
  const budget = parseBudget(value);
  const perPerson = budget > 0 ? Math.round(budget / Math.max(1, servings)) : 0;

  return (
    // The whole panel focuses the field.
    <Pressable onPress={() => input.current?.focus()} accessible={false} className="overflow-hidden rounded-3xl p-5">
      <PanelBackdrop />
      <Text className="font-inter-bold text-subheading text-white">What&apos;s your budget?</Text>
      <View className="mt-1 flex-row items-center">
        <Text className="font-inter-extrabold text-subhero tracking-display text-white">₱</Text>
        <TextInput
          ref={input}
          value={value}
          onChangeText={(text) => onChange(formatBudget(text))}
          placeholder="0"
          placeholderTextColor={`${colors.white}59`}
          selectionColor={colors.home.name}
          keyboardType="number-pad"
          returnKeyType="done"
          accessibilityLabel="Budget in pesos for the whole plan"
          className="ml-1 flex-1 font-inter-extrabold text-subhero tracking-display text-white"
          style={{ padding: 0 }}
        />
      </View>
      <View className="mt-1 flex-row items-center">
        {perPerson > 0 && servings > 1 ? (
          <>
            <RollingText value={`₱${perPerson.toLocaleString("en-PH")}`} rank={perPerson} className="font-inter-bold text-body text-white" />
            <Text className="shrink font-inter-regular text-body text-home-name"> per person, for the whole plan</Text>
          </>
        ) : perPerson > 0 ? (
          <Text className="font-inter-regular text-body text-home-name">For the whole plan</Text>
        ) : (
          <Text className="font-inter-regular text-body text-home-name">Tap to enter your budget</Text>
        )}
      </View>
    </Pressable>
  );
}

// ---- The steps ---------------------------------------------------------------

/** A step's question, and one line on answering it. */
export function StepTitle({ title, detail }: { title: string; detail: string }) {
  return (
    <View className="gap-1.5 pb-1">
      <Text accessibilityRole="header" className="font-inter-extrabold text-heading-lg tracking-display text-ink-emphasis">
        {title}
      </Text>
      <AppText variant="caption">{detail}</AppText>
    </View>
  );
}

/** Takes whatever height is left on its step. */
export function PeopleCard({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <View className={`flex-1 justify-center gap-4 ${CARD}`} style={CARD_SHADOW}>
      <View>
        <Text className="font-inter-bold text-subheading text-ink-emphasis">How many people?</Text>
        <AppText variant="caption">We&apos;ll size every dish and your grocery list.</AppText>
      </View>
      <Stepper
        size="hero"
        value={value}
        onChange={onChange}
        min={1}
        max={MAX_SERVINGS}
        decrementLabel="Fewer people"
        incrementLabel="More people"
      />
    </View>
  );
}

type DaysChoiceProps = {
  /** Days in a new plan, starting today. The same setting as Settings'
   *  "Meal plan length". */
  days: number;
  onChange: (days: 5 | 7) => void;
  /** Free: plans are 5 days; picking 7 opens the Pro sheet. */
  locked?: boolean;
  onLocked: () => void;
  /** For what the budget comes to per person, per day. */
  budget: number;
  servings: number;
};

const MAX_DAYS = Math.max(...PLAN_LENGTHS);

// 5 or 7 days: one sliding switch, and under it what that choice means. The
// price rolls to its new amount and the last two days pop in or out.
export function DaysChoice({ days, onChange, locked = false, onLocked, budget, servings }: DaysChoiceProps) {
  const reduceMotion = useReduceMotion();
  const perDay = Math.round(budget / Math.max(1, servings) / Math.max(1, days));
  return (
    <View className="gap-4">
      <SegmentedSwitch
        fill
        size="lg"
        tone="solid"
        options={PLAN_LENGTHS.map((length) => ({ value: String(length), label: `${length} days${locked && length === 7 ? " · Pro" : ""}` }))}
        value={String(days)}
        onChange={(value) => {
          const next = value === "7" ? 7 : 5;
          if (next === days) return;
          if (locked) onLocked();
          else onChange(next);
        }}
      />
      <View className="overflow-hidden rounded-3xl p-5">
        <PanelBackdrop />
        <Text className="font-inter-semibold text-body-lg text-home-name">You can spend</Text>
        <RollingText
          value={`₱${perDay.toLocaleString("en-PH")}`}
          rank={perDay}
          className="font-inter-extrabold text-hero tracking-display text-white"
        />
        <Text className="font-inter-semibold text-body-lg text-white">{servings > 1 ? "per person, per day" : "per day"}</Text>
        {/* The days it covers. Seven columns either way, so the first five
            stay put. */}
        <View
          className="mt-5 flex-row"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
        >
          {planDates(new Date(), MAX_DAYS).map((date, i) => (
            <View key={i} className="h-9 flex-1 items-center">
              {i < days && (
                <Animated.View
                  entering={reduceMotion || i < 5 ? undefined : ZoomIn.delay((i - 5) * 70).springify()}
                  exiting={reduceMotion ? undefined : ZoomOut.duration(150)}
                >
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-white/15">
                    <Text className="font-inter-semibold text-body text-white">{WEEKDAY_LETTER.format(date)}</Text>
                  </View>
                </Animated.View>
              )}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** The round check on a choice: filled when it's on, an empty ring when not. */
export function ChoiceMark({ on }: { on: boolean }) {
  return (
    <View className={`h-8 w-8 items-center justify-center rounded-full border ${on ? "border-primary bg-primary" : "border-ink-emphasis/15 bg-white"}`}>
      {on && <Check color={colors.white} size={18} strokeWidth={3} />}
    </View>
  );
}

type RiceChoiceProps = {
  servings: number;
  /** Your cups of rice with each meal that goes with rice (0 = not
   *  counted); everyone's, until they're split. */
  cups: RiceCups;
  onChange: (value: RiceCups) => void;
  /** Everyone else's cups per meal, together. null: the same as you each. */
  others: number | null;
  onOthersChange: (cups: number | null) => void;
};

// Rice with every meal that goes with rice, counted in the plan's nutrition,
// cost and grocery list (BUG-9). Chosen before building: the plan is fitted
// around it. One amount for everyone; only when someone eats differently
// does it split into you and everyone else.
export function RiceChoice({ servings, cups, onChange, others, onOthersChange }: RiceChoiceProps) {
  const reduceMotion = useReduceMotion();
  const alone = servings === 1;
  const split = !alone && others !== null;
  const othersTotal = othersCups(cups, others, servings);
  const total = cups + othersTotal;
  return (
    <View className="gap-3">
      <View className={`gap-2 ${CARD}`} style={CARD_SHADOW}>
        <Text className="font-inter-bold text-body-lg text-ink-emphasis">{alone ? "Cups per meal" : split ? "Your cups per meal" : "Cups per person, per meal"}</Text>
        <Stepper
          size="hero"
          value={cups}
          onChange={(value) => onChange(Math.max(0, Math.min(2, value)) as RiceCups)}
          min={0}
          max={2}
          decrementLabel={split ? "Less rice for you" : "Less rice"}
          incrementLabel={split ? "More rice for you" : "More rice"}
        />
      </View>

      {split && (
        <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(240)}>
          <View className={`gap-2 ${CARD}`} style={CARD_SHADOW}>
            <Text className="font-inter-bold text-body-lg text-ink-emphasis">
              {servings === 2 ? "The other person's cups per meal" : `Total cups per meal for the other ${servings - 1}`}
            </Text>
            <Stepper
              size="hero"
              value={othersTotal}
              onChange={onOthersChange}
              min={0}
              max={maxOthersCups(servings)}
              decrementLabel="Less rice for everyone else"
              incrementLabel="More rice for everyone else"
            />
          </View>
        </Animated.View>
      )}

      {!alone && (
        <>
          <Text className="text-center font-inter-regular text-body text-ink-subtle">
            {total === 0 ? (
              "No rice in this plan"
            ) : (
              <>
                <Text className="font-inter-bold text-primary">
                  {total} {total === 1 ? "cup" : "cups"}
                </Text>{" "}
                in total per meal
              </>
            )}
          </Text>
          <Pressable
            onPress={() => onOthersChange(split ? null : othersTotal)}
            accessibilityRole="button"
            className="min-h-11 items-center justify-center active:opacity-60"
          >
            <Text className="font-inter-semibold text-body text-primary">
              {split ? "Same amount for everyone" : "Different amount for others?"}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

/** How far along the setup is: one bar per step. */
export function StepBars({ step, of }: { step: number; of: number }) {
  return (
    <View className="flex-1 flex-row gap-1.5" accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <View key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-primary" : "bg-ink-emphasis/10"}`} />
      ))}
    </View>
  );
}

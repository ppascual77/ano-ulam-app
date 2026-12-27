import { type ReactNode, useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { ArrowRight, X } from "lucide-react-native";
import { AppText, Button, showGlobalToast } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { useAuth, useSignIn, type SignInProvider } from "@/frontend/features/auth/hooks/useAuth";
import { LoginGateSheet } from "@/frontend/features/auth/components/LoginGateSheet";
import { daysLabel, type EarnProChoice } from "../earnOffer";
import { useEarnOffer } from "../hooks/useEarnOffer";
import { EarnProOffer } from "./EarnProOffer";
import { ProBadge } from "./ProBadge";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useProStore, useProSubscription } from "../store/useProStore";
import { STORE, nextLine, planName } from "../subscriptionCopy";
import { useRestorePurchases } from "../hooks/useRestorePurchases";
import { ProUnlockOverlay } from "./ProUnlockOverlay";
import { CompareTable } from "./ProCompareTable";
import { openPrivacyPolicy, openTerms } from "@/frontend/core/app/legalLinks";
import {
  PLANS,
  QUOTES,
  PRESS,
  TRIAL_DAYS,
  YEARLY_SAVE_PCT,
  type PlanKey,
} from "../proContent";

// Required next to a subscription's buy button (App Review 3.1.2). Opened in
// an in-app browser, so they work when this page sits inside a sheet too.

function FooterLink({ label, onPress, disabled, role = "link" }: { label: string; onPress: () => void; disabled?: boolean; role?: "link" | "button" }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole={role} hitSlop={8} className="py-1 active:opacity-60">
      <Text className="font-inter-medium text-small text-ink-subtle">{label}</Text>
    </Pressable>
  );
}

type ProPageProps = {
  onClose: () => void;
  /** The unlock screen is done ("Start exploring"): close. */
  onStarted: () => void;
  /** Off where navigating would happen under a sheet (inside Meal Details):
   *  hides the Manage your plan link. */
  allowLinks?: boolean;
  /** Settings' plan card: opens the plan's management instead. */
  onManage?: () => void;
  /** From an upsell, speaking to what was tapped (e.g. "Your next 4 days
   *  are ready", one word in orange). Defaults to "AnoUlam Pro". */
  title?: ReactNode;
  /** Defaults to Pro's one-line promise. */
  subtitle?: string;
  /** A way to earn Pro free was picked: close the page, then go
   *  (openEarnProChoice). Without it, those aren't offered here. */
  onEarn?: (choice: EarnProChoice) => void;
  /** What a post made from here goes back to (see EarnProOffer's resume). */
  earnResume?: string;
};

// The full Pro page (ProUpgradeSheet is the quick version, and links here):
// the promise, press, Free vs Pro, a plan, then what people say. The button
// stays pinned at the bottom while the rest scrolls. Shown as the /pro
// screen, and inside the meal sheet (a screen can't open over it). Handles
// its own safe area, so the unlock screen can cover the whole page.
//
// Starting Pro: the button opens Apple's own purchase sheet (useProStore,
// through RevenueCat); once it goes through, the unlock screen plays over
// this page (the gates flip under it, so they're open when it ends). Guests
// sign in first, since Pro is tied to the account. Prices are the App
// Store's, in the buyer's currency (PLANS until they load).
export function ProPage({ onClose, onStarted, allowLinks = true, onManage, title, subtitle, onEarn, earnResume }: ProPageProps) {
  const insets = useSafeAreaInsets();
  const subscription = useProSubscription();
  const { purchase, prices, trialEligible } = useProStore();
  const { restore: restorePurchases, restoring } = useRestorePurchases();
  const { session } = useAuth();
  const signIn = useSignIn();
  const { offer } = useEarnOffer();
  const [plan, setPlan] = useState<PlanKey>(subscription?.plan ?? "monthly");
  const chosen = PLANS[plan];
  const price = prices[plan] ?? `₱${chosen.price}`;
  // Only Apple knows if this Apple ID already had its trial; unknown counts
  // as eligible (Apple's sheet shows the real terms either way).
  const hasTrial = trialEligible[plan] !== false;
  const [buying, setBuying] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [unlocking, setUnlocking] = useState(false);

  const buy = async (userId: string) => {
    setBuying(true);
    try {
      // Make sure RevenueCat is on this account before buying (right after
      // signing in, the app-wide sync may not have run yet).
      await useProStore.getState().setUser(userId);
      if ((await purchase(plan)) === "purchased") setUnlocking(true);
    } catch (error) {
      showGlobalToast({ message: error instanceof Error ? error.message : "Couldn't start Pro. Try again.", tone: "error" });
    } finally {
      setBuying(false);
    }
  };

  const start = () => {
    if (session) void buy(session.user.id);
    else setGateOpen(true);
  };

  const signInAndBuy = async (provider: SignInProvider) => {
    const signedIn = await signIn.mutateAsync(provider).catch(() => null);
    if (!signedIn) return;
    setGateOpen(false);
    void buy(signedIn.user.id);
  };

  return (
    <View className="flex-1 bg-white" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View className="flex-row items-center justify-between px-6 pb-2 pt-1">
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          className="h-10 w-10 items-center justify-center rounded-full bg-ink-emphasis/5 active:opacity-60"
        >
          <X color={colors.ink.emphasis} size={20} />
        </Pressable>
        <ProBadge />
      </View>

      <ScrollView contentContainerClassName="gap-8 px-6 pb-8 pt-2" showsVerticalScrollIndicator={false}>
        <View>
          <AppText variant="sectionTitle" dot>
            {title ?? "AnoUlam Pro"}
          </AppText>
          <Text className="mt-2 font-inter-regular text-body text-ink-subtle">{subtitle ?? "Plan the week, spend less, and eat your way."}</Text>
        </View>

        {/* Before the plans, for someone not about to pay. Not on a trial or
            a subscription: they already have Pro. */}
        {offer && onEarn && !subscription && (
          <EarnProOffer
            offer={offer}
            place="pro_page"
            heading="Not ready to pay? Earn Pro instead."
            detail={`${daysLabel(offer)} free. No card needed.`}
            resume={earnResume}
            onPick={onEarn}
          />
        )}

        <PressFeatures />
        <CompareTable trial={subscription ? subscription.status === "trial" : hasTrial} />
        <PlanPicker plan={plan} onChange={setPlan} />
        <Quotes />
      </ScrollView>

      <View className="gap-3 border-t border-ink-emphasis/10 px-6 pb-2 pt-4">
        {subscription && !unlocking ? (
          <>
            <Text className="text-center font-inter-regular text-small text-ink-subtle">
              You&apos;re on {planName(subscription.plan)}. {nextLine(subscription)}
            </Text>
            {allowLinks && onManage ? (
              <Button label="Manage your plan" variant="muted" onPress={onManage} />
            ) : (
              <Button label="You have Pro" variant="secondary" disabled />
            )}
          </>
        ) : (
          <>
            <Text className="text-center font-inter-regular text-small text-ink-subtle">
              {hasTrial ? `${TRIAL_DAYS} days free, then ${price}/${chosen.per}.` : `${price}/${chosen.per}.`} Cancel anytime in {STORE.name}.
            </Text>
            <Button
              label={hasTrial ? `Start ${TRIAL_DAYS}-day free trial` : `Subscribe for ${price}/${chosen.per}`}
              variant="secondary"
              loading={buying}
              celebrate={false}
              onPress={start}
            />
            {/* Restore, then the Terms of Use and Privacy Policy that must sit
                next to a subscription's buy button. */}
            <View className="flex-row flex-wrap items-center justify-center gap-x-2">
              <FooterLink label={restoring ? "Restoring..." : "Restore purchases"} onPress={() => void restorePurchases()} disabled={restoring} role="button" />
              <Text className="font-inter-regular text-small text-ink-subtle">·</Text>
              <FooterLink label="Terms of Use" onPress={openTerms} />
              <Text className="font-inter-regular text-small text-ink-subtle">·</Text>
              <FooterLink label="Privacy Policy" onPress={openPrivacyPolicy} />
            </View>
          </>
        )}
      </View>

      <LoginGateSheet
        reason={gateOpen ? "pro" : null}
        onClose={() => setGateOpen(false)}
        onSignIn={(provider) => void signInAndBuy(provider)}
        isSigningIn={signIn.isPending}
      />

      {/* From the tap until the purchase settles, then the unlock. */}
      {(buying || unlocking) && <ProUnlockOverlay phase={unlocking ? "unlocked" : "confirming"} onDone={onStarted} />}
    </View>
  );
}

// Each press card is the page width less a peek of the next one, so it's
// clear there's more to swipe.
const PRESS_PEEK = 28;
const PRESS_GAP = 12;
const PAGE_GUTTER = 24;

// "Featured on": a swipeable row of cards, one per outlet (its logo and
// headline), each opening its article. Cards snap one at a time and all
// take the tallest one's height.
function PressFeatures() {
  const { width } = useWindowDimensions();
  const cardWidth = width - PAGE_GUTTER * 2 - PRESS_PEEK;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardWidth + PRESS_GAP}
      decelerationRate="fast"
      className="-mx-6"
      contentContainerStyle={{ gap: PRESS_GAP, paddingHorizontal: PAGE_GUTTER }}
    >
      {PRESS.map((item) => (
        <Pressable
          key={item.outlet}
          onPress={() => void Linking.openURL(item.url)}
          accessibilityRole="link"
          accessibilityLabel={`Featured on ${item.outlet}: ${item.headline}. Read the article.`}
          style={{ width: cardWidth }}
          className="gap-3 rounded-2xl border border-ink-emphasis/10 p-4 active:opacity-70"
        >
          <View className="flex-row items-center gap-2">
            <AppText variant="eyebrow" className="text-sub">
              Featured on
            </AppText>
            <Image
              source={item.logo}
              style={{ width: item.logoWidth, height: 20, borderRadius: item.boxedLogo ? 4 : 0 }}
              contentFit={item.boxedLogo ? "cover" : "contain"}
              accessibilityLabel={item.outlet}
            />
          </View>
          <Text className="flex-1 font-inter-semibold text-body text-ink-emphasis">{item.headline}</Text>
          <View className="flex-row items-center gap-1">
            <Text className="font-inter-medium text-small text-primary">Read the article</Text>
            <ArrowRight color={colors.primary} size={14} />
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function PlanPicker({ plan, onChange }: { plan: PlanKey; onChange: (plan: PlanKey) => void }) {
  return (
    <View className="gap-3">
      <AppText variant="sectionSubtitle" dot>
        Pick your plan
      </AppText>
      {/* Extra top room for the yearly card's "Save" tag. */}
      <View className="flex-row gap-3 pt-2">
        {(Object.keys(PLANS) as PlanKey[]).map((key) => (
          <PlanCard
            key={key}
            planKey={key}
            selected={plan === key}
            onPress={() => {
              if (plan === key) return;
              void Haptics.selectionAsync();
              onChange(key);
            }}
          />
        ))}
      </View>
    </View>
  );
}

// Selection colors, from the brand tokens with alpha (hex suffix), since
// interpolateColor needs raw values.
const CARD_BORDER = { off: `${colors.ink.emphasis}1F`, on: colors.primary };
const CARD_FILL = { off: colors.white, on: `${colors.primary}0D` };
const RADIO_RING = { off: `${colors.ink.emphasis}33`, on: colors.primary };
const SELECT_MS = 220;

// One plan. The border is always 2px (only its color changes), so selecting
// never shifts the layout. Selecting fades the border and fill in, pops the
// radio's dot in and gives the card a small press-and-settle.
function PlanCard({ planKey, selected, onPress }: { planKey: PlanKey; selected: boolean; onPress: () => void }) {
  const option = PLANS[planKey];
  // The App Store's price in the buyer's currency, once loaded.
  const storePrice = useProStore((s) => s.prices[planKey]);
  const yearlyPerMonth = useProStore((s) => s.yearlyPerMonth);
  const on = useSharedValue(selected ? 1 : 0);
  const press = useSharedValue(1);
  useEffect(() => {
    on.value = withTiming(selected ? 1 : 0, { duration: SELECT_MS, easing: Easing.out(Easing.cubic) });
    if (selected) press.value = withSequence(withTiming(0.97, { duration: 90 }), withSpring(1, { damping: 12, stiffness: 260, mass: 0.6 }));
  }, [selected, on, press]);

  const cardStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.value, [0, 1], [CARD_BORDER.off, CARD_BORDER.on]),
    backgroundColor: interpolateColor(on.value, [0, 1], [CARD_FILL.off, CARD_FILL.on]),
    transform: [{ scale: press.value }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.value, [0, 1], [RADIO_RING.off, RADIO_RING.on]),
  }));
  const dotStyle = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: on.value }] }));

  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected }} className="flex-1">
      <Animated.View style={[{ borderWidth: 2 }, cardStyle]} className="flex-1 rounded-2xl px-4 py-4">
        {planKey === "yearly" && (
          <View className="absolute -top-3 right-3 rounded-full bg-accent px-2 py-1">
            <Text className="font-inter-extrabold text-sub text-white">SAVE {YEARLY_SAVE_PCT}%</Text>
          </View>
        )}
        <View className="flex-row items-center gap-2">
          <Animated.View style={[{ borderWidth: 2 }, ringStyle]} className="h-5 w-5 items-center justify-center rounded-full">
            <Animated.View style={dotStyle} className="h-2.5 w-2.5 rounded-full bg-primary" />
          </Animated.View>
          <Text className="font-inter-semibold text-body text-ink-emphasis">{option.label}</Text>
        </View>
        <Text className="mt-3 font-inter-extrabold text-heading text-ink-emphasis">
          {storePrice ?? `₱${option.price}`}
          <Text className="font-inter-regular text-small text-ink-subtle">/{option.per}</Text>
        </Text>
        {planKey === "yearly" && (
          <Text className="font-inter-regular text-small text-ink-subtle">{yearlyPerMonth ?? `₱${Math.round(option.price / 12)}`} a month</Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

// Real comments about AnoUlam (the free web app), so the title doesn't call
// them Pro reviews.
function Quotes() {
  return (
    <View className="gap-3">
      <AppText variant="sectionSubtitle" dot>
        What people say about AnoUlam
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-6" contentContainerClassName="gap-3 px-6">
        {QUOTES.map((quote) => (
          <View key={quote.author} className="w-64 justify-between gap-3 rounded-2xl border border-ink-emphasis/10 p-4">
            <View>
              <Text className="font-inter-extrabold text-heading text-accent">{"“"}</Text>
              <Text className="font-inter-regular text-body text-ink-emphasis">{quote.text}</Text>
            </View>
            <Text className="font-inter-medium text-small text-ink-subtle">u/{quote.author} on Reddit</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

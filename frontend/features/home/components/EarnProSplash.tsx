import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Keyboard, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gift, X } from "lucide-react-native";
import { AppText, BottomSheet, Button, isPopupOpen } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import { useOnboardingStore } from "@/frontend/core/preferences/store/useOnboardingStore";
import { useIntroOnce, useSeenIntrosStore } from "@/frontend/core/preferences/store/useSeenIntrosStore";
import { EarnProOffer } from "@/frontend/core/pro/components/EarnProOffer";
import { leadChoice, splashCopy, splashDue, type EarnOffer, type EarnProChoice } from "@/frontend/core/pro/earnOffer";
import { useEarnOffer } from "@/frontend/core/pro/hooks/useEarnOffer";
import { noteEarnPick, openEarnProChoice, useEarnFlowStore } from "@/frontend/core/pro/store/useEarnFlowStore";
import { noteProSheetShown } from "@/frontend/core/pro/store/useProAdStore";
import { useProStore } from "@/frontend/core/pro/store/useProStore";

// Home settles first, and its own check-in (PantryNudgeSheet, 1.2s) goes
// before this.
const OPEN_DELAY_MS = 2000;
const PHOTO_SHARE = 0.4;
const PANEL_OVERLAP = 28;

type EarnProSplashProps = {
  /** Off while something else owns Home (the welcome intro, the spotlight). */
  enabled: boolean;
};

// Once ever, full screen over Home: sharing your ulam earns Pro. For guests
// and free accounts with a reward still to earn; someone on Pro sees it once
// that ends, someone brand new on their second visit (splashDue). Counts as
// seen the moment it shows, on the phone and the account
// (useSeenIntrosStore). Put away, Home keeps a quiet card (EarnProHomeCard).
export function EarnProSplash({ enabled }: EarnProSplashProps) {
  const { offer } = useEarnOffer();
  const isPro = useProStore((s) => s.isPro);
  const proKnown = useProStore((s) => s.checked && s.earnedChecked);
  const returning = useOnboardingStore((s) => s.loaded && !s.justFinished);
  const seenLoaded = useSeenIntrosStore((s) => s.loaded);
  const splash = useIntroOnce("earn-pro-splash");
  // The offer it opened with: held while it shows and slides away.
  const [shown, setShown] = useState<EarnOffer | null>(null);
  const [open, setOpen] = useState(false);
  const picked = useRef<EarnProChoice | null>(null);
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const due = splashDue({ offer, proKnown, isPro, seenLoaded, splashSeen: !splash.due, returning });
  const offerRef = useRef(offer);
  offerRef.current = offer;
  const markSeenRef = useRef(splash.markSeen);
  markSeenRef.current = splash.markSeen;
  useEffect(() => {
    if (!enabled || !focused || !due) return;
    let timer: ReturnType<typeof setTimeout>;
    const attempt = () => {
      timer = setTimeout(() => {
        // Only in a calm moment; otherwise try again a little later.
        const busy = isPopupOpen() || Keyboard.isVisible() || AppState.currentState !== "active" || !!useEarnFlowStore.getState().request;
        if (busy || !offerRef.current) return attempt();
        setShown(offerRef.current);
        setOpen(true);
        markSeenRef.current();
        // A Pro pitch just showed: the Pro ad holds off for a while.
        noteProSheetShown();
      }, OPEN_DELAY_MS);
    };
    attempt();
    return () => clearTimeout(timer);
  }, [enabled, focused, due]);

  const dismiss = () => {
    track("earn_pro_dismissed", { place: "splash" });
    setOpen(false);
  };
  const pick = (choice: EarnProChoice) => {
    picked.current = choice;
    setOpen(false);
  };

  if (!shown) return null;
  return (
    <BottomSheet
      visible={open}
      fullScreen
      onClose={dismiss}
      onClosed={() => {
        const choice = picked.current;
        picked.current = null;
        setShown(null);
        if (choice) openEarnProChoice(choice);
      }}
    >
      <SplashBody offer={shown} onPick={pick} onDismiss={dismiss} />
      <StatusBar style="light" />
    </BottomSheet>
  );
}

function SplashBody({ offer, onPick, onDismiss }: { offer: EarnOffer; onPick: (choice: EarnProChoice) => void; onDismiss: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const copy = splashCopy(offer);
  const lead = leadChoice(offer) ?? "post";
  return (
    <View className="flex-1 bg-white">
      <ScrollView className="flex-1" bounces={false} showsVerticalScrollIndicator={false}>
        <Image source={require("@/assets/mock-adobo-meal.jpg")} style={{ width: "100%", height: height * PHOTO_SHARE }} contentFit="cover" />
        <View className="rounded-t-3xl bg-white px-6 pb-4" style={{ marginTop: -PANEL_OVERLAP }}>
          <View className="-mt-5 flex-row items-center gap-2 self-start rounded-full bg-accent px-4 py-2.5">
            <Gift color={colors.white} size={18} strokeWidth={2.5} />
            <Text className="font-inter-bold text-body-lg text-white">{copy.pill}</Text>
          </View>
          <View className="mt-5">
            <AppText variant="sectionTitle" dot>
              {copy.title}
            </AppText>
            <Text className="mt-2 font-inter-regular text-body text-ink-subtle">{copy.body}</Text>
          </View>
          <View className="mt-5">
            <EarnProOffer offer={offer} place="splash" heading={null} onPick={onPick} />
          </View>
        </View>
      </ScrollView>

      <View className="gap-4 px-6 pb-4 pt-3">
        <Button
          label={copy.button}
          variant="secondary"
          onPress={() => {
            noteEarnPick(lead, "splash");
            onPick(lead);
          }}
        />
        <Pressable onPress={onDismiss} accessibilityRole="button" hitSlop={8} className="self-center active:opacity-60">
          <Text className="font-inter-semibold text-body text-ink-subtle">Maybe later</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={8}
        className="absolute right-5 h-10 w-10 items-center justify-center rounded-full bg-white active:opacity-60"
        style={{ top: insets.top + 8 }}
      >
        <X color={colors.ink.emphasis} size={20} />
      </Pressable>
    </View>
  );
}

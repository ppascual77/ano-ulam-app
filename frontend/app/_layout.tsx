import "../../global.css";

import { useEffect, useCallback, useRef } from "react";
import { AppState, View, LogBox } from "react-native";
import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import * as SplashScreen from "expo-splash-screen";
import * as WebBrowser from "expo-web-browser";
import { useFonts } from "expo-font";
import {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from "@expo-google-fonts/inter";
// Scoped exception to "one family, whole app" — just for RandomMealPuller's
// handwritten "Surprise me" paper tag, not general app typography.
import { Caveat_700Bold } from "@expo-google-fonts/caveat";

import { queryClient } from "@/lib/queryClient";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/frontend/features/auth/store/useAuthStore";
import { useReduceMotion, useReduceMotionStore } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { useSeenIntrosStore } from "@/frontend/core/preferences/store/useSeenIntrosStore";
import { useOnboardingStore } from "@/frontend/core/preferences/store/useOnboardingStore";
import { adoptGuestPreferences, forgetSessionPreferences, loadGuestPreferences } from "@/frontend/core/preferences/hooks/usePreferences";
import { DotHandoffOverlay, GlobalToast } from "@/frontend/components/ui";
import { AuthActivityOverlay } from "@/frontend/features/auth/components/AuthActivityOverlay";
import { GlobalLoginGate, PendingSaveReplay } from "@/frontend/features/auth/components/GlobalLoginGate";
import { RewardCelebration } from "@/frontend/core/pro/components/RewardCelebration";
import { EarnFlowHost } from "@/frontend/core/pro/components/EarnFlowHost";
import { ProAdHost } from "@/frontend/core/pro/components/ProAdHost";
import { adTouchEnd, adTouchStart } from "@/frontend/core/pro/store/useProAdStore";
import { usePushTokenSync } from "@/frontend/core/notifications/hooks/usePushPermission";
import { PushTapRouter } from "@/frontend/core/notifications/components/PushTapRouter";
import { GlobalCookResume } from "@/frontend/core/meals/components/detail/GlobalCookResume";
import { startLiveTimerSync } from "@/frontend/core/meals/store/liveTimerSync";
import { AndroidPushAsk } from "@/frontend/core/notifications/components/AndroidPushAsk";
import { identifyUser, resetUser, track } from "@/frontend/core/analytics/analytics";
import { SaveLimitSheet } from "@/frontend/core/saved/components/SaveLimitSheet";
import { SaveFeedbackLayer } from "@/frontend/core/saved/components/SaveFeedbackLayer";
import { GroceryListSheetHost } from "@/frontend/core/grocery/components/GroceryListSheetHost";
import { noteTouch, useSaveFeedbackStore } from "@/frontend/core/saved/store/useSaveFeedbackStore";
import { useProStore } from "@/frontend/core/pro/store/useProStore";
import { useSurpriseMeStore } from "@/frontend/core/preferences/store/useSurpriseMeStore";
import { DotRevealOverlay } from "@/frontend/features/onboarding/components/DotReveal";

// Required for the Google sign-in browser-redirect flow's web fallback path;
// harmless no-op on native. https://supabase.com/docs/guides/auth/native-mobile-deep-linking
WebBrowser.maybeCompleteAuthSession();

SplashScreen.preventAutoHideAsync();

// NativeWind (react-native-css-interop) registers className support for every
// core component at startup, ImageBackground included, and merely touching it
// makes React Native print its "ImageBackground is deprecated" warning. The app
// never uses ImageBackground; hidden until NativeWind stops touching it.
LogBox.ignoreLogs(["ImageBackground is deprecated"]);

export default function RootLayout() {
  // Signed in with notifications allowed: this phone's push token stays
  // saved to the account (recipe approval pushes).
  usePushTokenSync();
  const [fontsLoaded, fontError] = useFonts({
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Caveat_700Bold,
  });

  // Settings' "Reduce motion": loaded once here, read by each animation
  // that it shortens (useReduceMotion).
  const loadReduceMotion = useReduceMotionStore((s) => s.load);
  // The user's choice, else the phone's: what the dot handoff follows.
  const reduceMotionOn = useReduceMotion();
  // Settings' "Surprise me" (Home's pull-down tag), read by HomeScreen.
  const loadSurpriseMe = useSurpriseMeStore((s) => s.load);
  // Which page intros have played (each plays once).
  const loadSeenIntros = useSeenIntrosStore((s) => s.load);
  // Save feedback's Profile dot and how many hint toasts have shown.
  const loadSaveFeedback = useSaveFeedbackStore((s) => s.load);
  // The App Store subscription (RevenueCat), prices and trial eligibility.
  const loadPro = useProStore((s) => s.load);
  useEffect(() => {
    void loadReduceMotion();
    void loadSurpriseMe();
    void loadSeenIntros();
    void loadSaveFeedback();
    void loadPro();
    // A guest's preferences (onboarding picks), kept on the phone.
    void loadGuestPreferences();
  }, [loadReduceMotion, loadSurpriseMe, loadSeenIntros, loadSaveFeedback, loadPro]);

  const authLoading = useAuthStore((s) => s.loading);
  // Seen page intros follow the account: synced once the first session
  // check is done, and again on every sign-in or sign-out.
  const sessionUserId = useAuthStore((s) => s.session?.user.id ?? null);
  // Same check as useAuth's isAdmin (the app_metadata role, which only the
  // service role can set). Guards the admin routes below.
  const isAdmin = useAuthStore((s) => s.session?.user.app_metadata?.role === "admin");
  const syncSeenIntros = useSeenIntrosStore((s) => s.syncAccount);
  // Cook timers on the lock screen (Live Activity / Android notification).
  useEffect(() => startLiveTimerSync(), []);
  useEffect(() => {
    if (!authLoading) void syncSeenIntros(sessionUserId);
  }, [authLoading, sessionUserId, syncSeenIntros]);
  // Signing in: a guest's preferences go to the account if it has none yet.
  // Signing out: back to the guest's own (or the defaults).
  useEffect(() => {
    if (authLoading) return;
    if (sessionUserId) void adoptGuestPreferences(sessionUserId);
    else forgetSessionPreferences();
  }, [authLoading, sessionUserId]);
  // Analytics follow the account too: events after sign-in belong to it, and
  // signing out starts a fresh anonymous id.
  // (Only an actual sign-out resets: a guest keeps one id across launches,
  // so guest retention can be measured.)
  const analyticsUser = useRef<string | null>(null);
  useEffect(() => {
    if (authLoading) return;
    if (sessionUserId) identifyUser(sessionUserId);
    else if (analyticsUser.current) resetUser();
    analyticsUser.current = sessionUserId;
  }, [authLoading, sessionUserId]);
  // app_opened: once the first session check is done, then every return to
  // the front.
  useEffect(() => {
    if (authLoading) return;
    track("app_opened", {});
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      track("app_opened", {});
      // Pro can change while the app is away (earned days ending or
      // cleared, a subscription bought or cancelled in Apple's screen):
      // re-check on every return, not just in Settings, so no Pro gate runs
      // on a stale answer.
      useProStore.getState().refresh();
    });
    return () => sub.remove();
    // Only after the first session check.
  }, [authLoading]);
  // Pro follows the account the same way (RevenueCat logs in as the user).
  const setProUser = useProStore((s) => s.setUser);
  useEffect(() => {
    if (!authLoading) void setProUser(sessionUserId);
  }, [authLoading, sessionUserId, setProUser]);
  // Onboarding done on this phone: read before the first screen renders.
  const onboardingLoaded = useOnboardingStore((s) => s.loaded);
  useEffect(() => {
    void useOnboardingStore.getState().load();
  }, []);
  const setSession = useAuthStore((s) => s.setSession);
  const setLoading = useAuthStore((s) => s.setLoading);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.subscription.unsubscribe();
  }, [setSession, setLoading]);

  const onLayoutRootView = useCallback(async () => {
    if ((fontsLoaded || fontError) && !authLoading && onboardingLoaded) {
      await SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, authLoading, onboardingLoaded]);

  useEffect(() => {
    onLayoutRootView();
  }, [onLayoutRootView]);

  if ((!fontsLoaded && !fontError) || authLoading || !onboardingLoaded) {
    return null;
  }

  return (
    // iPhone only (app.json supportsTablet: false): iPad runs it as an
    // iPhone app, scaled by iOS, so no letterbox here.
    <View style={{ flex: 1 }}>
      {/* onTouchStart/End see every touch on its way through (they don't
          take it): a save flies from the tap that triggered it, and taps
          are counted for the Pro ad (useProAdStore). */}
      <View
        style={{ flex: 1 }}
        onTouchStart={(e) => {
          noteTouch(e.nativeEvent.pageX, e.nativeEvent.pageY);
          adTouchStart(e.nativeEvent.pageX, e.nativeEvent.pageY);
        }}
        onTouchEnd={(e) => adTouchEnd(e.nativeEvent.pageX, e.nativeEvent.pageY)}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          {/* Reanimated never blanket-skips animations, even with the
              phone's reduce motion on: that froze everything (fades, skeleton
              pulses, nudges). Reduce motion is handled per animation instead
              (useReduceMotion): the big moves (page intros, the tab slide,
              numbers rolling) go, the small ones stay. */}
          <ReducedMotionConfig mode={ReduceMotion.Never} />
          <SafeAreaProvider>
            <QueryClientProvider client={queryClient}>
              <Stack screenOptions={{ headerShown: false }}>
                {/* Fades in (instead of sliding), so onboarding's page
                    indicator dot appears to stay put as Home's welcome
                    intro takes it over. */}
                {/* No swipe back: the Intro screen sits under Home once
                    onboarding replaces itself with it, and swiping there
                    would offer onboarding again. */}
                <Stack.Screen name="(tabs)" options={{ animation: "fade", gestureEnabled: false }} />
                {/* Swapped in under Get Started's orange dot while it fills
                    the screen (DotReveal), so no transition of its own. With
                    reduce motion there's no dot: a plain fade. */}
                <Stack.Screen name="onboarding" options={{ animation: reduceMotionOn ? "fade" : "none" }} />
                {/* The full Pro page slides up over whatever opened it. */}
                <Stack.Screen name="pro" options={{ presentation: "fullScreenModal" }} />
                {/* Settings' "How AnoUlam works": slides up over Settings.
                    A regular screen with a bottom-up slide, not a native
                    fullScreenModal: inside that, the slides' SafeAreaView got
                    no insets (Skip landed in the status bar). */}
                <Stack.Screen name="onboarding-tour" options={{ animation: reduceMotionOn ? "fade" : "slide_from_bottom", gestureEnabled: false }} />
                {/* A tap on the lock-screen timer: hands off to cook mode and
                    steps straight back, so no transition of its own. */}
                <Stack.Screen name="cook-timer" options={{ animation: "none", gestureEnabled: false }} />
                {/* Admin screens: only reachable with the admin role. A direct
                    link (anoulam://manage-meals) from anyone else lands on the
                    first open route instead, and signing out of an admin
                    account while on one leaves it. The database refuses
                    non-admin writes anyway (RLS); this keeps the screens
                    themselves closed. */}
                <Stack.Protected guard={isAdmin}>
                  <Stack.Screen name="manage-users" />
                  <Stack.Screen name="manage-meals" />
                  <Stack.Screen name="manage-ingredients" />
                  <Stack.Screen name="da-prices" />
                  <Stack.Screen name="seed-meal" />
                  <Stack.Screen name="edit-meal/[id]" />
                  <Stack.Screen name="review-recipes" />
                  <Stack.Screen name="reported-posts" />
                  <Stack.Screen name="send-push" />
                </Stack.Protected>
              </Stack>
              {/* Above every screen: a title dot flying to the next screen's. */}
              <DotHandoffOverlay enabled={!reduceMotionOn} />
              {/* Get Started's dot opening onto onboarding. */}
              <DotRevealOverlay />
              {/* A saved meal flying into the Profile tab. */}
              <SaveFeedbackLayer />
              {/* App-wide toasts (e.g. "Saved to your Profile"). */}
              <GlobalToast />
              {/* Full screen while a sign-in finishes or a log-out runs. */}
              {/* A guest's save (any screen): the login sheet, then the save. */}
              <GlobalLoginGate />
              {/* A free account saving past the cap: the Pro pitch. */}
              <SaveLimitSheet />
              {/* The grocery list, from Home's cart or a save toast. */}
              <GroceryListSheetHost />
              <PendingSaveReplay />
              {/* A Pro reward landing (first photo post, first approved recipe). */}
              <RewardCelebration />
              {/* From any Pro prompt to earning it: sign in, then the post composer. */}
              <EarnFlowHost />
              {/* A tapped cook timer notification: the meal and its cook mode, from anywhere. */}
              <GlobalCookResume />
              {/* Now and then, for free users: one Pro feature. */}
              <ProAdHost />
              {/* A tapped price push opens Price Watch. */}
              <PushTapRouter />
              {/* Android, once, after a save: the notification ask. */}
              <AndroidPushAsk />
              <AuthActivityOverlay />
            </QueryClientProvider>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </View>
    </View>
  );
}

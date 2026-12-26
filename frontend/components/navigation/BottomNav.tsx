import { useEffect, useRef } from "react";
import { Platform, Pressable, StyleSheet, View, type ViewInstance } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { router, usePathname } from "expo-router";
import { CircleUserRound, House, Lock, Search, TrendingUp, Utensils } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { ActivePill, AppText, Avatar, Dropdown } from "@/frontend/components/ui";
import { NAV_HEIGHT, NAV_SIDE, useNavSpace } from "./useNavSpace";
import { useTabBarStore } from "./useTabBarStore";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { useDisplayName } from "@/frontend/features/auth/hooks/useDisplayName";
import { useMyAvatarUrl } from "@/frontend/features/auth/hooks/useUserProfile";
import { adminMenuItems } from "@/frontend/features/admin/adminMenu";
import { colors } from "@/frontend/constants/theme";
import { registerProfileDot, useSaveFeedbackStore } from "@/frontend/core/saved/store/useSaveFeedbackStore";

type Tab = {
  href: "/home" | "/browse" | "/price-watch";
  label: string;
  icon: LucideIcon;
};

const LEFT_TABS: Tab[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/browse", label: "Browse", icon: Search },
];

const RIGHT_TABS: Tab[] = [{ href: "/price-watch", label: "Price Watch", icon: TrendingUp }];

const LIQUID_GLASS = isLiquidGlassAvailable();
const BAR = { borderRadius: NAV_HEIGHT / 2 };

// light: over the pages (white glass). dark: over Discover's Recipes reel,
// like its Recipes / Community switch (FeedTabs). Liquid glass on iOS 26 (bare
// on light: a fill or border of ours would dull its own bend and shine), a
// frosted blur on older iOS, near-solid on Android.
const TONES = {
  light: {
    fill: LIQUID_GLASS
      ? "border-transparent"
      : Platform.OS === "ios"
        ? "border-ink-emphasis/10 bg-white/60"
        : "border-ink-emphasis/10 bg-white/95",
    label: "text-ink",
    activeLabel: "text-primary",
    icon: colors.ink.normal,
  },
  dark: {
    fill: LIQUID_GLASS ? "border-white/20 bg-black/20" : Platform.OS === "ios" ? "border-white/20 bg-black/30" : "border-white/20 bg-black/80",
    label: "text-white/85",
    activeLabel: "text-white",
    icon: "rgba(255,255,255,0.85)",
  },
} as const;
type Tone = keyof typeof TONES;

// One line, shrunk to fit its fifth of the bar: at the bigger text sizes
// "Price Watch" would otherwise wrap out of the bar's fixed height.
function TabLabel({ active, tone, children }: { active: boolean; tone: Tone; children: string }) {
  return (
    <AppText
      variant="navLabel"
      numberOfLines={1}
      adjustsFontSizeToFit
      className={`px-0.5 text-center ${active ? `font-inter-semibold ${TONES[tone].activeLabel}` : TONES[tone].label}`}
    >
      {children}
    </AppText>
  );
}

// Active tab: a soft rounded pill behind the icon plus a semibold primary
// label, so it's obvious at a glance, not just a color change.
// `dot`: an orange dot on the icon (Price Watch: a new price drop alert).
function TabButton({ href, label, icon: Icon, dot = false, tone }: Tab & { dot?: boolean; tone: Tone }) {
  const active = usePathname() === href;

  return (
    <Pressable
      onPress={() => router.navigate(href)}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      className="h-full flex-1 items-center justify-center gap-1"
    >
      <View className="h-8 w-14 items-center justify-center">
        <ActivePill active={active} onGlass />
        <Icon color={active ? colors.primary : TONES[tone].icon} size={22} strokeWidth={active ? 2.4 : 2} />
        {dot && (
          <View
            pointerEvents="none"
            className="absolute rounded-full border-2 border-white bg-accent"
            style={{ top: 0, right: 12, width: DOT_SIZE, height: DOT_SIZE }}
          />
        )}
      </View>
      <TabLabel active={active} tone={tone}>
        {label}
      </TabLabel>
    </Pressable>
  );
}

// Every tab's path: on any other route a pushed screen covers the tab bar.
const TAB_PATHS = ["/home", "/browse", "/discover", "/price-watch", "/profile"];

// A save landing: the avatar squashes, then pops back past full size.
const POP_SPRING = { damping: 8, stiffness: 320, mass: 0.6 };
const DOT_SIZE = 10;

// Without a session (dev on a device): the same mock name the rest of the
// app uses.
const NAV_AVATAR = 24;

// The last tab (it took Meal Planner's spot, 2026-10-10: saved meals, the
// grocery list and pantry get used daily; the planner is a weekly Pro task,
// opened from Home's "Plan your week" card). Shows the user's avatar or
// initials, on the same soft pill as the other tabs when active, with an orange dot while there's a
// newly saved meal the Saved tab hasn't shown yet. Admins get the admin menu (opening
// upward); everyone else goes straight to their profile.
function ProfileTabButton({ tone }: { tone: Tone }) {
  const pathname = usePathname();
  const active = pathname === "/profile";
  const { session, isAdmin } = useAuth();
  const isGuest = !session;
  const name = useDisplayName().fullName ?? "";
  const avatarUrl = useMyAvatarUrl() ?? undefined;

  // Save feedback (see useSaveFeedbackStore): a saved meal flies into the
  // dot's spot, the avatar pops as it lands, and the orange dot stays until
  // the Saved tab has been seen.
  const unseen = useSaveFeedbackStore((s) => s.unseen);
  const landed = useSaveFeedbackStore((s) => s.landed);
  const dotRef = useRef<ViewInstance>(null);
  useEffect(() => {
    registerProfileDot(dotRef.current, TAB_PATHS.includes(pathname));
  }, [pathname]);
  useEffect(() => () => registerProfileDot(null, false), []);

  const pop = useSharedValue(1);
  useEffect(() => {
    if (landed === 0) return;
    pop.value = withSequence(withTiming(0.88, { duration: 90 }), withSpring(1, POP_SPRING));
  }, [landed, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const dot = useSharedValue(unseen ? 1 : 0);
  useEffect(() => {
    dot.value = unseen ? withSpring(1, POP_SPRING) : withTiming(0, { duration: 160 });
  }, [unseen, dot]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: Math.min(dot.value, 1), transform: [{ scale: dot.value }] }));

  const content = (
    <View className="items-center justify-center gap-1">
      <View className="h-8 w-14 items-center justify-center">
        {/* The same active pill as the other tabs, behind the avatar (or,
            for a guest with no face to show, a line icon like its
            neighbors). */}
        <ActivePill active={active} onGlass />
        <Animated.View style={popStyle}>
          {isGuest ? (
            <CircleUserRound
              color={active ? colors.primary : TONES[tone].icon}
              size={22}
              strokeWidth={active ? 2.4 : 2}
            />
          ) : (
            // A thin white edge lifts it off the pill; it fits the 32px slot,
            // so the label keeps its usual gap (the old green ring didn't).
            <View className="rounded-full border-2 border-white">
              <Avatar name={name} imageUri={avatarUrl} size={NAV_AVATAR} />
            </View>
          )}
          {/* Always laid out (just hidden), so the flight can measure it. */}
          <View
            ref={dotRef}
            collapsable={false}
            pointerEvents="none"
            style={{ position: "absolute", top: 0, right: 0, width: DOT_SIZE, height: DOT_SIZE }}
          >
            <Animated.View style={[{ flex: 1 }, dotStyle]}>
              <View className="flex-1 rounded-full border-2 border-white bg-accent" />
            </Animated.View>
          </View>
        </Animated.View>
      </View>
      <TabLabel active={active} tone={tone}>
        Profile
      </TabLabel>
    </View>
  );

  if (isAdmin) {
    return (
      <View className="flex-1 items-center" accessibilityRole="tab" accessibilityState={{ selected: active }}>
        <Dropdown
          trigger={content}
          placement="above"
          headerLabel="Admin"
          headerIcon={<Lock color={colors.ink.subtle} size={16} />}
          items={adminMenuItems()}
        />
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => router.navigate("/profile")}
      accessibilityRole="tab"
      accessibilityLabel={unseen ? "Profile, new saved meal" : "Profile"}
      accessibilityState={{ selected: active }}
      className="h-full flex-1 items-center justify-center"
    >
      {content}
    </Pressable>
  );
}

// The featured tab: its pill is always filled green, since it's the app's
// primary action; the label says whether it's the open one, like the others.
function DiscoverTabButton({ tone }: { tone: Tone }) {
  const active = usePathname() === "/discover";
  return (
    <Pressable
      onPress={() => router.navigate("/discover")}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      className="h-full flex-1 items-center justify-center gap-1"
    >
      <View className="h-8 w-14 items-center justify-center rounded-full bg-primary">
        <Utensils color={colors.white} size={22} strokeWidth={active ? 2.4 : 2} />
      </View>
      <TabLabel active={active} tone={tone}>
        Discover
      </TabLabel>
    </Pressable>
  );
}

// Rendered as the Tabs navigator's custom tabBar (see app/(tabs)/_layout.tsx),
// so it stays mounted across tab switches instead of sliding with each
// screen's content. A glass capsule floating over the page: it takes no room
// of its own, so the page runs to the screen's bottom edge behind it, and
// each screen keeps its last content clear with useNavSpace.
export function BottomNav() {
  const { bottom } = useNavSpace();
  const reelShowing = useTabBarStore((s) => s.reelShowing);
  const tone: Tone = usePathname() === "/discover" && reelShowing ? "dark" : "light";
  // Hidden under a full-screen moment (see useTabBarStore); fades back in.
  const hidden = useTabBarStore((s) => s.hidden);
  const shownValue = useSharedValue(hidden ? 0 : 1);
  useEffect(() => {
    shownValue.value = hidden ? 0 : withTiming(1, { duration: 250 });
  }, [hidden, shownValue]);
  const navStyle = useAnimatedStyle(() => ({ opacity: shownValue.value }));
  return (
    <Animated.View
      style={[{ position: "absolute", left: NAV_SIDE, right: NAV_SIDE, bottom, height: NAV_HEIGHT }, navStyle]}
      pointerEvents={hidden ? "none" : "auto"}
    >
      {/* The shadow sits on this wrapper: the bar's own overflow-hidden
          (which rounds the glass) would clip it on iOS. */}
      <View className="flex-1 rounded-full shadow-lg">
        <View style={BAR} className={`flex-1 flex-row items-center overflow-hidden border px-1.5 ${TONES[tone].fill}`}>
          {/* Not while hidden: glass first drawn at zero opacity can stay
              blank, so it mounts as the bar fades in. */}
          {LIQUID_GLASS && !hidden && (
            <GlassView
              glassEffectStyle={tone === "dark" ? "clear" : "regular"}
              // Pinned to our tone: left on auto, it follows the phone's
              // dark mode, under labels that stay dark.
              colorScheme={tone}
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, BAR]}
            />
          )}
          {!LIQUID_GLASS && Platform.OS === "ios" && (
            <BlurView intensity={60} tint={tone} pointerEvents="none" style={[StyleSheet.absoluteFill, BAR]} />
          )}
          {LEFT_TABS.map((tab) => (
            <TabButton key={tab.href} {...tab} tone={tone} />
          ))}
          <DiscoverTabButton tone={tone} />
          {RIGHT_TABS.map((tab) => (
            <TabButton key={tab.href} {...tab} tone={tone} />
          ))}
          <ProfileTabButton tone={tone} />
        </View>
      </View>
    </Animated.View>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image, type ImageSource } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { setStatusBarHidden } from "expo-status-bar";
import * as Linking from "expo-linking";
import Constants from "expo-constants";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import Svg, { Circle, ClipPath, Defs, G, Image as SvgImage, Path, RadialGradient, Stop } from "react-native-svg";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { openedFromPushTap } from "@/frontend/core/notifications/push";
import { setLaunchIntroPhase, useLaunchIntroStore } from "./useLaunchIntroStore";
import { MARK_PATH, MARK_RATIO, MARK_VIEW_BOX } from "./markPath";
import {
  BLACKOUT_MS,
  FLASH_PEAK_MS,
  FLIP_CUTS,
  FLIP_START_MS,
  MARK_FALL_MS,
  MARK_LANDED_MS,
  MARK_PHOTO_CUTS,
  MARK_SOLID_MS,
  MARK_SOLID_START_MS,
  OUT_MS,
  OUT_START_MS,
  QUESTION,
  REVEAL_START_MS,
  RUSH_END_MS,
  RUSH_START_MS,
  SKIP_FADE_MS,
  SPLASH_HOLD_MS,
  TOTAL_MS,
  TYPE_CHAR_MS,
  TYPE_END_MS,
  TYPE_START_MS,
  progress,
} from "./introTimeline";

// The launch intro: a short title sequence on every cold start, in the
// spirit of a film studio's opening. It asks the app's question ("Ano'ng
// ulam natin?"), answers with a flip-book of ulam cut faster and faster,
// bursts into light, and lands on the AnoUlam mark, its fork question mark
// filled with the same dishes before it settles into the logo. The beats
// and their timings are in introTimeline.ts. No sound: it plays silent.
//
// It starts as the native splash drawn again, so the hand-over from the
// splash is invisible, then plays over the app as it loads underneath. A
// tap anywhere skips it. It steps aside entirely with Reduce motion, and
// when the app was opened by a notification or a link (the tap should land
// where it points, not behind a title card).
//
// Everything is driven by one clock on the UI thread (`t`, in ms): every
// layer is mounted from the start and only shown, hidden or moved by its
// own slice of the timeline, so no frame waits on JS or an image decode.

const P = {
  adobo: require("@/assets/intro/adobo-plate.jpg"),
  kaldereta: require("@/assets/intro/kaldereta.jpg"),
  kareKare: require("@/assets/intro/kare-kare.jpg"),
  sinigang: require("@/assets/intro/sinigang.jpg"),
  lumpia: require("@/assets/intro/lumpiang-shanghai.jpg"),
  pinakbet: require("@/assets/intro/pinakbet.jpg"),
  chopSuey: require("@/assets/intro/chop-suey.jpg"),
  sariwa: require("@/assets/intro/lumpiang-sariwa.jpg"),
  sitaw: require("@/assets/intro/adobong-sitaw.jpg"),
  silog: require("@/assets/intro/budget.jpg"),
  bbq: require("@/assets/intro/high-protein.jpg"),
} satisfies Record<string, ImageSource | number>;

// One flip-book frame: a full-bleed photo, or panels (stacked or side by
// side), graded with a brand color, some with the dish's name sliding by.
type Frame = {
  layout: "full" | "stack" | "row";
  photos: (ImageSource | number)[];
  tint: string;
  blend: "overlay" | "multiply" | "soft-light";
  word?: string;
};
const FRAMES: Frame[] = [
  { layout: "full", photos: [P.kaldereta], tint: colors.festive.red, blend: "overlay", word: "KALDERETA" },
  { layout: "stack", photos: [P.sinigang, P.pinakbet], tint: colors.primary, blend: "overlay", word: "SINIGANG" },
  { layout: "full", photos: [P.adobo], tint: colors.accent, blend: "overlay", word: "ADOBO" },
  { layout: "row", photos: [P.chopSuey, P.sariwa, P.sitaw], tint: colors.festive.gold, blend: "soft-light" },
  { layout: "full", photos: [P.kareKare], tint: colors.festive.gold, blend: "overlay", word: "KARE-KARE" },
  { layout: "full", photos: [P.lumpia], tint: colors.accent, blend: "overlay", word: "LUMPIA" },
  { layout: "stack", photos: [P.silog, P.bbq], tint: colors.festive.red, blend: "multiply" },
  { layout: "full", photos: [P.pinakbet], tint: colors.primary, blend: "overlay", word: "PINAKBET" },
  { layout: "full", photos: [P.sinigang], tint: colors.festive.gold, blend: "soft-light" },
  { layout: "row", photos: [P.kaldereta, P.adobo, P.kareKare], tint: colors.festive.red, blend: "overlay" },
  { layout: "full", photos: [P.bbq], tint: colors.accent, blend: "multiply" },
  { layout: "full", photos: [P.chopSuey], tint: colors.primary, blend: "overlay" },
  { layout: "stack", photos: [P.lumpia, P.sariwa], tint: colors.festive.gold, blend: "overlay" },
  { layout: "full", photos: [P.kaldereta], tint: colors.accent, blend: "overlay" },
  { layout: "full", photos: [P.silog], tint: colors.festive.red, blend: "multiply" },
  { layout: "full", photos: [P.adobo], tint: colors.festive.gold, blend: "overlay" },
];
// The photos that flash inside the mark as it falls, then the cream fill.
const MARK_PHOTOS = [P.adobo, P.kareKare, P.sinigang, P.lumpia, P.kaldereta, P.pinakbet, P.bbq, P.chopSuey, P.adobo];

// The light rush: streaks shooting out from the center, at fixed
// (scattered, not random per launch) angles, lengths and delays.
const STREAKS = Array.from({ length: 22 }, (_, i) => ({
  angle: (i * 137.5) % 360,
  thick: 2 + ((i * 7) % 5),
  delay: ((i * 53) % 9) * 22,
  reach: 0.55 + ((i * 31) % 10) / 22,
}));

// Same as IntroScreen's SplashStandIn: the native splash's icon (app.json).
const SPLASH_ICON_WIDTH = 120;
const SPLASH_ICON_RATIO = 358 / 512;

const APP_SCHEME = (() => {
  const scheme = Constants.expoConfig?.scheme;
  return Array.isArray(scheme) ? scheme[0] : (scheme ?? "anoulam");
})();

const CENTER = { alignItems: "center", justifyContent: "center" } as const;

const AnimatedSvgImage = Animated.createAnimatedComponent(SvgImage);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const easeOutQuart = (x: number) => {
  "worklet";
  return 1 - Math.pow(1 - x, 4);
};

/** Mount once at the app root, after the other overlays (it covers them). */
export function LaunchIntro() {
  const phase = useLaunchIntroStore((s) => s.phase);
  const reduceMotion = useReduceMotion();
  // Decide once, at launch: play, or step aside.
  const [verdict, setVerdict] = useState<"checking" | "play" | "skip">("checking");
  useEffect(() => {
    if (reduceMotion) {
      setVerdict("skip");
      return;
    }
    let cancelled = false;
    // Answers from these come in a few ms, while the splash look holds;
    // at worst it just plays.
    const opened = Promise.all([openedFromPushTap(), openedFromLink()]).then(([push, link]) => push || link);
    const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 400));
    void Promise.race([opened, timeout]).then((skip) => {
      if (!cancelled) setVerdict(skip ? "skip" : "play");
    });
    return () => {
      cancelled = true;
    };
    // Only at launch: turning Reduce motion on later doesn't matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (verdict === "skip") setLaunchIntroPhase("done");
  }, [verdict]);

  if (phase === "done" || verdict === "skip") return null;
  return <IntroSequence ready={verdict === "play"} />;
}

async function openedFromLink(): Promise<boolean> {
  try {
    const url = await Linking.getInitialURL();
    if (!url) return false;
    // Only the app's own links (anoulam://cook-timer from the lock screen,
    // a shared meal): a dev build or Expo Go opens through its own launcher
    // URL, and that's no link.
    const { scheme, hostname, path } = Linking.parse(url);
    return scheme === APP_SCHEME && !!(hostname || path);
  } catch {
    return false;
  }
}

function IntroSequence({ ready }: { ready: boolean }) {
  const { width: W, height: H } = useWindowDimensions();
  const t = useSharedValue(0);
  const skipFade = useSharedValue(1);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setStatusBarHidden(false, "fade");
    setLaunchIntroPhase("done");
  };

  useEffect(() => {
    if (!ready) return;
    setLaunchIntroPhase("playing");
    setStatusBarHidden(true, "fade");
    t.value = withTiming(TOTAL_MS, { duration: TOTAL_MS, easing: Easing.linear }, (done) => {
      if (done) scheduleOnRN(finish);
    });
    return () => cancelAnimation(t);
    // Starts once, when ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const skip = () => {
    if (!ready || finished.current) return;
    skipFade.value = withTiming(0, { duration: SKIP_FADE_MS, easing: Easing.out(Easing.quad) }, (done) => {
      if (done) scheduleOnRN(finish);
    });
  };

  const rootStyle = useAnimatedStyle(() => ({
    opacity: (1 - progress(t.value, OUT_START_MS, OUT_MS)) * skipFade.value,
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, rootStyle]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityLabel="Skip intro" accessibilityRole="button">
        <SplashLayer t={t} />
        <QuestionLayer t={t} W={W} H={H} />
        {FRAMES.map((frame, i) => (
          <FlipFrame key={i} t={t} frame={frame} index={i} W={W} />
        ))}
        <RevealLayer t={t} W={W} H={H} />
        <RushLayer t={t} W={W} H={H} />
      </Pressable>
    </Animated.View>
  );
}

// 1. The splash, then lights out.
function SplashLayer({ t }: { t: SharedValue<number> }) {
  // The mark goes first, then the white drops quickly to black (a slow
  // cross-fade would sit in a muddy grey).
  const white = useAnimatedStyle(() => ({
    opacity: 1 - Easing.in(Easing.cubic)(progress(t.value, SPLASH_HOLD_MS + BLACKOUT_MS * 0.35, BLACKOUT_MS * 0.65)),
  }));
  const icon = useAnimatedStyle(() => {
    const p = progress(t.value, SPLASH_HOLD_MS, BLACKOUT_MS * 0.55);
    return { opacity: 1 - p, transform: [{ scale: 1 - 0.1 * Easing.in(Easing.quad)(p) }] };
  });
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.black }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.white }, white]} />
      <View className="absolute inset-0 items-center justify-center">
        <Animated.View style={icon}>
          <Image
            source={require("@/assets/splash-icon.png")}
            style={{ width: SPLASH_ICON_WIDTH, height: SPLASH_ICON_WIDTH / SPLASH_ICON_RATIO }}
            contentFit="contain"
          />
        </Animated.View>
      </View>
    </>
  );
}

// 2. "Ano'ng ulam natin?", typed over a warm glow.
function QuestionLayer({ t, W, H }: { t: SharedValue<number>; W: number; H: number }) {
  const layer = useAnimatedStyle(() => ({
    opacity: t.value < FLIP_START_MS ? 1 : 0,
  }));
  const glow = useAnimatedStyle(() => {
    const p = progress(t.value, SPLASH_HOLD_MS + BLACKOUT_MS * 0.5, FLIP_START_MS - SPLASH_HOLD_MS);
    return { opacity: 0.85 * Easing.out(Easing.quad)(p), transform: [{ scale: 0.75 + 0.4 * p }] };
  });
  const line = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + 0.06 * progress(t.value, TYPE_START_MS, FLIP_START_MS - TYPE_START_MS) }],
  }));
  const size = Math.max(W, H) * 0.9;
  const chars = useMemo(() => QUESTION.split(""), []);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, CENTER, layer]}>
      <Animated.View style={[{ position: "absolute", width: size, height: size }, glow]}>
        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id="ember" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.festive.gold} stopOpacity={0.55} />
              <Stop offset="0.35" stopColor={colors.accent} stopOpacity={0.35} />
              <Stop offset="0.7" stopColor={colors.festive.redDeep} stopOpacity={0.18} />
              <Stop offset="1" stopColor={colors.black} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#ember)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ flexDirection: "row", alignItems: "center" }, line]}>
        <Caret t={t} from={SPLASH_HOLD_MS + BLACKOUT_MS} to={TYPE_START_MS} />
        {chars.map((ch, i) => (
          <TypedChar key={i} t={t} ch={ch} at={TYPE_START_MS + i * TYPE_CHAR_MS} last={i === chars.length - 1} />
        ))}
      </Animated.View>
    </Animated.View>
  );
}

function TypedChar({ t, ch, at, last }: { t: SharedValue<number>; ch: string; at: number; last: boolean }) {
  const style = useAnimatedStyle(() => {
    const p = progress(t.value, at, 60);
    return { opacity: p, transform: [{ translateY: 3 * (1 - p) }] };
  });
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Animated.View style={style}>
        <Text className="font-inter-medium text-heading-lg text-festive-cream">{ch === " " ? "\u00A0" : ch}</Text>
      </Animated.View>
      {/* The caret sits after the newest letter; after the last, it blinks. */}
      <Caret t={t} from={at} to={last ? FLIP_START_MS : at + TYPE_CHAR_MS} blink={last} />
    </View>
  );
}

function Caret({ t, from, to, blink = false }: { t: SharedValue<number>; from: number; to: number; blink?: boolean }) {
  const style = useAnimatedStyle(() => {
    const on = t.value >= from && t.value < to;
    const lit = !blink || Math.floor((t.value - from) / 260) % 2 === 0;
    return { opacity: on && lit ? 1 : 0 };
  });
  return (
    <Animated.View
      style={[{ position: "absolute", right: -3, width: 2, height: 32, backgroundColor: colors.festive.gold }, style]}
    />
  );
}

// 3. One flip-book frame.
function FlipFrame({ t, frame, index, W }: { t: SharedValue<number>; frame: Frame; index: number; W: number }) {
  const cut = FLIP_CUTS[index];
  // The last frame holds under the flash, so there's never a black gap.
  const end = index === FLIP_CUTS.length - 1 ? FLASH_PEAK_MS : cut.end;
  const dir = index % 2 === 0 ? 1 : -1;
  const show = useAnimatedStyle(() => ({ opacity: t.value >= cut.start && t.value < end ? 1 : 0 }));
  // A push in, drifting sideways, as each frame plays.
  const drift = useAnimatedStyle(() => {
    const p = progress(t.value, cut.start, end - cut.start);
    return { transform: [{ scale: 1.16 - 0.12 * p }, { translateX: dir * 14 * (p - 0.5) }] };
  });
  const word = useAnimatedStyle(() => {
    const p = progress(t.value, cut.start, end - cut.start);
    return { transform: [{ translateX: -dir * (W * 0.12) * (p - 0.5) }] };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.black, overflow: "hidden" }, show]}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { flexDirection: frame.layout === "row" ? "row" : "column", gap: 3 }, drift]}
      >
        {frame.photos.map((src, i) => (
          <Image key={i} source={src} style={{ flex: 1 }} contentFit="cover" />
        ))}
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: frame.tint, opacity: 0.55, mixBlendMode: frame.blend }]} />
      <LinearGradient
        colors={[`${colors.black}CC`, `${colors.black}00`, `${colors.black}00`, `${colors.black}D9`]}
        locations={[0, 0.3, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      {frame.word ? (
        <View style={[StyleSheet.absoluteFill, { justifyContent: "flex-end", paddingBottom: "22%" }]}>
          <Animated.View style={[{ width: W * 2, marginLeft: -W / 2, alignItems: "center" }, word]}>
            <Text
              numberOfLines={1}
              className="font-inter-extrabold text-hero tracking-display text-festive-cream"
              style={{ opacity: 0.92, mixBlendMode: "overlay" }}
            >
              {frame.word}
            </Text>
          </Animated.View>
        </View>
      ) : null}
    </Animated.View>
  );
}

// 4. Streaks of light out of the center, peaking in a flash.
function RushLayer({ t, W, H }: { t: SharedValue<number>; W: number; H: number }) {
  const diag = Math.hypot(W, H);
  const flash = useAnimatedStyle(() => {
    const up = progress(t.value, RUSH_START_MS + 60, FLASH_PEAK_MS - RUSH_START_MS - 60);
    const down = progress(t.value, FLASH_PEAK_MS, RUSH_END_MS - FLASH_PEAK_MS);
    return { opacity: Easing.in(Easing.cubic)(up) * (1 - Easing.out(Easing.quad)(down)) };
  });
  return (
    <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
      {STREAKS.map((s, i) => (
        <Streak key={i} t={t} streak={s} diag={diag} />
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.festive.cream }, flash]} />
    </View>
  );
}

function Streak({ t, streak, diag }: { t: SharedValue<number>; streak: (typeof STREAKS)[number]; diag: number }) {
  const len = diag * 0.42 * streak.reach;
  const start = RUSH_START_MS + streak.delay;
  const life = FLASH_PEAK_MS + 120 - start;
  const style = useAnimatedStyle(() => {
    const p = progress(t.value, start, life);
    const shown = p > 0 && p < 1;
    return {
      opacity: shown ? Math.sin(Math.PI * p) : 0,
      transform: [
        { rotate: `${streak.angle}deg` },
        { translateX: 30 + diag * 0.55 * Easing.in(Easing.quad)(p) },
        { scaleX: 0.2 + 0.8 * p },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", width: len, height: streak.thick }, style]}>
      <LinearGradient
        colors={[`${colors.festive.gold}00`, colors.festive.gold, colors.festive.cream]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ flex: 1, borderRadius: streak.thick }}
      />
    </Animated.View>
  );
}

// 5. The mark falls back from the camera, photos flashing inside it, and
// settles into the logo.
function RevealLayer({ t, W, H }: { t: SharedValue<number>; W: number; H: number }) {
  const markW = Math.min(W * 0.36, 150);
  const markH = markW / MARK_RATIO;
  const glowSize = Math.max(W, H) * 1.1;

  const layer = useAnimatedStyle(() => ({
    opacity: t.value >= REVEAL_START_MS ? 1 : 0,
    // A slow push in on the finished logo, into the fade out.
    transform: [{ scale: 1 + 0.035 * progress(t.value, MARK_LANDED_MS, OUT_START_MS + OUT_MS - MARK_LANDED_MS) }],
  }));
  const glow = useAnimatedStyle(() => {
    const p = progress(t.value, REVEAL_START_MS, MARK_FALL_MS);
    return { opacity: 0.25 + 0.5 * p, transform: [{ scale: 1.6 - 0.6 * easeOutQuart(p) }] };
  });
  const mark = useAnimatedStyle(() => {
    const p = progress(t.value, REVEAL_START_MS, MARK_FALL_MS);
    const e = easeOutQuart(p);
    // A small thud as it lands.
    const thud = progress(t.value, MARK_LANDED_MS - 40, 260);
    const settle = 1 - 0.035 * Math.sin(Math.PI * thud);
    return {
      transform: [
        // From well past the screen's edges: the camera pulls back.
        { translateY: (1 - e) * markH * 0.9 },
        { scale: (1 + 9 * (1 - e)) * settle },
        { rotate: `${-12 * (1 - e)}deg` },
      ],
    };
  });
  const words = useAnimatedStyle(() => {
    const p = Easing.out(Easing.cubic)(progress(t.value, MARK_LANDED_MS - 120, 520));
    return { opacity: p, transform: [{ translateY: 16 * (1 - p) }, { scale: 1.06 - 0.06 * p }] };
  });
  const rule = useAnimatedStyle(() => ({
    width: 72 * Easing.inOut(Easing.cubic)(progress(t.value, MARK_LANDED_MS + 120, 480)),
  }));
  const tagline = useAnimatedStyle(() => ({
    opacity: progress(t.value, MARK_LANDED_MS + 260, 420),
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, CENTER, layer]}>
      <LinearGradient
        colors={[colors.home.top, colors.brandGreen.dark, colors.black]}
        locations={[0, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[{ position: "absolute", width: glowSize, height: glowSize }, glow]}>
        <Svg width={glowSize} height={glowSize}>
          <Defs>
            <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.festive.gold} stopOpacity={0.42} />
              <Stop offset="0.4" stopColor={colors.primary} stopOpacity={0.35} />
              <Stop offset="1" stopColor={colors.brandGreen.dark} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={glowSize / 2} cy={glowSize / 2} r={glowSize / 2} fill="url(#halo)" />
        </Svg>
      </Animated.View>

      <View className="items-center justify-center">
        <Animated.View style={[{ width: markW, height: markH }, mark]}>
          <Svg
            width={markW}
            height={markH}
            viewBox={`${MARK_VIEW_BOX.x} ${MARK_VIEW_BOX.y} ${MARK_VIEW_BOX.w} ${MARK_VIEW_BOX.h}`}
          >
            <Defs>
              <ClipPath id="mark">
                <Path d={MARK_PATH} />
              </ClipPath>
            </Defs>
            <G clipPath="url(#mark)">
              {MARK_PHOTOS.map((src, i) => (
                <MarkPhoto key={i} t={t} src={src} index={i} />
              ))}
            </G>
            {/* A gold edge while the photos show, then the solid cream mark. */}
            <MarkEdge t={t} />
            <MarkSolid t={t} />
          </Svg>
        </Animated.View>

        <Animated.View style={[{ alignItems: "center", marginTop: 26 }, words]}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            className="font-inter-extrabold text-subhero tracking-display"
          >
            <Text className="text-festive-cream">Ano</Text>
            <Text className="text-accent">Ulam</Text>
          </Text>
          <Animated.View style={[{ height: 2, marginTop: 14, backgroundColor: colors.festive.gold }, rule]} />
          <Animated.View style={[{ marginTop: 12 }, tagline]}>
            <Text className="font-inter-bold text-sub uppercase tracking-widest text-festive-gold">
              Never run out of ulam ideas
            </Text>
          </Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

function MarkPhoto({ t, src, index }: { t: SharedValue<number>; src: ImageSource | number; index: number }) {
  const cut = MARK_PHOTO_CUTS[index];
  const last = index === MARK_PHOTO_CUTS.length - 1;
  // The last photo stays until the cream fill has covered it.
  const end = last ? MARK_SOLID_START_MS + MARK_SOLID_MS : cut.end;
  const props = useAnimatedProps(() => ({ opacity: t.value >= cut.start && t.value < end ? 1 : 0 }));
  return (
    <AnimatedSvgImage
      href={src as number}
      x={MARK_VIEW_BOX.x}
      y={MARK_VIEW_BOX.y}
      width={MARK_VIEW_BOX.w}
      height={MARK_VIEW_BOX.h}
      preserveAspectRatio="xMidYMid slice"
      animatedProps={props}
    />
  );
}

function MarkEdge({ t }: { t: SharedValue<number> }) {
  const props = useAnimatedProps(() => ({
    opacity: 0.9 * (1 - progress(t.value, MARK_SOLID_START_MS, MARK_SOLID_MS)),
  }));
  return <AnimatedPath d={MARK_PATH} fill="none" stroke={colors.festive.gold} strokeWidth={22} animatedProps={props} />;
}

function MarkSolid({ t }: { t: SharedValue<number> }) {
  const props = useAnimatedProps(() => ({
    opacity: Easing.inOut(Easing.quad)(progress(t.value, MARK_SOLID_START_MS, MARK_SOLID_MS)),
  }));
  return <AnimatedPath d={MARK_PATH} fill={colors.festive.cream} animatedProps={props} />;
}


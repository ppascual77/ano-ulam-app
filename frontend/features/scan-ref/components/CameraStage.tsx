import { type RefObject, useEffect, useRef, useState } from "react";
import { Alert, Pressable, View, useWindowDimensions, type ViewInstance } from "react-native";
import type { CameraView } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from "react-native-reanimated";
import { Images, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/frontend/components/ui";
import { RollingText } from "@/frontend/components/ui/RollingText";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { liveCamera } from "../liveCamera";
import type { FoundItem } from "../store/useScanSessionStore";
import type { Shot } from "../utils/preparePhoto";
import { LiveCamera, type CameraState } from "./LiveCamera";
import { ViewfinderCorners } from "./ViewfinderCorners";

/** What came of a photo. denied: the limit's own sheet says why. */
export type ReadResult = { kind: "found"; items: FoundItem[] } | { kind: "nothing" | "failed" | "denied" };

// Found names pop in one by one, but never keep a full ref waiting.
const FOUND_EVERY_MS = 260;
const FOUND_ALL_MS = 2600;
const MAX_CHIPS = 14;
const SIDE = 20;
// A phone photo's own shape, so the viewfinder shows about all of it.
const ASPECT = 4 / 3;
// Everything but the photo: top bar, the words and controls under it.
const CHROME = 288;
const BEAM = 72;
const BEAM_MS = 1500;
const BEAM_COLORS = ["rgba(223,243,227,0)", "rgba(223,243,227,0.45)"] as const;
const SHADE_COLORS = ["rgba(0,0,0,0)", "rgba(0,0,0,0.55)"] as const;
const POP = { damping: 13, stiffness: 240, mass: 0.7 };
// Reading takes a few seconds and can't say how far it is: the bar slows
// down toward this, and the finds fill the rest.
const READING_SHARE = 0.7;
const READING_MS = 9000;

const cameraIsOff = () => Alert.alert("Camera is off for AnoUlam", "Turn on camera access in Settings, or choose a photo of your ref from your photos.");

// One found name. Its place is kept from the start, so nothing jumps.
function FoundChip({ label, unsure, shown }: { label: string; unsure?: boolean; shown: boolean }) {
  const reduce = useReduceMotion();
  const pop = useSharedValue(0);
  useEffect(() => {
    if (shown) pop.value = reduce ? 1 : withSpring(1, POP);
  }, [shown, pop, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 1.6), transform: [{ scale: 0.6 + 0.4 * pop.value }] }));
  return (
    <Animated.View style={style}>
      <View className={`flex-row items-center gap-1.5 rounded-full px-2.5 shadow-sm ${unsure ? "bg-notice-bg" : "bg-white"}`}>
        <View className={`h-1.5 w-1.5 rounded-full ${unsure ? "bg-accent" : "bg-trend-down"}`} />
        <Text className={`font-inter-bold text-small ${unsure ? "text-notice-text" : "text-primary"}`}>
          {label}
          {unsure ? "?" : ""}
        </Text>
      </View>
    </Animated.View>
  );
}

// The camera, then the photo being read: a light passes over it, what was
// found pops in, and the list is ready to check.
export function CameraStage({
  note,
  shutterRef,
  shutterShown = true,
  onBeforeShot,
  onRead,
  onClose,
  onDone,
}: {
  note: string;
  /** The shutter's button: the page intro's dot lands here and becomes it. */
  shutterRef?: RefObject<ViewInstance | null>;
  /** false until the intro's dot has landed. */
  shutterShown?: boolean;
  /** Runs `go` if they may scan (signed in, scans left, agreed to it). */
  onBeforeShot: (go: () => void) => void;
  onRead: (shot: Shot, from: "camera" | "library") => Promise<ReadResult>;
  onClose: () => void;
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduce = useReduceMotion();
  const cameraRef = useRef<CameraView>(null);
  const [camera, setCamera] = useState<CameraState>("starting");
  const [shot, setShot] = useState<(Shot & { from: "camera" | "library" }) | null>(null);
  const [result, setResult] = useState<ReadResult | null>(null);
  /** How many of the found names are showing. */
  const [found, setFound] = useState(0);

  const items = result?.kind === "found" ? result.items : [];
  const total = items.length;
  const problem = result?.kind === "nothing" || result?.kind === "failed" ? result.kind : null;
  const done = total > 0 && found === total;

  const frameWidth = width - SIDE * 2;
  const frame = { width: frameWidth, height: Math.min(frameWidth * ASPECT, height - insets.top - insets.bottom - CHROME) };

  const zoom = useSharedValue(1);
  const dim = useSharedValue(0);
  const flash = useSharedValue(0);
  const beam = useSharedValue(0);
  const progress = useSharedValue(0);

  // One photo at a time: taps while one is being taken or read do nothing.
  const busy = useRef(false);
  const gone = useRef(false);
  useEffect(
    () => () => {
      gone.current = true;
    },
    [],
  );

  const retake = () => {
    cancelAnimation(beam);
    cancelAnimation(progress);
    dim.value = 0;
    busy.current = false;
    setCamera("starting");
    setShot(null);
    setResult(null);
    setFound(0);
  };

  const read = async (next: Shot & { from: "camera" | "library" }) => {
    busy.current = true;
    setShot(next);
    setResult(null);
    setFound(0);
    if (!reduce) {
      zoom.value = 1.05;
      zoom.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) });
      beam.value = 0;
      beam.value = withRepeat(withTiming(1, { duration: BEAM_MS, easing: Easing.inOut(Easing.quad) }), -1, true);
    }
    dim.value = withTiming(0.16, { duration: 500 });
    progress.value = 0;
    progress.value = withTiming(READING_SHARE, { duration: READING_MS, easing: Easing.out(Easing.quad) });
    const outcome = await onRead(next, next.from);
    if (gone.current) return;
    busy.current = false;
    if (outcome.kind === "denied") return retake();
    setResult(outcome);
    if (outcome.kind !== "found") {
      cancelAnimation(progress);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  };

  // Nothing taken (cancelled, or it failed): ready for another tap.
  const take = (from: "camera" | "library", get: () => Promise<Shot | null>) => () => {
    if (busy.current) return;
    onBeforeShot(() => {
      if (busy.current) return;
      busy.current = true;
      get()
        .then((photo) => {
          if (gone.current) return;
          if (photo) return read({ ...photo, from });
          busy.current = false;
        })
        .catch(() => {
          busy.current = false;
          Alert.alert("That photo didn't work", "Please try again.");
        });
    });
  };

  const fromCamera = take("camera", async () => {
    if (liveCamera) {
      if (!cameraRef.current) return null;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (!reduce) {
        flash.value = 0.9;
        flash.value = withTiming(0, { duration: 520, easing: Easing.out(Easing.quad) });
      }
      return cameraRef.current.takePictureAsync({ quality: 0.8 });
    }
    if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      cameraIsOff();
      return null;
    }
    const picked = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 });
    return picked.canceled ? null : picked.assets[0];
  });
  const fromLibrary = take("library", async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    return picked.canceled ? null : picked.assets[0];
  });

  useEffect(() => {
    if (!total) return;
    progress.value = withTiming(READING_SHARE + (1 - READING_SHARE) * (found / total), { duration: 300, easing: Easing.out(Easing.cubic) });
    if (found === total) {
      cancelAnimation(beam);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    const timer = setTimeout(() => {
      if (found > 0) void Haptics.selectionAsync();
      setFound(found + 1);
    }, Math.min(FOUND_EVERY_MS, FOUND_ALL_MS / total));
    return () => clearTimeout(timer);
  }, [found, total, progress, beam]);

  const photoStyle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const beamStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -BEAM + beam.value * frame.height }] }));
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  const unsure = items.filter((d) => d.unsure).length;
  const more = Math.max(0, total - MAX_CHIPS);

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }}>
      <StatusBar style="light" />
      <View className="h-14 flex-row items-center justify-between px-5">
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close camera" className="w-10">
          <X color={colors.white} size={24} />
        </Pressable>
        <Text className="font-inter-semibold text-subheading text-white">{shot ? "Your photo" : "Take a photo of your ref"}</Text>
        <View className="w-10" />
      </View>

      <View style={frame} className="self-center overflow-hidden rounded-3xl bg-ink-emphasis">
        {shot ? (
          <Animated.View style={[{ width: "100%", height: "100%" }, photoStyle]}>
            {/* One from the library can be any shape: show all of it. */}
            <Image source={{ uri: shot.uri }} style={{ width: "100%", height: "100%" }} contentFit={shot.from === "camera" ? "cover" : "contain"} accessibilityLabel="Your photo" />
          </Animated.View>
        ) : (
          <LiveCamera cameraRef={cameraRef} ask={shutterShown} onState={setCamera} />
        )}
        <Animated.View pointerEvents="none" style={[{ position: "absolute", inset: 0, backgroundColor: colors.black }, dimStyle]} />
        {!shot && camera !== "off" && (
          <Animated.View exiting={FadeOut.duration(160)} pointerEvents="none" style={{ position: "absolute", inset: 0 }}>
            <ViewfinderCorners />
          </Animated.View>
        )}
        {shot && !done && !problem && !reduce && (
          <Animated.View exiting={FadeOut.duration(300)} pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: 0, height: BEAM }, beamStyle]}>
            <LinearGradient colors={BEAM_COLORS} style={{ flex: 1 }} />
            <View className="h-0.5 bg-tinted-bg" />
          </Animated.View>
        )}
        {total > 0 && (
          <Animated.View entering={FadeIn.duration(250)} pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
            <LinearGradient colors={SHADE_COLORS}>
              <View className="flex-row flex-wrap justify-center gap-1.5 px-3 pb-4 pt-10">
                {items.slice(0, MAX_CHIPS).map((item, i) => (
                  <FoundChip key={item.key} label={item.label} unsure={item.unsure} shown={i < found} />
                ))}
                {more > 0 && <FoundChip label={`+${more} more`} shown={found > MAX_CHIPS} />}
              </View>
            </LinearGradient>
          </Animated.View>
        )}
        <Animated.View pointerEvents="none" style={[{ position: "absolute", inset: 0, backgroundColor: colors.white }, flashStyle]} />
      </View>

      <View className="flex-1 px-5 pt-4">
        {!shot ? (
          <>
            <Text className="text-center font-inter-regular text-body text-white/75">Get every shelf in the frame.</Text>
            <Text className="mt-1 text-center font-inter-semibold text-small text-white">{note}</Text>
            <View className="flex-1 flex-row items-center justify-between">
              <Pressable onPress={fromLibrary} accessibilityRole="button" accessibilityLabel="Choose from your photos" className="h-12 w-12 items-center justify-center rounded-full bg-white/15 active:bg-white/25">
                <Images color={colors.white} size={22} />
              </Pressable>
              <Pressable
                onPress={fromCamera}
                disabled={camera !== "ready"}
                accessibilityRole="button"
                accessibilityLabel="Take photo"
                className={`h-20 w-20 rounded-full border-4 border-white p-1 active:opacity-70 ${camera === "off" ? "opacity-40" : ""}`}
              >
                <View ref={shutterRef} collapsable={false} className="flex-1 rounded-full bg-white" style={{ opacity: shutterShown ? 1 : 0 }} />
              </Pressable>
              <View className="w-12" />
            </View>
          </>
        ) : problem ? (
          <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1 }}>
            <Text accessibilityRole="header" className="font-inter-bold text-subheading text-white">
              {problem === "nothing" ? "We couldn't spot any food" : "We couldn't read that one"}
            </Text>
            <Text className="mt-1 font-inter-regular text-body text-white/75">
              {problem === "nothing" ? "Open the door wide and get closer, with some light on. This one didn't count." : "Check your connection and try again."}
            </Text>
            <View className="mt-auto flex-row gap-3">
              <View className="flex-1">
                <Button label="New photo" variant="social" labelClassName="text-primary" onPress={retake} />
              </View>
              {problem === "failed" && (
                <View className="flex-1">
                  <Button label="Try again" onPress={() => !busy.current && void read(shot)} />
                </View>
              )}
            </View>
          </Animated.View>
        ) : (
          <>
            <View className="flex-row items-center justify-between">
              <Text className="font-inter-bold text-subheading text-white">{done ? `Found ${total} ${total === 1 ? "item" : "items"}` : "Looking inside your ref…"}</Text>
              {done
                ? unsure > 0 && <Text className="font-inter-regular text-small text-white/75">Please check {unsure} of them</Text>
                : total > 0 && <RollingText value={found} rank={found} className="font-inter-bold text-subheading text-white" />}
            </View>
            <View className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
              <Animated.View style={[{ height: "100%" }, barStyle]}>
                <View className="flex-1 rounded-full bg-tinted-bg" />
              </Animated.View>
            </View>
            {done && (
              <Animated.View entering={reduce ? FadeIn.duration(150) : FadeInDown.delay(150).duration(320)} style={{ marginTop: "auto" }}>
                <Button label="Check the list" variant="social" labelClassName="text-primary" onPress={onDone} />
              </Animated.View>
            )}
          </>
        )}
      </View>
    </View>
  );
}

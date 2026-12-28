import { type RefObject, useEffect, useRef, useState } from "react";
import { Alert, Pressable, View, useWindowDimensions, type ViewInstance } from "react-native";
import type { CameraView } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import Animated, { Easing, FadeIn, FadeOut, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming, ZoomIn, ZoomOut } from "react-native-reanimated";
import { Images, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText, Button } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { liveCamera } from "../liveCamera";
import type { FoundItem } from "../store/useScanSessionStore";
import type { Shot } from "../utils/preparePhoto";
import { FoundNames } from "./FoundNames";
import { FruitWave } from "./FruitWave";
import { LiveCamera, type CameraState } from "./LiveCamera";
import { ViewfinderCorners } from "./ViewfinderCorners";

/** What came of a photo. denied: the limit's own sheet says why. */
export type ReadResult = { kind: "found"; items: FoundItem[] } | { kind: "nothing" | "failed" | "denied" };

// Found names pop in one by one, but never keep a full ref waiting.
const FOUND_EVERY_MS = 260;
const FOUND_ALL_MS = 2600;
const MAX_NAMES = 16;
const SIDE = 20;
// A phone photo's own shape, so the viewfinder shows about all of it.
const ASPECT = 4 / 3;
// Everything but the photo: top bar, the words and controls under it.
const CHROME = 288;
// Once taken, the photo fills the top of the screen, edge to edge, and fades
// into the black the words are on.
const PHOTO_SHARE = 0.68;
const FADE_COLORS = ["rgba(0,0,0,0)", "rgba(0,0,0,0.8)", "rgba(0,0,0,1)"] as const;
const TOP_SHADE_COLORS = ["rgba(0,0,0,0.5)", "rgba(0,0,0,0)"] as const;
// How dark the photo gets: enough for the white line while it is read, then
// clear again.
const READING_DIM = 0.45;
const FOUND_DIM = 0;
// Reading takes a few seconds and can't say how far it is: the bar slows
// down toward this.
const READING_SHARE = 0.9;
const READING_MS = 9000;

// A shot that takes longer than this isn't coming.
const SHOT_MS = 6000;
// Two quick taps open one picker, not two.
const TAP_MS = 1000;

/** The camera can go quiet without failing (a call, another app using it). */
const orGiveUp = <T,>(shot: Promise<T>) => Promise.race([shot, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("No answer from the camera")), SHOT_MS))]);

const cameraIsOff = () => Alert.alert("Camera is off for AnoUlam", "Turn on camera access in Settings, or choose a photo of your ref from your photos.");

// The camera, then the photo being read: the app's wave turns into fruit
// over it (FruitWave), what was found is written out, and the list is ready.
export function CameraStage({
  note,
  another,
  shutterRef,
  shutterShown = true,
  askCamera = true,
  onBeforeShot,
  onRead,
  onAnother,
  onClose,
  onDone,
}: {
  note: string;
  /** Another photo, for the list they already have. */
  another: boolean;
  /** The shutter's button: the page intro's dot lands here and becomes it. */
  shutterRef?: RefObject<ViewInstance | null>;
  /** false until the intro's dot has landed. */
  shutterShown?: boolean;
  /** false while the intro is still up: the camera's own prompt waits. */
  askCamera?: boolean;
  /** Runs `go` if they may scan (signed in, scans left, agreed to it). */
  onBeforeShot: (go: () => void) => void;
  onRead: (shot: Shot, from: "camera" | "library") => Promise<ReadResult>;
  /** "Another photo", once one is read: false when they may not. */
  onAnother: () => boolean;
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
  // Only what it's sure of is named here: the list asks about the rest.
  const names = items.filter((d) => !d.unsure).map((d) => d.label);
  const total = names.length;
  const problem = result?.kind === "nothing" || result?.kind === "failed" ? result.kind : null;
  const done = items.length > 0 && found === total;

  const frameWidth = width - SIDE * 2;
  const frame = { width: frameWidth, height: Math.min(frameWidth * ASPECT, height - insets.top - insets.bottom - CHROME) };

  const zoom = useSharedValue(1);
  const dim = useSharedValue(0);
  const flash = useSharedValue(0);
  const progress = useSharedValue(0);

  // One photo at a time: taps while one is being read do nothing. Opening the
  // photos or the phone's camera doesn't count: iOS sometimes never answers
  // (opened while a sheet was still closing), and both buttons stayed dead.
  const busy = useRef(false);
  const tapped = useRef(0);
  const gone = useRef(false);
  useEffect(
    () => () => {
      gone.current = true;
    },
    [],
  );

  const retake = () => {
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
    }
    dim.value = withTiming(reduce ? FOUND_DIM : READING_DIM, { duration: 500 });
    progress.value = 0;
    progress.value = withTiming(READING_SHARE, { duration: READING_MS, easing: Easing.out(Easing.quad) });
    const outcome = await onRead(next, next.from);
    if (gone.current) return;
    busy.current = false;
    if (outcome.kind === "denied") return retake();
    dim.value = withTiming(FOUND_DIM, { duration: 300 });
    setResult(outcome);
    if (outcome.kind !== "found") {
      cancelAnimation(progress);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  };

  // Nothing taken (cancelled, or it failed): ready for another tap.
  const take = (from: "camera" | "library", get: () => Promise<Shot | null>) => () => {
    const again = () => busy.current || Date.now() - tapped.current < TAP_MS;
    if (again()) return;
    onBeforeShot(() => {
      if (again()) return;
      tapped.current = Date.now();
      get()
        .then((photo) => {
          if (photo && !gone.current && !busy.current) return read({ ...photo, from });
        })
        .catch(() => {
          if (gone.current) return;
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
      return orGiveUp(cameraRef.current.takePictureAsync({ quality: 0.8 }));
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
    if (!items.length) return;
    if (found === total) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    const timer = setTimeout(() => {
      if (found > 0) void Haptics.selectionAsync();
      setFound(found + 1);
    }, Math.min(FOUND_EVERY_MS, FOUND_ALL_MS / total));
    return () => clearTimeout(timer);
  }, [items.length, found, total]);

  const photoStyle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  const unsure = items.length - total;
  const more = Math.max(0, total - MAX_NAMES);
  const photoHeight = Math.min(width * ASPECT, height * PHOTO_SHARE);

  const close = (
    <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close camera" className="w-10">
      <X color={colors.white} size={24} />
    </Pressable>
  );

  if (shot) {
    return (
      <View className="flex-1 bg-black">
        <StatusBar style="light" />
        <View style={{ height: photoHeight }} className="overflow-hidden">
          <Animated.View style={[{ width: "100%", height: "100%" }, photoStyle]}>
            {/* One from the library can be any shape: show all of it. */}
            <Image source={{ uri: shot.uri }} style={{ width: "100%", height: "100%" }} contentFit={shot.from === "camera" ? "cover" : "contain"} accessibilityLabel="Your photo" />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[{ position: "absolute", inset: 0, backgroundColor: colors.black }, dimStyle]} />
          <LinearGradient pointerEvents="none" colors={TOP_SHADE_COLORS} style={{ position: "absolute", left: 0, right: 0, top: 0, height: insets.top + 56 }} />
          <LinearGradient pointerEvents="none" colors={FADE_COLORS} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "50%" }} />
          {!result && !reduce && (
            <Animated.View entering={ZoomIn.delay(250).duration(300)} exiting={ZoomOut.duration(220)} pointerEvents="none" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
              <FruitWave />
            </Animated.View>
          )}
          <Animated.View pointerEvents="none" style={[{ position: "absolute", inset: 0, backgroundColor: colors.white }, flashStyle]} />
        </View>
        <View style={{ position: "absolute", top: insets.top, left: 0 }} className="h-14 justify-center px-5">
          {close}
        </View>

        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: Math.max(insets.bottom, 16) + 8 }} className="px-5">
          {problem ? (
            <Animated.View entering={FadeIn.duration(220)}>
              <AppText variant="sectionTitle" className="text-white" accessibilityRole="header">
                {problem === "nothing" ? "We couldn't spot any food" : "We couldn't read that one"}
              </AppText>
              <Text className="mt-1 font-inter-regular text-body text-white/75">
                {problem === "nothing" ? "Open the door wide and get closer, with some light on. This one didn't count." : "Check your connection and try again."}
              </Text>
              <View className="mt-6 flex-row gap-3">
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
          ) : result ? (
            <Animated.View entering={FadeIn.duration(220)}>
              <AppText variant="sectionTitle" className="text-white" accessibilityRole="header">
                {total ? `${total} ${total === 1 ? "thing" : "things"} found` : "We found a few things"}
              </AppText>
              <View className="mt-2">
                <FoundNames names={names.slice(0, MAX_NAMES)} more={more} found={found} />
              </View>
              {/* Its place is kept, so the names don't move when it shows. */}
              <Text className={`mt-2 font-inter-regular text-body text-white/75 ${done ? "" : "opacity-0"}`}>{unsure > 0 ? `${unsure}${total ? " more" : ""} to check with you` : "Have a look before we find you a meal"}</Text>
              <View className={`mt-6 flex-row gap-3 ${done ? "" : "opacity-0"}`} pointerEvents={done ? "auto" : "none"}>
                <Pressable onPress={() => onAnother() && retake()} accessibilityRole="button" className="flex-1 items-center justify-center rounded-xl border border-white/50 px-2 active:bg-white/15">
                  <Text className="font-inter-semibold text-subheading text-white">Another photo</Text>
                </Pressable>
                <View className="flex-1">
                  <Button label="See my list" variant="social" labelClassName="text-primary" onPress={onDone} />
                </View>
              </View>
            </Animated.View>
          ) : (
            <Animated.View exiting={FadeOut.duration(120)}>
              <AppText variant="sectionTitle" className="text-white">
                Looking inside your ref…
              </AppText>
              <View className="mb-6 mt-4 h-1 overflow-hidden rounded-full bg-white/20">
                <Animated.View style={[{ height: "100%" }, barStyle]}>
                  <View className="flex-1 rounded-full bg-white" />
                </Animated.View>
              </View>
            </Animated.View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }}>
      <StatusBar style="light" />
      <View className="h-14 flex-row items-center justify-between px-5">
        {close}
        <Text className="font-inter-semibold text-subheading text-white">{another ? "Add another photo" : "Take a photo of your ref"}</Text>
        <View className="w-10" />
      </View>

      <View style={frame} className="self-center overflow-hidden rounded-3xl bg-ink-emphasis">
        <LiveCamera cameraRef={cameraRef} ask={askCamera} onState={setCamera} />
        {camera !== "off" && (
          <View pointerEvents="none" className="absolute inset-0">
            <ViewfinderCorners />
          </View>
        )}
        <Animated.View pointerEvents="none" style={[{ position: "absolute", inset: 0, backgroundColor: colors.white }, flashStyle]} />
      </View>

      <View className="flex-1 px-5 pt-4">
        <Text className="text-center font-inter-regular text-body text-white/75">{another ? "Try the freezer or the veggie drawer." : "Get every shelf in the frame."}</Text>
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
      </View>
    </View>
  );
}

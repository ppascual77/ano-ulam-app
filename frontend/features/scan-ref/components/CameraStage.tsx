import { type RefObject, useEffect, useRef, useState } from "react";
import { Pressable, View, useWindowDimensions, type ViewInstance } from "react-native";
import { Image } from "expo-image";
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
import { PHOTO_SIZE, SAMPLE_DETECTIONS, SAMPLE_PHOTO, type Detection } from "../mock/sampleScan";

const FOUND_EVERY_MS = 380;
const SIDE = 20;
// Everything but the photo: top bar, the words and controls under it.
const CHROME = 288;
const BEAM = 72;
const BEAM_MS = 1500;
const BEAM_COLORS = ["rgba(223,243,227,0)", "rgba(223,243,227,0.45)"] as const;
const POP = { damping: 13, stiffness: 240, mass: 0.7 };
const CORNERS = [
  "left-4 top-4 rounded-tl-xl border-l-2 border-t-2",
  "right-4 top-4 rounded-tr-xl border-r-2 border-t-2",
  "bottom-4 left-4 rounded-bl-xl border-b-2 border-l-2",
  "bottom-4 right-4 rounded-br-xl border-b-2 border-r-2",
];

// One found item: its box fades in and its label springs up over it.
function FoundLabel({ item, scale }: { item: Detection; scale: number }) {
  const reduce = useReduceMotion();
  const pop = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) pop.value = withSpring(1, POP);
  }, [pop, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 1.6), transform: [{ scale: 0.6 + 0.4 * pop.value }] }));
  const { x, y, w, h } = item.box;
  return (
    <>
      <Animated.View entering={FadeIn.duration(220)} style={{ position: "absolute", left: x * scale, top: y * scale, width: w * scale, height: h * scale }}>
        <View className={`flex-1 rounded-xl border-2 ${item.unsure ? "border-brand-orange bg-brand-orange/10" : "border-white bg-white/10"}`} />
      </Animated.View>
      <Animated.View style={[{ position: "absolute", top: y * scale - 28 }, item.labelRight ? { right: (PHOTO_SIZE.width - x - w) * scale, transformOrigin: "right bottom" } : { left: x * scale, transformOrigin: "left bottom" }, style]}>
        <View className={`flex-row items-center gap-1.5 rounded-full px-2.5 shadow-sm ${item.unsure ? "bg-notice-bg" : "bg-white"}`}>
          <View className={`h-1.5 w-1.5 rounded-full ${item.unsure ? "bg-accent" : "bg-trend-down"}`} />
          <Text className={`font-inter-bold text-small ${item.unsure ? "text-notice-text" : "text-primary"}`}>
            {item.label}
            {item.unsure ? "?" : ""}
          </Text>
        </View>
      </Animated.View>
    </>
  );
}

// MOCK camera: the viewfinder is the sample photo. The shutter "takes" it,
// then the found items pop in one by one and the list is ready to check.
export function CameraStage({
  note,
  shutterRef,
  shutterShown = true,
  onShoot,
  onClose,
  onDone,
}: {
  note: string;
  /** The shutter's button: the page intro's dot lands here and becomes it. */
  shutterRef?: RefObject<ViewInstance | null>;
  /** false until the intro's dot has landed. */
  shutterShown?: boolean;
  onShoot: () => Promise<boolean>;
  onClose: () => void;
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduce = useReduceMotion();
  // null: still framing the shot. Else how many items have been found.
  const [found, setFound] = useState<number | null>(null);
  const total = SAMPLE_DETECTIONS.length;
  const scanning = found !== null;
  const done = found === total;

  const scale = Math.min((width - SIDE * 2) / PHOTO_SIZE.width, (height - insets.top - insets.bottom - CHROME) / PHOTO_SIZE.height);
  const frame = { width: PHOTO_SIZE.width * scale, height: PHOTO_SIZE.height * scale };

  const zoom = useSharedValue(1.05);
  const dim = useSharedValue(0);
  const flash = useSharedValue(0);
  const beam = useSharedValue(0);
  const progress = useSharedValue(0);

  // One tap, one scan: a second while the first is being counted is ignored.
  const asking = useRef(false);
  const shoot = async () => {
    if (scanning || asking.current) return;
    asking.current = true;
    const allowed = await onShoot();
    asking.current = false;
    if (!allowed) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setFound(0);
    if (!reduce) {
      flash.value = 0.9;
      flash.value = withTiming(0, { duration: 520, easing: Easing.out(Easing.quad) });
      beam.value = withRepeat(withTiming(1, { duration: BEAM_MS, easing: Easing.inOut(Easing.quad) }), -1, true);
    }
    zoom.value = withTiming(1, { duration: reduce ? 0 : 600, easing: Easing.out(Easing.cubic) });
    dim.value = withTiming(0.16, { duration: 500 });
  };

  useEffect(() => {
    if (found === null) return;
    progress.value = withTiming(found / total, { duration: 360, easing: Easing.out(Easing.cubic) });
    if (found === total) {
      cancelAnimation(beam);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    const timer = setTimeout(
      () => {
        if (found > 0) void Haptics.selectionAsync();
        setFound(found + 1);
      },
      // A beat for the shutter before the first one.
      found === 0 ? FOUND_EVERY_MS * 2 : FOUND_EVERY_MS,
    );
    return () => clearTimeout(timer);
  }, [found, total, progress, beam]);

  const photoStyle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const beamStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -BEAM + beam.value * frame.height }] }));
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  const unsure = SAMPLE_DETECTIONS.filter((d) => d.unsure).length;

  return (
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }}>
      <StatusBar style="light" />
      <View className="h-14 flex-row items-center justify-between px-5">
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close camera" className="w-10">
          <X color={colors.white} size={24} />
        </Pressable>
        <Text className="font-inter-semibold text-subheading text-white">{scanning ? "Your photo" : "Take a photo of your ref"}</Text>
        <View className="w-10" />
      </View>

      <View style={frame} className="self-center overflow-hidden rounded-3xl bg-ink-emphasis">
        <Animated.View style={[{ width: "100%", height: "100%" }, photoStyle]}>
          <Image source={SAMPLE_PHOTO} style={{ width: "100%", height: "100%" }} contentFit="cover" accessibilityLabel="An open fridge" />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: "absolute", inset: 0, backgroundColor: colors.black }, dimStyle]} />
        {!scanning && (
          <Animated.View exiting={FadeOut.duration(160)} pointerEvents="none" style={{ position: "absolute", inset: 0 }}>
            {CORNERS.map((c) => (
              <View key={c} className={`absolute h-9 w-9 border-white ${c}`} />
            ))}
            <Animated.View entering={reduce ? undefined : FadeInDown.delay(350).duration(300)} style={{ position: "absolute", top: 24, left: 0, right: 0, alignItems: "center" }}>
              <View className="rounded-full bg-black/60 px-3.5 py-1.5">
                <Text className="font-inter-semibold text-small text-white">Fit all the shelves in the photo</Text>
              </View>
            </Animated.View>
          </Animated.View>
        )}
        {scanning && !done && !reduce && (
          <Animated.View exiting={FadeOut.duration(300)} pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: 0, height: BEAM }, beamStyle]}>
            <LinearGradient colors={BEAM_COLORS} style={{ flex: 1 }} />
            <View className="h-0.5 bg-tinted-bg" />
          </Animated.View>
        )}
        {SAMPLE_DETECTIONS.slice(0, found ?? 0).map((d) => (
          <FoundLabel key={d.key} item={d} scale={scale} />
        ))}
        <Animated.View pointerEvents="none" style={[{ position: "absolute", inset: 0, backgroundColor: colors.white }, flashStyle]} />
      </View>

      <View className="flex-1 px-5 pt-4">
        {!scanning ? (
          <>
            <Text className="text-center font-inter-regular text-body text-white/75">Open the door wide so we can see everything.</Text>
            <Text className="mt-1 text-center font-inter-semibold text-small text-white">{note}</Text>
            <View className="flex-1 flex-row items-center justify-between">
              <Pressable onPress={() => void shoot()} accessibilityRole="button" accessibilityLabel="Choose from your photos" className="h-12 w-12 items-center justify-center rounded-full bg-white/15 active:bg-white/25">
                <Images color={colors.white} size={22} />
              </Pressable>
              <Pressable onPress={() => void shoot()} accessibilityRole="button" accessibilityLabel="Take photo" className="h-20 w-20 rounded-full border-4 border-white p-1 active:opacity-70">
                <View ref={shutterRef} collapsable={false} className="flex-1 rounded-full bg-white" style={{ opacity: shutterShown ? 1 : 0 }} />
              </Pressable>
              <View className="w-12" />
            </View>
          </>
        ) : (
          <>
            <View className="flex-row items-center justify-between">
              <Text className="font-inter-bold text-subheading text-white">{done ? `Found ${total} items` : "Looking inside your ref…"}</Text>
              {done ? (
                <Text className="font-inter-regular text-small text-white/75">Please check {unsure} of them</Text>
              ) : (
                <RollingText value={found ?? 0} rank={found ?? 0} className="font-inter-bold text-subheading text-white" />
              )}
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

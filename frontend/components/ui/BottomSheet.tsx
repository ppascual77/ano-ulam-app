import { ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dimensions, Modal, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { GlobalToast, TOAST_ABOVE_SHEETS } from "./GlobalToast";

// Past this fraction of the sheet's height (or a fast enough flick), a drag
// commits to closing instead of springing back open.
const DISMISS_THRESHOLD = 0.25;
const DISMISS_VELOCITY = 800;

// How many modal sheets are on screen right now. While any is, it covers
// the bottom nav (e.g. save feedback can't fly into the Profile tab), and
// the app root's toast stays hidden (the sheet shows its own copy).
let openModalSheets = 0;
const modalListeners = new Set<() => void>();
const setOpenModalSheets = (n: number) => {
  openModalSheets = n;
  modalListeners.forEach((listener) => listener());
};
export const isModalSheetOpen = () => openModalSheets > 0;
/** isModalSheetOpen as a hook: re-renders when a modal sheet opens or its
 *  Modal goes away. */
export function useModalSheetOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      modalListeners.add(listener);
      return () => modalListeners.delete(listener);
    },
    isModalSheetOpen,
  );
}

// Full-screen moments with a Modal of their own (the Surprise me card, a
// reward's celebration, signing in). Not sheets, but a second Modal can't
// open over them either.
let openPopups = 0;
/** Counts a component's own Modal while it's up, for isPopupOpen. */
export function useCountsAsPopup(open: boolean) {
  useEffect(() => {
    if (!open) return;
    openPopups += 1;
    return () => {
      openPopups -= 1;
    };
  }, [open]);
}
/** Whether anything modal is up: check it before opening one unasked. */
export const isPopupOpen = () => openModalSheets > 0 || openPopups > 0;

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Fraction of screen height the sheet opens to. Defaults to 0.8. With
   *  `fitContent`, the maximum height instead. */
  heightPercent?: number;
  /** Size the sheet to its content instead of a fixed height, up to
   *  `heightPercent` of the screen. Children render inside a ScrollView
   *  that only scrolls once they hit that cap, so pass plain content, not
   *  your own ScrollView. */
  fitContent?: boolean;
  /** Handle bar color class. Defaults to a neutral gray (bg-ink-emphasis/20)
   *  that reads on plain content — pass e.g. "bg-white" when content starts
   *  with a photo instead. */
  handleClassName?: string;
  /** Fires once the close animation has actually finished and the native
   *  Modal has unmounted — NOT the same moment `visible` flips false. Use
   *  this (not a timeout) to open a second sheet right after this one
   *  closes: two RN `Modal`s presented at once, even briefly, can leave an
   *  orphaned full-screen overlay that blocks all touches underneath. */
  onClosed?: () => void;
  /** Extra layer rendered above everything (backdrop, panel, handle) —
   *  inside THIS sheet's own Modal, not a second one. React Native doesn't
   *  reliably support two native Modals stacking at once (a second
   *  present() call can silently no-op while the first is still showing),
   *  so anything that needs to visually sit on top of an open sheet — a
   *  celebratory confetti burst, say — has to live in here instead.
   *  pointerEvents="box-none" by default, so it's invisible to touch unless
   *  the content passed in opts back into it itself. */
  overlay?: ReactNode;
  /** "modal" (default) presents in its own native Modal. "inline" renders
   *  the same sheet (backdrop, slide-up, drag-to-dismiss) as an absolutely
   *  positioned layer with NO Modal, for opening a sheet on top of another
   *  sheet: pass it into the parent sheet's `overlay` slot, since two
   *  native Modals don't stack reliably (see `overlay` above). Android's
   *  back button isn't wired for inline sheets; it closes the parent. */
  presentation?: "modal" | "inline";
  /** Covers the whole screen (e.g. meal detail): same slide-up/down and
   *  overlay slot, but full height, square corners, no handle (so no drag to
   *  dismiss) and no backdrop. Children run under the status bar, so they
   *  handle the top safe area themselves and give the user a way to close. */
  fullScreen?: boolean;
  /** false: nothing closes the sheet from outside (handle drag, backdrop
   *  tap, Android back) until it turns true again, e.g. the Pro ad's Skip
   *  countdown. The handle still shows. */
  dismissible?: boolean;
};

// Generic slide-up sheet — drag the handle down (or tap the backdrop) to
// dismiss. What renders inside is entirely up to the caller.
export function BottomSheet({
  visible,
  onClose,
  children,
  heightPercent = 0.8,
  handleClassName = "bg-ink-emphasis/20",
  onClosed,
  overlay,
  presentation = "modal",
  fitContent = false,
  fullScreen = false,
  dismissible = true,
}: BottomSheetProps) {
  // Outside closes (backdrop, Android back) go through this.
  const closeFromOutside = () => {
    if (dismissible) onClose();
  };
  const { height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // A full-screen sheet fills its Modal (flex: 1) instead of taking the
  // window's height: on Android the window leaves out the status (and
  // navigation) bar while the translucent Modal covers the whole screen, so
  // a window-tall sheet stopped short and left a gap at the top. It slides
  // by the full screen height, so nothing peeks in while it opens/closes.
  const sheetHeight = fullScreen ? Math.max(screenHeight, Dimensions.get("screen").height) : screenHeight * heightPercent;
  // The panel's actual rendered height. Equal to sheetHeight for a fixed
  // sheet; smaller for a fitContent sheet with little content. Used for the
  // drag-to-dismiss threshold, so a short sheet doesn't need to be dragged
  // further than its own height to close.
  const panelHeight = useSharedValue(sheetHeight);

  const translateY = useSharedValue(sheetHeight);
  const [modalVisible, setModalVisible] = useState(visible);
  // Mounted on the very render `visible` turns true (not a render later, via
  // the effect below), so opening never waits an extra frame.
  const mounted = visible || modalVisible;

  // The slide up starts once the sheet is actually on screen: a native Modal
  // takes a frame or two to present, and starting before that would play the
  // first part of the slide unseen (the sheet popping in late, part way up).
  // A Modal reports it with onShow; an inline sheet, or a Modal already up
  // (reopened while closing), slides at once. The timer is a fallback in
  // case onShow never comes.
  const slideUp = () => {
    translateY.value = withTiming(0, { duration: 340 });
  };
  const waitingForShow = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onShow = () => {
    if (!waitingForShow.current) return;
    clearTimeout(waitingForShow.current);
    waitingForShow.current = null;
    slideUp();
  };

  useEffect(() => {
    if (visible) {
      const alreadyUp = modalVisible;
      setModalVisible(true);
      if (presentation === "inline" || alreadyUp) slideUp();
      else waitingForShow.current = setTimeout(onShow, 120);
    } else {
      if (waitingForShow.current) {
        clearTimeout(waitingForShow.current);
        waitingForShow.current = null;
      }
      // Once, however the slide ends. The timer is for one that's cut short:
      // the Modal would stay, off screen, and take every tap.
      let done = false;
      const closed = () => {
        if (done) return;
        done = true;
        setModalVisible(false);
        onClosed?.();
      };
      translateY.value = withTiming(sheetHeight, { duration: 220 }, (finished) => {
        if (finished) scheduleOnRN(closed);
      });
      const cutShort = setTimeout(closed, 1000);
      return () => {
        done = true;
        clearTimeout(cutShort);
      };
    }
    // sheetHeight only changes on rotation/resize, not worth re-triggering for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const countsAsModal = modalVisible && presentation === "modal";
  useEffect(() => {
    if (!countsAsModal) return;
    setOpenModalSheets(openModalSheets + 1);
    return () => setOpenModalSheets(openModalSheets - 1);
  }, [countsAsModal]);

  const startY = useSharedValue(0);
  const dragGesture = Gesture.Pan()
    .enabled(dismissible)
    .onStart(() => {
      startY.value = translateY.value;
    })
    .onUpdate((e) => {
      translateY.value = Math.max(0, startY.value + e.translationY);
    })
    .onEnd((e) => {
      if (translateY.value > panelHeight.value * DISMISS_THRESHOLD || e.velocityY > DISMISS_VELOCITY) {
        scheduleOnRN(onClose);
      } else {
        translateY.value = withTiming(0, { duration: 220 });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [0, sheetHeight], [1, 0], Extrapolation.CLAMP),
  }));

  if (!mounted) return null;

  const sheet = (
    <View className={presentation === "inline" ? "absolute inset-0 justify-end" : "flex-1 justify-end"}>
      <Animated.View style={backdropStyle} className="absolute inset-0 bg-ink-emphasis/60">
        <Pressable className="flex-1" onPress={closeFromOutside} />
      </Animated.View>

      <Animated.View
        // Sliding out by the full max height hides a shorter fitContent
        // panel just the same, so the open/close animation needs no change.
        style={[fullScreen ? { flex: 1 } : fitContent ? { maxHeight: sheetHeight } : { height: sheetHeight }, sheetStyle]}
        onLayout={(e) => {
          panelHeight.value = e.nativeEvent.layout.height;
        }}
        className={`bg-white overflow-hidden ${fullScreen ? "" : "rounded-t-3xl"}`}
      >
        {fitContent ? (
          // flexGrow 0 + flexShrink 1: as tall as the content, but shrinks
          // (and starts scrolling) once the panel hits its maxHeight.
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} bounces={false}>
            <View style={{ paddingBottom: insets.bottom }}>{children}</View>
          </ScrollView>
        ) : (
          <View className="flex-1" style={{ paddingBottom: insets.bottom }}>
            {children}
          </View>
        )}

        {/* Overlays whatever renders at the top of children (e.g. a hero
            photo) instead of reserving its own bar — present on every
            BottomSheet, not just ones with a photo up top. The outer
            layer is pointerEvents="box-none" (invisible to touch itself)
            so only the inner, narrower GestureDetector actually catches
            drag gestures — previously this spanned the FULL width at
            height 100, which sat on top of (and completely blocked) any
            top-corner buttons content rendered there, like a meal detail
            sheet's Back/Edit actions. */}
        {!fullScreen && (
          <View pointerEvents="box-none" className="absolute left-0 right-0 top-0 items-center" style={{ height: 100 }}>
            <GestureDetector gesture={dragGesture}>
              <View className="items-center pt-3" style={{ width: 160, height: 56 }}>
                <View className={`h-1.5 w-24 rounded-full ${handleClassName}`} />
              </View>
            </GestureDetector>
          </View>
        )}
      </Animated.View>

      {overlay && (
        <View pointerEvents="box-none" className="absolute left-0 right-0 top-0 bottom-0">
          {overlay}
        </View>
      )}

      {/* Android: the app-wide toast, above this Modal (it would be hidden
          under it at the root). iOS shows it above every Modal from the
          root instead (GlobalToast). An inline sheet's parent has one. */}
      {presentation === "modal" && !TOAST_ABOVE_SHEETS && <GlobalToast layer="sheet" />}
    </View>
  );

  if (presentation === "inline") return sheet;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={closeFromOutside}
      onShow={onShow}
    >
      {/* A Modal renders outside the app's GestureHandlerRootView, and on
          Android gestures inside it only work with a root of its own: without
          it the handle couldn't be dragged there (iOS worked either way). */}
      <GestureHandlerRootView style={{ flex: 1 }}>{sheet}</GestureHandlerRootView>
    </Modal>
  );
}

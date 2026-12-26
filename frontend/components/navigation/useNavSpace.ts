import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// The floating bottom nav's size and place (see BottomNav). It lies over the
// screen instead of taking a strip of its own, so anything at the bottom of a
// screen under it keeps useNavSpace().space clear.
export const NAV_HEIGHT = 64;
export const NAV_SIDE = 14;

// Gap under the bar on a phone with no home indicator or system nav.
const MIN_BOTTOM = 12;
// iOS: it dips this far into the home indicator's area, so it doesn't sit
// too high; the indicator still shows under it.
const HOME_INDICATOR_OVERLAP = 10;
// Android: above the system's gesture line or its three buttons.
const ANDROID_GAP = 8;

/** `bottom`: the bar's distance from the screen's bottom edge. `space`: from
 *  that edge to the top of the bar. */
export function useNavSpace() {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(
    Platform.OS === "android" ? insets.bottom + ANDROID_GAP : insets.bottom - HOME_INDICATOR_OVERLAP,
    MIN_BOTTOM,
  );
  return { bottom, space: bottom + NAV_HEIGHT };
}

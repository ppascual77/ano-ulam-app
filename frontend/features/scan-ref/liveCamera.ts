import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

// expo-camera throws on import in a build made before it was added (1.3.0),
// so it's only loaded where its native side is there. Without it the shutter
// opens the phone's own camera instead (expo-image-picker).
export const liveCamera =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoCamera") ? (require("expo-camera") as typeof import("expo-camera")) : null;

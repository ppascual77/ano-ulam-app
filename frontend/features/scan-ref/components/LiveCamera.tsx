import { type RefObject, useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, View } from "react-native";
import type { CameraView } from "expo-camera";
import { Camera } from "lucide-react-native";
import { Button } from "@/frontend/components/ui";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { liveCamera } from "../liveCamera";

const ASK_AFTER_MS = 350;
// The camera says when it's ready. If it forgot to, the shutter works anyway.
const READY_BY_MS = 3000;

/** ready: the shutter works. off: no permission, or no camera to open. */
export type CameraState = "starting" | "ready" | "off";

function Message({ title, body, action }: { title: string; body: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="flex-1 items-center justify-center gap-2 px-6">
      <Camera color={colors.white} size={28} />
      <Text className="text-center font-inter-bold text-subheading text-white">{title}</Text>
      <Text className="text-center font-inter-regular text-body text-white/75">{body}</Text>
      {action && (
        <View className="mt-3 self-stretch">
          <Button label={action.label} variant="social" labelClassName="text-primary" onPress={action.onPress} />
        </View>
      )}
    </View>
  );
}

function OpenCamera({ camera, cameraRef, ask, onState }: { camera: NonNullable<typeof liveCamera>; cameraRef: RefObject<CameraView | null>; ask: boolean; onState: (state: CameraState) => void }) {
  const [permission, request, recheck] = camera.useCameraPermissions();
  const [broken, setBroken] = useState(false);
  const asked = useRef(false);
  const granted = !!permission?.granted;
  const denied = !!permission && !granted && permission.status !== "undetermined";
  useEffect(() => {
    if (!ask || asked.current || permission?.status !== "undetermined") return;
    // A beat after the intro's own window has gone: the two at once can
    // leave it there, unseen, taking every tap.
    const timer = setTimeout(() => {
      asked.current = true;
      void request();
    }, ASK_AFTER_MS);
    return () => clearTimeout(timer);
  }, [ask, permission?.status, request]);
  // Back from Settings, where it may have been turned on.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => state === "active" && void recheck());
    return () => sub.remove();
  }, [recheck]);
  useEffect(() => {
    onState(denied || broken ? "off" : "starting");
    if (!granted || broken) return;
    const timer = setTimeout(() => onState("ready"), READY_BY_MS);
    return () => clearTimeout(timer);
  }, [denied, broken, granted, onState]);

  if (denied) {
    const canAsk = permission.canAskAgain;
    return (
      <Message
        title="Camera is off for AnoUlam"
        body="Turn it on to take a photo, or choose one from your photos."
        action={canAsk || Platform.OS !== "web" ? { label: canAsk ? "Turn on camera" : "Open Settings", onPress: () => void (canAsk ? request() : Linking.openSettings()) } : undefined}
      />
    );
  }
  if (broken) return <Message title="We couldn't open your camera" body="You can still choose a photo of your ref from your photos." />;
  if (!granted) return null;
  return <camera.CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" animateShutter={false} onCameraReady={() => onState("ready")} onMountError={() => setBroken(true)} />;
}

// What the camera sees, in the viewfinder. A build without expo-camera shows
// a note instead, and its shutter opens the phone's own camera.
export function LiveCamera({ cameraRef, ask, onState }: { cameraRef: RefObject<CameraView | null>; /** Ask for the camera now (not under the page intro). */ ask: boolean; onState: (state: CameraState) => void }) {
  useEffect(() => {
    if (!liveCamera) onState("ready");
  }, [onState]);
  if (!liveCamera) return <Message title="Open your ref" body="Tap the button below to open your camera." />;
  return <OpenCamera camera={liveCamera} cameraRef={cameraRef} ask={ask} onState={onState} />;
}

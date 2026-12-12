import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Screen, Toast, type ToastState } from "@/frontend/components/ui";
import { BackRow } from "../components/BackRow";
import { OfficialProfileView } from "../components/official/OfficialProfileView";

// /profile/anoulam: the official AnoUlam profile, opened from an official
// meal or post (?tab=posts: one of its posts).
export default function OfficialProfileScreen() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [toast, setToast] = useState<ToastState | null>(null);

  return (
    <Screen padded={false} edges={["top"]} dismissKeyboardOnTap={false}>
      <BackRow />
      <OfficialProfileView initialTab={tab === "posts" ? "posts" : "recipes"} onToast={(message, tone) => setToast({ id: Date.now(), message, tone })} />
      <Toast toast={toast} onHide={() => setToast(null)} />
    </Screen>
  );
}

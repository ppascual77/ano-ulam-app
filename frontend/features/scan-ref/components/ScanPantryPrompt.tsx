import { useCallback, useEffect, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { BottomSheet, Button, isPopupOpen } from "@/frontend/components/ui";
import { showGlobalToast } from "@/frontend/components/ui/GlobalToast";
import { Text } from "@/frontend/components/ui/Text";
import { track } from "@/frontend/core/analytics/analytics";
import { usePantryActions } from "@/frontend/core/pantry/hooks/usePantry";
import { pantryName } from "@/frontend/core/pantry/pantryName";
import { useScanSessionStore, type PantryOffer } from "../store/useScanSessionStore";
import { namesLine } from "../utils/scanList";
import { QuestionTitle } from "./QuestionTitle";

// Home slides back in first. Before Home's own check-ins (1.2s and up), which
// wait while a sheet is open.
const OPEN_DELAY_MS = 500;
const NAMES_SHOWN = 14;

// Home, just back from a scan: keep what it found in the pantry? Asked here
// and not on the scan's list, where they're still checking what's right.
export function ScanPantryPrompt() {
  const leftWith = useScanSessionStore((s) => s.leftWith);
  const pantry = usePantryActions();
  // What it opened with: held while it shows and slides away.
  const [shown, setShown] = useState<PantryOffer | null>(null);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    if (!leftWith || !focused) return;
    let timer: ReturnType<typeof setTimeout>;
    const attempt = () => {
      timer = setTimeout(() => {
        if (isPopupOpen() || AppState.currentState !== "active") return attempt();
        const { change, setLeftWith } = useScanSessionStore.getState();
        change({ askedPantry: true });
        track("scan_pantry_asked", { items: leftWith.picks.length });
        setShown(leftWith);
        setOpen(true);
        setLeftWith(null);
      }, OPEN_DELAY_MS);
    };
    attempt();
    return () => clearTimeout(timer);
  }, [leftWith, focused]);

  if (!shown) return null;
  const { picks, unknown } = shown;
  const count = `${picks.length} ${picks.length === 1 ? "item" : "items"}`;

  const save = () => {
    const ids = picks.map((p) => p.id);
    const session = useScanSessionStore.getState();
    pantry.addMany(picks);
    session.change({ pantried: [...session.pantried, ...ids] });
    track("scan_pantry_added", { items: picks.length, not_in_catalog: unknown });
    setOpen(false);
    showGlobalToast({
      tone: "success",
      message: `Added ${count} to your pantry.${unknown ? ` ${unknown} ${unknown === 1 ? "isn't" : "aren't"} in our ingredients yet.` : ""}`,
      action: {
        label: "Undo",
        inSheet: true,
        onPress: () => {
          const { pantried, change } = useScanSessionStore.getState();
          pantry.removeMany(ids);
          change({ pantried: pantried.filter((id) => !ids.includes(id)) });
        },
      },
    });
  };

  return (
    <BottomSheet visible={open} onClose={() => setOpen(false)} onClosed={() => setShown(null)} fitContent>
      <View className="px-5 pb-4 pt-10">
        <QuestionTitle text={`Save ${picks.length === 1 ? "this" : "these"} to your pantry`} />
        <Text className="mt-2 font-inter-regular text-[15px] leading-[22px] text-ink">From your scan. By Pantry and your grocery list will know you have {picks.length === 1 ? "it" : "them"}.</Text>
        <Text className="my-5 border-y border-ink-emphasis/10 py-4 font-inter-medium text-[15px] leading-[23px] text-ink-emphasis">
          {namesLine(picks.map((p) => pantryName(p.name)), NAMES_SHOWN)}
        </Text>
        <Button label={`Save ${count}`} accessibilityRole="button" onPress={save} />
        <Pressable onPress={() => setOpen(false)} accessibilityRole="button" className="mt-1.5 min-h-12 items-center justify-center active:opacity-60">
          <Text className="font-inter-semibold text-body-lg text-primary">Not now</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

import { useState } from "react";
import { Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Check } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { useSaveScanItems } from "../hooks/useSaveScanItems";
import type { PantryOffer } from "../store/useScanSessionStore";

// Above the meals: keep the scan's items in the pantry? A line, not a sheet,
// so it's easy to pass by; Home asks once if they do (ScanPantryPrompt).
export function ScanPantryLine({ offer }: { offer: PantryOffer }) {
  const items = useSaveScanItems();
  // Just saved, from here: the line says so instead of a toast.
  const [saved, setSaved] = useState<PantryOffer | null>(null);
  const count = (saved ?? offer).picks.length;
  if (!count) return null;
  const label = `${count} ${count === 1 ? "item" : "items"}`;
  const onPress = () => {
    void Haptics.selectionAsync();
    if (saved) items.undo(saved);
    else items.save(offer, "meals");
    setSaved(saved ? null : offer);
  };
  return (
    <View className="mt-2 min-h-[52px] flex-row items-center gap-3 border-y border-ink-emphasis/10">
      <View className="flex-1 flex-row items-center gap-2 py-2">
        {saved && <Check color={colors.primary} size={18} strokeWidth={2.6} />}
        <Text className={`shrink text-[15px] leading-[21px] ${saved ? "font-inter-semibold text-primary" : "font-inter-medium text-ink-emphasis"}`}>{saved ? `${label} in your pantry` : `Save your ${label} to your pantry?`}</Text>
      </View>
      <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={saved ? "Undo saving to your pantry" : `Save ${label} to your pantry`} className="h-11 justify-center active:opacity-60">
        <Text className={`text-[15px] ${saved ? "font-inter-medium text-ink-subtle" : "font-inter-semibold text-primary"}`}>{saved ? "Undo" : "Save"}</Text>
      </Pressable>
    </View>
  );
}

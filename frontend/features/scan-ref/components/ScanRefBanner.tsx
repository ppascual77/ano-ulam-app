import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ChevronRight, ScanLine } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";

// Home's way into the scan, under By Budget / By Pantry: one row that says
// what it does. A white card like Home's others, so each tab's own main button
// stays the loudest.
export function ScanRefBanner() {
  return (
    <Pressable
      onPress={() => router.push("/scan-ref")}
      accessibilityRole="button"
      accessibilityLabel="Scan your ref. Take a photo, get meal ideas"
      className="flex-row items-center gap-3 rounded-2xl border border-ink-emphasis/10 bg-white px-3 py-3 shadow-sm active:bg-ink-emphasis/5"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-primary">
        <ScanLine color={colors.white} size={20} strokeWidth={2.25} />
      </View>
      <View className="flex-1">
        <Text className="font-inter-bold text-body-lg text-ink-emphasis">Scan your ref</Text>
        <Text className="font-inter-regular text-small tracking-normal text-ink-subtle">Take a photo, get meal ideas</Text>
      </View>
      <ChevronRight color={colors.ink.subtle} size={20} />
    </Pressable>
  );
}

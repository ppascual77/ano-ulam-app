import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ChevronRight, ScanLine } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";

// Home's way into the scan, under By Budget / By Pantry: one row that says
// what it does. Soft green, so each tab's own main button stays the loudest.
export function ScanRefBanner() {
  return (
    <Pressable
      onPress={() => router.push("/scan-ref")}
      accessibilityRole="button"
      accessibilityLabel="Scan your ref. Take a photo, get meal ideas"
      className="flex-row items-center gap-3 rounded-2xl bg-tinted-bg px-3 py-3 active:opacity-80"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-primary">
        <ScanLine color={colors.white} size={20} strokeWidth={2.25} />
      </View>
      <View className="flex-1">
        <Text className="font-inter-bold text-body-lg text-ink-emphasis">Scan your ref</Text>
        <Text className="font-inter-regular text-small tracking-normal text-ink">Take a photo, get meal ideas</Text>
      </View>
      <ChevronRight color={colors.primary} size={20} />
    </Pressable>
  );
}

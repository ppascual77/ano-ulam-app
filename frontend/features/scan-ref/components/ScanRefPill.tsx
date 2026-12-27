import { Pressable } from "react-native";
import { router } from "expo-router";
import { ScanLine } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";

// Home's way into the scan: a pill beside By Budget / By Pantry, as tall as
// the switch (its row stretches it).
export function ScanRefPill({ short = false }: { /** Narrow phones: "Scan ref", so nothing is squeezed. */ short?: boolean }) {
  return (
    <Pressable
      onPress={() => router.push("/scan-ref")}
      accessibilityRole="button"
      accessibilityLabel="Scan your ref"
      accessibilityHint="Take a photo of your ref and see what you can cook"
      hitSlop={4}
      className="min-h-10 flex-row items-center gap-1.5 rounded-full bg-primary px-3 active:opacity-80"
    >
      <ScanLine color={colors.white} size={16} strokeWidth={2.25} />
      <Text className="font-inter-semibold text-small tracking-normal text-white">{short ? "Scan ref" : "Scan your ref"}</Text>
    </Pressable>
  );
}

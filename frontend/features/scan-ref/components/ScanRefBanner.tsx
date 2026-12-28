import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ChevronRight, Lock, ScanLine } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { ProBadge } from "@/frontend/core/pro/components/ProBadge";
import { ProFeatureSheet } from "@/frontend/core/pro/components/ProFeatureSheet";
import { useScanAccess } from "../hooks/useScanAccess";

// Home's way into the scan, under By Budget / By Pantry: one row that says
// what it does. A white card like Home's others, so each tab's own main button
// stays the loudest. Locked once a free account's scan is used (today's list
// still opens until midnight): a tap shows what Pro does with it.
export function ScanRefBanner() {
  const { locked, hasList } = useScanAccess();
  const [wallOpen, setWallOpen] = useState(false);
  const line = locked ? "You've used your free scan" : hasList ? "Go back to today's scan" : "Take a photo, get meal ideas";
  return (
    <>
      <Pressable
        onPress={() => (locked ? setWallOpen(true) : router.push("/scan-ref"))}
        accessibilityRole="button"
        accessibilityLabel={`Scan your ref. ${line}${locked ? ". Locked, get more with Pro" : ""}`}
        className="flex-row items-center gap-3 rounded-2xl border border-ink-emphasis/10 bg-white px-3 py-3 shadow-sm active:bg-ink-emphasis/5"
      >
        <View className="h-10 w-10 items-center justify-center rounded-full bg-primary">
          <ScanLine color={colors.white} size={20} strokeWidth={2.25} />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="font-inter-bold text-body-lg text-ink-emphasis">Scan your ref</Text>
            {locked && <ProBadge />}
          </View>
          <Text className="font-inter-regular text-small tracking-normal text-ink-subtle">{line}</Text>
        </View>
        {locked ? <Lock color={colors.ink.subtle} size={18} /> : <ChevronRight color={colors.ink.subtle} size={20} />}
      </Pressable>
      <ProFeatureSheet feature={wallOpen ? "scan" : null} onClose={() => setWallOpen(false)} />
    </>
  );
}

import { useRef } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ArrowRight, Star } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { BottomSheet } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { PartnerAudience } from "./PartnerSections";
import { PartnerPhone } from "./PartnerPhone";

// Settings > About > Partner with AnoUlam: the short version, so a curious
// brand isn't hit with every detail at once. Who they'd reach, then "Learn
// more" for the full page (/partner). No contact button here: that comes
// at the end of the details.
export function PartnerSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  // Open the details page only once the sheet has gone: pushing a screen
  // while its Modal is still up can leave it stuck over the new one.
  const openDetails = useRef(false);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      fitContent
      heightPercent={0.92}
      handleClassName="bg-white/40"
      onClosed={() => {
        if (!openDetails.current) return;
        openDetails.current = false;
        router.push("/partner");
      }}
    >
      <View className="h-60 justify-end overflow-hidden bg-brand-green-dark px-6 pb-6">
        {/* The app on a phone with a sponsored card, rising out of the bottom edge. */}
        <View className="absolute" style={{ right: 20, top: 34 }}>
          <PartnerPhone width={120} />
        </View>
        <View className="gap-3" style={{ marginRight: 160 }}>
          <View className="flex-row items-center gap-1.5 self-start rounded-full bg-white/10 px-2.5 py-1.5">
            <Star color={colors.tintedBg} size={14} />
            <Text className="font-inter-bold text-small uppercase text-tinted-bg">For brands</Text>
          </View>
          <Text accessibilityRole="header" className="font-inter-extrabold text-heading-lg tracking-display text-white">
            Reach people who love food<Text className="text-brand-orange">.</Text>
          </Text>
        </View>
      </View>

      <View className="gap-6 px-6 pb-6 pt-6">
        <Text className="font-inter-regular text-body-lg text-ink">
          Connect your brand with Filipinos looking for affordable meals, recipes, and smarter food choices.
        </Text>
        <PartnerAudience />
        <View className="gap-1.5">
          <Pressable
            onPress={() => {
              openDetails.current = true;
              onClose();
            }}
            accessibilityRole="button"
            className="h-14 flex-row items-center justify-center gap-2.5 rounded-2xl bg-primary active:opacity-80"
          >
            <Text className="font-inter-bold text-body-lg text-white">Learn more</Text>
            <ArrowRight color={colors.white} size={20} />
          </Pressable>
          <Pressable onPress={onClose} accessibilityRole="button" className="h-12 items-center justify-center active:opacity-60">
            <Text className="font-inter-semibold text-body-lg text-ink">Not now</Text>
          </Pressable>
        </View>
      </View>
    </BottomSheet>
  );
}

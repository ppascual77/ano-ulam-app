import { useEffect } from "react";
import { Linking, Pressable, View } from "react-native";
import { ChevronRight, Clock } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import type { SponsorMatch } from "../sponsors";

// "No time to cook today?": a meal prep partner's ready-made version of what
// the meal is built on, under the ingredients list (the same look as the
// meal prep preview in Partner with AnoUlam). Labeled Sponsored; an admin
// preview of an unsigned deal says Preview instead, so nobody mistakes it
// for a live ad.
export function ReadyMadeCard({ match }: { match: SponsorMatch }) {
  const { sponsor, preview } = match;
  const tappable = !!sponsor.url;

  // One "shown" per meal opened (the sheet remounts this per meal), the
  // count we report back to the partner beside the taps.
  useEffect(() => {
    if (!preview) track("sponsor_shown", { sponsor: sponsor.id, placement: sponsor.placement });
  }, [preview, sponsor.id, sponsor.placement]);

  const open = () => {
    if (!preview) track("sponsor_tapped", { sponsor: sponsor.id, placement: sponsor.placement });
    Linking.openURL(sponsor.url).catch(() => {});
  };

  return (
    <Pressable
      onPress={tappable ? open : undefined}
      disabled={!tappable}
      accessibilityRole={tappable ? "link" : undefined}
      accessibilityLabel={`Sponsored. No time to cook today? Get ${sponsor.product} ready-made from ${sponsor.name}.`}
      accessibilityHint={tappable ? `Opens ${sponsor.name}'s order page` : undefined}
      className="mt-4 gap-3 rounded-2xl bg-brand-green-dark px-3.5 py-3.5 active:opacity-90"
    >
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-white/10">
          <Clock color={colors.white} size={20} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-bold text-body text-white">No time to cook today?</Text>
          <Text className="mt-0.5 font-inter-regular text-small text-white/80">
            Get {sponsor.product} ready-made from <Text className="font-inter-bold text-white">{sponsor.name}</Text>
          </Text>
        </View>
        {tappable && <ChevronRight color={colors.white} size={18} />}
      </View>
      <View className="flex-row items-center justify-between gap-2 border-t border-white/10 pt-2.5">
        <Text className="flex-1 font-inter-regular text-small text-white/80" numberOfLines={1}>
          {sponsor.promoCode ? (
            <>
              Code <Text className="font-inter-bold text-white">{sponsor.promoCode}</Text> · {sponsor.detail}
            </>
          ) : (
            sponsor.detail
          )}
        </Text>
        <View className="rounded-md bg-white px-1.5 py-0.5">
          <Text className="font-inter-bold text-sub uppercase text-price-rise">{preview ? "Preview" : "Sponsored"}</Text>
        </View>
      </View>
    </Pressable>
  );
}

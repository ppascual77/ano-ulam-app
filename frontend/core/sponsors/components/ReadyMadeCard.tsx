import { useEffect } from "react";
import { Linking, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Text } from "@/frontend/components/ui/Text";
import { track } from "@/frontend/core/analytics/analytics";
import type { SponsorMatch } from "../sponsors";
import { SPONSOR_BRANDS } from "../sponsorBrands";

// A meal prep partner's ready-made version of what the meal is built on,
// under the ingredients list. Shaped like the app's own cards (see
// sponsorBrands.ts for why): their product photo, one line with their logo,
// name and "Sponsored" (the same line on every sponsored unit), a headline
// for this screen, one line of pitch, and one action with the offer inside
// it. The whole card is the tap target. An admin preview of an unsigned
// deal says Preview instead of Sponsored.
export function ReadyMadeCard({ match }: { match: SponsorMatch }) {
  const { sponsor, preview } = match;
  const brand = SPONSOR_BRANDS[sponsor.id];
  const tappable = !!sponsor.url;
  // The button shows in an admin preview even before there's a link, so the
  // screenshot for the pitch looks like the real thing.
  const showCta = tappable || preview;

  // One "shown" per meal opened (the sheet remounts this per meal), the
  // count we report back to the partner beside the taps.
  useEffect(() => {
    if (!preview && brand) track("sponsor_shown", { sponsor: sponsor.id, placement: sponsor.placement });
  }, [preview, brand, sponsor.id, sponsor.placement]);

  if (!brand) return null;

  const open = () => {
    if (!preview) track("sponsor_tapped", { sponsor: sponsor.id, placement: sponsor.placement });
    Linking.openURL(sponsor.url).catch(() => {});
  };

  return (
    <Pressable
      onPress={tappable ? open : undefined}
      disabled={!tappable}
      accessibilityRole={tappable ? "link" : undefined}
      accessibilityLabel={`Sponsored by ${sponsor.name}. ${sponsor.headline} ${sponsor.pitch}${
        sponsor.promo ? ` ${sponsor.promo.offer} with code ${sponsor.promo.code}.` : ""
      }`}
      accessibilityHint={tappable ? `Opens ${sponsor.name}'s order page` : undefined}
      className="mt-4 overflow-hidden rounded-2xl border border-ink-emphasis/10 bg-white active:opacity-90"
    >
      <Image source={brand.photo} style={{ width: "100%", aspectRatio: 2.6 }} contentFit="cover" accessibilityIgnoresInvertColors />
      <View className="px-3.5 pb-3.5 pt-3">
        <View className="flex-row items-center gap-1.5">
          <Image source={brand.logo} style={{ width: 18, height: 18, borderRadius: 9 }} contentFit="cover" />
          <Text className="font-inter-semibold text-small text-ink-subtle" numberOfLines={1}>
            {sponsor.name}
            <Text className="font-inter-regular text-small text-ink-subtle">{preview ? "  · Preview" : "  · Sponsored"}</Text>
          </Text>
        </View>
        <Text className="mt-1.5 font-inter-bold text-subheading text-ink-emphasis">{sponsor.headline}</Text>
        <Text className="mt-0.5 font-inter-regular text-small text-ink">{sponsor.pitch}</Text>
        {showCta && (
          <View className="mt-3 min-h-11 flex-row items-center justify-center rounded-xl px-3" style={{ backgroundColor: brand.tint }}>
            <Text className="font-inter-bold text-body" style={{ color: brand.accent }} numberOfLines={1}>
              {sponsor.cta}
              {sponsor.promo && (
                <Text className="font-inter-medium text-body" style={{ color: brand.accent }}>
                  {`  · ${sponsor.promo.offer} with ${sponsor.promo.code}`}
                </Text>
              )}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

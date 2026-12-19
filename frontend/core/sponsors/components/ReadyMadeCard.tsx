import { useEffect } from "react";
import { Linking, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { track } from "@/frontend/core/analytics/analytics";
import type { SponsorMatch } from "../sponsors";
import { SPONSOR_BRANDS } from "../sponsorBrands";

// "No time to cook today?": a meal prep partner's ready-made version of what
// the meal is built on, under the ingredients list. Drawn in the partner's
// own logo and colors (sponsorBrands.ts) so it reads as their ad, not an
// AnoUlam screen, and always labeled Sponsored. An admin preview of an
// unsigned deal says Preview instead, so nobody mistakes it for a live ad.

// Hex alpha suffixes for the brand accent's hairlines.
const RING = "59"; // ~35%
const LINE = "33"; // ~20%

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
      accessibilityLabel={`Sponsored by ${sponsor.name}. No time to cook today? ${sponsor.product}`}
      accessibilityHint={tappable ? `Opens ${sponsor.name}'s order page` : undefined}
      className="mt-4 overflow-hidden rounded-2xl active:opacity-90"
      style={{ borderWidth: 1, borderColor: brand.accent + RING }}
    >
      <LinearGradient colors={brand.gradient} locations={[0, 0.6, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16 }}>
        <View className="flex-row items-center gap-3">
          <Image
            source={brand.logo}
            accessibilityIgnoresInvertColors
            style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, borderColor: brand.accent }}
            contentFit="cover"
          />
          <View className="flex-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 font-inter-bold text-sub uppercase tracking-widest" style={{ color: brand.accent }} numberOfLines={1}>
                {sponsor.name}
              </Text>
              <View className="rounded-md border border-white/25 px-1.5 py-0.5">
                <Text className="font-inter-bold text-sub uppercase tracking-wide text-white/60">{preview ? "Preview" : "Sponsored"}</Text>
              </View>
            </View>
            <Text className="mt-1 font-inter-bold text-subheading text-white">No time to cook today?</Text>
            <Text className="mt-0.5 font-inter-regular text-small text-white/75">{sponsor.product}</Text>
          </View>
        </View>

        {sponsor.facts.length > 0 && (
          <View className="mt-3.5 flex-row flex-wrap gap-1.5">
            {sponsor.facts.map((fact) => (
              <View key={fact} className="rounded-full px-2.5 py-1" style={{ borderWidth: 1, borderColor: brand.accent + "73" }}>
                <Text className="font-inter-semibold text-small" style={{ color: brand.soft }}>
                  {fact}
                </Text>
              </View>
            ))}
          </View>
        )}

        {(sponsor.promo || showCta) && (
          <View className="mt-3.5 flex-row items-center justify-between gap-3 pt-3" style={{ borderTopWidth: 1, borderTopColor: brand.accent + LINE }}>
            {sponsor.promo ? (
              <View className="flex-1 items-start">
                <Text className="font-inter-regular text-small text-white/75">{sponsor.promo.offer} with</Text>
                <View className="mt-0.5 rounded-md px-1.5" style={{ borderWidth: 1, borderStyle: "dashed", borderColor: brand.accent + "B3" }}>
                  <Text className="font-inter-extrabold text-body tracking-wide text-white">{sponsor.promo.code}</Text>
                </View>
              </View>
            ) : (
              <View className="flex-1" />
            )}
            {showCta && (
              <View className="flex-row items-center gap-1.5 rounded-full px-4 py-2.5" style={{ backgroundColor: brand.accent }}>
                <Text className="font-inter-extrabold text-body" style={{ color: brand.onAccent }}>
                  {sponsor.cta}
                </Text>
                <ArrowRight color={brand.onAccent} size={15} strokeWidth={2.6} />
              </View>
            )}
          </View>
        )}
      </LinearGradient>
    </Pressable>
  );
}

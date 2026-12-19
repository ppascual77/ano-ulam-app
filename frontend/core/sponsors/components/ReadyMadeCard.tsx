import { useEffect } from "react";
import { Linking, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { ArrowRight } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import type { SponsorMatch } from "../sponsors";
import { SPONSOR_BRANDS } from "../sponsorBrands";

// A meal prep partner's ready-made version of what the meal is built on,
// under the ingredients list. Shaped like the app's own cards (see
// sponsorBrands.ts for why), top to bottom:
// - their product photo, with the "Sponsored" pill where people expect an
//   ad's label (an admin preview of an unsigned deal says Preview);
// - their logo, name and where they serve;
// - a headline for this screen and one line of pitch;
// - up to three facts, in the same strip style as the meal's stat cards;
// - one action in their color, the promo code under it.
// The whole card is the tap target.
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

  const facts = sponsor.stats.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(", ");

  return (
    <Pressable
      onPress={tappable ? open : undefined}
      disabled={!tappable}
      accessibilityRole={tappable ? "link" : undefined}
      accessibilityLabel={`Sponsored by ${sponsor.name}, ${sponsor.area}. ${sponsor.headline} ${sponsor.pitch} ${facts}.${
        sponsor.promo ? ` ${sponsor.promo.offer} with code ${sponsor.promo.code}.` : ""
      }`}
      accessibilityHint={tappable ? `Opens ${sponsor.name}'s order page` : undefined}
      className="mt-4 overflow-hidden rounded-2xl border border-ink-emphasis/10 bg-white active:opacity-90"
    >
      <View>
        <Image source={brand.photo} style={{ width: "100%", aspectRatio: 2 }} contentFit="cover" accessibilityIgnoresInvertColors />
        <View className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2 py-1">
          <Text className="font-inter-semibold text-sub text-ink-emphasis">{preview ? "Preview" : "Sponsored"}</Text>
        </View>
      </View>

      <View className="px-4 pb-4 pt-3.5">
        <View className="flex-row items-center gap-2">
          <Image
            source={brand.logo}
            style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: colors.webDivider }}
            contentFit="cover"
          />
          <Text className="flex-1 font-inter-semibold text-small text-ink-emphasis" numberOfLines={1}>
            {sponsor.name}
            <Text className="font-inter-regular text-small text-ink-subtle">{` · ${sponsor.area}`}</Text>
          </Text>
        </View>

        <Text className="mt-2.5 font-inter-bold text-subheading tracking-tight text-ink-emphasis">{sponsor.headline}</Text>
        <Text className="mt-0.5 font-inter-regular text-small text-ink">{sponsor.pitch}</Text>

        {sponsor.stats.length > 0 && (
          <View className="mt-3.5 flex-row rounded-xl border border-ink-emphasis/10 py-2.5">
            {sponsor.stats.map((stat, i) => (
              <View key={stat.label} className={`flex-1 items-center ${i > 0 ? "border-l border-ink-emphasis/10" : ""}`}>
                <Text className="font-inter-bold text-body text-ink-emphasis" numberOfLines={1} adjustsFontSizeToFit>
                  {stat.value}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-sub text-ink-subtle">{stat.label}</Text>
              </View>
            ))}
          </View>
        )}

        {showCta && (
          <View className="mt-3.5 min-h-12 flex-row items-center justify-center gap-2 rounded-xl px-4" style={{ backgroundColor: brand.accent }}>
            <Text className="font-inter-bold text-body text-white">{sponsor.cta}</Text>
            <ArrowRight color={colors.white} size={16} strokeWidth={2.4} />
          </View>
        )}
        {sponsor.promo && (
          <Text className="mt-2.5 text-center font-inter-regular text-small text-ink-subtle">
            {`${sponsor.promo.offer} with code `}
            <Text className="font-inter-bold text-small" style={{ color: brand.accent }}>
              {sponsor.promo.code}
            </Text>
          </Text>
        )}
      </View>
    </Pressable>
  );
}

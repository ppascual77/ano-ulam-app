import { Pressable, ScrollView, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Screen } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { findPartnerType } from "../partnerContent";
import { PARTNER_THEME } from "../components/partnerTheme";
import { PartnerCta, PartnerGets, PartnerSection, PartnerWays } from "../components/PartnerSections";

// /partner/[type], from an "Are you a…?" row on /partner: the pitch for one
// kind of partner. A light header with a preview of what it could look
// like in the app, ways to work together, what they get, and "Let’s work
// together" at the end (its email says which kind they are).
export default function PartnerTypeScreen() {
  const { type: typeId } = useLocalSearchParams<{ type: string }>();
  const insets = useSafeAreaInsets();
  const type = findPartnerType(typeId);
  if (!type) return <Redirect href="/partner" />;
  const theme = PARTNER_THEME[type.id];

  return (
    <Screen padded={false} edges={[]} dismissKeyboardOnTap={false}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className={`gap-3.5 px-6 pb-7 ${theme.heroClass}`} style={{ paddingTop: insets.top + 8 }}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back" className="h-11 w-11 justify-center">
            <ArrowLeft color={colors.ink.emphasis} size={22} />
          </Pressable>
          <View className={`mt-2 self-start rounded-full px-2.5 py-1.5 ${theme.chipClass}`}>
            <Text className="font-inter-bold text-small uppercase text-white">{type.chip}</Text>
          </View>
          <Text accessibilityRole="header" className="font-inter-extrabold text-heading-lg tracking-display text-ink-emphasis">
            {type.headline}
            <Text className="text-accent">.</Text>
          </Text>
          <Text className="font-inter-regular text-body-lg text-ink">{type.intro}</Text>
          <View className="mt-2.5 gap-3 rounded-3xl border border-ink-emphasis/10 bg-white p-4">{theme.preview}</View>
        </View>

        <View className="gap-9 px-6 pt-8" style={{ paddingBottom: insets.bottom + 40 }}>
          <PartnerSection title="Ways to work together">
            <PartnerWays ways={type.ways} />
          </PartnerSection>
          <PartnerSection title="What you get">
            <PartnerGets gets={type.gets} />
          </PartnerSection>
          <PartnerCta title={type.ctaTitle} body={type.ctaBody} subject={type.emailSubject} />
        </View>
      </ScrollView>
    </Screen>
  );
}

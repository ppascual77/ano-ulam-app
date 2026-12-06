import { useRef, useState } from "react";
import { Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, ChevronRight, MessageCircleQuestion, ShieldCheck } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Screen, useStatusBarStrip } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { PARTNER_TYPES } from "../partnerContent";
import { PARTNER_THEME } from "../components/partnerTheme";
import { PartnerAudience, PartnerCta, PartnerSection } from "../components/PartnerSections";
import { PartnerPhone } from "../components/PartnerPhone";

// /partner, from the Partner sheet's "Learn more": the full pitch for
// brands. Who they'd reach, an "Are you a…?" row per kind of partner (each
// opens its own page), our promise to cooks, and "Let’s work together" at
// the very end. "Something else?" scrolls down to it.
export default function PartnerScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [heroHeight, setHeroHeight] = useState(0);
  const ctaY = useRef(0);
  // The page scrolls under the status bar: light clock over the dark green
  // header, dark once it's scrolled past.
  const statusBar = useStatusBarStrip({ color: colors.brandGreen.dark, darkUntil: heroHeight || 400 });

  return (
    <Screen padded={false} edges={[]} dismissKeyboardOnTap={false}>
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} onScroll={statusBar.onScroll} scrollEventThrottle={16}>
        <View
          onLayout={(e) => setHeroHeight(e.nativeEvent.layout.height)}
          className="overflow-hidden bg-brand-green-dark px-6"
          style={{ paddingTop: insets.top + 8 }}
        >
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back" className="h-11 w-11 justify-center">
            <ArrowLeft color={colors.white} size={22} />
          </Pressable>
          <View className="mt-8 gap-3.5">
            <View className="self-start rounded-full bg-white/10 px-2.5 py-1.5">
              <Text className="font-inter-bold text-small uppercase text-tinted-bg">Partner with AnoUlam</Text>
            </View>
            <Text accessibilityRole="header" className="font-inter-extrabold text-heading-lg tracking-display text-white">
              Reach people who love food<Text className="text-brand-orange">.</Text>
            </Text>
          </View>
          <Text className="mt-4 font-inter-regular text-body-lg text-white/85">
            Connect your brand with Filipinos looking for affordable meals, recipes, and smarter food choices.
          </Text>
          {/* The app on a phone with a sponsored card, rising out of the header's
              bottom edge. */}
          <View className="mt-8 h-72 items-center overflow-hidden">
            <PartnerPhone width={170} />
          </View>
        </View>

        <View className="gap-9 px-6 pt-8" style={{ paddingBottom: insets.bottom + 40 }}>
          <PartnerSection title="Who you’ll reach">
            <PartnerAudience boxed />
          </PartnerSection>

          <PartnerSection title="Who we work with">
            <View className="rounded-3xl border border-ink-emphasis/10 px-4 py-1">
              {PARTNER_TYPES.map((type) => {
                const { Icon, tileClass, iconColor } = PARTNER_THEME[type.id];
                return (
                  <PartnerTypeRow
                    key={type.id}
                    icon={<Icon color={iconColor} size={22} />}
                    tileClass={tileClass}
                    title={type.question}
                    body={type.teaser}
                    onPress={() => router.push({ pathname: "/partner/[type]", params: { type: type.id } })}
                  />
                );
              })}
              <PartnerTypeRow
                last
                icon={<MessageCircleQuestion color={colors.ink.normal} size={22} />}
                tileClass="bg-mood-bg"
                title="Something else?"
                body="Tell us your idea. We’re all ears."
                onPress={() => scrollRef.current?.scrollTo({ y: heroHeight + ctaY.current, animated: true })}
              />
            </View>
          </PartnerSection>

          {/* Said up front to brands, and the reason cooks trust the app:
              nobody pays to change a price or a cost. */}
          <View className="flex-row items-start gap-3.5 rounded-2xl border border-notice-border bg-notice-bg p-4">
            <ShieldCheck color={colors.notice.icon} size={22} />
            <View className="flex-1">
              <Text className="font-inter-bold text-body-lg text-notice-text">Our promise to cooks</Text>
              <Text className="mt-1 font-inter-regular text-body leading-5 text-notice-text">
                Prices and costs are never for sale, and anything sponsored is always labeled. That trust is why people use AnoUlam.
              </Text>
            </View>
          </View>

          {/* y within the content under the header; scrolling adds the header. */}
          <View onLayout={(e) => (ctaY.current = e.nativeEvent.layout.y)}>
            <PartnerCta
              title="Interested in partnering with us?"
              body="Let’s explore how we can work together."
              subject="Partnership inquiry"
            />
          </View>
        </View>
      </ScrollView>
      {statusBar.strip}
    </Screen>
  );
}

function PartnerTypeRow({
  icon,
  tileClass,
  title,
  body,
  onPress,
  last = false,
}: {
  icon: React.ReactNode;
  tileClass: string;
  title: string;
  body: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className={`flex-row items-center gap-3.5 py-3.5 active:opacity-60 ${last ? "" : "border-b border-ink-emphasis/10"}`}
    >
      <View className={`h-11 w-11 items-center justify-center rounded-2xl ${tileClass}`}>{icon}</View>
      <View className="flex-1">
        <Text className="font-inter-bold text-body-lg text-ink-emphasis">{title}</Text>
        <Text className="mt-0.5 font-inter-regular text-body leading-5 text-ink-subtle">{body}</Text>
      </View>
      <ChevronRight color={colors.ink.subtle} size={18} />
    </Pressable>
  );
}

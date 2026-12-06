import { View } from "react-native";
import { Image } from "expo-image";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";

// The phone on Partner with AnoUlam's dark green headers: a small drawing of the
// app's Home (greeting, today's plan with a meal photo) with a made-up
// sponsored card floating over it, so a brand sees where it could appear.
// Decorative: hidden from screen readers, text kept to one line each so the
// phone's text size setting can't break it. The header places and crops it.
const ADOBO = require("@/assets/mock-adobo-meal.jpg");

export function PartnerPhone({ width }: { width: number }) {
  const screenHeight = Math.round(width * 2);
  return (
    <View style={{ width }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View className="rounded-[32px] bg-web-ink p-1.5">
        <View className="overflow-hidden rounded-[27px] bg-white" style={{ height: screenHeight }}>
          {/* Home's green header with the greeting */}
          <View className="bg-home-top px-3 pb-9 pt-7">
            <Text numberOfLines={1} className="font-inter-medium text-sub text-home-name">
              Hello!
            </Text>
            <Text numberOfLines={1} className="mt-1 font-inter-bold text-small text-white">
              Ano ulam mo <Text className="text-accent">today?</Text>
            </Text>
          </View>
          {/* Today's plan */}
          <View className="-mt-6 mx-2 overflow-hidden rounded-2xl border border-ink-emphasis/10 bg-white">
            <Image source={ADOBO} style={{ width: "100%", height: width * 0.5 }} contentFit="cover" />
            <View className="px-2.5 py-2">
              <Text numberOfLines={1} className="font-inter-semibold text-sub uppercase text-ink-subtle">
                Tonight
              </Text>
              <Text numberOfLines={1} className="mt-0.5 font-inter-bold text-small text-ink-emphasis">
                Pork Adobo
              </Text>
            </View>
          </View>
          {/* The rest of Home, as soft bars */}
          <View className="mx-2 mt-3 gap-2">
            <View className="h-7 rounded-xl bg-mood-bg" />
            <View className="h-7 rounded-xl bg-tinted-bg" />
            <View className="h-7 rounded-xl bg-mood-bg" />
          </View>
          {/* Dynamic Island */}
          <View className="absolute left-0 right-0 top-1.5 items-center">
            <View className="h-4 rounded-full" style={{ width: width * 0.3, backgroundColor: colors.black }} />
          </View>
        </View>
      </View>

      {/* The made-up placement, over the plan */}
      <View className="absolute -left-4 -right-4 rounded-2xl bg-white p-2" style={{ top: width * 0.98, elevation: 6, shadowColor: colors.black, shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } }}>
        <View className="flex-row items-center gap-2">
          <View className="h-8 w-8 items-center justify-center rounded-lg bg-category-breakfast">
            <Text numberOfLines={1} className="font-inter-extrabold text-sub text-accent">
              Logo
            </Text>
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text numberOfLines={1} className="flex-shrink font-inter-bold text-sub text-ink-emphasis">
                [Your Brand]
              </Text>
              <View className="rounded bg-category-breakfast px-1">
                <Text className="font-inter-bold text-sub uppercase text-price-rise">Ad</Text>
              </View>
            </View>
            <Text numberOfLines={1} className="mt-0.5 font-inter-regular text-sub text-ink-subtle">
              The soy sauce in tonight’s adobo
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

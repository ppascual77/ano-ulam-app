import { Image, View, useWindowDimensions } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { SignInPrompt } from "@/frontend/features/auth/components/SignInPrompt";
import type { SignInProvider } from "@/frontend/features/auth/hooks/useAuth";

// No results ("We're curating your meals"), or the in-page daily limit.
// The copy mentions budget because the web shares it with the budget
// suggester; kept as-is per the hand-off.
export function EmptyMealView({ limitReached = false }: { limitReached?: boolean }) {
  const { height } = useWindowDimensions();
  return (
    <View className="mx-10 items-center justify-center" style={{ minHeight: height * 0.4 }}>
      <Image source={require("@/assets/browse/empty-meal-hero.png")} style={{ width: 200, height: 200 }} />
      <Text className="my-2 text-center font-inter-bold text-subheading text-web-ink">
        {limitReached ? "You've hit your " : "We're "}
        <Text className="text-brand-orange">{limitReached ? "daily limit" : "curating"}</Text>
        {limitReached ? "" : " your meals"}
      </Text>
      <Text className="px-5 text-center font-inter-regular text-body text-web-ink-muted">
        {limitReached
          ? "Your searches reset at midnight. Pro has no daily limit."
          : "More options for this budget and preference are on the way. Try adjusting your budget in the meantime."}
      </Text>
    </View>
  );
}

// In place of the results once a guest uses up today's searches (under
// DailyLimitSheet, and still there once that's closed).
export function GuestLimitGate({ onSignIn, signingIn = false }: { onSignIn: (provider: SignInProvider) => void; signingIn?: boolean }) {
  return (
    <View className="py-8">
      <SignInPrompt
        art={require("@/assets/onboarding/slide-1.gif")}
        title="Explore more meals"
        description="That's today's free searches. Sign in to keep searching, save your favorites and track your nutrition."
        onSignIn={onSignIn}
        signingIn={signingIn}
      />
    </View>
  );
}

import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Gift, X } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import { track } from "@/frontend/core/analytics/analytics";
import { useIntroOnce, useSeenIntrosStore } from "@/frontend/core/preferences/store/useSeenIntrosStore";
import { homeCardCopy, homeCardDue, leadChoice, type EarnOffer, type EarnProChoice } from "@/frontend/core/pro/earnOffer";
import { useEarnOffer } from "@/frontend/core/pro/hooks/useEarnOffer";
import { noteEarnPick, openEarnProChoice } from "@/frontend/core/pro/store/useEarnFlowStore";
import { useProStore } from "@/frontend/core/pro/store/useProStore";

// What stays on Home after EarnProSplash: one line on earning Pro free, that
// opens the same thing the splash's button did. Until its ✕, or a reward is
// earned (RewardCelebration puts it away).
export function EarnProHomeCard() {
  const { offer } = useEarnOffer();
  const isPro = useProStore((s) => s.isPro);
  const proKnown = useProStore((s) => s.checked && s.earnedChecked);
  const seenLoaded = useSeenIntrosStore((s) => s.loaded);
  const splash = useIntroOnce("earn-pro-splash");
  const card = useIntroOnce("earn-pro-card");
  const lead = leadChoice(offer);
  if (!offer || !lead || !homeCardDue({ offer, proKnown, isPro, seenLoaded, splashSeen: !splash.due, cardSeen: !card.due })) return null;
  return <Card offer={offer} lead={lead} onDismiss={card.markSeen} />;
}

function Card({ offer, lead, onDismiss }: { offer: EarnOffer; lead: EarnProChoice; onDismiss: () => void }) {
  const copy = homeCardCopy(offer);
  useEffect(() => {
    track("earn_pro_shown", { place: "home_card" });
  }, []);
  return (
    <Animated.View entering={FadeIn.duration(200)}>
      <View className="mt-5 flex-row items-center rounded-2xl bg-accent/10">
        <Pressable
          onPress={() => {
            noteEarnPick(lead, "home_card");
            openEarnProChoice(lead);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${copy.title}. ${copy.body}`}
          className="flex-1 flex-row items-center gap-3 py-3.5 pl-4 active:opacity-60"
        >
          <View className="h-10 w-10 items-center justify-center rounded-full bg-accent">
            <Gift color={colors.white} size={18} />
          </View>
          <View className="flex-1">
            <Text className="font-inter-bold text-body text-ink-emphasis">{copy.title}</Text>
            <Text className="font-inter-regular text-small text-ink-subtle">{copy.body}</Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => {
            track("earn_pro_dismissed", { place: "home_card" });
            onDismiss();
          }}
          accessibilityRole="button"
          accessibilityLabel="Hide this"
          className="h-11 w-11 items-center justify-center active:opacity-60"
        >
          <X color={colors.ink.subtle} size={16} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

import { View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Gift } from "lucide-react-native";
import { colors } from "@/frontend/constants/theme";
import { POST_REWARD_DAYS } from "../proContent";

// One line on Pro rewards for the sign-up moments (the login gate sheets,
// onboarding's account slide): an accent gift and "Share a photo of your
// ulam, get 7 days of Pro free": the food post, since its days start right
// away. The database grants the reward.
export function EarnProNote() {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-5 w-5 items-center justify-center rounded-full bg-accent">
        <Gift color={colors.white} size={11} strokeWidth={2.5} />
      </View>
      <Text className="flex-1 font-inter-regular text-body text-ink-emphasis">
        Share a photo of your ulam, get <Text className="font-inter-semibold text-accent">{POST_REWARD_DAYS} days of Pro free</Text>
      </Text>
    </View>
  );
}

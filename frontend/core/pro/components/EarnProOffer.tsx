import { View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/frontend/components/ui/Text";
import { Camera, ChefHat } from "lucide-react-native";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { POST_REWARD_DAYS, RECIPE_REWARD_DAYS } from "../proContent";
import { useProRewardProgress } from "../hooks/useProRewardProgress";
import { usePaysForPro } from "../store/useProStore";
import { RewardRow, type EarnProChoice } from "./EarnProSheet";

// MOCK: shows the offer in every Pro prompt for everyone (guests,
// subscribers, rewards already claimed), so each place it appears can be
// checked. Set to false to show it only to signed-in users who haven't
// claimed any reward yet.
const MOCK_ALWAYS_SHOW = true;

/** Whether the Pro prompts (DailyLimitSheet, ProFeatureSheet) offer the
 *  free-Pro rewards: a signed-in free user who hasn't claimed any reward
 *  yet (neither the recipe nor the photo post, also not under a deleted
 *  account). Hidden while the progress loads, so it never pops in for
 *  someone who already claimed one. */
export function useShowEarnProOffer() {
  const signedIn = !!useAuth().session;
  const paysForPro = usePaysForPro();
  const { data: progress } = useProRewardProgress();
  if (MOCK_ALWAYS_SHOW) return true;
  if (!signedIn || paysForPro || !progress) return false;
  return progress.approvedRecipes === 0 && !progress.hasPhotoPost;
}

/** Where each reward is earned, the same places Settings' Earn free Pro
 *  leads: Add a Recipe, or Discover (where the + posts one). Call it once
 *  the prompt has fully closed. */
export function openEarnProChoice(choice: EarnProChoice) {
  if (choice === "recipe") router.push("/add-recipe");
  else router.push("/discover");
}

type EarnProOfferProps = {
  /** A reward was picked: close the prompt, then go (openEarnProChoice). */
  onPick: (choice: EarnProChoice) => void;
};

// Inside a Pro prompt, under the way to buy Pro: the other way in, sharing
// (EarnProSheet's two rewards as tappable rows). Only for someone who
// hasn't claimed either reward yet (useShowEarnProOffer); after the first
// claim the prompts go back to just Pro.
export function EarnProOffer({ onPick }: EarnProOfferProps) {
  return (
    <View className="gap-2">
      <Text className="font-inter-semibold text-small text-ink-subtle">Or earn Pro free</Text>
      <View className="rounded-2xl border border-ink-emphasis/10">
        <RewardRow
          icon={ChefHat}
          title="Add a recipe"
          days={RECIPE_REWARD_DAYS}
          detail="Once your first recipe is approved."
          onPress={() => onPick("recipe")}
        />
        <View className="border-t border-ink-emphasis/10">
          <RewardRow
            icon={Camera}
            title="Share a food post"
            days={POST_REWARD_DAYS}
            detail="Your first post with a photo."
            onPress={() => onPick("post")}
          />
        </View>
      </View>
    </View>
  );
}

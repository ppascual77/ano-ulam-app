import { View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/frontend/components/ui/Text";
import { Camera, ChefHat } from "lucide-react-native";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { POST_REWARD_DAYS, RECIPE_REWARD_DAYS } from "../proContent";
import { allRewardsEarned, useProRewardProgress } from "../hooks/useProRewardProgress";
import { usePaysForPro } from "../store/useProStore";
import { RewardRow, type EarnProChoice } from "./EarnProSheet";

/** Whether the Pro prompts (DailyLimitSheet, ProFeatureSheet) offer the
 *  free-Pro rewards: a signed-in free user with a reward still unclaimed
 *  (the recipe or the photo post, also not claimed under a deleted
 *  account). Hidden while the progress loads, so it never pops in for
 *  someone who already claimed both. */
export function useShowEarnProOffer() {
  const signedIn = !!useAuth().session;
  const paysForPro = usePaysForPro();
  const { data: progress } = useProRewardProgress();
  if (!signedIn || paysForPro || !progress) return false;
  return !allRewardsEarned(progress);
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
// (EarnProSheet's rewards as tappable rows). Only the rewards still
// unclaimed are listed (useShowEarnProOffer hides it once both are); after
// the last claim the prompts go back to just Pro.
export function EarnProOffer({ onPick }: EarnProOfferProps) {
  const { data: progress } = useProRewardProgress();
  const showRecipe = !progress || progress.approvedRecipes === 0;
  const showPost = !progress || !progress.hasPhotoPost;
  return (
    <View className="gap-2">
      <Text className="font-inter-semibold text-small text-ink-subtle">Or earn Pro free</Text>
      <View className="rounded-2xl border border-ink-emphasis/10">
        {showRecipe && (
          <RewardRow
            icon={ChefHat}
            title="Add a recipe"
            days={RECIPE_REWARD_DAYS}
            detail="Once your first recipe is approved."
            onPress={() => onPick("recipe")}
          />
        )}
        {showPost && (
          <View className={showRecipe ? "border-t border-ink-emphasis/10" : undefined}>
            <RewardRow
              icon={Camera}
              title="Share a food post"
              days={POST_REWARD_DAYS}
              detail="Your first post with a photo."
              onPress={() => onPick("post")}
            />
          </View>
        )}
      </View>
    </View>
  );
}

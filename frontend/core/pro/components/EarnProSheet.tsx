import { useRef } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Camera, ChefHat } from "lucide-react-native";
import { AppText, BottomSheet, Button } from "@/frontend/components/ui";
import type { EarnPlace } from "@/frontend/core/analytics/analytics";
import type { ProRewardProgress } from "@/api/proRewards";
import { POST_REWARD_DAYS, RECIPE_REWARD_DAYS } from "@/frontend/core/pro/proContent";
import { leadChoice, type EarnProChoice } from "../earnOffer";
import { useEarnOffer } from "../hooks/useEarnOffer";
import { noteEarnPick } from "../store/useEarnFlowStore";
import { RewardRow } from "./RewardRow";

type EarnProSheetProps = {
  visible: boolean;
  /** Which screen opened it, for analytics. */
  place: EarnPlace;
  /** What the user has already done (from the database); null while it loads. */
  progress: ProRewardProgress | null;
  /** Hide it (an action was picked, or it was swiped down / tapped outside). */
  onClose: () => void;
  /** Once it has fully closed: what was picked, or null if it was just
   *  dismissed. Open the next screen or sheet here, never under it. */
  onClosed: (choice: EarnProChoice | null) => void;
};

// Discover (for signed-in free users after a few reels) and Settings' "Earn
// free Pro" (any time, IMP-15): sharing earns Pro time. Says up front what
// earns what (once each), the food post first since its Pro starts right
// away, then where the user already stands: posted or not, recipe approved,
// in review or not, and only the days still to earn.
export function EarnProSheet({ visible, place, progress, onClose, onClosed }: EarnProSheetProps) {
  const choice = useRef<EarnProChoice | null>(null);
  const { offer } = useEarnOffer();
  const pick = (next: EarnProChoice) => {
    noteEarnPick(next, place);
    choice.current = next;
    onClose();
  };

  // One claim each: the first photo post, the first approved recipe.
  const recipesDone = (progress?.approvedRecipes ?? 0) > 0;
  const postDone = progress?.hasPhotoPost ?? false;
  const inReview = offer?.recipe === "in_review";
  const daysLeft = (recipesDone ? 0 : RECIPE_REWARD_DAYS) + (postDone ? 0 : POST_REWARD_DAYS);
  const recipeDetail = recipesDone ? "Your recipe was approved." : inReview ? "In review. Pro starts once it's approved." : "Starts once it's approved.";
  // Opened from Settings after both are earned: a thank-you, nothing to do.
  const allDone = recipesDone && postDone;
  const recipeOpen = !recipesDone && !inReview;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        const picked = choice.current;
        choice.current = null;
        onClosed(picked);
      }}
      heightPercent={0.85}
      fitContent
    >
      <View className="gap-6 px-6 pb-8 pt-10">
        <View className="gap-2">
          <AppText variant="sectionTitle" dot>
            {allDone ? "You earned your free Pro" : leadChoice(offer) === "recipe" ? "Your recipe can earn you Pro" : "Your ulam can earn you Pro"}
          </AppText>
          <Text className="font-inter-regular text-body text-ink-subtle">
            {allDone
              ? "Thanks for sharing with the community. Each reward is once per person."
              : "Every ulam you share helps someone answer \"ano ulam?\" today. We'll thank you with Pro."}
          </Text>
        </View>

        <View className="gap-3">
          <View className="rounded-2xl border border-ink-emphasis/10">
            <RewardRow
              icon={Camera}
              title="Share a food post"
              days={POST_REWARD_DAYS}
              detail={postDone ? "Your photo post is in." : "Any ulam photo. Starts right away."}
              done={postDone}
            />
            <View className="border-t border-ink-emphasis/10">
              <RewardRow icon={ChefHat} title="Add a recipe" days={RECIPE_REWARD_DAYS} detail={recipeDetail} done={recipesDone} />
            </View>
          </View>
          {!allDone && (
            <Text className="text-center font-inter-medium text-small text-ink-subtle">
              {recipesDone || postDone ? `Up to ${daysLeft} more days of Pro, free.` : `Up to ${daysLeft} days of Pro, free.`}
            </Text>
          )}
        </View>

        {/* Only what's still left to do: the first open action leads. */}
        <View className="gap-4">
          {!postDone && <Button label="Share a food post" onPress={() => pick("post")} />}
          {recipeOpen &&
            (postDone ? (
              <Button label="Add a recipe" onPress={() => pick("recipe")} />
            ) : (
              <Pressable onPress={() => pick("recipe")} hitSlop={8} className="items-center active:opacity-60">
                <Text className="font-inter-semibold text-body text-primary">Add a recipe</Text>
              </Pressable>
            ))}
        </View>
      </View>
    </BottomSheet>
  );
}

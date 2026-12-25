import { useEffect } from "react";
import { View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Camera, ChefHat, Hourglass } from "lucide-react-native";
import { track, type EarnPlace } from "@/frontend/core/analytics/analytics";
import { leadChoice, type EarnOffer, type EarnProChoice } from "../earnOffer";
import { POST_REWARD_DAYS, RECIPE_REWARD_DAYS } from "../proContent";
import { noteEarnPick } from "../store/useEarnFlowStore";
import { RewardRow } from "./RewardRow";

type EarnProOfferProps = {
  /** What's still to earn (useEarnOffer); show this only when there is one. */
  offer: EarnOffer;
  /** Where it's offered, for analytics. */
  place: EarnPlace;
  /** Over the rows; null: none (the screen's own title says it). */
  heading?: string | null;
  /** A smaller line under the heading. */
  detail?: string;
  /** The celebration's button after a post made from here, naming what they
   *  go back to. */
  resume?: string;
  /** A reward was picked: close the prompt, then go (openEarnProChoice). */
  onPick: (choice: EarnProChoice) => void;
};

// The other way into Pro, sharing: the rewards still to earn as tappable
// rows. The food post comes first (Pro starts right away), then the recipe
// (once it's approved); one already waiting on review says so instead.
export function EarnProOffer({ offer, place, heading = "Or earn Pro free", detail, resume, onPick }: EarnProOfferProps) {
  // Nothing to tap: only the recipe in review is left.
  const waiting = leadChoice(offer) === null;
  useEffect(() => {
    if (!waiting) track("earn_pro_shown", { place });
  }, [waiting, place]);
  const pick = (choice: EarnProChoice) => {
    noteEarnPick(choice, place, resume);
    onPick(choice);
  };
  return (
    <View className="gap-2">
      {heading !== null && (
        <View>
          <Text className="font-inter-semibold text-body text-ink-emphasis">{waiting ? "Your free Pro is on its way" : heading}</Text>
          {detail && !waiting && <Text className="font-inter-regular text-small text-ink-subtle">{detail}</Text>}
        </View>
      )}
      <View className="rounded-2xl border border-ink-emphasis/10">
        {offer.post && (
          <RewardRow
            icon={Camera}
            title="Share a food post"
            days={POST_REWARD_DAYS}
            detail="Any ulam photo. Starts right away."
            onPress={() => pick("post")}
          />
        )}
        {offer.recipe !== "done" && (
          <View className={offer.post ? "border-t border-ink-emphasis/10" : undefined}>
            {offer.recipe === "in_review" ? (
              <RewardRow icon={Hourglass} title="Your recipe is in review" days={RECIPE_REWARD_DAYS} detail="Pro starts once it's approved." />
            ) : (
              <RewardRow
                icon={ChefHat}
                title="Add a recipe"
                days={RECIPE_REWARD_DAYS}
                detail="Starts once it's approved."
                onPress={() => pick("recipe")}
              />
            )}
          </View>
        )}
      </View>
    </View>
  );
}

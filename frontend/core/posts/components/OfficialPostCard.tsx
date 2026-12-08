import { Linking, Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { ArrowRight, Share2 } from "lucide-react-native";
import { colors } from "@/frontend/constants/theme";
import { FRAMED_POST_CLASS, PostAuthor, PostCaption, PostPhoto } from "./PostParts";

export const WEB_APP_URL = "https://anoulam.app";

export type OfficialPost = {
  image: number;
  caption: string;
  guideLabel: string;
  guideRoute: string;
};

// Copy verbatim from the web app's OfficialPostCard.tsx. Shown after the
// community list ends. The guides live on the web app (no guide screens in
// mobile yet), so the CTA opens them there.
export const OFFICIAL_POSTS: OfficialPost[] = [
  {
    image: require("@/assets/discover/high_prot.jpg"),
    caption:
      "Want to build muscle without giving up Filipino food? We put together a guide on high-protein ulam that's actually masarap. 💪",
    guideLabel: "View High Protein Guide",
    guideRoute: "/guides/high-protein",
  },
  {
    image: require("@/assets/discover/budget.jpg"),
    caption:
      "Luto ng masarap kahit tipid ang budget. Our Budget Meals Guide has ulam ideas under ₱150 that the whole family will love. 🍳",
    guideLabel: "View Budget Meals Guide",
    guideRoute: "/guides/budget-meals",
  },
];

type OfficialPostCardProps = {
  post: OfficialPost;
  /** Omitted: no share button (see FoodPostCard). */
  onShare?: () => void;
  onOpenPhoto: (image: number) => void;
  /** Tapping "AnoUlam" (opens the official profile). */
  onPressAuthor?: () => void;
  /** A card of its own, as FoodPostCard's framed. */
  framed?: boolean;
};

// Same layout as FoodPostCard, authored by AnoUlam, with a guide link.
// Share only, no like.
export function OfficialPostCard({ post, onShare, onOpenPhoto, onPressAuthor, framed = false }: OfficialPostCardProps) {
  return (
    <View className={framed ? FRAMED_POST_CLASS : "border-b border-web-divider pb-1"}>
      <PostAuthor name="AnoUlam" official onPress={onPressAuthor} />
      <PostCaption text={post.caption} />
      <Pressable
        onPress={() => Linking.openURL(`${WEB_APP_URL}${post.guideRoute}`)}
        className="mt-2.5 flex-row items-center gap-1.5 self-start px-4"
      >
        <Text className="font-inter-semibold text-small text-brand-green">{post.guideLabel}</Text>
        <ArrowRight color={colors.brandGreen.DEFAULT} size={12} />
      </Pressable>
      <PostPhoto source={post.image} inset={framed} onPress={() => onOpenPhoto(post.image)} />
      {onShare ? (
        <View className="mt-1 flex-row px-2">
          <Pressable onPress={onShare} accessibilityLabel="Share" className="h-11 w-11 items-center justify-center">
            <Share2 color={colors.webInk.body} size={19} />
          </Pressable>
        </View>
      ) : (
        <View className="h-3" />
      )}
    </View>
  );
}

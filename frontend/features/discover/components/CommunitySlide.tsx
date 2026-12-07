import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { ChevronRight, ChevronUp } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Avatar, Button } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import type { FoodPost } from "@/api/posts";

/** Posts a slide shows, newest first. */
export const SLIDE_POSTS = 4;

type CommunitySlideProps = {
  /** Up to four recent posts by other people. */
  posts: FoodPost[];
  /** Space above the content for the tabs row. */
  topInset: number;
  onOpenCommunity: () => void;
};

const visualOf = (post: FoodPost) => post.image_url ?? post.gif_url ?? post.link_image ?? post.sticker_url;

function PostTile({ post, onPress }: { post: FoodPost; onPress: () => void }) {
  const visual = visualOf(post);
  const name = post.display_name ?? "Cook";
  const line = post.caption?.trim() || post.link_title || "";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}'s post${line ? `: ${line}` : ""}. Opens Community`}
      className="flex-1 gap-1.5 active:opacity-80"
    >
      {visual ? (
        <Image source={{ uri: visual }} style={{ flex: 1, borderRadius: 14 }} contentFit="cover" />
      ) : (
        // A text-only post: its words stand in for the photo.
        <View className="flex-1 justify-center rounded-2xl bg-web-divider p-3">
          <Text numberOfLines={5} className="font-inter-medium text-body text-web-ink-soft">
            {line}
          </Text>
        </View>
      )}
      <View className="flex-row items-center gap-1.5">
        <Avatar name={name} imageUri={post.avatar_url ?? undefined} size={20} />
        <Text numberOfLines={1} className="flex-1 font-inter-semibold text-small text-web-ink">
          {name}
        </Text>
      </View>
      {visual && !!line && (
        <Text numberOfLines={1} className="font-inter-regular text-small text-web-ink-body">
          {line}
        </Text>
      )}
    </Pressable>
  );
}

// A page of the Recipes reel (every few meals): the newest Community posts
// in a 2x2 grid and a way in, so the Community tab is found by swiping, not
// only by spotting the tab. Any tile, or the button, opens Community; swiping
// up carries on with the recipes.
export function CommunitySlide({ posts, topInset, onOpenCommunity }: CommunitySlideProps) {
  const rows = [posts.slice(0, 2), posts.slice(2, SLIDE_POSTS)].filter((row) => row.length > 0);
  return (
    <View className="flex-1 bg-white px-5 pb-4" style={{ paddingTop: topInset + 16 }}>
      <Text className="font-inter-bold text-small uppercase text-accent">From the Community</Text>
      <Text accessibilityRole="header" className="mb-4 font-inter-extrabold text-heading text-ink-emphasis">
        What cooks are posting
      </Text>

      <View className="flex-1 gap-4">
        {rows.map((row, r) => (
          <View key={r} className="flex-1 flex-row gap-3">
            {row.map((post) => (
              <PostTile key={post.id} post={post} onPress={onOpenCommunity} />
            ))}
            {/* An odd last post keeps its half width. */}
            {row.length === 1 && <View className="flex-1" />}
          </View>
        ))}
      </View>

      <View className="mt-4">
        <Button
          label="Open Community"
          icon={<ChevronRight color={colors.white} size={18} strokeWidth={2.4} />}
          iconPosition="right"
          onPress={onOpenCommunity}
        />
      </View>
      <View pointerEvents="none" className="mt-3 flex-row items-center justify-center gap-1">
        <ChevronUp color={colors.webInk.body} size={12} />
        <Text className="font-inter-regular text-sub text-web-ink-body">Swipe up to keep browsing recipes</Text>
      </View>
    </View>
  );
}

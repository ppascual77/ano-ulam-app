import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { ChevronLeft, Quote } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { UserAvatar } from "@/frontend/core/users/components/UserAvatar";
import { OFFICIAL_NAME, isOfficialUser } from "@/frontend/core/users/official";
import { colors } from "@/frontend/constants/theme";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import type { FoodPost } from "@/api/posts";
import { RatingBadge } from "@/frontend/core/posts/components/PostParts";

/** Posts a slide shows, newest first. */
export const SLIDE_POSTS = 4;

const GAP = 6;
// The fade under a tile's caption and poster: black at rising alpha, like
// the reel's own.
const SHADE = ["rgba(0,0,0,0)", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.85)"] as const;
// "See more posts": only the chevron eases a few points left and back,
// over and over, pointing the way; the words stay put (Reduce motion: still).
const NUDGE = 5;
const NUDGE_MS = 700;

type CommunitySlideProps = {
  /** Up to four recent posts by other people. */
  posts: FoodPost[];
  /** Space kept clear at the top for the tabs row. */
  topInset: number;
  /** Space kept clear at the bottom, lined up with a recipe page's. */
  textBottom: number;
  onOpenCommunity: () => void;
};

const visualOf = (post: FoodPost) => post.image_url ?? post.gif_url ?? post.link_image ?? post.sticker_url;
const nameOf = (post: FoodPost) => (isOfficialUser(post.user_id) ? OFFICIAL_NAME : (post.display_name ?? "A home cook"));
const lineOf = (post: FoodPost) => post.caption?.trim() || post.link_title || "";

// One post in the mosaic, like a small post card: its photo with the
// caption and who posted over a fade at the bottom (cut short with "..."
// when long), and the poster's rating at the top right if they gave one.
// A text-only post shows its words on a soft dark tile under a quote mark.
function Tile({ post, big }: { post: FoodPost; big: boolean }) {
  const visual = visualOf(post);
  const line = lineOf(post);
  const name = nameOf(post);
  const poster = (
    <View className="flex-row items-center gap-1.5">
      <UserAvatar userId={post.user_id} name={name} imageUri={post.avatar_url} size={big ? 20 : 16} />
      <Text numberOfLines={1} className={`flex-shrink font-inter-semibold text-white ${big ? "text-small" : "text-sub"}`}>
        {name}
      </Text>
    </View>
  );
  return (
    <View className="flex-1 overflow-hidden rounded-2xl bg-white/10">
      {visual ? (
        <>
          <Image source={{ uri: visual }} style={{ flex: 1 }} contentFit="cover" transition={200} />
          <LinearGradient colors={SHADE} pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: big ? "45%" : "70%" }} />
          <View className={`absolute bottom-0 left-0 right-0 ${big ? "gap-1.5 p-3" : "gap-1 p-2"}`}>
            {!!line && (
              <Text numberOfLines={big ? 2 : 1} className={`font-inter-bold text-white ${big ? "text-body" : "text-small"}`}>
                {line}
              </Text>
            )}
            {poster}
          </View>
        </>
      ) : (
        <View className={`flex-1 justify-between ${big ? "p-4" : "p-2.5"}`}>
          <View className={big ? "gap-3" : "gap-1.5"}>
            <Quote color={colors.accent} fill={colors.accent} size={big ? 24 : 14} />
            <Text numberOfLines={big ? 6 : 2} className={`font-inter-bold text-white ${big ? "text-heading" : "text-small"}`}>
              {line}
            </Text>
          </View>
          {poster}
        </View>
      )}
      {post.rating != null && <RatingBadge rating={post.rating} variant="tile" />}
    </View>
  );
}

// A page of the Recipes reel (every few meals) that stays in the reel's
// look, so it never reads as the end of Discover: on the same dark page,
// the newest posts as a photo mosaic under the tabs (the lead big on the
// left, the next three stacked on the right, each with its caption, poster
// and rating), then a white text block about the Community ("From the
// Community", "Fresh from home kitchens", and "See more posts" with its
// chevron nudging left, the swipe that opens Community), and the reel's
// "Swipe up for next meal" line below (drawn by DiscoverScreen, like on
// every page). A tap anywhere opens Community too;
// swiping up carries on with the recipes.
export function CommunitySlide({ posts, topInset, textBottom, onOpenCommunity }: CommunitySlideProps) {
  const reduceMotion = useReduceMotion();
  const nudge = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    const ease = { duration: NUDGE_MS, easing: Easing.inOut(Easing.sin) };
    nudge.value = withRepeat(withSequence(withTiming(-NUDGE, ease), withTiming(0, ease)), -1);
  }, [reduceMotion]);
  const nudgeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.value }] }));

  // The lead: the newest post with a photo, else the newest.
  const lead = posts.find((p) => !!visualOf(p)) ?? posts[0];
  if (!lead) return null;
  const others = posts.filter((p) => p.id !== lead.id).slice(0, SLIDE_POSTS - 1);
  const leadLine = lineOf(lead);
  const name = nameOf(lead);

  return (
    <Pressable
      onPress={onOpenCommunity}
      accessibilityRole="button"
      accessibilityLabel={`From the Community: ${name}'s post${leadLine ? `, ${leadLine}` : ""}, and ${others.length} more. Opens Community`}
      className="flex-1 bg-black px-3"
      style={{ paddingTop: topInset + 8, paddingBottom: textBottom }}
    >
      {/* The mosaic: the lead big on the left, the rest stacked beside it. */}
      <View className="flex-1 flex-row" style={{ gap: GAP }}>
        <View style={{ flex: others.length > 0 ? 1.6 : 1 }}>
          <Tile post={lead} big />
        </View>
        {others.length > 0 && (
          <View className="flex-1" style={{ gap: GAP }}>
            {others.map((post) => (
              <Tile key={post.id} post={post} big={false} />
            ))}
          </View>
        )}
      </View>

      {/* About the Community, in a recipe page's text style. */}
      <Animated.View entering={FadeIn.duration(250)} pointerEvents="none" className="mt-4 gap-2 px-2">
        <View className="flex-row items-center gap-1.5 self-start rounded-xl bg-white/20 px-2.5 py-1">
          <View className="h-1.5 w-1.5 rounded-full bg-accent" />
          <Text className="font-inter-semibold text-sub text-white">From the Community</Text>
        </View>
        <Text className="font-inter-bold text-heading leading-7 text-white">Fresh from home kitchens</Text>
        <View className="flex-row items-center gap-3">
          <Text numberOfLines={2} className="flex-1 font-inter-regular text-body text-white/70">
            Real meals shared by AnoUlam cooks.
          </Text>
          <View className="flex-row items-center gap-0.5">
            <Animated.View style={nudgeStyle}>
              <ChevronLeft color={colors.white} size={18} strokeWidth={2.4} />
            </Animated.View>
            <Text className="font-inter-semibold text-body text-white">See more posts</Text>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

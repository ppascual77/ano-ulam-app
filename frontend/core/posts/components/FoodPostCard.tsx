import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Ban, Clock, Flag, Heart, MoreHorizontal, Pencil, Share2, ShieldOff, Trash2 } from "lucide-react-native";
import { Confetti, Dropdown, useBurstOnActivate } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import type { FoodPost, PostRecipe } from "@/api/posts";
import { LinkPreviewCard } from "./LinkPreviewCard";
import { OFFICIAL_NAME, isOfficialUser } from "@/frontend/core/users/official";
import { PostRecipeCard } from "./PostRecipeCard";
import { UNNAMED_USER } from "@/frontend/features/auth/hooks/useDisplayName";
import { FRAMED_POST_CLASS, PostAuthor, PostCaption, PostPhoto, RatingBadge, SkeletonImage } from "./PostParts";

type FoodPostCardProps = {
  post: FoodPost;
  currentUserId: string | null;
  onLike: () => void;
  /** Omitted: no share button (Community sharing is off until shared posts
   *  have their own page; see the meal links for the pattern). */
  onShare?: () => void;
  onOpenPhoto: (uri: string) => void;
  /** Own posts only: the "..." menu shows when these are passed. */
  onEdit?: () => void;
  onDelete?: () => void;
  /** Someone else's post: report it (usePostModeration). */
  onReport?: () => void;
  /** Someone else's post: block its poster (usePostModeration). */
  onBlock?: () => void;
  /** Admins, someone else's post: hide it for everyone. */
  onAdminRemove?: () => void;
  /** Tapping the author (opens their profile). */
  onPressAuthor?: () => void;
  /** Opens the recipe they cooked (useOpenPostRecipe). */
  onOpenRecipe: (recipe: PostRecipe) => void;
  /** A card of its own (rounded, bordered, inset photo) instead of a feed
   *  row with a divider under it: the Community feed, Profile's Created. */
  framed?: boolean;
};

// One community post (the official account's reads as AnoUlam): author (and the place they ate, if tagged), caption, then whichever attachment it has
// (link preview, GIF, sticker, photo), the poster's rating (on the photo,
// or under the caption when there's none), the recipe they cooked, then like
// + share.
export function FoodPostCard({
  post,
  currentUserId,
  onLike,
  onShare,
  onOpenPhoto,
  onEdit,
  onDelete,
  onReport,
  onBlock,
  onAdminRemove,
  onPressAuthor,
  onOpenRecipe,
  framed = false,
}: FoodPostCardProps) {
  const liked = !!currentUserId && post.liked;
  const likeCount = post.like_count;
  const official = isOfficialUser(post.user_id);
  // Hearts burst when a like lands (not on unlike, not on first render).
  const likeBurstId = useBurstOnActivate(liked);

  const menuItems = [
    ...(onEdit ? [{ label: "Edit", icon: <Pencil color={colors.webInk.soft} size={12} />, onPress: onEdit }] : []),
    ...(onDelete
      ? [{ label: "Delete", icon: <Trash2 color={colors.like} size={12} />, onPress: onDelete, destructive: true }]
      : []),
    ...(onReport ? [{ label: "Report post", icon: <Flag color={colors.webInk.soft} size={12} />, onPress: onReport }] : []),
    ...(onBlock
      ? [{ label: `Block ${post.display_name ?? "user"}`, icon: <Ban color={colors.like} size={12} />, onPress: onBlock, destructive: true }]
      : []),
    ...(onAdminRemove
      ? [{ label: "Remove post (admin)", icon: <ShieldOff color={colors.like} size={12} />, onPress: onAdminRemove, destructive: true }]
      : []),
  ];

  return (
    <View className={framed ? FRAMED_POST_CLASS : "border-b border-web-divider pb-1"}>
      {/* Only its poster still sees a hidden post: say so, and why.
          Reports only hide it while it waits for review; an admin removes. */}
      {post.hidden &&
        (post.hidden_reason === "reports" ? (
          <View className="mx-4 mt-3 flex-row items-center gap-2 rounded-xl bg-accent/10 px-3 py-2">
            <Clock color={colors.accent} size={13} />
            <Text className="flex-1 font-inter-medium text-small text-ink-emphasis">
              Hidden while we review reports. Only you can see this post for now.
            </Text>
          </View>
        ) : (
          <View className="mx-4 mt-3 flex-row items-center gap-2 rounded-xl bg-like-soft px-3 py-2">
            <ShieldOff color={colors.like} size={13} />
            <Text className="flex-1 font-inter-medium text-small text-like">
              Removed by AnoUlam for breaking the community guidelines. Only you can see this post.
            </Text>
          </View>
        ))}
      <PostAuthor
        name={official ? OFFICIAL_NAME : (post.display_name ?? UNNAMED_USER)}
        official={official}
        avatarUrl={post.avatar_url}
        onPress={onPressAuthor}
        place={post.place}
        trailing={
          menuItems.length > 0 && (
            <Dropdown
              trigger={
                <View className="p-1">
                  <MoreHorizontal color={colors.webInk.muted} size={16} />
                </View>
              }
              items={menuItems}
            />
          )
        }
      />

      {!!post.caption && <PostCaption text={post.caption} />}

      {post.link_url && (
        <View className="mx-4 mt-2.5">
          <LinkPreviewCard
            url={post.link_url}
            title={post.link_title}
            description={post.link_description}
            image={post.link_image}
          />
        </View>
      )}

      {post.gif_url && (
        <View className="mx-4 mt-2.5 overflow-hidden rounded-2xl">
          <SkeletonImage source={{ uri: post.gif_url }} style={{ width: "100%", aspectRatio: 4 / 3 }} />
        </View>
      )}

      {post.sticker_url && (
        <View className="mt-2.5 items-center">
          <SkeletonImage source={{ uri: post.sticker_url }} style={{ width: 128, height: 128, borderRadius: 16, overflow: "hidden" }} contentFit="contain" />
        </View>
      )}

      {post.image_url && (
        <PostPhoto source={{ uri: post.image_url }} inset={framed} onPress={() => onOpenPhoto(post.image_url as string)}>
          {post.rating != null && <RatingBadge rating={post.rating} variant="photo" />}
        </PostPhoto>
      )}
      {!post.image_url && post.rating != null && <RatingBadge rating={post.rating} variant="inline" />}

      {/* Lined up with the photo above it. */}
      {post.recipe && (
        <View className={`mt-2.5 ${framed ? "mx-2.5" : "mx-4"}`}>
          <PostRecipeCard recipe={post.recipe} onPress={() => onOpenRecipe(post.recipe as PostRecipe)} />
        </View>
      )}

      <View className="mt-1 flex-row items-center px-2">
        <Pressable
          onPress={onLike}
          accessibilityLabel={liked ? "Unlike" : "Like"}
          className="h-11 flex-row items-center gap-1.5 px-2"
        >
          <View>
            {/* "up": this heart sits at the post's left edge, so the default
                up-left fan would send most pieces off-screen. */}
            <Confetti burstId={likeBurstId} direction="up" />
            <Heart
              color={liked ? colors.like : colors.webInk.body}
              fill={liked ? colors.like : "none"}
              size={20}
            />
          </View>
          {likeCount > 0 && (
            <Text className={`font-inter-semibold text-body ${liked ? "text-like" : "text-web-ink-body"}`}>
              {likeCount}
            </Text>
          )}
        </Pressable>
        {onShare && (
          <Pressable onPress={onShare} accessibilityLabel="Share" className="h-11 w-11 items-center justify-center">
            <Share2 color={colors.webInk.body} size={19} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

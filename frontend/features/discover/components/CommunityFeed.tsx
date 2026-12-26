import { useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { GestureDetector, type Gesture } from "react-native-gesture-handler";
import { Text } from "@/frontend/components/ui/Text";
import { ConfirmSheet, Spinner } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import type { FoodPost } from "@/api/posts";
import { useNavSpace } from "@/frontend/components/navigation/useNavSpace";
import { usePostList } from "@/frontend/core/posts/hooks/usePosts";
import { useOpenPostRecipe } from "@/frontend/core/posts/hooks/useOpenPostRecipe";
import { usePostModeration } from "@/frontend/core/posts/hooks/usePostModeration";
import { FoodPostCard } from "@/frontend/core/posts/components/FoodPostCard";
import { OFFICIAL_POSTS, OfficialPostCard } from "@/frontend/core/posts/components/OfficialPostCard";
import { ImageLightbox } from "@/frontend/core/posts/components/ImageLightbox";
import { PostSkeleton } from "@/frontend/core/posts/components/PostSkeleton";
import { openProfile } from "@/frontend/core/users/openProfile";
import { SignInButtons } from "@/frontend/features/auth/components/SignInButtons";
import { rewardLossLine, useRewardAtStake } from "@/frontend/core/pro/hooks/useRewardAtStake";
import type { SignInProvider } from "@/frontend/features/auth/hooks/useAuth";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { useTrendingOrMostSaved } from "@/frontend/core/meals/hooks/useTrendingMeals";
import { PostPrompt } from "./PostPrompt";
import { TrendingStrip } from "./TrendingStrip";
import { CommunityPickCard } from "./CommunityPickCard";

type CommunityFeedProps = {
  isGuest: boolean;
  currentUserId: string | null;
  /** Space reserved above the list for the header + tabs. */
  topInset: number;
  onLogIn: (provider: SignInProvider) => void;
  onToast: (message: string, tone?: "success" | "error") => void;
  /** Opens the composer to edit one of your posts. */
  onEditPost: (post: FoodPost) => void;
  /** The signed-in user, on the post prompt. */
  author: { name: string; avatarUrl: string | null };
  /** The post prompt: opens New Post, with the photo library if withPhoto. */
  onCreatePost: (withPhoto: boolean) => void;
  /** Bump to reload from the top (after a post is created or edited). */
  refreshKey: number;
  /** Opens a trending meal, or a post's recipe, in Meal Details. */
  onOpenMeal: (meal: MealType) => void;
  /** The list's own scrolling, which Discover's tab swipe runs alongside
   *  (otherwise the list takes every touch). */
  scrollGesture: ReturnType<typeof Gesture.Native>;
};

// Community tab body: a vertically scrolling feed of food posts, edge
// to edge with a light gray band between them, paged by 5, with AnoUlam's official
// posts appended once the list ends.
// A "What's on your plate?" prompt opens New Post. Under it, trending meals
// (anonymous save totals), or the most saved of all
// time when nothing is trending. The top trending meal also gets a card after
// the first post (only when something is trending). Guests get a join prompt instead.
export function CommunityFeed({
  isGuest,
  currentUserId,
  topInset,
  onLogIn,
  onToast,
  onEditPost,
  author,
  onCreatePost,
  refreshKey,
  onOpenMeal,
  scrollGesture,
}: CommunityFeedProps) {
  const feed = usePostList({ userId: null, enabled: !isGuest, pageSize: 5, refreshKey });
  const { space: navSpace } = useNavSpace();
  const strip = useTrendingOrMostSaved();
  const topPick = strip.trending[0];
  const openRecipe = useOpenPostRecipe(onOpenMeal);
  const [confirmPost, setConfirmPost] = useState<FoodPost | null>(null);
  // The confirm's line, set as it opens (kept while it slides away): the
  // post that earned Pro days says deleting takes them back.
  const rewardAtStake = useRewardAtStake();
  const [confirmBody, setConfirmBody] = useState("This cannot be undone.");
  const askDelete = async (post: FoodPost) => {
    const stake = await rewardAtStake("photo_post", post.id);
    setConfirmBody(stake ? rewardLossLine("post", stake.days) : "This cannot be undone.");
    setConfirmPost(post);
  };
  // Report (others' posts) and admin Remove, in each card's menu.
  const moderation = usePostModeration(feed, currentUserId, (message, tone) => onToast(message, tone));
  const [lightbox, setLightbox] = useState<{ uri: string } | number | null>(null);

  if (isGuest) {
    return (
      <View className="flex-1 items-center justify-center gap-5 px-8" style={{ paddingTop: topInset, paddingBottom: navSpace }}>
        <View className="h-16 w-16 items-center justify-center rounded-full bg-web-divider">
          <Text className="text-heading">🍽️</Text>
        </View>
        <View className="items-center">
          <Text className="mb-1 font-inter-bold text-subheading text-web-ink">Pull up a chair</Text>
          <Text className="text-center font-inter-regular text-body text-web-ink-muted">
            Log in to see what everyone&apos;s eating.
          </Text>
        </View>
        {/* Signing in also creates the account, so no separate sign-up. */}
        <View className="w-full">
          <SignInButtons onSignIn={onLogIn} />
        </View>
      </View>
    );
  }

  if (feed.error) {
    return (
      <View className="flex-1 items-center justify-center gap-3 px-8" style={{ paddingTop: topInset, paddingBottom: navSpace }}>
        <Text className="text-center font-inter-regular text-body text-web-ink-muted">
          Couldn't load the community feed.
        </Text>
        <Pressable onPress={feed.retry} className="rounded-2xl border border-web-divider px-5 py-2.5">
          <Text className="font-inter-medium text-body text-web-ink-soft">Try again</Text>
        </Pressable>
      </View>
    );
  }

  // On top of the feed, and of its loading placeholder.
  const header = (
    <View className="bg-white" style={{ paddingTop: topInset }}>
      <PostPrompt userId={currentUserId} author={author} onPress={onCreatePost} />
      <TrendingStrip loading={strip.loading} entries={strip.entries} onOpenMeal={onOpenMeal} />
    </View>
  );

  if (feed.loading) {
    return (
      // The feed's own layout (Trending on white, posts on gray), so nothing
      // moves when the posts arrive. Trending shows as soon as it's in.
      <View className="flex-1 overflow-hidden bg-web-divider" accessibilityLabel="Loading community posts">
        {header}
        <View className="gap-2 pt-2">
          <PostSkeleton layout="feed" />
          <PostSkeleton layout="feed" />
        </View>
      </View>
    );
  }

  return (
    <>
      <GestureDetector gesture={scrollGesture}>
      <FlatList
        data={feed.posts}
        keyExtractor={(post) => post.id}
        className="bg-web-divider"
        contentContainerStyle={{ paddingBottom: navSpace + 16 }}
        onEndReached={feed.loadMore}
        // Only once you reach the last post, not half a screen before.
        onEndReachedThreshold={0.1}
        refreshControl={
          <RefreshControl
            refreshing={feed.refreshing}
            onRefresh={() => {
              feed.refresh();
              void strip.refetch();
            }}
            tintColor={colors.webInk.muted}
            progressViewOffset={topInset}
          />
        }
        // White behind the tabs and Trending; the gray below shows between posts.
        ListHeaderComponent={header}
        renderItem={({ item: post, index }) => {
          const isOwn = !!currentUserId && post.user_id === currentUserId;
          return (
            <View className="mt-2">
              <FoodPostCard
                post={post}
                layout="feed"
                currentUserId={currentUserId}
                onLike={() => feed.toggleLike(post)}
                onOpenPhoto={(uri) => setLightbox({ uri })}
                onEdit={isOwn ? () => onEditPost(post) : undefined}
                onDelete={isOwn ? () => void askDelete(post) : undefined}
                {...moderation.actionsFor(post)}
                onPressAuthor={() => openProfile(post.user_id, currentUserId)}
                onOpenRecipe={openRecipe}
              />
              {index === 0 && topPick && <CommunityPickCard entry={topPick} onOpenMeal={onOpenMeal} />}
            </View>
          );
        }}
        ListEmptyComponent={
          <View className="items-center px-5 py-16">
            <Text className="mb-1 font-inter-semibold text-subheading text-web-ink">Quiet in here</Text>
            <Text className="font-inter-regular text-body text-web-ink-muted">Ano&apos;ng ulam mo today? Be the first to post it.</Text>
          </View>
        }
        ListFooterComponent={
          feed.hasMore ? (
            // Button's wavy line while the next page loads. The height is
            // always reserved, so the list doesn't jump.
            <View className="h-20 items-center justify-center">
              {feed.loadingMore && (
                <View className="w-full px-8">
                  <Spinner variant="wave" size={16} color={colors.accent} />
                </View>
              )}
            </View>
          ) : (
            // The list has ended: AnoUlam's official posts close it out.
            <View className="gap-2 pt-2">
              {OFFICIAL_POSTS.map((post) => (
                <OfficialPostCard
                  key={post.guideRoute}
                  post={post}
                  layout="feed"
                  onOpenPhoto={(image) => setLightbox(image)}
                  onPressAuthor={() => openProfile(null, currentUserId)}
                />
              ))}
            </View>
          )
        }
      />
      </GestureDetector>

      {moderation.sheets}
      <ConfirmSheet
        visible={!!confirmPost}
        title="Delete this post?"
        body={confirmBody}
        confirmLabel="Delete"
        onCancel={() => setConfirmPost(null)}
        onConfirm={() => {
          if (confirmPost) {
            void feed.remove(confirmPost).then((ok) => {
              if (!ok) onToast("Couldn't delete your post. Please try again.");
            });
          }
          setConfirmPost(null);
        }}
      />

      <ImageLightbox source={lightbox} onClose={() => setLightbox(null)} />
    </>
  );
}

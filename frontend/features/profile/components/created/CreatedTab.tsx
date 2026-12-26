import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { useQuery } from "@tanstack/react-query";
import { ChefHat, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react-native";
import { ConfirmSheet, Dropdown } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { useMealDetail } from "@/frontend/core/meals/hooks/useMealDetail";
import { MealCard } from "@/frontend/core/meals/components/card/MealCard";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import { mealRowToMealType } from "@/frontend/core/meals/utils/mealAdapter";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { FoodPostCard } from "@/frontend/core/posts/components/FoodPostCard";
import { ImageLightbox } from "@/frontend/core/posts/components/ImageLightbox";
import { PostSkeleton } from "@/frontend/core/posts/components/PostSkeleton";
import type { FoodPost } from "@/api/posts";
import { useOpenPostRecipe } from "@/frontend/core/posts/hooks/useOpenPostRecipe";
import { usePostList } from "@/frontend/core/posts/hooks/usePosts";
import { useDeleteRecipe, useMyRecipes } from "../../hooks/useProfile";
import { useLastDefined } from "../../hooks/useLastDefined";
import { MealGrid } from "../MealGrid";
import { MealGridSkeleton } from "../MealGridSkeleton";
import { EmptyState } from "../EmptyState";
import { RecipeStatusBadge } from "../CardOverlays";
import { rewardLossLine, useRewardAtStake } from "@/frontend/core/pro/hooks/useRewardAtStake";

type CreatedTabProps = {
  posterId: string | null;
  /** False at the recipe limit: the "+" is dimmed and inert. */
  canCreate: boolean;
  onCreate: () => void;
  onEditPost: (post: FoodPost) => void;
  /** Bumped by the screen's scroll view near the bottom: load more posts. */
  loadMoreSignal: number;
  onToast: (message: string, tone: "success" | "error") => void;
};

// The recipe editor doesn't exist yet (Add a Recipe only creates).
const EDIT_COMING_SOON = "Editing recipes is coming soon";

function OwnerMenu({ status, onEdit, onDelete }: { status?: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <Dropdown
      trigger={
        <View className="h-6 w-6 items-center justify-center rounded-full bg-black/40">
          <MoreVertical color={colors.white} size={11} />
        </View>
      }
      items={[
        // A rejected recipe can only be deleted.
        ...(status === "rejected"
          ? []
          : [{ label: "Edit", icon: <Pencil color={colors.ink.subtle} size={12} />, onPress: onEdit }]),
        { label: "Delete", icon: <Trash2 color={colors.like} size={12} />, onPress: onDelete, destructive: true },
      ]}
    />
  );
}

// A section's label: small, quiet, with how many it holds. Creating is
// Profile's floating + (ProfileScreen), so no button here.
function SectionLabel({ title, count }: { title: string; count?: number }) {
  return (
    <Text className="font-inter-bold text-sub uppercase tracking-wide text-ink-subtle">
      {title}
      {count !== undefined && <Text className="text-ink-subtle/60">{`  ·  ${count}`}</Text>}
    </Text>
  );
}

export function CreatedTab({ posterId, canCreate, onCreate, onEditPost, loadMoreSignal, onToast }: CreatedTabProps) {
  const recipesQuery = useMyRecipes(posterId);
  const recipes = recipesQuery.data ?? [];
  const deleteRecipe = useDeleteRecipe(posterId);
  // Saving a post reloads this list too (useSavePost).
  const posts = usePostList({ userId: posterId ?? "", enabled: !!posterId, pageSize: 10 });
  const [lightbox, setLightbox] = useState<{ uri: string } | null>(null);
  // The post or recipe that earned Pro days: deleting it takes them back,
  // so the confirm says so (a post has no confirm otherwise).
  const rewardAtStake = useRewardAtStake();
  // Every post delete asks first (IMP-16), like Discover; `days` when it would
  // take back earned Pro days (the line says so), else null.
  const [confirmRewardPost, setConfirmRewardPost] = useState<{ post: FoodPost; days: number | null } | null>(null);
  const rewardPostTarget = useLastDefined(confirmRewardPost);
  const removePost = (post: FoodPost) =>
    void posts.remove(post).then((ok) => {
      if (!ok) onToast("Couldn't delete your post. Please try again.", "error");
    });

  useEffect(() => {
    if (loadMoreSignal > 0) void posts.loadMore();
    // Only on a new signal.
  }, [loadMoreSignal]);

  // Meal Details for a recipe: opens at once on the card, the full meal
  // (with ingredients) swaps in.
  const detail = useMealDetail();
  const detailMeal = detail.meal;
  const openRecipe = useOpenPostRecipe(detail.open);
  // A post's recipe is usually someone else's: no Edit or Delete on those.
  const ownsDetailMeal = !!detailMeal && recipes.some((meal) => meal.id === detailMeal.id);

  const [confirmLive, setConfirmLive] = useState<MealType | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ meal: MealType; fromDetails: boolean } | null>(null);
  // Set when Meal Details asks to delete: the confirm opens once it closes.
  const deleteAfterDetails = useRef<MealType | null>(null);
  const editAfterLive = useRef(false);
  const liveName = useLastDefined(confirmLive?.name);
  const deleteTarget = useLastDefined(confirmDelete);
  // Checked fresh before the recipe confirm opens, so its warning is there
  // from the start (kept while it closes).
  const [deleteStake, setDeleteStake] = useState<{ days: number } | null>(null);
  const askDeleteRecipe = async (meal: MealType, fromDetails: boolean) => {
    setDeleteStake(await rewardAtStake("recipe", meal.id));
    setConfirmDelete({ meal, fromDetails });
  };

  const edit = (meal: MealType) => {
    if (meal.status === "approved") setConfirmLive(meal);
    else onToast(EDIT_COMING_SOON, "success");
  };

  const runDelete = async () => {
    if (!confirmDelete?.meal.id) return;
    try {
      await deleteRecipe.mutateAsync(confirmDelete.meal.id);
    } catch {
      onToast("Couldn't delete this recipe. Please try again.", "error");
    }
    setConfirmDelete(null);
  };

  const isEmpty = !recipesQuery.isLoading && !posts.loading && recipes.length === 0 && posts.posts.length === 0;


  return (
    <View className="gap-8 pb-6">
      {isEmpty && (
        <EmptyState
          Icon={ChefHat}
          iconColor={colors.primary}
          title="Nothing here yet"
          body="Post a photo of what you ate, or share a recipe with the community."
          action={{ label: "Create", Icon: Plus, onPress: onCreate }}
        />
      )}

      {(recipesQuery.isLoading || recipes.length > 0) && (
        <View className="gap-3">
          <SectionLabel title="Recipes" count={recipesQuery.isLoading ? undefined : recipes.length} />
          {recipesQuery.isLoading ? (
            <MealGridSkeleton />
          ) : (
            <MealGrid
              items={recipes}
              keyOf={(meal) => meal.id ?? meal.name}
              renderItem={(meal, width) => {
                const live = !meal.status || meal.status === "approved";
                return (
                  <MealCard
                    meal={meal}
                    width={width}
                    layout="grid"
                    onPress={() => detail.open(meal)}
                    hideActions={!live}
                    dimmed={meal.status === "rejected"}
                    topLeft={live ? undefined : <RecipeStatusBadge status={meal.status} reason={meal.rejection_reason} />}
                    topRight={
                      <OwnerMenu
                        status={meal.status}
                        onEdit={() => edit(meal)}
                        onDelete={() => void askDeleteRecipe(meal, false)}
                      />
                    }
                  />
                );
              }}
            />
          )}
        </View>
      )}

      {(posts.loading || posts.posts.length > 0) && !isEmpty && (
        <View className="gap-3">
          <SectionLabel title="Food posts" count={posts.loading ? undefined : posts.posts.length} />
          {posts.loading ? (
            <View className="gap-3">
              <PostSkeleton />
              <PostSkeleton />
            </View>
          ) : (
            <View className="gap-3">
              {posts.posts.map((post) => (
                <FoodPostCard
                  key={post.id}
                  post={post}
                  layout="card"
                  currentUserId={posterId}
                  onLike={() => void posts.toggleLike(post)}
                  onOpenPhoto={(uri) => setLightbox({ uri })}
                  onEdit={() => onEditPost(post)}
                  onOpenRecipe={openRecipe}
                  onDelete={() =>
                    void rewardAtStake("photo_post", post.id).then((stake) => setConfirmRewardPost({ post, days: stake?.days ?? null }))
                  }
                />
              ))}
              {posts.loadingMore && <PostSkeleton />}
            </View>
          )}
        </View>
      )}

      <MealDetailSheet
        meal={detailMeal}
        loading={detail.loading}
        onClose={detail.close}
        onClosed={() => {
          const meal = deleteAfterDetails.current;
          deleteAfterDetails.current = null;
          if (meal) void askDeleteRecipe(meal, true);
        }}
        onNotify={onToast}
        recipeOwner={
          ownsDetailMeal
            ? {
                onEditRecipe: () => {
                  detail.close();
                  onToast(EDIT_COMING_SOON, "success");
                },
                onDeleteRecipe: () => {
                  deleteAfterDetails.current = detailMeal;
                  detail.close();
                },
              }
            : undefined
        }
      />

      <ConfirmSheet
        visible={!!confirmLive}
        title="This recipe is live"
        body={
          <Text className="mt-1 text-center font-inter-regular text-body text-ink-subtle">
            <Text className="font-inter-medium text-ink">{liveName}</Text> is currently visible to all users.
            Editing it will move it back to review and it won't be shown publicly until approved again.
          </Text>
        }
        confirmLabel="Edit Anyway"
        tone="primary"
        onCancel={() => setConfirmLive(null)}
        onConfirm={() => {
          editAfterLive.current = true;
          setConfirmLive(null);
        }}
        // The editor isn't built yet: say so once the confirm is gone.
        onClosed={() => {
          if (editAfterLive.current) onToast(EDIT_COMING_SOON, "success");
          editAfterLive.current = false;
        }}
      />

      <ConfirmSheet
        visible={!!confirmDelete}
        icon={
          deleteTarget?.fromDetails ? (
            <View className="h-12 w-12 items-center justify-center rounded-full bg-like-soft">
              <Trash2 color={colors.like} size={20} />
            </View>
          ) : undefined
        }
        title="Delete this recipe?"
        body={
          <Text className="mt-1 text-center font-inter-regular text-body text-ink-subtle">
            <Text className="font-inter-medium text-ink">{deleteTarget?.meal.name}</Text> will be permanently
            removed. This cannot be undone.
            {deleteStake ? `\n\n${rewardLossLine("recipe", deleteStake.days)}` : ""}
          </Text>
        }
        confirmLabel={deleteRecipe.isPending ? "Deleting…" : "Delete"}
        busy={deleteRecipe.isPending}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={runDelete}
      />

      <ConfirmSheet
        visible={!!confirmRewardPost}
        title="Delete this post?"
        body={rewardPostTarget?.days ? rewardLossLine("post", rewardPostTarget.days) : "This cannot be undone."}
        confirmLabel="Delete"
        onCancel={() => setConfirmRewardPost(null)}
        onConfirm={() => {
          if (confirmRewardPost) removePost(confirmRewardPost.post);
          setConfirmRewardPost(null);
        }}
      />

      <ImageLightbox source={lightbox} onClose={() => setLightbox(null)} />
    </View>
  );
}

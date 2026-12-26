import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { router } from "expo-router";
import { BadgeCheck, BookOpen, Mail, PhilippinePeso, Utensils, Zap, type LucideIcon } from "lucide-react-native";
import { colors } from "@/frontend/constants/theme";
import { showGlobalToast } from "@/frontend/components/ui";
import { openEmail, emailFallbackMessage } from "@/lib/openEmail";
import { MealCard } from "@/frontend/core/meals/components/card/MealCard";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import { useRealMeals } from "@/frontend/core/meals/hooks/useRealMeals";
import { useStableShuffle } from "@/frontend/core/meals/hooks/useStableShuffle";
import { FoodPostCard } from "@/frontend/core/posts/components/FoodPostCard";
import { ImageLightbox } from "@/frontend/core/posts/components/ImageLightbox";
import { OFFICIAL_POSTS, OfficialPostCard } from "@/frontend/core/posts/components/OfficialPostCard";
import { PostSkeleton } from "@/frontend/core/posts/components/PostSkeleton";
import { useOpenPostRecipe } from "@/frontend/core/posts/hooks/useOpenPostRecipe";
import { usePostList } from "@/frontend/core/posts/hooks/usePosts";
import { usePostModeration } from "@/frontend/core/posts/hooks/usePostModeration";
import { OFFICIAL_USER_ID } from "@/frontend/core/users/official";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { ProfileHeader } from "../ProfileHeader";
import { ProfileScaffold } from "../ProfileScaffold";
import { OFFICIAL_TABS, type ProfileTab } from "../ProfileTabBar";
import { MealGrid } from "../MealGrid";
import { MealGridSkeleton } from "../MealGridSkeleton";
import { useMealDetail } from "@/frontend/core/meals/hooks/useMealDetail";

const OFFICIAL_EMAIL = "anoulamapp@gmail.com";
const SHOWN_RECIPES = 8;

const TIPS: { Icon: LucideIcon; title: string; body: string }[] = [
  {
    Icon: PhilippinePeso,
    title: "Budget-smart suggestions",
    body: "Set your budget and get AI-curated ulam picks that actually fit, no guessing, no overspending.",
  },
  {
    Icon: Zap,
    title: "Decide in seconds",
    body: "Stop the \"ano ulam?\" spiral. Get a meal pick instantly based on what's affordable today.",
  },
  {
    Icon: Utensils,
    title: "Track what you save",
    body: "Bookmark meals you love, build a grocery list automatically, and revisit your favorites anytime.",
  },
  {
    Icon: BookOpen,
    title: "Community recipes",
    body: "Browse recipes shared by real Filipinos: affordable, home-cooked, and community-approved.",
  },
];

type Toast = (message: string, tone: "success" | "error") => void;

// 8 random catalog meals (bookmark only), About AnoUlam, Explore button.
function OfficialRecipesTab({ onToast }: { onToast: Toast }) {
  const { data: catalog, isLoading } = useRealMeals();
  // Picked once per visit; a catalog refresh (a save count changing) keeps
  // the same picks.
  const shuffled = useStableShuffle(catalog ?? []);
  const picks = useMemo(() => shuffled.slice(0, SHOWN_RECIPES), [shuffled]);
  const detail = useMealDetail();

  return (
    <View className="gap-8 pb-6">
      <View className="gap-4">
        <View>
          <Text className="font-inter-bold text-subheading text-ink-emphasis">Official Recipes</Text>
          {!!catalog && (
            <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">
              Showing {picks.length} of <Text className="font-inter-semibold text-primary">{catalog.length}</Text>{" "}
              community-approved meals
            </Text>
          )}
        </View>
        {isLoading ? (
          <MealGridSkeleton />
        ) : (
          <MealGrid
            items={picks}
            keyOf={(meal) => meal.id ?? meal.name}
            renderItem={(meal, width) => (
              <MealCard
                meal={meal}
                width={width}
                layout="grid"
                isFastFood={meal.category === "fast_food"}
                onPress={() => detail.open(meal)}
              />
            )}
          />
        )}
      </View>

      <View className="gap-3">
        <Text className="font-inter-semibold text-body text-ink">About AnoUlam</Text>
        {TIPS.map(({ Icon, title, body }) => (
          <View key={title} className="flex-row gap-3 rounded-2xl bg-ink-emphasis/5 p-4">
            <View className="h-8 w-8 items-center justify-center rounded-xl border border-ink-emphasis/10 bg-white shadow-sm">
              <Icon color={colors.primary} size={18} />
            </View>
            <View className="flex-1">
              <Text className="font-inter-semibold text-body text-ink-emphasis">{title}</Text>
              <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">{body}</Text>
            </View>
          </View>
        ))}
      </View>

      <View className="gap-2">
        <Pressable
          onPress={() => router.navigate("/browse")}
          className="flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 active:scale-[0.98]"
        >
          <Utensils color={colors.white} size={16} />
          <Text className="font-inter-semibold text-body text-white">Explore All Meals</Text>
        </Pressable>
        <Text className="text-center font-inter-regular text-small text-ink-subtle">
          Browse the full catalog: {catalog?.length ?? "200+"} meals across all budgets
        </Text>
      </View>

      <MealDetailSheet meal={detail.meal} loading={detail.loading} onClose={detail.close} onNotify={onToast} />
    </View>
  );
}

// The official account's posts, newest first, then the two guide posts.
// Guests (who can't read the feed) get the guides alone.
function OfficialPostsTab({ loadMoreSignal, onToast }: { loadMoreSignal: number; onToast: Toast }) {
  const viewerId = useAuth().session?.user.id ?? null;
  const posts = usePostList({ userId: OFFICIAL_USER_ID, pageSize: 10 });
  const moderation = usePostModeration(posts, viewerId, onToast);
  const detail = useMealDetail();
  const openRecipe = useOpenPostRecipe(detail.open);
  const [lightbox, setLightbox] = useState<{ uri: string } | number | null>(null);

  useEffect(() => {
    if (loadMoreSignal > 0) void posts.loadMore();
    // Only on a new signal.
  }, [loadMoreSignal]);

  return (
    <View className="gap-3 pb-6">
      {posts.loading && <PostSkeleton layout="card" />}
      {posts.posts.map((post) => (
        <FoodPostCard
          key={post.id}
          post={post}
          layout="card"
          currentUserId={viewerId}
          {...moderation.actionsFor(post)}
          onLike={() => void posts.toggleLike(post)}
          onOpenPhoto={(uri) => setLightbox({ uri })}
          onOpenRecipe={openRecipe}
        />
      ))}
      {posts.loadingMore && <PostSkeleton layout="card" />}
      {!posts.hasMore &&
        OFFICIAL_POSTS.map((post) => (
          <OfficialPostCard key={post.guideRoute} post={post} layout="card" onOpenPhoto={(image) => setLightbox(image)} />
        ))}
      <MealDetailSheet meal={detail.meal} loading={detail.loading} onClose={detail.close} onNotify={onToast} />
      {moderation.sheets}
      <ImageLightbox source={lightbox} onClose={() => setLightbox(null)} />
    </View>
  );
}

// The official AnoUlam profile body: branded header, Recipes / Posts tabs.
export function OfficialProfileView({ initialTab = "recipes", onToast }: { initialTab?: "recipes" | "posts"; onToast: Toast }) {
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  // Bumped near the bottom: load more posts.
  const [loadMoreSignal, setLoadMoreSignal] = useState(0);

  return (
    <ProfileScaffold
      header={
        <ProfileHeader
          name="AnoUlam"
          avatarUrl={null}
          bio="The official AnoUlam account."
          avatar={
            <Image
              source={require("@/assets/icon.png")}
              className="rounded-full border border-ink-emphasis/10 shadow-sm"
              style={{ width: 64, height: 64 }}
            />
          }
          badge={<BadgeCheck color={colors.white} fill={colors.verified} size={20} />}
        >
          <Pressable
            onPress={async () => {
              const result = await openEmail(OFFICIAL_EMAIL);
              const message = emailFallbackMessage(result, OFFICIAL_EMAIL);
              if (message) showGlobalToast({ message, tone: result === "copied" ? "success" : "error" });
            }} className="mt-1.5 flex-row items-center gap-1 self-start">
            <Mail color={colors.primary} size={11} />
            <Text className="font-inter-regular text-small text-primary">{OFFICIAL_EMAIL}</Text>
          </Pressable>
        </ProfileHeader>
      }
      tabs={OFFICIAL_TABS}
      activeTab={tab}
      onTabChange={setTab}
      onNearEnd={() => tab === "posts" && setLoadMoreSignal((n) => n + 1)}
      miniName="AnoUlam"
      miniAvatar={(size) => (
        <Image source={require("@/assets/icon.png")} className="rounded-full" style={{ width: size, height: size }} />
      )}
    >
      {tab === "recipes" ? <OfficialRecipesTab onToast={onToast} /> : <OfficialPostsTab loadMoreSignal={loadMoreSignal} onToast={onToast} />}
    </ProfileScaffold>
  );
}

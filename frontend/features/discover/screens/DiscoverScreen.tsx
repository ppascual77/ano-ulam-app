import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, View, type ListViewToken } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { setStatusBarStyle } from "expo-status-bar";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { ChevronUp } from "lucide-react-native";
import { Spinner, Toast, isModalSheetOpen, usePageIntro, type ToastState } from "@/frontend/components/ui";
import { usePaysForPro } from "@/frontend/core/pro/store/useProStore";
import { allRewardsEarned, useProRewardProgress } from "@/frontend/core/pro/hooks/useProRewardProgress";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { useIntroOnce } from "@/frontend/core/preferences/store/useSeenIntrosStore";
import { colors } from "@/frontend/constants/theme";
import { useMealDetail } from "@/frontend/core/meals/hooks/useMealDetail";
import { resolveMealImage } from "@/frontend/core/meals/resolveMealImage";
import { mealRowToMealType } from "@/frontend/core/meals/utils/mealAdapter";
import { MealDetailSheet } from "@/frontend/core/meals/components/detail/MealDetailSheet";
import type { MealType } from "@/frontend/core/meals/mealTypes";
import { type SignInProvider, useAuth, useSignIn } from "@/frontend/features/auth/hooks/useAuth";
import { useMyAvatarUrl } from "@/frontend/features/auth/hooks/useUserProfile";
import { UNNAMED_USER, useDisplayName } from "@/frontend/features/auth/hooks/useDisplayName";
import { mealKey, useDiscoverFeed } from "../hooks/useDiscoverFeed";
import { FeedTabs, type DiscoverTab } from "../components/FeedTabs";
import { ActionRail } from "../components/ActionRail";
import { MealDetailsOverlay } from "../components/MealDetailsOverlay";
import { ViewRecipeButton } from "../components/ViewRecipeButton";
import { GuestEndCard } from "../components/GuestEndCard";
import { LoginGateSheet, type LoginGateReason } from "@/frontend/features/auth/components/LoginGateSheet";
import { CommunityFeed } from "../components/CommunityFeed";
import { CreateButton } from "../components/CreateButton";
import { DiscoverIntro } from "../components/DiscoverIntro";
import { EarnProSheet, type EarnProChoice } from "@/frontend/core/pro/components/EarnProSheet";
import { canShowEarnProPrompt, useEarnProPromptStore } from "../store/useEarnProPromptStore";
import { CreateSheet, type CreateChoice } from "@/frontend/core/posts/components/CreateSheet";
import { CreatePostSheet } from "@/frontend/core/posts/components/CreatePostSheet";
import { openProfile } from "@/frontend/core/users/openProfile";
import type { FoodPost, PostInput } from "@/api/posts";
import { useSavePost } from "@/frontend/core/posts/hooks/usePosts";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { newPostsLabel, useCommunityActivity } from "../hooks/useCommunityActivity";
import { CommunitySlide, SLIDE_POSTS } from "../components/CommunitySlide";
import { SwipeHint } from "../components/SwipeHint";

// Gradient stops over the reel photo: top keeps the tabs legible, bottom
// keeps the meal details legible. Black at varying alpha (gradients need
// raw color strings, not classNames).
const TOP_GRADIENT = ["rgba(0,0,0,0.6)", "rgba(0,0,0,0)"] as const;
const BOTTOM_GRADIENT = ["rgba(0,0,0,0)", "rgba(0,0,0,0.5)", "rgba(0,0,0,0.9)"] as const;

// Overlay positions, measured up from the bottom of the reel. The web app's
// values (176/148/92/16) assume its tab bar overlaps the screen; here the
// BottomNav sits below the screen instead, so they're shifted down by the
// web bar's ~56px.
const RAIL_BOTTOM = 120;
const DETAILS_BOTTOM = 92;
const VIEW_RECIPE_BOTTOM = 36;
const HINT_BOTTOM = 12;
// Tabs row: offset below the status bar, and the height reserved for it
// above the Community list.
const TABS_TOP_OFFSET = 12;
const TABS_ROW_HEIGHT = 44;

// The + button's highlight waits this long after the intro hands off.
const HIGHLIGHT_AFTER_INTRO_MS = 350;

// Plays the "your turn, share it" intro on moving to Discover.
// TODO: gate this behind a first-time-user flag (the auto tour), e.g. a
// stored "seen" flag, instead of always.
const SHOW_INTRO = true;
// Reels watched in one visit before "Your recipe could earn you Pro" may show.
const EARN_PRO_AFTER_REELS = 6;

// A Community slide after every this many meals, so one comes up every 4-5
// swipes (only with enough posts to fill it, and never for guests, who
// can't read posts).
const COMMUNITY_EVERY = 4;
const SLIDE_MIN_POSTS = 2;
// A left swipe this far (or this fast) on Recipes opens Community.
const TAB_SWIPE_DISTANCE = 60;
const TAB_SWIPE_VELOCITY = 500;

// mealIndex: how far into the meals this page is (a slide counts as the meal
// before it), which is what the feed's prefetch and the Pro prompt count.
type Page =
  | { kind: "meal"; meal: MealType; mealIndex: number }
  | { kind: "community"; n: number; mealIndex: number }
  | { kind: "end"; mealIndex: number };

// A guest's save is remembered while they sign in, then replayed with
// the then-current handlers (not a stale closure).
type PendingAction = { type: "save"; meal: MealType } | { type: "create" };

// Discover: a full-screen, swipe-up reel of meals (Recipes tab), plus a
// Community tab (the food post feed). See the web app's
// DiscoverPage.tsx (mobile branch) for the original.
export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const { isSignedIn, session } = useAuth();
  const signIn = useSignIn();

  // Dev-only: force the guest experience while signed in, to test the login
  // gates and end-card without signing out.
  const isGuest = !isSignedIn;

  const [tab, setTab] = useState<DiscoverTab>("recipes");
  const feed = useDiscoverFeed({ isGuest });
  const [pageHeight, setPageHeight] = useState(0);
  const listRef = useRef<FlatList<Page>>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = (message: string, tone: ToastState["tone"] = "error") =>
    setToast({ id: Date.now(), message, tone });

  const [gate, setGate] = useState<LoginGateReason | null>(null);
  const pending = useRef<PendingAction | null>(null);

  // The intro, replayed on every visit to the tab (see usePageIntro): its
  // dot flies into the Create button, which swells and runs an orange lap
  // of its border.
  const reduceMotion = useReduceMotion();
  const introOnce = useIntroOnce("discover");
  const swipeHintOnce = useIntroOnce("discover-swipe");
  const intro = usePageIntro({ enabled: SHOW_INTRO && !reduceMotion && introOnce.due, onFinish: introOnce.markSeen });
  const [createHighlight, setCreateHighlight] = useState(0);
  const finishIntro = () => {
    intro.finish();
    // A beat after the intro's layer has gone, so the whole swell and lap
    // play in the open (fired at once, they ran under it).
    setTimeout(() => setCreateHighlight((n) => n + 1), HIGHLIGHT_AFTER_INTRO_MS);
  };

  const community = useCommunityActivity(isGuest ? null : (session?.user.id ?? null));
  const slidePosts = community.posts.slice(0, SLIDE_POSTS);
  const showSlides = !isGuest && slidePosts.length >= SLIDE_MIN_POSTS;
  // Slides only go in after the meal being watched when the posts arrive
  // (pages before it never shift under the user), and once on they stay on
  // until the reel starts over.
  const [slidesFrom, setSlidesFrom] = useState<number | null>(null);
  useEffect(() => {
    if (showSlides && slidesFrom === null) setSlidesFrom(feed.activeIndex + 1);
    // Only when the posts first arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSlides]);

  const pages: Page[] = useMemo(() => {
    const result: Page[] = [];
    feed.meals.forEach((meal, i) => {
      result.push({ kind: "meal", meal, mealIndex: i });
      // Not after the last meal: the next batch may not be dealt yet.
      if (slidesFrom !== null && i >= slidesFrom && (i + 1) % COMMUNITY_EVERY === 0 && i < feed.meals.length - 1) {
        result.push({ kind: "community", n: (i + 1) / COMMUNITY_EVERY, mealIndex: i });
      }
    });
    // Guests get one batch, then the sign-up end-card as an extra page.
    return isGuest && result.length > 0 ? [...result, { kind: "end", mealIndex: feed.meals.length }] : result;
  }, [feed.meals, isGuest, slidesFrom]);

  // The reel's current page (meal pages and Community slides alike); the
  // feed tracks the meal index separately.
  const [pageIndex, setPageIndex] = useState(0);
  const activePage = pages[pageIndex];
  const activeMeal = activePage?.kind === "meal" ? activePage.meal : null;
  const activeKey = activeMeal ? mealKey(activeMeal) : null;
  const isEndCard = activePage?.kind === "end";
  const isSlide = activePage?.kind === "community";
  const isLastPage = pageIndex >= pages.length - 1;
  // The light Community slide takes the tabs, + and status bar to their
  // light-background look, as on the Community tab.
  const onDarkReel = tab === "recipes" && !isSlide;

  // FlatList requires a stable onViewableItemsChanged; the refs forward to
  // the current pages and setter.
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const setActiveIndexRef = useRef(feed.setActiveIndex);
  setActiveIndexRef.current = feed.setActiveIndex;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems[0];
    if (first?.index == null) return;
    setPageIndex(first.index);
    const page = pagesRef.current[first.index];
    if (page) setActiveIndexRef.current(page.mealIndex);
  }).current;

  // Status bar follows the tab while Discover is focused (light over the
  // dark reel, dark over Community's white and the reel's Community slides),
  // and goes back to dark when leaving: tab screens stay mounted, so a
  // <StatusBar> element here would leak its style onto the other tabs.
  // Light over the intro's black cover too, whichever tab is showing.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(onDarkReel || intro.showing ? "light" : "dark");
      return () => setStatusBarStyle("dark");
    }, [onDarkReel, intro.showing]),
  );
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;

  // ---- save, with the guest login gate ------------------------------------

  const runAction = async (action: PendingAction) => {
    if (action.type === "create") {
      // Replayed after the login gate closes (see openCreateAfterGate), so
      // the Create sheet never opens while the gate's Modal is still up.
      openCreateAfterGate.current = true;
      return;
    }
    // Its feedback (toasts, errors included) comes from the saved actions.
    await feed.toggleSave(action.meal);
  };

  // ---- Create: button, chooser, composer ---------------------------------

  const savePost = useSavePost();
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [composer, setComposer] = useState<{ open: boolean; editPost: FoodPost | null }>({
    open: false,
    editPost: null,
  });
  const [communityRefreshKey, setCommunityRefreshKey] = useState(0);
  const openCreateAfterGate = useRef(false);
  // What was picked in the Create sheet; acted on once it finishes closing.
  const createChoice = useRef<CreateChoice | null>(null);

  const myName = useDisplayName().fullName;
  const myAvatarUrl = useMyAvatarUrl();
  const author = {
    name: myName ?? UNNAMED_USER,
    avatarUrl: myAvatarUrl,
  };

  // One tap opens the Create sheet. Guests get the "create" login gate
  // instead.
  const pressCreate = () => {
    if (isGuest) {
      pending.current = { type: "create" };
      setGate("create");
      return;
    }
    setCreateSheetOpen(true);
  };

  const afterCreateSheetClosed = () => {
    const choice = createChoice.current;
    createChoice.current = null;
    if (choice === "post") setComposer({ open: true, editPost: null });
    if (choice === "recipe") router.push("/add-recipe");
  };

  const submitPost = async (input: PostInput) => {
    try {
      // Reloads every post list from the top, so a new post shows first.
      await savePost(input, composer.editPost);
      setComposer({ open: false, editPost: null });
      // Land on Community.
      setTab("community");
    } catch {
      showToast("Couldn't save your post. Please try again.");
    }
  };

  const handleAction = (action: PendingAction) => {
    if (isGuest) {
      pending.current = action;
      setGate(action.type);
      return;
    }
    void runAction(action);
  };

  // Replay the guest's pending action once they're signed in.
  useEffect(() => {
    if (isGuest || !pending.current) return;
    const action = pending.current;
    pending.current = null;
    setGate(null);
    void runAction(action);
    // Only on the guest -> signed-in transition.
  }, [isGuest]);

  const continueWith = async (provider: SignInProvider) => {
    try {
      await signIn.mutateAsync(provider);
    } catch {
      // useSignIn already showed what went wrong.
    }
  };

  // ---- View Recipe: full meal (with ingredients) in MealDetailSheet --------

  // Opens at once on the reel's meal (skeleton), the full one swaps in.
  const detail = useMealDetail();
  const detailOpen = !!detail.meal;
  const openRecipe = () => {
    if (activeMeal) detail.open(activeMeal);
  };

  // ---- tabs ----------------------------------------------------------------

  const changeTab = (next: DiscoverTab) => {
    if (next === tab) return;
    setTab(next);
    // Back to Recipes starts a fresh shuffle from the top (Community keeps
    // its cached pages).
    if (next === "recipes") {
      feed.reset();
      setPageIndex(0);
      setSlidesFrom(showSlides ? 0 : null);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  };

  // Opening Community clears its new-posts count and the swipe hint.
  useEffect(() => {
    if (tab !== "community") return;
    community.markSeen();
    swipeHintOnce.markSeen();
    // On each move to Community.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // A left swipe on Recipes opens Community. Horizontal only: vertical
  // swipes fail it at once and stay with the reel.
  const changeTabRef = useRef(changeTab);
  changeTabRef.current = changeTab;
  const tabSwipe = Gesture.Pan()
    .enabled(tab === "recipes" && feed.status === "ready")
    .activeOffsetX([-24, 24])
    .failOffsetY([-14, 14])
    .runOnJS(true)
    .onEnd((e) => {
      if (e.translationX < -TAB_SWIPE_DISTANCE || e.velocityX < -TAB_SWIPE_VELOCITY) changeTabRef.current("community");
    });

  // Deep link from Profile (Community Feed row, or a post made there):
  // /discover?tab=community&at=<time>. `at` changes per visit, so the same
  // link works again after the user has switched back to Recipes.
  const params = useLocalSearchParams<{ tab?: string; at?: string }>();
  useEffect(() => {
    if (params.tab === "community" || params.tab === "recipes") changeTab(params.tab);
    if (params.tab === "community") setCommunityRefreshKey((key) => key + 1);
    // Only on a new visit.
  }, [params.at]);

  // ---- "Your recipe could earn you Pro" --------------------------------------
  // For signed-in free users, once they've watched EARN_PRO_AFTER_REELS reels
  // in one visit (they've just seen what others share), when nothing else is
  // open. At most once a day; gone for good after 3 dismissals (the store,
  // on the account). Never once every reward is earned.

  // Not for subscribers (earned days would overlap paid Pro); earned Pro
  // still sees it while a reward is left, since a second one stacks.
  const subscribed = usePaysForPro();
  const [earnProOpen, setEarnProOpen] = useState(false);
  const reelsSeen = useRef(new Set<number>());
  const userId = session?.user.id ?? null;
  const loadEarnPro = useEarnProPromptStore((s) => s.load);
  useEffect(() => {
    if (userId) void loadEarnPro(userId);
  }, [loadEarnPro, userId]);
  const rewardProgress = useProRewardProgress();
  // Counts per visit.
  useFocusEffect(
    useCallback(() => {
      reelsSeen.current = new Set();
    }, []),
  );
  useEffect(() => {
    if (tab !== "recipes" || isGuest || subscribed || !activeMeal) return;
    reelsSeen.current.add(feed.activeIndex);
    if (reelsSeen.current.size < EARN_PRO_AFTER_REELS) return;
    if (earnProOpen || intro.showing || detailOpen || gate || composer.open || createSheetOpen || isModalSheetOpen()) return;
    if (!userId || !canShowEarnProPrompt(userId)) return;
    // Wait for real progress, and skip it once there's nothing left to earn.
    if (!rewardProgress.data || allRewardsEarned(rewardProgress.data)) return;
    useEarnProPromptStore.getState().markShown();
    setEarnProOpen(true);
    // On each reel change only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed.activeIndex]);

  const afterEarnProClosed = (choice: EarnProChoice | null) => {
    if (choice === "recipe") router.push("/add-recipe");
    else if (choice === "post") setComposer({ open: true, editPost: null });
    else useEarnProPromptStore.getState().markDismissed();
  };


  // ---- "Swipe left for Community" ----------------------------------------------
  // Once ever: on Recipes, after the page intro, with nothing else open.
  const showSwipeHint =
    swipeHintOnce.due &&
    tab === "recipes" &&
    feed.status === "ready" &&
    !!activeMeal &&
    !intro.showing &&
    !detailOpen &&
    !gate &&
    !earnProOpen &&
    !composer.open &&
    !createSheetOpen;

  const closeGate = () => {
    setGate(null);
    pending.current = null;
  };
  // While the meal sheet is open, the gate renders inside it (its overlay
  // slot) instead of as a second Modal on top.
  const renderGate = (presentation: "modal" | "inline") => (
    <LoginGateSheet
      reason={gate}
      onClose={closeGate}
      onSignIn={continueWith}
      isSigningIn={signIn.isPending}
      presentation={presentation}
      onClosed={() => {
        if (!openCreateAfterGate.current) return;
        openCreateAfterGate.current = false;
        setCreateSheetOpen(true);
      }}
    />
  );

  return (
    <GestureDetector gesture={tabSwipe}>
    <View
      className={`flex-1 ${tab === "recipes" ? "bg-black" : "bg-white"}`}
      onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}
    >
      {tab === "recipes" ? (
        <>
          {feed.status === "ready" && pageHeight > 0 && (
            <FlatList
              ref={listRef}
              data={pages}
              keyExtractor={(page) =>
                page.kind === "meal" ? mealKey(page.meal) : page.kind === "community" ? `community-${page.n}` : "end-card"
              }
              renderItem={({ item }) => (
                <View style={{ height: pageHeight }}>
                  {item.kind === "meal" ? (
                    <Image source={resolveMealImage(item.meal)} style={{ flex: 1 }} contentFit="cover" />
                  ) : item.kind === "community" ? (
                    <CommunitySlide
                      posts={slidePosts}
                      topInset={insets.top + TABS_TOP_OFFSET + TABS_ROW_HEIGHT}
                      onOpenCommunity={() => changeTab("community")}
                    />
                  ) : (
                    <GuestEndCard onSignIn={continueWith} signingIn={signIn.isPending} />
                  )}
                </View>
              )}
              pagingEnabled
              snapToInterval={pageHeight}
              decelerationRate="fast"
              showsVerticalScrollIndicator={false}
              getItemLayout={(_, index) => ({ length: pageHeight, offset: pageHeight * index, index })}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              windowSize={3}
            />
          )}

          {/* Overlays stay fixed while the photo pages underneath; only the
              details block changes (and fades in) per meal. */}
          {!isSlide && (
            <LinearGradient
              colors={TOP_GRADIENT}
              pointerEvents="none"
              style={{ position: "absolute", top: 0, left: 0, right: 0, height: 128 }}
            />
          )}
          {activeMeal && (
            <LinearGradient
              colors={BOTTOM_GRADIENT}
              pointerEvents="none"
              style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: pageHeight * 0.6 }}
            />
          )}

          {feed.status === "loading" && (
            <View className="absolute inset-0 items-center justify-center">
              <Spinner />
            </View>
          )}

          {feed.status === "error" && (
            <View className="absolute inset-0 items-center justify-center px-8">
              <Text className="text-heading">🍽️</Text>
              <Text className="mt-3 font-inter-bold text-subheading text-white">Couldn't load meals</Text>
              <Text className="mt-1 text-center font-inter-regular text-body text-white/70">
                Check your connection and try again.
              </Text>
              <Pressable onPress={feed.retry} className="mt-5 rounded-full bg-brand-green px-6 py-2.5">
                <Text className="font-inter-semibold text-body text-white">Retry</Text>
              </Pressable>
            </View>
          )}

          {feed.status === "ready" && activeMeal && (
            <>
              {/* Only the poster row in the details block is tappable, so
                  touches elsewhere pass through to the pager: swiping over the
                  name/price/description still moves to the next meal. */}
              <View pointerEvents="box-none" className="absolute left-5" style={{ bottom: DETAILS_BOTTOM, right: 76 }}>
                <MealDetailsOverlay
                  key={activeKey}
                  meal={activeMeal}
                  onPressPoster={() => openProfile(activeMeal.poster_id, session?.user.id ?? null)}
                />
              </View>

              <View className="absolute right-4" style={{ bottom: RAIL_BOTTOM }}>
                <ActionRail
                  // Remount per meal, so the confetti only fires for a save
                  // made on this meal, not when swiping onto one.
                  key={activeKey}
                  saved={feed.isSaved(activeMeal)}
                  saveCount={feed.saveCountOf(activeMeal)}
                  busy={!!(activeKey && feed.inFlight[activeKey])}
                  onSave={() => handleAction({ type: "save", meal: activeMeal })}
                  // Same as the web app today: no share target yet.
                  onShare={() => {}}
                />
              </View>

              <View className="absolute left-5 right-5" style={{ bottom: VIEW_RECIPE_BOTTOM }}>
                <ViewRecipeButton onPress={openRecipe} />
              </View>
            </>
          )}

          {/* The Community slide has its own (dark) line. */}
          {feed.status === "ready" && !isEndCard && !isSlide && !isLastPage && (
            <View pointerEvents="none" className="absolute left-0 right-0 flex-row items-center justify-center gap-1" style={{ bottom: HINT_BOTTOM }}>
              <ChevronUp color={colors.white} size={12} style={{ opacity: 0.4 }} />
              <Text className="font-inter-regular text-sub text-white/40">Swipe up for next meal</Text>
            </View>
          )}
        </>
      ) : (
        <CommunityFeed
          isGuest={isGuest}
          currentUserId={isGuest ? null : (session?.user.id ?? null)}
          topInset={insets.top + TABS_TOP_OFFSET + TABS_ROW_HEIGHT}
          onLogIn={continueWith}
          onToast={showToast}
          onEditPost={(post) => setComposer({ open: true, editPost: post })}
          refreshKey={communityRefreshKey}
          onOpenMeal={detail.open}
        />
      )}

      {/* Under the tabs row, so the Community tab stays in view beside it. */}
      {showSwipeHint && (
        <SwipeHint topInset={insets.top + TABS_TOP_OFFSET + TABS_ROW_HEIGHT} onDismiss={swipeHintOnce.markSeen} />
      )}

      {/* Tabs row, fixed on top of both tabs. */}
      {/* box-none: the full-width row itself passes touches through (so the
          area beside the pills still swipes); the pills stay tappable. */}
      {/* No background on either tab: on Community the posts scroll past
          under the (glass) tabs and the +. */}
      <View
        pointerEvents="box-none"
        className="absolute left-0 right-0 top-0 items-center"
        style={{
          paddingTop: insets.top + TABS_TOP_OFFSET,
          height: insets.top + TABS_TOP_OFFSET + TABS_ROW_HEIGHT,
        }}
      >
        <FeedTabs
          active={tab}
          onChange={changeTab}
          disabled={feed.status === "loading"}
          variant={onDarkReel ? "dark" : "light"}
          communityFaces={community.faces}
          communityBadge={newPostsLabel(community.newCount)}
        />
      </View>

      {/* Same top and height as the tabs capsule, so the + and the tabs
          share a center line. */}
      <View className="absolute right-4" style={{ top: insets.top + TABS_TOP_OFFSET }}>
        <CreateButton
          onPress={pressCreate}
          variant={onDarkReel ? "dark" : "light"}
          landingRef={intro.targetRef}
          highlightId={createHighlight}
        />
      </View>


      <MealDetailSheet
        meal={detail.meal}
        loading={detail.loading}
        onClose={detail.close}
        overlay={detailOpen ? renderGate("inline") : undefined}
      />

      {!detailOpen && renderGate("modal")}

      <CreateSheet
        visible={createSheetOpen}
        onClose={() => setCreateSheetOpen(false)}
        onChoose={(choice) => {
          createChoice.current = choice;
          setCreateSheetOpen(false);
        }}
        onClosed={afterCreateSheetClosed}
      />

      <EarnProSheet
        visible={earnProOpen}
        progress={rewardProgress.data ?? null}
        onClose={() => setEarnProOpen(false)}
        onClosed={afterEarnProClosed}
      />

      <CreatePostSheet
        visible={composer.open}
        onClose={() => setComposer({ open: false, editPost: null })}
        editPost={composer.editPost}
        author={author}
        onSubmit={submitPost}
      />

      <Toast toast={toast} onHide={() => setToast(null)} />

      {intro.showing && <DiscoverIntro key={intro.run} active={intro.active} targetRef={intro.targetRef} onDone={finishIntro} />}
    </View>
    </GestureDetector>
  );
}

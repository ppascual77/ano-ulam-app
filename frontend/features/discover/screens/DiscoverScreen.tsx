import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, View, useWindowDimensions, type ListViewToken } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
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
import { useProRewardProgress } from "@/frontend/core/pro/hooks/useProRewardProgress";
import { useReduceMotion } from "@/frontend/core/preferences/store/useReduceMotionStore";
import { useIntroOnce } from "@/frontend/core/preferences/store/useSeenIntrosStore";
import { colors } from "@/frontend/constants/theme";
import { useNavSpace } from "@/frontend/components/navigation/useNavSpace";
import { useTabBarStore } from "@/frontend/components/navigation/useTabBarStore";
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
import { EarnProSheet } from "@/frontend/core/pro/components/EarnProSheet";
import { leadChoice, type EarnProChoice } from "@/frontend/core/pro/earnOffer";
import { useEarnOffer } from "@/frontend/core/pro/hooks/useEarnOffer";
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

// Overlay positions, measured up from the top of the floating bottom nav
// (useNavSpace), which the reel's photo runs behind.
const RAIL_BOTTOM = 120;
const DETAILS_BOTTOM = 92;
const VIEW_RECIPE_BOTTOM = 36;
const HINT_BOTTOM = 12;
// "Swipe up for next meal": the chevron eases a few points up and back,
// over and over, so the line is noticed (Reduce motion: still).
const HINT_NUDGE = 4;
const HINT_NUDGE_MS = 700;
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
// Past this share of the screen (or this fast) on release, Community comes
// the rest of the way; otherwise the page eases back.
const TAB_SWIPE_SHARE = 0.3;
const TAB_SWIPE_VELOCITY = 500;
const TAB_SWIPE_SETTLE_MS = 260;

// mealIndex: how far into the meals this page is (a slide counts as the meal
// before it), which is what the feed's prefetch and the Pro prompt count.
type Page =
  | { kind: "meal"; meal: MealType; mealIndex: number }
  | { kind: "community"; n: number; posts: FoodPost[]; mealIndex: number }
  | { kind: "end"; mealIndex: number };

// A guest's save is remembered while they sign in, then replayed with
// the then-current handlers (not a stale closure).
type PendingAction = { type: "save"; meal: MealType } | { type: "create" };

// Discover: a full-screen, swipe-up reel of meals (Recipes tab), plus a
// Community tab (the food post feed). See the web app's
// DiscoverPage.tsx (mobile branch) for the original.
export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const { space: navSpace } = useNavSpace();
  const { isSignedIn, session } = useAuth();
  const signIn = useSignIn();

  // Dev-only: force the guest experience while signed in, to test the login
  // gates and end-card without signing out.
  const isGuest = !isSignedIn;

  const [tab, setTab] = useState<DiscoverTab>("recipes");
  // The two tabs as pages side by side (see tabSwipe): pagerX is where the
  // pair sits, 0 on Recipes and -width on Community, anywhere between while
  // being pulled. Recipes sits at pagerX, Community a screen to its right.
  // `peeking`: both mounted for a pull in progress.
  const { width: screenWidth } = useWindowDimensions();
  const pagerX = useSharedValue(0);
  const [peeking, setPeeking] = useState(false);
  // A pull is under way (past the swipe's 16pt), as opposed to a tap.
  const pulling = useSharedValue(false);
  const hintNudge = useSharedValue(0);
  const hintNudgeStyle = useAnimatedStyle(() => ({ transform: [{ translateY: hintNudge.value }] }));
  const recipesLayerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: pagerX.value }] }));
  const communityLayerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: screenWidth + pagerX.value }] }));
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
  useEffect(() => {
    if (reduceMotion) {
      hintNudge.value = 0;
      return;
    }
    const ease = { duration: HINT_NUDGE_MS, easing: Easing.inOut(Easing.sin) };
    hintNudge.value = withRepeat(withSequence(withTiming(-HINT_NUDGE, ease), withTiming(0, ease)), -1);
  }, [reduceMotion]);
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
  const showSlides = !isGuest && community.posts.length >= SLIDE_MIN_POSTS;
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
    // Each Community slide shows the next posts along (1-4, then 5-8, ...),
    // never the same ones again; once there aren't enough left for a slide,
    // no more slides this time round.
    let slides = 0;
    feed.meals.forEach((meal, i) => {
      result.push({ kind: "meal", meal, mealIndex: i });
      // Not after the last meal: the next batch may not be dealt yet.
      if (slidesFrom !== null && i >= slidesFrom && (i + 1) % COMMUNITY_EVERY === 0 && i < feed.meals.length - 1) {
        const posts = community.posts.slice(slides * SLIDE_POSTS, (slides + 1) * SLIDE_POSTS);
        if (posts.length >= SLIDE_MIN_POSTS) {
          result.push({ kind: "community", n: slides, posts, mealIndex: i });
          slides += 1;
        }
      }
    });
    // Guests get one batch, then the sign-up end-card as an extra page.
    return isGuest && result.length > 0 ? [...result, { kind: "end", mealIndex: feed.meals.length }] : result;
  }, [feed.meals, isGuest, slidesFrom, community.posts]);

  // The reel's current page (meal pages and Community slides alike); the
  // feed tracks the meal index separately.
  const [pageIndex, setPageIndex] = useState(0);
  const activePage = pages[pageIndex];
  const activeMeal = activePage?.kind === "meal" ? activePage.meal : null;
  const activeKey = activeMeal ? mealKey(activeMeal) : null;
  const isEndCard = activePage?.kind === "end";
  const isLastPage = pageIndex >= pages.length - 1;
  // The light Community slide takes the tabs, + and status bar to their
  // light-background look, as on the Community tab.
  // The Community slide is a dark reel page too (so it never reads as the
  // end of Discover): the tabs, + and status bar keep their reel look.
  const onDarkReel = tab === "recipes";
  // The bottom nav too: dark glass over the reel, white over Community.
  useEffect(() => {
    useTabBarStore.getState().setReelShowing(onDarkReel);
  }, [onDarkReel]);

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
  const [composer, setComposer] = useState<{ open: boolean; editPost: FoodPost | null; withPhoto?: boolean }>({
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

  // fresh: back to Recipes from a tab tap starts a new shuffle from the
  // top; a swipe back returns to the recipe you left, like turning a page.
  const changeTab = (next: DiscoverTab, fresh = true) => {
    if (next === tab) return;
    // The page sits in place from its first frame.
    pagerX.value = next === "community" ? -screenWidth : 0;
    setTab(next);
    // (Community keeps its cached pages.)
    if (next === "recipes" && fresh) {
      feed.reset();
      setPageIndex(0);
      setSlidesFrom(showSlides ? 0 : null);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  };

  // Wherever a tab change comes from (a tap, a swipe, a new post), the pages
  // end up on that tab.
  useEffect(() => {
    pagerX.value = tab === "community" ? -screenWidth : 0;
    // pagerX is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, screenWidth]);

  // Opening Community clears its new-posts count and the swipe hint.
  useEffect(() => {
    if (tab !== "community") return;
    community.markSeen();
    swipeHintOnce.markSeen();
    // On each move to Community.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // Swiping between the tabs: left on Recipes for Community, right on
  // Community back to Recipes. The pages follow the finger; let go far or
  // fast enough and they ease the rest of the way and the tab switches,
  // otherwise they ease back. Horizontal only: up and down stay with the
  // feeds.
  const changeTabRef = useRef(changeTab);
  changeTabRef.current = changeTab;
  // The reel's own (native) scrolling, as a gesture the swipe runs
  // alongside: without it the scroll view takes every touch and the swipe
  // never starts. Built once (and the swipe below only when what it depends
  // on changes): a gesture rebuilt on a render re-attaches and cancels a
  // swipe in progress, and this screen renders often.
  const reelScroll = useMemo(() => Gesture.Native(), []);
  // The same for Community's list.
  const communityScroll = useMemo(() => Gesture.Native(), []);
  const finishTabSwipeRef = useRef((_to: DiscoverTab) => {});
  finishTabSwipeRef.current = (to: DiscoverTab) => {
    changeTabRef.current(to, false);
    setPeeking(false);
  };
  const onCommunityTab = tab === "community";
  const swipeEnabled = onCommunityTab || feed.status === "ready";
  const tabSwipe = useMemo(() => {
    const finish = (to: DiscoverTab) => finishTabSwipeRef.current(to);
    const rest = onCommunityTab ? -screenWidth : 0;
    const ease = { duration: TAB_SWIPE_SETTLE_MS, easing: Easing.out(Easing.cubic) };
    const settle = (to: number) => {
      "worklet";
      const target: DiscoverTab = to === 0 ? "recipes" : "community";
      pagerX.value = withTiming(to, ease, (done) => {
        if (!done) return;
        if (to === rest) scheduleOnRN(setPeeking, false);
        else scheduleOnRN(finish, target);
      });
    };
    return (
      Gesture.Pan()
        .enabled(swipeEnabled)
        // A natural swipe drifts a little: it starts after 16pt sideways
        // (only toward the other tab), and fails only once it has gone 24pt
        // up or down first.
        .activeOffsetX(onCommunityTab ? 16 : -16)
        .failOffsetY([-24, 24])
        .simultaneousWithExternalGesture(reelScroll, communityScroll)
        .onStart(() => {
          pulling.value = true;
          scheduleOnRN(setPeeking, true);
        })
        .onUpdate((e) => {
          // Only toward the other tab, never past it.
          pagerX.value = Math.max(-screenWidth, Math.min(0, rest + e.translationX));
        })
        .onEnd((e) => {
          const far = Math.abs(e.translationX) > screenWidth * TAB_SWIPE_SHARE;
          const fast = onCommunityTab ? e.velocityX > TAB_SWIPE_VELOCITY : e.velocityX < -TAB_SWIPE_VELOCITY;
          settle(far || fast ? (onCommunityTab ? 0 : -screenWidth) : rest);
        })
        // Interrupted mid-pull (a call, a sheet): ease back, not stuck halfway.
        // Only a real pull: this runs after every tap too, and a tap on the
        // tabs has already moved the pages, so easing "back" from there slid
        // the new tab off screen (blank until the next touch).
        .onFinalize((_e, success) => {
          if (!success && pulling.value) settle(rest);
          pulling.value = false;
        })
    );
    // Shared values and setters are stable; the rest come through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swipeEnabled, onCommunityTab, screenWidth, reelScroll, communityScroll]);

  // Deep link from Profile (Community Feed row, or a post made there):
  // /discover?tab=community&at=<time>. `at` changes per visit, so the same
  // link works again after the user has switched back to Recipes.
  const params = useLocalSearchParams<{ tab?: string; at?: string }>();
  useEffect(() => {
    if (params.tab === "community" || params.tab === "recipes") changeTab(params.tab);
    if (params.tab === "community") setCommunityRefreshKey((key) => key + 1);
    // Only on a new visit.
  }, [params.at]);

  // ---- "Your ulam can earn you Pro" --------------------------------------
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
  const { offer } = useEarnOffer();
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
    // Not until it's known what's left to earn, nor once there's nothing to
    // do (all earned, or only a recipe waiting on review).
    if (!leadChoice(offer)) return;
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
      {(tab === "recipes" || peeking) && (
        <Animated.View className="absolute inset-0" style={recipesLayerStyle}>
          {feed.status === "ready" && pageHeight > 0 && (
            <GestureDetector gesture={reelScroll}>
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
                      posts={item.posts}
                      topInset={insets.top + TABS_TOP_OFFSET + TABS_ROW_HEIGHT}
                      // Down where a recipe's View Recipe button would be:
                      // the slide has no button, so its text block sits lower.
                      textBottom={navSpace + VIEW_RECIPE_BOTTOM}
                      onOpenCommunity={() => changeTab("community")}
                    />
                  ) : (
                    <GuestEndCard onSignIn={continueWith} signingIn={signIn.isPending} bottomSpace={navSpace} />
                  )}
                </View>
              )}
              pagingEnabled
              snapToInterval={pageHeight}
              decelerationRate="fast"
              showsVerticalScrollIndicator={false}
              getItemLayout={(_, index) => ({ length: pageHeight, offset: pageHeight * index, index })}
              // Remounted for a swipe back from Community: on the recipe you left.
              initialScrollIndex={pageIndex}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              windowSize={3}
            />
            </GestureDetector>
          )}

          {/* Overlays stay fixed while the photo pages underneath; only the
              details block changes (and fades in) per meal. */}
          <LinearGradient
            colors={TOP_GRADIENT}
            pointerEvents="none"
            style={{ position: "absolute", top: 0, left: 0, right: 0, height: 128 }}
          />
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
              <View pointerEvents="box-none" className="absolute left-5" style={{ bottom: navSpace + DETAILS_BOTTOM, right: 76 }}>
                <MealDetailsOverlay
                  key={activeKey}
                  meal={activeMeal}
                  onPressPoster={() => openProfile(activeMeal.poster_id, session?.user.id ?? null)}
                />
              </View>

              <View className="absolute right-4" style={{ bottom: navSpace + RAIL_BOTTOM }}>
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

              <View className="absolute left-5 right-5" style={{ bottom: navSpace + VIEW_RECIPE_BOTTOM }}>
                <ViewRecipeButton onPress={openRecipe} />
              </View>
            </>
          )}

          {feed.status === "ready" && !isEndCard && !isLastPage && (
            <View pointerEvents="none" className="absolute left-0 right-0 flex-row items-center justify-center gap-1" style={{ bottom: navSpace + HINT_BOTTOM }}>
              <Animated.View style={hintNudgeStyle}>
                <ChevronUp color={colors.white} size={14} strokeWidth={2.4} style={{ opacity: 0.75 }} />
              </Animated.View>
              <Text className="font-inter-medium text-sub text-white/70">Swipe up for next meal</Text>
            </View>
          )}
        </Animated.View>
      )}

      {/* On top of Recipes, a screen to its right (see pagerX). */}
      {(tab === "community" || peeking) && (
        <Animated.View className="absolute inset-0 bg-white" style={communityLayerStyle}>
          <CommunityFeed
            isGuest={isGuest}
            currentUserId={isGuest ? null : (session?.user.id ?? null)}
            topInset={insets.top + TABS_TOP_OFFSET + TABS_ROW_HEIGHT}
            onLogIn={continueWith}
            onToast={showToast}
            onEditPost={(post) => setComposer({ open: true, editPost: post })}
            author={author}
            onCreatePost={(withPhoto) => setComposer({ open: true, editPost: null, withPhoto })}
            refreshKey={communityRefreshKey}
            onOpenMeal={detail.open}
            scrollGesture={communityScroll}
          />
        </Animated.View>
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
        place="discover"
        progress={rewardProgress.data ?? null}
        onClose={() => setEarnProOpen(false)}
        onClosed={afterEarnProClosed}
      />

      <CreatePostSheet
        visible={composer.open}
        onClose={() => setComposer({ open: false, editPost: null })}
        editPost={composer.editPost}
        startWithPhoto={composer.withPhoto}
        author={author}
        onSubmit={submitPost}
      />

      <Toast toast={toast} onHide={() => setToast(null)} />

      {intro.showing && <DiscoverIntro key={intro.run} active={intro.active} targetRef={intro.targetRef} onDone={finishIntro} />}
    </View>
    </GestureDetector>
  );
}

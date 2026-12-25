import { useEffect, useRef, useState } from "react";
import { router, usePathname } from "expo-router";
import type { PostInput } from "@/api/posts";
import { isPopupOpen, showGlobalToast } from "@/frontend/components/ui";
import { track } from "@/frontend/core/analytics/analytics";
import { CreatePostSheet } from "@/frontend/core/posts/components/CreatePostSheet";
import { useSavePost } from "@/frontend/core/posts/hooks/usePosts";
import { LoginGateSheet } from "@/frontend/features/auth/components/LoginGateSheet";
import { useAuth, useSignIn, type SignInProvider } from "@/frontend/features/auth/hooks/useAuth";
import { UNNAMED_USER, useDisplayName } from "@/frontend/features/auth/hooks/useDisplayName";
import { useMyAvatarUrl } from "@/frontend/features/auth/hooks/useUserProfile";
import { useEarnOffer } from "../hooks/useEarnOffer";
import { POST_REWARD_DAYS } from "../proContent";
import { useEarnFlowStore } from "../store/useEarnFlowStore";
import { usePaysForPro } from "../store/useProStore";

// The prompt that led here has closed; a beat before the next one opens.
const STEP_MS = 250;
// The Pro page is a native full-screen modal: a sheet opened while it's
// still sliding away wouldn't show.
const PRO_PATH = "/pro";
const AFTER_PRO_PAGE_MS = 700;
// After signing in, how long to wait for what the account already earned.
const OFFER_WAIT_MS = 6000;

// Takes someone from any Pro prompt to earning it (openEarnProChoice): signs
// a guest in, then opens the post composer over the screen they were on, or
// Add a Recipe. After posting they're back on that screen, and
// RewardCelebration takes over. Mounted once in app/_layout.tsx.
export function EarnFlowHost() {
  const request = useEarnFlowStore((s) => s.request);
  const finish = useEarnFlowStore((s) => s.finish);
  const pathname = usePathname();
  const userId = useAuth().session?.user.id ?? null;
  const { offer, ready } = useEarnOffer();
  const paysForPro = usePaysForPro();
  const signIn = useSignIn();
  const savePost = useSavePost();
  const author = { name: useDisplayName().fullName ?? UNNAMED_USER, avatarUrl: useMyAvatarUrl() };

  const [gateOpen, setGateOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  // Signed in as part of this: the account may have earned it already.
  const signedInHere = useRef(false);
  // When the Pro page was last left. Kept on every path change: its close
  // and the request can land in the same render.
  const lastPath = useRef(pathname);
  const leftProPageAt = useRef(0);
  useEffect(() => {
    if (lastPath.current === PRO_PATH && pathname !== PRO_PATH) leftProPageAt.current = Date.now();
    lastPath.current = pathname;
  }, [pathname]);

  const go = () => {
    if (!request) return;
    const checkFirst = signedInHere.current;
    signedInHere.current = false;
    if (checkFirst && ready) {
      const open = request.choice === "post" ? !!offer?.post : offer?.recipe === "open";
      if (!open) {
        const message = paysForPro
          ? "You already have Pro on this account."
          : request.choice === "recipe" && offer?.recipe === "in_review"
            ? "Your recipe is in review. Pro starts once it's approved."
            : "You already earned these Pro days on this account.";
        showGlobalToast({ tone: "success", message });
        return finish();
      }
    }
    if (request.choice === "recipe") {
      finish();
      router.push("/add-recipe");
    } else {
      setComposerOpen(true);
    }
  };
  const goRef = useRef(go);
  goRef.current = go;

  useEffect(() => {
    if (!request || gateOpen || composerOpen) return;
    // Still on it: this runs again once it's gone.
    if (pathname === PRO_PATH) return;
    // Signed in, and the session or the rewards are still on their way.
    if (signedInHere.current && !userId) return;
    const waiting = signedInHere.current && !ready;
    let timer: ReturnType<typeof setTimeout>;
    const step = (delay: number) => {
      timer = setTimeout(() => {
        if (isPopupOpen()) return step(STEP_MS);
        if (userId) goRef.current();
        else setGateOpen(true);
      }, delay);
    };
    const proPageGone = leftProPageAt.current + AFTER_PRO_PAGE_MS - Date.now();
    step(waiting ? OFFER_WAIT_MS : Math.max(STEP_MS, proPageGone));
    return () => clearTimeout(timer);
  }, [request, gateOpen, composerOpen, pathname, userId, ready]);

  const onSignIn = async (provider: SignInProvider) => {
    const session = await signIn.mutateAsync(provider).catch(() => null);
    // Swiped away meanwhile: signed in, but not taken any further.
    if (!session || !useEarnFlowStore.getState().request) return;
    signedInHere.current = true;
    setGateOpen(false);
  };

  const onSubmit = async (input: PostInput) => {
    const hasPhoto = !!input.image_uri;
    const rewardOpen = !!offer?.post;
    try {
      await savePost(input, null);
    } catch {
      showGlobalToast({ tone: "error", message: "Couldn't save your post. Please try again." });
      return;
    }
    if (request) track("earn_pro_posted", { place: request.place, has_photo: hasPhoto });
    setComposerOpen(false);
    const earns = rewardOpen && hasPhoto;
    // RewardCelebration says the rest when it earned the days.
    if (!earns) {
      showGlobalToast({
        tone: "success",
        message: rewardOpen ? `Posted. Add a photo next time to earn ${POST_REWARD_DAYS} days of Pro.` : "Your post is up in Community.",
      });
    }
    finish(earns ? request?.resume : null);
  };

  return (
    <>
      <LoginGateSheet
        reason={gateOpen ? (request?.choice === "recipe" ? "earn-recipe" : "earn-post") : null}
        onClose={() => {
          setGateOpen(false);
          finish();
        }}
        onSignIn={(provider) => void onSignIn(provider)}
        isSigningIn={signIn.isPending}
      />
      <CreatePostSheet
        visible={composerOpen}
        onClose={() => {
          setComposerOpen(false);
          finish();
        }}
        editPost={null}
        author={author}
        onSubmit={onSubmit}
      />
    </>
  );
}

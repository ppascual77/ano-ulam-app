import { useRef } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { AppText, BottomSheet } from "@/frontend/components/ui";
import type { SignInProvider } from "../hooks/useAuth";
import { SignInButtons } from "./SignInButtons";
import { EarnProNote } from "@/frontend/core/pro/components/EarnProNote";
import { POST_REWARD_DAYS, RECIPE_REWARD_DAYS } from "@/frontend/core/pro/proContent";

export type LoginGateReason = "save" | "create" | "scan" | "pro" | "earn-post" | "earn-recipe";

// Copy from the web app's SaveMealLoginPrompt. The second half of the title
// is colored (orange for save, green for create).
type GateCopy = {
  title: string;
  highlight: string;
  tone: string;
  description: string;
  /** What happens after signing in, in place of the Pro rewards line. */
  next?: { lead: string; highlight: string; tail: string };
};
const COPY: Record<LoginGateReason, GateCopy> = {
  save: {
    title: "Don't lose ",
    highlight: "this meal!",
    tone: "text-brand-orange",
    description: "Log in to save your favorites, track your macros, and get your grocery list sorted automatically.",
  },
  create: {
    title: "Share with the ",
    highlight: "community!",
    tone: "text-brand-green",
    description: "Sign in to post food finds, share recipes, and join the conversation.",
  },
  scan: {
    title: "Sign in to scan ",
    highlight: "your ref!",
    tone: "text-brand-orange",
    description: "Your free account gets a scan every day. We'll find meals you can cook with what's inside.",
  },
  // Buying Pro (the Pro page): it's tied to the account.
  pro: {
    title: "Pro stays with ",
    highlight: "your account!",
    tone: "text-brand-orange",
    description: "Sign in first, so Pro works on any phone you sign in on and you can always get it back.",
  },
  // Earning Pro free, from a Pro prompt (EarnFlowHost), with what's next.
  "earn-post": {
    title: "Sign in to claim ",
    highlight: "your Pro!",
    tone: "text-brand-orange",
    description: "Pro days are saved to your account, so they follow you to any phone.",
    next: { lead: "Next: post one ulam photo, and ", highlight: `${POST_REWARD_DAYS} days of Pro`, tail: " start right away." },
  },
  "earn-recipe": {
    title: "Sign in to claim ",
    highlight: "your Pro!",
    tone: "text-brand-orange",
    description: "Pro days are saved to your account, so they follow you to any phone.",
    next: { lead: "Next: add your recipe, and ", highlight: `${RECIPE_REWARD_DAYS} days of Pro`, tail: " start once it's approved." },
  },
};

type LoginGateSheetProps = {
  /** null closes the sheet. */
  reason: LoginGateReason | null;
  onClose: () => void;
  onSignIn: (provider: SignInProvider) => void;
  isSigningIn: boolean;
  /** "inline" when shown on top of another open sheet (e.g. a guest liking
   *  from inside MealDetailSheet): pass it through that sheet's `overlay`,
   *  since two native Modals don't stack reliably. */
  presentation?: "modal" | "inline";
  /** Fires once the close animation finishes (see BottomSheet's onClosed). */
  onClosed?: () => void;
};

// Shown when a guest tries a logged-in action. Uses the app's real Apple /
// Google sign-in; the screen replays the pending action once a session appears.
export function LoginGateSheet({
  reason,
  onClose,
  onSignIn,
  isSigningIn,
  presentation = "modal",
  onClosed,
}: LoginGateSheetProps) {
  // The last reason shown, so the content holds while the sheet closes.
  const lastReason = useRef<LoginGateReason>(reason ?? "save");
  if (reason) lastReason.current = reason;
  const shown = lastReason.current;
  const copy = COPY[shown];

  return (
    <BottomSheet
      visible={!!reason}
      onClose={onClose}
      onClosed={onClosed}
      heightPercent={0.7}
      presentation={presentation}
      fitContent
    >
      <View className="px-10 pb-10 pt-12">
        {/* The highlight ends in "!" or "?", so no orange dot after it. */}
        <AppText variant="sectionTitle">
          {copy.title}
          <Text className={copy.tone}>{copy.highlight}</Text>
        </AppText>
        <Text className="mt-3 font-inter-regular text-body text-web-ink-muted">{copy.description}</Text>
        {/* Pro rewards (not on the "pro" gate: that one is buying Pro). */}
        {shown !== "pro" && (
          <View className="mt-5 rounded-2xl bg-accent/5 px-4 py-3">
            {copy.next ? (
              <Text className="font-inter-regular text-body text-ink-emphasis">
                {copy.next.lead}
                <Text className="font-inter-semibold text-accent">{copy.next.highlight}</Text>
                {copy.next.tail}
              </Text>
            ) : (
              <EarnProNote />
            )}
          </View>
        )}
        <View className="mt-8">
          <SignInButtons onSignIn={onSignIn} signingIn={isSigningIn} />
        </View>
        {copy.next && (
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={8} className="mt-5 self-center active:opacity-60">
            <Text className="font-inter-semibold text-body text-ink-subtle">Not now</Text>
          </Pressable>
        )}
      </View>
    </BottomSheet>
  );
}

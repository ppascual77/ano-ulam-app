import { useState } from "react";
import { router } from "expo-router";
import type { RefScanDenied } from "@/api/refScans";
import { ConfirmSheet } from "@/frontend/components/ui";
import { track } from "@/frontend/core/analytics/analytics";
import { DailyLimitSheet } from "@/frontend/core/pro/components/DailyLimitSheet";
import { useRefScans } from "@/frontend/core/pro/hooks/useRefScans";
import { PRO_DAILY_SCANS, PRO_MONTHLY_SCANS, TRYOUT_SCANS } from "@/frontend/core/pro/scanLimits";
import { useIsPro, useProStore } from "@/frontend/core/pro/store/useProStore";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { useLoginGateStore } from "@/frontend/features/auth/store/useLoginGateStore";
import { useScanSessionStore } from "../store/useScanSessionStore";
import { scanNote } from "../utils/scanNote";

const FROM_PANTRY = "For now, we can still find you meals from your pantry.";
/** "January 1": when Pro's scans start over. */
const resetsOn = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString("en-US", { month: "long", day: "numeric" });
};

// How many photos can be read (counted by the database, 20261227000000):
// one ever on a free account, 10 in all on earned Pro or the free trial, 50
// a month and 10 a day on Pro. Someone paying is told when they can scan
// again, not sold Pro.
export function useScanLimit(onBackToList: () => void) {
  // Out of scans, there may be no list from today to go back to.
  const hasList = useScanSessionStore((s) => !!s.day);
  const isPro = useIsPro();
  const trialGoesOn = useProStore((s) => s.subscription?.status === "trial");
  const onTrial = useProStore((s) => !!s.subscription?.trialEndsAt);
  // Unknown counts as yes, as on the Pro page (monthly is picked there first).
  const canTrial = useProStore((s) => s.trialEligible.monthly !== false);
  const { isSignedIn } = useAuth();
  const { data: allowance, refetch } = useRefScans();
  const [why, setWhy] = useState<RefScanDenied>("limit");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const tier = allowance?.tier ?? "free";
  const sellsPro = why === "limit" && tier === "free" && !isPro;

  const deny = (reason: RefScanDenied) => {
    // The free sheet logs itself.
    if (!(reason === "limit" && tier === "free" && !isPro)) track("limit_sheet_shown", { kind: "scan" });
    setWhy(reason);
    setOpen(true);
  };

  /** Before the camera fires: false (and says why) for a guest, or when
   *  they're used up. The server has the last word when the photo is sent. */
  const check = () => {
    if (!isSignedIn) {
      track("scan_sign_in_asked", {});
      useLoginGateStore.getState().open("scan");
      return false;
    }
    if (!allowance || (allowance.left > 0 && allowance.leftToday !== 0)) return true;
    deny(allowance.left > 0 ? "day_limit" : "limit");
    // Pro bought a moment ago can still be on its way to the database.
    void refetch();
    return false;
  };

  const backToList = {
    label: hasList ? "Back to my list" : "Back to Home",
    run: () => (hasList ? onBackToList() : router.dismissTo("/home")),
  };
  const seePlans = { label: "See Pro plans", run: () => router.push({ pathname: "/pro", params: { source: "limit_sheet" } }) };
  const told = (): { title: string; body: string; action: { label: string; run: () => void } } => {
    if (why === "busy") return { title: "Scanning is full for today", body: `A lot of people scanned today. Please try again tomorrow. ${FROM_PANTRY}`, action: backToList };
    if (why === "tries") return { title: "That's a lot of tries today", body: `Let's try again tomorrow. ${FROM_PANTRY}`, action: backToList };
    if (why === "day_limit") return { title: `That's ${PRO_DAILY_SCANS} scans today`, body: `You can scan again tomorrow. ${FROM_PANTRY}`, action: backToList };
    if (tier === "pro") return { title: "That's all your scans this month", body: `You'll get ${PRO_MONTHLY_SCANS} fresh ones on ${resetsOn()}. ${FROM_PANTRY}`, action: backToList };
    if (tier === "free") return { title: "Your Pro is almost ready", body: "It's still being set up for scans. Please try again in a minute.", action: backToList };
    if (onTrial) return { title: `That's all ${TRYOUT_SCANS} trial scans`, body: `Your free trial comes with ${TRYOUT_SCANS}. When it turns into Pro, you'll get ${PRO_MONTHLY_SCANS} a month. ${FROM_PANTRY}`, action: backToList };
    return { title: `That's all ${TRYOUT_SCANS} scans`, body: `The Pro you earned comes with ${TRYOUT_SCANS}. Subscribe and you'll get ${PRO_MONTHLY_SCANS} a month. ${FROM_PANTRY}`, action: seePlans };
  };
  const { title, body, action } = told();

  const sheet = (
    <>
      <ConfirmSheet
        visible={open && !sellsPro}
        title={title}
        body={body}
        confirmLabel={action.label}
        cancelLabel="Close"
        tone="primary"
        onCancel={close}
        onConfirm={() => {
          close();
          action.run();
        }}
      />
      <DailyLimitSheet
        kind="scan"
        visible={open && sellsPro}
        what="scans"
        limit={1}
        title="You've used your free scan"
        body={`Liked it? ${canTrial ? `Get ${TRYOUT_SCANS} scans in your free trial, then ${PRO_MONTHLY_SCANS} a month with Pro.` : `Pro gives you ${PRO_MONTHLY_SCANS} scans a month.`} And we can still find you meals from your pantry, free.`}
        onClose={close}
        onOpenPro={seePlans.run}
      />
    </>
  );

  return { check, deny, refresh: () => void refetch(), note: isSignedIn ? scanNote(allowance ?? null, trialGoesOn) : "Sign in to try it free", sheet };
}

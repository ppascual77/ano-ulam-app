import { useState } from "react";
import { router } from "expo-router";
import { ConfirmSheet } from "@/frontend/components/ui";
import { track } from "@/frontend/core/analytics/analytics";
import { DailyLimitSheet } from "@/frontend/core/pro/components/DailyLimitSheet";
import { PRO_MONTHLY_SCANS } from "@/frontend/core/pro/proContent";
import { useFreeScan, useProScans } from "@/frontend/core/pro/scanCounts";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { useLoginGateStore } from "@/frontend/features/auth/store/useLoginGateStore";
import { useScanSessionStore } from "../store/useScanSessionStore";

const scans = (n: number) => `${n} ${n === 1 ? "scan" : "scans"}`;
/** "January 1": when Pro's scans start over. */
const resetsOn = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString("en-US", { month: "long", day: "numeric" });
};

// How many photos can be read: one ever on a free account, 50 a month on
// Pro. A Pro user who runs out is told when it resets, not sold Pro.
export function useScanLimit(onBackToList: () => void) {
  // Out for the month, there may be no list from today to go back to.
  const hasList = useScanSessionStore((s) => !!s.day);
  const isPro = useIsPro();
  const { isSignedIn } = useAuth();
  const pro = useProScans(PRO_MONTHLY_SCANS);
  const free = useFreeScan();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  /** Counts one photo. False (and says why) for a guest, or when they're
   *  used up. */
  const take = async () => {
    if (!isSignedIn) {
      track("scan_sign_in_asked", {});
      useLoginGateStore.getState().open("scan");
      return false;
    }
    const ok = await (isPro ? pro.take() : free.take());
    if (!ok) {
      // The free sheet logs itself.
      if (isPro) track("limit_sheet_shown", { kind: "scan" });
      setOpen(true);
    }
    return ok;
  };

  const proNote = pro.left > 0 ? `${scans(pro.left)} left this month` : "No scans left this month";
  const freeNote = free.used ? "You've used your free scan" : "Your first scan is free";
  const sheet = isPro ? (
    <ConfirmSheet
      visible={open}
      title="That's all your scans this month"
      body={`You'll get ${PRO_MONTHLY_SCANS} fresh ones on ${resetsOn()}. For now, we can still find you meals from your pantry.`}
      confirmLabel={hasList ? "Back to my list" : "Back to Home"}
      cancelLabel="Close"
      tone="primary"
      onCancel={close}
      onConfirm={() => {
        close();
        if (hasList) onBackToList();
        else router.dismissTo("/home");
      }}
    />
  ) : (
    <DailyLimitSheet
      kind="scan"
      visible={open}
      what="scans"
      limit={1}
      title="You've used your free scan"
      body={`Liked it? Pro gives you ${scans(PRO_MONTHLY_SCANS)} a month. And we can still find you meals from your pantry, free.`}
      onClose={close}
      onOpenPro={() => router.push({ pathname: "/pro", params: { source: "limit_sheet" } })}
    />
  );

  return { take, note: !isSignedIn ? "Sign in to try it free" : isPro ? proNote : freeNote, sheet };
}

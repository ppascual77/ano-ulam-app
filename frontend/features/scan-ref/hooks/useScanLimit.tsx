import { useState } from "react";
import { router } from "expo-router";
import { ConfirmSheet } from "@/frontend/components/ui";
import { track } from "@/frontend/core/analytics/analytics";
import { DailyLimitSheet } from "@/frontend/core/pro/components/DailyLimitSheet";
import { useDailyLimit } from "@/frontend/core/pro/dailyLimits";
import { useFreeScan } from "@/frontend/core/pro/freeScan";
import { PRO_DAILY_SCANS } from "@/frontend/core/pro/proContent";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { useLoginGateStore } from "@/frontend/features/auth/store/useLoginGateStore";

const scans = (n: number) => `${n} ${n === 1 ? "scan" : "scans"}`;

// How many photos can be read: one ever on a free account, a few a day on
// Pro. A Pro user who runs out is told when it resets, not sold Pro.
export function useScanLimit(onBackToList: () => void) {
  const isPro = useIsPro();
  const { isSignedIn } = useAuth();
  const daily = useDailyLimit("scan", PRO_DAILY_SCANS);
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
    const ok = await (isPro ? daily.use(String(Date.now())) : free.take());
    if (!ok) {
      // The free sheet logs itself.
      if (isPro) track("limit_sheet_shown", { kind: "scan" });
      setOpen(true);
    }
    return ok;
  };

  const left = daily.left ?? PRO_DAILY_SCANS;
  const proNote = left > 0 ? `${scans(left)} left today` : "No scans left today";
  const freeNote = free.used ? "You've used your free scan" : "Your first scan is free";
  const sheet = isPro ? (
    <ConfirmSheet
      visible={open}
      title="That's all your scans for today"
      body={`You get ${scans(PRO_DAILY_SCANS)} a day with Pro. Come back tomorrow for more! You can still edit today's list.`}
      confirmLabel="Back to my list"
      cancelLabel="Close"
      tone="primary"
      onCancel={close}
      onConfirm={() => {
        close();
        onBackToList();
      }}
    />
  ) : (
    <DailyLimitSheet
      kind="scan"
      visible={open}
      what="scans"
      limit={1}
      title="You've used your free scan"
      body={`Liked it? Pro lets you scan your ref ${PRO_DAILY_SCANS} times a day. You can always add ingredients to your pantry yourself, for free.`}
      onClose={close}
      onOpenPro={() => router.push({ pathname: "/pro", params: { source: "limit_sheet" } })}
    />
  );

  return { take, note: !isSignedIn ? "Sign in to try it free" : isPro ? proNote : freeNote, sheet };
}

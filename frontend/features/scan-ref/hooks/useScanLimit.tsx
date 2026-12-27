import { useState } from "react";
import { router } from "expo-router";
import { ConfirmSheet } from "@/frontend/components/ui";
import { DailyLimitSheet } from "@/frontend/core/pro/components/DailyLimitSheet";
import { useDailyLimit } from "@/frontend/core/pro/dailyLimits";
import { FREE_DAILY_SCANS, PRO_DAILY_SCANS } from "@/frontend/core/pro/proContent";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";
import { useLoginGateStore } from "@/frontend/features/auth/store/useLoginGateStore";

const scans = (n: number) => `${n} ${n === 1 ? "scan" : "scans"}`;

// How many photos can be read a day. Unlike the other limits Pro has one
// too, so a Pro user who runs out is told when it resets, not sold Pro.
export function useScanLimit(onBackToList: () => void) {
  const isPro = useIsPro();
  const { isSignedIn } = useAuth();
  const limit = isPro ? PRO_DAILY_SCANS : FREE_DAILY_SCANS;
  const daily = useDailyLimit("scan", limit);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  /** Counts one photo. False (and says why) for a guest, or when today's
   *  are used up. */
  const take = async () => {
    if (!isSignedIn) {
      useLoginGateStore.getState().open("scan");
      return false;
    }
    const ok = await daily.use(String(Date.now()));
    if (!ok) setOpen(true);
    return ok;
  };

  const left = daily.left ?? limit;
  const sheet = isPro ? (
    <ConfirmSheet
      visible={open}
      title="That's all your scans for today"
      body={`Pro gets ${scans(limit)} a day, and they reset at midnight. You can still change today's list by hand.`}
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
      limit={limit}
      body={`You get ${scans(limit)} a day, and it resets at midnight. Pro gets ${PRO_DAILY_SCANS}. You can still change today's list by hand.`}
      onClose={close}
      onOpenPro={() => router.push({ pathname: "/pro", params: { source: "limit_sheet" } })}
    />
  );

  return { take, note: !isSignedIn ? "Sign in free to scan" : left > 0 ? `${scans(left)} left today` : "No scans left today", sheet };
}

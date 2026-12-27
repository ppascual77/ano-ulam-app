import { useEffect } from "react";
import { dayKey } from "@/frontend/core/pantry/store/useNudgeStore";
import { useRefScans } from "@/frontend/core/pro/hooks/useRefScans";
import { useIsPro } from "@/frontend/core/pro/store/useProStore";
import { useScanSessionStore } from "../store/useScanSessionStore";

/** For the ways into the scan (Home, Settings): the free scan is used up,
 *  so it's locked, but today's list can still be opened. */
export function useScanAccess() {
  const isPro = useIsPro();
  const { data: allowance } = useRefScans();
  const hasList = useScanSessionStore((s) => s.day === dayKey(new Date()));
  useEffect(() => {
    const { day, load } = useScanSessionStore.getState();
    if (!day) void load();
  }, []);
  const usedUp = !isPro && allowance?.tier === "free" && allowance.left === 0;
  return { allowance: allowance ?? null, hasList, locked: usedUp && !hasList };
}

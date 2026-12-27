import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";

// A free account's one Scan my ref, ever (it never resets; Pro's scans are a
// daily limit, see dailyLimits). Kept on the phone per account until the
// database counts it, which has to come before real photos are read: a
// reinstall forgets it.
const storageKey = (userId: string) => `anoulam.freeScan.${userId}`;

export async function freeScanUsed(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(storageKey(userId))) != null;
  } catch {
    return false;
  }
}

/** Uses it up. False when it already was. */
export async function takeFreeScan(userId: string): Promise<boolean> {
  if (await freeScanUsed(userId)) return false;
  await AsyncStorage.setItem(storageKey(userId), new Date().toISOString()).catch(() => {});
  return true;
}

export function useFreeScan() {
  const userId = useAuth().session?.user.id ?? null;
  const [used, setUsed] = useState(false);
  const refresh = useCallback(() => {
    if (userId) void freeScanUsed(userId).then(setUsed);
    else setUsed(false);
  }, [userId]);
  useEffect(refresh, [refresh]);
  const take = async () => {
    if (!userId) return false;
    const ok = await takeFreeScan(userId);
    setUsed(true);
    return ok;
  };
  return { used, take, refresh };
}

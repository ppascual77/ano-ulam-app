import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/frontend/features/auth/hooks/useAuth";

// How many photos an account has had read (Scan my ref): one ever on a free
// account, PRO_MONTHLY_SCANS a calendar month on Pro. Kept on the phone per
// account until the database counts them, which has to come before real
// photos are read: a reinstall forgets both.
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

const monthlyKey = (userId: string) => `anoulam.proScans.${userId}`;
const monthOf = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}`;

/** Pro scans used this calendar month. */
export async function proScansUsed(userId: string, now = new Date()): Promise<number> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(monthlyKey(userId))) ?? "null") as { month: string; count: number } | null;
    return saved?.month === monthOf(now) ? saved.count : 0;
  } catch {
    return 0;
  }
}

/** Counts one against `limit`. False when the month's are used up. */
export async function takeProScan(userId: string, limit: number, now = new Date()): Promise<boolean> {
  const used = await proScansUsed(userId, now);
  if (used >= limit) return false;
  await AsyncStorage.setItem(monthlyKey(userId), JSON.stringify({ month: monthOf(now), count: used + 1 })).catch(() => {});
  return true;
}

export function useProScans(limit: number) {
  const userId = useAuth().session?.user.id ?? null;
  const [used, setUsed] = useState(0);
  const refresh = useCallback(() => {
    if (userId) void proScansUsed(userId).then(setUsed);
    else setUsed(0);
  }, [userId]);
  useEffect(refresh, [refresh]);
  const take = async () => {
    if (!userId) return false;
    const ok = await takeProScan(userId, limit);
    refresh();
    return ok;
  };
  return { left: Math.max(0, limit - used), take };
}

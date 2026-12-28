import { PRO_MONTHLY_SCANS } from "@/frontend/core/pro/scanLimits";
import type { RefScanAllowance } from "@/api/refScans";

const scans = (n: number) => `${n === 0 ? "No" : n} ${n === 1 ? "scan" : "scans"}`;

/** The camera's line on how many scans are left ("" until it's known).
 *  `trial`: on the free trial, going on to paid Pro after it. */
export function scanNote(allowance: RefScanAllowance | null, trial = false): string {
  if (!allowance) return "";
  const { tier, left, leftToday } = allowance;
  if (tier === "free") return left > 0 ? "Your first scan is free" : "You've used your free scan";
  if (tier === "tryout" && trial) return `${left === 0 ? "No" : left} trial ${left === 1 ? "scan" : "scans"} left, then ${PRO_MONTHLY_SCANS} a month`;
  if (tier === "tryout") return `${scans(left)} left`;
  if (left > 0 && leftToday === 0) return "No more scans today";
  return `${scans(left)} left this month`;
}

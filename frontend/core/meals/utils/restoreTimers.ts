import type { CookTimer } from "../store/useCookTimers";

// Cook mode's timers, brought back after the app was closed (the store saves
// them on the phone). Pure, for the unit tests.
const KEEP_DONE_MS = 2 * 60 * 60 * 1000;
const KEEP_ALL_MS = 24 * 60 * 60 * 1000;

export type SavedTimers = { savedAt: number; timers: Record<string, CookTimer> };

/** What's worth bringing back from a save made at `savedAt`. Pure, for the
 *  unit tests. */
export function restoreTimers(saved: SavedTimers | null, now = Date.now()): Record<string, CookTimer> {
  if (!saved || typeof saved.savedAt !== "number" || now - saved.savedAt > KEEP_ALL_MS) return {};
  const out: Record<string, CookTimer> = {};
  for (const [id, t] of Object.entries(saved.timers ?? {})) {
    if (!t || typeof t.id !== "string") continue;
    // Ended while closed: done, without a banner.
    const ended = t.endAt != null && t.endAt <= now;
    const doneAt = ended ? t.endAt : t.doneAt;
    if ((t.done || ended || t.early != null) && doneAt != null && now - doneAt > KEEP_DONE_MS) continue;
    out[id] = ended
      ? { ...t, done: true, ringing: false, endAt: null, left: 0, doneAt, alertId: null, checkAlertId: null, check: t.check && { ...t.check, state: "answered" } }
      : { ...t, ringing: false };
  }
  return out;
}


import {
  endLiveTimer,
  endLiveTimersExcept,
  hasLiveTimer,
  liveTimerActiveMeals,
  showLiveTimer,
  type LiveTimerPayload,
} from "@/modules/live-timer";
import { liveTimerPayloads } from "../utils/liveTimerPayload";
import { timersLoaded, useCookTimers } from "./useCookTimers";

// Mirrors the timer store onto the lock screen (iOS Live Activity, Android
// running notification), one per meal (docs/live-activity-plan.md). Every
// view of a timer (in-app, lock screen, Dynamic Island, notification) counts
// down from the same end time, so they agree to the second; this only sends
// changes (start, pause, resume, extra time, time's up, stop), never ticks.
//
// Time's up while the app is open: the lock screen shows "Time's up" for a
// few minutes (iOS), then goes. While it's closed, iOS flips it by itself
// (stale at the end time) and Android's notification times out; either way
// the app's "Time's up" alert rings. Started once, from the root layout.

/** iOS: how long "Time's up" stays on the lock screen once the app saw it. */
const DONE_SHOWN_S = 4 * 60;

let started = false;
let sent: Record<string, string> = {};

function sync() {
  const want = liveTimerPayloads(useCookTimers.getState().timers);
  for (const [mealKey, payload] of Object.entries(want)) {
    const json = JSON.stringify(payload);
    if (sent[mealKey] === json) continue;
    sent[mealKey] = json;
    if (payload.done) void endLiveTimer(mealKey, payload, DONE_SHOWN_S);
    else void showLiveTimer(mealKey, payload);
  }
  for (const mealKey of Object.keys(sent)) {
    if (want[mealKey]) continue;
    delete sent[mealKey];
    void endLiveTimer(mealKey);
  }
}

export function startLiveTimerSync() {
  if (started || !hasLiveTimer) return;
  started = true;
  // After a relaunch: pick up what's showing, and once the saved timers are
  // back, clear any left over from timers that are gone.
  for (const mealKey of liveTimerActiveMeals()) sent[mealKey] = "";
  void timersLoaded.then(() => {
    sync();
    void endLiveTimersExcept(Object.keys(liveTimerPayloads(useCookTimers.getState().timers)));
  });
  let last = useCookTimers.getState().timers;
  useCookTimers.subscribe((s) => {
    if (s.timers === last) return;
    last = s.timers;
    sync();
  });
}

export type { LiveTimerPayload };

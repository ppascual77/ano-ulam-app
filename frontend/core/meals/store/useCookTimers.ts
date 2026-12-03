import { create } from "zustand";
import { AppState } from "react-native";
import { allowTimerAlerts, cancelTimerAlert, scheduleTimerAlert, setShownInApp } from "@/frontend/core/notifications/push";

// Cook mode's step timers. A store, not cook mode's own state: timers keep
// running after cook mode closes (the lock-screen alert still rings, and
// opening cook mode again shows them where they were). In memory only: a
// timer doesn't outlive the app, but its scheduled alert does.
//
// Each run schedules a local notification for its end time, cancelled on
// pause or stop and rescheduled on resume or extra time. While the timer's
// own cook mode is open and the app is in front, that notification stays
// quiet (setShownInApp): cook mode rings it itself (chime, haptic, banner).

export type CookTimer = {
  id: string;
  /** The meal it belongs to (its id, or its name for a meal without one). */
  mealKey: string;
  mealName: string;
  /** The step it's in (0-based), and which of the step's times. */
  step: number;
  /** "Carrots": what's cooking, from the step's words; "Step 2" without. */
  label: string;
  /** "1 min": the time the step asked for. */
  short: string;
  /** This run's length, in seconds (extra time starts a new run). */
  total: number;
  /** What it offers when it rings, in seconds. */
  extra: number;
  /** Running: when it ends (ms). null while paused or done. */
  endAt: number | null;
  /** Paused: seconds left. */
  left: number;
  done: boolean;
  /** Done and still to be acknowledged: cook mode's banner shows it. False
   *  when it finished unseen (cook mode was closed): it just shows done. */
  ringing: boolean;
  doneAt: number | null;
  /** The scheduled alert, and which run it was scheduled for. */
  alertId: string | null;
  run: number;
};

export type TimerSpec = Pick<CookTimer, "id" | "mealKey" | "mealName" | "step" | "label" | "short" | "extra"> & { seconds: number };

type CookTimersState = {
  timers: Record<string, CookTimer>;
  /** The meal whose cook mode is open, for keeping its alerts quiet. */
  openMeal: string | null;
  /** A tapped timer alert asking its cook mode to show that step. */
  jump: { mealKey: string; step: number } | null;
  start: (spec: TimerSpec) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
  addTime: (id: string, seconds: number) => void;
  /** Time's up. `silent`: it finished while nobody was looking (its alert
   *  already rang), so no banner. */
  finish: (id: string, silent: boolean) => void;
  /** The banner's Done, or the timer's ✕: gone. */
  stop: (id: string) => void;
  setOpenMeal: (mealKey: string | null) => void;
  requestJump: (mealKey: string, step: number) => void;
  clearJump: () => void;
};

/** Seconds left on a timer now. */
export const timeLeft = (t: CookTimer, now = Date.now()) => (t.endAt != null ? Math.max(0, (t.endAt - now) / 1000) : t.left);

export type TimerState = "running" | "paused" | "done";
export const timerState = (t: CookTimer): TimerState => (t.done ? "done" : t.endAt != null ? "running" : "paused");

// The alert for a run, kept only if that run is still the current one when
// scheduling finishes (a quick pause or stop can come first).
function scheduleAlert(timer: CookTimer, seconds: number) {
  const run = timer.run;
  void allowTimerAlerts()
    .then(() =>
      scheduleTimerAlert({
        title: `Time's up: ${timer.label.toLowerCase()}`,
        body: `${timer.mealName} · Step ${timer.step + 1}, ${timer.short} timer`,
        seconds,
        data: { type: "cook_timer", mealKey: timer.mealKey, step: timer.step, timerId: timer.id },
      }),
    )
    .then((alertId) => {
      if (!alertId) return;
      const current = useCookTimers.getState().timers[timer.id];
      if (!current || current.run !== run || current.endAt == null) return cancelTimerAlert(alertId);
      useCookTimers.setState((s) => ({ timers: { ...s.timers, [timer.id]: { ...current, alertId } } }));
    })
    .catch(() => {});
}

function dropAlert(timer: CookTimer | undefined) {
  if (timer?.alertId) cancelTimerAlert(timer.alertId);
}

export const useCookTimers = create<CookTimersState>((set, get) => {
  const put = (timer: CookTimer) => set((s) => ({ timers: { ...s.timers, [timer.id]: timer } }));
  // A new run: from now, for `seconds`, with a fresh alert.
  const runFor = (base: CookTimer, seconds: number, total = seconds) => {
    dropAlert(base);
    const timer: CookTimer = {
      ...base,
      total,
      endAt: Date.now() + seconds * 1000,
      left: seconds,
      done: false,
      ringing: false,
      doneAt: null,
      alertId: null,
      run: base.run + 1,
    };
    put(timer);
    scheduleAlert(timer, seconds);
  };

  return {
    timers: {},
    openMeal: null,
    jump: null,
    start: (spec) => {
      const { seconds, ...rest } = spec;
      runFor(
        { ...rest, total: seconds, endAt: null, left: seconds, done: false, ringing: false, doneAt: null, alertId: null, run: get().timers[spec.id]?.run ?? 0 },
        seconds,
      );
    },
    pause: (id) => {
      const t = get().timers[id];
      if (!t || t.endAt == null) return;
      dropAlert(t);
      put({ ...t, left: timeLeft(t), endAt: null, alertId: null, run: t.run + 1 });
    },
    resume: (id) => {
      const t = get().timers[id];
      if (!t || t.done || t.endAt != null) return;
      runFor(t, t.left, t.total);
    },
    addTime: (id, seconds) => {
      const t = get().timers[id];
      if (!t) return;
      // Done: a new run of just the extra. Still going: added on.
      if (t.done) runFor(t, seconds);
      else runFor(t, timeLeft(t) + seconds, t.total + seconds);
    },
    finish: (id, silent) => {
      const t = get().timers[id];
      if (!t || t.done) return;
      // Its alert has fired (or is firing now): nothing to cancel.
      put({ ...t, done: true, ringing: !silent, endAt: null, left: 0, doneAt: Date.now(), alertId: null });
    },
    stop: (id) => {
      const t = get().timers[id];
      if (!t) return;
      dropAlert(t);
      set((s) => {
        const { [id]: _, ...timers } = s.timers;
        return { timers };
      });
    },
    setOpenMeal: (mealKey) => set({ openMeal: mealKey }),
    requestJump: (mealKey, step) => set({ jump: { mealKey, step } }),
    clearJump: () => set({ jump: null }),
  };
});

// A timer's alert stays quiet while its own cook mode is open in front:
// cook mode rings it itself.
setShownInApp(
  (data) =>
    data.type === "cook_timer" && AppState.currentState === "active" && data.mealKey === useCookTimers.getState().openMeal,
);

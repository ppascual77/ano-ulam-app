import { create } from "zustand";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { restoreTimers, type SavedTimers } from "../utils/restoreTimers";
import { liveTimerEnabled } from "@/modules/live-timer";
import { allowTimerAlerts, cancelTimerAlert, scheduleTimerAlert, setShownInApp } from "@/frontend/core/notifications/push";

// Cook mode's step timers. A store, not cook mode's own state: timers keep
// running after cook mode closes (the lock-screen alert still rings, and
// opening cook mode again shows them where they were). Kept on the phone,
// so they also come back after the app is closed (see the end of the file).
//
// Each run schedules a local notification for its end time, cancelled on
// pause or stop and rescheduled on resume or extra time. While the timer's
// own cook mode is open and the app is in front, that notification stays
// quiet (setShownInApp): cook mode rings it itself (chime, haptic, banner).
//
// Doneness checks: a timer whose step says how to tell it's done ("until no
// longer pink") gets a check point a little before the end (checkBefore).
// There cook mode opens a card asking the step's question, and a second,
// soundless notification covers a locked phone. "Yes, it's done" stops the
// timer early, quietly; "Not yet" lets it run on.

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
  /** The step's headline ("Sauté the shrimp until pink"), for the
   *  lock-screen timer. Missing on timers saved before 2026-12-04. */
  headline?: string;
  /** How many steps the meal has ("Step 3 of 6"). Same. */
  steps?: number;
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
  /** The doneness check, when the step gives a cue: asked `before` seconds
   *  before the end. "pending" until then, "open" while its card shows,
   *  "answered" once "Not yet" is tapped (or time's up). */
  check: { question: string; before: number; state: "pending" | "open" | "answered" } | null;
  checkAlertId: string | null;
  /** Stopped with "Yes, it's done": after this many seconds. Quiet, and
   *  gone once cook mode moves to another step. */
  early: number | null;
};

export type TimerSpec = Pick<CookTimer, "id" | "mealKey" | "mealName" | "step" | "label" | "short" | "extra" | "headline" | "steps"> & {
  seconds: number;
  /** The step's doneness cue, with when to check (see checkBefore). */
  check: { question: string; before: number } | null;
};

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
  /** Check time: its card opens. */
  openCheck: (id: string) => void;
  /** "Not yet": the card closes and the timer runs on. */
  answerCheck: (id: string) => void;
  /** "Yes, it's done": stopped early, no ring. */
  doneEarly: (id: string) => void;
  setOpenMeal: (mealKey: string | null) => void;
  requestJump: (mealKey: string, step: number) => void;
  clearJump: () => void;
};

/** Seconds left on a timer now. */
export const timeLeft = (t: CookTimer, now = Date.now()) => (t.endAt != null ? Math.max(0, (t.endAt - now) / 1000) : t.left);

export type TimerState = "running" | "paused" | "done" | "early";
export const timerState = (t: CookTimer): TimerState => (t.early != null ? "early" : t.done ? "done" : t.endAt != null ? "running" : "paused");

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

// The check's quiet notification, if the check is still to come. Not where
// the lock-screen timer shows (liveTimerSync): it carries the question the
// whole run instead, so only "Time's up" buzzes (Patrick, 2026-12-03).
function scheduleCheckAlert(timer: CookTimer, secondsLeft: number) {
  if (liveTimerEnabled()) return;
  const check = timer.check;
  if (!check || check.state !== "pending" || secondsLeft <= check.before + 1) return;
  const run = timer.run;
  void allowTimerAlerts()
    .then(() =>
      scheduleTimerAlert({
        title: `Check the ${timer.label.toLowerCase()}`,
        body: `${check.question} ${check.before >= 60 ? `${check.before / 60} min` : `${check.before} sec`} left on your Step ${timer.step + 1} timer.`,
        seconds: secondsLeft - check.before,
        data: { type: "cook_timer_check", mealKey: timer.mealKey, step: timer.step, timerId: timer.id },
        quiet: true,
      }),
    )
    .then((checkAlertId) => {
      if (!checkAlertId) return;
      const current = useCookTimers.getState().timers[timer.id];
      if (!current || current.run !== run || current.endAt == null || current.check?.state !== "pending") return cancelTimerAlert(checkAlertId);
      useCookTimers.setState((s) => ({ timers: { ...s.timers, [timer.id]: { ...current, checkAlertId } } }));
    })
    .catch(() => {});
}

function dropAlert(timer: CookTimer | undefined) {
  if (timer?.alertId) cancelTimerAlert(timer.alertId);
  if (timer?.checkAlertId) cancelTimerAlert(timer.checkAlertId);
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
      checkAlertId: null,
      early: null,
      run: base.run + 1,
    };
    put(timer);
    scheduleAlert(timer, seconds);
    scheduleCheckAlert(timer, seconds);
  };

  return {
    timers: {},
    openMeal: null,
    jump: null,
    start: (spec) => {
      const { seconds, check, ...rest } = spec;
      runFor(
        {
          ...rest,
          total: seconds,
          endAt: null,
          left: seconds,
          done: false,
          ringing: false,
          doneAt: null,
          alertId: null,
          run: get().timers[spec.id]?.run ?? 0,
          check: check ? { ...check, state: "pending" } : null,
          checkAlertId: null,
          early: null,
        },
        seconds,
      );
    },
    pause: (id) => {
      const t = get().timers[id];
      if (!t || t.endAt == null) return;
      dropAlert(t);
      put({ ...t, left: timeLeft(t), endAt: null, alertId: null, checkAlertId: null, run: t.run + 1 });
    },
    resume: (id) => {
      const t = get().timers[id];
      if (!t || t.done || t.endAt != null) return;
      runFor(t, t.left, t.total);
    },
    addTime: (id, seconds) => {
      const t = get().timers[id];
      if (!t) return;
      // Done: a new run of just the extra (its check has passed). Still
      // going: added on.
      if (t.done) runFor({ ...t, check: t.check && { ...t.check, state: "answered" } }, seconds);
      else runFor(t, timeLeft(t) + seconds, t.total + seconds);
    },
    finish: (id, silent) => {
      const t = get().timers[id];
      if (!t || t.done) return;
      // Its alerts have fired (or are firing now): nothing to cancel. An
      // unanswered check card folds away.
      put({
        ...t,
        done: true,
        ringing: !silent,
        endAt: null,
        left: 0,
        doneAt: Date.now(),
        alertId: null,
        checkAlertId: null,
        check: t.check && { ...t.check, state: "answered" },
      });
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
    openCheck: (id) => {
      const t = get().timers[id];
      if (!t?.check || t.check.state !== "pending") return;
      // Its quiet notification has fired by now (or is firing).
      put({ ...t, check: { ...t.check, state: "open" }, checkAlertId: null });
    },
    answerCheck: (id) => {
      const t = get().timers[id];
      if (!t?.check) return;
      if (t.checkAlertId) cancelTimerAlert(t.checkAlertId);
      put({ ...t, check: { ...t.check, state: "answered" }, checkAlertId: null });
    },
    doneEarly: (id) => {
      const t = get().timers[id];
      if (!t || t.done) return;
      dropAlert(t);
      const took = t.total - timeLeft(t);
      put({
        ...t,
        early: took,
        endAt: null,
        left: 0,
        alertId: null,
        checkAlertId: null,
        check: t.check && { ...t.check, state: "answered" },
        run: t.run + 1,
      });
    },
    setOpenMeal: (mealKey) => set({ openMeal: mealKey }),
    requestJump: (mealKey, step) => set({ jump: { mealKey, step } }),
    clearJump: () => set({ jump: null }),
  };
});

// ---- Kept on the phone ----
// Timers survive the app being closed (swiped away, or shut by the phone):
// saved on every change, loaded at launch. One that ended while the app was
// closed comes back done, quietly (its lock-screen alert already rang).
// Ones long over are dropped, and everything once it's a day old.
const STORAGE_KEY = "cook-timers/v1";
let loaded = false;
let markLoaded: () => void = () => {};
/** Saved timers are back (or there were none): for liveTimerSync's tidy-up. */
export const timersLoaded = new Promise<void>((resolve) => (markLoaded = resolve));
void AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => {
    const restored = restoreTimers(raw ? (JSON.parse(raw) as SavedTimers) : null);
    // Anything started in the moment before loading finished wins.
    useCookTimers.setState((s) => ({ timers: { ...restored, ...s.timers } }));
  })
  .catch(() => {})
  .finally(() => {
    loaded = true;
    markLoaded();
  });

let lastSaved: Record<string, CookTimer> | null = null;
useCookTimers.subscribe((s) => {
  if (!loaded || s.timers === lastSaved) return;
  lastSaved = s.timers;
  const saved: SavedTimers = { savedAt: Date.now(), timers: s.timers };
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => {});
});

// A timer's alert stays quiet while its own cook mode is open in front:
// cook mode rings it itself.
setShownInApp(
  (data) =>
    (data.type === "cook_timer" || data.type === "cook_timer_check") &&
    AppState.currentState === "active" &&
    data.mealKey === useCookTimers.getState().openMeal,
);

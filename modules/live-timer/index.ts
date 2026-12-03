import { requireOptionalNativeModule } from "expo";

// The cook timer on the lock screen: an iOS Live Activity (lock screen and
// Dynamic Island, drawn by targets/live-timer) or an Android running
// notification. One per meal. Every call does nothing where the native side
// isn't in the build (Expo Go, builds before 1.2.0), so JS can always call it.

export type LiveTimerPayload = {
  /** "Chicken" */
  label: string;
  /** "Adobo · Step 3" */
  context: string;
  /** The step's headline ("Sauté the shrimp until pink"); the label when
   *  the timer has none. */
  headline: string;
  /** "Sipo Eggs" */
  mealName: string;
  /** How many steps the meal has; 0 when unknown. */
  stepCount: number;
  /** 0-based, for the tap back into cook mode. */
  step: number;
  /** Running: when it ends (ms since 1970). null while paused. */
  endAt: number | null;
  /** This run's length, in seconds. */
  total: number;
  /** Paused: seconds left. */
  left: number;
  paused: boolean;
  done: boolean;
  /** The step's doneness question, shown the whole run. */
  question: string | null;
  /** Other timers of this meal still going. */
  more: number;
};

type Native = {
  isEnabled(): boolean;
  activeMeals(): string[];
  show(mealKey: string, payload: LiveTimerPayload): Promise<boolean> | boolean;
  end(mealKey: string, payload: LiveTimerPayload | null, dismissAfter: number): Promise<void> | void;
  endAllExcept(keep: string[]): Promise<void> | void;
};

const native = requireOptionalNativeModule<Native>("LiveTimer");

const quietly = async (run: () => unknown) => {
  try {
    await run();
  } catch {
    // A lock-screen timer must never break cooking.
  }
};

/** The native side is in this build. */
export const hasLiveTimer = !!native;

/** It can show now (Live Activities / notifications allowed). */
export function liveTimerEnabled(): boolean {
  try {
    return !!native?.isEnabled();
  } catch {
    return false;
  }
}

export function liveTimerActiveMeals(): string[] {
  try {
    return native?.activeMeals() ?? [];
  } catch {
    return [];
  }
}

export const showLiveTimer = (mealKey: string, payload: LiveTimerPayload) => quietly(() => native?.show(mealKey, payload));

/** `dismissAfter` (seconds, iOS): keep the final state showing that long. */
export const endLiveTimer = (mealKey: string, payload: LiveTimerPayload | null = null, dismissAfter = 0) =>
  quietly(() => native?.end(mealKey, payload, dismissAfter));

export const endLiveTimersExcept = (keep: string[]) => quietly(() => native?.endAllExcept(keep));

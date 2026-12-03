import type { CookTimer } from "../store/useCookTimers";
import type { LiveTimerPayload } from "@/modules/live-timer";

// What each meal's lock-screen timer should show, from the timer store. Pure,
// for the unit tests; liveTimerSync sends it to the phone.
//   - the meal's timer that ends soonest among the running ones; else a
//     paused one (least time left); else one whose time's up is still ringing
//   - "+N more" for its other timers still going
//   - a meal with none of those: nothing (its lock-screen timer goes)
// Stopped early ("Yes, it's done") and finished-unseen timers never show.

const going = (t: CookTimer) => t.early == null && !t.done;

function pick(timers: CookTimer[]): CookTimer | null {
  const running = timers.filter((t) => going(t) && t.endAt != null).sort((a, b) => a.endAt! - b.endAt!);
  if (running[0]) return running[0];
  const paused = timers.filter((t) => going(t) && t.endAt == null).sort((a, b) => a.left - b.left);
  if (paused[0]) return paused[0];
  const ringing = timers.filter((t) => t.early == null && t.done && t.ringing).sort((a, b) => (a.doneAt ?? 0) - (b.doneAt ?? 0));
  return ringing[0] ?? null;
}

export function liveTimerPayloads(timers: Record<string, CookTimer>): Record<string, LiveTimerPayload> {
  const byMeal = new Map<string, CookTimer[]>();
  for (const t of Object.values(timers)) byMeal.set(t.mealKey, [...(byMeal.get(t.mealKey) ?? []), t]);
  const out: Record<string, LiveTimerPayload> = {};
  for (const [mealKey, list] of byMeal) {
    const t = pick(list);
    if (!t) continue;
    out[mealKey] = {
      label: t.label,
      context: `${t.mealName} · Step ${t.step + 1}`,
      headline: t.headline || t.label,
      mealName: t.mealName,
      stepCount: t.steps ?? 0,
      step: t.step,
      endAt: t.done ? null : t.endAt,
      total: t.total,
      left: t.done ? 0 : t.left,
      paused: !t.done && t.endAt == null,
      done: t.done,
      question: t.check && !t.done ? t.check.question : null,
      more: list.filter((o) => o.id !== t.id && going(o)).length,
    };
  }
  return out;
}

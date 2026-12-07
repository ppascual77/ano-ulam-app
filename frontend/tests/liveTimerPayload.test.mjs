// What each meal's lock-screen timer shows (Live Activity / Android).
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { liveTimerPayloads } from "@/frontend/core/meals/utils/liveTimerPayload";

const NOW = 1_800_000_000_000;

const timer = (over = {}) => ({
  id: "adobo#2#0",
  mealKey: "adobo",
  mealName: "Adobo",
  step: 2,
  label: "Chicken",
  short: "10 min",
  headline: "Sauté the chicken until golden",
  steps: 6,
  total: 600,
  extra: 60,
  endAt: NOW + 300_000,
  left: 600,
  done: false,
  ringing: false,
  doneAt: null,
  alertId: null,
  run: 1,
  check: null,
  checkAlertId: null,
  early: null,
  ...over,
});
const all = (...timers) => Object.fromEntries(timers.map((t) => [t.id, t]));

test("a running timer: its step, label, end time and run length", () => {
  const out = liveTimerPayloads(all(timer()));
  assert.deepEqual(out.adobo, {
    label: "Chicken",
    context: "Adobo · Step 3",
    headline: "Sauté the chicken until golden",
    mealName: "Adobo",
    stepCount: 6,
    step: 2,
    endAt: NOW + 300_000,
    total: 600,
    left: 600,
    paused: false,
    done: false,
    question: null,
    more: 0,
  });
});

test("the soonest of several running timers shows, the rest as +more", () => {
  const later = timer({ id: "adobo#3#0", step: 3, label: "Sauce", endAt: NOW + 900_000 });
  const sooner = timer({ id: "adobo#2#0", endAt: NOW + 60_000 });
  const out = liveTimerPayloads(all(later, sooner));
  assert.equal(out.adobo.label, "Chicken");
  assert.equal(out.adobo.more, 1);
});

test("a running timer wins over a paused one", () => {
  const paused = timer({ id: "a", endAt: null, left: 30 });
  const running = timer({ id: "b", label: "Rice", endAt: NOW + 600_000 });
  assert.equal(liveTimerPayloads(all(paused, running)).adobo.label, "Rice");
});

test("paused: no end time, its time left", () => {
  const out = liveTimerPayloads(all(timer({ endAt: null, left: 272 })));
  assert.equal(out.adobo.paused, true);
  assert.equal(out.adobo.endAt, null);
  assert.equal(out.adobo.left, 272);
});

test("time's up still ringing: done; finished unseen or stopped early: nothing", () => {
  assert.equal(liveTimerPayloads(all(timer({ done: true, ringing: true, endAt: null, doneAt: NOW }))).adobo.done, true);
  assert.equal(liveTimerPayloads(all(timer({ done: true, ringing: false, endAt: null, doneAt: NOW }))).adobo, undefined);
  assert.equal(liveTimerPayloads(all(timer({ early: 120, endAt: null }))).adobo, undefined);
});

test("the doneness question shows while it runs", () => {
  const t = timer({ check: { question: "Is it no longer pink?", before: 60, state: "answered" } });
  assert.equal(liveTimerPayloads(all(t)).adobo.question, "Is it no longer pink?");
});

test("each meal gets its own", () => {
  const out = liveTimerPayloads(all(timer(), timer({ id: "sinigang#1#0", mealKey: "sinigang", mealName: "Sinigang" })));
  assert.deepEqual(Object.keys(out).sort(), ["adobo", "sinigang"]);
});

test("a timer saved before headlines: the label stands in, no step count", () => {
  const out = liveTimerPayloads(all(timer({ headline: undefined, steps: undefined })));
  assert.equal(out.adobo.headline, "Chicken");
  assert.equal(out.adobo.stepCount, 0);
});

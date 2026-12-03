// Cook mode's timers coming back after the app was closed.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { restoreTimers } from "@/frontend/core/meals/utils/restoreTimers";

const NOW = 1_800_000_000_000;
const MIN = 60_000;

const timer = (over = {}) => ({
  id: "meal#2#0",
  mealKey: "meal",
  mealName: "Adobo",
  step: 2,
  label: "Chicken",
  short: "10 min",
  total: 600,
  extra: 60,
  endAt: null,
  left: 600,
  done: false,
  ringing: false,
  doneAt: null,
  alertId: "alert-1",
  run: 1,
  check: null,
  checkAlertId: null,
  early: null,
  ...over,
});
const saved = (timers, savedAt = NOW - MIN) => ({ savedAt, timers: Object.fromEntries(timers.map((t) => [t.id, t])) });

test("a timer still running comes back running, its alert kept", () => {
  const t = timer({ endAt: NOW + 5 * MIN });
  const out = restoreTimers(saved([t]), NOW);
  assert.equal(out[t.id].endAt, NOW + 5 * MIN);
  assert.equal(out[t.id].done, false);
  assert.equal(out[t.id].alertId, "alert-1");
});

test("one that ended while the app was closed comes back done, quietly", () => {
  const t = timer({ endAt: NOW - 3 * MIN, check: { question: "Is it golden?", before: 60, state: "pending" } });
  const out = restoreTimers(saved([t]), NOW);
  assert.equal(out[t.id].done, true);
  assert.equal(out[t.id].ringing, false);
  assert.equal(out[t.id].doneAt, NOW - 3 * MIN);
  assert.equal(out[t.id].endAt, null);
  assert.equal(out[t.id].check.state, "answered");
});

test("a paused timer comes back paused with its time left", () => {
  const t = timer({ endAt: null, left: 240 });
  const out = restoreTimers(saved([t]), NOW);
  assert.equal(out[t.id].endAt, null);
  assert.equal(out[t.id].left, 240);
});

test("a ringing banner doesn't come back", () => {
  const t = timer({ done: true, ringing: true, doneAt: NOW - MIN, left: 0 });
  assert.equal(restoreTimers(saved([t]), NOW)[t.id].ringing, false);
});

test("timers long over are dropped", () => {
  const ended = timer({ id: "a", endAt: NOW - 3 * 60 * MIN });
  const done = timer({ id: "b", done: true, doneAt: NOW - 3 * 60 * MIN, left: 0 });
  const early = timer({ id: "c", early: 120, doneAt: NOW - 3 * 60 * MIN, left: 0 });
  assert.deepEqual(Object.keys(restoreTimers(saved([ended, done, early]), NOW)), []);
});

test("a save over a day old brings nothing back", () => {
  const t = timer({ endAt: NOW + 5 * MIN });
  assert.deepEqual(restoreTimers(saved([t], NOW - 25 * 60 * MIN), NOW), {});
});

test("nothing saved, or junk, brings nothing back", () => {
  assert.deepEqual(restoreTimers(null, NOW), {});
  assert.deepEqual(restoreTimers({ savedAt: "x", timers: {} }, NOW), {});
  assert.deepEqual(restoreTimers({ savedAt: NOW, timers: { bad: null } }, NOW), {});
});

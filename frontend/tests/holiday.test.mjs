// Home's "Handa for the Holidays" countdown chip.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { holidayCountdown } from "@/frontend/core/meals/utils/holiday";

const on = (month, day, hour = 9) => new Date(2026, month - 1, day, hour);

test("counts down to Noche Buena through the 24th", () => {
  assert.equal(holidayCountdown(on(12, 1)), "23 days to Noche Buena");
  assert.equal(holidayCountdown(on(12, 12)), "12 days to Noche Buena");
  assert.equal(holidayCountdown(on(12, 23, 23)), "Noche Buena is tomorrow");
  assert.equal(holidayCountdown(on(12, 24, 0)), "Noche Buena is tonight");
  assert.equal(holidayCountdown(on(12, 24, 23)), "Noche Buena is tonight");
});

test("then to Media Noche through the 31st", () => {
  assert.equal(holidayCountdown(on(12, 25)), "6 days to Media Noche");
  assert.equal(holidayCountdown(on(12, 30)), "Media Noche is tomorrow");
  assert.equal(holidayCountdown(on(12, 31)), "Media Noche is tonight");
});

test("no chip outside December", () => {
  assert.equal(holidayCountdown(on(1, 1)), null);
  assert.equal(holidayCountdown(on(11, 30)), null);
});

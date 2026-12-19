// Sponsored placements: who sees which sponsor, on which meals, when.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { findSponsor, isRunning, manilaDay, SPONSORS } from "@/frontend/core/sponsors/sponsors";

const base = SPONSORS.find((s) => s.id === "macro-eats-manila");
const signed = { ...base, startsOn: "2027-01-05", endsOn: "2027-02-01" };
const breast = [{ name: "Chicken, broiler or fryers, breast, meat only, raw", qty: "500 g", type: "main" }];
const thigh = [{ name: "Chicken thigh", qty: "500 g", type: "main" }];
const opts = (iso, extra = {}) => ({ now: new Date(iso), isPro: false, isAdmin: false, sponsors: [signed], ...extra });

test("Manila day rolls over at midnight Manila, not UTC", () => {
  assert.equal(manilaDay(new Date("2027-01-04T15:59:00Z")), "2027-01-04");
  assert.equal(manilaDay(new Date("2027-01-04T16:00:00Z")), "2027-01-05");
});

test("runs from the first day to the last, inclusive", () => {
  assert.equal(isRunning(signed, new Date("2027-01-04T15:00:00Z")), false);
  assert.equal(isRunning(signed, new Date("2027-01-05T01:00:00Z")), true);
  assert.equal(isRunning(signed, new Date("2027-02-01T15:00:00Z")), true);
  assert.equal(isRunning(signed, new Date("2027-02-01T16:00:00Z")), false);
  assert.equal(isRunning({ startsOn: null, endsOn: null }, new Date()), false);
});

test("shows on chicken breast meals while running", () => {
  const m = findSponsor("ready_made", breast, opts("2027-01-10T04:00:00Z"));
  assert.equal(m?.sponsor.id, "macro-eats-manila");
  assert.equal(m?.preview, false);
  assert.equal(findSponsor("ready_made", [{ name: "Thigh", displayName: "Chicken breast fillet", qty: "1", type: "main" }], opts("2027-01-10T04:00:00Z"))?.preview, false);
});

test("not on meals it doesn't fit", () => {
  assert.equal(findSponsor("ready_made", thigh, opts("2027-01-10T04:00:00Z")), null);
  assert.equal(findSponsor("ready_made", [], opts("2027-01-10T04:00:00Z")), null);
  assert.equal(findSponsor("ready_made", undefined, opts("2027-01-10T04:00:00Z")), null);
});

test("never for Pro, even admins", () => {
  assert.equal(findSponsor("ready_made", breast, opts("2027-01-10T04:00:00Z", { isPro: true, isAdmin: true })), null);
});

test("unsigned or ended: admins get a preview, everyone else nothing", () => {
  const unsigned = { ...base };
  assert.equal(findSponsor("ready_made", breast, opts("2027-01-10T04:00:00Z", { sponsors: [unsigned] })), null);
  assert.equal(findSponsor("ready_made", breast, opts("2027-01-10T04:00:00Z", { sponsors: [unsigned], isAdmin: true }))?.preview, true);
  assert.equal(findSponsor("ready_made", breast, opts("2027-03-01T04:00:00Z")), null);
  assert.equal(findSponsor("ready_made", breast, opts("2027-03-01T04:00:00Z", { isAdmin: true }))?.preview, true);
});

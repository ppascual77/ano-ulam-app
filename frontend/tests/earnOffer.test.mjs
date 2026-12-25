// Who is offered free Pro, what leads, and when Home's splash and card show.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";

// proContent requires its press logos (Metro's require): any number will do.
globalThis.require = () => 0;
const { earnOffer, leadChoice, splashCopy, homeCardCopy, splashDue, homeCardDue, limitBody } = await import("@/frontend/core/pro/earnOffer");
const { useSeenIntrosStore } = await import("@/frontend/core/preferences/store/useSeenIntrosStore");
const { _account, _setAccount } = await import("@/api/auth");
const { default: AsyncStorage } = await import("@react-native-async-storage/async-storage");

const progress = (recipe, post) => ({ approvedRecipes: recipe ? 1 : 0, hasPhotoPost: post });
const offerFor = (recipe, post, recipePending = false) => earnOffer({ signedIn: true, paysForPro: false, progress: progress(recipe, post), recipePending });
const guest = earnOffer({ signedIn: false, paysForPro: false, progress: undefined, recipePending: false });

test("nothing earned: 14 days, the food post leads", () => {
  const offer = offerFor(false, false);
  assert.deepEqual(offer, { guest: false, post: true, recipe: "open", days: 14 });
  assert.equal(leadChoice(offer), "post");
  assert.equal(splashCopy(offer).pill, "Up to 14 days of Pro, free");
  assert.equal(splashCopy(offer).button, "Share a food post");
  assert.equal(homeCardCopy(offer).title, "Earn up to 14 days of Pro");
});

test("only the recipe left: 7 days, the recipe leads", () => {
  const offer = offerFor(false, true);
  assert.equal(offer.days, 7);
  assert.equal(leadChoice(offer), "recipe");
  assert.deepEqual(splashCopy(offer), {
    pill: "7 days of Pro, free",
    title: "Your recipe can earn you Pro",
    body: "7 days of Pro once your recipe is approved.",
    button: "Add a recipe",
  });
  assert.equal(homeCardCopy(offer).title, "Earn 7 days of Pro");
  assert.equal(homeCardCopy(offer).body, "Share your first recipe.");
});

test("only the food post left: 7 days", () => {
  const offer = offerFor(true, false);
  assert.deepEqual(offer, { guest: false, post: true, recipe: "done", days: 7 });
  assert.equal(splashCopy(offer).title, "Your ulam can earn you Pro");
});

test("a recipe in review: said so, and never asked for again", () => {
  assert.equal(leadChoice(offerFor(false, true, true)), null, "nothing to do but wait");
  assert.equal(offerFor(false, true, true).recipe, "in_review");
  assert.equal(leadChoice(offerFor(false, false, true)), "post", "the post is still open");
  assert.equal(offerFor(true, false, true).recipe, "done", "a second recipe earns nothing");
});

test("no offer: both earned, a paying subscriber, or not loaded yet", () => {
  assert.equal(offerFor(true, true), null);
  assert.equal(earnOffer({ signedIn: true, paysForPro: true, progress: progress(false, false), recipePending: false }), null);
  assert.equal(earnOffer({ signedIn: false, paysForPro: true, progress: undefined, recipePending: false }), null);
  assert.equal(earnOffer({ signedIn: true, paysForPro: false, progress: undefined, recipePending: false }), null);
});

test("guests can earn everything", () => {
  assert.deepEqual(guest, { guest: true, post: true, recipe: "open", days: 14 });
});

const moment = { offer: guest, proKnown: true, isPro: false, seenLoaded: true, splashSeen: false };

test("splash: once, not on a first visit, not on Pro, not before Pro is known", () => {
  assert.equal(splashDue({ ...moment, returning: true }), true);
  assert.equal(splashDue({ ...moment, returning: false }), false, "just finished onboarding");
  assert.equal(splashDue({ ...moment, returning: true, splashSeen: true }), false);
  assert.equal(splashDue({ ...moment, returning: true, isPro: true }), false);
  assert.equal(splashDue({ ...moment, returning: true, proKnown: false }), false);
  assert.equal(splashDue({ ...moment, returning: true, seenLoaded: false }), false);
  assert.equal(splashDue({ ...moment, returning: true, offer: offerFor(true, true) }), false);
  assert.equal(splashDue({ ...moment, returning: true, offer: offerFor(false, true, true) }), false, "recipe in review");
});

test("Home card: only after the splash, until put away", () => {
  assert.equal(homeCardDue({ ...moment, cardSeen: false }), false, "splash first");
  assert.equal(homeCardDue({ ...moment, splashSeen: true, cardSeen: false }), true);
  assert.equal(homeCardDue({ ...moment, splashSeen: true, cardSeen: true }), false);
  assert.equal(homeCardDue({ ...moment, splashSeen: true, cardSeen: false, isPro: true }), false);
});

test("limit sheet wording: signing in is only pitched when it gives more", () => {
  assert.equal(
    limitBody({ guest: true, limit: 3, freeLimit: 10, what: "searches" }),
    "Guests get 3 searches a day. Sign in free for 10, or go Pro for no limit.",
  );
  assert.match(limitBody({ guest: true, limit: 3, freeLimit: 3, what: "budget suggestions" }), /^Guests get 3 budget suggestions a day, and they reset/);
  assert.match(limitBody({ guest: false, limit: 10, freeLimit: 10, what: "searches" }), /^Free accounts get 10 searches a day/);
});

test("Replay page intros keeps the splash and card put away, phone and account", async () => {
  AsyncStorage._clear();
  _setAccount(["earn-pro-splash"]);
  const store = useSeenIntrosStore.getState();
  await store.load();
  await store.syncAccount("user");
  assert.equal(useSeenIntrosStore.getState().seen.has("earn-pro-splash"), true, "seen on another phone");
  for (const id of ["browse", "discover", "earn-pro-card"]) store.markSeen(id);
  store.reset();
  assert.deepEqual([...useSeenIntrosStore.getState().seen].sort(), ["earn-pro-card", "earn-pro-splash"]);
  assert.deepEqual(_account().sort(), ["earn-pro-card", "earn-pro-splash"]);
  assert.deepEqual(JSON.parse(await AsyncStorage.getItem("anoulam.seenIntros")).sort(), ["earn-pro-card", "earn-pro-splash"]);
});

// The scan-ref edge function's checks: which photos it reads, and what it
// lets through of the model's answer. Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAX_BASE64, jpegSize, photoProblem, readItems, systemPrompt } from "@/supabase/functions/scan-ref/logic";

const CATALOG = ["Tomato, raw", "tomato", "Chicken egg, raw", "eggs", "Mango, ripe, raw"];
const answer = (...items) => JSON.stringify({ items });
const item = (name, catalog = [], sure = true, seen = "") => ({ seen, name, sure, catalog });
// The start of a JPEG of this size, enough for its header to be read.
const jpeg = (width, height) =>
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, 3, 0, 0, 0]).toString("base64");

test("a real photo's size is read from its header", () => {
  assert.deepEqual(jpegSize(readFileSync("assets/scan/open-ref.jpg")), { width: 905, height: 948 });
});

test("only a JPEG of the size the app sends is read", () => {
  assert.equal(photoProblem(jpeg(1200, 1600)), null);
  assert.equal(photoProblem(jpeg(3024, 4032)), "Photo too big");
  assert.equal(photoProblem("A".repeat(MAX_BASE64 + 4)), "Photo too big");
  assert.equal(photoProblem(Buffer.from("<svg/>").toString("base64")), "Not a JPEG");
  assert.equal(photoProblem("not base64!"), "Not a photo");
  for (const none of [undefined, "", 5, { a: 1 }]) assert.equal(photoProblem(none), "No photo");
});

test("only real catalog names come back, spelled as the catalog does", () => {
  const [tomatoes] = readItems(answer(item("tomatoes", ["TOMATO, RAW", "Tomatillo", "tomato"])), CATALOG);
  assert.deepEqual(tomatoes, { name: "Tomatoes", seen: "", sure: true, catalog: ["Tomato, raw", "tomato"] });
});

test("the same food twice is one item, sure if either was", () => {
  const items = readItems(answer(item("Eggs", ["eggs"], false), item("eggs", ["Chicken egg, raw"])), CATALOG);
  assert.deepEqual(items, [{ name: "Eggs", seen: "", sure: true, catalog: ["eggs", "Chicken egg, raw"] }]);
});

test("odd answers: long names cut, junk dropped, no food is an empty list", () => {
  const items = readItems(answer(item("Jam <b>\n" + "x".repeat(99)), item("123"), { sure: true }, null, item("Mango", "Mango, ripe, raw")), CATALOG);
  assert.equal(items.length, 2);
  assert.ok(items[0].name.length <= 40 && !/[<>\n]/.test(items[0].name));
  assert.deepEqual(items[1], { name: "Mango", seen: "", sure: true, catalog: [] });
  assert.deepEqual(readItems(answer(), CATALOG), []);
  assert.throws(() => readItems('{"food":[]}', CATALOG));
  assert.throws(() => readItems("sorry", CATALOG));
  assert.equal(readItems(answer(...Array.from({ length: 99 }, (_, i) => item(`Food ${i}`))), CATALOG).length, 40);
});

test("food it can't name comes back described, a few at most, after the named ones", () => {
  const tub = item("", [], false, "clear tub, brown food <b>");
  const items = readItems(answer(tub, item("Leftovers", [], true, "foil"), item("Unknown food", [], false), item("Cake", [], false, "dome"), ...Array(9).fill(tub)), CATALOG);
  assert.deepEqual(items[0], { name: "Cake", seen: "Dome", sure: false, catalog: [] });
  assert.deepEqual(items[1], { name: "", seen: "Clear tub, brown food b", sure: false, catalog: [] });
  assert.equal(items.length, 5);
  // Nothing named at all: no food found, so the scan is given back.
  assert.deepEqual(readItems(answer(tub), CATALOG), []);
});

test("the prompt is the same whatever order the catalog comes in", () => {
  assert.equal(systemPrompt(CATALOG), systemPrompt([...CATALOG].reverse()));
});

// The post composer's recipe picker.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { searchRecipes } from "@/frontend/core/posts/utils/recipeSearch";

const recipes = ["Adobong Pusit", "Chicken Adobo", "Ginataang Bilo-Bilo", "Jalapeño Poppers", "Pork Adobo"].map((name) => ({ name }));
const found = (query) => searchRecipes(recipes, query).map((r) => r.name);

test("finds by any word's start, names starting with it first", () => {
  assert.deepEqual(found("ado"), ["Adobong Pusit", "Chicken Adobo", "Pork Adobo"]);
  assert.deepEqual(found("adobo pork"), ["Pork Adobo"]);
  assert.deepEqual(found("bilo"), ["Ginataang Bilo-Bilo"]);
});

test("accents and case don't matter", () => {
  assert.deepEqual(found("JALAPENO"), ["Jalapeño Poppers"]);
  assert.deepEqual(found("jalapeño"), ["Jalapeño Poppers"]);
});

test("nothing typed, or nothing like it, finds nothing", () => {
  assert.deepEqual(found("  "), []);
  assert.deepEqual(found("lechon"), []);
});

// Food post places: the search list and the Maps link.
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { OUR_PLACES } from "@/supabase/functions/search-places/ourPlaces";
import { expandQuery, matchOurPlaces, toPlaces } from "@/supabase/functions/search-places/places";
import { mapsUrl } from "@/frontend/core/posts/utils/mapsUrl";

const feature = (properties) => ({
  properties: { place_id: "1", category: "catering.restaurant", name: "Manam", lat: 14.55, lon: 121.05, ...properties },
});

test("a place reads as street, neighborhood and city", () => {
  const [place] = toPlaces([feature({ street: "27th Street", suburb: "Bonifacio Global City", district: "Taguig District 2", city: "Taguig" })]);
  assert.deepEqual(place, { id: "1", name: "Manam", area: "27th Street, Bonifacio Global City, Taguig", lat: 14.55, lng: 121.05, kind: "food" });
  assert.equal(toPlaces([feature({ suburb: "Manila", city: "Manila" })])[0].area, "Manila");
  assert.equal(toPlaces([feature({})])[0].area, null);
});

test("only places to eat, each with its kind", () => {
  const kinds = ["catering.fast_food", "catering.cafe", "commercial.marketplace", "commercial.elektronics", "healthcare.pharmacy"].map(
    (category, i) => feature({ category, place_id: `${i}`, name: `P${i}` }),
  );
  assert.deepEqual(toPlaces(kinds).map((p) => p.kind), ["food", "cafe", "shop"]);
});

test("unnamed, unplaced and repeated results are left out", () => {
  const spot = { street: "9th Avenue", city: "Taguig" };
  const list = toPlaces([
    feature(spot),
    feature({ ...spot, name: "manam", place_id: "2" }),
    feature({ name: undefined }),
    feature({ name: "Nowhere", lat: undefined }),
    {},
  ]);
  assert.deepEqual(list.map((p) => p.id), ["1"]);
});

test("names stay within the database's limit, and the list stays short", () => {
  assert.equal(toPlaces([feature({ name: "x".repeat(200) })])[0].name.length, 80);
  assert.equal(toPlaces(Array.from({ length: 15 }, (_, i) => feature({ name: `P${i}`, place_id: `${i}` }))).length, 8);
});

test("BGC and QC are searched by their city", () => {
  assert.equal(expandQuery(" Manam BGC "), "Manam Taguig");
  assert.equal(expandQuery("Dampa qc"), "Dampa Quezon City");
  assert.equal(expandQuery("Jollibee"), "Jollibee");
});

test("Maps opens by name, safely encoded", () => {
  const place = { name: "Tita's & Co", area: "9th Avenue, Taguig", lat: 14.55, lng: 121.05 };
  assert.equal(mapsUrl(place, "android"), "https://www.google.com/maps/search/?api=1&query=Tita's%20%26%20Co%2C%209th%20Avenue%2C%20Taguig");
  assert.equal(mapsUrl(place, "ios"), "https://maps.apple.com/?q=Tita's%20%26%20Co&sll=14.55,121.05");
  assert.equal(mapsUrl({ name: "Aling Nena", area: null, lat: null, lng: null }, "ios"), "https://maps.apple.com/?q=Aling%20Nena");
});

test("our own places match by name, with or without their area", () => {
  const found = (query) => matchOurPlaces(query, OUR_PLACES).map((p) => p.name);
  for (const query of ["bram", "Bramble", "bramble, davao", "Bramble Davao City"]) assert.deepEqual(found(query), ["Bramble"], query);
  for (const query of ["Davao", "Bramble Cebu", "Jollibee", "", "  "]) assert.deepEqual(found(query), [], query);
});

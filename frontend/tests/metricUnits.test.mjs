// Recipe text in metric (frontend/core/meals/utils/metricUnits.ts).
// Run: npm run test:unit
import test from "node:test";
import assert from "node:assert/strict";
import { metricStep, toMetric } from "@/frontend/core/meals/utils/metricUnits";

test("pounds and ounces become grams, rounded like a cook writes them", () => {
  assert.equal(toMetric("2 lbs"), "900 g");
  assert.equal(toMetric("1 pound"), "450 g");
  assert.equal(toMetric("½ lb."), "225 g");
  assert.equal(toMetric("1/4 lb"), "115 g");
  assert.equal(toMetric("1 1/2 pounds"), "675 g");
  assert.equal(toMetric("1 ½ lbs"), "675 g");
  assert.equal(toMetric("8 oz"), "225 g");
  assert.equal(toMetric("1½ ounces"), "45 g");
  assert.equal(toMetric("1 ounce"), "30 g");
});

test("a kilo and up reads in kg", () => {
  assert.equal(toMetric("3 pounds"), "1.4 kg");
  assert.equal(toMetric("2 1/2 lbs"), "1.1 kg");
  assert.equal(toMetric("2 (about 3 to 4 pounds each)"), "2 (about 1.4 to 1.8 kg each)");
});

test("the rest of the line stays as written, inches included", () => {
  assert.equal(toMetric("2 lbs, cut into 2-inch cubes"), "900 g, cut into 2-inch cubes");
  assert.equal(toMetric("4 ounces (minced, optional)"), "115 g (minced, optional)");
});

test("cans, packs and sizes inside brackets", () => {
  assert.equal(toMetric("1 can (14.5 ounces)"), "1 can (410 g)");
  assert.equal(toMetric("3 cans (5.5 ounces each)"), "3 cans (155 g each)");
  assert.equal(toMetric("1 14 oz. can"), "1 can (400 g)");
  assert.equal(toMetric("4 (about 8-ounce)"), "4 (about 225 g)");
  assert.equal(toMetric("1 cup (about 4 1/2 ounces)"), "1 cup (about 130 g)");
});

test("already metric: the imperial echo goes", () => {
  assert.equal(toMetric("50g / 1.5 oz"), "50g");
});

test("quarts and pints become litres and millilitres", () => {
  assert.equal(toMetric("1 quart"), "950 ml");
  assert.equal(toMetric("2 quarts"), "1.9 L");
  assert.equal(toMetric("1 pint"), "475 ml");
  assert.equal(toMetric("4 fl oz"), "120 ml");
});

test("left alone: metric, cups and spoons, inches, and words that only look like units", () => {
  for (const text of ["500 g", "1 kg pork belly", "2 cups", "1 tbsp soy sauce", "1/2 tsp", "2-inch pieces", "1 cup ozone-free water", "3 pieces", ""]) {
    assert.equal(toMetric(text), text);
  }
});

test("steps: °C only, however the temperature was written", () => {
  assert.equal(metricStep("Heat the oven to 375°F (190°C)."), "Heat the oven to 190°C.");
  assert.equal(metricStep("Heat your oven to 200°C (400°F)."), "Heat your oven to 200°C.");
  assert.equal(metricStep("reads 135 to 140°F (57 to 60°C) on a thermometer"), "reads 57 to 60°C on a thermometer");
  assert.equal(metricStep("Heat oil to 350°F."), "Heat oil to 175°C.");
  assert.equal(metricStep("Add 1 pound dried elbow macaroni"), "Add 450 g dried elbow macaroni");
  assert.equal(metricStep("Pour oil into a pan about 2 inches deep"), "Pour oil into a pan about 2 inches deep");
});

// Every imperial line and step in the catalog when this was written: none
// keeps a pound, ounce, quart, pint, gallon or °F, and inches stay.
const CATALOG_LINES = [
  "0.5 lbs",
  "1 1/2 pounds",
  "1 1/2 quarts",
  "1 14 oz. can",
  "1 can (11.5 ounces)",
  "1 can (13.5 ounces)",
  "1 can (14.5 ounces)",
  "1 can (6 ounces), drained",
  "1 can (8 ounces)",
  "1 cup (about 4 1/2 ounces)",
  "1 cup (about 6 ounces)",
  "1 lb",
  "1 lb, cut into serving pieces",
  "1 lb.",
  "1 lbs",
  "1 ounce",
  "1 package (1 ounce)",
  "1 pound",
  "1 quart",
  "1 ½ lbs",
  "1.5 lbs",
  "1/2 lb",
  "1/2 lb.",
  "1/2 lbs.",
  "1/2 pound",
  "1/2 pound, cut into 1-inch cubes",
  "1/2 pound, cut into thin strips",
  "1/4 lb",
  "1/4 lbs",
  "1/4 pound, cut into thin strips",
  "10 ounces",
  "11 ounces",
  "14 ounces",
  "15 ounces",
  "1½ ounces",
  "2 (about 3 to 4 pounds each)",
  "2 1/2 lbs",
  "2 cups (about 8 ounces)",
  "2 lbs",
  "2 lbs, cut into 2-inch cubes",
  "2 lbs.",
  "2 ounces",
  "2 pounds",
  "2 pounds, cut into 1-inch cubes",
  "2 quarts",
  "3 cans (5.5 ounces each)",
  "3 lbs",
  "3 ounces",
  "3 pounds",
  "3.5 oz",
  "3/4 lb.",
  "4 (6 oz)",
  "4 (about 8-ounce)",
  "4 ounces",
  "4 ounces (minced, optional)",
  "5 ounces (thinly sliced)",
  "50g / 1.5 oz",
  "6 ounces",
  "8 ounces",
  "8 oz",
  "½ lb",
  "½ lb."
];
const CATALOG_STEPS = [
  "Bake for 20 to 27 minutes, until the meat feels firm, looks opaque all the way through and reads 135 to 140°F (57 to 60°C) on a thermometer.",
  "Fill a large pot with water, add salt, and bring to a boil. Add 1 pound dried elbow macaroni and cook according to the package until the pasta is al dente. Drain the macaroni, rinse under cold water to stop the cooking and cool it, then drain thoroughly.",
  "Grill for 30 to 40 minutes, flipping once or twice and brushing often with the first portion of atsuete oil. It's done when the thickest part reaches 165°F (74°C), not touching the bone, or the juices run clear when pierced.",
  "Heat the oven to 375°F (190°C).",
  "Heat your oven to 200°C (400°F).",
  "Heat your oven to 425°F (220°C). Pour about 3/4 cup of water into a 9x13-inch baking dish, just enough to coat the base.",
  "Pour oil into a pan about 2 inches deep and heat to 350°F (175°C). Fry the rolls a few at a time with the sealed side down first, turning, for 2 to 3 minutes per side until golden and crunchy.",
  "Rinse the young tamarind, put it in a pot with the 2 quarts of water, and boil for about 40 minutes until the pods are very soft."
];
const IMPERIAL_LEFT = /\b(lbs?|pounds?|oz|ounces?|quarts?|qts?|pints?|gallons?)\b|°\s*F\b/i;

test("the catalog's imperial lines all convert", () => {
  for (const line of CATALOG_LINES) {
    const out = toMetric(line);
    assert.ok(!IMPERIAL_LEFT.test(out), `still imperial: "${line}" -> "${out}"`);
    if (/inch/i.test(line)) assert.ok(/inch/i.test(out), `inches lost: "${line}"`);
  }
});

test("the catalog's imperial steps all convert", () => {
  for (const step of CATALOG_STEPS) {
    const out = metricStep(step);
    assert.ok(!IMPERIAL_LEFT.test(out), `still imperial: "${out}"`);
    if (/inch/i.test(step)) assert.ok(/inch/i.test(out), "inches lost");
  }
});

// MOCK: stands in for the vision API. One sample photo, what a scan of it
// "finds", and a saved pantry for someone who has none yet. Everything after
// this file (matching, plan, grocery list) runs on the real catalog.

export const SAMPLE_PHOTO = require("@/assets/scan/sample-ref.jpg");
/** The sample photo's size; boxes below are in its pixels. */
export const PHOTO_SIZE = { width: 684, height: 940 };

export type Box = { x: number; y: number; w: number; h: number };

export type Detection = {
  key: string;
  label: string;
  box: Box;
  /** Low confidence: marked "Not sure" for the user to check. */
  unsure?: boolean;
  /** Its label lines up with the box's right edge, clear of a neighbor's. */
  labelRight?: boolean;
  /** Catalog names this counts as. The catalog has a few twins ("eggs" and
   *  "Chicken egg, raw") and recipes use either, so one found item covers all. */
  names: string[];
};

export const SAMPLE_DETECTIONS: Detection[] = [
  { key: "eggs", label: "Eggs", box: { x: 38, y: 174, w: 248, h: 110 }, names: ["Chicken egg, raw", "eggs"] },
  { key: "chicken", label: "Chicken", box: { x: 324, y: 194, w: 302, h: 100 }, names: ["Chicken"] },
  { key: "tomatoes", label: "Tomatoes", box: { x: 42, y: 474, w: 200, h: 110 }, names: ["Tomato, raw", "tomato", "tomatoes"] },
  { key: "onions", label: "Onions", box: { x: 246, y: 504, w: 130, h: 80 }, names: ["Onion, red, raw", "Onion, white, raw", "Onion"] },
  { key: "eggplant", label: "Eggplant", box: { x: 402, y: 498, w: 236, h: 96 }, labelRight: true, names: ["Eggplant, raw"] },
  { key: "kangkong", label: "Kangkong", box: { x: 10, y: 668, w: 408, h: 124 }, names: ["Water spinach, raw"] },
  { key: "sayote", label: "Sayote", box: { x: 524, y: 674, w: 106, h: 114 }, unsure: true, labelRight: true, names: ["Chayote, raw"] },
  { key: "tofu", label: "Tofu", box: { x: 152, y: 794, w: 164, h: 114 }, unsure: true, names: ["Tofu, firm"] },
  { key: "ginger", label: "Ginger", box: { x: 422, y: 858, w: 124, h: 66 }, names: ["Ginger, raw"] },
];

/** With an empty pantry: the basics most kitchens have, taken as given and
 *  shown on the check screen to take out (a photo can't see the cooking oil). */
export const SAMPLE_PANTRY: { label: string; names: string[] }[] = [
  { label: "Rice", names: ["White rice, raw", "Rice, white, raw", "White rice, cooked"] },
  { label: "Garlic", names: ["Garlic", "Garlic, raw"] },
  { label: "Soy sauce", names: ["Soy sauce"] },
  { label: "Vinegar", names: ["Vinegar, white"] },
  { label: "Fish sauce", names: ["Fish sauce"] },
  { label: "Oyster sauce", names: ["Oyster sauce"] },
  { label: "Cooking oil", names: ["Cooking oil"] },
  { label: "Salt", names: ["Salt"] },
  { label: "Pepper", names: ["Black pepper, ground", "Black peppercorns, whole", "cracked peppercorn"] },
  { label: "Sugar", names: ["Sugar, white", "Sugar, brown"] },
  { label: "Bay leaf", names: ["Bay leaf"] },
  { label: "Broth cubes", names: ["Chicken broth cubes", "Pork broth cubes"] },
];

/** One-tap adds ("Quick add"): what a ref often holds, first ones first. */
export const MISSED_SUGGESTIONS = [
  "Moringa leaves, raw",
  "Squash, raw",
  "Ground pork, raw",
  "Potato, raw",
  "Carrot, raw",
  "Cabbage, raw",
  "Pork belly, raw",
  "Milkfish, raw",
  "Shrimp, raw",
  "Hotdog",
  "String beans, raw",
  "Bitter gourd, raw",
  "Okra, raw",
  "Bok choy, raw",
  "Calamansi, raw",
  "Butter",
];

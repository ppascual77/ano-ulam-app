// MOCK: stands in for the vision API. One sample photo, what a scan of it
// "finds", and a saved pantry for someone who has none yet. Everything after
// this file (matching, plan, grocery list) runs on the real catalog.

export const SAMPLE_PHOTO = require("@/assets/scan/open-ref.jpg");
/** The sample photo's size; boxes below are in its pixels. */
export const PHOTO_SIZE = { width: 905, height: 948 };

export type Box = { x: number; y: number; w: number; h: number };

export type Detection = {
  key: string;
  label: string;
  box: Box;
  /** Low confidence: marked "Not sure" for the user to check. */
  unsure?: boolean;
  /** The middle of its label: on or by the item, clear of the others. */
  tag: { x: number; y: number };
  /** Catalog names this counts as. The catalog has a few twins ("eggs" and
   *  "Chicken egg, raw") and recipes use either, so one found item covers all. */
  names: string[];
};

export const SAMPLE_DETECTIONS: Detection[] = [
  { key: "strawberries", label: "Strawberries", box: { x: 108, y: 298, w: 200, h: 128 }, tag: { x: 215, y: 270 }, names: ["Strawberry, raw"] },
  { key: "rice", label: "Cooked rice", box: { x: 318, y: 326, w: 272, h: 100 }, tag: { x: 454, y: 385 }, names: ["White rice, cooked"] },
  { key: "tomato-sauce", label: "Tomato sauce", box: { x: 688, y: 238, w: 120, h: 188 }, tag: { x: 655, y: 190 }, unsure: true, names: ["Tomato sauce"] },
  { key: "eggs", label: "Eggs", box: { x: 104, y: 554, w: 252, h: 106 }, tag: { x: 230, y: 600 }, names: ["Chicken egg, raw", "eggs"] },
  { key: "lettuce", label: "Lettuce", box: { x: 318, y: 446, w: 280, h: 212 }, tag: { x: 458, y: 500 }, names: ["Lettuce, raw"] },
  { key: "mango", label: "Mango", box: { x: 604, y: 538, w: 206, h: 122 }, tag: { x: 707, y: 600 }, unsure: true, names: ["Mango, ripe, raw", "Ripe mango"] },
  { key: "tomatoes", label: "Tomatoes", box: { x: 102, y: 760, w: 168, h: 108 }, tag: { x: 185, y: 820 }, names: ["Tomato, raw", "tomato", "tomatoes"] },
  { key: "sitaw", label: "Sitaw", box: { x: 212, y: 736, w: 220, h: 132 }, tag: { x: 300, y: 735 }, names: ["String beans, raw", "Green beans, raw"] },
  { key: "garlic", label: "Garlic", box: { x: 328, y: 792, w: 118, h: 80 }, tag: { x: 400, y: 895 }, names: ["Garlic", "Garlic, raw"] },
  { key: "onions", label: "Onions", box: { x: 422, y: 776, w: 102, h: 92 }, tag: { x: 490, y: 800 }, names: ["Onion, red, raw", "Onion, white, raw", "Onion"] },
  { key: "chicken", label: "Chicken", box: { x: 518, y: 718, w: 288, h: 148 }, tag: { x: 690, y: 720 }, names: ["Chicken"] },
];

/** With an empty pantry: the basics most kitchens have, taken as given and
 *  shown on the check screen to take out (a photo can't see the cooking oil). */
export const SAMPLE_PANTRY: { label: string; names: string[] }[] = [
  { label: "Rice", names: ["White rice, raw", "Rice, white, raw"] },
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
  "Eggplant, raw",
  "Bitter gourd, raw",
  "Okra, raw",
  "Bok choy, raw",
  "Calamansi, raw",
  "Butter",
];

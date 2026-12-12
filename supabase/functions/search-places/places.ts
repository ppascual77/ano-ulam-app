// Turns Geoapify's map results into the composer's place list. Pure (no Deno),
// so frontend/tests/places.test.mjs can run it.

export type PlaceKind = "food" | "cafe" | "shop";
export type PlaceResult = { id: string; name: string; area: string | null; lat: number | null; lng: number | null; kind: PlaceKind };

export type MapFeature = { properties?: Record<string, unknown> };

const MAX_RESULTS = 8;
// The database's own limits (20261212000000_post_place.sql).
const MAX_NAME = 80;
const MAX_AREA = 120;

// What people type that the map doesn't know by that name.
const ALIASES: [RegExp, string][] = [
  [/\bbgc\b|\bbonifacio global city\b/gi, "Taguig"],
  [/\bqc\b/gi, "Quezon City"],
];

export const expandQuery = (query: string) =>
  ALIASES.reduce((q, [pattern, name]) => q.replace(pattern, name), query.trim());

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

// "27th Street, Bonifacio Global City, Taguig": the street, the
// neighborhood, then the city or province.
function areaOf(p: Record<string, unknown>): string | null {
  const town = text(p.city) || text(p.county) || text(p.state);
  const parts = [text(p.street), text(p.suburb), town].filter((part, i, all) => part && all.indexOf(part) === i);
  return parts.join(", ").slice(0, MAX_AREA).trim() || null;
}

// What a place is, from its Geoapify category ("catering.restaurant"), or
// null for one nobody eats at (a bank, an electronics store).
function kindOf(category: string): PlaceKind | null {
  if (category.startsWith("catering.cafe")) return "cafe";
  if (category.startsWith("catering") || category.startsWith("accommodation.hotel")) return "food";
  return /^commercial\.(food_and_drink|supermarket|convenience|marketplace|shopping_mall|department_store)/.test(category)
    ? "shop"
    : null;
}

const wordsOf = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Which of our own places (ourPlaces.ts) a search means: every typed word
 *  starts a word of its name or area, at least one of them in its name
 *  ("bram", "Bramble Davao", but not "Davao" alone). */
export function matchOurPlaces(query: string, places: PlaceResult[]): PlaceResult[] {
  const typed = wordsOf(query);
  return places.filter((place) => {
    const name = wordsOf(place.name);
    const all = [...name, ...wordsOf(place.area ?? "")];
    const starts = (words: string[], t: string) => words.some((word) => word.startsWith(t));
    return typed.every((t) => starts(all, t)) && typed.some((t) => starts(name, t));
  });
}

/** The list to show: named places to eat only, the same place listed once. */
export function toPlaces(features: MapFeature[]): PlaceResult[] {
  const seen = new Set<string>();
  const places: PlaceResult[] = [];
  for (const { properties: p } of features) {
    if (!p) continue;
    const { lat, lon: lng } = p;
    const name = text(p.name).slice(0, MAX_NAME).trim();
    const kind = kindOf(text(p.category));
    if (!name || !kind || typeof lat !== "number" || typeof lng !== "number") continue;
    const area = areaOf(p);
    const key = `${name}|${area}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    places.push({ id: text(p.place_id) || key, name, area, lat, lng, kind });
    if (places.length === MAX_RESULTS) break;
  }
  return places;
}

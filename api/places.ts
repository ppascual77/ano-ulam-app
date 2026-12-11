import { invokeEdgeFunction } from "@/lib/supabase";

// Place search for the post composer, through the `search-places` edge
// function (OpenStreetMap data). Signed-in only, like the Community feed.

/** What the place is, for its icon in the list. */
export type PlaceKind = "food" | "cafe" | "shop";

export type PlaceResult = {
  id: string;
  name: string;
  /** "9th Avenue, Taguig", or null when the map doesn't say. */
  area: string | null;
  /** Null for a place we added by hand without its spot. */
  lat: number | null;
  lng: number | null;
  kind: PlaceKind;
};

/** Shortest text worth searching. */
export const MIN_PLACE_QUERY = 2;
/** Longest place name a post can have (the database's limit too). */
export const MAX_PLACE_NAME = 80;

export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const { places } = await invokeEdgeFunction<{ places: PlaceResult[] }>("search-places", { query: query.trim() });
  return places;
}

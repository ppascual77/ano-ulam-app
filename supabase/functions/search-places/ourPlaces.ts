import type { PlaceResult } from "./places.ts";

// Places we add by hand because the map doesn't have them. They're listed
// first when they match. To add one, copy a line (a new id, the name people
// know it by, "street, neighborhood, city") and deploy the function. Without
// lat/lng (null), Maps finds it by its name and area.
export const OUR_PLACES: PlaceResult[] = [
  { id: "our-bramble-davao", name: "Bramble", area: "P. Pelayo Street, Poblacion District, Davao City", lat: null, lng: null, kind: "cafe" },
];

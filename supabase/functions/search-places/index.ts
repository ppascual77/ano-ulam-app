// Place search for the post composer (PlacePicker): places to eat in the
// Philippines, from Geoapify (OpenStreetMap data). Goes through here so the
// key stays a server secret and the provider can change without an app
// update; only the typed words reach it, never who typed them. Signed-in
// users only.
//
// POST { query: string } -> { places: PlaceResult[] }
//
// Secret: GEOAPIFY_API_KEY (supabase secrets set GEOAPIFY_API_KEY=...).
import { requireUser } from "../_shared/requireUser.ts";
import { OUR_PLACES } from "./ourPlaces.ts";
import { expandQuery, matchOurPlaces, toPlaces, type MapFeature } from "./places.ts";

const GEOAPIFY_API_KEY = Deno.env.get("GEOAPIFY_API_KEY");
const MIN_QUERY = 2;
const MAX_QUERY = 80;
// A failed or slow try gets a second one.
const TIMEOUTS_MS = [5000, 6000];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const denied = await requireUser(req);
  if (denied) return denied;
  if (!GEOAPIFY_API_KEY) return json({ error: "GEOAPIFY_API_KEY not configured" }, 500);

  let body: { query?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "send JSON" }, 400);
  }
  const query = typeof body?.query === "string" ? body.query.trim().slice(0, MAX_QUERY) : "";
  if (query.length < MIN_QUERY) return json({ places: [] });

  const ours = matchOurPlaces(query, OUR_PLACES);

  const params = new URLSearchParams({
    text: expandQuery(query),
    type: "amenity",
    filter: "countrycode:ph",
    // Of same-named branches, Metro Manila's first.
    bias: "proximity:121.03,14.58",
    lang: "en",
    limit: "20",
    apiKey: GEOAPIFY_API_KEY,
  });

  let problem = "";
  for (const timeout of TIMEOUTS_MS) {
    try {
      const res = await fetch(`https://api.geoapify.com/v1/geocode/autocomplete?${params}`, {
        signal: AbortSignal.timeout(timeout),
      });
      if (res.ok) {
        const data = (await res.json()) as { features?: MapFeature[] };
        return json({ places: [...ours, ...toPlaces(data.features ?? [])] });
      }
      problem = `map service answered ${res.status}`;
      await res.body?.cancel();
      // A bad request or key, or over quota: asking again won't help.
      if (res.status < 500) break;
    } catch (err) {
      // Only the error's name: its message has the address, key included.
      problem = err instanceof Error ? err.name : "unknown error";
    }
  }
  console.error("search-places:", problem);
  if (ours.length > 0) return json({ places: ours });
  return json({ error: `Place search failed (${problem})` }, 502);
});

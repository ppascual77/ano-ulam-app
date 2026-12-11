// Generates an appetizing product photo for a meal, for EditMealScreen's
// "Generate with AI" option next to the existing manual photo picker.
//
// If a reference photo is given (a meal's `reference_image_url`, the
// original recipe photo captured at import time in import-meal-from-url),
// this deliberately does NOT feed it into an image-edit/img2img call — that
// would produce a close derivative of the actual pixels, which is exactly
// the "copied" outcome the admin asked to avoid. Instead: a vision-capable
// chat model looks at the reference photo and writes a short, neutral text
// description of its plating/composition style (no image data, no
// brand/watermark/text, no attempt to reproduce it exactly), and ONLY that
// text — never the image itself — is handed to the image generator. The
// final image is generated from scratch, informed by the description, not
// derived from the source photo's pixels.
//
// Returns a draft only (base64 image data) — same "grounding never silently
// applies" principle as this project's other AI features. The caller shows
// a preview and only uploads it to Storage once the admin accepts it.
import { requireAdmin } from "../_shared/requireAdmin.ts";
import { TEXT_MODEL, TEXT_MODEL_OPTIONS } from "../_shared/openai.ts";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
const CHAT_URL = "https://api.openai.com/v1/chat/completions";
const IMAGE_URL = "https://api.openai.com/v1/images/generations";
// OpenAI retires image models on its own schedule (gpt-image-1 shut down
// 2026-10-23 and broke this function). Overridable with the IMAGE_MODEL
// secret, so the next swap is `supabase secrets set IMAGE_MODEL=...`
// instead of a code change. Flare is the fast generation variant of the
// official replacements; sunburst is the slower one meant for precise edits.
const IMAGE_MODEL = Deno.env.get("IMAGE_MODEL") ?? "gpt-image-2.5-flare";

// Revised after the first version's results looked too uniformly "AI" —
// mandatory garnish/utensil/smoke on every single dish, regardless of
// whether that's how it's actually eaten, produced the same staged props
// over and over. This makes props conditional on what actually belongs with
// the dish, and leans into candid/imperfect framing instead of "as
// realistic/appetizing as possible" instructions that push the model toward
// glossy studio-food-photography rendering.
//
// Rice is a deliberate carve-out from "dish only": a blanket "no rice" is
// wrong for anything where rice IS the dish, not a side — silog breakfasts
// (bangusilog, tapsilog, ...), sinangag, fried rice, etc. Only included
// when the dish's own name/description says so, or the reference photo
// actually has rice on the plate (describeReferenceStyle is allowed to
// state that one fact, unlike every other specific food it's told to never
// name).
const BASE_PROMPT = `Photograph this Filipino home-cooked dish in cool, neutral daylight — like a candid phone photo taken near a bright window on an overcast or daytime afternoon, NOT under warm kitchen/tungsten/incandescent bulb lighting. Color temperature must read as true daylight (roughly 5500-6500K): anything white in the shot must look truly white, never cream, yellow, or amber. No warm/orange/golden-hour color cast anywhere in the image — if in doubt, shift cooler, not warmer. Not a staged studio shot either. Strict: no drinks, no separate side dishes, no dipping sauce on the side. Rice is the one exception to "dish only" — include a portion of rice alongside it ONLY if the dish's own name/description below is a rice-paired dish (e.g. a "-silog" breakfast plate, anything named/described as served with or over rice, fried rice, sinangag, etc.) or the reference style note below says rice is present in the reference photo; otherwise, no rice. Natural, slightly imperfect plating; avoid symmetrical arrangement or magazine-style styling. Only include a garnish, condiment, or utensil if it's genuinely something a Filipino household would have right there in that moment — skip it entirely if it doesn't belong, don't force a prop into every shot. A single wisp of steam only if the dish is actually served hot. Never shoot straight down from overhead (no flat lay). Follow the SCENE below exactly for the vessel, surface, angle, light direction and framing: it is chosen fresh for every photo so the catalog doesn't look like one repeated shot.`;

// Every generation used to come out as the same white plate on light gray
// at the same 3/4 angle, because the prompt pinned a light background and
// one framing and only *asked* for variety. Now each call draws its own
// scene from these lists (all things a Filipino home table actually has),
// and only the daylight color rule above stays fixed. Soups get bowls.
const SOUP_PATTERN = /\b(soup|sabaw|tinola|sinigang|nilaga|bulalo|binacol|batchoy|lomi|mami|arroz caldo|lugaw|goto|pancit molo|sopas|halang|soupy)\b/i;
// Ceramic plates and bowls only, set straight on the table: banana leaves,
// rattan, buri mats, clay pots and pans made meals look cheap (Patrick,
// 2026-11-02), and naming one here outranked any "never" in the framing.
const BOWLS = [
  "a white ceramic soup bowl",
  "a speckled blue enamel bowl",
  "a dark matte stoneware bowl",
  "a wide shallow white bowl with a thin blue rim",
  "a plain cream-colored ceramic bowl",
];
const PLATES = [
  "a plain white round plate",
  "a speckled white-and-blue enamel plate",
  "a shallow dark stoneware plate",
  "a wide bowl-plate in pale celadon green",
  "an oval serving platter with a thin floral rim",
];
const SURFACES = [
  "a light natural wood table",
  "a dark weathered wood table",
  "a gray concrete countertop",
  "a white-and-blue checkered tablecloth",
  "a plain linen cloth in muted sage",
  "a white tiled kitchen counter",
];
// No top-down/flat-lay: Patrick found overhead shots not enticing
// (2026-10-30). Every angle shows the food's height and texture.
const ANGLES = [
  "a 45-degree angle, like someone about to eat",
  "a lower three-quarter angle, about 30 degrees above the table",
  "a three-quarter angle from slightly above the rim",
];
const LIGHT = [
  "soft window light from the left",
  "soft window light from the right",
  "gentle backlight from a window behind the dish",
  "bright, even overcast daylight",
];
// A little zoomed in, always: modeled on the photos Patrick picked as the
// best fit (Sinigang na Baboy, Chicken Adobo, Lechon Kawali, 2026-12-11).
// The old list's medium and off-center shots left too much table.
const FRAMING_BASE =
  "Slightly zoomed-in close-up, as if the photographer leaned in. The dish is the hero: the plate or bowl spans almost the full width of the photo, with only a thin strip of table visible around it. The food is piled generously and fills most of the vessel, the pieces large enough to see their texture, glaze and cut edges, sharp focus on the nearest pieces and the background only gently soft. Still clearly a whole serving of the dish, not a macro shot";
const FRAMING = [
  // Sinigang
  "the whole rim just fits inside the photo, close to the edges",
  // Adobo
  "the rim runs slightly off the top and bottom edges",
  // Lechon kawali
  "one side of the plate or bowl runs off the edge of the photo, the food in the foreground",
].map((crop) => `${FRAMING_BASE}; ${crop}`);

// Longest admin notes used (the app caps its field at the same).
const MAX_NOTES = 500;

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

// `framing` lets the admin ask for a specific shot on a regenerate ("zoom
// in closer"); everything else stays random.
function sceneFor(name: string, description: string | null | undefined, framing?: string | null): string {
  const soupy = SOUP_PATTERN.test(`${name} ${description ?? ""}`);
  return [
    `Vessel: ${pick(soupy ? BOWLS : PLATES)}.`,
    `Surface/background: ${pick(SURFACES)}.`,
    `Camera angle: ${pick(ANGLES)}.`,
    `Light: ${pick(LIGHT)}, still neutral daylight color.`,
    `Framing: ${framing?.trim() || pick(FRAMING)}.`,
  ].join(" ");
}

async function describeReferenceStyle(referenceImageUrl: string): Promise<string | null> {
  try {
    const res = await fetch(CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: TEXT_MODEL,
        ...TEXT_MODEL_OPTIONS,
        messages: [
          {
            role: "system",
            content:
              "You describe ONLY the abstract photographic STYLE of a food photo — never its actual food content. This description will guide generating a brand-new photo that must show ONLY the main dish itself (no side dishes, no drinks, no dipping sauce, even if this reference photo has them) — so naming any specific food, ingredient, side dish, or garnish (e.g. \"egg\", \"tomato\", \"dipping sauce\") would wrongly carry that content into a photo it must not appear in. In 2-3 short sentences, describe purely: plate/surface color and shape, background color and material, lighting direction and softness/hardness, camera angle and framing tightness, and whether any garnish or prop is present WITHOUT naming what it is (e.g. \"a small garnish sits in one corner\", not \"a sprig of parsley\"). Do NOT describe color temperature/warmth at all, even if this reference photo has a warm cast — the generated photo always uses neutral daylight regardless of this one's lighting color. One exception: explicitly state whether rice is visible on the plate (\"Rice is included on the plate.\" or \"No rice is visible.\") — rice is a defining component of many Filipino dishes, not a side dish to hide. Never mention or describe any watermark, logo, on-image text, brand, or website. Never say anything that would let someone identify or recreate the exact source photo.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Describe this photo's abstract photographic style only — not what food is on the plate." },
              { type: "image_url", image_url: { url: referenceImageUrl } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  } catch {
    // Best-effort only — a reference photo that's unreachable, blocked, or
    // otherwise fails to describe just means generation proceeds from the
    // meal's own name/description alone, not a hard failure.
    return null;
  }
}

async function generateImage(prompt: string): Promise<{ imageBase64: string; mimeType: string }> {
  const res = await fetch(IMAGE_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: IMAGE_MODEL,
      prompt,
      size: "1536x1024",
      quality: "medium",
      n: 1,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`OpenAI image request failed (${IMAGE_MODEL}): ${res.status} ${body}`);
  }

  const data = await res.json();
  const b64 = data.data?.[0]?.b64_json;
  if (typeof b64 === "string" && b64) {
    return { imageBase64: b64, mimeType: "image/png" };
  }

  // GPT Image models return b64_json, but fall back to fetching a url if a
  // future response shape ever includes one instead.
  const url = data.data?.[0]?.url;
  if (typeof url === "string" && url) {
    const imgRes = await fetch(url);
    const buf = await imgRes.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
    return { imageBase64: base64, mimeType: imgRes.headers.get("content-type") ?? "image/png" };
  }

  throw new Error("OpenAI returned no image data");
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405 });
  }
  // Admin screens and the /seed-meal skill only (see _shared/requireAdmin.ts).
  const denied = await requireAdmin(req);
  if (denied) return denied;
  if (!OPENAI_API_KEY) {
    return new Response(JSON.stringify({ error: "OPENAI_API_KEY not configured" }), { status: 500 });
  }

  try {
    const body = await req.json();
    const name = body?.name as string | undefined;
    const description = body?.description as string | null | undefined;
    const referenceImageUrl = body?.referenceImageUrl as string | null | undefined;
    if (!name || !name.trim()) {
      return new Response(JSON.stringify({ error: "name is required" }), { status: 400 });
    }

    // Edit Meal's "Notes for the AI photo": what the admin typed.
    const notes = typeof body?.notes === "string" ? body.notes.trim().slice(0, MAX_NOTES) : "";

    const styleDescription = referenceImageUrl ? await describeReferenceStyle(referenceImageUrl) : null;

    const prompt = [
      BASE_PROMPT,
      "",
      `Dish: ${name.trim()}${description ? ` — ${description.trim()}` : ""}`,
      `SCENE: ${sceneFor(name, description, typeof body?.framing === "string" ? body.framing : null)}`,
      styleDescription
        ? `Reference note, for how the food itself is plated only (the SCENE above decides vessel, surface, angle, light and framing; do not copy or reproduce any specific photo, brand, watermark, or text, and do not add any side dish/drink/dipping sauce — the rice exception above still follows whatever this note says about rice): ${styleDescription}`
        : "",
      // Last, so it outranks the random scene and the rules above.
      notes
        ? `ADMIN'S NOTES for this photo. These take priority: where they differ from anything above (the scene, the framing, the dish-only and rice rules, garnishes), follow the notes, and keep everything else as described: ${notes}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const image = await generateImage(prompt);

    return new Response(JSON.stringify(image), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message }), { status: 422 });
  }
});

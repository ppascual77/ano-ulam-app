// Scan your ref: reads a photo of an open refrigerator with OpenAI and
// returns the food in it, matched to the catalog. Signed-in users only, and
// only while they have scans left: the database counts them
// (20261227132844_ref_scans.sql) and one is claimed before the photo is
// sent, so calling this directly gets nobody more than the app does.
//
// The photo is passed on to OpenAI and never saved or logged here; the
// database keeps how many items were found and the tokens billed, not what
// they were.
//
// POST { image }  (a JPEG, base64, no data: prefix)
//   -> { items: [{ name, seen, sure, catalog }] }   none: the scan is given back
//   -> { denied: "limit" | "day_limit" | "tries" | "busy" }
// Secrets: OPENAI_API_KEY; OPENAI_SCAN_MODEL to change the model without a
// redeploy.
import { createClient } from "npm:@supabase/supabase-js@2";
import { userIdOf } from "../_shared/requireUser.ts";
import { photoProblem, readItems, RESPONSE_SCHEMA, systemPrompt } from "./logic.ts";

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
// About ₱0.50 a photo; gpt-6-luna is about ₱0.06 but missed or misread much
// more on real refs (Patrick, 2026-12-27).
const MODEL = Deno.env.get("OPENAI_SCAN_MODEL") ?? "gpt-6.1-terra";
const OPENAI_TIMEOUT_MS = 40_000;
const MAX_OUTPUT_TOKENS = 3000;
const CATALOG_FOR_MS = 10 * 60 * 1000;

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let catalog: { at: number; names: string[] } | null = null;
async function catalogNames(): Promise<string[]> {
  if (catalog && Date.now() - catalog.at < CATALOG_FOR_MS) return catalog.names;
  const { data, error } = await db.from("ingredients").select("canonical_name").is("archived_at", null).limit(5000);
  if (error) throw error;
  catalog = { at: Date.now(), names: [...new Set((data as { canonical_name: string }[]).map((row) => row.canonical_name))] };
  return catalog.names;
}

type Usage = { prompt_tokens?: number; completion_tokens?: number };

async function readPhoto(image: string, names: string[], onBilled: (usage: Usage) => void) {
  const res = await fetch(OPENAI_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
    body: JSON.stringify({
      model: MODEL,
      // A little thinking (billed as output) made its lists steadier.
      ...(MODEL.startsWith("gpt-6") ? { reasoning_effort: "low" } : {}),
      max_completion_tokens: MAX_OUTPUT_TOKENS,
      store: false,
      response_format: { type: "json_schema", json_schema: { name: "ref_items", strict: true, schema: RESPONSE_SCHEMA } },
      messages: [
        { role: "system", content: systemPrompt(names) },
        { role: "user", content: [{ type: "image_url", image_url: { url: `data:image/jpeg;base64,${image}` } }] },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  onBilled(data.usage ?? {});
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned no content");
  return readItems(content, names);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const userId = await userIdOf(req);
  if (!userId) return json({ error: "Sign in required" }, 401);
  if (!OPENAI_API_KEY) return json({ error: "Not configured" }, 500);

  let image: string;
  try {
    image = (await req.json())?.image;
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const problem = photoProblem(image);
  if (problem) return json({ error: problem }, 400);

  let scanId: string | null = null;
  let usage: Usage = {};
  const finish = async (ok: boolean, found: number | null) => {
    const { error } = await db.rpc("finish_ref_scan", {
      p_scan: scanId,
      p_ok: ok,
      p_found: found,
      p_model: MODEL,
      p_input: usage.prompt_tokens ?? null,
      p_output: usage.completion_tokens ?? null,
    });
    if (error) console.error("finish_ref_scan", error.message);
  };
  try {
    // Before claiming, so a catalog that won't load costs nobody a scan.
    const names = await catalogNames();
    const { data, error } = await db.rpc("claim_ref_scan", { p_user: userId });
    if (error) throw error;
    const claim = (data as { scan_id: string | null; denied: string | null }[])[0];
    if (!claim?.scan_id) return json({ denied: claim?.denied ?? "limit" });
    scanId = claim.scan_id;
    const items = await readPhoto(image, names, (billed) => (usage = billed));
    // No food in it: given back (tries a day are capped, see the migration).
    await finish(items.length > 0, items.length);
    return json({ items });
  } catch (error) {
    // Ours to know, not theirs: no OpenAI or database details in the app.
    console.error("scan-ref", error instanceof Error ? error.message : String(error));
    if (scanId) await finish(false, null);
    return json({ error: "Couldn't read the photo" }, 502);
  }
});

// The OpenAI text model every admin AI tool uses (import-meal-from-url,
// estimate-ingredient-ai, verify-meal-ingredients, estimate-pack-sizes,
// generate-meal-image's style note and ground-ingredient-prices' web search).
// One place, so the next model change is
// `supabase secrets set OPENAI_TEXT_MODEL=<model>` with no code change or
// redeploy. gpt-5-mini shut down on 2026-12-11; OpenAI's listed replacement
// is gpt-6.1-terra (developers.openai.com/api/docs/deprecations).
export const TEXT_MODEL = Deno.env.get("OPENAI_TEXT_MODEL") ?? "gpt-6.1-terra";

// Reasoning models reject a custom `temperature` (only the default) and think
// before answering. These tools only extract, format or check, so the least
// thinking is enough and keeps them fast and cheap. The lowest setting differs
// per family: gpt-5 had "minimal", gpt-6 has "none" (its default is "medium",
// which is slower and costs more). Spread into a chat completions body.
const LEAST_EFFORT = TEXT_MODEL.startsWith("gpt-5") ? "minimal" : TEXT_MODEL.startsWith("gpt-6") ? "none" : null;
export const TEXT_MODEL_OPTIONS = LEAST_EFFORT ? { reasoning_effort: LEAST_EFFORT } : {};

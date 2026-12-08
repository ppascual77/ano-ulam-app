// Recipe text in the units Filipinos shop and cook in: kilos and grams, not
// pounds and ounces; litres and millilitres, not quarts; °C, not °F. Many
// recipes were seeded from American sources, so their wording ("2 lbs, cut
// into 2-inch cubes", "1 can (14.5 ounces)", "heat to 350°F (175°C)") is
// converted for display, here, rather than in the database: recipes seeded
// or submitted later are covered too. Only the wording changes: the number
// in the text is converted as written (the stored amount, which prices the
// line, can differ from it). Kept as is: cups, tablespoons and teaspoons,
// and inches ("2-inch pieces"), all everyday Filipino kitchen words.
// No React, so it's unit tested (frontend/tests/metricUnits.test.mjs).

const FRACTIONS: Record<string, number> = { "½": 1 / 2, "¼": 1 / 4, "¾": 3 / 4, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 1 / 8 };

// A written amount: "2", "1.5", "1/2", "1 1/2", "1½", "1 ½", "½".
const AMOUNT = String.raw`(?:\d+\s+\d+\/\d+|\d+\s*[½¼¾⅓⅔⅛]|\d+\/\d+|\d+(?:\.\d+)?|[½¼¾⅓⅔⅛])`;

function parseAmount(text: string): number {
  const t = text.trim();
  let m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(t);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = /^(\d+)\s*([½¼¾⅓⅔⅛])$/.exec(t);
  if (m) return Number(m[1]) + FRACTIONS[m[2]];
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return Number(m[1]) / Number(m[2]);
  if (FRACTIONS[t] != null) return FRACTIONS[t];
  return Number(t);
}

type Kind = "weight" | "volume";

// The imperial units and what one of each is in grams or millilitres. Fluid
// ounces before ounces, so "fl oz" isn't read as a weight.
const UNITS: { pattern: string; kind: Kind; size: number }[] = [
  { pattern: String.raw`fl\.?\s?oz\.?|fluid\s+ounces?`, kind: "volume", size: 29.5735 },
  { pattern: String.raw`pounds?|lbs?\.?`, kind: "weight", size: 453.592 },
  { pattern: String.raw`ounces?|oz\.?`, kind: "weight", size: 28.3495 },
  { pattern: String.raw`quarts?|qts?\.?`, kind: "volume", size: 946.353 },
  { pattern: String.raw`pints?|pts?\.?`, kind: "volume", size: 473.176 },
  { pattern: String.raw`gallons?|gal\.?`, kind: "volume", size: 3785.41 },
];

const roundTo = (n: number, step: number) => Math.round(n / step) * step;
const trimDecimal = (n: number) => String(Math.round(n * 10) / 10);

// Grams as a cook would write them: sensible rounding, kilos from 1000 g.
function formatWeight(grams: number, inKg: boolean): string {
  if (inKg) return trimDecimal(grams / 1000);
  if (grams >= 500) return String(roundTo(grams, 25));
  if (grams >= 250) return String(roundTo(grams, 10));
  if (grams >= 20) return String(roundTo(grams, 5));
  return String(Math.max(1, Math.round(grams)));
}

function formatVolume(ml: number, inL: boolean): string {
  if (inL) return trimDecimal(ml / 1000);
  if (ml >= 250) return String(roundTo(ml, 25));
  if (ml >= 20) return String(roundTo(ml, 5));
  return String(Math.max(1, Math.round(ml)));
}

/** An amount (or a range: both ends share the unit) in metric. */
function metricAmount(values: number[], kind: Kind): string {
  const big = Math.max(...values) >= 1000;
  if (kind === "weight") return `${values.map((v) => formatWeight(v, big)).join(" to ")} ${big ? "kg" : "g"}`;
  return `${values.map((v) => formatVolume(v, big)).join(" to ")} ${big ? "L" : "ml"}`;
}

// "50g / 1.5 oz": already metric, so the imperial half just goes.
const METRIC_THEN_IMPERIAL = new RegExp(
  String.raw`(\d+(?:\.\d+)?\s*(?:g|kg|ml|L))\s*\/\s*${AMOUNT}\s*(?:${UNITS.map((u) => u.pattern).join("|")})(?![a-z])`,
  "gi",
);

// An amount (or "3 to 4"), optional hyphen ("8-ounce"), then a unit.
const IMPERIAL = new RegExp(
  String.raw`(${AMOUNT})(?:\s*(?:to|-|–)\s*(${AMOUNT}))?\s*-?\s*(${UNITS.map((u) => `(?:${u.pattern})`).join("|")})(?![a-z])`,
  "gi",
);

// "1 14 oz. can": the size goes after the can, or it reads "1 400 g can".
const COUNT_SIZE_CAN = new RegExp(String.raw`(\d+)\s+(${AMOUNT})\s*(?:ounces?|oz\.?)\s+(cans?|packs?|packages?|jars?|bottles?)(?![a-z])`, "gi");

function unitOf(written: string) {
  return UNITS.find((u) => new RegExp(`^(?:${u.pattern})$`, "i").test(written.trim()))!;
}

/** Pounds, ounces, quarts, pints and gallons in any text, as metric. */
export function toMetric(text: string): string {
  if (!text) return text;
  return text
    .replace(METRIC_THEN_IMPERIAL, "$1")
    .replace(COUNT_SIZE_CAN, (_w, count: string, size: string, what: string) => `${count} ${what} (${metricAmount([parseAmount(size) * 28.3495], "weight")})`)
    .replace(IMPERIAL, (_whole, a: string, b: string | undefined, written: string) => {
    const unit = unitOf(written);
    const values = [a, b].filter((v): v is string => !!v).map((v) => parseAmount(v) * unit.size);
    return metricAmount(values, unit.kind);
  });
}

const toCelsius = (f: number) => roundTo(((f - 32) * 5) / 9, 5);

/** A recipe step in metric: °C only, weights and volumes as in toMetric.
 *  "425°F (220°C)" and "200°C (400°F)" keep their °C; a lone "350°F" is
 *  converted (to the nearest 5°C, like an oven dial). */
export function metricStep(text: string): string {
  if (!text) return text;
  const temps = text
    // "135 to 140°F (57 to 60°C)" / "425°F (220°C)": the °C part.
    .replace(/[\d.]+(?:\s*(?:to|-|–)\s*[\d.]+)?\s*°\s*F\s*\(([^()]*?°\s*C)\)/gi, "$1")
    // "200°C (400°F)": drop the bracket.
    .replace(/(°\s*C)\s*\([^()]*?°\s*F\)/gi, "$1")
    // A lone "350°F" (or "135 to 140°F").
    .replace(/(\d+(?:\.\d+)?)(?:\s*(?:to|-|–)\s*(\d+(?:\.\d+)?))?\s*°\s*F\b/gi, (_w, a: string, b: string | undefined) =>
      b ? `${toCelsius(Number(a))} to ${toCelsius(Number(b))}°C` : `${toCelsius(Number(a))}°C`,
    );
  return toMetric(temps);
}

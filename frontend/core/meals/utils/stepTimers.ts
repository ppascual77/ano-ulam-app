// Cook mode's step timers: the times a recipe step mentions ("boil for 3
// minutes", "simmer 5 to 7 minutes", "about 1½ hours"), found in its text
// so cook mode can offer to start a timer for each. Pure, so the rules are
// unit tested (frontend/tests/stepTimers.test.mjs).
//
// Deliberately modest: only a number (or "a"/"an"/"another"/"half an") plus
// a time unit counts, optionally with "more" between ("2 more minutes"). Vague times ("a few minutes", "until golden") are left
// alone: a guessed timer is worse than none.

/** A time found in a step's text. `start`/`end` index the phrase in the
 *  text (for underlining it), qualifier included ("around 1 minute"). */
export type StepTime = {
  start: number;
  end: number;
  /** What the timer runs for: the shorter end of a range. */
  seconds: number;
  /** What it offers when it rings: the rest of a range ("5 to 7 minutes"
   *  offers 2 more), or a little extra sized to the time. */
  extraSeconds: number;
  /** "1 min", "1 hr 30 min": the timer's label before it starts. */
  short: string;
  /** "about" (the step says roughly), "of 5–7" (a range), or null. */
  hint: string | null;
};

const WORDS: Record<string, number> = {
  a: 1, an: 1, another: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, "forty-five": 45, "forty five": 45, sixty: 60, ninety: 90,
};
const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };

// A number: 3, 2.5, 1½, 1 1/2, ½, "five", "a", "an".
const NUM = String.raw`(?:\d+(?:\.\d+)?(?:\s?[½¼¾⅓⅔]|\s1\/2)?|[½¼¾⅓⅔]|forty[- ]five|eleven|twelve|fifteen|twenty|thirty|forty|sixty|ninety|one|two|three|four|five|six|seven|eight|nine|ten|another|an?)`;
// Ranges in digits only, so "forty-five" never reads as "forty to five".
const DIGITS = String.raw`(?:\d+(?:\.\d+)?(?:\s?[½¼¾⅓⅔])?)`;
const UNIT = String.raw`(?:hours?|hrs?|minutes?|mins?|seconds?|secs?)`;
const QUAL = String.raw`(?:about|around|approximately|approx\.?|roughly|nearly|almost)`;
// "2 more minutes", "3 to 4 more minutes", "1 extra minute": a word between
// the number and the unit that only says it's on top of what came before.
const MORE = String.raw`(?:\s+(?:more|additional|extra|further))?`;
// "1 and a half hours", "1 hour and 30 minutes", "half an hour", "5 to 7
// minutes", "5-7 min", "10 minutes".
const TIME = new RegExp(
  String.raw`\b(?:(${QUAL})\s+)?(?:` +
    String.raw`(half\s+an?\s+hour)` +
    String.raw`|(${DIGITS})\s*(?:-|–|—|to|or)\s*(${DIGITS})${MORE}\s*(${UNIT})\b` +
    String.raw`|(${NUM})(\s+and\s+a\s+half)?${MORE}\s*(${UNIT})\b(?:\s*(?:and\s+)?(${NUM})\s*(minutes?|mins?|seconds?|secs?)\b)?` +
    String.raw`)`,
  "gi",
);

function toNumber(raw: string): number {
  const s = raw.trim().toLowerCase();
  if (s in WORDS) return WORDS[s];
  const mixed = s.match(/^(\d+(?:\.\d+)?)?\s?([½¼¾⅓⅔]|1\/2)?$/);
  if (!mixed) return NaN;
  const whole = mixed[1] ? parseFloat(mixed[1]) : 0;
  const frac = mixed[2] ? (mixed[2] === "1/2" ? 0.5 : FRACTIONS[mixed[2]]) : 0;
  return whole + frac;
}

function unitSeconds(unit: string): number {
  const u = unit.toLowerCase();
  if (u.startsWith("h")) return 3600;
  if (u.startsWith("m")) return 60;
  return 1;
}

/** "45 sec", "3 min", "1 hr 30 min", "1½ min" never (rounded to seconds). */
export function shortDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.round(seconds % 60);
  if (h > 0) return m > 0 ? `${h} hr ${m} min` : `${h} hr`;
  if (m > 0) return s > 0 ? `${m} min ${s} sec` : `${m} min`;
  return `${s} sec`;
}

/** The extra time a finished timer offers when the step gave no range:
 *  30 s for a minute or less, 1 min up to 10, 5 min beyond. */
export function extraFor(seconds: number): number {
  if (seconds <= 60) return 30;
  if (seconds <= 600) return 60;
  return 300;
}

/** "+30 sec", "+1 min", "+2 min". */
export const extraLabel = (seconds: number) => `+${shortDuration(seconds)}`;

/** The countdown: "0:52", "12:05", "1:02:30". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

// Shorter than this isn't worth a timer ("stir for 5 seconds"); longer is
// an overnight marinade, not a timer.
const MIN_SECONDS = 10;
const MAX_SECONDS = 12 * 3600;

const rangeText = (a: number, b: number) => `${+a.toFixed(2)}–${+b.toFixed(2)}`;

/** Every time a step's text mentions, in order. */
export function findStepTimes(text: string): StepTime[] {
  const out: StepTime[] = [];
  for (const m of text.matchAll(TIME)) {
    const [whole, qual, halfHour, lo, hi, rangeUnit, num, andHalf, unit, num2, unit2] = m;
    let seconds: number;
    let extra: number | null = null;
    let hint: string | null = qual ? "about" : null;
    if (halfHour) {
      seconds = 1800;
    } else if (lo && hi && rangeUnit) {
      const a = toNumber(lo);
      const b = toNumber(hi);
      if (!(a > 0) || !(b > a)) continue;
      const per = unitSeconds(rangeUnit);
      seconds = a * per;
      extra = (b - a) * per;
      hint = `of ${rangeText(a, b)}`;
    } else {
      const n = toNumber(num);
      if (!(n > 0)) continue;
      seconds = (n + (andHalf ? 0.5 : 0)) * unitSeconds(unit);
      if (num2 && unit2) {
        const n2 = toNumber(num2);
        if (n2 > 0) seconds += n2 * unitSeconds(unit2);
      }
    }
    seconds = Math.round(seconds);
    if (seconds < MIN_SECONDS || seconds > MAX_SECONDS) continue;
    const start = m.index!;
    out.push({
      start,
      end: start + whole.length,
      seconds,
      extraSeconds: extra != null ? Math.round(extra) : extraFor(seconds),
      short: shortDuration(seconds),
      hint,
    });
  }
  return out;
}

/** Splits text into plain and timed runs, for underlining the times. */
export function splitByTimes(text: string, times: Pick<StepTime, "start" | "end">[]): { text: string; time: number | null }[] {
  const out: { text: string; time: number | null }[] = [];
  let at = 0;
  times.forEach((t, i) => {
    if (t.start > at) out.push({ text: text.slice(at, t.start), time: null });
    out.push({ text: text.slice(t.start, t.end), time: i });
    at = t.end;
  });
  if (at < text.length) out.push({ text: text.slice(at), time: null });
  return out;
}

// ---- Doneness checks ----
// A time whose step also says how to tell it's done ("cook for 5 to 7
// minutes, until it's no longer pink in the middle") asks the cook to check
// a little before time's up, so they can stop early.

/** How to tell a step's time is done, as the step words it. */
export type DonenessCue = {
  /** "until it's no longer pink in the middle", as in the step (underlined). */
  phrase: string;
  /** "No longer pink in the middle?": the check card's question. */
  question: string;
};

// Words that describe how food looks, feels or smells when it's done.
// "Until combined" / "until smooth" are about mixing, not cooking: no check.
const CUE_WORDS =
  /\b(golden|brown(?:ed)?|tender|soft(?:ened)?|translucent|wilt(?:ed|s)?|fragrant|aromatic|thick(?:ens|ened)?|reduc(?:ed|es)|cooked through|done|no longer pink|opaque|crisp(?:y)?|caramel(?:ized|ised)|bubbl(?:y|ing)|melt(?:ed|s)|absorbed|evaporated|charred|puffed|firm|set)\b/i;
// "until ..." up to the end of its clause.
const UNTIL = /\buntil\s+([^,.;!?()]{3,70})/gi;
// Leading words the question drops: "it's no longer pink" -> "no longer pink".
const LEAD_IN = /^(?:it's|it is|they're|they are|it|they|everything is|all is)\s+/i;

/** Sentence bounds around `at` in `text`. */
function sentenceAround(text: string, at: number): { start: number; end: number } {
  const before = text.slice(0, at);
  const marks = [...before.matchAll(/[.!?]\s+/g)];
  const start = marks.length ? marks[marks.length - 1].index! + marks[marks.length - 1][0].length : 0;
  const next = text.slice(at).search(/[.!?](\s|$)/);
  return { start, end: next < 0 ? text.length : at + next + 1 };
}

/** The doneness cue for a time: an "until ..." in the time's own sentence
 *  (after the time) or in the next one. null when the step gives none. */
export function findDonenessCue(text: string, time: Pick<StepTime, "start" | "end">): DonenessCue | null {
  const own = sentenceAround(text, time.start);
  const following = own.end < text.length ? sentenceAround(text, Math.min(text.length - 1, own.end + 1)) : null;
  const windows = [{ from: time.end, to: own.end }, ...(following ? [{ from: following.start, to: following.end }] : [])];
  for (const { from, to } of windows) {
    for (const m of text.slice(from, to).matchAll(UNTIL)) {
      if (!CUE_WORDS.test(m[1])) continue;
      const at = from + m.index!;
      const core = m[1].trim().replace(LEAD_IN, "");
      return { phrase: text.slice(at, at + m[0].trimEnd().length), question: `${core[0].toUpperCase()}${core.slice(1)}?` };
    }
  }
  return null;
}

/** When the check comes, in seconds before the end: 1 min for timers of 5
 *  min or more, 30 s for 1 to 5 min, none under a minute. */
export function checkBefore(seconds: number): number | null {
  if (seconds >= 300) return 60;
  if (seconds >= 60) return 30;
  return null;
}

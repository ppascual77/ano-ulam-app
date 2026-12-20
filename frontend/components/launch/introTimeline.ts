// The launch intro's timeline, in ms from the moment it starts. One clock
// drives every layer (LaunchIntro.tsx).
//
// The story, beat by beat:
//   1. SPLASH   The native splash, drawn again, so the hand-over is seamless.
//   2. QUESTION Lights out; "Ano'ng ulam natin?" types itself over a warm glow.
//   3. FLIP     The answer: a flip-book of ulam, cut faster and faster.
//   4. RUSH     Streaks of light burst out of the last frame into a flash.
//   5. REVEAL   The fork question mark, filled with ulam, falls back from
//               the camera to its place; the photos settle into cream and
//               the wordmark lands under it.
//   6. OUT      A beat on the logo, then the whole intro fades off the app.

export const SPLASH_HOLD_MS = 120;
export const BLACKOUT_MS = 380;

export const QUESTION = "Ano'ng ulam natin?";
export const TYPE_START_MS = SPLASH_HOLD_MS + BLACKOUT_MS + 220;
export const TYPE_CHAR_MS = 42;
export const TYPE_END_MS = TYPE_START_MS + QUESTION.length * TYPE_CHAR_MS;
// The typed line holds a moment, so it reads, before the first cut.
export const FLIP_START_MS = TYPE_END_MS + 260;

// Each frame's length: slow enough to read the first dish, then quicker
// and quicker, like a reel spinning up.
const FLIP_FRAMES = 16;
const FIRST_FRAME_MS = 220;
const FRAME_DECAY = 0.85;
const SHORTEST_FRAME_MS = 50;

export type FlipCut = { start: number; end: number };

export const FLIP_CUTS: FlipCut[] = (() => {
  const cuts: FlipCut[] = [];
  let at = FLIP_START_MS;
  for (let i = 0; i < FLIP_FRAMES; i++) {
    const ms = Math.max(SHORTEST_FRAME_MS, Math.round(FIRST_FRAME_MS * Math.pow(FRAME_DECAY, i)));
    cuts.push({ start: at, end: at + ms });
    at += ms;
  }
  return cuts;
})();
export const FLIP_END_MS = FLIP_CUTS[FLIP_CUTS.length - 1].end;

// The light rush starts under the last few cuts and peaks in a flash,
// behind which the scene changes to the reveal.
export const RUSH_START_MS = FLIP_END_MS - 160;
export const FLASH_PEAK_MS = FLIP_END_MS + 90;
export const RUSH_END_MS = FLASH_PEAK_MS + 260;

// The mark falls back from the camera, photos cycling inside it.
export const REVEAL_START_MS = FLASH_PEAK_MS;
export const MARK_FALL_MS = 1050;
export const MARK_LANDED_MS = REVEAL_START_MS + MARK_FALL_MS;
// Photos inside the mark: quick at first, easing off as it lands.
const MARK_PHOTO_MS = [70, 70, 75, 80, 90, 100, 115, 135, 160];
export const MARK_PHOTO_CUTS: FlipCut[] = (() => {
  const cuts: FlipCut[] = [];
  let at = REVEAL_START_MS;
  for (const ms of MARK_PHOTO_MS) {
    cuts.push({ start: at, end: at + ms });
    at += ms;
  }
  return cuts;
})();
// The last photo melts into the solid cream mark.
export const MARK_SOLID_START_MS = MARK_PHOTO_CUTS[MARK_PHOTO_CUTS.length - 1].end - 60;
export const MARK_SOLID_MS = 380;

export const WORDMARK_START_MS = MARK_LANDED_MS - 120;
export const WORDMARK_MS = 520;

export const OUT_START_MS = WORDMARK_START_MS + WORDMARK_MS + 540;
export const OUT_MS = 420;
export const TOTAL_MS = OUT_START_MS + OUT_MS;

// A tap skips: the intro fades off this fast from wherever it is.
export const SKIP_FADE_MS = 260;

/** 0 before `start`, 1 after `start + ms`, linear between. Worklet-safe. */
export function progress(t: number, start: number, ms: number) {
  "worklet";
  if (t <= start) return 0;
  if (t >= start + ms) return 1;
  return (t - start) / ms;
}

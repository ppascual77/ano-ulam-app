import { AbsoluteFill, Easing, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { drop } from "../physics";
import { INGREDIENTS, SCALED_SERVINGS } from "../recipe";
import { COLORS } from "../theme";
import { HEADER_TOP, PAD_X, RECIPE_CARD } from "./Ingredients";
import { type Cue } from "../sfx";

// #8 Cook along: the ingredients card becomes the app's "Start cooking" button, which is
// tapped; it pulls in elastically into a circle, fading from green to orange, drops a
// little under gravity and settles as a dot. The dot then becomes the app's voice orb
// (cook mode): it draws itself out into a scribbled tangle while a circle draws round it,
// then thumps with each syllable, slowly turns and re-forms, like the app
// (frontend/components/ui/SpeakingIcon.tsx, VoiceOrb).

export const VOICE_FRAMES = 380;

const GREEN = COLORS.primary;
const ORANGE = COLORS.accent;
const CY = RECIPE_CARD.y;
const BTN = { w: 500, h: 120 };
const ROW_H = 104;
const ROWS_TOP = 170;

export const ORB = 440; // across, like VoiceOrb's `size`
export const ORB_Y = 1010;
export const ORB_STROKE = 4;
export const ORB_DOT = Math.round((14 / 100) * ORB); // VoiceOrb: 14 px dot in a 100 px orb
const ORB_POINTS = 420;
const ORB_BULGE = 0.55;
const TERMS = 6;
const DRIFT_SPEEDS = [1, -1, 2, -2, 3, -3];
export const THUMP_PEAK_MAX = 1.32;

const CONTENT_OUT = 10;
const SHRINK_AT = 4;
const LABEL_AT = 30;
const FINGER_AT = 70;
const TAP_AT = 80;
const PULL_AT = TAP_AT + 14; // pill -> circle
const DROP_AT = PULL_AT + 22;
const DROP_FRAMES = 14;
export const DRAW_AT = DROP_AT + DROP_FRAMES + 22; // the orb draws itself out
const DRAW_FRAMES = 31; // VoiceOrb: 520 ms, ease-out cubic
export const SPEAK_AT = DRAW_AT + 6;
export const DRIFT_FRAMES = 840; // 14 s
export const TURN_FRAMES = 540; // 9 s

// Seeded random so every render is the same.
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// VoiceOrb's tangle: several circular motions of different whole-number speeds added up.
const TANGLE = (() => {
  const r = rng(20261130);
  const terms = Array.from({ length: TERMS }, (_, k) => ({
    ax: (1 / Math.sqrt(k + 1)) * (0.7 + r() * 0.6),
    ay: (1 / Math.sqrt(k + 1)) * (0.7 + r() * 0.6),
    fx: Math.round(2 + k * 2.75 + r() * 3.5),
    fy: Math.round(2 + k * 2.75 + r() * 3.5),
    px: r() * Math.PI * 2,
    py: r() * Math.PI * 2,
    drift: DRIFT_SPEEDS[k % DRIFT_SPEEDS.length],
  }));
  const sx = terms.reduce((n, t) => n + t.ax, 0);
  const sy = terms.reduce((n, t) => n + t.ay, 0);
  return terms.map((t) => ({ ...t, ax: t.ax / sx, ay: t.ay / sy }));
})();

// VoiceOrb's voice: syllables (a quick thump up, a drop below rest, a short gap), with
// a longer settle between words now and then. As [frame, scale] keyframes.
const THUMPS = (() => {
  const r = rng(77);
  const b = (lo: number, hi: number) => lo + r() * (hi - lo);
  const keys: { f: number; v: number }[] = [{ f: 0, v: 1 }];
  let f = 0;
  while (f < VOICE_FRAMES) {
    const up = b(60, 110) / 16.67;
    const down = b(110, 320) / 16.67;
    const word = r() < 0.2;
    const gap = (word ? b(280, 540) : b(30, 180)) / 16.67;
    keys.push({ f: f + up, v: b(1.1, 1.32) });
    keys.push({ f: f + up + down, v: b(0.82, 0.94) });
    keys.push({ f: f + up + down + gap, v: word ? 1 : b(0.82, 0.94) });
    f += up + down + gap;
  }
  return keys;
})();
// The app's thumps, softened for the video (about a third as big): it breathes with the
// voice rather than pumping.
const THUMP_SOFTEN = 0.33;
export const voiceAt = (t: number) => 1 + (rawVoiceAt(t) - 1) * THUMP_SOFTEN;
const rawVoiceAt = (t: number) => {
  if (t <= 0) return 1;
  for (let i = 1; i < THUMPS.length; i++) {
    const a = THUMPS[i - 1];
    const c = THUMPS[i];
    if (t <= c.f) {
      const k = (t - a.f) / (c.f - a.f);
      const e = c.v > a.v ? Easing.out(Easing.quad)(k) : Easing.inOut(Easing.quad)(k);
      return a.v + (c.v - a.v) * e;
    }
  }
  return 1;
};

export const tanglePath = (cx: number, cy: number, radius: number, drawn: number, phase: number) => {
  const count = Math.ceil(drawn * ORB_POINTS);
  if (count < 2) return "";
  let d = "";
  for (let i = 0; i < count; i++) {
    const t = (i / ORB_POINTS) * Math.PI * 2;
    let x = 0;
    let y = 0;
    for (const term of TANGLE) {
      x += term.ax * Math.sin(term.fx * t + term.px + term.drift * phase);
      y += term.ay * Math.cos(term.fy * t + term.py - term.drift * phase);
    }
    const rr = Math.sqrt(x * x + y * y);
    if (rr > 0) {
      const f = Math.min(Math.pow(rr, ORB_BULGE), 1) / rr;
      x *= f;
      y *= f;
    }
    d += `${i ? "L" : "M"}${(cx + x * radius).toFixed(1)},${(cy + y * radius).toFixed(1)}`;
  }
  return count >= ORB_POINTS ? d + "Z" : d;
};

function ChefHat({ color }: { color: string }) {
  // lucide "chef-hat"
  return (
    <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z" />
      <path d="M6 17h12" />
    </svg>
  );
}

export const Voice = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Card -> Start cooking button.
  const contentOut = interpolate(frame, [0, CONTENT_OUT], [0, 1], clamp);
  const hS = sp(SHRINK_AT, { stiffness: 130, damping: 15 });
  const wS = sp(SHRINK_AT + 5, { stiffness: 130, damping: 14 });
  let w = interpolate(wS, [0, 1], [RECIPE_CARD.w, BTN.w]);
  let h = interpolate(hS, [0, 1], [RECIPE_CARD.h, BTN.h]);
  let color = interpolateColors(frame, [SHRINK_AT + 6, SHRINK_AT + 26], [COLORS.white, GREEN]);
  const radius = Math.min(h / 2, interpolate(hS, [0, 1], [RECIPE_CARD.radius, BTN.h / 2], clamp));
  const label = sp(LABEL_AT, { stiffness: 140, damping: 16 });

  // --- Tap.
  const finger = sp(FINGER_AT, { stiffness: 170, damping: 16 });
  const fingerOut = interpolate(frame, [TAP_AT + 10, TAP_AT + 22], [0, 1], clamp);
  const pressDown = interpolate(frame, [TAP_AT, TAP_AT + 5], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const press = frame >= TAP_AT ? pressDown * (1 - sp(TAP_AT + 5, { stiffness: 170, damping: 12 })) : 0;
  const ripple = interpolate(frame, [TAP_AT + 2, TAP_AT + 26], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const labelOut = interpolate(frame, [PULL_AT - 6, PULL_AT + 4], [0, 1], clamp);

  // --- Pill -> circle, smoothly (it stays round: no stretch), green -> orange; then it
  // drifts down under gravity with a soft hop and settles as the dot.
  let y = CY;
  if (frame >= PULL_AT) {
    const pull = sp(PULL_AT, { stiffness: 120, damping: 18 }); // a smooth ease with only a tiny settle
    w = ratio(BTN.w, BTN.h, pull);
    h = Math.min(BTN.h, w); // if it settles a touch past a circle, it stays a circle
    color = interpolateColors(frame, [PULL_AT, PULL_AT + 24], [GREEN, ORANGE]);
  }
  let dotSize = 0;
  if (frame >= DROP_AT) {
    const shrink = sp(DROP_AT, { stiffness: 120, damping: 18 });
    const fall = ORB_Y - CY;
    const d = drop(frame - DROP_AT, fall, DROP_FRAMES, 0.25);
    // A gentle, round pulse when it lands (no squash).
    let pop = 0;
    for (const hit of d.impacts) if (frame >= DROP_AT + hit.frame) pop += 0.08 * Math.sin(Math.min(1, sp(DROP_AT + hit.frame, { stiffness: 200, damping: 14 })) * Math.PI) * (hit.speed / ((2 * fall) / DROP_FRAMES));
    const size = interpolate(shrink, [0, 1], [BTN.h, ORB_DOT]) * (1 + pop);
    y = ORB_Y - d.height;
    dotSize = size;
    w = size;
    h = size;
    color = ORANGE;
  }

  // --- The voice orb.
  const draw = interpolate(frame, [DRAW_AT, DRAW_AT + DRAW_FRAMES], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const dotGone = interpolate(draw, [0, 0.25], [0, 1], clamp);
  const ring = ORB / 2 - ORB_STROKE;
  const tangleR = (ring * 0.85) / THUMP_PEAK_MAX;
  const phase = ((frame - DRAW_AT) / DRIFT_FRAMES) * Math.PI * 2;
  const turn = ((frame - DRAW_AT) / TURN_FRAMES) * 360;
  const voice = voiceAt(frame - SPEAK_AT);

  const isButton = frame < DROP_AT;
  const buttonScale = 1 - press * 0.06;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* card -> button -> circle -> dot */}
      {dotGone < 1 && (
        <div
          style={{
            position: "absolute",
            left: 540 - w / 2,
            top: frame >= DROP_AT ? y - dotSize / 2 : CY - h / 2,
            width: w,
            height: h,
            borderRadius: frame >= PULL_AT ? Math.min(w, h) / 2 : radius, // a true pill (round ends), never an oval
            backgroundColor: color,
            boxShadow: isButton ? `0 ${18 + 12 * (1 - hS)}px ${40 + 30 * (1 - hS)}px rgba(${frame < SHRINK_AT + 16 ? "43,52,55" : "40,96,70"},0.18)` : "none",
            transform: `scale(${buttonScale * (1 - dotGone * 0.6)})`,
            opacity: 1 - dotGone,
            overflow: "hidden",
          }}
        >
          {/* the ingredients, fading */}
          {contentOut < 1 && (
            <div style={{ position: "absolute", left: (w - RECIPE_CARD.w) / 2, top: (h - RECIPE_CARD.h) / 2, width: RECIPE_CARD.w, height: RECIPE_CARD.h, opacity: 1 - contentOut, filter: `blur(${contentOut * 8}px)` }}>
              <div style={{ position: "absolute", left: PAD_X, top: HEADER_TOP, height: 68, display: "flex", alignItems: "center", fontSize: 52, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.2 }}>Ingredients</div>
              <div style={{ position: "absolute", right: PAD_X, top: HEADER_TOP, height: 68, display: "flex", alignItems: "center", gap: 10, fontSize: 30, color: COLORS.inkSubtle }}>
                <b style={{ fontSize: 36, color: COLORS.inkEmphasis }}>{SCALED_SERVINGS}</b> servings
              </div>
              {INGREDIENTS.map((ing, i) => (
                <div key={ing.name} style={{ position: "absolute", left: PAD_X, right: PAD_X, top: ROWS_TOP + i * ROW_H, height: ROW_H, display: "flex", alignItems: "center", gap: 22, fontSize: 38, color: COLORS.inkEmphasis }}>
                  <div style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(43,52,55,0.04)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Img src={ing.icon} style={{ width: 42, height: 42, objectFit: "contain" }} />
                  </div>
                  <span style={{ flex: 1, fontWeight: 500 }}>{ing.name}</span>
                  <span style={{ fontWeight: 600 }}>{ing.scaled}</span>
                </div>
              ))}
            </div>
          )}

          {/* ripple */}
          {ripple > 0 && ripple < 1 && (
            <div style={{ position: "absolute", left: w / 2 + 60 - 300 * ripple, top: h / 2 - 300 * ripple, width: 600 * ripple, height: 600 * ripple, borderRadius: "50%", backgroundColor: "rgba(255,255,255,0.35)", opacity: 1 - ripple }} />
          )}

          {/* Start cooking */}
          {frame >= LABEL_AT && labelOut < 1 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
                opacity: interpolate(label, [0, 0.6], [0, 1], clamp) * (1 - labelOut),
                filter: `blur(${(1 - Math.min(1, label)) * 6 + labelOut * 8}px)`,
                transform: `translateY(${(1 - label) * 14}px)`,
              }}
            >
              <ChefHat color={COLORS.white} />
              <span style={{ fontSize: 42, fontWeight: 600, color: COLORS.white, whiteSpace: "nowrap" }}>Start cooking</span>
            </div>
          )}
        </div>
      )}

      {/* fingertip */}
      {frame >= FINGER_AT && fingerOut < 1 && (
        <div
          style={{
            position: "absolute",
            left: 540 + 60 - 46,
            top: CY - 46 + (1 - finger) * 40,
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: "rgba(255,255,255,0.35)",
            border: "4px solid rgba(255,255,255,0.85)",
            boxShadow: "0 8px 20px rgba(43,52,55,0.25)",
            opacity: Math.min(1, finger) * (1 - fingerOut),
            transform: `scale(${1 - press * 0.15})`,
          }}
        />
      )}

      {/* the voice orb */}
      {frame >= DRAW_AT && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <circle
            cx={540}
            cy={ORB_Y}
            r={ring}
            fill="none"
            stroke={ORANGE}
            strokeWidth={ORB_STROKE}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - draw}
            transform={`rotate(-90 540 ${ORB_Y})`}
            opacity={draw > 0.01 ? 1 : 0}
          />
          <g transform={`translate(540 ${ORB_Y}) rotate(${turn}) scale(${voice}) translate(-540 ${-ORB_Y})`}>
            <path d={tanglePath(540, ORB_Y, tangleR, draw, phase)} fill="none" stroke={ORANGE} strokeWidth={ORB_STROKE * 0.75} strokeLinejoin="round" strokeLinecap="round" />
          </g>
        </svg>
      )}
    </AbsoluteFill>
  );
};

const DOT_IMPACTS = drop(10000, ORB_Y - CY, DROP_FRAMES, 0.25).impacts;
export const VOICE_SFX: Cue[] = [
  { at: SHRINK_AT + 20, sfx: "pop-lo", vol: 0.6 },
  { at: TAP_AT, sfx: "tap" },
  { at: PULL_AT + 6, sfx: "pop", vol: 0.7 },
  ...DOT_IMPACTS.slice(0, 2).map((h, i) => ({ at: DROP_AT + h.frame, sfx: "pop-lo" as const, vol: i === 0 ? 0.7 : 0.35 })),
  { at: DRAW_AT, sfx: "pop-hi", vol: 0.5 },
];

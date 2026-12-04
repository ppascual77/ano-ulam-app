import type { CSSProperties } from "react";
import { AbsoluteFill, Easing, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logoGreen from "../../../assets/icons/logo_clean.png";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { jump } from "../physics";
import { COLORS } from "../theme";
import { BLACK, ISLAND } from "./Notify";
import { DRAW_AT, DRIFT_FRAMES, ORB, ORB_DOT, ORB_STROKE, ORB_Y, SPEAK_AT, tanglePath, THUMP_PEAK_MAX, TURN_FRAMES, voiceAt, VOICE_FRAMES } from "./Voice";

// After the voice orb, one shape the whole way: the orb winds back into its dot, the dot
// hops and stretches into the step's timer button, a tap starts it counting down, and the
// running timer springs up to the top, turning black, into the Dynamic Island: one wider
// pill, logo left, time right. A tap on it expands it into the Live Activity (like the
// app's: logo + step, the countdown, the step, the meal, a progress bar, the doneness
// check). Then the user has left the app: the Live Activity grows into a phone, switched
// off, that lights up on its lock screen, the clock and the same Live Activity. The
// countdown ticks, then speeds up to 0:00; just before the bar fills, the bar's line is
// all that's left (the phone folds into it), fills, and morphs into an alarm clock that
// shakes. The clock then springs up into the Dynamic Island, where the notifications
// section picks up.

export const TIMER_FRAMES = 760;

const ORANGE = COLORS.accent;
const STEP = { n: 5, of: 5, title: "Simmer 40 minutes", meal: "Pork Adobo", check: "Until the pork is tender", seconds: 40 * 60 }; // SAMPLE
const BTN = { w: 600, h: 160 };
const LIVE = { w: 960, h: 360, top: 60, radius: 64 };
const COMPACT = { w: 600, h: ISLAND.h }; // the island with a timer running: one wider pill, logo left, time right
const PHONE = { w: 600, h: 1240, cy: 990, radius: 96, bezel: 14 };
const PHONE_TOP = PHONE.cy - PHONE.h / 2;
const SCREEN = { w: PHONE.w - 2 * PHONE.bezel, h: PHONE.h - 2 * PHONE.bezel };
const LOCK_LIVE_SCALE = (SCREEN.w - 48) / LIVE.w;

const OUT_FRAMES = 19; // the orb winds up (VoiceOrb: 320 ms)
const BOUNCE_AT = 22;
const GROW_AT = 60; // dot -> button
const FINGER_AT = 104;
const TAP_AT = 114;
const RISE_AT = 172; // the running timer -> the island
const COMPACT_AT = RISE_AT + 22; // its logo and time show
const ISL_FINGER_AT = 232;
const ISL_TAP_AT = 242;
const OPEN_AT = ISL_TAP_AT + 4; // a tap on the island expands it into the Live Activity
const PHONE_AT = 320; // the Live Activity grows into a phone, off
const ON_AT = 366; // it lights up: the lock screen
const ACCEL_AT = ON_AT + 14 + 120; // the Live Activity ticks for 2 s, then speeds up
const ZERO_AT = 572; // 0:00
const DETACH_AT = 584; // the bar's line is all that's left
const CIRCLE_AT = DETACH_AT + 18; // the line pulls into a circle
const CLOCK_AT = CIRCLE_AT + 16; // the circle becomes an alarm clock
const SHAKE_AT = CLOCK_AT + 22;
const SHAKE_FRAMES = 72;
const ISLAND_AT = SHAKE_AT + SHAKE_FRAMES + 6; // the clock springs up into the island

// Where the lock screen's progress bar sits on the stage (LiveContent's rows have fixed
// heights so this can be worked out).
const LOCK_CARD = { left: 540 - PHONE.w / 2 + PHONE.bezel + 24, top: PHONE_TOP + PHONE.bezel + SCREEN.h - 200 - LIVE.h * LOCK_LIVE_SCALE };
const BAR_IN_LIVE = { left: 52, top: 40 + 92 + 4 + 50 + 4 + 38 + 26, w: LIVE.w - 104, h: 8 };
const LINE = {
  left: LOCK_CARD.left + BAR_IN_LIVE.left * LOCK_LIVE_SCALE,
  cy: LOCK_CARD.top + (BAR_IN_LIVE.top + BAR_IN_LIVE.h / 2) * LOCK_LIVE_SCALE,
  w: BAR_IN_LIVE.w * LOCK_LIVE_SCALE,
  h: BAR_IN_LIVE.h * LOCK_LIVE_SCALE,
};
const LINE_THICK = 16;
const CLOCK = { d: 340, cy: 960 };
const BAR_AT_DETACH = 0.94;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Fingertip({ x, y, opacity, scale = 1 }: { x: number; y: number; opacity: number; scale?: number }) {
  return <div style={{ position: "absolute", left: x - 46, top: y - 46, width: 92, height: 92, borderRadius: 46, backgroundColor: "rgba(255,255,255,0.3)", border: "4px solid rgba(255,255,255,0.9)", boxShadow: "0 8px 20px rgba(43,52,55,0.3)", opacity, transform: `scale(${scale})` }} />;
}

// The Live Activity's content, as the app draws it, at LIVE size; `row` animates each line.
function LiveContent({ left, progress, row = () => ({}), hideBar = false }: { left: number; progress: number; row?: (i: number) => CSSProperties; hideBar?: boolean }) {
  return (
    <div style={{ width: LIVE.w, height: LIVE.h, padding: "40px 52px", boxSizing: "border-box" }}>
      <div style={{ height: 92, display: "flex", justifyContent: "space-between", alignItems: "center", ...row(0) }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Img src={logoGreen} style={{ height: 48 }} />
          <span style={{ fontSize: 32, fontWeight: 600, color: "rgba(255,255,255,0.7)" }}>
            Step {STEP.n} of {STEP.of}
          </span>
        </div>
        <span style={{ fontSize: 76, fontWeight: 700, color: COLORS.white, fontVariantNumeric: "tabular-nums", letterSpacing: -1 }}>{mmss(left)}</span>
      </div>
      <div style={{ marginTop: 4, height: 50, lineHeight: "50px", fontSize: 40, fontWeight: 700, color: COLORS.white, whiteSpace: "nowrap", ...row(1) }}>{STEP.title}</div>
      <div style={{ marginTop: 4, height: 38, lineHeight: "38px", fontSize: 30, fontWeight: 500, color: "rgba(255,255,255,0.55)", ...row(2) }}>{STEP.meal}</div>
      <div style={{ marginTop: 26, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.14)", overflow: "hidden", visibility: hideBar ? "hidden" : undefined, ...row(3) }}>
        <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 4, backgroundColor: ORANGE }} />
      </div>
      <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 16, ...row(4) }}>
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span style={{ fontSize: 30, fontWeight: 500, color: "rgba(255,255,255,0.8)", whiteSpace: "nowrap" }}>{STEP.check}</span>
      </div>
    </div>
  );
}

export const Timer = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- 1. The orb winds back up into its dot (continuing the previous section).
  const g = VOICE_FRAMES + frame;
  const drawn = 1 - interpolate(frame, [0, OUT_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const voice = 1 + (voiceAt(g - SPEAK_AT) - 1) * interpolate(frame, [0, 10], [1, 0], clamp);
  const ring = ORB / 2 - ORB_STROKE;
  const tangleR = (ring * 0.85) / THUMP_PEAK_MAX;
  const phase = ((g - DRAW_AT) / DRIFT_FRAMES) * Math.PI * 2;
  const turn = ((g - DRAW_AT) / TURN_FRAMES) * 360;
  const dotIn = interpolate(drawn, [0, 0.25], [1, 0], clamp);

  // --- 2. A hop (round: it only pulses on landing).
  const hop = jump(frame - BOUNCE_AT, 150, 14, 0.35);
  let pop = 0;
  for (const hit of hop.impacts) {
    const at = BOUNCE_AT + hit.frame;
    if (frame >= at) pop += 0.12 * Math.sin(Math.min(1, sp(at, { stiffness: 200, damping: 13 })) * Math.PI) * (hit.speed / ((2 * 150) / 14));
  }

  // --- 3. The dot stretches into the timer button (orange -> green), with a bouncy settle.
  const growW = sp(GROW_AT, { stiffness: 150, damping: 12 });
  const growH = sp(GROW_AT, { stiffness: 170, damping: 14 });
  const label = sp(GROW_AT + 12, { stiffness: 170, damping: 12 });

  // --- 4. Tap: it squishes, turns dark and starts counting down.
  const finger = sp(FINGER_AT, { stiffness: 170, damping: 16 });
  const fingerOut = interpolate(frame, [TAP_AT + 10, TAP_AT + 22], [0, 1], clamp);
  const pressDown = interpolate(frame, [TAP_AT, TAP_AT + 5], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const press = frame >= TAP_AT ? pressDown * (1 - sp(TAP_AT + 5, { stiffness: 260, damping: 11 })) : 0;
  const running = frame >= TAP_AT + 4;
  const ticking = Math.max(0, frame - (TAP_AT + 4)) / fps;
  // real time until ACCEL_AT, then it speeds up (ease-in) to 0:00 at ZERO_AT
  const realLeft = (f: number) => STEP.seconds - Math.max(0, f - (TAP_AT + 4)) / fps;
  const leftAtAccel = realLeft(ACCEL_AT);
  const accel = interpolate(frame, [ACCEL_AT, ZERO_AT], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const remaining = frame < ACCEL_AT ? realLeft(frame) : leftAtAccel * (1 - accel);
  const left = !running ? STEP.seconds : remaining <= 0 ? 0 : Math.max(0, Math.ceil(remaining) - 1);
  const sliver = running ? 0.06 : 0; // a visible sliver, like the app's bar at the start
  const progress = frame < ACCEL_AT ? Math.max(ticking / STEP.seconds, sliver) : interpolate(accel, [0, 1], [Math.max(1 - leftAtAccel / STEP.seconds, sliver), BAR_AT_DETACH]);
  const swap = sp(TAP_AT + 4, { stiffness: 200, damping: 13 }); // the label springs into the countdown

  // --- 5. Up to the top, black, into the island (the wide pill).
  const toTop = sp(RISE_AT, { stiffness: 110, damping: 14 });
  const toIsland = sp(RISE_AT + 4, { stiffness: 130, damping: 13 });
  const labelOut = sp(RISE_AT - 2, { stiffness: 220, damping: 20 });
  const btnLabel = frame < RISE_AT - 2 ? (frame >= GROW_AT + 12 ? label : 0) : 1 - labelOut;
  const cIn = frame >= COMPACT_AT ? sp(COMPACT_AT, { stiffness: 170, damping: 12 }) : 0;
  const compact = cIn * (1 - interpolate(frame, [OPEN_AT, OPEN_AT + 5], [0, 1], clamp));

  // --- 6. A tap on the island expands it into the Live Activity.
  const islFinger = sp(ISL_FINGER_AT, { stiffness: 170, damping: 16 });
  const islFingerOut = interpolate(frame, [ISL_TAP_AT + 10, ISL_TAP_AT + 22], [0, 1], clamp);
  const islPressDown = interpolate(frame, [ISL_TAP_AT, ISL_TAP_AT + 4], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const islPress = frame >= ISL_TAP_AT && frame < OPEN_AT + 8 ? islPressDown * (1 - interpolate(frame, [OPEN_AT, OPEN_AT + 8], [0, 1], clamp)) : 0;
  const open = sp(OPEN_AT, { stiffness: 160, damping: 13 });
  const rows = [0, 1, 2, 3, 4].map((i) => {
    if (frame < OPEN_AT + 6) return 0;
    const inS = sp(OPEN_AT + 6 + i * 3, { stiffness: 170, damping: 14 });
    const outS = frame >= PHONE_AT - 6 ? sp(PHONE_AT - 6, { stiffness: 260, damping: 22 }) : 0;
    return Math.max(0, inS - outS);
  });
  const row = (i: number): CSSProperties => ({ opacity: interpolate(rows[i], [0, 0.4], [0, 1], clamp), transform: `translateY(${(1 - rows[i]) * 24}px) scale(${0.9 + 0.1 * rows[i]})`, transformOrigin: "left center" });

  // --- 7. Out of the app: the Live Activity grows into a phone, off, which lights up on
  // its lock screen.
  const phoneW = sp(PHONE_AT, { stiffness: 130, damping: 14 });
  const phoneH = sp(PHONE_AT + 3, { stiffness: 110, damping: 13 });
  const light = interpolate(frame, [ON_AT, ON_AT + 8], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const clock = sp(ON_AT + 2, { stiffness: 170, damping: 14 });
  const card = sp(ON_AT + 14, { stiffness: 160, damping: 13 });

  // --- 8. The bar's line is all that's left: the phone folds into it, the line fills,
  // pulls into a circle, becomes an alarm clock, shakes, and springs up into the island.
  const fold = sp(DETACH_AT, { stiffness: 150, damping: 18 }); // the phone, folding away into the line
  const fill = sp(DETACH_AT, { stiffness: 170, damping: 14 });
  const pull = sp(CIRCLE_AT, { stiffness: 140, damping: 15 });
  const grow = sp(CLOCK_AT, { stiffness: 160, damping: 12 });
  const parts = sp(CLOCK_AT + 8, { stiffness: 180, damping: 12 }); // bells, legs, face
  const ringT = frame - SHAKE_AT;
  const ringEnv = ringT < 0 || ringT > SHAKE_FRAMES ? 0 : Math.sin((ringT / SHAKE_FRAMES) * Math.PI) ** 0.6;
  const shake = ringEnv * Math.sin(ringT * 1.9) * 11; // degrees
  const partsOut = frame >= ISLAND_AT - 4 ? sp(ISLAND_AT - 4, { stiffness: 240, damping: 20 }) : 0;
  const toTopB = sp(ISLAND_AT, { stiffness: 110, damping: 15 });
  const toIslandB = sp(ISLAND_AT + 2, { stiffness: 130, damping: 13 });

  let lw = LINE.w * BAR_AT_DETACH;
  let lh = LINE.h;
  let lx = LINE.left + lw / 2; // centre
  let ly = LINE.cy;
  let lcolor = ORANGE;
  if (frame >= DETACH_AT) {
    lw = interpolate(fill, [0, 1], [LINE.w * BAR_AT_DETACH, LINE.w]);
    lh = interpolate(fill, [0, 1], [LINE.h, LINE_THICK]);
    lx = LINE.left + lw / 2;
    lx = interpolate(fill, [0, 1], [lx, 540], clamp);
  }
  if (frame >= CIRCLE_AT) {
    lw = ratio(LINE.w, LINE_THICK * 4, pull);
    lh = Math.min(lw, ratio(LINE_THICK, LINE_THICK * 4, pull));
    ly = interpolate(pull, [0, 1], [LINE.cy, CLOCK.cy]);
  }
  if (frame >= CLOCK_AT) {
    lw = ratio(LINE_THICK * 4, CLOCK.d, grow);
    lh = lw;
  }
  if (frame >= ISLAND_AT) {
    lw = ratio(CLOCK.d, ISLAND.w, toIslandB);
    lh = ratio(CLOCK.d, ISLAND.h, toIslandB);
    ly = interpolate(toTopB, [0, 1], [CLOCK.cy, ISLAND.y]);
    lcolor = interpolateColors(frame, [ISLAND_AT, ISLAND_AT + 16], [ORANGE, BLACK]);
  }
  const showLine = frame >= DETACH_AT;
  const clockParts = frame >= CLOCK_AT + 8 ? Math.max(0, parts - partsOut) : 0;

  let y = ORB_Y - hop.height;
  let w = ORB_DOT * (1 + pop);
  let h = w;
  let color = ORANGE;
  let radius = h / 2;
  if (frame >= GROW_AT) {
    w = ratio(ORB_DOT, BTN.w, growW);
    h = ratio(ORB_DOT, BTN.h, growH);
    color = interpolateColors(frame, [GROW_AT + 2, GROW_AT + 10], [ORANGE, COLORS.primary]);
    radius = Math.min(w, h) / 2;
  }
  if (frame >= TAP_AT) {
    // jelly on the press: a touch wider, a touch shorter
    w *= 1 + press * 0.04;
    h *= 1 - press * 0.1;
    color = interpolateColors(frame, [TAP_AT + 2, TAP_AT + 14], [COLORS.primary, COLORS.inkEmphasis]);
  }
  if (frame >= RISE_AT) {
    y = interpolate(toTop, [0, 1], [ORB_Y, ISLAND.y]);
    w = ratio(BTN.w, COMPACT.w, toIsland);
    h = ratio(BTN.h, COMPACT.h, toIsland);
    color = interpolateColors(frame, [RISE_AT, RISE_AT + 16], [COLORS.inkEmphasis, BLACK]);
    radius = Math.min(w, h) / 2;
  }
  if (frame >= OPEN_AT) {
    w = ratio(COMPACT.w, LIVE.w, open);
    h = ratio(COMPACT.h, LIVE.h, open);
    y = interpolate(open, [0, 1], [ISLAND.y - ISLAND.h / 2, LIVE.top]) + h / 2;
    radius = Math.min(h / 2, interpolate(open, [0, 1], [ISLAND.h / 2, LIVE.radius]));
  }
  if (frame >= ISL_TAP_AT && frame < OPEN_AT + 8) {
    w *= 1 - islPress * 0.05;
    h *= 1 - islPress * 0.08;
  }
  if (frame >= PHONE_AT) {
    w = ratio(LIVE.w, PHONE.w, phoneW);
    h = ratio(LIVE.h, PHONE.h, phoneH);
    y = interpolate(phoneH, [0, 1], [LIVE.top + LIVE.h / 2, PHONE.cy]);
    radius = Math.min(Math.min(w, h) / 2, interpolate(phoneH, [0, 1], [LIVE.radius, PHONE.radius]));
  }
  const phoneGone = frame >= DETACH_AT && fold >= 0.999;
  // the phone folds away into the line (scaling down around it)
  const foldOrigin = `${LINE.left + (LINE.w * BAR_AT_DETACH) / 2 - (540 - PHONE.w / 2)}px ${LINE.cy - PHONE_TOP}px`;

  const isPhone = frame >= PHONE_AT + 4;
  const screenW = w - 2 * PHONE.bezel;
  const screenH = h - 2 * PHONE.bezel;

  return (
    <AbsoluteFill style={{ fontFamily: "Inter" }}>
      {/* the orb winding up */}
      {drawn > 0 && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <circle cx={540} cy={ORB_Y} r={ring} fill="none" stroke={ORANGE} strokeWidth={ORB_STROKE} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - drawn} transform={`rotate(-90 540 ${ORB_Y})`} />
          <g transform={`translate(540 ${ORB_Y}) rotate(${turn}) scale(${voice}) translate(-540 ${-ORB_Y})`}>
            <path d={tanglePath(540, ORB_Y, tangleR, drawn, phase)} fill="none" stroke={ORANGE} strokeWidth={ORB_STROKE * 0.75} strokeLinejoin="round" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {/* the one shape: dot -> timer button -> island -> Live Activity -> phone -> island */}
      <div
        style={{
          position: "absolute",
          left: 540 - w / 2,
          top: y - h / 2,
          width: w,
          height: h,
          borderRadius: radius,
          backgroundColor: color,
          opacity: frame < GROW_AT ? dotIn : 1,
          transform: frame < GROW_AT ? `scale(${0.4 + 0.6 * dotIn})` : frame >= DETACH_AT ? `scale(${1 - fold})` : undefined,
          transformOrigin: frame >= DETACH_AT ? foldOrigin : undefined,
          display: phoneGone ? "none" : undefined,
          boxShadow: frame >= GROW_AT ? "0 24px 60px rgba(43,52,55,0.16)" : undefined,
          overflow: "hidden",
        }}
      >
        {/* button label: Start 40:00, then the countdown */}
        {frame >= GROW_AT + 12 && btnLabel > 0.001 && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 18, transform: `scale(${btnLabel})` }}>
            {!running ? (
              <>
                <svg width="44" height="44" viewBox="0 0 24 24">
                  <path d="M7 5v14l11-7z" fill="#fff" />
                </svg>
                <span style={{ fontSize: 56, fontWeight: 700, color: COLORS.white, fontVariantNumeric: "tabular-nums" }}>{mmss(STEP.seconds)}</span>
              </>
            ) : (
              <span style={{ fontSize: 64, fontWeight: 700, color: COLORS.white, fontVariantNumeric: "tabular-nums", letterSpacing: -1, transform: `scale(${0.8 + 0.2 * swap})` }}>{mmss(left)}</span>
            )}
          </div>
        )}

        {/* the island's wide pill: logo on the left, the time on the right */}
        {compact > 0.001 && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 34px" }}>
            <Img src={logoGreen} style={{ height: 44, transform: `scale(${compact})` }} />
            <span style={{ fontSize: 44, fontWeight: 700, color: ORANGE, fontVariantNumeric: "tabular-nums", transform: `scale(${compact})` }}>{mmss(left)}</span>
          </div>
        )}

        {/* the expanded Live Activity */}
        {frame >= OPEN_AT + 6 && frame < PHONE_AT + 10 && (
          <div style={{ position: "absolute", left: (w - LIVE.w) / 2, top: 0 }}>
            <LiveContent left={left} progress={progress} row={row} />
          </div>
        )}

        {/* the phone: the screen (off, then the lock screen) and its island */}
        {isPhone && (
          <div style={{ position: "absolute", left: PHONE.bezel, top: PHONE.bezel, width: screenW, height: screenH, borderRadius: Math.max(0, radius - PHONE.bezel), overflow: "hidden", backgroundColor: "#000" }}>
            {frame >= ON_AT && (
              <div style={{ position: "absolute", left: (screenW - SCREEN.w) / 2, top: 0, width: SCREEN.w, height: SCREEN.h, opacity: light }}>
                {/* wallpaper */}
                <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${COLORS.primary} 0%, ${COLORS.brandGreenDark} 100%)` }} />
                {/* date and clock */}
                <div style={{ position: "absolute", left: 0, right: 0, top: 120, display: "flex", flexDirection: "column", alignItems: "center", transform: `translateY(${(1 - clock) * 30}px) scale(${0.92 + 0.08 * clock})` }}>
                  <span style={{ fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>Friday, December 4</span>
                  <span style={{ fontSize: 180, fontWeight: 700, color: COLORS.white, letterSpacing: -4, lineHeight: 1.05 }}>6:12</span>
                </div>
                {/* the Live Activity, at the bottom of the lock screen */}
                {frame >= ON_AT + 14 && (
                  <div style={{ position: "absolute", left: 24, bottom: 200, width: LIVE.w * LOCK_LIVE_SCALE, height: LIVE.h * LOCK_LIVE_SCALE, transform: `translateY(${(1 - card) * 120}px) scale(${0.9 + 0.1 * card})`, opacity: interpolate(card, [0, 0.4], [0, 1], clamp) }}>
                    <div style={{ width: LIVE.w, height: LIVE.h, borderRadius: LIVE.radius, backgroundColor: BLACK, transform: `scale(${LOCK_LIVE_SCALE})`, transformOrigin: "0 0" }}>
                      <LiveContent left={left} progress={progress} hideBar={frame >= DETACH_AT} />
                    </div>
                  </div>
                )}
                {/* home indicator */}
                <div style={{ position: "absolute", left: "50%", bottom: 24, width: 200, height: 10, marginLeft: -100, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.85)" }} />
              </div>
            )}
            {/* the phone's own island, once it's tall enough to read as a phone */}
            <div style={{ position: "absolute", left: screenW / 2 - 70, top: 22, width: 140, height: 40, borderRadius: 20, backgroundColor: BLACK, transform: `scale(${interpolate(h, [700, 1100], [0, 1], clamp)})` }} />
          </div>
        )}
      </div>

      {/* fingertips: the tap on the button, the tap on the island, the swipe up on the lock screen */}
      {frame >= FINGER_AT && fingerOut < 1 && <Fingertip x={540} y={ORB_Y + (1 - finger) * 40} opacity={Math.min(1, finger) * (1 - fingerOut)} scale={1 - press * 0.15} />}
      {frame >= ISL_FINGER_AT && islFingerOut < 1 && <Fingertip x={540} y={ISLAND.y + (1 - islFinger) * 40} opacity={Math.min(1, islFinger) * (1 - islFingerOut)} scale={1 - islPress * 0.15} />}

      {/* the bar's line -> circle -> alarm clock (shaking) -> island */}
      {showLine && (
        <div style={{ position: "absolute", left: lx - lw / 2, top: ly - lh / 2, width: lw, height: lh, transform: `rotate(${shake}deg)`, transformOrigin: "50% 50%" }}>
          {/* bells and legs, behind the body */}
          {clockParts > 0.001 && (
            <svg width={lw} height={lh} viewBox="-50 -50 100 100" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              {[-1, 1].map((side) => (
                <g key={side} transform={`rotate(${side * 40}) translate(0 -50) scale(${clockParts}) translate(0 50)`}>
                  <path d="M -15 -50 A 15 15 0 0 1 15 -50 Z" transform="translate(0 -4)" fill={ORANGE} />
                  <line x1={side * 0} y1={-50} x2={side * 0} y2={-44} stroke={ORANGE} strokeWidth={5} strokeLinecap="round" />
                </g>
              ))}
              {[-1, 1].map((side) => (
                <line key={`leg${side}`} x1={side * 30} y1={38} x2={side * (30 + 12 * clockParts)} y2={38 + 16 * clockParts} stroke={ORANGE} strokeWidth={7} strokeLinecap="round" />
              ))}
            </svg>
          )}
          {/* the body */}
          <div style={{ position: "absolute", inset: 0, borderRadius: Math.min(lw, lh) / 2, backgroundColor: lcolor }} />
          {/* the face and hands */}
          {clockParts > 0.001 && (
            <svg width={lw} height={lh} viewBox="-50 -50 100 100" style={{ position: "absolute", inset: 0 }}>
              <circle r={39 * clockParts} fill={COLORS.white} />
              <g transform={`scale(${clockParts})`} stroke={COLORS.inkEmphasis} strokeLinecap="round">
                <line x1={0} y1={0} x2={0} y2={-26} strokeWidth={5} />
                <line x1={0} y1={0} x2={18} y2={0} strokeWidth={5} />
                <circle r={4} fill={COLORS.inkEmphasis} stroke="none" />
              </g>
            </svg>
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};

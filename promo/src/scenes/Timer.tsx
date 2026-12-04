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
// pill, logo left, time right. A tap on it opens into the Live Activity (like the app's: logo + step, the countdown, the step, the
// meal, a progress bar, the doneness check), then shrinks back into the island, where
// the notifications section picks up.

export const TIMER_FRAMES = 420;

const ORANGE = COLORS.accent;
const STEP = { n: 5, of: 5, title: "Simmer 40 minutes", meal: "Pork Adobo", check: "Until the pork is tender", seconds: 40 * 60 }; // SAMPLE
const BTN = { w: 600, h: 160 };
const LIVE = { w: 960, h: 360, top: 60, radius: 64 };
const COMPACT = { w: 600, h: ISLAND.h }; // the island with a timer running: one wider pill, logo left, time right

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
const CLOSE_AT = 346; // and back to the pill
const NARROW_AT = 384; // then the plain island, for the notifications

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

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
  const left = running ? STEP.seconds - Math.floor(ticking) - 1 : STEP.seconds;
  const progress = Math.max(ticking / STEP.seconds, running ? 0.06 : 0); // a visible sliver, like the app's bar at the start
  const swap = sp(TAP_AT + 4, { stiffness: 200, damping: 13 }); // the label springs into the countdown

  // --- 5. Up to the top, black, into the island.
  const toTop = sp(RISE_AT, { stiffness: 110, damping: 14 });
  const toIsland = sp(RISE_AT + 4, { stiffness: 130, damping: 13 });
  const labelOut = sp(RISE_AT - 2, { stiffness: 220, damping: 20 });

  // --- 6. The island opens into the Live Activity and closes back.
  const open = sp(OPEN_AT, { stiffness: 160, damping: 13 });
  const close = sp(CLOSE_AT, { stiffness: 170, damping: 14 });
  const narrow = sp(NARROW_AT, { stiffness: 150, damping: 14 });
  const islFinger = sp(ISL_FINGER_AT, { stiffness: 170, damping: 16 });
  const islFingerOut = interpolate(frame, [ISL_TAP_AT + 10, ISL_TAP_AT + 22], [0, 1], clamp);
  const islPressDown = interpolate(frame, [ISL_TAP_AT, ISL_TAP_AT + 4], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const islPress = frame >= ISL_TAP_AT && frame < OPEN_AT + 8 ? islPressDown * (1 - interpolate(frame, [OPEN_AT, OPEN_AT + 8], [0, 1], clamp)) : 0;
  // the compact pill's logo and time: in once it's up, out while it's expanded, back after
  const cIn = frame >= COMPACT_AT ? sp(COMPACT_AT, { stiffness: 170, damping: 12 }) : 0;
  const cOutOpen = frame >= OPEN_AT ? interpolate(frame, [OPEN_AT, OPEN_AT + 5], [0, 1], clamp) : 0;
  const cBack = frame >= CLOSE_AT + 8 ? sp(CLOSE_AT + 8, { stiffness: 170, damping: 12 }) : 0;
  const cOutEnd = frame >= NARROW_AT - 4 ? sp(NARROW_AT - 4, { stiffness: 260, damping: 22 }) : 0;
  const compact = frame < CLOSE_AT + 8 ? cIn * (1 - cOutOpen) : Math.max(0, cBack - cOutEnd);

  let x = 540;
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
    h = ratio(BTN.h, ISLAND.h, toIsland);
    color = interpolateColors(frame, [RISE_AT, RISE_AT + 16], [COLORS.inkEmphasis, BLACK]);
    radius = Math.min(w, h) / 2;
  }
  let o = 0; // 0 = island, 1 = Live Activity
  if (frame >= OPEN_AT) {
    o = frame < CLOSE_AT ? open : 1 - close;
    w = ratio(COMPACT.w, LIVE.w, o);
    h = ratio(COMPACT.h, LIVE.h, o);
    const top = interpolate(o, [0, 1], [ISLAND.y - ISLAND.h / 2, LIVE.top]);
    y = top + h / 2;
    radius = Math.min(h / 2, interpolate(o, [0, 1], [ISLAND.h / 2, LIVE.radius]));
  }
  if (frame >= NARROW_AT) w = ratio(COMPACT.w, ISLAND.w, narrow);
  if (frame >= ISL_TAP_AT && frame < OPEN_AT + 8) {
    w *= 1 - islPress * 0.05;
    h *= 1 - islPress * 0.08;
  }

  // The Live Activity's rows spring in one after another, and out together.
  const rows = [0, 1, 2, 3, 4].map((i) => {
    if (frame < OPEN_AT + 6) return 0;
    const inS = sp(OPEN_AT + 6 + i * 3, { stiffness: 170, damping: 14 });
    const outS = frame >= CLOSE_AT - 6 ? sp(CLOSE_AT - 6, { stiffness: 260, damping: 22 }) : 0;
    return Math.max(0, inS - outS);
  });
  const row = (i: number) => ({ opacity: interpolate(rows[i], [0, 0.4], [0, 1], clamp), transform: `translateY(${(1 - rows[i]) * 24}px) scale(${0.9 + 0.1 * rows[i]})`, transformOrigin: "left center" });

  const btnLabel = frame < RISE_AT - 2 ? (frame >= GROW_AT + 12 ? label : 0) : 1 - labelOut;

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

      {/* the one shape: dot -> timer button -> island -> Live Activity -> island */}
      <div
        style={{
          position: "absolute",
          left: x - w / 2,
          top: y - h / 2,
          width: w,
          height: h,
          borderRadius: radius,
          backgroundColor: color,
          opacity: frame < GROW_AT ? dotIn : 1,
          transform: frame < GROW_AT ? `scale(${0.4 + 0.6 * dotIn})` : undefined,
          boxShadow: frame >= GROW_AT ? "0 24px 60px rgba(43,52,55,0.16)" : undefined,
          overflow: "hidden",
        }}
      >
        {/* button label: Start 40:00, then the countdown */}
        {frame >= GROW_AT + 12 && frame < RISE_AT + 14 && btnLabel > 0.001 && (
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

        {/* compact: logo on the left, the time on the right */}
        {compact > 0.001 && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 34px" }}>
            <Img src={logoGreen} style={{ height: 44, transform: `scale(${compact})` }} />
            <span style={{ fontSize: 44, fontWeight: 700, color: ORANGE, fontVariantNumeric: "tabular-nums", transform: `scale(${compact})` }}>{mmss(left)}</span>
          </div>
        )}

        {/* the Live Activity */}
        {frame >= OPEN_AT + 6 && (
          <div style={{ position: "absolute", left: (w - LIVE.w) / 2, top: 0, width: LIVE.w, height: LIVE.h, padding: "40px 52px", boxSizing: "border-box" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", ...row(0) }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <Img src={logoGreen} style={{ height: 48 }} />
                <span style={{ fontSize: 32, fontWeight: 600, color: "rgba(255,255,255,0.7)" }}>
                  Step {STEP.n} of {STEP.of}
                </span>
              </div>
              <span style={{ fontSize: 76, fontWeight: 700, color: COLORS.white, fontVariantNumeric: "tabular-nums", letterSpacing: -1 }}>{mmss(left)}</span>
            </div>
            <div style={{ marginTop: 4, fontSize: 40, fontWeight: 700, color: COLORS.white, whiteSpace: "nowrap", ...row(1) }}>{STEP.title}</div>
            <div style={{ marginTop: 4, fontSize: 30, fontWeight: 500, color: "rgba(255,255,255,0.55)", ...row(2) }}>{STEP.meal}</div>
            <div style={{ marginTop: 26, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.14)", overflow: "hidden", ...row(3) }}>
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
        )}
      </div>

      {/* fingertip on the island */}
      {frame >= ISL_FINGER_AT && islFingerOut < 1 && (
        <div style={{ position: "absolute", left: 540 - 46, top: ISLAND.y - 46 + (1 - islFinger) * 40, width: 92, height: 92, borderRadius: 46, backgroundColor: "rgba(255,255,255,0.3)", border: "4px solid rgba(255,255,255,0.9)", boxShadow: "0 8px 20px rgba(43,52,55,0.3)", opacity: Math.min(1, islFinger) * (1 - islFingerOut), transform: `scale(${1 - islPress * 0.15})` }} />
      )}

      {/* fingertip on the button */}
      {frame >= FINGER_AT && fingerOut < 1 && (
        <div style={{ position: "absolute", left: 540 - 46, top: ORB_Y - 46 + (1 - finger) * 40, width: 92, height: 92, borderRadius: 46, backgroundColor: "rgba(255,255,255,0.3)", border: "4px solid rgba(255,255,255,0.9)", boxShadow: "0 8px 20px rgba(43,52,55,0.3)", opacity: Math.min(1, finger) * (1 - fingerOut), transform: `scale(${1 - press * 0.15})` }} />
      )}
    </AbsoluteFill>
  );
};

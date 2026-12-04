import { AbsoluteFill, Easing, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logoGreen from "../../../assets/icons/logo_clean.png";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { jump } from "../physics";
import { COLORS } from "../theme";
import { BLACK, ISLAND } from "./Notify";
import { DRAW_AT, DRIFT_FRAMES, ORB, ORB_DOT, ORB_STROKE, ORB_Y, SPEAK_AT, tanglePath, THUMP_PEAK_MAX, TURN_FRAMES, voiceAt, VOICE_FRAMES } from "./Voice";

// After the voice orb, one shape the whole way: the orb winds back into its dot, the dot
// hops and stretches into the step's timer button, and a tap starts it counting down.
// Then the user leaves the app: the running button grows into a phone, switched off,
// that lights up on its lock screen, the clock and the timer's Live Activity (like the
// app's: logo + step, the countdown, the step, the meal, a progress bar, the doneness
// check). A swipe up, and the phone shrinks into the Dynamic Island, where the
// notifications section picks up.

export const TIMER_FRAMES = 380;

const ORANGE = COLORS.accent;
const STEP = { n: 5, of: 5, title: "Simmer 40 minutes", meal: "Pork Adobo", check: "Until the pork is tender", seconds: 40 * 60 }; // SAMPLE
const BTN = { w: 600, h: 160 };
const PHONE = { w: 600, h: 1240, cy: 990, radius: 96, bezel: 14 };
const LIVE = { w: 960, h: 360 }; // drawn at this size, scaled to fit the lock screen
const LIVE_SCALE = (PHONE.w - 2 * PHONE.bezel - 48) / LIVE.w;
const PHONE_TOP = PHONE.cy - PHONE.h / 2;

const OUT_FRAMES = 19; // the orb winds up (VoiceOrb: 320 ms)
const BOUNCE_AT = 22;
const GROW_AT = 60; // dot -> button
const FINGER_AT = 104;
const TAP_AT = 114;
const PHONE_AT = 162; // the button grows into a phone, off
const ON_AT = 210; // it lights up: the lock screen
const SWIPE_AT = 300; // swipe up
const ISLAND_AT = 318; // the phone shrinks into the island

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Fingertip({ x, y, opacity, scale = 1 }: { x: number; y: number; opacity: number; scale?: number }) {
  return <div style={{ position: "absolute", left: x - 46, top: y - 46, width: 92, height: 92, borderRadius: 46, backgroundColor: "rgba(255,255,255,0.3)", border: "4px solid rgba(255,255,255,0.9)", boxShadow: "0 8px 20px rgba(43,52,55,0.3)", opacity, transform: `scale(${scale})` }} />;
}

// The Live Activity, as the app draws it.
function LiveActivity({ left, progress }: { left: number; progress: number }) {
  return (
    <div style={{ width: LIVE.w, height: LIVE.h, padding: "40px 52px", boxSizing: "border-box", borderRadius: 64, backgroundColor: BLACK }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Img src={logoGreen} style={{ height: 48 }} />
          <span style={{ fontSize: 32, fontWeight: 600, color: "rgba(255,255,255,0.7)" }}>
            Step {STEP.n} of {STEP.of}
          </span>
        </div>
        <span style={{ fontSize: 76, fontWeight: 700, color: COLORS.white, fontVariantNumeric: "tabular-nums", letterSpacing: -1 }}>{mmss(left)}</span>
      </div>
      <div style={{ marginTop: 4, fontSize: 40, fontWeight: 700, color: COLORS.white, whiteSpace: "nowrap" }}>{STEP.title}</div>
      <div style={{ marginTop: 4, fontSize: 30, fontWeight: 500, color: "rgba(255,255,255,0.55)" }}>{STEP.meal}</div>
      <div style={{ marginTop: 26, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.14)", overflow: "hidden" }}>
        <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 4, backgroundColor: ORANGE }} />
      </div>
      <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 16 }}>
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
  const left = running ? STEP.seconds - Math.floor(ticking) - 1 : STEP.seconds;
  const progress = Math.max(ticking / STEP.seconds, running ? 0.06 : 0); // a visible sliver, like the app's bar at the start
  const swap = sp(TAP_AT + 4, { stiffness: 200, damping: 13 }); // the label springs into the countdown

  // --- 5. Leaving the app: the button grows into a phone, off.
  const labelOut = sp(PHONE_AT - 4, { stiffness: 220, damping: 20 });
  const phoneW = sp(PHONE_AT, { stiffness: 130, damping: 14 });
  const phoneH = sp(PHONE_AT + 3, { stiffness: 110, damping: 13 });

  // --- 6. It lights up on the lock screen.
  const light = interpolate(frame, [ON_AT, ON_AT + 8], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const clock = sp(ON_AT + 2, { stiffness: 170, damping: 14 });
  const card = sp(ON_AT + 14, { stiffness: 160, damping: 13 });

  // --- 7. Swipe up: the lock screen slides away, and the phone shrinks into the island.
  const flick = interpolate(frame, [SWIPE_AT - 8, SWIPE_AT + 6], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const flickOn = frame >= SWIPE_AT - 14 && frame < SWIPE_AT + 12;
  const slide = sp(SWIPE_AT, { stiffness: 140, damping: 18 });
  const toTop = sp(ISLAND_AT, { stiffness: 110, damping: 15 });
  const toIsland = sp(ISLAND_AT, { stiffness: 120, damping: 13 });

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
  if (frame >= PHONE_AT) {
    w = ratio(BTN.w, PHONE.w, phoneW);
    h = ratio(BTN.h, PHONE.h, phoneH);
    y = interpolate(phoneH, [0, 1], [ORB_Y, PHONE.cy]);
    color = interpolateColors(frame, [PHONE_AT, PHONE_AT + 14], [COLORS.inkEmphasis, BLACK]);
    radius = Math.min(Math.min(w, h) / 2, PHONE.radius + (BTN.h / 2 - PHONE.radius) * (1 - Math.min(1, phoneH)));
  }
  if (frame >= ISLAND_AT) {
    w = ratio(PHONE.w, ISLAND.w, toIsland);
    h = ratio(PHONE.h, ISLAND.h, toIsland);
    y = interpolate(toTop, [0, 1], [PHONE.cy, ISLAND.y]);
    radius = Math.min(Math.min(w, h) / 2, interpolate(toIsland, [0, 1], [PHONE.radius, ISLAND.h / 2]));
  }

  const btnLabel = frame < PHONE_AT - 4 ? (frame >= GROW_AT + 12 ? label : 0) : 1 - labelOut;
  const isPhone = frame >= PHONE_AT + 6 && frame < ISLAND_AT + 4;
  // the screen inside the bezel; the lock screen sits on it at the phone's full size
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

      {/* the one shape: dot -> timer button -> phone -> island */}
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
          transform: frame < GROW_AT ? `scale(${0.4 + 0.6 * dotIn})` : undefined,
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

        {/* the phone: the screen (off, then the lock screen), the island */}
        {isPhone && (
          <div style={{ position: "absolute", left: PHONE.bezel, top: PHONE.bezel, width: screenW, height: screenH, borderRadius: Math.max(0, radius - PHONE.bezel), overflow: "hidden", backgroundColor: "#000" }}>
            {frame >= ON_AT && (
              <div style={{ position: "absolute", left: (screenW - (PHONE.w - 2 * PHONE.bezel)) / 2, top: 0, width: PHONE.w - 2 * PHONE.bezel, height: PHONE.h - 2 * PHONE.bezel, opacity: light, transform: `translateY(${-slide * PHONE.h}px)` }}>
                {/* wallpaper */}
                <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${COLORS.primary} 0%, ${COLORS.brandGreenDark} 100%)` }} />
                {/* date and clock */}
                <div style={{ position: "absolute", left: 0, right: 0, top: 120, display: "flex", flexDirection: "column", alignItems: "center", transform: `translateY(${(1 - clock) * 30}px) scale(${0.92 + 0.08 * clock})` }}>
                  <span style={{ fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>Friday, December 4</span>
                  <span style={{ fontSize: 180, fontWeight: 700, color: COLORS.white, letterSpacing: -4, lineHeight: 1.05 }}>6:12</span>
                </div>
                {/* the Live Activity, at the bottom of the lock screen */}
                {frame >= ON_AT + 14 && (
                  <div style={{ position: "absolute", left: 24, bottom: 200, width: LIVE.w * LIVE_SCALE, height: LIVE.h * LIVE_SCALE, transform: `translateY(${(1 - card) * 120}px) scale(${0.9 + 0.1 * card})`, opacity: interpolate(card, [0, 0.4], [0, 1], clamp) }}>
                    <div style={{ transform: `scale(${LIVE_SCALE})`, transformOrigin: "0 0" }}>
                      <LiveActivity left={left} progress={progress} />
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

      {/* fingertips: the tap on the button, then the swipe up on the lock screen */}
      {frame >= FINGER_AT && fingerOut < 1 && <Fingertip x={540} y={ORB_Y + (1 - finger) * 40} opacity={Math.min(1, finger) * (1 - fingerOut)} scale={1 - press * 0.15} />}
      {flickOn && <Fingertip x={540} y={PHONE_TOP + PHONE.h - 60 - flick * 520} opacity={interpolate(frame, [SWIPE_AT - 14, SWIPE_AT - 8, SWIPE_AT + 6, SWIPE_AT + 12], [0, 1, 1, 0], clamp)} />}
    </AbsoluteFill>
  );
};

import { AbsoluteFill, Easing, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logoGreen from "../../../assets/icons/logo_clean.png";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { COLORS, PROMO_SCALE } from "../theme";
import { BLACK, ISLAND } from "./Notify";
import { DRAW_AT, DRIFT_FRAMES, ORB, ORB_DOT, ORB_STROKE, ORB_Y, SPEAK_AT, tanglePath, THUMP_PEAK_MAX, TURN_FRAMES, voiceAt, VOICE_FRAMES } from "./Voice";

// After the voice orb: a step with a time. The orb winds back into its dot, which grows
// into the step's card with a Start button; a tap starts the timer. Swiping up leaves
// the app (home screen behind), and the timer carries on as a Live Activity out of the
// Dynamic Island (like the app's: logo + step, the countdown, the step, the meal, a
// progress bar, the doneness check). It shrinks back into the island, where the
// notifications section picks up.

export const TIMER_FRAMES = 380;

const ORANGE = COLORS.accent;
const STEP = { n: 5, of: 5, title: "Simmer 40 minutes", meal: "Pork Adobo", check: "Until the pork is tender", seconds: 40 * 60 }; // SAMPLE
const CARD = { w: 880, h: 600, cy: 990, radius: 56 };
const LIVE = { w: 960, h: 360, top: 60, radius: 64 };
const BLEED = { x: Math.ceil(((1 / PROMO_SCALE - 1) * 1080) / 2) + 2, y: Math.ceil(((1 / PROMO_SCALE - 1) * 1920) / 2) + 2 };

const OUT_FRAMES = 19; // the orb winds up (VoiceOrb: 320 ms)
const CARD_AT = 22;
const FINGER_AT = 72;
const TAP_AT = 82;
const SWIPE_AT = 140; // leave the app
const ISLAND_AT = SWIPE_AT + 14;
const LIVE_AT = ISLAND_AT + 12;
const BACK_AT = 320; // the Live Activity shrinks back into the island
const HOME_OUT_AT = BACK_AT + 10;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Home screen: plain outline icons (no real apps), like the earlier outro.
const ICON = 180;
const OUTLINE = "rgba(43,52,55,0.14)";
const iconX = (c: number) => 54 + ICON / 2 + c * (ICON + (1080 - 4 * ICON - 108) / 3);
const iconY = (r: number) => 560 + ICON / 2 + r * 300;

export const Timer = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- the orb winds back up into its dot (continuing the previous section)
  const g = VOICE_FRAMES + frame;
  const drawn = 1 - interpolate(frame, [0, OUT_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const voice = 1 + (voiceAt(g - SPEAK_AT) - 1) * interpolate(frame, [0, 10], [1, 0], clamp);
  const ring = ORB / 2 - ORB_STROKE;
  const tangleR = (ring * 0.85) / THUMP_PEAK_MAX;
  const phase = ((g - DRAW_AT) / DRIFT_FRAMES) * Math.PI * 2;
  const turn = ((g - DRAW_AT) / TURN_FRAMES) * 360;
  const dotIn = interpolate(drawn, [0, 0.25], [1, 0], clamp);

  // --- the dot grows into the step card (orange -> white)
  const grow = sp(CARD_AT, { stiffness: 120, damping: 15 });
  const cardW = ratio(ORB_DOT, CARD.w, grow);
  const cardH = ratio(ORB_DOT, CARD.h, grow);
  const cardY = interpolate(grow, [0, 1], [ORB_Y, CARD.cy]);
  const cardColor = interpolateColors(frame, [CARD_AT, CARD_AT + 16], [ORANGE, COLORS.white]);
  const content = sp(CARD_AT + 18, { stiffness: 140, damping: 16 });

  // --- tap Start: the button becomes the running timer
  const finger = sp(FINGER_AT, { stiffness: 170, damping: 16 });
  const fingerOut = interpolate(frame, [TAP_AT + 10, TAP_AT + 22], [0, 1], clamp);
  const pressDown = interpolate(frame, [TAP_AT, TAP_AT + 5], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const press = frame >= TAP_AT ? pressDown * (1 - sp(TAP_AT + 5, { stiffness: 170, damping: 12 })) : 0;
  const running = frame >= TAP_AT + 4;
  const left = running ? STEP.seconds - Math.floor((frame - (TAP_AT + 4)) / fps) - 1 : STEP.seconds;
  const progress = running ? (frame - (TAP_AT + 4)) / fps / STEP.seconds : 0;
  const shownProgress = Math.max(progress, running ? 0.06 : 0); // a visible sliver, like the app's bar at the start

  // --- swipe up: leave the app; the home screen shows behind
  const swipe = sp(SWIPE_AT, { stiffness: 110, damping: 18 });
  const leaving = frame >= SWIPE_AT;
  const home = interpolate(frame, [SWIPE_AT, SWIPE_AT + 14], [0, 1], clamp) * (1 - interpolate(frame, [HOME_OUT_AT, HOME_OUT_AT + 14], [0, 1], clamp));
  const flick = interpolate(frame, [SWIPE_AT - 6, SWIPE_AT + 6], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const flickOn = frame >= SWIPE_AT - 12 && frame < SWIPE_AT + 12;

  // --- the island, the Live Activity, and back to the island
  const islandIn = sp(ISLAND_AT, { stiffness: 200, damping: 18 });
  const open = sp(LIVE_AT, { stiffness: 150, damping: 15 });
  const close = sp(BACK_AT, { stiffness: 150, damping: 17 });
  const o = frame >= BACK_AT ? 1 - Math.min(1, close) : Math.min(1, open);
  const liveW = interpolate(o, [0, 1], [ISLAND.w, LIVE.w]);
  const liveH = interpolate(o, [0, 1], [ISLAND.h, LIVE.h]);
  const liveTop = interpolate(o, [0, 1], [ISLAND.y - ISLAND.h / 2, LIVE.top]);
  const liveContent = interpolate(o, [0.55, 1], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ fontFamily: "Inter" }}>
      {/* home screen (white, outline icons), reaching past the edges to fill the frame */}
      {home > 0 && (
        <div style={{ position: "absolute", left: -BLEED.x, right: -BLEED.x, top: -BLEED.y, bottom: -BLEED.y, backgroundColor: COLORS.white, opacity: home }}>
          {Array.from({ length: 12 }, (_, i) => {
            const c = i % 4;
            const r = Math.floor(i / 4);
            return (
              <div key={i} style={{ position: "absolute", left: BLEED.x + iconX(c) - ICON / 2, top: BLEED.y + iconY(r) - ICON / 2, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
                <div style={{ width: ICON, height: ICON, borderRadius: ICON * 0.225, border: `3px solid ${OUTLINE}`, boxSizing: "border-box" }} />
                <div style={{ width: 96, height: 16, borderRadius: 8, backgroundColor: OUTLINE }} />
              </div>
            );
          })}
          <div style={{ position: "absolute", left: BLEED.x + 40, right: BLEED.x + 40, bottom: BLEED.y + 60, height: 240, borderRadius: 72, border: `3px solid ${OUTLINE}`, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-around", padding: "0 30px" }}>
            {[0, 1, 2, 3].map((d) => (
              <div key={d} style={{ width: ICON, height: ICON, borderRadius: ICON * 0.225, border: `3px solid ${OUTLINE}`, boxSizing: "border-box" }} />
            ))}
          </div>
        </div>
      )}

      {/* the orb winding up */}
      {drawn > 0 && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <circle cx={540} cy={ORB_Y} r={ring} fill="none" stroke={ORANGE} strokeWidth={ORB_STROKE} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - drawn} transform={`rotate(-90 540 ${ORB_Y})`} />
          <g transform={`translate(540 ${ORB_Y}) rotate(${turn}) scale(${voice}) translate(-540 ${-ORB_Y})`}>
            <path d={tanglePath(540, ORB_Y, tangleR, drawn, phase)} fill="none" stroke={ORANGE} strokeWidth={ORB_STROKE * 0.75} strokeLinejoin="round" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {/* the dot, then the step card (in the app), which slides up and away when leaving */}
      {frame < CARD_AT + 1 ? (
        <div style={{ position: "absolute", left: 540 - ORB_DOT / 2, top: ORB_Y - ORB_DOT / 2, width: ORB_DOT, height: ORB_DOT, borderRadius: "50%", backgroundColor: ORANGE, opacity: dotIn, transform: `scale(${0.4 + 0.6 * dotIn})` }} />
      ) : (
        swipe < 0.999 && (
          <div
            style={{
              position: "absolute",
              left: 540 - cardW / 2,
              top: cardY - cardH / 2 - (leaving ? swipe * 1500 : 0),
              width: cardW,
              height: cardH,
              borderRadius: Math.min(Math.min(cardW, cardH) / 2, CARD.radius),
              backgroundColor: cardColor,
              boxShadow: "0 30px 70px rgba(43,52,55,0.14), 0 2px 6px rgba(43,52,55,0.05)",
              transform: `scale(${leaving ? 1 - swipe * 0.35 : 1})`,
              opacity: leaving ? 1 - interpolate(swipe, [0.6, 1], [0, 1], clamp) : 1,
              overflow: "hidden",
            }}
          >
            <div style={{ position: "absolute", left: 0, top: 0, width: CARD.w, height: CARD.h, padding: "52px 60px", boxSizing: "border-box", opacity: interpolate(content, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - content) * 20}px)` }}>
              <div style={{ fontSize: 32, fontWeight: 600, color: COLORS.inkSubtle }}>Step {STEP.n} of {STEP.of}</div>
              <div style={{ marginTop: 14, fontSize: 64, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.5 }}>{STEP.title}</div>
              <div style={{ marginTop: 10, fontSize: 36, fontWeight: 500, color: COLORS.inkSubtle }}>{STEP.check}</div>
              {/* Start -> the running timer */}
              <div style={{ position: "absolute", left: 60, right: 60, bottom: 56 }}>
                <div style={{ height: 120, borderRadius: 60, backgroundColor: running ? COLORS.inkEmphasis : COLORS.primary, display: "flex", alignItems: "center", justifyContent: "center", gap: 16, transform: `scale(${1 - press * 0.05})` }}>
                  {!running && (
                    <svg width="40" height="40" viewBox="0 0 24 24">
                      <path d="M7 5v14l11-7z" fill="#fff" />
                    </svg>
                  )}
                  <span style={{ fontSize: 46, fontWeight: 700, color: COLORS.white, fontVariantNumeric: "tabular-nums" }}>{running ? mmss(left) : `Start ${mmss(STEP.seconds)}`}</span>
                </div>
                {running && (
                  <div style={{ marginTop: 22, height: 10, borderRadius: 5, backgroundColor: "rgba(43,52,55,0.1)", overflow: "hidden" }}>
                    <div style={{ width: `${shownProgress * 100}%`, height: "100%", borderRadius: 5, backgroundColor: ORANGE }} />
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* the Dynamic Island -> Live Activity -> back to the island */}
      {frame >= ISLAND_AT && (
        <div
          style={{
            position: "absolute",
            left: 540 - liveW / 2,
            top: liveTop,
            width: liveW,
            height: liveH,
            borderRadius: Math.min(liveH / 2, interpolate(o, [0, 1], [ISLAND.h / 2, LIVE.radius])),
            backgroundColor: BLACK,
            transform: `scale(${frame < LIVE_AT ? islandIn : 1})`,
            boxShadow: "0 20px 50px rgba(0,0,0,0.18)",
            overflow: "hidden",
          }}
        >
          {liveContent > 0 && (
            <div style={{ position: "absolute", left: 0, top: 0, width: LIVE.w, height: LIVE.h, padding: "40px 52px", boxSizing: "border-box", opacity: liveContent }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <Img src={logoGreen} style={{ height: 48 }} />
                  <span style={{ fontSize: 32, fontWeight: 600, color: "rgba(255,255,255,0.7)" }}>
                    Step {STEP.n} of {STEP.of}
                  </span>
                </div>
                <span style={{ fontSize: 76, fontWeight: 700, color: COLORS.white, fontVariantNumeric: "tabular-nums", letterSpacing: -1 }}>{mmss(left)}</span>
              </div>
              <div style={{ marginTop: 4, fontSize: 40, fontWeight: 700, color: COLORS.white, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{STEP.title}</div>
              <div style={{ marginTop: 4, fontSize: 30, fontWeight: 500, color: "rgba(255,255,255,0.55)" }}>{STEP.meal}</div>
              <div style={{ marginTop: 26, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.14)", overflow: "hidden" }}>
                <div style={{ width: `${shownProgress * 100}%`, height: "100%", borderRadius: 4, backgroundColor: ORANGE }} />
              </div>
              <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 16 }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <span style={{ fontSize: 30, fontWeight: 500, color: "rgba(255,255,255,0.8)", whiteSpace: "nowrap" }}>{STEP.check}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* fingertips: the tap on Start, then the swipe up to leave */}
      {frame >= FINGER_AT && fingerOut < 1 && (
        <div style={{ position: "absolute", left: 540 - 46, top: CARD.cy + CARD.h / 2 - 56 - 60 - 46 + (1 - finger) * 40, width: 92, height: 92, borderRadius: 46, backgroundColor: "rgba(255,255,255,0.3)", border: "4px solid rgba(255,255,255,0.9)", boxShadow: "0 8px 20px rgba(43,52,55,0.3)", opacity: Math.min(1, finger) * (1 - fingerOut), transform: `scale(${1 - press * 0.15})` }} />
      )}
      {flickOn && (
        <div style={{ position: "absolute", left: 540 - 46, top: 1780 - flick * 520 - 46, width: 92, height: 92, borderRadius: 46, backgroundColor: "rgba(43,52,55,0.14)", border: "4px solid rgba(255,255,255,0.9)", boxShadow: "0 8px 20px rgba(43,52,55,0.3)", opacity: interpolate(frame, [SWIPE_AT - 12, SWIPE_AT - 6, SWIPE_AT + 6, SWIPE_AT + 12], [0, 1, 1, 0], clamp) }} />
      )}
    </AbsoluteFill>
  );
};

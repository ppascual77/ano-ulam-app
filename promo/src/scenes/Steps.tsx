import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { INGREDIENTS, SCALED_SERVINGS, STEPS } from "../recipe";
import { COLORS } from "../theme";
import { HEADER_TOP, PAD_X, RECIPE_CARD } from "./Ingredients";

// #8 Steps: the ingredient rows clear and the title becomes "Steps". A line draws down
// the card with a point per step; the travelling dot (from the badge) moves calmly down
// it, and each step's text rises in as the dot arrives. On the last step, "Simmer 40
// minutes", a small ring timer fills.

export const STEPS_FRAMES = 380;

const GREEN = COLORS.primary;
const ROW_H = 104;
const ROWS_TOP = 170;
const CARD_LEFT = 540 - RECIPE_CARD.w / 2;
const CARD_TOP = RECIPE_CARD.y - RECIPE_CARD.h / 2;
const LINE_X = CARD_LEFT + PAD_X + 30;
const LINE_TOP = CARD_TOP + 200;
const LINE_BOTTOM = CARD_TOP + RECIPE_CARD.h - 110;
const stepY = (i: number) => LINE_TOP + (i * (LINE_BOTTOM - LINE_TOP)) / (STEPS.length - 1);

const CLEAR_AT = 0;
const TITLE_AT = 10;
const LINE_AT = 16;
const LINE_FRAMES = 28;
const POINTS_AT = 26;
const DOT_AT = 50;
const MOVE = 32; // frames between steps
const PAUSE = 26; // frames resting on each step
const arriveAt = (i: number) => DOT_AT + 6 + i * (MOVE + PAUSE);
const TIMER_FRAMES = 60;

export const Steps = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // The dot's position: rests on a step, then eases (slow, faster, slow) to the next.
  let dotY = stepY(0);
  for (let i = 1; i < STEPS.length; i++) {
    const t = interpolate(frame, [arriveAt(i) - MOVE, arriveAt(i)], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
    if (t > 0) dotY = stepY(i - 1) + (stepY(i) - stepY(i - 1)) * t;
  }
  const dotIn = sp(DOT_AT, { stiffness: 170, damping: 12 });
  const lineDraw = interpolate(frame, [LINE_AT, LINE_AT + LINE_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const titleSwap = sp(TITLE_AT, { stiffness: 140, damping: 16 });
  const last = STEPS.length - 1;
  const timer = interpolate(frame, [arriveAt(last) + 10, arriveAt(last) + 10 + TIMER_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* the card */}
      <div
        style={{
          position: "absolute",
          left: CARD_LEFT,
          top: CARD_TOP,
          width: RECIPE_CARD.w,
          height: RECIPE_CARD.h,
          borderRadius: RECIPE_CARD.radius,
          backgroundColor: COLORS.white,
          boxShadow: "0 30px 70px rgba(43,52,55,0.14), 0 2px 6px rgba(43,52,55,0.05)",
          overflow: "hidden",
        }}
      >
        {/* title: Ingredients -> Steps */}
        <div style={{ position: "absolute", left: PAD_X, top: HEADER_TOP, height: 68, display: "flex", alignItems: "center" }}>
          <span style={{ position: "absolute", whiteSpace: "nowrap", fontSize: 52, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.2, opacity: 1 - Math.min(1, titleSwap), transform: `translateY(${-titleSwap * 30}px)`, filter: `blur(${Math.min(1, titleSwap) * 8}px)` }}>
            Ingredients
          </span>
          <span style={{ position: "absolute", whiteSpace: "nowrap", fontSize: 52, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.2, opacity: Math.min(1, titleSwap), transform: `translateY(${(1 - titleSwap) * 30}px)` }}>
            Steps
          </span>
        </div>

        {/* servings stepper and rows, clearing out */}
        {frame < 30 && (
          <>
            <div style={{ position: "absolute", right: PAD_X, top: HEADER_TOP, height: 68, display: "flex", alignItems: "center", gap: 14, padding: "0 0 0 8px", borderRadius: 34, backgroundColor: "rgba(43,52,55,0.05)", opacity: interpolate(frame, [CLEAR_AT, CLEAR_AT + 10], [1, 0], clamp) }}>
              <div style={{ width: 68, textAlign: "center", fontSize: 40, color: COLORS.inkSubtle }}>−</div>
              <span style={{ fontSize: 36, fontWeight: 700, color: COLORS.inkEmphasis }}>{SCALED_SERVINGS}</span>
              <span style={{ fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle }}>servings</span>
              <div style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: GREEN, color: COLORS.white, fontSize: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>+</div>
            </div>
            {INGREDIENTS.map((ing, i) => {
              const out = interpolate(frame, [CLEAR_AT + i * 2, CLEAR_AT + i * 2 + 12], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
              return (
                <div
                  key={ing.name}
                  style={{
                    position: "absolute",
                    left: PAD_X,
                    right: PAD_X,
                    top: ROWS_TOP + i * ROW_H,
                    height: ROW_H,
                    display: "flex",
                    alignItems: "center",
                    gap: 22,
                    borderBottom: i < INGREDIENTS.length - 1 ? "2px solid rgba(43,52,55,0.06)" : undefined,
                    opacity: 1 - out,
                    transform: `translateY(${out * 40}px)`,
                    filter: `blur(${out * 6}px)`,
                  }}
                >
                  <div style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(43,52,55,0.04)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Img src={ing.icon} style={{ width: 42, height: 42, objectFit: "contain" }} />
                  </div>
                  <span style={{ flex: 1, fontSize: 38, fontWeight: 500, color: COLORS.inkEmphasis }}>{ing.name}</span>
                  <span style={{ fontSize: 38, fontWeight: 600, color: COLORS.inkEmphasis }}>{ing.scaled}</span>
                </div>
              );
            })}
          </>
        )}

        {/* step texts, rising in as the dot arrives */}
        {STEPS.map((step, i) => {
          const s = sp(arriveAt(i) - 2, { stiffness: 140, damping: 15 });
          const d = sp(arriveAt(i) + 4, { stiffness: 140, damping: 15 });
          if (frame < arriveAt(i) - 2) return null;
          return (
            <div key={step.title} style={{ position: "absolute", left: LINE_X - CARD_LEFT + 62, top: stepY(i) - CARD_TOP - 30 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: interpolate(s, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - s) * 22}px)`, filter: `blur(${interpolate(s, [0, 0.6], [6, 0], clamp)}px)` }}>
                <span style={{ fontSize: 40, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -0.6, whiteSpace: "nowrap" }}>{step.title}</span>
                {step.timer && (
                  <svg width="52" height="52" viewBox="0 0 52 52">
                    <circle cx="26" cy="26" r="20" fill="none" stroke="rgba(43,52,55,0.1)" strokeWidth="6" />
                    <circle cx="26" cy="26" r="20" fill="none" stroke={COLORS.accent} strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - timer} transform="rotate(-90 26 26)" />
                  </svg>
                )}
              </div>
              <div style={{ marginTop: 4, fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle, whiteSpace: "nowrap", opacity: interpolate(d, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - d) * 18}px)` }}>
                {step.detail}
              </div>
            </div>
          );
        })}
      </div>

      {/* the line, its points, the progress and the travelling dot */}
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
        <line x1={LINE_X} y1={LINE_TOP} x2={LINE_X} y2={LINE_TOP + (LINE_BOTTOM - LINE_TOP) * lineDraw} stroke="rgba(43,52,55,0.1)" strokeWidth={6} strokeLinecap="round" />
        {frame >= DOT_AT && <line x1={LINE_X} y1={LINE_TOP} x2={LINE_X} y2={dotY} stroke={GREEN} strokeWidth={6} strokeLinecap="round" />}
        {STEPS.map((step, i) => {
          const pop = sp(POINTS_AT + i * 4, { stiffness: 200, damping: 12 });
          const reached = frame >= arriveAt(i);
          const fill = reached ? sp(arriveAt(i), { stiffness: 220, damping: 11 }) : 0;
          return (
            <g key={step.title} transform={`translate(${LINE_X} ${stepY(i)}) scale(${pop})`}>
              <circle r={14} fill={COLORS.white} stroke={reached ? GREEN : "rgba(43,52,55,0.2)"} strokeWidth={5} />
              {reached && <circle r={9 * Math.min(1.2, fill)} fill={GREEN} />}
            </g>
          );
        })}
        {frame >= DOT_AT && <circle cx={LINE_X} cy={dotY} r={17 * dotIn} fill={GREEN} />}
      </svg>
    </AbsoluteFill>
  );
};

import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { INGREDIENTS, SCALED_SERVINGS, STEPS } from "../recipe";
import { COLORS } from "../theme";
import { HEADER_TOP, PAD_X, RECIPE_CARD } from "./Ingredients";

// #8 Steps, as a deck of cards: the ingredients card turns over in 3D and its back is
// Step 1; two more cards slide out from behind it. Each card has a small "Step n of 5",
// a big number, a simple line icon, the step and a detail. After a beat the top card
// glides up and away with a slight tilt and the next comes forward, through all five.

export const DECK_FRAMES = 420;

const W = RECIPE_CARD.w;
const H = RECIPE_CARD.h;
const CX = 540;
const CY = RECIPE_CARD.y;
const ROW_H = 104;
const ROWS_TOP = 170;
const ICON_COLOR = COLORS.accent;

const FLIP_AT = 6;
const FLIP_HALF = 14; // frames per half turn
const DECK_AT = FLIP_AT + FLIP_HALF * 2 + 2;
const STEP0_AT = FLIP_AT + FLIP_HALF * 2;
const HOLD = 70; // frames each card stays on top
const SWIPE = 24;
const swipeAt = (i: number) => STEP0_AT + 40 + i * HOLD;

// Simple line icons (24×24 grid, round strokes), one per step.
const ICONS = [
  // pan
  <g key="pan">
    <circle cx="10" cy="13" r="7" />
    <path d="M17 13h5" />
  </g>,
  // garlic bulb
  <g key="garlic">
    <path d="M12 3c0 3-6 5-6 11a6 6 0 0 0 12 0c0-6-6-8-6-11z" />
    <path d="M12 9v11M9 12c0 4 1 6 3 8M15 12c0 4-1 6-3 8" />
  </g>,
  // bottle
  <g key="bottle">
    <path d="M10 2h4M10 2v4l-2 3v12h8V9l-2-3V2" />
    <path d="M8 13h8" />
  </g>,
  // leaf
  <g key="leaf">
    <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" />
    <path d="M5 19 13 11" />
  </g>,
  // pot with steam
  <g key="pot">
    <path d="M4 11h16v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" />
    <path d="M2 11h20M9 7c0-1 1-1 1-2M14 7c0-1 1-1 1-2" />
  </g>,
];

function StepFace({ i }: { i: number }) {
  const step = STEPS[i];
  return (
    <div style={{ position: "absolute", inset: 0, padding: "56px 64px", boxSizing: "border-box" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <span style={{ fontSize: 32, fontWeight: 600, color: COLORS.inkSubtle }}>
          Step {i + 1} of {STEPS.length}
        </span>
        <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke={ICON_COLOR} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          {ICONS[i]}
        </svg>
      </div>
      <div style={{ position: "absolute", left: 56, top: 190, fontSize: 380, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -16, lineHeight: 1 }}>{i + 1}</div>
      <div style={{ position: "absolute", left: 64, right: 64, bottom: 64 }}>
        <div style={{ fontSize: 64, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.6, lineHeight: 1.1 }}>{step.title}</div>
        <div style={{ marginTop: 14, fontSize: 36, fontWeight: 500, color: COLORS.inkSubtle }}>{step.detail}</div>
      </div>
    </div>
  );
}

function IngredientsFace() {
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", left: PAD_X, top: HEADER_TOP, height: 68, display: "flex", alignItems: "center", fontSize: 52, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.2 }}>Ingredients</div>
      <div style={{ position: "absolute", right: PAD_X, top: HEADER_TOP, height: 68, display: "flex", alignItems: "center", gap: 14, padding: "0 0 0 8px", borderRadius: 34, backgroundColor: "rgba(43,52,55,0.05)" }}>
        <div style={{ width: 68, textAlign: "center", fontSize: 40, color: COLORS.inkSubtle }}>−</div>
        <span style={{ fontSize: 36, fontWeight: 700, color: COLORS.inkEmphasis }}>{SCALED_SERVINGS}</span>
        <span style={{ fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle }}>servings</span>
        <div style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: COLORS.primary, color: COLORS.white, fontSize: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>+</div>
      </div>
      {INGREDIENTS.map((ing, i) => (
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
          }}
        >
          <div style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(43,52,55,0.04)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Img src={ing.icon} style={{ width: 42, height: 42, objectFit: "contain" }} />
          </div>
          <span style={{ flex: 1, fontSize: 38, fontWeight: 500, color: COLORS.inkEmphasis }}>{ing.name}</span>
          <span style={{ fontSize: 38, fontWeight: 600, color: COLORS.inkEmphasis }}>{ing.scaled}</span>
        </div>
      ))}
    </div>
  );
}

export const Deck = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // The flip: 0 -> 90° (ingredients side), then -90 -> 0° (Step 1 side).
  const half1 = interpolate(frame, [FLIP_AT, FLIP_AT + FLIP_HALF], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const half2 = interpolate(frame, [FLIP_AT + FLIP_HALF, FLIP_AT + FLIP_HALF * 2], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const flipped = frame >= FLIP_AT + FLIP_HALF;
  const rotY = flipped ? -90 * (1 - half2) : 90 * half1;

  // How far through the deck we are (continuous): each swipe adds one.
  let progress = 0;
  for (let i = 0; i < STEPS.length - 1; i++) {
    progress += interpolate(frame, [swipeAt(i), swipeAt(i) + SWIPE], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  }
  const deckIn = sp(DECK_AT, { stiffness: 120, damping: 18 });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {STEPS.map((_, k) => {
        const depth = k - progress;
        if (depth > 2.999 || depth < -1) return null;
        // Cards behind the top one wait in the stack (slightly lower and smaller).
        const behind = Math.max(0, depth);
        const stackY = behind * 44 * (k === 0 ? 1 : deckIn);
        const stackScale = 1 - behind * 0.05;
        const stackOpacity = k === 0 ? 1 : deckIn * interpolate(depth, [2, 2.999], [1, 0], clamp);
        // The top card leaving: up and away with a slight tilt.
        const leave = Math.max(0, -depth);
        const leaveY = -1500 * Easing.in(Easing.quad)(leave);
        const tilt = (k % 2 === 0 ? -1 : 1) * 9 * leave;
        const isTopFlipping = k === 0 && frame < FLIP_AT + FLIP_HALF * 2;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: CX - W / 2,
              top: CY - H / 2,
              width: W,
              height: H,
              zIndex: 10 - k,
              opacity: stackOpacity,
              transform: `perspective(2400px) translateY(${stackY + leaveY}px) rotate(${tilt}deg) scale(${stackScale}) rotateY(${isTopFlipping ? rotY : 0}deg)`,
              transformOrigin: "50% 100%",
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: RECIPE_CARD.radius,
                backgroundColor: COLORS.white,
                boxShadow: `0 30px 70px rgba(43,52,55,${0.1 + 0.04 * (1 - Math.min(1, behind))}), 0 2px 6px rgba(43,52,55,0.05)`,
                overflow: "hidden",
              }}
            >
              {k === 0 && !flipped ? <IngredientsFace /> : <StepFace i={k} />}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

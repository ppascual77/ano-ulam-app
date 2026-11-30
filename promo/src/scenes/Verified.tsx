import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { COLORS } from "../theme";
import { PIG, PiggySilhouette } from "./Savings";
import { type Cue } from "../sfx";

// #5 Verified: the piggy pulls itself into a ball, which is pulled up to the badge's
// centre while it fades from orange to the app's verified blue, then shrinks straight
// into a dot that runs calmly round a scalloped badge outline,
// drawing it, while the outline slowly turns on its own. When it closes, the badge fills
// and its check draws.

export const VERIFIED_FRAMES = 355;

const BLUE = COLORS.verified;
const ORANGE = COLORS.accent;
const PIG_C = { x: PIG.x, y: PIG.y - 10 };
export const BADGE = { x: 540, y: 900, r: 170 };
const BALL_R = 80;
const DOT_R = 13;
const STROKE = 12;
const SCALLOPS = 12;

const GATHER_AT = 2; // piggy squeezes in
const BALL_AT = 16; // ball formed
const PULL_AT = 24; // pulled up to the badge's centre, fading orange -> blue
const FADE_FRAMES = 26;
const DOT_AT = PULL_AT + 28; // then shrinks straight into the dot
const TRACE_AT = DOT_AT + 18;
const TRACE_FRAMES = 195; // slow, leaving room for the narration
const FILL_AT = TRACE_AT + TRACE_FRAMES;
const CHECK_AT = FILL_AT + 14;

// Scalloped edge: radius at angle θ (rounded bumps).
export const SCALLOP = 0.065;
const edgeR = (theta: number) => {
  const w = Math.cos(SCALLOPS * theta);
  return BADGE.r * (1 + SCALLOP * Math.sign(w) * Math.pow(Math.abs(w), 0.7));
};
// The badge's outline at any size and scallop depth (the next section smooths it into a circle).
export const BADGE_TURN = Math.PI / 3; // where the outline's slow turn ends
export function badgeOutline(cx: number, cy: number, r: number, scallop: number, rot = BADGE_TURN) {
  let d = "";
  for (let i = 0; i <= 360; i++) {
    const theta = (i / 360) * Math.PI * 2;
    const w = Math.cos(SCALLOPS * theta);
    const rr = r * (1 + scallop * Math.sign(w) * Math.pow(Math.abs(w), 0.7));
    const a2 = theta + rot - Math.PI / 2;
    d += `${i ? "L" : "M"}${(cx + rr * Math.cos(a2)).toFixed(1)},${(cy + rr * Math.sin(a2)).toFixed(1)}`;
  }
  return d + "Z";
}
const edgePoint = (theta: number, rot: number) => {
  const a = theta + rot - Math.PI / 2; // θ = 0 at the top
  const r = edgeR(theta);
  return [BADGE.x + r * Math.cos(a), BADGE.y + r * Math.sin(a)];
};
const edgePath = (from: number, to: number, rot: number, closed = false) => {
  const steps = Math.max(2, Math.ceil(((to - from) / (Math.PI * 2)) * 360));
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const [x, y] = edgePoint(from + ((to - from) * i) / steps, rot);
    d += `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return closed ? d + "Z" : d;
};

export const Verified = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Piggy gathers into a ball: a small anticipation swell, then it pulls in.
  const swell = interpolate(frame, [GATHER_AT, GATHER_AT + 6], [0, 0.05], { ...clamp, easing: Easing.out(Easing.quad) });
  const gather = interpolate(frame, [GATHER_AT + 6, BALL_AT + 2], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const pigScale = (1 + swell) * (1 - gather * 0.75);
  const ballIn = sp(BALL_AT - 4, { stiffness: 170, damping: 13 });

  // --- Pulled up to the badge's centre (a spring, so it's drawn in and settles), stretching
  // a little with the pull, while it fades from orange to blue.
  const pull = sp(PULL_AT, { stiffness: 110, damping: 14 });
  const pullVel = Math.abs(sp(PULL_AT + 1, { stiffness: 110, damping: 14 }) - pull);
  const ballY = interpolate(pull, [0, 1], [PIG_C.y, BADGE.y]);
  const stretchY = 1 + Math.min(0.14, pullVel * 1.6);
  const stretchX = 1 - Math.min(0.07, pullVel * 0.8);
  const ballColor = interpolateColors(frame, [PULL_AT, PULL_AT + FADE_FRAMES], [ORANGE, BLUE]);

  // --- Ball condenses into the dot and moves to the top of the outline.
  const toDot = sp(DOT_AT, { stiffness: 130, damping: 16 });
  const dotR = interpolate(toDot, [0, 1], [BALL_R, DOT_R]);

  // --- The outline turns slowly on its own while the dot traces it (slow, faster, slow).
  const rot = interpolate(frame, [DOT_AT, FILL_AT + 40], [0, BADGE_TURN], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const trace = interpolate(frame, [TRACE_AT, FILL_AT], [0, Math.PI * 2], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const [topX, topY] = edgePoint(0, rot);
  const dotX = frame < TRACE_AT ? interpolate(toDot, [0, 1], [BADGE.x, topX]) : edgePoint(trace, rot)[0];
  const dotY = frame < TRACE_AT ? interpolate(toDot, [0, 1], [BADGE.y, topY]) : edgePoint(trace, rot)[1];

  // --- Fill, pulse, check.
  const fill = sp(FILL_AT, { stiffness: 140, damping: 15 });
  const pulse = frame >= FILL_AT ? 1 + 0.05 * Math.sin(Math.min(1, sp(FILL_AT, { stiffness: 170, damping: 12 })) * Math.PI) : 1;
  const check = interpolate(frame, [CHECK_AT, CHECK_AT + 20], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  const ballPhase = frame >= BALL_AT - 4;
  const filled = frame >= FILL_AT;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
        {/* piggy pulling itself in */}
        {gather < 1 && (
          <g opacity={1 - interpolate(gather, [0.6, 1], [0, 1], clamp)} transform={`translate(${PIG_C.x} ${PIG_C.y}) scale(${pigScale}) translate(${-PIG_C.x} ${-PIG_C.y})`}>
            <PiggySilhouette />
          </g>
        )}

        {/* the badge outline, drawn by the dot, then filled */}
        <g transform={`translate(${BADGE.x} ${BADGE.y}) scale(${pulse}) translate(${-BADGE.x} ${-BADGE.y})`}>
          {filled && <path d={edgePath(0, Math.PI * 2, rot, true)} fill={BLUE} opacity={Math.min(1, fill)} transform={`translate(${BADGE.x} ${BADGE.y}) scale(${0.85 + 0.15 * Math.min(1, fill)}) translate(${-BADGE.x} ${-BADGE.y})`} />}
          {frame >= TRACE_AT && <path d={edgePath(0, Math.max(0.001, trace), rot, trace >= Math.PI * 2 - 0.001)} fill="none" stroke={BLUE} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" />}
          {check > 0 && (
            <path
              d={`M${BADGE.x - 60},${BADGE.y + 2} L${BADGE.x - 18},${BADGE.y + 44} L${BADGE.x + 64},${BADGE.y - 40}`}
              fill="none"
              stroke="#fff"
              strokeWidth={26}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - check}
            />
          )}
        </g>

        {/* the ball, then the dot */}
        {ballPhase && !filled && (
          <ellipse
            cx={frame < DOT_AT ? 540 : dotX}
            cy={frame < DOT_AT ? ballY : dotY}
            rx={frame < DOT_AT ? BALL_R * ballIn * stretchX : dotR}
            ry={frame < DOT_AT ? BALL_R * ballIn * stretchY : dotR}
            fill={ballColor}
          />
        )}
      </svg>
    </AbsoluteFill>
  );
};

export const VERIFIED_SFX: Cue[] = [
  { at: BALL_AT, sfx: "pop", vol: 0.7 },
  { at: DOT_AT, sfx: "pop-hi", vol: 0.45 },
  { at: FILL_AT, sfx: "pop", vol: 0.9 },
  { at: CHECK_AT + 6, sfx: "pop-hi", vol: 0.8 },
];

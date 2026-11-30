import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { drop } from "../physics";
import { COLORS } from "../theme";
import { PIG, PiggySilhouette } from "./Savings";

// #5 Verified: the piggy pulls itself into a ball, which is pulled up and falls back
// under gravity, settling with soft bounces as it turns from orange to the app's verified
// blue. The ball condenses into a dot that runs calmly round a scalloped badge outline,
// drawing it, while the outline slowly turns on its own. When it closes, the badge fills
// and its check draws.

export const VERIFIED_FRAMES = 330;

const BLUE = COLORS.verified;
const ORANGE = COLORS.accent;
const PIG_C = { x: PIG.x, y: PIG.y - 10 };
const BADGE = { x: 540, y: 900, r: 170 };
const BALL_R = 80;
const DOT_R = 13;
const STROKE = 12;
const SCALLOPS = 12;

const GATHER_AT = 2; // piggy squeezes in
const BALL_AT = 16; // ball formed
const PULL_AT = 24; // pulled up
const PULL_FRAMES = 20;
const FALL_AT = PULL_AT + PULL_FRAMES;
const FALL_FRAMES = 18;
const DOT_AT = FALL_AT + FALL_FRAMES + 30; // after the bounces settle
const TRACE_AT = DOT_AT + 22;
const TRACE_FRAMES = 130;
const FILL_AT = TRACE_AT + TRACE_FRAMES;
const CHECK_AT = FILL_AT + 14;

// Scalloped edge: radius at angle θ (rounded bumps).
const edgeR = (theta: number) => {
  const w = Math.cos(SCALLOPS * theta);
  return BADGE.r * (1 + 0.065 * Math.sign(w) * Math.pow(Math.abs(w), 0.7));
};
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

  // --- Pulled up (eases out to the top), then falls with gravity and bounces softly.
  const pull = interpolate(frame, [PULL_AT, FALL_AT], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const pullStretch = frame >= PULL_AT && frame < FALL_AT ? Math.sin(pull * Math.PI) * 0.12 : 0;
  const apexY = BADGE.y - 300;
  const startY = PIG_C.y;
  const fallHeight = BADGE.y - apexY;
  const d = drop(frame - FALL_AT, fallHeight, FALL_FRAMES, 0.35);
  let squash = 0;
  for (const hit of d.impacts) squash += (hit.speed / ((2 * fallHeight) / FALL_FRAMES)) * 0.2 * (1 - sp(FALL_AT + hit.frame, { stiffness: 240, damping: 12 }));
  const fallSmear = frame >= FALL_AT && d.height > 0.5 ? (Math.abs(d.velocity) / ((2 * fallHeight) / FALL_FRAMES)) * 0.12 : 0;
  const ballY = frame < FALL_AT ? startY + (apexY - startY) * pull : BADGE.y - d.height;
  // Blue rises through the ball like liquid (a clean wipe, no muddy orange/blue mix).
  const blueFill = interpolate(frame, [PULL_AT + 4, FALL_AT + 8], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const stretchY = 1 + pullStretch + fallSmear - squash;
  const stretchX = 1 - (pullStretch + fallSmear) * 0.5 + squash * 0.8;

  // --- Ball condenses into the dot and moves to the top of the outline.
  const toDot = sp(DOT_AT, { stiffness: 130, damping: 16 });
  const dotR = interpolate(toDot, [0, 1], [BALL_R, DOT_R]);

  // --- The outline turns slowly on its own while the dot traces it (slow, faster, slow).
  const rot = interpolate(frame, [DOT_AT, FILL_AT + 40], [0, Math.PI / 3], { ...clamp, easing: Easing.inOut(Easing.sin) });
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
        {ballPhase && !filled && (() => {
          const cx = frame < DOT_AT ? 540 : dotX;
          const cy = frame < DOT_AT ? ballY + BALL_R * ballIn * (1 - stretchY) : dotY;
          const rx = frame < DOT_AT ? BALL_R * ballIn * stretchX : dotR;
          const ry = frame < DOT_AT ? BALL_R * ballIn * stretchY : dotR;
          const level = cy + ry - blueFill * 2 * ry; // top of the blue
          return (
            <g>
              <defs>
                <clipPath id="blueRise">
                  <rect x={cx - rx - 2} y={level} width={rx * 2 + 4} height={ry * 2 + 4} />
                </clipPath>
              </defs>
              {blueFill < 1 && <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={ORANGE} />}
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={BLUE} clipPath={blueFill < 1 ? "url(#blueRise)" : undefined} />
            </g>
          );
        })()}
      </svg>
    </AbsoluteFill>
  );
};

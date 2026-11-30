import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { COLORS } from "../theme";
import { MacroCard, RING_R, RING_W, SEGMENTS, SMALL_PLATE } from "./Macros";
import { Box, BOX_Y, captionTop, MEAL_BOX, Plate } from "./Meal";
import { type Cue } from "../sfx";

// #4 Budget, as savings:
// 1. the plate blurs out; the macro arcs slide together into one green dot, which races
//    round the circumference twice and on its third lap traces the full circle;
// 2. the ring tumbles in 3D like Face ID's loading state; meanwhile everything else
//    (the box, the macros card) leaves, so only the ring is left in the middle;
// 3. it settles flat and a check draws inside;
// 4. the circle flips on its vertical axis: the back is a green ₱ coin;
// 5. the coin shrinks and rises; an orange piggy bank silhouette pops in below;
// 6. the coin turns edge-on and drops into the slot; the piggy squashes and wobbles.

export const SAVINGS_FRAMES = 514;

const CX = 540;
const GREEN = COLORS.primary;
const PIG_COLOR = COLORS.accent;
const BG = COLORS.background;

const ASSEMBLE_AT = 4; // arcs collapse into a dot
const ORBIT_AT = 24; // the dot starts going round
const LAPS = 3; // two laps, then a third that traces the circle
const FULL_AT = ORBIT_AT + 136; // circle closed: a calm orbit (150 frames sped up 10%)
const EXIT_AT = 30; // box and card leave while the dot goes round
const SPIN_AT = FULL_AT + 6;
const SETTLE_AT = SPIN_AT + 120; // a slow, calm tumble
const CHECK_AT = SETTLE_AT + 2;
const FLIP_AT = SETTLE_AT + 40;
const FLIP_FRAMES = 30;
const RISE_AT = FLIP_AT + FLIP_FRAMES + 4;
const PIG_AT = RISE_AT + 8;
const EDGE_AT = PIG_AT + 44;
const DROP_AT = EDGE_AT + 10;
const DROP_FRAMES = 16;
const HIT_AT = DROP_AT + DROP_FRAMES;

// The silhouette is drawn in the reference image's coordinates (about 950 wide),
// centred on (630, 390), and scaled into place.
export const PIG = { x: 540, y: 1030, s: 0.62 };
const toScreen = (x: number, y: number) => [PIG.x + (x - 630) * PIG.s, PIG.y + (y - 390) * PIG.s];
const [SLOT_X, SLOT_Y] = toScreen(655, 150);
const PIG_BOTTOM = toScreen(0, 745)[1];
const COIN_SMALL = 160;
const COIN_UP_Y = 540;

const point = (deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [CX + RING_R * Math.cos(a), BOX_Y + RING_R * Math.sin(a)];
};
const arc = (d0: number, d1: number) => {
  const [x0, y0] = point(d0);
  const [x1, y1] = point(d1);
  return `M${x0},${y0} A${RING_R},${RING_R} 0 ${d1 - d0 > 180 ? 1 : 0} 1 ${x1},${y1}`;
};

export function PiggySilhouette() {
  return (
    <g transform={`translate(${PIG.x} ${PIG.y}) scale(${PIG.s}) translate(-630 -390)`}>
      <g fill={PIG_COLOR}>
        <ellipse cx={612} cy={382} rx={385} ry={300} />
        <rect x={155} y={262} width={160} height={222} rx={56} />
        <path d="M335,150 L312,52 Q316,18 358,24 Q432,44 500,100 Z" />
        <path d="M360,560 L352,718 Q352,746 382,746 L480,746 Q506,746 518,724 L565,640 Z" />
        <path d="M700,640 L745,724 Q758,746 786,746 L878,746 Q906,746 903,716 L896,560 Z" />
      </g>
      <path d="M975,330 C1040,322 1052,252 1030,242 C1008,234 1004,278 1040,287 C1068,294 1092,286 1100,300" fill="none" stroke={PIG_COLOR} strokeWidth={34} strokeLinecap="round" />
      {/* cut-outs */}
      <path d="M552,150 Q652,124 758,172" fill="none" stroke={BG} strokeWidth={48} strokeLinecap="round" />
      <circle cx={368} cy={272} r={32} fill={BG} />
    </g>
  );
}

export const Savings = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number }) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // 1. Collapse to a dot, orbit, trace.
  const plateOut = interpolate(frame, [0, 14], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const assemble = Math.min(1, sp(ASSEMBLE_AT, { stiffness: 130, damping: 18 }));
  // slow start, faster in the middle, slow landing on the closed circle
  const orbitEase = Easing.inOut(Easing.cubic);
  const laps = interpolate(frame, [ORBIT_AT, FULL_AT], [0, LAPS], { ...clamp, easing: orbitEase });
  const lapSpeed = interpolate(frame + 1, [ORBIT_AT, FULL_AT], [0, LAPS], { ...clamp, easing: orbitEase }) - laps; // laps per frame
  const dotDeg = laps * 360;
  const tail = Math.min(40, lapSpeed * 360 * 2.2); // a soft trail, longer when faster
  const traced = Math.max(0, dotDeg - (LAPS - 1) * 360); // the last lap draws the ring
  const closePulse = frame >= FULL_AT ? 1 + 0.06 * Math.sin(Math.min(1, sp(FULL_AT, { stiffness: 170, damping: 12 })) * Math.PI) : 1;

  // 2. Tumble (decelerating to flat: ends on a multiple of π), while everything else leaves.
  // slow start, faster in the middle, slow landing as it lies flat
  const spinEase = Easing.inOut(Easing.cubic);
  const TURNS = 4; // in half-turns: two full turns (ends on a multiple of π, so it lies flat)
  const spinT = interpolate(frame, [SPIN_AT, SETTLE_AT], [0, 1], { ...clamp, easing: spinEase });
  const phi = spinT * Math.PI * TURNS;
  const tilt = interpolate(spinT, [0, 0.2, 1], [0, 24, 0]);
  const speed = Math.abs(interpolate(frame + 1, [SPIN_AT, SETTLE_AT], [0, 1], { ...clamp, easing: spinEase }) - spinT) * Math.PI * TURNS;
  const ring2 = interpolate(frame, [SPIN_AT, SPIN_AT + 20, SETTLE_AT - 36, SETTLE_AT], [0, 0.35, 0.35, 0], clamp);
  const bump = frame >= SETTLE_AT ? 1 + 0.05 * Math.sin(Math.min(1, sp(SETTLE_AT, { stiffness: 170, damping: 12 })) * Math.PI) : 1;
  const exit = interpolate(frame, [EXIT_AT, EXIT_AT + 22], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  // 3. Check.
  const check = interpolate(frame, [CHECK_AT, CHECK_AT + 20], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  // 4. Flip to the coin.
  const flipT = interpolate(frame, [FLIP_AT, FLIP_AT + FLIP_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const flipX = Math.max(0.02, Math.abs(Math.cos(flipT * Math.PI)));
  const coinSide = flipT > 0.5;

  // 5. Coin shrinks and rises; the piggy pops in.
  const rise = sp(RISE_AT, { stiffness: 120, damping: 15 });
  const coinD = ratio((RING_R + RING_W / 2) * 2, COIN_SMALL, rise);
  const pigIn = sp(PIG_AT, { stiffness: 150, damping: 12 });
  const pigTurn = interpolate(sp(PIG_AT, { stiffness: 110, damping: 11 }), [0, 1], [-10, 0]);

  // 6. Edge-on, drop, land.
  const edge = interpolate(frame, [EDGE_AT, EDGE_AT + 10], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const drop = interpolate(frame, [DROP_AT, HIT_AT], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const coinX = interpolate(rise, [0, 1], [CX, SLOT_X]);
  const coinY = frame < DROP_AT ? interpolate(rise, [0, 1], [BOX_Y, COIN_UP_Y]) : COIN_UP_Y + (SLOT_Y + COIN_SMALL / 2 + 6 - COIN_UP_Y) * drop;
  const coinScaleX = frame < RISE_AT ? flipX : 1 - edge * 0.82;
  const hit = frame >= HIT_AT ? 1 - sp(HIT_AT, { stiffness: 260, damping: 11 }) : 0;
  const wobble = frame >= HIT_AT ? 5 * Math.exp(-(frame - HIT_AT) / 14) * Math.sin((frame - HIT_AT) * 0.45) : 0;
  const squash = hit * 0.08;

  return (
    <AbsoluteFill style={{ backgroundColor: BG, fontFamily: "Inter" }}>
      {/* the box and the macros card, leaving while the ring spins */}
      {exit < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - exit, filter: `blur(${exit * 10}px)`, transform: `scale(${1 - exit * 0.15})`, transformOrigin: `540px ${BOX_Y}px` }}>
          <Box size={MEAL_BOX.size} radius={MEAL_BOX.radius} />
          <div style={{ position: "absolute", left: 0, right: 0, top: captionTop(MEAL_BOX.size) - 10, display: "flex", justifyContent: "center" }}>
            <MacroCard />
          </div>
        </div>
      )}

      {/* plate, leaving first */}
      {plateOut < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - plateOut, filter: `blur(${plateOut * 12}px)`, transform: `scale(${1 - plateOut * 0.35})`, transformOrigin: `540px ${BOX_Y}px` }}>
          <Plate d={SMALL_PLATE} />
        </div>
      )}

      {/* piggy bank */}
      {frame >= PIG_AT && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <g
            opacity={interpolate(pigIn, [0, 0.3], [0, 1], clamp)}
            transform={`translate(${PIG.x} ${PIG_BOTTOM}) rotate(${pigTurn + wobble}) scale(${pigIn * (1 + squash * 0.6)} ${pigIn * (1 - squash)}) translate(${-PIG.x} ${-PIG_BOTTOM})`}
          >
            <PiggySilhouette />
          </g>
        </svg>
      )}

      {/* ring -> tumble -> check (the front of the coin) */}
      {!coinSide && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <g transform={`translate(${CX} ${BOX_Y}) scale(${flipX} 1) translate(${-CX} ${-BOX_Y})`}>
            {frame < ORBIT_AT ? (
              // the arcs shrink along the circle and slide together at the top
              SEGMENTS.map((s) => {
                const mid = ((s.from + s.to) / 2) * 360;
                const target = mid > 180 ? 360 : 0;
                const d0 = interpolate(assemble, [0, 1], [s.from * 360 + 9, target]);
                const d1 = interpolate(assemble, [0, 1], [s.to * 360 - 9, target]);
                const color = interpolateColors(assemble, [0, 1], [s.color, GREEN]);
                if (d1 - d0 < 1) {
                  const [x, y] = point(d0);
                  return <circle key={s.key} cx={x} cy={y} r={RING_W / 2} fill={color} />;
                }
                return <path key={s.key} d={arc(d0, d1)} fill="none" stroke={color} strokeWidth={RING_W} strokeLinecap="round" />;
              })
            ) : frame < FULL_AT ? (
              // the dot racing round; on the last lap it traces the ring behind it
              <g>
                {traced > 1 && <path d={arc(0, traced)} fill="none" stroke={GREEN} strokeWidth={RING_W} strokeLinecap="round" />}
                {tail > 2 && traced <= 1 && <path d={arc(dotDeg - tail, dotDeg)} fill="none" stroke={GREEN} strokeOpacity={0.3} strokeWidth={RING_W * 0.8} strokeLinecap="round" />}
                {(() => {
                  const [x, y] = point(dotDeg);
                  return <circle cx={x} cy={y} r={(RING_W / 2) * 1.2} fill={GREEN} />;
                })()}
              </g>
            ) : frame < SPIN_AT ? (
              <circle cx={CX} cy={BOX_Y} r={RING_R * closePulse} fill="none" stroke={GREEN} strokeWidth={RING_W} />
            ) : (
              <g style={{ filter: `blur(${Math.min(1.2, speed * 1.4)}px)` }} transform={`translate(${CX} ${BOX_Y}) scale(${bump}) translate(${-CX} ${-BOX_Y})`}>
                <ellipse cx={CX} cy={BOX_Y} rx={Math.max(3, RING_R * Math.abs(Math.cos(phi)))} ry={RING_R} transform={`rotate(${tilt} ${CX} ${BOX_Y})`} fill="none" stroke={GREEN} strokeWidth={RING_W} />
                <ellipse
                  cx={CX}
                  cy={BOX_Y}
                  rx={Math.max(3, RING_R * Math.abs(Math.cos(phi + Math.PI / 2)))}
                  ry={RING_R}
                  transform={`rotate(${tilt + 64} ${CX} ${BOX_Y})`}
                  fill="none"
                  stroke={GREEN}
                  strokeWidth={RING_W * 0.75}
                  opacity={ring2}
                />
              </g>
            )}
            {check > 0 && (
              <path
                d={`M${CX - 92},${BOX_Y + 4} L${CX - 28},${BOX_Y + 66} L${CX + 96},${BOX_Y - 62}`}
                fill="none"
                stroke={GREEN}
                strokeWidth={30}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - check}
              />
            )}
          </g>
        </svg>
      )}

      {/* the coin (the back of the ring), clipped at the slot as it drops in */}
      {coinSide && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: frame >= DROP_AT ? SLOT_Y : 1920, overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              left: coinX - coinD / 2,
              top: coinY - coinD / 2,
              width: coinD,
              height: coinD,
              borderRadius: "50%",
              backgroundColor: GREEN,
              boxShadow: `inset 0 0 0 ${coinD * 0.05}px rgba(255,255,255,0.22), 0 ${coinD * 0.06}px ${coinD * 0.12}px rgba(40,96,70,0.3)`,
              transform: `scaleX(${coinScaleX})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span style={{ fontSize: coinD * 0.5, fontWeight: 700, color: COLORS.white, lineHeight: 1, marginTop: -coinD * 0.03 }}>₱</span>
          </div>
        </div>
      )}

    </AbsoluteFill>
  );
};

export const SAVINGS_SFX: Cue[] = [
  { at: ORBIT_AT, sfx: "tap-soft", vol: 0.4 },
  { at: FULL_AT, sfx: "pop", vol: 0.8 },
  { at: CHECK_AT + 4, sfx: "pop-hi", vol: 0.9 },
  { at: FLIP_AT + FLIP_FRAMES / 2, sfx: "tap", vol: 0.6 },
  { at: PIG_AT, sfx: "pop", vol: 0.8 },
  { at: HIT_AT, sfx: "clunk" },
];

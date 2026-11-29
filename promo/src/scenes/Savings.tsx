import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { CaptionSwap, clamp, ratio, Rise } from "../kit";
import { COLORS } from "../theme";
import { MacroCard, RING_R, RING_W, SEGMENTS, SMALL_PLATE } from "./Macros";
import { BOX_Y, CAPTION_NAME, captionTop, MEAL_BOX, Plate } from "./Meal";

// #4 Budget, as savings:
// 1. the plate blurs out; the macro arcs close their gaps and turn one green circle;
// 2. the ring tumbles in 3D like Face ID's loading state, slows and settles flat;
// 3. a check draws inside it ("Fits your budget");
// 4. the circle flips on its vertical axis: the back is an orange ₱ coin;
// 5. the coin shrinks and rises while the box morphs into a piggy bank;
// 6. the coin turns edge-on and drops into the slot; the piggy squashes and wobbles.

export const SAVINGS_FRAMES = 360;

const CX = 540;
const GREEN = COLORS.primary;
const COIN = COLORS.accent;

const ASSEMBLE_AT = 4;
const SPIN_AT = 26;
const SETTLE_AT = 110;
const CHECK_AT = SETTLE_AT + 2;
const FLIP_AT = 150;
const FLIP_FRAMES = 30;
const RISE_AT = FLIP_AT + FLIP_FRAMES + 4;
const PIG_AT = RISE_AT + 4;
const PARTS_AT = PIG_AT + 26;
const EDGE_AT = 246;
const DROP_AT = EDGE_AT + 10;
const DROP_FRAMES = 16;
const HIT_AT = DROP_AT + DROP_FRAMES;

const PIG = { cx: CX, cy: 1000, rx: 320, ry: 222 };
const SLOT_Y = PIG.cy - PIG.ry + 36;
const COIN_SMALL = 170;
const COIN_UP_Y = 540;

const point = (deg: number, r = RING_R) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(a), BOX_Y + r * Math.sin(a)];
};
const arc = (d0: number, d1: number) => {
  const [x0, y0] = point(d0);
  const [x1, y1] = point(d1);
  return `M${x0},${y0} A${RING_R},${RING_R} 0 ${d1 - d0 > 180 ? 1 : 0} 1 ${x1},${y1}`;
};

export const Savings = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number }) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // 1. Assemble.
  const plateOut = interpolate(frame, [0, 14], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const assemble = Math.min(1, sp(ASSEMBLE_AT, { stiffness: 120, damping: 16 }));

  // 2. Face ID-style tumble, decelerating to flat (ends on a multiple of π).
  const spinT = interpolate(frame, [SPIN_AT, SETTLE_AT], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const phi = spinT * Math.PI * 6;
  const tilt = interpolate(spinT, [0, 0.15, 1], [0, 38, 0]);
  const speed = Math.abs(interpolate(frame + 1, [SPIN_AT, SETTLE_AT], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) }) - spinT) * Math.PI * 6;
  const ring2 = interpolate(frame, [SPIN_AT, SPIN_AT + 10, SETTLE_AT - 26, SETTLE_AT], [0, 0.6, 0.6, 0], clamp);
  const bump = frame >= SETTLE_AT ? 1 + 0.05 * Math.sin(Math.min(1, sp(SETTLE_AT, { stiffness: 170, damping: 12 })) * Math.PI) : 1;

  // 3. Check.
  const check = interpolate(frame, [CHECK_AT, CHECK_AT + 20], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  // 4. Flip to the coin.
  const flipT = interpolate(frame, [FLIP_AT, FLIP_AT + FLIP_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const flipX = Math.max(0.02, Math.abs(Math.cos(flipT * Math.PI)));
  const coinSide = flipT > 0.5;

  // 5. Coin shrinks and rises; the box becomes the piggy bank.
  const rise = sp(RISE_AT, { stiffness: 120, damping: 15 });
  const coinD = ratio((RING_R + RING_W / 2) * 2, COIN_SMALL, rise);
  const pig = sp(PIG_AT, { stiffness: 120, damping: 14 });
  const bodyW = interpolate(pig, [0, 1], [MEAL_BOX.size, PIG.rx * 2]);
  const bodyH = interpolate(pig, [0, 1], [MEAL_BOX.size, PIG.ry * 2]);
  const bodyY = interpolate(pig, [0, 1], [BOX_Y, PIG.cy]);
  // Corner radii grow until the square is an ellipse.
  const bodyRx = interpolate(pig, [0, 1], [MEAL_BOX.radius, PIG.rx], clamp);
  const bodyRy = interpolate(pig, [0, 1], [MEAL_BOX.radius, PIG.ry], clamp);
  const part = (i: number) => sp(PARTS_AT + i * 3, { stiffness: 170, damping: 12 });

  // 6. Edge-on, drop, land.
  const edge = interpolate(frame, [EDGE_AT, EDGE_AT + 10], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const drop = interpolate(frame, [DROP_AT, HIT_AT], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const coinY = frame < DROP_AT ? interpolate(rise, [0, 1], [BOX_Y, COIN_UP_Y]) : COIN_UP_Y + (SLOT_Y + COIN_SMALL / 2 + 10 - COIN_UP_Y) * drop;
  const coinScaleX = coinSide ? (frame < RISE_AT ? flipX : 1 - edge * 0.8) : flipX;
  const hit = frame >= HIT_AT ? 1 - sp(HIT_AT, { stiffness: 260, damping: 11 }) : 0;
  const wobble = frame >= HIT_AT ? 5 * Math.exp(-(frame - HIT_AT) / 14) * Math.sin((frame - HIT_AT) * 0.45) : 0;
  const pigSquash = hit * 0.08;

  const ringVisible = frame < RISE_AT && !coinSide;
  const showPig = frame >= PIG_AT;
  const captionAOut = interpolate(frame, [PIG_AT, PIG_AT + 12], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* piggy legs, ears and tail sit behind the body */}
      {showPig && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <g transform={`rotate(${wobble} ${PIG.cx} ${PIG.cy + PIG.ry}) translate(0 ${pigSquash * PIG.ry})`}>
            {[-170, -78, 78, 170].map((dx, i) => (
              <rect
                key={dx}
                x={PIG.cx + dx - 36}
                y={PIG.cy + PIG.ry - 56}
                width={72}
                height={90 * part(i)}
                rx={30}
                fill={COLORS.white}
                stroke="rgba(43,52,55,0.09)"
                strokeWidth={2}
                style={{ filter: "drop-shadow(0 10px 14px rgba(43,52,55,0.12))" }}
              />
            ))}
            {/* ears */}
            {[
              { x: PIG.cx + 110, r: -10 },
              { x: PIG.cx + 30, r: -24 },
            ].map((e, i) => (
              <g key={i} transform={`translate(${e.x} ${PIG.cy - PIG.ry + 26}) rotate(${e.r}) scale(${part(4 + i) * 1.12})`}>
                <path d="M-48,10 Q-30,-70 0,-86 Q30,-70 48,10 Z" fill={COLORS.white} stroke="rgba(43,52,55,0.09)" strokeWidth={2} style={{ filter: "drop-shadow(0 8px 12px rgba(43,52,55,0.10))" }} />
                <path d="M-26,0 Q-16,-46 0,-58 Q16,-46 26,0 Z" fill={COIN} opacity={0.18} />
              </g>
            ))}
            {/* tail */}
            <path
              d={`M${PIG.cx - PIG.rx + 8},${PIG.cy - 20} c-40,-10 -60,30 -36,44 c22,12 30,-22 6,-26 c-20,-4 -34,18 -46,30`}
              fill="none"
              stroke="rgba(43,52,55,0.35)"
              strokeWidth={8}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - Math.min(1, part(6))}
            />
          </g>
        </svg>
      )}

      {/* the box / piggy body */}
      <div
        style={{
          position: "absolute",
          left: CX - bodyW / 2,
          top: bodyY - bodyH / 2,
          width: bodyW,
          height: bodyH,
          borderRadius: `${Math.min(bodyRx, bodyW / 2)}px / ${Math.min(bodyRy, bodyH / 2)}px`,
          backgroundColor: COLORS.white,
          // soft volume once it's the piggy
          backgroundImage: `radial-gradient(ellipse at 42% 30%, rgba(255,255,255,1) 45%, rgba(43,52,55,${0.07 * pig}) 100%)`,
          boxShadow: "0 38px 80px rgba(43,52,55,0.18), 0 2px 6px rgba(43,52,55,0.06)",
          transform: `rotate(${wobble}deg) scale(${1 + pigSquash * 0.6}, ${1 - pigSquash})`,
          transformOrigin: "50% 100%",
        }}
      />

      {/* face, snout and slot on top of the body */}
      {showPig && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <g transform={`rotate(${wobble} ${PIG.cx} ${PIG.cy + PIG.ry}) translate(0 ${pigSquash * PIG.ry})`}>
            <g transform={`translate(${PIG.cx + PIG.rx - 18} ${PIG.cy + 18}) scale(${part(7)})`}>
              <ellipse rx={64} ry={74} fill={COLORS.white} stroke="rgba(43,52,55,0.10)" strokeWidth={3} style={{ filter: "drop-shadow(0 6px 10px rgba(43,52,55,0.10))" }} />
              <ellipse cx={-16} cy={0} rx={9} ry={14} fill="rgba(43,52,55,0.55)" />
              <ellipse cx={18} cy={0} rx={9} ry={14} fill="rgba(43,52,55,0.55)" />
            </g>
            <circle cx={PIG.cx + 176} cy={PIG.cy - 54} r={13 * part(8)} fill={COLORS.inkEmphasis} />
            <circle cx={PIG.cx + 150} cy={PIG.cy + 40} r={34 * part(8)} fill={COIN} opacity={0.14} />
            <rect
              x={PIG.cx - 30 - 80 * part(9)}
              y={SLOT_Y - 10}
              width={160 * part(9)}
              height={20}
              rx={10}
              fill={COLORS.inkEmphasis}
            />
          </g>
        </svg>
      )}

      {/* plate, leaving */}
      {plateOut < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - plateOut, filter: `blur(${plateOut * 12}px)`, transform: `scale(${1 - plateOut * 0.35})`, transformOrigin: `540px ${BOX_Y}px` }}>
          <Plate d={SMALL_PLATE} />
        </div>
      )}

      {/* ring -> tumble -> check (front of the coin) */}
      {ringVisible && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <g transform={`translate(${CX} ${BOX_Y}) scale(${flipX} 1) translate(${-CX} ${-BOX_Y})`}>
            {frame < SPIN_AT ? (
              SEGMENTS.map((s) => (
                <path
                  key={s.key}
                  d={arc(s.from * 360 + 9 * (1 - assemble), s.to * 360 - 9 * (1 - assemble))}
                  fill="none"
                  stroke={interpolateColors(assemble, [0, 1], [s.color, GREEN])}
                  strokeWidth={RING_W}
                  strokeLinecap="round"
                />
              ))
            ) : (
              <g style={{ filter: `blur(${Math.min(2.5, speed * 2.2)}px)` }} transform={`translate(${CX} ${BOX_Y}) scale(${bump}) translate(${-CX} ${-BOX_Y})`}>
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

      {/* the coin (back of the ring), clipped at the slot as it drops in */}
      {coinSide && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: frame >= DROP_AT ? SLOT_Y : 1920, overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              left: CX - coinD / 2,
              top: coinY - coinD / 2,
              width: coinD,
              height: coinD,
              borderRadius: "50%",
              backgroundColor: COIN,
              boxShadow: `inset 0 0 0 ${coinD * 0.05}px rgba(255,255,255,0.28), 0 ${coinD * 0.06}px ${coinD * 0.12}px rgba(227,107,23,0.35)`,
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

      {/* captions */}
      <div style={{ opacity: 1 - captionAOut, filter: `blur(${captionAOut * 8}px)` }}>
        <CaptionSwap at={CHECK_AT + 4} top={captionTop(MEAL_BOX.size) - 10} from={<MacroCard />} to={<span style={CAPTION_NAME}>Fits your budget</span>} />
      </div>
      <Rise at={HIT_AT + 4} style={{ position: "absolute", left: 0, right: 0, top: PIG.cy + PIG.ry + 110, textAlign: "center" }}>
        <span style={CAPTION_NAME}>Save on every ulam</span>
      </Rise>
    </AbsoluteFill>
  );
};

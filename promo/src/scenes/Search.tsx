import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CUT_AFTER_TAP } from "../Beat2";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { BAR, BUTTON, COLORS, QUESTION, QUESTION_SIZE, SPRINGS } from "../theme";

// Search: picks up the moment send is tapped (same cut as beat 2).
// 1. The question blurs away; the white bar shrinks a little and darkens.
// 2. The bar reshapes into a dark squircle box.
// 3. The green send button slides to the middle and becomes a magnifying glass:
//    its fill drains into a glowing outline and the handle draws on.
// 4. A green ring revolves around it in 3D (gyroscope-style) while the magnifier
//    circles as if searching; "Finding meals…" sits under the box.
// 5. The ring slows and settles flat, the magnifier blurs out, a check draws in,
//    and the status becomes "Meals found".

export const SEARCH_FRAMES = 230;
export const SEARCH_TILE = { size: 420, radius: 98, y: 960 };

const INK = COLORS.inkEmphasis;
const GLOW = COLORS.glow;
const CX = 540;
const CY = SEARCH_TILE.y;
const PILL_W = 660; // the bar's width once it has shrunk, before it becomes the box
const K = SEARCH_TILE.size / 340; // glyphs were drawn for a 340 box; scale with the box
const LENS_R = 44 * K;
const LENS = { x: CX - 14 * K, y: CY - 14 * K };
const RING_R = 128 * K;

const DARKEN_AT = 4;
const BOX_AT = 26;
const BUTTON_AT = 10;
const DRAIN_AT = 20;
const HANDLE_AT = 36;
const SPIN_AT = 54;
const SETTLE_AT = 168; // ring lies flat
const CHECK_AT = SETTLE_AT - 4;

export const Search = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number }) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- 1 & 2: bar shrinks and darkens, then becomes the box.
  const darken = sp(DARKEN_AT, { stiffness: 140, damping: 18 });
  const box = sp(BOX_AT, { stiffness: 170, damping: 15 });
  const pillW = interpolate(darken, [0, 1], [BAR.w, PILL_W]);
  const w = frame < BOX_AT ? pillW : ratio(PILL_W, SEARCH_TILE.size, box);
  const h = frame < BOX_AT ? BAR.h : ratio(BAR.h, SEARCH_TILE.size, box);
  const radius = Math.min(h / 2, interpolate(box, [0, 1], [BAR.h / 2, SEARCH_TILE.radius], clamp));
  const fill = interpolateColors(darken, [0, 1], [COLORS.white, INK]);
  const textOut = interpolate(frame, [0, 12], [0, 1], clamp);

  // --- 3: button -> magnifying glass.
  const release = spring({ frame: frame + CUT_AFTER_TAP - 5, fps, config: SPRINGS.bouncy }); // finishing beat 1's tap
  const pressScale = 1 - (1 - release) * 0.14;
  const move = sp(BUTTON_AT, { stiffness: 130, damping: 17 });
  const startX = CX + BAR.w / 2 - (BAR.h - BUTTON) / 2 - BUTTON / 2;
  const lensX = interpolate(move, [0, 1], [startX, LENS.x]);
  const lensY = interpolate(move, [0, 1], [CY, LENS.y]);
  const lensR = ratio(BUTTON / 2, LENS_R, move) * pressScale;
  const drain = interpolate(frame, [DRAIN_AT, DRAIN_AT + 14], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const arrowOut = interpolate(frame, [6, 14], [0, 1], clamp);
  const handle = interpolate(frame, [HANDLE_AT, HANDLE_AT + 12], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });

  // --- 4: searching. The magnifier circles; the ring revolves in 3D and slows down.
  const searchAmp = interpolate(frame, [SPIN_AT, SPIN_AT + 16, SETTLE_AT - 22, SETTLE_AT - 6], [0, 1, 1, 0], clamp);
  const orbit = (frame - SPIN_AT) * 0.13;
  const ox = Math.cos(orbit) * 16 * K * searchAmp;
  const oy = Math.sin(orbit) * 16 * K * searchAmp;
  const spinT = interpolate(frame, [SPIN_AT, SETTLE_AT], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const phi = spinT * Math.PI * 6; // ends on a multiple of π: the ring lies flat
  const tilt = interpolate(spinT, [0, 1], [38, 0]);
  const speed = Math.abs(interpolate(frame + 1, [SPIN_AT, SETTLE_AT], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) }) - spinT) * Math.PI * 6;
  const ringIn = sp(SPIN_AT, { stiffness: 140, damping: 14 });
  const ring2Out = interpolate(frame, [SETTLE_AT - 30, SETTLE_AT], [1, 0], clamp);
  const ringBump = frame >= SETTLE_AT ? 1 + 0.06 * Math.sin(Math.min(1, sp(SETTLE_AT, SPRINGS.bouncy)) * Math.PI) : 1;

  // --- 5: magnifier out, check in.
  const glassOut = interpolate(frame, [SETTLE_AT - 10, SETTLE_AT + 4], [0, 1], clamp);
  const check = interpolate(frame, [CHECK_AT, CHECK_AT + 20], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  // --- Status line.
  const statusIn = sp(SPIN_AT + 6, SPRINGS.bouncy);
  const swap = sp(SETTLE_AT + 2, SPRINGS.morph);
  const swapping = frame >= SETTLE_AT + 2;

  const handleFrom = [lensX + ox + lensR * Math.SQRT1_2, lensY + oy + lensR * Math.SQRT1_2];
  const handleTo = [handleFrom[0] + 38 * K * Math.SQRT1_2, handleFrom[1] + 38 * K * Math.SQRT1_2];
  const glowFilter = `drop-shadow(0 0 10px ${GLOW}88)`;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* the bar / box */}
      <div
        style={{
          position: "absolute",
          left: CX - w / 2,
          top: CY - h / 2,
          width: w,
          height: h,
          borderRadius: radius,
          backgroundColor: fill,
          backgroundImage: `radial-gradient(circle at 50% 20%, rgba(255,255,255,${0.12 * darken}), rgba(255,255,255,0) 60%)`,
          boxShadow: `0 30px 70px rgba(0,0,0,${0.08 + 0.2 * darken}), inset 0 2px 0 rgba(255,255,255,${0.12 * darken})`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 56,
            top: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            fontSize: QUESTION_SIZE,
            fontWeight: 500,
            color: COLORS.inkEmphasis,
            letterSpacing: -0.5,
            whiteSpace: "nowrap",
            opacity: 1 - textOut,
            filter: `blur(${textOut * 10}px)`,
            transform: `translateX(${-textOut * 24}px)`,
          }}
        >
          {QUESTION}
        </div>
      </div>

      {/* glyphs */}
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {/* the ring(s), revolving */}
        {frame >= SPIN_AT && (
          <g
            style={{ filter: `${glowFilter} blur(${Math.min(2.5, speed * 2.2)}px)` }}
            opacity={interpolate(ringIn, [0, 0.4], [0, 1], clamp)}
            transform={`translate(${CX} ${CY}) scale(${interpolate(ringIn, [0, 1], [0.6, 1]) * ringBump})`}
          >
            <ellipse rx={Math.max(3, RING_R * Math.abs(Math.cos(phi)))} ry={RING_R} transform={`rotate(${tilt})`} fill="none" stroke={GLOW} strokeWidth={9 * K} />
            <ellipse
              rx={Math.max(3, RING_R * Math.abs(Math.cos(phi + Math.PI / 2)))}
              ry={RING_R}
              transform={`rotate(${tilt + 64})`}
              fill="none"
              stroke={GLOW}
              strokeWidth={7 * K}
              opacity={ring2Out * 0.7}
            />
          </g>
        )}

        {/* the button becoming the magnifying glass */}
        <g
          style={{ filter: drain > 0 ? glowFilter : undefined }}
          opacity={1 - glassOut}
          transform={`translate(${CX} ${CY}) scale(${1 - glassOut * 0.4}) translate(${-CX} ${-CY})`}
        >
          <circle cx={lensX + ox} cy={lensY + oy} r={lensR} fill={COLORS.primary} fillOpacity={1 - drain} stroke={GLOW} strokeWidth={10 * K * drain} />
          <path
            d="M12 19V5M5.5 11.5 12 5l6.5 6.5"
            transform={`translate(${lensX + ox - 29 * pressScale} ${lensY + oy - 29 * pressScale}) scale(${(58 / 24) * pressScale})`}
            stroke="#fff"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity={1 - arrowOut}
          />
          {handle > 0 && (
            <line
              x1={handleFrom[0]}
              y1={handleFrom[1]}
              x2={handleFrom[0] + (handleTo[0] - handleFrom[0]) * handle}
              y2={handleFrom[1] + (handleTo[1] - handleFrom[1]) * handle}
              stroke={GLOW}
              strokeWidth={12 * K}
              strokeLinecap="round"
            />
          )}
        </g>

        {/* the check */}
        {check > 0 && (
          <path
            d={`M${CX - 46 * K},${CY + 2 * K} L${CX - 14 * K},${CY + 34 * K} L${CX + 48 * K},${CY - 32 * K}`}
            fill="none"
            stroke={GLOW}
            strokeWidth={13 * K}
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - check}
            style={{ filter: glowFilter }}
          />
        )}
      </svg>

      {/* status */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: CY + SEARCH_TILE.size / 2 + 64,
          display: "flex",
          justifyContent: "center",
          opacity: interpolate(statusIn, [0, 0.5], [0, 1], clamp),
          transform: `translateY(${(1 - statusIn) * 30}px)`,
        }}
      >
        <div style={{ position: "relative", fontSize: 50, fontWeight: 600, color: COLORS.inkEmphasis }}>
          <div style={{ opacity: 1 - (swapping ? swap : 0), transform: `translateY(${-(swapping ? swap : 0) * 30}px)` }}>Finding meals…</div>
          {swapping && (
            <div style={{ position: "absolute", left: 0, right: 0, top: 0, textAlign: "center", whiteSpace: "nowrap", opacity: swap, transform: `translateY(${(1 - swap) * 30}px)` }}>
              Meals found
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CUT_AFTER_TAP } from "../Beat1";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { BAR, BUTTON, COLORS, QUESTION, QUESTION_SIZE, SPRINGS } from "../theme";
import { type Cue } from "../sfx";

// Search: picks up the moment send is tapped (same cut as beat 2).
// 1. The question blurs away; the white bar shrinks a little.
// 2. The bar reshapes into a white squircle box with a soft shadow.
// 3. The green send button slides to the middle and becomes a magnifying glass:
//    its fill drains into an orange outline and the handle draws on.
// 4. The magnifier circles as if searching; "Finding meals…" sits under the box.
// 5. The magnifier blurs out, an orange check draws in, and the status becomes "Meals found".

export const SEARCH_FRAMES = 200;
export const SEARCH_TILE = { size: 420, radius: 98, y: 960 };

const ICON = COLORS.accent;
const CX = 540;
const CY = SEARCH_TILE.y;
const PILL_W = 660; // the bar's width once it has shrunk, before it becomes the box
const K = SEARCH_TILE.size / 340; // glyphs were drawn for a 340 box; scale with the box
// The check the section ends on (the next section starts from it).
export const checkPath = (cx: number, cy: number) =>
  `M${cx - 46 * K},${cy + 2 * K} L${cx - 14 * K},${cy + 34 * K} L${cx + 48 * K},${cy - 32 * K}`;
export const CHECK_STROKE = 13 * K;
const LENS_R = 44 * K;
const LENS = { x: CX - 14 * K, y: CY - 14 * K };

const BAR_SHRINK_AT = 4;
const BOX_AT = 26;
const BUTTON_AT = 10;
const DRAIN_AT = 20;
const HANDLE_AT = 36;
const SEARCH_AT = 50;
const SETTLE_AT = 140; // search done
const CHECK_AT = SETTLE_AT - 4;

export const Search = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number }) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- 1 & 2: bar shrinks, then becomes the box.
  const barShrink = sp(BAR_SHRINK_AT, { stiffness: 140, damping: 18 });
  const box = sp(BOX_AT, { stiffness: 170, damping: 15 });
  const pillW = interpolate(barShrink, [0, 1], [BAR.w, PILL_W]);
  const w = frame < BOX_AT ? pillW : ratio(PILL_W, SEARCH_TILE.size, box);
  const h = frame < BOX_AT ? BAR.h : ratio(BAR.h, SEARCH_TILE.size, box);
  const radius = Math.min(h / 2, interpolate(box, [0, 1], [BAR.h / 2, SEARCH_TILE.radius], clamp));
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

  // --- 4: searching. The magnifier circles.
  const searchAmp = interpolate(frame, [SEARCH_AT, SEARCH_AT + 14, SETTLE_AT - 20, SETTLE_AT - 4], [0, 1, 1, 0], clamp);
  const orbit = (frame - SEARCH_AT) * 0.15;
  const ox = Math.cos(orbit) * 16 * K * searchAmp;
  const oy = Math.sin(orbit) * 16 * K * searchAmp;

  // --- 5: magnifier out, check in.
  const glassOut = interpolate(frame, [SETTLE_AT - 10, SETTLE_AT + 4], [0, 1], clamp);
  const check = interpolate(frame, [CHECK_AT, CHECK_AT + 20], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  // --- Status line.
  const statusIn = sp(SEARCH_AT + 4, SPRINGS.bouncy);
  const swap = sp(SETTLE_AT + 2, SPRINGS.morph);
  const swapping = frame >= SETTLE_AT + 2;

  const handleFrom = [lensX + ox + lensR * Math.SQRT1_2, lensY + oy + lensR * Math.SQRT1_2];
  const handleTo = [handleFrom[0] + 38 * K * Math.SQRT1_2, handleFrom[1] + 38 * K * Math.SQRT1_2];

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
          backgroundColor: COLORS.white,
          boxShadow: `0 ${24 + 14 * box}px ${60 + 20 * box}px rgba(43,52,55,${0.12 + 0.06 * box}), 0 2px 6px rgba(43,52,55,0.06)`,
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
        {/* the button becoming the magnifying glass */}
        <g
          opacity={1 - glassOut}
          transform={`translate(${CX} ${CY}) scale(${1 - glassOut * 0.4}) translate(${-CX} ${-CY})`}
        >
          <circle cx={lensX + ox} cy={lensY + oy} r={lensR} fill={interpolateColors(drain, [0, 0.5], [COLORS.primary, ICON])} fillOpacity={1 - drain} stroke={ICON} strokeWidth={10 * K * drain} />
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
              stroke={ICON}
              strokeWidth={12 * K}
              strokeLinecap="round"
            />
          )}
        </g>

        {/* the check */}
        {check > 0 && (
          <path
            d={checkPath(CX, CY)}
            fill="none"
            stroke={ICON}
            strokeWidth={CHECK_STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - check}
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

export const SEARCH_SFX: Cue[] = [
  { at: BOX_AT, sfx: "pop", vol: 0.8 },
  { at: HANDLE_AT + 6, sfx: "tap-soft", vol: 0.5 },
  { at: CHECK_AT + 4, sfx: "pop-hi", vol: 0.9 },
];

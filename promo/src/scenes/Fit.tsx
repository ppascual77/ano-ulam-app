import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { CaptionSwap, clamp, Rise } from "../kit";
import { MEAL } from "../meal";
import { COLORS } from "../theme";
import { MacroCard, RING_R, RING_W, SEGMENTS, SMALL_PLATE } from "./Macros";
import { Box, BOX_Y, CAPTION_NAME, captionTop, MEAL_BOX, Plate } from "./Meal";

// #4 Budget: the plate blurs out and the three macro arcs slide together into one grey
// 270° gauge track (the ring straightens into a dial). Ticks sweep in, turning into place
// with a compass-style overshoot; the price rises in the middle; a green fill sweeps up
// the gauge and stops short of the orange budget marker, which swings in last. The
// macros card gives way to "Fits your budget".

export const FIT_FRAMES = 230;

const PER_MEAL_BUDGET = 150; // ₱, SAMPLE: the viewer's budget per meal in this example
const GAUGE_START = -135; // degrees, 0 = top, clockwise; the opening is at the bottom
const GAUGE_SWEEP = 270;
const BUDGET_MARK = 0.9; // where the budget sits on the gauge
const FILL = (MEAL.pricePerServing / PER_MEAL_BUDGET) * BUDGET_MARK;
const TRACK = "rgba(43,52,55,0.08)";
const TICK_OUT = 254;
const TICKS = 55;

const MORPH_AT = 4;
const TICKS_AT = 18;
const PRICE_AT = 34;
const FILL_AT = 58;
const FILL_FRAMES = 30;
const MARKER_AT = 82;
const CAPTION_AT = 96;

const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [540 + r * Math.cos(a), BOX_Y + r * Math.sin(a)];
};
const arc = (d0: number, d1: number, r = RING_R) => {
  const [x0, y0] = polar(d0, r);
  const [x1, y1] = polar(d1, r);
  return `M${x0},${y0} A${r},${r} 0 ${d1 - d0 > 180 ? 1 : 0} 1 ${x1},${y1}`;
};
const gaugeDeg = (f: number) => GAUGE_START + f * GAUGE_SWEEP;

export const Fit = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  const plateOut = interpolate(frame, [2, 16], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const m = Math.min(1, sp(MORPH_AT, { stiffness: 110, damping: 16 }));
  const tickTurn = interpolate(sp(TICKS_AT, { stiffness: 100, damping: 11 }), [0, 1], [-50, 0]);
  const fill = interpolate(frame, [FILL_AT, FILL_AT + FILL_FRAMES], [0, FILL], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const marker = sp(MARKER_AT, { stiffness: 110, damping: 10 });
  const markerDeg = gaugeDeg(BUDGET_MARK) - (1 - marker) * 110;
  const markerIn = interpolate(frame, [MARKER_AT, MARKER_AT + 8], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <Box size={MEAL_BOX.size} radius={MEAL_BOX.radius} />

      {plateOut < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - plateOut, filter: `blur(${plateOut * 12}px)`, transform: `scale(${1 - plateOut * 0.35})`, transformOrigin: `540px ${BOX_Y}px` }}>
          <Plate d={SMALL_PLATE} />
        </div>
      )}

      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
        {/* macro arcs -> one grey gauge track */}
        {SEGMENTS.map((s) => {
          const d0 = interpolate(m, [0, 1], [s.from * 360 + 9, gaugeDeg(s.from)]);
          const d1 = interpolate(m, [0, 1], [s.to * 360 - 9, gaugeDeg(s.to)]);
          return (
            <path key={s.key} d={arc(d0, d1)} fill="none" stroke={interpolateColors(m, [0, 1], [s.color, TRACK])} strokeWidth={RING_W} strokeLinecap="round" />
          );
        })}

        {/* ticks, turning into place */}
        <g transform={`rotate(${tickTurn} 540 ${BOX_Y})`}>
          {Array.from({ length: TICKS }, (_, i) => {
            const major = i % 6 === 0;
            const deg = gaugeDeg(i / (TICKS - 1));
            const [x0, y0] = polar(deg, TICK_OUT);
            const [x1, y1] = polar(deg, TICK_OUT - (major ? 22 : 12));
            const on = interpolate(frame, [TICKS_AT + i * 0.45, TICKS_AT + i * 0.45 + 6], [0, 1], clamp);
            return (
              <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={COLORS.inkEmphasis} strokeOpacity={(major ? 0.7 : 0.25) * on} strokeWidth={major ? 4 : 2.5} strokeLinecap="round" />
            );
          })}
        </g>

        {/* the meal's cost, filling the gauge */}
        {fill > 0.001 && <path d={arc(gaugeDeg(0), gaugeDeg(fill))} fill="none" stroke={COLORS.primary} strokeWidth={RING_W} strokeLinecap="round" />}

        {/* budget marker, settling last */}
        {(() => {
          const [tx, ty] = polar(markerDeg, TICK_OUT - 6);
          return (
            <g opacity={markerIn} transform={`translate(${tx} ${ty}) rotate(${markerDeg})`}>
              <path d="M0,18 L-15,-10 Q0,-16 15,-10 Z" fill={COLORS.accent} />
            </g>
          );
        })()}
      </svg>

      {/* price in the middle */}
      <Rise at={PRICE_AT} distance={30} style={{ position: "absolute", left: 0, right: 0, top: BOX_Y - 70, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontSize: 96, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -2.5, lineHeight: 1 }}>₱{MEAL.pricePerServing}</div>
        <div style={{ marginTop: 10, fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle }}>per serving</div>
      </Rise>

      <CaptionSwap
        at={CAPTION_AT}
        top={captionTop(MEAL_BOX.size) - 10}
        from={<MacroCard />}
        to={
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
            <span style={CAPTION_NAME}>Fits your budget</span>
            <span style={{ fontSize: 32, fontWeight: 500, color: COLORS.inkSubtle }}>
              ₱{MEAL.pricePerServing} of your ₱{PER_MEAL_BUDGET} per meal
            </span>
          </div>
        }
      />
    </AbsoluteFill>
  );
};

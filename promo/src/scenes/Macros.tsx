import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { CaptionSwap, clamp } from "../kit";
import { MEAL } from "../meal";
import { COLORS } from "../theme";
import { Box, BOX_Y, CAPTION_NAME, captionTop, MEAL_BOX, Plate, PLATE } from "./Meal";
import { type Cue } from "../sfx";

// #3 Macros: the plate shrinks, an orange ring draws around it, then the ring splits
// into three arcs (protein, carbs, fat, sized by their share of calories) that take on
// the app's macro colours one after another, turning a little before settling. Under
// the box, the meal's name gives way to the three numbers counting up.

export const MACROS_FRAMES = 260;

export const SMALL_PLATE = 290;
export const RING_R = 206;
export const RING_W = 24;
const DRAW_AT = 18;
const DRAW_FRAMES = 26;
const SPLIT_AT = 50;
const STATS_AT = 64;

const MACROS = [
  { key: "protein", label: "Protein", grams: MEAL.proteinGrams, kcal: MEAL.proteinGrams * 4, color: COLORS.protein },
  { key: "carbs", label: "Carbs", grams: MEAL.carbsGrams, kcal: MEAL.carbsGrams * 4, color: COLORS.carbs },
  { key: "fat", label: "Fat", grams: MEAL.fatGrams, kcal: MEAL.fatGrams * 9, color: COLORS.fats },
];
const TOTAL = MACROS.reduce((n, m) => n + m.kcal, 0);
let acc = 0;
export const SEGMENTS = MACROS.map((m) => {
  const from = acc / TOTAL;
  acc += m.kcal;
  return { ...m, from, to: acc / TOTAL };
});

const point = (deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180; // 0° = top
  return [540 + RING_R * Math.cos(a), BOX_Y + RING_R * Math.sin(a)];
};
const arc = (d0: number, d1: number) => {
  const [x0, y0] = point(d0);
  const [x1, y1] = point(d1);
  return `M${x0},${y0} A${RING_R},${RING_R} 0 ${d1 - d0 > 180 ? 1 : 0} 1 ${x1},${y1}`;
};

// The macros card under the box: three columns with thin dividers. Each has a dot in its
// arc's colour, a label, and the grams (counting up from `at`). Exported for the next section.
export function MacroCard({ at = -1000 }: { at?: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        display: "flex",
        alignItems: "stretch",
        padding: "26px 12px",
        borderRadius: 40,
        backgroundColor: COLORS.white,
        boxShadow: "0 18px 44px rgba(43,52,55,0.10), 0 2px 6px rgba(43,52,55,0.05)",
      }}
    >
      {SEGMENTS.map((m, i) => {
        const start = at + i * 6;
        const n = interpolate(frame, [start, start + 24], [0, m.grams], { ...clamp, easing: Easing.out(Easing.cubic) });
        const dot = spring({ frame: frame - start, fps, config: { stiffness: 170, damping: 12, mass: 1 } });
        return (
          <div key={m.key} style={{ display: "flex", alignItems: "stretch" }}>
            {i > 0 && <div style={{ width: 2, backgroundColor: "rgba(43,52,55,0.08)", margin: "4px 0" }} />}
            <div style={{ width: 210, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: m.color, transform: `scale(${dot})` }} />
                <span style={{ fontSize: 28, fontWeight: 500, color: COLORS.inkSubtle }}>{m.label}</span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                <span style={{ fontSize: 56, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.5, fontVariantNumeric: "tabular-nums" }}>
                  {Math.round(n)}
                </span>
                <span style={{ fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle }}>g</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export const Macros = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  const shrink = sp(4, { stiffness: 130, damping: 16 });
  const plate = interpolate(shrink, [0, 1], [PLATE, SMALL_PLATE]);

  const draw = interpolate(frame, [DRAW_AT, DRAW_AT + DRAW_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const split = frame >= SPLIT_AT;
  // A small turn while it splits: out and back, no jump.
  const turn = 22 * (sp(SPLIT_AT, { stiffness: 120, damping: 14 }) - sp(SPLIT_AT + 10, { stiffness: 90, damping: 12 }));

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <Box size={MEAL_BOX.size} radius={MEAL_BOX.radius} />
      <Plate d={plate} />

      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
        <g transform={`rotate(${turn} 540 ${BOX_Y})`}>
          {!split && draw > 0 && (
            <circle
              cx={540}
              cy={BOX_Y}
              r={RING_R}
              fill="none"
              stroke={COLORS.accent}
              strokeWidth={RING_W}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - draw}
              transform={`rotate(-90 540 ${BOX_Y})`}
            />
          )}
          {split &&
            SEGMENTS.map((s, i) => {
              const t = sp(SPLIT_AT + i * 6, { stiffness: 120, damping: 15 });
              const gap = 9 * Math.min(1, t);
              const color = interpolateColors(Math.min(1, t), [0, 1], [COLORS.accent, s.color]);
              return (
                <path
                  key={s.key}
                  d={arc(s.from * 360 + gap, s.to * 360 - gap)}
                  fill="none"
                  stroke={color}
                  strokeWidth={RING_W}
                  strokeLinecap="round"
                />
              );
            })}
        </g>
      </svg>

      <CaptionSwap
        at={STATS_AT}
        top={captionTop(MEAL_BOX.size) - 10}
        from={<span style={CAPTION_NAME}>{MEAL.name}</span>}
        to={<MacroCard at={STATS_AT + 4} />}
      />
    </AbsoluteFill>
  );
};

export const MACROS_SFX: Cue[] = [
  { at: DRAW_AT, sfx: "tap-soft", vol: 0.4 },
  ...[0, 6, 12].map((d) => ({ at: SPLIT_AT + d, sfx: "pop-hi" as const, vol: 0.5 })),
  ...[0, 6, 12].map((d) => ({ at: STATS_AT + 4 + d, sfx: "tap-soft" as const, vol: 0.4 })),
];

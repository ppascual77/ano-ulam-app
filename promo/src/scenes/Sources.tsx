import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { MEAL } from "../meal";
import { COLORS } from "../theme";
import { PIG, PiggySilhouette } from "./Savings";

// #5 Sources: where the numbers come from. The piggy shrinks into a dot; the dot splits
// in two and each blooms into a card (Nutrition: FNRI · USDA, Market prices: DA daily
// wet market prices). A pill with the meal's numbers appears below, a line draws from
// each card into its number, a dot travels down each line, and the number pings.

export const SOURCES_FRAMES = 270;

const DOT = 44;
const CARD = { w: 440, h: 300, radius: 48, y: 760 };
const LEFT_X = 540 - CARD.w / 2 - 20;
const RIGHT_X = 540 + CARD.w / 2 + 20;
const PILL = { w: 660, h: 150, y: 1190 };
const PIG_CENTER = { x: PIG.x, y: PIG.y - 10 };

const SHRINK_AT = 2;
const SPLIT_AT = 22;
const BLOOM_AT = 44;
const CONTENT_AT = 56;
const CHECK_AT = 72;
const PILL_AT = 92;
const LINES_AT = 106;
const LINE_FRAMES = 26;
const FLOW_AT = LINES_AT + LINE_FRAMES + 2;
const FLOW_FRAMES = 20;

const SOURCES = [
  { x: LEFT_X, color: COLORS.primary, title: "Nutrition", sub: "FNRI · USDA", icon: "leaf" as const, to: 540 - PILL.w / 4 },
  { x: RIGHT_X, color: COLORS.accent, title: "Market prices", sub: "DA daily wet market prices", icon: "basket" as const, to: 540 + PILL.w / 4 },
];

// Line from a card's bottom to its number in the pill (a cubic Bézier), and a point on it.
const linePts = (fromX: number, toX: number) => {
  const y0 = CARD.y + CARD.h / 2;
  const y1 = PILL.y - PILL.h / 2;
  return [
    [fromX, y0],
    [fromX, y0 + 130],
    [toX, y1 - 110],
    [toX, y1],
  ] as const;
};
const bez = (p: readonly (readonly [number, number])[], t: number) => {
  const u = 1 - t;
  const x = u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0];
  const y = u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1];
  return [x, y];
};

function Icon({ kind, color }: { kind: "leaf" | "basket"; color: string }) {
  return (
    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {kind === "leaf" ? (
        <>
          <path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15" />
          <path d="M5 19 13 11" />
        </>
      ) : (
        <>
          <path d="M3 10h18l-2 9H5z" />
          <path d="M8 10l4-6 4 6" />
          <path d="M9 14v2M12 14v2M15 14v2" />
        </>
      )}
    </svg>
  );
}

export const Sources = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // Piggy -> dot.
  const shrink = interpolate(frame, [SHRINK_AT, SHRINK_AT + 18], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const dotIn = interpolate(frame, [SHRINK_AT + 10, SHRINK_AT + 18], [0, 1], clamp);

  // Split and bloom.
  const split = sp(SPLIT_AT, { stiffness: 120, damping: 15 });
  const bloom = sp(BLOOM_AT, { stiffness: 130, damping: 14 });
  const pill = sp(PILL_AT, { stiffness: 170, damping: 13 });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* the piggy shrinking away */}
      {shrink < 1 && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <g opacity={1 - dotIn} transform={`translate(${PIG_CENTER.x} ${PIG_CENTER.y}) scale(${1 - shrink * 0.94}) translate(${-PIG_CENTER.x} ${-PIG_CENTER.y})`}>
            <PiggySilhouette />
          </g>
        </svg>
      )}

      {/* lines from the cards into the numbers, then a dot travelling down each */}
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
        {SOURCES.map((s, i) => {
          const p = linePts(s.x, s.to);
          const draw = interpolate(frame, [LINES_AT + i * 4, LINES_AT + i * 4 + LINE_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
          const flow = interpolate(frame, [FLOW_AT + i * 4, FLOW_AT + i * 4 + FLOW_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
          const [fx, fy] = bez(p, flow);
          const d = `M${p[0][0]},${p[0][1]} C${p[1][0]},${p[1][1]} ${p[2][0]},${p[2][1]} ${p[3][0]},${p[3][1]}`;
          return (
            <g key={s.title}>
              {draw > 0 && <path d={d} fill="none" stroke={s.color} strokeOpacity={0.45} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />}
              {flow > 0 && flow < 1 && <circle cx={fx} cy={fy} r={11} fill={s.color} />}
            </g>
          );
        })}
      </svg>

      {/* the dot(s) and the cards they bloom into */}
      {frame >= SHRINK_AT + 10 &&
        SOURCES.map((s, i) => {
          const x = interpolate(split, [0, 1], [PIG_CENTER.x, s.x]);
          const y = interpolate(split, [0, 1], [PIG_CENTER.y, CARD.y]) - Math.sin(Math.min(1, split) * Math.PI) * 80;
          const w = frame < BLOOM_AT ? DOT : ratio(DOT, CARD.w, bloom);
          const h = frame < BLOOM_AT ? DOT : ratio(DOT, CARD.h, bloom);
          const radius = Math.min(Math.min(w, h) / 2, frame < BLOOM_AT ? DOT / 2 : interpolate(bloom, [0, 1], [DOT / 2, CARD.radius], clamp));
          const fill = frame < BLOOM_AT ? interpolateColors(split, [0, 1], [COLORS.accent, s.color]) : interpolateColors(Math.min(1, bloom * 1.6), [0, 1], [s.color, COLORS.white]);
          const content = sp(CONTENT_AT + i * 4, { stiffness: 140, damping: 16 });
          const check = sp(CHECK_AT + i * 6, { stiffness: 170, damping: 11 });
          return (
            <div
              key={s.title}
              style={{
                position: "absolute",
                left: x - w / 2,
                top: y - h / 2,
                width: w,
                height: h,
                borderRadius: radius,
                backgroundColor: fill,
                opacity: dotIn,
                boxShadow: frame >= BLOOM_AT ? `0 24px 60px rgba(43,52,55,${0.14 * Math.min(1, bloom)}), 0 2px 6px rgba(43,52,55,0.05)` : "none",
                overflow: "hidden",
              }}
            >
              {frame >= CONTENT_AT && (
                <div style={{ position: "absolute", inset: 0, padding: 34, opacity: interpolate(content, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - content) * 24}px)` }}>
                  <div style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: `${s.color}1A`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon kind={s.icon} color={s.color} />
                  </div>
                  <div style={{ marginTop: 26, fontSize: 40, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -0.8 }}>{s.title}</div>
                  <div style={{ marginTop: 6, fontSize: 28, fontWeight: 500, color: COLORS.inkSubtle, whiteSpace: "nowrap" }}>{s.sub}</div>
                  <div
                    style={{
                      position: "absolute",
                      right: 30,
                      top: 30,
                      width: 46,
                      height: 46,
                      borderRadius: 23,
                      backgroundColor: s.color,
                      transform: `scale(${check})`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5 10 17l9-10" />
                    </svg>
                  </div>
                </div>
              )}
            </div>
          );
        })}

      {/* the meal's numbers */}
      {frame >= PILL_AT && (
        <div
          style={{
            position: "absolute",
            left: 540 - PILL.w / 2,
            top: PILL.y - PILL.h / 2,
            width: PILL.w,
            height: PILL.h,
            borderRadius: PILL.h / 2,
            backgroundColor: COLORS.white,
            boxShadow: "0 24px 60px rgba(43,52,55,0.14), 0 2px 6px rgba(43,52,55,0.05)",
            transform: `scale(${pill})`,
            opacity: interpolate(pill, [0, 0.3], [0, 1], clamp),
            display: "flex",
            alignItems: "stretch",
          }}
        >
          {[
            { value: `${MEAL.proteinGrams} g`, label: "protein", color: COLORS.primary },
            { value: `₱${MEAL.pricePerServing}`, label: "per serving", color: COLORS.accent },
          ].map((n, i) => {
            const ping = sp(FLOW_AT + i * 4 + FLOW_FRAMES, { stiffness: 220, damping: 10 });
            const arrived = frame >= FLOW_AT + i * 4 + FLOW_FRAMES;
            return (
              <div key={n.label} style={{ flex: 1, display: "flex", alignItems: "center" }}>
                {i > 0 && <div style={{ width: 2, height: 80, backgroundColor: "rgba(43,52,55,0.08)" }} />}
                <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div
                    style={{
                      fontSize: 56,
                      fontWeight: 700,
                      letterSpacing: -1.5,
                      color: arrived ? n.color : COLORS.inkEmphasis,
                      transform: `scale(${arrived ? 1 + Math.sin(Math.min(1, ping) * Math.PI) * 0.12 : 1})`,
                    }}
                  >
                    {n.value}
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 500, color: COLORS.inkSubtle }}>{n.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};

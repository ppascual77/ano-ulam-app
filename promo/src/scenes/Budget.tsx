import { AbsoluteFill, Easing, Freeze, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import adobo from "../../../assets/mock-adobo-meal.jpg";
import egg from "../../../assets/icons/egg-icon.png";
import fish from "../../../assets/icons/fish-icon.png";
import pork from "../../../assets/icons/pork-icon.png";
import veg from "../../../assets/icons/vegetable.icon.png";
import { Beat2, BEAT2_FRAMES, CARD } from "../Beat2";
import { useInterFont } from "../fonts";
import { clamp, Handoff, Headline, ratio, Rise } from "../kit";
import { MEAL } from "../meal";
import { COLORS, SPRINGS } from "../theme";

// Budget, in the style of the reference's folder -> compass morph: the card shrinks
// into an app-icon tile and the tile itself never changes again; only its drawing does.
// The dish shrinks and blurs out, a budget dial fades in turned ~30°, swings back past
// straight and settles; the orange marker lands last. Meals then fill the dial's ring
// one by one, each nudging the dial a few degrees before it settles again.

export const BUDGET_FRAMES = 380;
export const BUDGET_TILE = { size: 560, radius: 132, y: 900 };

const S = BUDGET_TILE.size;
const C = S / 2; // dial centre inside the tile
const ARC_START = 135; // degrees, SVG convention (0 = right, clockwise): bottom-left
const ARC_SWEEP = 270; // gauge opening at the bottom
const TRACK_R = 186;
const TRACK_W = 26;
const TICK_R = 236;
const BUDGET_MARK = 0.9; // where the weekly budget sits on the ring

const SHRINK_AT = 4;
const DISH_OUT = 40;
const DIAL_IN = 46;
const MARKER_IN = 68;
const FILL_AT = 140;
const FILL_GAP = 34;
const FILL_FRAMES = 22;

const MEALS = [
  { icon: pork, label: "Pork Adobo", from: 0, to: 0.24 },
  { icon: veg, label: "Pinakbet", from: 0.255, to: 0.45 },
  { icon: fish, label: "Paksiw na Isda", from: 0.465, to: 0.65 },
  { icon: egg, label: "Tortang Talong", from: 0.665, to: 0.82 },
];

const polar = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};
const arcPath = (from: number, to: number, r: number) => {
  const a0 = ARC_START + from * ARC_SWEEP;
  const a1 = ARC_START + to * ARC_SWEEP;
  const [x0, y0] = polar(a0, r);
  const [x1, y1] = polar(a1, r);
  return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1}`;
};

export const Budget = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number } = SPRINGS.morph) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Card -> tile.
  const shrink = sp(SHRINK_AT, { stiffness: 120, damping: 18 });
  const w = ratio(CARD.w, S, shrink);
  const h = ratio(CARD.h, S, shrink);
  const y = interpolate(shrink, [0, 1], [1920 / 2, BUDGET_TILE.y]);
  const radius = Math.min(Math.min(w, h) / 2, interpolate(shrink, [0, 1], [CARD.radius, BUDGET_TILE.radius], clamp));

  // --- The dish shrinks and blurs out.
  const dishOut = interpolate(frame, [DISH_OUT, DISH_OUT + 16], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });

  // --- The dial comes in turned, swings back past straight, settles.
  const dialS = sp(DIAL_IN, { stiffness: 100, damping: 11 });
  const dialIn = interpolate(frame, [DIAL_IN, DIAL_IN + 14], [0, 1], clamp);
  let rotation = interpolate(dialS, [0, 1], [32, 0]);
  // Each meal nudges the dial a few degrees, then it settles (a damped swing).
  MEALS.forEach((_, i) => {
    const dt = frame - (FILL_AT + i * FILL_GAP);
    if (dt > 0) rotation += 4 * Math.exp(-dt / 12) * Math.sin(dt * 0.32);
  });
  const dialScale = interpolate(dialS, [0, 1], [0.8, 1]);

  // --- The marker swings in last.
  const markerS = sp(MARKER_IN, { stiffness: 110, damping: 10 });
  const markerAngle = ARC_START + BUDGET_MARK * ARC_SWEEP - (1 - markerS) * 110;
  const markerIn = interpolate(frame, [MARKER_IN, MARKER_IN + 8], [0, 1], clamp);

  // --- Centre text: the card's price first, then the count of meals planned.
  const filled = MEALS.filter((_, i) => frame >= FILL_AT + i * FILL_GAP + FILL_FRAMES / 2).length;
  const toCount = sp(FILL_AT + FILL_FRAMES / 2 - 4); // swaps in as "1", never "0"
  const countBump = filled > 0 ? sp(FILL_AT + (filled - 1) * FILL_GAP + FILL_FRAMES / 2, SPRINGS.bouncy) : 1;

  const ticks = Array.from({ length: 55 }, (_, i) => i);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <Headline words="Fits your budget." at={DIAL_IN + 10} />

      {/* the tile */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: y,
          width: w,
          height: h,
          marginLeft: -w / 2,
          marginTop: -h / 2,
          borderRadius: radius,
          backgroundColor: COLORS.white,
          backgroundImage: "radial-gradient(circle at 50% 35%, #FFFFFF 40%, #F7F8F8)",
          boxShadow: "0 30px 70px rgba(40,96,70,0.16), 0 2px 6px rgba(43,52,55,0.06)",
          overflow: "hidden",
        }}
      >
        {/* the dish, shrinking and blurring out */}
        {dishOut < 1 && (
          <Img
            src={adobo}
            style={{
              position: "absolute",
              left: 20,
              top: 20,
              width: w - 40,
              height: h - 40,
              borderRadius: Math.max(0, radius - 20),
              objectFit: "cover",
              transform: `scale(${1 - dishOut * 0.45})`,
              filter: `blur(${dishOut * 14}px)`,
              opacity: 1 - dishOut,
            }}
          />
        )}

        {/* the dial */}
        <div
          style={{
            position: "absolute",
            left: (w - S) / 2,
            top: (h - S) / 2,
            width: S,
            height: S,
            opacity: dialIn,
            filter: `blur(${(1 - dialIn) * 10}px)`,
            transform: `rotate(${rotation}deg) scale(${dialScale})`,
          }}
        >
          <svg width={S} height={S}>
            {ticks.map((i) => {
              const major = i % 6 === 0;
              const deg = ARC_START + (i / (ticks.length - 1)) * ARC_SWEEP;
              const [x0, y0] = polar(deg, TICK_R);
              const [x1, y1] = polar(deg, TICK_R - (major ? 26 : 14));
              return (
                <line
                  key={i}
                  x1={x0}
                  y1={y0}
                  x2={x1}
                  y2={y1}
                  stroke={COLORS.inkEmphasis}
                  strokeOpacity={major ? 0.75 : 0.28}
                  strokeWidth={major ? 4 : 2.5}
                  strokeLinecap="round"
                />
              );
            })}
            {/* track, and the stretch of it that fits the budget */}
            <path d={arcPath(0, 1, TRACK_R)} fill="none" stroke="rgba(43,52,55,0.07)" strokeWidth={TRACK_W} strokeLinecap="round" />
            <path d={arcPath(0, BUDGET_MARK, TRACK_R)} fill="none" stroke="rgba(40,96,70,0.10)" strokeWidth={TRACK_W} strokeLinecap="round" />
            {/* meals filling the ring */}
            {MEALS.map((m, i) => {
              const t = interpolate(frame, [FILL_AT + i * FILL_GAP, FILL_AT + i * FILL_GAP + FILL_FRAMES], [0, 1], {
                ...clamp,
                easing: Easing.inOut(Easing.cubic),
              });
              if (t <= 0) return null;
              return (
                <path
                  key={m.label}
                  d={arcPath(m.from, m.from + (m.to - m.from) * t, TRACK_R)}
                  fill="none"
                  stroke={COLORS.primary}
                  strokeWidth={TRACK_W}
                  strokeLinecap="round"
                />
              );
            })}
            {/* budget marker (the compass's red marker), settling last */}
            {(() => {
              const [tx, ty] = polar(markerAngle, TICK_R + 6);
              return (
                <g opacity={markerIn} transform={`translate(${tx},${ty}) rotate(${markerAngle + 90})`}>
                  <path d="M0,18 L-15,-10 Q0,-16 15,-10 Z" fill={COLORS.accent} />
                </g>
              );
            })()}
          </svg>
        </div>

        {/* centre text stays upright while the dial turns */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: dialIn,
          }}
        >
          <div style={{ position: "relative", width: 300, height: 160 }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: 1 - toCount,
                transform: `translateY(${-toCount * 40}px)`,
              }}
            >
              <div style={{ fontSize: 88, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -2 }}>₱{MEAL.pricePerServing}</div>
              <div style={{ fontSize: 28, fontWeight: 500, color: COLORS.inkSubtle }}>per serving</div>
            </div>
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                opacity: toCount,
                transform: `translateY(${(1 - toCount) * 40}px)`,
              }}
            >
              <div style={{ fontSize: 96, fontWeight: 700, color: COLORS.primary, letterSpacing: -2, transform: `scale(${0.92 + 0.08 * countBump})` }}>
                {filled}
              </div>
              <div style={{ fontSize: 28, fontWeight: 500, color: COLORS.inkSubtle }}>{filled === 1 ? "meal" : "meals"} planned</div>
            </div>
          </div>
        </div>
      </div>

      {/* meals gliding in below the tile as each one fills the ring */}
      <div
        style={{
          position: "absolute",
          left: 90,
          right: 90,
          top: BUDGET_TILE.y + S / 2 + 70,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 20,
        }}
      >
        {MEALS.map((m, i) => {
          const s = sp(FILL_AT + i * FILL_GAP - 4, { stiffness: 140, damping: 20 });
          return (
            <div
              key={m.label}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "16px 20px",
                borderRadius: 28,
                backgroundColor: COLORS.white,
                boxShadow: "0 10px 26px rgba(43,52,55,0.08)",
                opacity: interpolate(s, [0, 0.6], [0, 1], clamp),
                transform: `translateX(${(1 - s) * 60}px)`,
                filter: `blur(${interpolate(s, [0, 0.6], [6, 0], clamp)}px)`,
              }}
            >
              <Img src={m.icon} style={{ width: 52, height: 52, objectFit: "contain" }} />
              <span style={{ fontSize: 32, fontWeight: 600, color: COLORS.inkEmphasis, whiteSpace: "nowrap" }}>{m.label}</span>
            </div>
          );
        })}
      </div>

      <Rise at={FILL_AT + 3 * FILL_GAP + FILL_FRAMES + 8} style={{ position: "absolute", left: 0, right: 0, top: BUDGET_TILE.y + S / 2 + 330, textAlign: "center" }}>
        <span style={{ fontSize: 40, fontWeight: 600, color: COLORS.primary }}>Planned for your budget</span>
      </Rise>

      <Handoff>
        <Freeze frame={BEAT2_FRAMES - 1}>
          <Beat2 />
        </Freeze>
      </Handoff>
    </AbsoluteFill>
  );
};

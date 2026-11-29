import { AbsoluteFill, Easing, Freeze, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import adobo from "../../../assets/mock-adobo-meal.jpg";
import egg from "../../../assets/icons/egg-icon.png";
import fish from "../../../assets/icons/fish-icon.png";
import pork from "../../../assets/icons/pork-icon.png";
import veg from "../../../assets/icons/vegetable.icon.png";
import { Beat2, BEAT2_FRAMES, CARD } from "../Beat2";
import { useInterFont } from "../fonts";
import { clamp, Handoff, Headline, ratio, Rise } from "../kit";
import { MEAL } from "../meal";
import { COLORS } from "../theme";

// Budget, built like the reference's folder -> compass morph:
// 1. the card shrinks into an icon tile showing the dish;
// 2. anticipation: the tile squeezes to ~60% and goes grey;
// 3. a dark dial tile is born small and turned ~26°, grows a little past full size
//    and straightens (the whole tile rotates), while the screen turns dark green;
// 4. a second, slower rotation: the dial inside keeps turning ~110° on a long ease;
// 5. details arrive in order: track, tick ring sweeping round, price, then the marker.
// Meals then fill the ring one by one, each nudging the dial before it settles.

export const BUDGET_FRAMES = 380;
export const BUDGET_TILE = { size: 560, radius: 132, y: 900 };
export const BUDGET_BG = COLORS.brandGreenDark;

const S = BUDGET_TILE.size;
const C = S / 2;
const INK = COLORS.inkEmphasis;
const ARC_START = 135; // SVG degrees (0 = right, clockwise): bottom-left
const ARC_SWEEP = 270;
const TRACK_R = 186;
const TRACK_W = 24;
const TICK_R = 238;
const BUDGET_MARK = 0.9;
const TICKS = 55;

const SHRINK_AT = 2;
const SQUEEZE_AT = 30;
const SWAP_AT = 46;
const TICKS_AT = SWAP_AT + 8;
const PRICE_AT = SWAP_AT + 12;
const MARKER_AT = SWAP_AT + 40;
const FILL_AT = 156;
const FILL_GAP = 32;
const FILL_FRAMES = 22;

const MEALS = [
  { icon: pork, label: "Pork Adobo", from: 0, to: 0.24 },
  { icon: veg, label: "Pinakbet", from: 0.26, to: 0.45 },
  { icon: fish, label: "Paksiw na Isda", from: 0.47, to: 0.65 },
  { icon: egg, label: "Tortang Talong", from: 0.67, to: 0.82 },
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
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number }) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // 1. Card -> dish tile.
  const shrink = sp(SHRINK_AT, { stiffness: 150, damping: 20 });
  const w = ratio(CARD.w, S, shrink);
  const h = ratio(CARD.h, S, shrink);
  const y = interpolate(shrink, [0, 1], [1920 / 2, BUDGET_TILE.y]);
  const radius = Math.min(Math.min(w, h) / 2, interpolate(shrink, [0, 1], [CARD.radius, BUDGET_TILE.radius], clamp));

  // 2. Anticipation: squeeze and grey out.
  const squeeze = interpolate(frame, [SQUEEZE_AT, SWAP_AT], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const dishScale = 1 - squeeze * 0.38;
  const dishGone = interpolate(frame, [SWAP_AT, SWAP_AT + 6], [0, 1], clamp);

  // 3. The dial tile is born small and turned, grows past full size and straightens.
  const born = sp(SWAP_AT, { stiffness: 130, damping: 12 });
  const tileScale = interpolate(born, [0, 1], [0.6, 1]);
  const tileTurn = interpolate(sp(SWAP_AT, { stiffness: 110, damping: 11 }), [0, 1], [26, 0]);
  const tileIn = interpolate(frame, [SWAP_AT, SWAP_AT + 8], [0, 1], clamp);
  const bg = interpolateColors(frame, [SWAP_AT - 6, SWAP_AT + 14], [COLORS.background, BUDGET_BG]);

  // 4. The slower inner rotation, plus a small nudge per meal.
  let dialTurn = interpolate(sp(SWAP_AT, { stiffness: 42, damping: 13, mass: 1.3 }), [0, 1], [-110, 0]);
  MEALS.forEach((_, i) => {
    const dt = frame - (FILL_AT + i * FILL_GAP);
    if (dt > 0) dialTurn += 4 * Math.exp(-dt / 12) * Math.sin(dt * 0.32);
  });

  // 5. Details in order.
  const trackIn = interpolate(frame, [SWAP_AT + 4, SWAP_AT + 14], [0, 1], clamp);
  const markerS = sp(MARKER_AT, { stiffness: 110, damping: 10 });
  const markerAngle = ARC_START + BUDGET_MARK * ARC_SWEEP - (1 - markerS) * 110;
  const markerIn = interpolate(frame, [MARKER_AT, MARKER_AT + 8], [0, 1], clamp);
  const priceIn = sp(PRICE_AT, { stiffness: 140, damping: 16 });

  // Centre text: the card's price, then the number of meals planned.
  const filled = MEALS.filter((_, i) => frame >= FILL_AT + i * FILL_GAP + FILL_FRAMES / 2).length;
  const toCount = sp(FILL_AT + FILL_FRAMES / 2 - 4, { stiffness: 120, damping: 16 });
  const countBump = filled > 0 ? sp(FILL_AT + (filled - 1) * FILL_GAP + FILL_FRAMES / 2, { stiffness: 170, damping: 12 }) : 1;

  return (
    <AbsoluteFill style={{ backgroundColor: bg, fontFamily: "Inter" }}>
      <Headline words="Fits your budget." at={SWAP_AT + 18} color={COLORS.white} />

      {/* the dish tile, squeezing and greying out */}
      {dishGone < 1 && (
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
            boxShadow: "0 30px 70px rgba(40,96,70,0.16)",
            overflow: "hidden",
            transform: `scale(${dishScale})`,
            opacity: 1 - dishGone,
            filter: `blur(${dishGone * 8}px)`,
          }}
        >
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
              transform: `scale(${1 - squeeze * 0.25})`,
              filter: `grayscale(${squeeze}) brightness(${1 - squeeze * 0.15})`,
            }}
          />
        </div>
      )}

      {/* the dial tile */}
      {frame >= SWAP_AT && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: BUDGET_TILE.y,
            width: S,
            height: S,
            marginLeft: -S / 2,
            marginTop: -S / 2,
            borderRadius: BUDGET_TILE.radius,
            backgroundColor: INK,
            backgroundImage: "radial-gradient(circle at 50% 22%, rgba(255,255,255,0.14), rgba(255,255,255,0) 60%)",
            boxShadow:
              "0 40px 80px rgba(0,0,0,0.35), inset 0 2px 0 rgba(255,255,255,0.14), inset 0 -10px 24px rgba(0,0,0,0.3)",
            transform: `rotate(${tileTurn}deg) scale(${tileScale})`,
            opacity: tileIn,
            filter: `blur(${(1 - tileIn) * 10}px)`,
            overflow: "hidden",
          }}
        >
          <div style={{ position: "absolute", inset: 0, transform: `rotate(${dialTurn}deg)` }}>
            <svg width={S} height={S}>
              {Array.from({ length: TICKS }, (_, i) => {
                const major = i % 6 === 0;
                const deg = ARC_START + (i / (TICKS - 1)) * ARC_SWEEP;
                const [x0, y0] = polar(deg, TICK_R);
                const [x1, y1] = polar(deg, TICK_R - (major ? 28 : 15));
                // the tick ring sweeps in around the dial
                const on = interpolate(frame, [TICKS_AT + i * 0.5, TICKS_AT + i * 0.5 + 6], [0, 1], clamp);
                return (
                  <line
                    key={i}
                    x1={x0}
                    y1={y0}
                    x2={x1}
                    y2={y1}
                    stroke={COLORS.white}
                    strokeOpacity={(major ? 0.95 : 0.4) * on}
                    strokeWidth={major ? 4.5 : 2.5}
                    strokeLinecap="round"
                  />
                );
              })}
              <g opacity={trackIn}>
                <path d={arcPath(0, 1, TRACK_R)} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={TRACK_W} strokeLinecap="round" />
                <path d={arcPath(0, BUDGET_MARK, TRACK_R)} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={TRACK_W} strokeLinecap="round" />
              </g>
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
                    stroke={COLORS.white}
                    strokeWidth={TRACK_W}
                    strokeLinecap="round"
                  />
                );
              })}
              {(() => {
                const [tx, ty] = polar(markerAngle, TICK_R + 4);
                return (
                  <g opacity={markerIn} transform={`translate(${tx},${ty}) rotate(${markerAngle + 90})`}>
                    <path d="M0,20 L-16,-10 Q0,-17 16,-10 Z" fill={COLORS.accent} />
                  </g>
                );
              })()}
            </svg>
          </div>

          {/* centre text stays upright */}
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ position: "relative", width: 300, height: 170 }}>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: interpolate(priceIn, [0, 0.6], [0, 1], clamp) * (1 - toCount),
                  transform: `translateY(${(1 - priceIn) * 24 - toCount * 40}px) scale(${0.9 + 0.1 * priceIn})`,
                }}
              >
                <div style={{ fontSize: 92, fontWeight: 700, color: COLORS.white, letterSpacing: -2 }}>₱{MEAL.pricePerServing}</div>
                <div style={{ fontSize: 28, fontWeight: 500, color: "rgba(255,255,255,0.6)" }}>per serving</div>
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
                <div style={{ fontSize: 100, fontWeight: 700, color: COLORS.white, letterSpacing: -2, transform: `scale(${0.92 + 0.08 * countBump})` }}>
                  {filled}
                </div>
                <div style={{ fontSize: 28, fontWeight: 500, color: "rgba(255,255,255,0.6)" }}>{filled === 1 ? "meal" : "meals"} planned</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* meals gliding in below as each fills the ring */}
      <div style={{ position: "absolute", left: 90, right: 90, top: BUDGET_TILE.y + S / 2 + 70, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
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
                boxShadow: "0 10px 26px rgba(0,0,0,0.18)",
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
        <span style={{ fontSize: 40, fontWeight: 600, color: "rgba(255,255,255,0.9)" }}>Planned for your budget</span>
      </Rise>

      <Handoff>
        <Freeze frame={BEAT2_FRAMES - 1}>
          <Beat2 />
        </Freeze>
      </Handoff>
    </AbsoluteFill>
  );
};

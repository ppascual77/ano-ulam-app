import { AbsoluteFill, Easing, Freeze, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp, Handoff, Headline, ratio } from "../kit";
import { COLORS, SPRINGS } from "../theme";
import { Budget, BUDGET_FRAMES, BUDGET_TILE } from "./Budget";

// Price Watch: the budget tile turns dark and shrinks into a Dynamic Island at the top,
// which opens into a notification, then grows down into a dark card where the DA price
// line draws itself. A second notification arrives and the line morphs to it.

export const PRICE_FRAMES = 450;
export const PRICE_CARD = { w: 920, h: 950, top: 65, radius: 64 };

const INK = COLORS.inkEmphasis;
const ISLAND = { w: 300, h: 96, y: 150 };
const NOTE_H = 170;
const SHRINK_AT = 16;
const OPEN_AT = 50;
const GROW_AT = 130;
const DRAW_AT = 168;
const DRAW_FRAMES = 60;
const SWAP_AT = 320;
const CHART = { left: 60, top: 400, w: 800, h: 360 };

const ITEMS = [
  { name: "Kamatis", line: [0.22, 0.16, 0.3, 0.2, 0.38, 0.47, 0.4, 0.6, 0.74] },
  { name: "Galunggong", line: [0.3, 0.36, 0.28, 0.42, 0.36, 0.52, 0.58, 0.55, 0.7] },
];

// Smooth line through points (Catmull-Rom as cubic Béziers).
function smoothPath(pts: [number, number][]) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export const PriceWatch = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number } = SPRINGS.morph) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Bar -> island (dark flood from the middle, shrink, rise to the top).
  const flood = interpolate(frame, [6, 30], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const shrink = sp(SHRINK_AT);
  const islandW = ratio(BUDGET_TILE.size, ISLAND.w, shrink);
  const islandH = ratio(BUDGET_TILE.size, ISLAND.h, shrink);
  const islandY = interpolate(shrink, [0, 1], [BUDGET_TILE.y, ISLAND.y]);
  const islandRadius = interpolate(shrink, [0, 1], [BUDGET_TILE.radius, ISLAND.h / 2], clamp);

  // --- Island -> notification (Dynamic Island style, a little springier).
  const open = sp(OPEN_AT, { stiffness: 150, damping: 14 });
  const noteW = interpolate(open, [0, 1], [islandW, PRICE_CARD.w]);
  const noteH = interpolate(open, [0, 1], [islandH, NOTE_H]);

  // --- Notification -> card, growing downward; the notification row stays pinned on top.
  const grow = sp(GROW_AT, { ...SPRINGS.morph, mass: 1.2 });
  const h = interpolate(grow, [0, 1], [noteH, PRICE_CARD.h]);
  const w = frame < OPEN_AT ? islandW : noteW;
  const top = (frame < OPEN_AT ? islandY : ISLAND.y) - (frame < GROW_AT ? (frame < OPEN_AT ? islandH : noteH) / 2 : NOTE_H / 2);
  const radius = Math.min(h / 2, frame < OPEN_AT ? islandRadius : frame < GROW_AT ? 999 : interpolate(grow, [0, 1], [NOTE_H / 2, PRICE_CARD.radius], clamp));

  // --- Notification contents, and the swap to the second item.
  const noteIn = interpolate(open, [0.4, 0.9], [0, 1], clamp);
  const iconPop = sp(OPEN_AT + 8, SPRINGS.bouncy);
  const swap = sp(SWAP_AT, SPRINGS.morph);
  const swapping = frame >= SWAP_AT;

  // --- Chart: draws itself, then morphs to the second item's line.
  const draw = interpolate(frame, [DRAW_AT, DRAW_AT + DRAW_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const line = ITEMS[0].line.map((v, i) => v + (ITEMS[1].line[i] - v) * (swapping ? swap : 0));
  const pts = line.map((v, i) => [CHART.left + (i / (line.length - 1)) * CHART.w, CHART.top + v * CHART.h] as [number, number]);
  const path = smoothPath(pts);
  const area = `${path} L${CHART.left + CHART.w},${CHART.top + CHART.h} L${CHART.left},${CHART.top + CHART.h} Z`;
  const end = pts[pts.length - 1];
  const dot = sp(DRAW_AT + DRAW_FRAMES - 4, SPRINGS.bouncy);
  const pulse = ((frame - DRAW_AT - DRAW_FRAMES) % 50) / 50;

  const titleIn = sp(GROW_AT + 18);
  const subIn = sp(GROW_AT + 22);
  const chipIn = sp(DRAW_AT + DRAW_FRAMES + 6, SPRINGS.bouncy);
  const contentIn = interpolate(grow, [0.3, 0.8], [0, 1], clamp);

  const itemName = (k: 0 | 1) => ITEMS[k].name;
  // Old text slides up and out, new text slides up and in.
  const swapText = (render: (k: 0 | 1) => React.ReactNode, rise = 40) => (
    <div style={{ position: "relative" }}>
      <div style={{ opacity: 1 - (swapping ? swap : 0), transform: `translateY(${-(swapping ? swap : 0) * rise}px)` }}>{render(0)}</div>
      {swapping && (
        <div style={{ position: "absolute", left: 0, top: 0, opacity: swap, transform: `translateY(${(1 - swap) * rise}px)` }}>{render(1)}</div>
      )}
    </div>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top,
          width: w,
          height: h,
          marginLeft: -w / 2,
          borderRadius: radius,
          backgroundColor: COLORS.white,
          boxShadow: "0 30px 70px rgba(43,52,55,0.28)",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", inset: 0, backgroundColor: INK, clipPath: frame < 32 ? `circle(${flood * 75}% at 50% 50%)` : undefined }} />
        {/* soft glass sheen */}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(160deg, rgba(255,255,255,0.10), rgba(255,255,255,0) 40%)" }} />

        {/* notification row, pinned to the top */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: NOTE_H, opacity: noteIn }}>
          <div
            style={{
              position: "absolute",
              left: 29,
              top: 29,
              width: 112,
              height: 112,
              borderRadius: 56,
              backgroundColor: COLORS.primary,
              transform: `scale(${iconPop})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="54" height="54" viewBox="0 0 24 24" fill="none">
              <path d="M12 5v14M5.5 12.5 12 19l6.5-6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ position: "absolute", left: 170, top: 36 }}>
            <div style={{ fontSize: 38, fontWeight: 600, color: COLORS.white }}>Price Watch</div>
            <div style={{ marginTop: 6, fontSize: 33, fontWeight: 500, color: "rgba(255,255,255,0.7)" }}>
              {swapText((k) => <span style={{ whiteSpace: "nowrap" }}>{itemName(k)} is cheaper today</span>, 30)}
            </div>
          </div>
          <div style={{ position: "absolute", right: 40, top: 42, fontSize: 28, fontWeight: 500, color: "rgba(255,255,255,0.45)" }}>now</div>
          <div style={{ position: "absolute", left: 40, right: 40, bottom: 0, height: 2, backgroundColor: "rgba(255,255,255,0.08)", opacity: contentIn }} />
        </div>

        {/* card body */}
        <div style={{ position: "absolute", left: 60, top: NOTE_H + 44, opacity: titleIn, transform: `translateY(${(1 - titleIn) * 36}px)` }}>
          {swapText((k) => <div style={{ fontSize: 76, fontWeight: 700, color: COLORS.white, letterSpacing: -1.5 }}>{itemName(k)}</div>, 50)}
        </div>
        <div
          style={{
            position: "absolute",
            left: 60,
            top: NOTE_H + 140,
            fontSize: 30,
            fontWeight: 500,
            color: "rgba(255,255,255,0.6)",
            opacity: subIn,
            transform: `translateY(${(1 - subIn) * 36}px)`,
          }}
        >
          Straight from the Department of Agriculture
        </div>

        <svg width={PRICE_CARD.w} height={PRICE_CARD.h} style={{ position: "absolute", left: 0, top: 0, opacity: contentIn }}>
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((g) => (
            <line key={g} x1={CHART.left} x2={CHART.left + CHART.w} y1={CHART.top + g * CHART.h} y2={CHART.top + g * CHART.h} stroke="rgba(255,255,255,0.07)" strokeWidth="2" />
          ))}
          <path d={area} fill="url(#area)" opacity={draw} />
          <path d={path} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
          {frame > DRAW_AT + DRAW_FRAMES && <circle cx={end[0]} cy={end[1]} r={14 + pulse * 40} fill={COLORS.accent} opacity={(1 - pulse) * 0.35} />}
          <circle cx={end[0]} cy={end[1]} r={14 * dot} fill={COLORS.accent} stroke={INK} strokeWidth="5" />
        </svg>

        <div
          style={{
            position: "absolute",
            left: 60,
            bottom: 56,
            padding: "16px 28px",
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.12)",
            color: COLORS.white,
            fontSize: 32,
            fontWeight: 600,
            transform: `scale(${chipIn})`,
            transformOrigin: "0% 50%",
          }}
        >
          ↓ Cheaper than last week
        </div>
      </div>

      <Headline words={"Know when\nprices drop."} at={GROW_AT + 30} top={PRICE_CARD.top + PRICE_CARD.h + 90} />

      <Handoff>
        <Freeze frame={BUDGET_FRAMES - 1}>
          <Budget />
        </Freeze>
      </Handoff>
    </AbsoluteFill>
  );
};

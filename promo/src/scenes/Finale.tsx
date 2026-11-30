import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logo from "../../../assets/icons/logo_clean.png";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { COLORS } from "../theme";
import { BOARD, DROPS, RollingPrice } from "./Notify";

// #10 Finale: picking up on Price Watch's drops board. A swipe brings the "went up" board
// (its prices rolling up); another swipe, plain "Price Watch" text; a third, and that line
// becomes the first of a slot-machine reel that spins through the app's features, fast but
// readable, slowing to land on the AnoUlam logo. "Get it on the App Store and Google Play"
// fades in softly at the bottom.

export const FINALE_FRAMES = 540;

const RISE_BG = "#B8431D"; // price-rise (tailwind.config.js): the rises board
const TREND_DOWN = "#16A34A";
const TREND_UP = "#EF4444";
const BOARD_LEFT = 540 - BOARD.w / 2;

// SAMPLE prices.
const RISES = [
  { name: "Bawang", from: 140, to: 170 },
  { name: "Siling labuyo", from: 400, to: 480 },
  { name: "Liempo", from: 360, to: 390 },
];

const FEATURES = [
  "Price Watch",
  "Meals that fit your budget",
  "Weekly meal planner",
  "Today's grocery list",
  "Cook with what you have",
  "Macros for every meal",
  "Step-by-step cook mode",
  "Steps read out loud",
  "Save your favorites",
  "Share your own recipes",
  "New meals every week",
];
const REEL = [...FEATURES, "AnoUlam"]; // the last slot is the logo
const ROW = 170;

const CAPTION_IN = 0;
const SWIPE1 = 24; // finger down
const SWIPE2 = 140;
const SWIPE3 = 232;
const DRAG = 14; // frames the finger drags
const RISE_ROLL = 64;
const SPIN_AT = SWIPE3 + DRAG + 4;
const SPIN_FRAMES = 190;
const LAND_AT = SPIN_AT + SPIN_FRAMES;
const STORE_AT = LAND_AT + 16;

function Board({ tone, rows, rollAt }: { tone: "drop" | "rise"; rows: { name: string; from: number; to: number }[]; rollAt: number }) {
  const drop = tone === "drop";
  return (
    <div style={{ position: "absolute", inset: 0, borderRadius: 48, backgroundColor: drop ? COLORS.brandGreenDark : RISE_BG, padding: "36px 44px 14px", boxSizing: "border-box", boxShadow: "0 24px 50px rgba(0,0,0,0.22)", overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: "rgba(255,255,255,0.5)" }}>
        <span>{drop ? "DROPPED" : "WENT UP"} · NCR TODAY</span>
        <span>VS LAST WEEK</span>
      </div>
      {rows.map((r, i) => {
        const pct = Math.round(((r.to - r.from) / r.from) * 100);
        return (
          <div key={r.name} style={{ height: (BOARD.h - 100) / 3, marginTop: i === 0 ? 20 : 0, display: "flex", alignItems: "center", gap: 22, borderTop: "2px solid rgba(255,255,255,0.1)" }}>
            <span style={{ flex: 1, fontSize: 44, fontWeight: 600, color: COLORS.white, whiteSpace: "nowrap" }}>{r.name}</span>
            <RollingPrice from={r.from} to={r.to} at={rollAt + i * 13} />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, width: 150 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 999, backgroundColor: COLORS.white }}>
                <svg width="20" height="20" viewBox="0 0 10 10">
                  <path d={drop ? "M1 3h8L5 8z" : "M1 7h8L5 2z"} fill={drop ? TREND_DOWN : TREND_UP} />
                </svg>
                <span style={{ fontSize: 30, fontWeight: 800, color: drop ? TREND_DOWN : TREND_UP }}>
                  {pct > 0 ? "+" : ""}
                  {pct}%
                </span>
              </div>
              <span style={{ fontSize: 26, fontWeight: 400, color: "rgba(255,255,255,0.5)" }}>per kg</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Finger({ x, y, opacity, press }: { x: number; y: number; opacity: number; press: number }) {
  if (opacity <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x - 46,
        top: y - 46,
        width: 92,
        height: 92,
        borderRadius: 46,
        backgroundColor: "rgba(43,52,55,0.14)",
        border: "4px solid rgba(255,255,255,0.9)",
        boxShadow: "0 8px 20px rgba(43,52,55,0.25)",
        opacity,
        transform: `scale(${1 - press * 0.12})`,
        zIndex: 50,
      }}
    />
  );
}

export const Finale = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // A swipe: the finger lands, drags left, lifts. Returns its x and the drag distance.
  const swipe = (at: number) => {
    const down = sp(at - 8, { stiffness: 200, damping: 18 });
    const drag = interpolate(frame, [at, at + DRAG], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
    const lift = interpolate(frame, [at + DRAG, at + DRAG + 8], [0, 1], clamp);
    return { x: 820 - 440 * drag, opacity: frame < at - 8 ? 0 : Math.min(1, down) * (1 - lift), press: frame >= at && frame < at + DRAG ? 1 : 0, drag };
  };
  const s1 = swipe(SWIPE1);
  const s2 = swipe(SWIPE2);
  const s3 = swipe(SWIPE3);

  // Pages follow the finger while it drags, then spring the rest of the way.
  const page = (at: number) => {
    const follow = interpolate(frame, [at, at + DRAG], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) }) * 0.25;
    const rest = sp(at + DRAG - 2, { stiffness: 130, damping: 18 });
    return frame < at ? 0 : Math.min(1, follow + rest * 0.75);
  };
  const p1 = page(SWIPE1); // drops -> rises
  const p2 = page(SWIPE2); // rises -> "Price Watch"
  const off = (p: number) => -p * 1100;

  // Header (title, caption, dots) leaves with the second swipe.
  const headerOut = interpolate(p2, [0, 0.6], [0, 1], clamp);
  const captionIn = interpolate(frame, [CAPTION_IN, CAPTION_IN + 12], [0, 1], clamp);
  const captionSwap = p1;
  const dotX = interpolate(p1, [0, 1], [0, 1]);

  // The reel: "Price Watch" is its first slot; out-quad: fast at first, slowing to land.
  const spinT = interpolate(frame, [SPIN_AT, LAND_AT], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const pos = spinT * (REEL.length - 1);
  const nextT = interpolate(frame + 1, [SPIN_AT, LAND_AT], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const speed = (nextT - spinT) * (REEL.length - 1) * ROW; // px per frame
  const nudge = frame >= SWIPE3 && frame < SPIN_AT ? -60 * Math.sin(interpolate(frame, [SWIPE3, SPIN_AT], [0, Math.PI], clamp)) : 0;
  const landPop = frame >= LAND_AT ? 1 + 0.06 * Math.sin(Math.min(1, sp(LAND_AT, { stiffness: 170, damping: 12 })) * Math.PI) : 1;
  const neighboursOut = interpolate(frame, [LAND_AT + 2, LAND_AT + 16], [0, 1], clamp);
  const storeIn = sp(STORE_AT, { stiffness: 90, damping: 20 });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter", overflow: "hidden" }}>
      {/* header: title, caption, dots */}
      {headerOut < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - headerOut }}>
          <div style={{ position: "absolute", left: 60, top: BOARD.top - 100, fontSize: 50, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1 }}>This week's fresh picks</div>
          <div style={{ position: "absolute", left: 60, top: BOARD.top - 40, height: 36, overflow: "hidden", fontSize: 28, fontWeight: 500, color: COLORS.inkSubtle, opacity: captionIn }}>
            <div style={{ transform: `translateY(${-captionSwap * 36}px)` }}>
              <div style={{ height: 36 }}>Biggest price drops this week</div>
              <div style={{ height: 36 }}>Prices that went up this week</div>
            </div>
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: BOARD.top + BOARD.h + 44, display: "flex", justifyContent: "center", gap: 12 }}>
            {[0, 1, 2, 3, 4].map((k) => {
              const active = k === 0 ? 1 - dotX : k === 1 ? dotX : 0;
              return <div key={k} style={{ width: 14 + 30 * active, height: 14, borderRadius: 7, backgroundColor: active > 0.5 ? COLORS.primary : "rgba(43,52,55,0.18)" }} />;
            })}
          </div>
        </div>
      )}

      {/* drops board (already on screen), then the rises board */}
      {p1 < 1 && (
        <div style={{ position: "absolute", left: BOARD_LEFT + off(p1), top: BOARD.top, width: BOARD.w, height: BOARD.h }}>
          <Board tone="drop" rows={DROPS} rollAt={-1000} />
        </div>
      )}
      {frame >= SWIPE1 && p2 < 1 && (
        <div style={{ position: "absolute", left: BOARD_LEFT + 1100 + off(p1) + off(p2), top: BOARD.top, width: BOARD.w, height: BOARD.h }}>
          <Board tone="rise" rows={RISES} rollAt={RISE_ROLL} />
        </div>
      )}

      {/* "Price Watch", then the reel */}
      {frame >= SWIPE2 &&
        REEL.map((item, j) => {
          const d = j - pos;
          if (Math.abs(d) > 2.5) return null;
          // "Price Watch" stands alone until the reel starts spinning.
          const reelIn = j === 0 ? 1 : interpolate(frame, [SPIN_AT, SPIN_AT + 6], [0, 1], clamp);
          if (reelIn <= 0) return null;
          const x = frame < SPIN_AT ? 1100 + off(p2) + nudge : 0;
          const isLogo = item === "AnoUlam";
          const fade = Math.max(0, 1 - Math.abs(d) * 0.62);
          const opacity = reelIn * (j === REEL.length - 1 ? fade : fade * (frame >= LAND_AT ? 1 - neighboursOut : 1));
          const blur = Math.min(6, speed * 0.09) + Math.abs(d) * 1.5;
          return (
            <div
              key={item}
              style={{
                position: "absolute",
                left: 40 + x,
                right: 40 - x,
                top: 960 + d * ROW - ROW / 2,
                height: ROW,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 22,
                opacity,
                filter: `blur(${blur}px)`,
                transform: `scale(${(1 - Math.min(1, Math.abs(d)) * 0.12) * (isLogo ? landPop : 1)})`,
              }}
            >
              {isLogo && <Img src={logo} style={{ height: 130 }} />}
              <span
                style={{
                  // "Price Watch" starts big and eases down to reel size as the spin begins
                  fontSize: isLogo ? 116 : j === 0 ? interpolate(frame, [SPIN_AT, SPIN_AT + 12], [120, 80], clamp) : 80,
                  fontWeight: 700,
                  color: isLogo ? COLORS.primary : COLORS.inkEmphasis,
                  letterSpacing: isLogo ? -3 : -2,
                  whiteSpace: "nowrap",
                }}
              >
                {item}
              </span>
            </div>
          );
        })}

      {/* store line, fading in softly at the bottom */}
      {frame >= STORE_AT && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1700, textAlign: "center", opacity: interpolate(storeIn, [0, 1], [0, 1], clamp), transform: `translateY(${(1 - storeIn) * 20}px)` }}>
          <span style={{ fontSize: 36, fontWeight: 500, color: COLORS.inkSubtle }}>Get it on the App Store and Google Play</span>
        </div>
      )}

      <Finger x={s1.x} y={BOARD.top + BOARD.h / 2} opacity={s1.opacity} press={s1.press} />
      <Finger x={s2.x} y={BOARD.top + BOARD.h / 2} opacity={s2.opacity} press={s2.press} />
      <Finger x={s3.x} y={960} opacity={s3.opacity} press={s3.press} />
    </AbsoluteFill>
  );
};

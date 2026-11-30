import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import appleLogo from "../../../assets/icons/apple-logo.png";
import logo from "../../../assets/icons/logo_clean.png";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { COLORS } from "../theme";
import { BOARD, DROPS, RollingPrice } from "./Notify";

// #10 Finale, picking up on Price Watch's drops board (just the card):
// 1. a swipe: the card dips under the finger, tilts as it's dragged, sweeps away turning;
//    the "went up" board swings in and settles with a soft spring, its prices rolling up;
// 2. another swipe: "Price Watch" comes alive (icon tile, letters springing up, a price
//    line dipping, a "DA daily market prices" pill);
// 3. a third: it becomes the first slot of a 3D slot-machine reel spinning through the
//    app's features, each with its own coloured chip, landing on the AnoUlam logo with
//    a pop and a little confetti;
// 4. "Get it on" with the App Store and Google Play badges.

export const FINALE_FRAMES = 600;

const RISE_BG = "#B8431D"; // price-rise (tailwind.config.js)
const TREND_DOWN = "#16A34A";
const TREND_UP = "#EF4444";
const CX = 540;
const BOARD_CY = BOARD.top + BOARD.h / 2;
const HEAD_Y = 900; // "Price Watch" and the reel's centre line

// SAMPLE prices.
const RISES = [
  { name: "Bawang", from: 140, to: 170 },
  { name: "Siling labuyo", from: 400, to: 480 },
  { name: "Liempo", from: 360, to: 390 },
];

const PALETTE = [COLORS.primary, COLORS.accent, COLORS.verified, COLORS.carbs, COLORS.fats, COLORS.protein];
const FEATURES = [
  { emoji: "📉", text: "Price Watch" },
  { emoji: "💸", text: "Meals that fit your budget" },
  { emoji: "📅", text: "Weekly meal planner" },
  { emoji: "🛒", text: "Today's grocery list" },
  { emoji: "🥬", text: "Cook with what you have" },
  { emoji: "💪", text: "Macros for every meal" },
  { emoji: "👩‍🍳", text: "Step-by-step cook mode" },
  { emoji: "🔊", text: "Steps read out loud" },
  { emoji: "🔖", text: "Save your favorites" },
  { emoji: "📝", text: "Share your own recipes" },
  { emoji: "🆕", text: "New meals every week" },
];
const REEL_LEN = FEATURES.length + 1; // + the AnoUlam slot
const ROW = 150;

const SWIPE1 = 28; // finger starts dragging
const DRAG = 16;
const SWIPE2 = 158;
const SWIPE3 = 278;
const RISE_ROLL = SWIPE1 + DRAG + 30;
const HEAD_AT = SWIPE2 + DRAG + 2;
const SPIN_AT = SWIPE3 + DRAG + 10;
const SPIN_FRAMES = 200;
const LAND_AT = SPIN_AT + SPIN_FRAMES;
const STORE_AT = LAND_AT + 22;

const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function Board({ tone, rows, rollAt }: { tone: "drop" | "rise"; rows: { name: string; from: number; to: number }[]; rollAt: number }) {
  const drop = tone === "drop";
  return (
    <div style={{ position: "absolute", inset: 0, borderRadius: 48, backgroundColor: drop ? COLORS.brandGreenDark : RISE_BG, padding: "36px 44px 14px", boxSizing: "border-box", overflow: "hidden" }}>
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
        backgroundColor: "rgba(255,255,255,0.28)",
        border: "4px solid rgba(255,255,255,0.9)",
        boxShadow: "0 10px 24px rgba(43,52,55,0.3)",
        opacity,
        transform: `scale(${1 - press * 0.12})`,
        zIndex: 60,
      }}
    />
  );
}

function PlayLogo({ size }: { size: number }) {
  // The Google Play triangle in its four colours.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M3.6 1.8 13.4 12 3.6 22.2c-.4-.2-.6-.6-.6-1.1V2.9c0-.5.2-.9.6-1.1z" fill="#00A0FF" />
      <path d="M3.6 1.8c.4-.2.9-.2 1.4.1l11.7 6.7L13.4 12z" fill="#00E676" />
      <path d="M13.4 12l3.3 3.4L5 22.1c-.5.3-1 .3-1.4.1z" fill="#FF3A44" />
      <path d="M16.7 8.6l3.4 1.9c1.1.6 1.1 2.4 0 3l-3.4 1.9L13.4 12z" fill="#FFC400" />
    </svg>
  );
}

function StoreBadge({ store }: { store: "apple" | "google" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, height: 116, padding: "0 34px 0 28px", borderRadius: 24, backgroundColor: "#000", border: "2px solid #A6A6A6", boxShadow: "0 16px 34px rgba(0,0,0,0.22)" }}>
      {store === "apple" ? <Img src={appleLogo} style={{ height: 62, filter: "invert(1)" }} /> : <PlayLogo size={60} />}
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.05 }}>
        <span style={{ fontSize: 22, fontWeight: 500, color: COLORS.white }}>{store === "apple" ? "Download on the" : "GET IT ON"}</span>
        <span style={{ fontSize: 44, fontWeight: 600, color: COLORS.white, letterSpacing: -0.8 }}>{store === "apple" ? "App Store" : "Google Play"}</span>
      </div>
    </div>
  );
}

export const Finale = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // A swipe gesture: the finger lands, presses, drags left, lifts.
  const gesture = (at: number) => {
    const land = sp(at - 10, { stiffness: 200, damping: 18 });
    const drag = interpolate(frame, [at, at + DRAG], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
    const lift = interpolate(frame, [at + DRAG, at + DRAG + 8], [0, 1], clamp);
    const pressed = frame >= at - 4 && frame < at + DRAG ? Math.min(1, (frame - (at - 4)) / 4) : 0;
    return { x: 800 - 420 * drag, opacity: frame < at - 10 ? 0 : Math.min(1, land) * (1 - lift), press: pressed, drag };
  };
  const g1 = gesture(SWIPE1);
  const g2 = gesture(SWIPE2);
  const g3 = gesture(SWIPE3);

  // The outgoing card: dips when pressed, follows the finger with a tilt, then sweeps away.
  const outgoing = (g: ReturnType<typeof gesture>, at: number) => {
    const sweep = interpolate(frame, [at + DRAG - 2, at + DRAG + 18], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
    const x = -g.drag * 220 - sweep * 1000;
    return {
      transform: `perspective(2200px) translateX(${x}px) rotateY(${-g.drag * 10 - sweep * 30}deg) rotate(${-g.drag * 2 - sweep * 4}deg) scale(${(1 - g.press * 0.03) * (1 - sweep * 0.18)})`,
      opacity: 1 - interpolate(sweep, [0.6, 1], [0, 1], clamp),
      gone: sweep >= 1,
    };
  };
  // The incoming card: swings in from the right in 3D and settles with a soft spring.
  const incoming = (at: number) => {
    const s = sp(at + DRAG - 4, { stiffness: 120, damping: 12 });
    return {
      transform: `perspective(2200px) translateX(${(1 - s) * 900}px) rotateY(${(1 - s) * 34}deg) scale(${0.86 + 0.14 * s})`,
      opacity: interpolate(s, [0, 0.35], [0, 1], clamp),
      started: frame >= at + DRAG - 4,
    };
  };
  const out1 = outgoing(g1, SWIPE1);
  const in1 = incoming(SWIPE1);
  const out2 = outgoing(g2, SWIPE2);

  // "Price Watch", alive.
  const tileIn = sp(HEAD_AT, { stiffness: 170, damping: 11 });
  const lineDraw = interpolate(frame, [HEAD_AT + 14, HEAD_AT + 50], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const pillIn = sp(HEAD_AT + 44, { stiffness: 170, damping: 12 });
  const headOut = interpolate(frame, [SWIPE3 + DRAG - 2, SPIN_AT], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

  // The reel (out-quad: fast at first, slowing to land).
  const spinT = interpolate(frame, [SPIN_AT, LAND_AT], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const pos = spinT * (REEL_LEN - 1);
  const nextT = interpolate(frame + 1, [SPIN_AT, LAND_AT], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const speed = (nextT - spinT) * (REEL_LEN - 1) * ROW;
  const reelIn = interpolate(frame, [SPIN_AT - 12, SPIN_AT + 4], [0, 1], clamp);
  const landPop = frame >= LAND_AT ? 1 + 0.08 * Math.sin(Math.min(1, sp(LAND_AT, { stiffness: 170, damping: 11 })) * Math.PI) : 1;
  const windowOut = interpolate(frame, [LAND_AT, LAND_AT + 14], [0, 1], clamp);
  const storeIn = (i: number) => sp(STORE_AT + i * 6, { stiffness: 140, damping: 13 });

  const LETTERS = "Price Watch".split("");

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter", overflow: "hidden" }}>
      {/* 1. the cards */}
      {!out1.gone && (
        <div style={{ position: "absolute", left: CX - BOARD.w / 2, top: BOARD.top, width: BOARD.w, height: BOARD.h, transform: out1.transform, opacity: out1.opacity, filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.2))" }}>
          <Board tone="drop" rows={DROPS} rollAt={-1000} />
        </div>
      )}
      {in1.started && !out2.gone && (
        <div
          style={{
            position: "absolute",
            left: CX - BOARD.w / 2,
            top: BOARD.top,
            width: BOARD.w,
            height: BOARD.h,
            transform: frame < SWIPE2 - 4 ? in1.transform : out2.transform,
            opacity: frame < SWIPE2 - 4 ? in1.opacity : out2.opacity,
            filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.2))",
          }}
        >
          <Board tone="rise" rows={RISES} rollAt={RISE_ROLL} />
        </div>
      )}

      {/* 2. Price Watch, alive */}
      {frame >= HEAD_AT && headOut < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - headOut, transform: `scale(${1 - headOut * 0.35})`, transformOrigin: `540px ${HEAD_Y}px`, filter: `blur(${headOut * 6}px)` }}>
          {/* icon tile with a trend line drawing itself */}
          <div style={{ position: "absolute", left: CX - 80, top: HEAD_Y - 330, width: 160, height: 160, borderRadius: 40, backgroundColor: COLORS.primary, transform: `scale(${tileIn}) rotate(${(1 - Math.min(1, tileIn)) * -20}deg)`, boxShadow: "0 18px 40px rgba(40,96,70,0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="110" height="110" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6l6 6 4-3 8 8" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - lineDraw} />
              <path d="M21 11v6h-6" opacity={interpolate(lineDraw, [0.8, 1], [0, 1], clamp)} />
            </svg>
          </div>
          {/* letters springing up */}
          <div style={{ position: "absolute", left: 0, right: 0, top: HEAD_Y - 90, display: "flex", justifyContent: "center" }}>
            {LETTERS.map((ch, i) => {
              const s = sp(HEAD_AT + 4 + i * 2, { stiffness: 180, damping: 11 });
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    fontSize: 140,
                    fontWeight: 700,
                    letterSpacing: -4,
                    color: COLORS.inkEmphasis,
                    whiteSpace: "pre",
                    opacity: interpolate(s, [0, 0.4], [0, 1], clamp),
                    transform: `translateY(${(1 - s) * 90}px) rotate(${(1 - Math.min(1, s)) * 12}deg)`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>
          {/* a price line dipping to an orange dot */}
          <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
            <path d={`M240,${HEAD_Y + 150} C360,${HEAD_Y + 120} 420,${HEAD_Y + 190} 540,${HEAD_Y + 170} S720,${HEAD_Y + 230} 840,${HEAD_Y + 250}`} fill="none" stroke={COLORS.primary} strokeWidth={10} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - lineDraw} />
            {lineDraw > 0.98 && <circle cx={840} cy={HEAD_Y + 250} r={18 * Math.min(1, pillIn * 1.4)} fill={COLORS.accent} />}
          </svg>
          {/* source pill */}
          <div style={{ position: "absolute", left: 0, right: 0, top: HEAD_Y + 320, display: "flex", justifyContent: "center" }}>
            <div style={{ padding: "16px 32px", borderRadius: 999, backgroundColor: `${COLORS.primary}1A`, color: COLORS.primary, fontSize: 34, fontWeight: 600, transform: `scale(${pillIn})`, opacity: interpolate(pillIn, [0, 0.3], [0, 1], clamp) }}>
              DA daily market prices
            </div>
          </div>
        </div>
      )}

      {/* 3. the reel: a 3D drum with a window in the middle */}
      {frame >= SPIN_AT - 12 && (
        <div style={{ position: "absolute", inset: 0, opacity: reelIn }}>
          <div
            style={{
              position: "absolute",
              left: 50,
              right: 50,
              top: HEAD_Y - ROW / 2 - 6,
              height: ROW + 12,
              borderRadius: 40,
              backgroundColor: COLORS.white,
              boxShadow: "0 24px 60px rgba(43,52,55,0.12), 0 2px 6px rgba(43,52,55,0.05)",
              opacity: 1 - windowOut,
            }}
          />
          {Array.from({ length: REEL_LEN }, (_, j) => {
            const d = j - pos;
            if (Math.abs(d) > 2.6) return null;
            const isLogo = j === REEL_LEN - 1;
            const f = FEATURES[j];
            const color = PALETTE[j % PALETTE.length];
            const fade = Math.max(0, 1 - Math.abs(d) * 0.45);
            const opacity = isLogo ? fade : fade * (frame >= LAND_AT ? 1 - windowOut : 1);
            return (
              <div
                key={j}
                style={{
                  position: "absolute",
                  left: 70,
                  right: 70,
                  top: HEAD_Y - ROW / 2,
                  height: ROW,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 26,
                  opacity,
                  filter: `blur(${Math.min(5, speed * 0.07) + Math.abs(d) * 0.8}px)`,
                  // the drum: rows curve away above and below the window
                  transform: `perspective(1400px) translateY(${Math.sin(Math.max(-1.4, Math.min(1.4, d * 0.5))) * ROW * 2.1}px) rotateX(${-d * 26}deg) scale(${isLogo ? landPop : 1})`,
                }}
              >
                {isLogo ? (
                  <>
                    <Img src={logo} style={{ height: 130 }} />
                    <span style={{ fontSize: 116, fontWeight: 700, color: COLORS.primary, letterSpacing: -3 }}>AnoUlam</span>
                  </>
                ) : (
                  <>
                    <div style={{ width: 96, height: 96, borderRadius: 30, backgroundColor: `${color}22`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 54, flexShrink: 0 }}>{f.emoji}</div>
                    <span style={{ fontSize: 62, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.5, whiteSpace: "nowrap" }}>{f.text}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* a little confetti as it lands */}
      {frame >= LAND_AT && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          {Array.from({ length: 22 }, (_, i) => {
            const t = frame - LAND_AT;
            const angle = (-90 + (rand(i, 1) - 0.5) * 150) * (Math.PI / 180);
            const v = 13 + rand(i, 2) * 12;
            const x = CX + (rand(i, 3) - 0.5) * 360 + Math.cos(angle) * v * t;
            const y = HEAD_Y - 30 + Math.sin(angle) * v * t + 0.5 * t * t;
            const fade = interpolate(t, [28, 50], [1, 0], clamp);
            return <rect key={i} x={x - 8} y={y - 4} width={16} height={8} rx={2} fill={PALETTE[i % PALETTE.length]} opacity={fade} transform={`rotate(${t * (rand(i, 4) * 16 - 8)} ${x} ${y})`} />;
          })}
        </svg>
      )}

      {/* 4. Get it on: App Store and Google Play */}
      {frame >= STORE_AT && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 1360, display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
          <span style={{ fontSize: 40, fontWeight: 600, color: COLORS.inkSubtle, opacity: interpolate(storeIn(0), [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - storeIn(0)) * 24}px)` }}>Get it on</span>
          <div style={{ display: "flex", gap: 28 }}>
            {(["apple", "google"] as const).map((st, i) => {
              const s = storeIn(i + 1);
              return (
                <div key={st} style={{ opacity: interpolate(s, [0, 0.4], [0, 1], clamp), transform: `translateY(${(1 - s) * 60}px) scale(${0.9 + 0.1 * s})` }}>
                  <StoreBadge store={st} />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Finger x={g1.x} y={BOARD_CY} opacity={g1.opacity} press={g1.press} />
      <Finger x={g2.x} y={BOARD_CY} opacity={g2.opacity} press={g2.press} />
      <Finger x={g3.x} y={HEAD_Y} opacity={g3.opacity} press={g3.press} />
    </AbsoluteFill>
  );
};

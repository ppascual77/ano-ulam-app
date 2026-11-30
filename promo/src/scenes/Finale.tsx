import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import appleLogo from "../../../assets/icons/apple-logo.png";
import logoWhite from "../../../assets/icons/logo_white.png";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { COLORS } from "../theme";
import { BOARD, DROPS, RollingPrice } from "./Notify";

// #10 Finale, picking up on Price Watch's drops board (just the card):
// 1. a swipe: the card dips under the finger, tilts as it's dragged, sweeps away turning;
//    the "went up" board swings in and settles with a soft spring, its prices rolling up;
// 2. another swipe: "Price Watch" comes alive (icon tile, letters springing up, a price line);
// 3. swipes up: every feature gets the same treatment (its own coloured icon tile drawing
//    its icon, letters springing up, a line under it), faster and faster, landing on
//    AnoUlam (logo tile, green letters, a little confetti);
// 4. "Get it on" with the App Store and Google Play badges.

// Ends ~4 s after the badges arrive, slowly pushing in the whole time (no freeze).
export const FINALE_FRAMES = 770;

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
// Each feature's screen: a short headline, a line under it, and a line icon (24×24, round strokes).
const FEATURES = [
  { title: "Budget Meals", sub: "Meals that fit your budget", icon: ["M3 7h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M3 7l12-4v4", "M16 13h2"] },
  { title: "Meal Planner", sub: "Plan your whole week", icon: ["M4 6h16v14H4z", "M4 10h16", "M8 3v5M16 3v5"] },
  { title: "Grocery List", sub: "Today's grocery list, ready", icon: ["M3 4h2l2.5 11h10l2-8H7", "M10 20h.01M17 20h.01"] },
  { title: "Pantry", sub: "Cook with what you have", icon: ["M5 19c0-9 6-14 15-14 0 9-5 15-14 15", "M5 19 13 11"] },
  { title: "Macros", sub: "Nutrition for every meal", icon: ["M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 2"] },
  { title: "Cook Mode", sub: "Step by step, hands-free", icon: ["M17 21a1 1 0 0 0 1-1v-5.35c0-.46.32-.84.73-1.04a4 4 0 0 0-2.14-7.59 5 5 0 0 0-9.18 0 4 4 0 0 0-2.14 7.59c.41.2.73.58.73 1.04V20a1 1 0 0 0 1 1Z", "M6 17h12"] },
  { title: "Read Aloud", sub: "Steps read out loud", icon: ["M4 9h4l5-4v14l-5-4H4z", "M16 9a3 3 0 0 1 0 6", "M18.5 6.5a7 7 0 0 1 0 11"] },
  { title: "Save Meals", sub: "Keep your favorites", icon: ["M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"] },
  { title: "Share Recipes", sub: "Post your own recipes", icon: ["M4 20h4L19 9l-4-4L4 16z", "M14 6l4 4"] },
  { title: "New Meals", sub: "Fresh ideas every week", icon: ["M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"] },
];

const SWIPE1 = 28; // finger starts dragging
const DRAG = 16;
const SWIPE2 = 158;
const RISE_ROLL = SWIPE1 + DRAG + 30;
const HEAD_AT = SWIPE2 + DRAG + 2;
const UP0 = HEAD_AT + 70; // first swipe up, from Price Watch
// Each next screen arrives a little sooner than the last.
// Accelerating: each screen stays a little less long, down to ~0.27 s (still readable).
const GAPS = [40, 34, 29, 25, 22, 20, 18, 17, 16, 16];
const SCREEN_AT = (() => {
  const at = [UP0 + 10];
  for (const g of GAPS) at.push(at[at.length - 1] + g);
  return at; // FEATURES[i] at SCREEN_AT[i]; AnoUlam at SCREEN_AT[FEATURES.length]
})();
const LOGO_AT = SCREEN_AT[FEATURES.length];
const STORE_AT = LOGO_AT + 34;
const RISE_PX = 420; // how far a screen travels as it's swiped up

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

// One screen, in Price Watch's format: an icon tile drawing its icon, the headline's letters
// springing up, a line under it. It enters from below at `at` and leaves upward at `leaveAt`.
function FeatureScreen({ title, sub, icon, color, at, leaveAt, logoTile = false, titleColor = COLORS.inkEmphasis }: { title: string; sub?: string; icon?: string[]; color: string; at: number; leaveAt?: number; logoTile?: boolean; titleColor?: string }) {
  // The faster the pace, the tighter its own timings, so it finishes building in time.
  const pace = leaveAt === undefined ? 1 : Math.min(1, (leaveAt + 6 - at) / 34);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (a: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - a, fps, config: { mass: 1, ...config } });
  if (frame < at - 2) return null;
  const enter = sp(at, { stiffness: 150, damping: 15 });
  const leave = leaveAt === undefined ? 0 : interpolate(frame, [leaveAt, leaveAt + 12], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  if (leave >= 1) return null;
  const tile = sp(at + 2, { stiffness: 170, damping: 11 });
  const draw = interpolate(frame, [at + 4 * pace, at + 4 * pace + 18 * pace], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const subIn = sp(at + 8 * pace, { stiffness: 170, damping: 16 });
  const y = (1 - enter) * RISE_PX - leave * RISE_PX;
  const letters = title.split("");
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateY(${y}px)`, opacity: interpolate(enter, [0, 0.3], [0, 1], clamp) * (1 - leave), filter: `blur(${leave * 6}px)` }}>
      <div style={{ position: "absolute", left: CX - 80, top: HEAD_Y - 330, width: 160, height: 160, borderRadius: 40, backgroundColor: color, transform: `scale(${tile}) rotate(${(1 - Math.min(1, tile)) * -20}deg)`, boxShadow: `0 18px 40px ${color}55`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {logoTile ? (
          <Img src={logoWhite} style={{ height: 104 }} />
        ) : (
          <svg width="104" height="104" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {(icon ?? []).map((d, k) => (
              <path key={k} d={d} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
            ))}
          </svg>
        )}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: HEAD_Y - 90, display: "flex", justifyContent: "center" }}>
        {letters.map((ch, i) => {
          const s2 = sp(at + 2 + i * 1.5 * pace, { stiffness: 200, damping: 12 });
          return (
            <span key={i} style={{ display: "inline-block", fontSize: 132, fontWeight: 700, letterSpacing: -4, color: titleColor, whiteSpace: "pre", opacity: interpolate(s2, [0, 0.4], [0, 1], clamp), transform: `translateY(${(1 - s2) * 80}px) rotate(${(1 - Math.min(1, s2)) * 12}deg)` }}>
              {ch}
            </span>
          );
        })}
      </div>
      {sub && (
        <div style={{ position: "absolute", left: 0, right: 0, top: HEAD_Y + 110, textAlign: "center", fontSize: 44, fontWeight: 500, color: COLORS.inkSubtle, opacity: interpolate(subIn, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - subIn) * 24}px)` }}>
          {sub}
        </div>
      )}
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

  // "Price Watch", alive; it leaves upward with the first swipe up.
  const tileIn = sp(HEAD_AT, { stiffness: 170, damping: 11 });
  const lineDraw = interpolate(frame, [HEAD_AT + 14, HEAD_AT + 50], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const dotIn = sp(HEAD_AT + 46, { stiffness: 170, damping: 12 });
  const headLeave = interpolate(frame, [UP0, UP0 + 12], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });

  // A swipe-up flick: the finger lands low and flicks up.
  const flick = (at: number) => {
    const land = sp(at - 8, { stiffness: 220, damping: 18 });
    const up = interpolate(frame, [at, at + 10], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
    const lift = interpolate(frame, [at + 10, at + 16], [0, 1], clamp);
    return { y: 1420 - 520 * up, opacity: frame < at - 8 ? 0 : Math.min(1, land) * (1 - lift), press: frame >= at - 3 && frame < at + 10 ? 1 : 0 };
  };
  const f1 = flick(UP0 - 2);
  const f2 = flick(SCREEN_AT[1] - 8);

  // The end: logo pop, confetti, store badges.
  const landPop = frame >= LOGO_AT + 8 ? 1 + 0.05 * Math.sin(Math.min(1, sp(LOGO_AT + 8, { stiffness: 170, damping: 11 })) * Math.PI) : 1;
  const storeIn = (i: number) => sp(STORE_AT + i * 6, { stiffness: 140, damping: 13 });
  // A very slow push-in on the end card, from the logo landing to the last frame.
  const push = interpolate(frame, [LOGO_AT, FINALE_FRAMES], [1, 1.05], { ...clamp, easing: Easing.out(Easing.sin) });

  const LETTERS = "Price Watch".split("");

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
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
      {frame >= HEAD_AT && headLeave < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - headLeave, transform: `translateY(${-headLeave * RISE_PX}px)`, filter: `blur(${headLeave * 6}px)` }}>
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
            {lineDraw > 0.98 && <circle cx={840} cy={HEAD_Y + 250} r={18 * Math.min(1, dotIn * 1.4)} fill={COLORS.accent} />}
          </svg>
        </div>
      )}

      {/* 3. every feature, Price Watch style, swiped up one after another; then AnoUlam */}
      {FEATURES.map((f, i) => (
        <FeatureScreen key={f.title} title={f.title} sub={f.sub} icon={f.icon} color={PALETTE[(i + 1) % PALETTE.length]} at={SCREEN_AT[i]} leaveAt={SCREEN_AT[i + 1] - 6} />
      ))}
      <div style={{ position: "absolute", inset: 0, transform: `scale(${push})`, transformOrigin: "540px 1100px" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${landPop})`, transformOrigin: `540px ${HEAD_Y}px` }}>
        <FeatureScreen title="AnoUlam" color={COLORS.primary} at={LOGO_AT} logoTile titleColor={COLORS.primary} />
      </div>

      {/* a little confetti as it lands */}
      {frame >= LOGO_AT + 8 && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          {Array.from({ length: 22 }, (_, i) => {
            const t = frame - (LOGO_AT + 8);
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

      </div>

      <Finger x={g1.x} y={BOARD_CY} opacity={g1.opacity} press={g1.press} />
      <Finger x={g2.x} y={BOARD_CY} opacity={g2.opacity} press={g2.press} />
      <Finger x={CX + 160} y={f1.y} opacity={f1.opacity} press={f1.press} />
      <Finger x={CX + 160} y={f2.y} opacity={f2.opacity} press={f2.press} />
    </AbsoluteFill>
  );
};

// The end card exactly as the finale's last frame leaves it (pushed in to 1.05), for the
// outro to start from.
export function EndCard() {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <div style={{ position: "absolute", inset: 0, transform: "scale(1.05)", transformOrigin: "540px 1100px" }}>
        <div style={{ position: "absolute", left: CX - 80, top: HEAD_Y - 330, width: 160, height: 160, borderRadius: 40, backgroundColor: COLORS.primary, boxShadow: `0 18px 40px ${COLORS.primary}55`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Img src={logoWhite} style={{ height: 104 }} />
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: HEAD_Y - 90, display: "flex", justifyContent: "center", fontSize: 132, fontWeight: 700, letterSpacing: -4, color: COLORS.primary }}>AnoUlam</div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 1360, display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
          <span style={{ fontSize: 40, fontWeight: 600, color: COLORS.inkSubtle }}>Get it on</span>
          <div style={{ display: "flex", gap: 28 }}>
            <StoreBadge store="apple" />
            <StoreBadge store="google" />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

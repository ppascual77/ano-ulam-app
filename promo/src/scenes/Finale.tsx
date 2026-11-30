import { AbsoluteFill, Easing, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import adobo from "../../../assets/mock-adobo-meal.jpg";
import appleLogo from "../../../assets/icons/apple-logo.png";
import logoWhite from "../../../assets/icons/logo_white.png";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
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
export const FINALE_FRAMES = 1154; // 770 + the strip -> meal -> week beat (384 frames, SWIPE2 to SWIPE3)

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
// After the "went up" board: one strip is singled out, turns green as its price drops,
// becomes part of a cheaper meal card, which shrinks to a dot that becomes the week's plan.
const FOCUS_AT = SWIPE2; // the other rows fade, one strip remains
const GREEN_AT = FOCUS_AT + 30; // it turns green, its price rolls down
const CARD_AT = FOCUS_AT + 104; // the meal card grows around it
const PLAN_AT = CARD_AT + 110; // the card shrinks to a dot
const BURST_AT = PLAN_AT + 38; // the dot becomes seven days
const SWIPE3 = PLAN_AT + 170; // swipe on to Price Watch
const HEAD_AT = SWIPE3 + DRAG + 2;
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

function Board({ tone, rows, rollAt, fade = 0, hideRow = -1 }: { tone: "drop" | "rise"; rows: { name: string; from: number; to: number }[]; rollAt: number; fade?: number; hideRow?: number }) {
  const drop = tone === "drop";
  return (
    <div style={{ position: "absolute", inset: 0, borderRadius: 48, padding: "36px 44px 14px", boxSizing: "border-box", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, backgroundColor: drop ? COLORS.brandGreenDark : RISE_BG, opacity: 1 - fade }} />
      <div style={{ position: "relative", display: "flex", justifyContent: "space-between", fontSize: 26, lineHeight: "32px", fontWeight: 700, letterSpacing: 4, color: "rgba(255,255,255,0.5)", opacity: 1 - fade }}>
        <span>{drop ? "DROPPED" : "WENT UP"} · NCR TODAY</span>
        <span>VS LAST WEEK</span>
      </div>
      {rows.map((r, i) => {
        const pct = Math.round(((r.to - r.from) / r.from) * 100);
        return (
          <div key={r.name} style={{ position: "relative", height: (BOARD.h - 100) / 3, marginTop: i === 0 ? 20 : 0, display: "flex", alignItems: "center", gap: 22, borderTop: "2px solid rgba(255,255,255,0.1)", opacity: i === hideRow ? 0 : 1 - fade }}>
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

// SAMPLE prices for the strip -> meal beat.
const STRIP = { row: 0, from: 170, to: 120, weekAgo: 140 }; // Bawang, from the went-up board
const MEAL_CARD = { w: 900, h: 1180, top: 380, radius: 56 };
const MEAL_PRICE = { from: 110, to: 104 }; // Pork Adobo per serving, now cheaper
const ROW_H = (BOARD.h - 100) / 3;
const ROW_TOP = BOARD.top + 36 + 32 + 20 + 2; // the strip's row on the board
const STRIP_IN_CARD = { top: MEAL_CARD.top + 790, h: 130, w: 820 };
// The week calendar the dot scatters into: a check lands on every day.
const CAL = { w: 760, h: 330, cy: 960 };
const CAL_TOP = CAL.cy - CAL.h / 2;
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const CELL = (CAL.w - 80) / 7;
const cellX = (i: number) => 540 - CAL.w / 2 + 40 + CELL * (i + 0.5);
const DATE_Y = CAL_TOP + 236;
const WEEK_Y = CAL.cy;

function StripRow({ priceFrom, priceTo, rollAt, green }: { priceFrom: number; priceTo: number; rollAt: number; green: number }) {
  const pctUp = Math.round(((STRIP.from - STRIP.weekAgo) / STRIP.weekAgo) * 100);
  const pctDown = Math.round(((STRIP.to - STRIP.weekAgo) / STRIP.weekAgo) * 100);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22, width: "100%", height: "100%" }}>
      <span style={{ flex: 1, fontSize: 44, fontWeight: 600, color: COLORS.white, whiteSpace: "nowrap" }}>{RISES[STRIP.row].name}</span>
      <RollingPrice from={priceFrom} to={priceTo} at={rollAt} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, width: 150 }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "8px 16px", borderRadius: 999, backgroundColor: COLORS.white, minWidth: 118 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, opacity: 1 - green }}>
            <svg width="20" height="20" viewBox="0 0 10 10"><path d="M1 7h8L5 2z" fill={TREND_UP} /></svg>
            <span style={{ fontSize: 30, fontWeight: 800, color: TREND_UP }}>+{pctUp}%</span>
          </div>
          <div style={{ position: "absolute", display: "flex", alignItems: "center", gap: 6, opacity: green }}>
            <svg width="20" height="20" viewBox="0 0 10 10"><path d="M1 3h8L5 8z" fill={TREND_DOWN} /></svg>
            <span style={{ fontSize: 30, fontWeight: 800, color: TREND_DOWN }}>{pctDown}%</span>
          </div>
        </div>
        <span style={{ fontSize: 26, fontWeight: 400, color: "rgba(255,255,255,0.5)" }}>per kg</span>
      </div>
    </div>
  );
}

// One strip singled out -> green and cheaper -> part of a cheaper meal card -> a dot -> the week.
function StripToWeek() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (a: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - a, fps, config: { mass: 1, ...config } });

  const focus = interpolate(frame, [FOCUS_AT, FOCUS_AT + 24], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const lift = sp(FOCUS_AT + 6, { stiffness: 160, damping: 13 });
  const green = interpolate(frame, [GREEN_AT, GREEN_AT + 22], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const chipGreen = interpolate(frame, [GREEN_AT + 30, GREEN_AT + 40], [0, 1], clamp);

  // Into the card: the card (container) leads, the strip settles into its row.
  const cardS = sp(CARD_AT, { stiffness: 120, damping: 14 });
  const stripS = sp(CARD_AT + 4, { stiffness: 120, damping: 15 });
  const cardIn = frame >= CARD_AT;
  const pill = {
    left: interpolate(stripS, [0, 1], [CX - BOARD.w / 2, CX - STRIP_IN_CARD.w / 2]),
    top: interpolate(stripS, [0, 1], [ROW_TOP, STRIP_IN_CARD.top]),
    w: interpolate(stripS, [0, 1], [BOARD.w, STRIP_IN_CARD.w]),
    h: interpolate(stripS, [0, 1], [ROW_H, STRIP_IN_CARD.h]),
  };
  const sc = interpolate(stripS, [0, 1], [1, 0.84]);
  const card = {
    left: interpolate(cardS, [0, 1], [CX - BOARD.w / 2, CX - MEAL_CARD.w / 2]),
    top: interpolate(cardS, [0, 1], [ROW_TOP, MEAL_CARD.top]),
    w: interpolate(cardS, [0, 1], [BOARD.w, MEAL_CARD.w]),
    h: ratio(ROW_H, MEAL_CARD.h, cardS),
  };
  const photo = sp(CARD_AT + 12, { stiffness: 90, damping: 15 });
  const nameIn = sp(CARD_AT + 20, { stiffness: 150, damping: 15 });
  const priceIn = sp(CARD_AT + 26, { stiffness: 150, damping: 15 });
  const chip = sp(CARD_AT + 46, { stiffness: 180, damping: 12 });
  const rowsIn = (i: number) => sp(CARD_AT + 30 + i * 5, { stiffness: 150, damping: 15 });

  // Into the dot, then the week.
  const contentOut = interpolate(frame, [PLAN_AT, PLAN_AT + 12], [0, 1], clamp);
  const toDot = sp(PLAN_AT + 6, { stiffness: 120, damping: 16 });
  const DOT = 130;
  const planning = frame >= PLAN_AT + 6;
  const dot = {
    w: ratio(MEAL_CARD.w, DOT, toDot),
    h: ratio(MEAL_CARD.h, DOT, toDot),
    cy: interpolate(toDot, [0, 1], [MEAL_CARD.top + MEAL_CARD.h / 2, 960]),
  };
  const dotColor = interpolateColors(frame, [PLAN_AT + 6, PLAN_AT + 26], [COLORS.white, COLORS.primary]);
  const burst = frame >= BURST_AT;

  const cardBox = planning ? { left: CX - dot.w / 2, top: dot.cy - dot.h / 2, w: dot.w, h: dot.h } : card;
  const cardRadius = planning ? Math.min(dot.w, dot.h) / 2 : interpolate(cardS, [0, 1], [40, MEAL_CARD.radius], clamp);

  return (
    <>
      {/* the meal card (and, later, the dot) */}
      {cardIn && !burst && (
        <div
          style={{
            position: "absolute",
            left: cardBox.left,
            top: cardBox.top,
            width: cardBox.w,
            height: cardBox.h,
            borderRadius: cardRadius,
            backgroundColor: planning ? dotColor : COLORS.white,
            boxShadow: "0 30px 70px rgba(43,52,55,0.14), 0 2px 6px rgba(43,52,55,0.05)",
            overflow: "hidden",
          }}
        >
          {contentOut < 1 && (
            <div style={{ position: "absolute", left: 0, top: 0, width: MEAL_CARD.w, height: MEAL_CARD.h, opacity: 1 - contentOut, filter: `blur(${contentOut * 8}px)` }}>
              <div style={{ position: "absolute", left: 24, right: 24, top: 24, height: 500, borderRadius: 40, overflow: "hidden", opacity: interpolate(photo, [0, 0.5], [0, 1], clamp) }}>
                <Img src={adobo} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${interpolate(photo, [0, 1], [1.25, 1])})` }} />
              </div>
              <div style={{ position: "absolute", left: 60, top: 560, fontSize: 64, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.5, opacity: interpolate(nameIn, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - nameIn) * 24}px)` }}>Pork Adobo</div>
              <div style={{ position: "absolute", left: 60, right: 60, top: 660, display: "flex", alignItems: "center", justifyContent: "space-between", opacity: interpolate(priceIn, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - priceIn) * 24}px)` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <RollingPrice from={MEAL_PRICE.from} to={MEAL_PRICE.to} at={CARD_AT + 34} color={TREND_DOWN} />
                  <span style={{ fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle }}>/ serving</span>
                </div>
                <div style={{ padding: "10px 20px", borderRadius: 999, backgroundColor: `${TREND_DOWN}1F`, color: TREND_DOWN, fontSize: 28, fontWeight: 700, transform: `scale(${chip})`, transformOrigin: "100% 50%", opacity: interpolate(chip, [0, 0.3], [0, 1], clamp) }}>Cheaper this week</div>
              </div>
              {[
                { name: "Pork belly", qty: "1 kg" },
                { name: "Toyo", qty: "½ cup" },
              ].map((r, i) => (
                <div key={r.name} style={{ position: "absolute", left: 80, right: 80, top: 950 + i * 96, height: 96, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 36, color: COLORS.inkEmphasis, borderTop: "2px solid rgba(43,52,55,0.06)", opacity: interpolate(rowsIn(i), [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - rowsIn(i)) * 20}px)` }}>
                  <span style={{ fontWeight: 500 }}>{r.name}</span>
                  <span style={{ fontWeight: 600 }}>{r.qty}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* the strip: singled out, turning green, settling into the card */}
      {contentOut < 1 && (
        <div
          style={{
            position: "absolute",
            left: pill.left,
            top: pill.top,
            width: pill.w,
            height: pill.h,
            borderRadius: 40,
            transform: `scale(${1 + 0.03 * Math.min(1, lift) * (1 - Math.min(1, stripS))})`,
            opacity: 1 - contentOut,
            filter: `blur(${contentOut * 8}px)`,
          }}
        >
          <div style={{ position: "absolute", inset: 0, borderRadius: 40, backgroundColor: interpolateColors(green, [0, 1], [RISE_BG, COLORS.brandGreenDark]), opacity: focus, boxShadow: `0 ${20 * focus}px ${44 * focus}px rgba(0,0,0,${0.22 * focus})` }} />
          <div style={{ position: "absolute", left: 44 * sc, top: 0, width: (pill.w - 88 * sc) / sc, height: pill.h / sc, transform: `scale(${sc})`, transformOrigin: "0 0" }}>
            <StripRow priceFrom={STRIP.from} priceTo={STRIP.to} rollAt={GREEN_AT + 4} green={chipGreen} />
          </div>
        </div>
      )}

      {/* the week: the dot scatters into seven circles that land on the calendar's days */}
      {burst && (() => {
        const cal = sp(BURST_AT + 4, { stiffness: 150, damping: 15 });
        return (
          <>
            <div style={{ position: "absolute", left: 540 - CAL.w / 2, top: CAL_TOP, width: CAL.w, height: CAL.h, borderRadius: 44, backgroundColor: COLORS.white, boxShadow: "0 24px 60px rgba(43,52,55,0.12), 0 2px 6px rgba(43,52,55,0.05)", transform: `scale(${0.85 + 0.15 * cal})`, opacity: interpolate(cal, [0, 0.4], [0, 1], clamp) }}>
              <div style={{ position: "absolute", left: 44, top: 40, fontSize: 38, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -0.8 }}>This week</div>
              {DAYS.map((d, i) => (
                <div key={i} style={{ position: "absolute", left: cellX(i) - (540 - CAL.w / 2) - 30, width: 60, top: 128, textAlign: "center", fontSize: 28, fontWeight: 600, color: COLORS.inkSubtle }}>{d}</div>
              ))}
            </div>
            {DAYS.map((_, i) => {
              // calm: a longer, gentler flight, one after another
              const at = BURST_AT + i * 5;
              const FLIGHT = 48;
              const t = interpolate(frame, [at, at + FLIGHT], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
              // curved path: out to a scattered point, then in to its day
              const a2 = (i / 7) * Math.PI * 2 + 0.4;
              const cx1 = 540 + Math.cos(a2) * 190;
              const cy1 = 960 + Math.sin(a2) * 150;
              const u = 1 - t;
              const x = u * u * 540 + 2 * u * t * cx1 + t * t * cellX(i);
              const y = u * u * 960 + 2 * u * t * cy1 + t * t * DATE_Y;
              const landed = frame >= at + FLIGHT;
              const pop = landed ? 1 + 0.06 * Math.sin(Math.min(1, sp(at + FLIGHT, { stiffness: 150, damping: 16 })) * Math.PI) : 1;
              const size = interpolate(t, [0, 1], [44, 72]) * pop;
              return (
                <div key={i} style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: "50%", backgroundColor: COLORS.primary, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 18px rgba(40,96,70,0.25)" }}>
                  <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5 10 17.5 19 7" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - interpolate(frame, [at + FLIGHT - 2, at + FLIGHT + 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) })} />
                  </svg>
                </div>
              );
            })}
          </>
        );
      })()}
    </>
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
  const g3 = gesture(SWIPE3);
  const outWeek = outgoing(g3, SWIPE3);
  const boardFade = interpolate(frame, [FOCUS_AT, FOCUS_AT + 24], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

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
      {in1.started && boardFade < 1 && (
        <div
          style={{
            position: "absolute",
            left: CX - BOARD.w / 2,
            top: BOARD.top,
            width: BOARD.w,
            height: BOARD.h,
            transform: frame < FOCUS_AT ? in1.transform : undefined,
            opacity: frame < FOCUS_AT ? in1.opacity : 1,
            filter: `drop-shadow(0 24px 40px rgba(0,0,0,${0.2 * (1 - boardFade)}))`,
          }}
        >
          <Board tone="rise" rows={RISES} rollAt={RISE_ROLL} fade={boardFade} hideRow={frame >= FOCUS_AT ? STRIP.row : -1} />
        </div>
      )}

      {/* 1b. one strip -> a cheaper meal -> the week's plan, then a swipe on */}
      {frame >= FOCUS_AT && !outWeek.gone && (
        <div style={{ position: "absolute", inset: 0, transform: frame >= SWIPE3 - 4 ? outWeek.transform : undefined, opacity: frame >= SWIPE3 - 4 ? outWeek.opacity : 1, transformOrigin: "540px 960px" }}>
          <StripToWeek />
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
      <Finger x={g3.x} y={WEEK_Y} opacity={g3.opacity} press={g3.press} />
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

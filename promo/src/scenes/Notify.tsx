import { AbsoluteFill, Easing, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logoWhite from "../../../assets/icons/logo_white.png";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { jump } from "../physics";
import { COLORS } from "../theme";
import { DRAW_AT, DRIFT_FRAMES, ORB, ORB_DOT, ORB_STROKE, ORB_Y, SPEAK_AT, tanglePath, THUMP_PEAK_MAX, TURN_FRAMES, voiceAt, VOICE_FRAMES } from "./Voice";

// #9 Notifications: the voice orb stops like the app's (the tangle and circle wind back
// up into the dot), the dot bounces, then fades to black as it glides to the top and
// becomes the Dynamic Island. The island opens into the app's push notifications, each
// new one arriving on top. The last, "This week's best buys", is tapped: the others slide
// away and it opens into Price Watch's first slide, the board of this week's top drops,
// its split-flap prices rolling from last week's to today's.

export const NOTIFY_FRAMES = 480;

const ORANGE = COLORS.accent;
const BLACK = "#0A0A0B";
const ISLAND = { w: 320, h: 96, y: 150 };
const NOTE = { w: 960, h: 190, top: 60, gap: 22, radius: 52 };
const slotTop = (s: number) => NOTE.top + s * (NOTE.h + NOTE.gap);

const OUT_FRAMES = 19; // VoiceOrb: 320 ms wind-up
const BOUNCE_AT = 24;
const ISLAND_AT = 64;
const BORN = [106, 182, 258]; // each notification opens out of the island
const FINGER_AT = 320;
const TAP_AT = 330;
const OPEN_AT = 344;
export const BOARD = { w: 960, h: 600, top: 650 };
const ROLL_AT = 378;

// SAMPLE meal names and prices (the wording follows the app's real pushes).
// Best buys arrives first, so the others push it down to the lowest slot, nearest the middle.
const NOTES = [
  { title: "This week's best buys 🛒", body: "Kamatis ₱20/kg less · Galunggong ₱20/kg less · Sibuyas ₱15/kg less than last week at NCR markets." },
  { title: "Your recipe is live! 🎉", body: "Kare-Kare is now on AnoUlam for everyone to cook." },
  { title: "5 new meals this week 🍲", body: "Sinigang, Tinola, Pinakbet and more. See what to cook." },
];
const PRICE = 0; // the best-buys notification: the one that gets tapped
const PRICE_SLOT = NOTES.length - 1; // where it ends up
export const DROPS = [
  { name: "Kamatis", from: 80, to: 60 },
  { name: "Galunggong", from: 220, to: 200 },
  { name: "Sibuyas", from: 140, to: 125 },
];

// The app's split-flap price: each digit rolls (at least a lap) from last week's to today's.
export function RollingPrice({ from, to, at }: { from: number; to: number; at: number }) {
  const frame = useCurrentFrame();
  const TILE_W = 38;
  const TILE_H = 64;
  const toStr = String(to);
  const fromStr = String(from).padStart(toStr.length, " ").slice(-Math.max(toStr.length, String(from).length));
  const digits = toStr.padStart(fromStr.length, " ");
  const chars = [" ", ..."0123456789", ..."0123456789"];
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <span style={{ fontSize: 36, fontWeight: 700, color: COLORS.white, marginRight: 4 }}>₱</span>
      {digits.split("").map((d, i) => {
        const f = fromStr[i] ?? " ";
        const start = f === " " ? 0 : 1 + Number(f);
        const end = d === " " ? 0 : 11 + Number(d);
        const t = interpolate(frame, [at + i * 4, at + i * 4 + 54], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
        const idx = start + (end - start) * t;
        return (
          <div key={i} style={{ width: TILE_W, height: TILE_H, overflow: "hidden", position: "relative" }}>
            <div style={{ position: "absolute", left: 0, top: -idx * TILE_H }}>
              {chars.map((c, k) => (
                <div key={k} style={{ width: TILE_W, height: TILE_H, lineHeight: `${TILE_H}px`, textAlign: "center", fontSize: 56, fontWeight: 700, color: COLORS.white }}>
                  {c}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function NoteContent({ n }: { n: (typeof NOTES)[number] }) {
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", gap: 28, padding: "0 40px" }}>
      <div style={{ width: 104, height: 104, borderRadius: 26, backgroundColor: COLORS.primary, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Img src={logoWhite} style={{ height: 66 }} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 38, fontWeight: 600, color: COLORS.white, whiteSpace: "nowrap" }}>{n.title}</span>
          <span style={{ fontSize: 28, fontWeight: 500, color: "rgba(255,255,255,0.45)" }}>now</span>
        </div>
        <div style={{ marginTop: 6, fontSize: 31, fontWeight: 500, color: "rgba(255,255,255,0.72)", lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{n.body}</div>
      </div>
    </div>
  );
}

export const Notify = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- 1. The orb winds back up into the dot (continuing the previous section's motion).
  const g = VOICE_FRAMES + frame;
  const drawn = 1 - interpolate(frame, [0, OUT_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const hush = interpolate(frame, [0, 10], [1, 0], clamp);
  const voice = 1 + (voiceAt(g - SPEAK_AT) - 1) * hush;
  const ring = ORB / 2 - ORB_STROKE;
  const tangleR = (ring * 0.85) / THUMP_PEAK_MAX;
  const phase = ((g - DRAW_AT) / DRIFT_FRAMES) * Math.PI * 2;
  const turn = ((g - DRAW_AT) / TURN_FRAMES) * 360;
  const dotIn = interpolate(drawn, [0, 0.25], [1, 0], clamp);

  // --- 2. Bounce (round: it only pulses, never squashes).
  const hop = jump(frame - BOUNCE_AT, 150, 14, 0.35);
  let pop = 0;
  for (const hit of hop.impacts) {
    const at = BOUNCE_AT + hit.frame;
    if (frame >= at) pop += 0.12 * Math.sin(Math.min(1, sp(at, { stiffness: 200, damping: 13 })) * Math.PI) * (hit.speed / ((2 * 150) / 14));
  }

  // --- 3. Black, up to the top, and into the island.
  const toTop = sp(ISLAND_AT, { stiffness: 100, damping: 17 });
  const toPill = sp(ISLAND_AT + 10, { stiffness: 120, damping: 16 });
  const dotColor = interpolateColors(frame, [ISLAND_AT, ISLAND_AT + 18], [ORANGE, BLACK]);
  const dotY = frame < ISLAND_AT ? ORB_Y - hop.height : interpolate(toTop, [0, 1], [ORB_Y, ISLAND.y]);
  const dotW = frame < ISLAND_AT ? ORB_DOT * (1 + pop) : ratio(ORB_DOT, ISLAND.w, toPill);
  const dotH = frame < ISLAND_AT ? ORB_DOT * (1 + pop) : ratio(ORB_DOT, ISLAND.h, toPill);

  // --- 6. Tap, then open into Price Watch.
  const finger = sp(FINGER_AT, { stiffness: 170, damping: 16 });
  const fingerOut = interpolate(frame, [TAP_AT + 10, TAP_AT + 22], [0, 1], clamp);
  const pressDown = interpolate(frame, [TAP_AT, TAP_AT + 5], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const press = frame >= TAP_AT ? pressDown * (1 - sp(TAP_AT + 5, { stiffness: 170, damping: 12 })) : 0;
  const open = sp(OPEN_AT, { stiffness: 110, damping: 17 });
  const othersOut = interpolate(frame, [OPEN_AT - 2, OPEN_AT + 16], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const boardIn = sp(OPEN_AT + 16, { stiffness: 140, damping: 16 });

  const showDot = frame < BORN[0] + 2;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* the orb winding up */}
      {drawn > 0 && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <circle cx={540} cy={ORB_Y} r={ring} fill="none" stroke={ORANGE} strokeWidth={ORB_STROKE} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - drawn} transform={`rotate(-90 540 ${ORB_Y})`} />
          <g transform={`translate(540 ${ORB_Y}) rotate(${turn}) scale(${voice}) translate(-540 ${-ORB_Y})`}>
            <path d={tanglePath(540, ORB_Y, tangleR, drawn, phase)} fill="none" stroke={ORANGE} strokeWidth={ORB_STROKE * 0.75} strokeLinejoin="round" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {/* the dot -> island */}
      {showDot && (
        <div
          style={{
            position: "absolute",
            left: 540 - dotW / 2,
            top: dotY - dotH / 2,
            width: dotW,
            height: dotH,
            borderRadius: Math.min(dotW, dotH) / 2,
            backgroundColor: dotColor,
            opacity: dotIn,
            transform: `scale(${0.4 + 0.6 * dotIn})`,
          }}
        />
      )}

      {/* "This week's fresh picks" and the carousel dots, around the board */}
      {frame >= OPEN_AT + 10 && (
        <>
          <div style={{ position: "absolute", left: 60, top: BOARD.top - 100, fontSize: 50, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1, opacity: interpolate(boardIn, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - boardIn) * 24}px)` }}>
            This week's fresh picks
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: BOARD.top + BOARD.h + 44, display: "flex", justifyContent: "center", gap: 12, opacity: interpolate(boardIn, [0, 0.6], [0, 1], clamp) }}>
            {[0, 1, 2, 3, 4].map((k) => (
              <div key={k} style={{ width: k === 0 ? 44 : 14, height: 14, borderRadius: 7, backgroundColor: k === 0 ? COLORS.primary : "rgba(43,52,55,0.18)" }} />
            ))}
          </div>
        </>
      )}

      {/* notifications */}
      {NOTES.map((n, k) => {
        if (frame < BORN[k]) return null;
        const isPrice = k === PRICE;
        // Slot: newest on top; older ones move down as each new one arrives.
        let slot = 0;
        for (let j = k + 1; j < NOTES.length; j++) slot += Math.min(1, sp(BORN[j] - 6, { stiffness: 130, damping: 17 }));
        const expand = sp(BORN[k], { stiffness: 150, damping: 15 });
        const appear = k === 0 ? 1 : Math.min(1, sp(BORN[k] - 10, { stiffness: 200, damping: 16 }));
        let w = interpolate(expand, [0, 1], [ISLAND.w, NOTE.w]);
        let h = interpolate(expand, [0, 1], [ISLAND.h, NOTE.h]);
        let top = interpolate(expand, [0, 1], [ISLAND.y - ISLAND.h / 2, slotTop(slot)]);
        let radius = Math.min(h / 2, interpolate(expand, [0, 1], [ISLAND.h / 2, NOTE.radius], clamp));
        let bg = BLACK;
        let opacity = appear;
        let dy = 0;
        let scale = k === 0 ? 1 : 0.6 + 0.4 * appear;
        const contentIn = interpolate(expand, [0.5, 1], [0, 1], clamp);
        let contentOpacity = contentIn;
        if (frame >= OPEN_AT - 2) {
          if (isPrice) {
            w = interpolate(open, [0, 1], [NOTE.w, BOARD.w]);
            h = interpolate(open, [0, 1], [NOTE.h, BOARD.h]);
            top = interpolate(open, [0, 1], [slotTop(PRICE_SLOT), BOARD.top]);
            radius = interpolate(open, [0, 1], [NOTE.radius, 48], clamp);
            bg = interpolateColors(frame, [OPEN_AT, OPEN_AT + 18], [BLACK, COLORS.brandGreenDark]);
            contentOpacity = 1 - interpolate(frame, [OPEN_AT, OPEN_AT + 8], [0, 1], clamp);
          } else {
            opacity *= 1 - othersOut;
            dy = -othersOut * 160; // the others are above it: they slide up and away
          }
        }
        if (isPrice && frame >= TAP_AT) scale *= 1 - press * 0.04;
        return (
          <div
            key={n.title}
            style={{
              position: "absolute",
              left: 540 - w / 2,
              top: top + dy,
              width: w,
              height: h,
              borderRadius: radius,
              backgroundColor: bg,
              opacity,
              transform: `scale(${scale})`,
              boxShadow: "0 24px 50px rgba(0,0,0,0.22)",
              overflow: "hidden",
              zIndex: isPrice && frame >= OPEN_AT - 2 ? 40 : 10 + k,
            }}
          >
            {contentOpacity > 0 && (
              <div style={{ position: "absolute", left: 0, top: 0, width: NOTE.w, height: NOTE.h, opacity: contentOpacity }}>
                <NoteContent n={n} />
              </div>
            )}
            {/* the board, inside the opened card */}
            {isPrice && frame >= OPEN_AT + 12 && (
              <div style={{ position: "absolute", left: 0, top: 0, width: BOARD.w, height: BOARD.h, padding: "36px 44px 14px", boxSizing: "border-box", opacity: interpolate(boardIn, [0, 0.5], [0, 1], clamp) }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, fontWeight: 700, letterSpacing: 4, color: "rgba(255,255,255,0.5)" }}>
                  <span>DROPPED · NCR TODAY</span>
                  <span>VS LAST WEEK</span>
                </div>
                {DROPS.map((d2, row) => {
                  const pct = Math.round(((d2.to - d2.from) / d2.from) * 100);
                  const rowIn = sp(OPEN_AT + 20 + row * 5, { stiffness: 150, damping: 16 });
                  return (
                    <div
                      key={d2.name}
                      style={{
                        height: (BOARD.h - 100) / 3,
                        marginTop: row === 0 ? 20 : 0,
                        display: "flex",
                        alignItems: "center",
                        gap: 22,
                        borderTop: "2px solid rgba(255,255,255,0.1)",
                        opacity: interpolate(rowIn, [0, 0.6], [0, 1], clamp),
                        transform: `translateY(${(1 - rowIn) * 20}px)`,
                      }}
                    >
                      <span style={{ flex: 1, fontSize: 44, fontWeight: 600, color: COLORS.white }}>{d2.name}</span>
                      <RollingPrice from={d2.from} to={d2.to} at={ROLL_AT + row * 13} />
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, width: 150 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 999, backgroundColor: COLORS.white }}>
                          <svg width="20" height="20" viewBox="0 0 10 10">
                            <path d="M1 3h8L5 8z" fill="#16A34A" />
                          </svg>
                          <span style={{ fontSize: 30, fontWeight: 800, color: "#16A34A" }}>{pct}%</span>
                        </div>
                        <span style={{ fontSize: 26, fontWeight: 400, color: "rgba(255,255,255,0.5)" }}>per kg</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {/* fingertip on the best-buys notification (now the lowest one) */}
      {frame >= FINGER_AT && fingerOut < 1 && (
        <div
          style={{
            position: "absolute",
            left: 540 + 120 - 46,
            top: slotTop(PRICE_SLOT) + NOTE.h / 2 - 46 + (1 - finger) * 40,
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: "rgba(255,255,255,0.3)",
            border: "4px solid rgba(255,255,255,0.85)",
            boxShadow: "0 8px 20px rgba(0,0,0,0.3)",
            opacity: Math.min(1, finger) * (1 - fingerOut),
            transform: `scale(${1 - press * 0.15})`,
            zIndex: 50,
          }}
        />
      )}
    </AbsoluteFill>
  );
};

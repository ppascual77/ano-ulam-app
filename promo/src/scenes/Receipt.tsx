import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logo from "../../../assets/icons/logo_clean.png";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { MEAL } from "../meal";
import { COLORS } from "../theme";
import { MacroCard, RING_R, RING_W, SEGMENTS, SMALL_PLATE } from "./Macros";
import { BOX_Y, captionTop, MEAL_BOX, Plate } from "./Meal";

// #4 Budget, as a receipt: the macros card, ring and plate blur away; the box flattens
// into a slim printer bar near the top, and a receipt unrolls down out of it line by line,
// swaying a little as it hangs: the meal, its ingredients with prices, the total, and
// the price per serving.

export const RECEIPT_FRAMES = 260;

// SAMPLE prices (₱) until the real ones come from the catalog; they add up to the meal's total.
const ITEMS = [
  { name: "Pork belly, 1 kg", price: 340 },
  { name: "Patatas", price: 30 },
  { name: "Bawang", price: 25 },
  { name: "Toyo", price: 20 },
  { name: "Suka", price: 15 },
  { name: "Laurel & paminta", price: 10 },
];
const TOTAL = ITEMS.reduce((n, i) => n + i.price, 0);
const PER_SERVING = Math.round(TOTAL / MEAL.servings);

const BAR = { w: 720, h: 110, y: 400 };
const SLOT_Y = BAR.y + BAR.h / 2 - 6; // paper comes out just under the bar's lip
const PAPER_W = 620;
const ZIGZAG = 18;

type Row = { kind: "logo" | "sub" | "dash" | "item" | "total" | "serving" | "pad"; h: number; name?: string; price?: number };
const ROWS: Row[] = [
  { kind: "logo", h: 130 },
  { kind: "sub", h: 54 },
  { kind: "dash", h: 44 },
  ...ITEMS.map((i) => ({ kind: "item" as const, h: 62, name: i.name, price: i.price })),
  { kind: "dash", h: 44 },
  { kind: "total", h: 74 },
  { kind: "serving", h: 92 },
  { kind: "pad", h: 40 },
];

const OUT_FRAMES = 14;
const BAR_AT = 6;
const SLOT_AT = 28;
const PRINT_AT = 40;
const GAP = 9; // frames between printed lines
const rowAt = (i: number) => PRINT_AT + i * GAP;
const servingRow = ROWS.findIndex((r) => r.kind === "serving");

// Zigzag (torn) bottom edge, at whatever length the paper has unrolled to.
const paperClip = (height: number) => {
  const teeth = 22;
  const pts = ["0 0", `${PAPER_W}px 0`, `${PAPER_W}px ${height - ZIGZAG}px`];
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * PAPER_W;
    pts.push(`${x}px ${i % 2 === 0 ? height - ZIGZAG : height}px`);
  }
  return `polygon(${pts.join(", ")})`;
};

const money = (n: number) => `₱${n}`;

export const Receipt = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Contents leave.
  const out = interpolate(frame, [0, OUT_FRAMES], [0, 1], clamp);

  // --- Box -> printer bar.
  const bar = sp(BAR_AT, { stiffness: 120, damping: 16 });
  const w = ratio(MEAL_BOX.size, BAR.w, bar);
  const h = ratio(MEAL_BOX.size, BAR.h, bar);
  const y = interpolate(bar, [0, 1], [BOX_Y, BAR.y]);
  const radius = Math.min(h / 2, interpolate(bar, [0, 1], [MEAL_BOX.radius, BAR.h / 2], clamp));
  const slotIn = interpolate(frame, [SLOT_AT, SLOT_AT + 10], [0, 1], clamp);

  // --- Feeding: each line pushes the paper down a step; each step nudges the sway.
  let fed = 0;
  let sway = 0;
  ROWS.forEach((r, i) => {
    const t = Math.min(1, sp(rowAt(i), { stiffness: 260, damping: 28 }));
    fed += r.h * t;
    const dt = frame - rowAt(i);
    if (dt > 0) sway += 0.5 * Math.exp(-dt / 16) * Math.sin(dt * 0.3);
  });
  sway += 0.35 * Math.sin((frame - PRINT_AT) * 0.05) * interpolate(frame, [PRINT_AT, PRINT_AT + 40], [0, 1], clamp);
  // The paper unrolls from the top: the header comes out first, each line appears below.
  const paperH = fed + ZIGZAG;
  const servingPop = sp(rowAt(servingRow) + 4, { stiffness: 170, damping: 11 });

  const ringOut = 1 - out;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* the paper, hanging from the slot */}
      {frame >= PRINT_AT && (
        <div
          style={{
            position: "absolute",
            left: 540 - PAPER_W / 2 - 40,
            top: SLOT_Y,
            width: PAPER_W + 80,
            height: 1500,
            overflow: "hidden",
            transform: `rotate(${sway}deg)`,
            transformOrigin: "50% 0",
          }}
        >
          <div style={{ position: "absolute", left: 40, top: 0, width: PAPER_W, height: paperH, filter: "drop-shadow(0 18px 30px rgba(43,52,55,0.14))" }}>
            <div style={{ width: PAPER_W, height: paperH, backgroundColor: COLORS.white, clipPath: paperClip(paperH), padding: "0 48px", boxSizing: "border-box", overflow: "hidden" }}>
              {ROWS.map((r, i) => (
                <div key={i} style={{ height: r.h, display: "flex", alignItems: "center", justifyContent: r.kind === "logo" || r.kind === "sub" ? "center" : "space-between" }}>
                  {r.kind === "logo" && (
                    <div style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: 26 }}>
                      <Img src={logo} style={{ height: 66 }} />
                      <span style={{ fontSize: 46, fontWeight: 700, color: COLORS.primary, letterSpacing: -1 }}>AnoUlam</span>
                    </div>
                  )}
                  {r.kind === "sub" && (
                    <span style={{ fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle }}>
                      {MEAL.name} · {MEAL.servings} servings
                    </span>
                  )}
                  {r.kind === "dash" && <div style={{ flex: 1, borderTop: "3px dashed rgba(43,52,55,0.22)" }} />}
                  {r.kind === "item" && (
                    <>
                      <span style={{ fontSize: 34, fontWeight: 500, color: COLORS.inkEmphasis }}>{r.name}</span>
                      <span style={{ fontSize: 34, fontWeight: 600, color: COLORS.inkEmphasis, fontVariantNumeric: "tabular-nums" }}>{money(r.price!)}</span>
                    </>
                  )}
                  {r.kind === "total" && (
                    <>
                      <span style={{ fontSize: 40, fontWeight: 700, color: COLORS.inkEmphasis }}>Total</span>
                      <span style={{ fontSize: 40, fontWeight: 700, color: COLORS.inkEmphasis, fontVariantNumeric: "tabular-nums" }}>{money(TOTAL)}</span>
                    </>
                  )}
                  {r.kind === "serving" && (
                    <>
                      <span style={{ fontSize: 40, fontWeight: 700, color: COLORS.primary }}>Per serving</span>
                      <span
                        style={{
                          fontSize: 60,
                          fontWeight: 700,
                          color: COLORS.primary,
                          letterSpacing: -1.5,
                          fontVariantNumeric: "tabular-nums",
                          transform: `scale(${frame >= rowAt(servingRow) + 4 ? 1 + Math.sin(Math.min(1, servingPop) * Math.PI) * 0.12 : 1})`,
                          transformOrigin: "100% 60%",
                        }}
                      >
                        {money(PER_SERVING)}
                      </span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* the box becoming the printer bar */}
      <div
        style={{
          position: "absolute",
          left: 540 - w / 2,
          top: y - h / 2,
          width: w,
          height: h,
          borderRadius: radius,
          backgroundColor: COLORS.white,
          boxShadow: "0 30px 70px rgba(43,52,55,0.16), 0 2px 6px rgba(43,52,55,0.06)",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: (w - (PAPER_W + 24)) / 2,
            bottom: 14,
            width: PAPER_W + 24,
            height: 10,
            borderRadius: 5,
            backgroundColor: "rgba(43,52,55,0.85)",
            opacity: slotIn,
            transform: `scaleX(${0.6 + 0.4 * slotIn})`,
          }}
        />
      </div>

      {/* macros contents, leaving */}
      {out < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: ringOut, filter: `blur(${out * 12}px)`, transform: `scale(${1 - out * 0.08})`, transformOrigin: `540px ${BOX_Y}px` }}>
          <Plate d={SMALL_PLATE} />
          <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
            {SEGMENTS.map((s) => {
              const a0 = ((s.from * 360 + 9 - 90) * Math.PI) / 180;
              const a1 = ((s.to * 360 - 9 - 90) * Math.PI) / 180;
              const x0 = 540 + RING_R * Math.cos(a0);
              const y0 = BOX_Y + RING_R * Math.sin(a0);
              const x1 = 540 + RING_R * Math.cos(a1);
              const y1 = BOX_Y + RING_R * Math.sin(a1);
              const large = (s.to - s.from) * 360 - 18 > 180 ? 1 : 0;
              return <path key={s.key} d={`M${x0},${y0} A${RING_R},${RING_R} 0 ${large} 1 ${x1},${y1}`} fill="none" stroke={s.color} strokeWidth={RING_W} strokeLinecap="round" />;
            })}
          </svg>
          <div style={{ position: "absolute", left: 0, right: 0, top: captionTop(MEAL_BOX.size) - 10, display: "flex", justifyContent: "center" }}>
            <MacroCard />
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

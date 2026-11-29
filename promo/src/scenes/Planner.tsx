import { AbsoluteFill, Easing, Freeze, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import adobo from "../../../assets/mock-adobo-meal.jpg";
import kaldereta from "../../../assets/mock-kaldereta-meal.jpg";
import budget from "../../../assets/discover/budget.jpg";
import highProt from "../../../assets/discover/high_prot.jpg";
import { useInterFont } from "../fonts";
import { clamp, Handoff, Headline, Pop, ratio } from "../kit";
import { jump } from "../physics";
import { COLORS, SPRINGS } from "../theme";
import { PRICE_CARD, PRICE_FRAMES, PriceWatch } from "./PriceWatch";

// Planner: the dark card shrinks to a ball that bursts into seven day tiles; they arc
// out and land in a row, stretch into the week's columns and fill with meals. A tap on
// Regenerate flips every meal in a wave. Then the columns fold back into tiles, turn
// green, and melt together (gooey) into one blob for the next scene.

export const PLANNER_FRAMES = 520;
export const BLOB = { x: 540, y: 900, r: 200 };

const INK = COLORS.inkEmphasis;
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const TILE = 118;
const GAP = 16;
const ROW_Y = 620; // tile centres once landed
const COL_H = 740;
const BALL = 160;
const PHOTOS = [adobo, kaldereta, highProt, budget];
// Slot tints from the app's meal-time colours (tailwind.config.js).
const SLOTS = [
  { bg: "#FEF1E6", border: "#FAEAD2" }, // breakfast
  { bg: "#EEEFE2", border: "#E5EDCA" }, // lunch
  { bg: "#FDEFE0", border: "#FFE2CF" }, // dinner
];

const SHRINK_AT = 10;
const BURST_AT = 48;
const FLIGHT = 30;
const GROW_AT = 140;
const REGEN_AT = 300; // button pops in
const TAP_AT = 336;
const FLIP_AT = TAP_AT + 8;
const FOLD_AT = 420;
const GOO_AT = 452;
const GOO_FRAMES = 44;

const tileX = (i: number) => 540 + (i - 3) * (TILE + GAP);

export const Planner = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number } = SPRINGS.morph) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Dark card -> ball, with a little swell right before it bursts.
  const shrink = sp(SHRINK_AT);
  const ballW = ratio(PRICE_CARD.w, BALL, shrink);
  const ballH = ratio(PRICE_CARD.h, BALL, shrink);
  const ballY = interpolate(shrink, [0, 1], [PRICE_CARD.top + PRICE_CARD.h / 2, 900]);
  const swell = interpolate(frame, [BURST_AT - 10, BURST_AT], [0, 0.18], { ...clamp, easing: Easing.in(Easing.quad) });
  const ballRadius = Math.min(Math.min(ballW, ballH) / 2, interpolate(shrink, [0, 1], [PRICE_CARD.radius, BALL / 2], clamp));

  // --- Button press for Regenerate.
  const pressDown = interpolate(frame, [TAP_AT, TAP_AT + 5], [0, 1], clamp);
  const press = pressDown * (1 - sp(TAP_AT + 5, SPRINGS.bouncy)) * 0.12;

  // --- Gooey merge.
  const goo = interpolate(frame, [GOO_AT, GOO_AT + GOO_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const core = sp(GOO_AT + 16, SPRINGS.morph);

  const tiles = DAYS.map((day, i) => {
    const launch = BURST_AT + i * 2;
    const t = interpolate(frame, [launch, launch + FLIGHT], [0, 1], clamp);
    const flying = frame >= launch && t < 1;
    const landed = frame >= launch + FLIGHT;
    // Parabolic arc from the ball to the tile's spot (gravity: linear + quadratic).
    const apex = 300 + Math.abs(i - 3) * 30;
    const arcY = 900 + (ROW_Y - 900) * t - apex * 4 * t * (1 - t);
    const arcX = 540 + (tileX(i) - 540) * Easing.out(Easing.quad)(t);
    // A small hop after landing, and squash on each touchdown.
    const hop = jump(frame - (launch + FLIGHT), 34, 7, 0.3);
    let squash = landed ? 0.22 * (1 - sp(launch + FLIGHT, SPRINGS.squash)) : 0;
    for (const hit of hop.impacts) squash += 0.08 * (1 - sp(launch + FLIGHT + hit.frame, SPRINGS.squash));
    const smear = flying ? 0.1 : 0;

    // Column growth (a wave from left to right), then folding back.
    const grow = sp(GROW_AT + i * 3, { ...SPRINGS.morph, mass: 1.1 });
    const fold = sp(FOLD_AT + (6 - i) * 2, SPRINGS.morph);
    const colH = interpolate(grow, [0, 1], [TILE, COL_H]) - (frame >= FOLD_AT ? (COL_H - TILE) * fold : 0);
    const radius = Math.min(TILE / 2, interpolate(colH, [TILE, TILE + 80], [TILE / 2, 40], clamp));

    const color = interpolateColors(frame, [launch + FLIGHT - 6, launch + FLIGHT + 6], [INK, COLORS.white]);
    const greenFill = sp(FOLD_AT + 14 + i * 2, SPRINGS.bouncy);
    const letterIn = sp(launch + FLIGHT, SPRINGS.bouncy);

    const cx = landed ? tileX(i) : arcX;
    const cy = landed ? ROW_Y - hop.height : arcY;
    return { day, i, cx, cy, colH, radius, color, squash, smear, greenFill, letterIn, visible: frame >= launch };
  });

  const showTiles = frame >= BURST_AT && frame < GOO_AT;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <Headline words={"Plan your\nwhole week."} at={BURST_AT + 40} outAt={FOLD_AT - 10} top={260} />

      {/* the ball (before it bursts) */}
      {frame < BURST_AT && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: ballY,
            width: ballW,
            height: ballH,
            marginLeft: -ballW / 2,
            marginTop: -ballH / 2,
            borderRadius: ballRadius,
            backgroundColor: INK,
            boxShadow: "0 30px 70px rgba(43,52,55,0.28)",
            transform: `scale(${1 + swell})`,
          }}
        />
      )}

      {/* day tiles / columns */}
      {showTiles &&
        tiles.map((t) =>
          !t.visible ? null : (
            <div
              key={t.i}
              style={{
                position: "absolute",
                left: t.cx - TILE / 2,
                top: t.cy - TILE / 2,
                width: TILE,
                height: t.colH,
                borderRadius: t.radius,
                backgroundColor: t.color,
                boxShadow: "0 14px 34px rgba(43,52,55,0.12)",
                transform: `scale(${1 - t.smear * 0.5 + t.squash * 0.8}, ${1 + t.smear - t.squash})`,
                transformOrigin: "50% 100%",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 0,
                  height: TILE,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 44,
                  fontWeight: 700,
                  color: COLORS.inkEmphasis,
                  transform: `scale(${t.letterIn})`,
                }}
              >
                {t.day}
              </div>
              {SLOTS.map((slot, s) => {
                const popIn = sp(GROW_AT + 16 + t.i * 3 + s * 5, SPRINGS.bouncy);
                const out = interpolate(frame, [FOLD_AT - 8, FOLD_AT + 2], [1, 0], clamp);
                // Regenerate: flip around the vertical axis, new meal on the far side.
                const flipT = interpolate(frame, [FLIP_AT + t.i * 3 + s * 2, FLIP_AT + t.i * 3 + s * 2 + 14], [0, 1], {
                  ...clamp,
                  easing: Easing.inOut(Easing.cubic),
                });
                const angle = flipT * Math.PI;
                const photo = PHOTOS[(t.i + s + (flipT > 0.5 ? 2 : 0)) % PHOTOS.length];
                return (
                  <div
                    key={s}
                    style={{
                      position: "absolute",
                      left: 10,
                      right: 10,
                      top: TILE + s * 200,
                      height: 184,
                      borderRadius: 28,
                      backgroundColor: slot.bg,
                      border: `3px solid ${slot.border}`,
                      transform: `scale(${popIn * out}) scaleX(${Math.max(0.02, Math.abs(Math.cos(angle)))})`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Img src={photo} style={{ width: 84, height: 84, borderRadius: 42, objectFit: "cover" }} />
                  </div>
                );
              })}
              {/* green rising from the middle as the tile folds back */}
              <div
                style={{
                  position: "absolute",
                  left: TILE / 2 - TILE / 2,
                  top: 0,
                  width: TILE,
                  height: TILE,
                  borderRadius: TILE / 2,
                  backgroundColor: COLORS.primary,
                  transform: `scale(${frame >= FOLD_AT ? t.greenFill : 0})`,
                }}
              />
            </div>
          ),
        )}

      {/* regenerate */}
      {frame >= REGEN_AT && frame < FOLD_AT + 10 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: ROW_Y - TILE / 2 + COL_H + 60, display: "flex", justifyContent: "center", opacity: interpolate(frame, [FOLD_AT - 6, FOLD_AT + 6], [1, 0], clamp) }}>
          <Pop at={REGEN_AT}>
            <div
              style={{
                padding: "24px 48px",
                borderRadius: 999,
                backgroundColor: COLORS.primary,
                color: COLORS.white,
                fontSize: 38,
                fontWeight: 600,
                transform: `scale(${1 - press})`,
                boxShadow: "0 12px 30px rgba(40,96,70,0.28)",
              }}
            >
              ↻ Regenerate
            </div>
          </Pop>
        </div>
      )}

      {/* gooey merge into one blob */}
      {frame >= GOO_AT && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <defs>
            <filter id="goo">
              <feGaussianBlur in="SourceGraphic" stdDeviation="16" result="b" />
              <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 36 -16" />
            </filter>
          </defs>
          <g filter="url(#goo)" fill={COLORS.primary}>
            {tiles.map((t) => (
              <circle
                key={t.i}
                cx={tileX(t.i) + (BLOB.x - tileX(t.i)) * goo}
                cy={ROW_Y + (BLOB.y - ROW_Y) * Easing.in(Easing.quad)(goo)}
                r={TILE / 2 * (1 - goo * 0.4)}
              />
            ))}
            <circle cx={BLOB.x} cy={BLOB.y} r={BLOB.r * core} />
          </g>
        </svg>
      )}

      <Handoff>
        <Freeze frame={PRICE_FRAMES - 1}>
          <PriceWatch />
        </Freeze>
      </Handoff>
    </AbsoluteFill>
  );
};

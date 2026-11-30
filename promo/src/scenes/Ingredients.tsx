import { AbsoluteFill, Easing, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { BASE_SERVINGS, INGREDIENTS, SCALED_SERVINGS } from "../recipe";
import { COLORS } from "../theme";
import { SAVE_BTN } from "./SaveMeal";
import { type Cue } from "../sfx";

// #7 Ingredients: the Saved button grows into a tall card. "Ingredients" and a servings
// stepper appear, the rows drop in one by one (a tiny bounce, icons popping), then a
// fingertip taps + : 4 servings becomes 6 and every quantity rolls up like an odometer,
// rippling down the list.

export const INGREDIENTS_FRAMES = 300;
export const RECIPE_CARD = { w: 880, h: 960, y: 960, radius: 56 };
export const HEADER_TOP = 56; // title row, from the card's top
export const PAD_X = 56;

const GREEN = COLORS.primary;
const ROW_H = 104;
const ROWS_TOP = 170;

const LABEL_OUT = 10;
const GROW_AT = 6;
const HEADER_AT = 30;
const ROWS_AT = 40;
const ROW_GAP = 5;
const FINGER_AT = 150;
const TAP_AT = 160;
const ROLL_AT = TAP_AT + 6; // the servings number, then each row in turn

// Text that rolls: the old value slides up and out, the new one up from below.
function Roll({ from, to, at, style }: { from: string; to: string; at: number; style: React.CSSProperties }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame >= at ? spring({ frame: frame - at, fps, config: { stiffness: 170, damping: 16, mass: 1 } }) : 0;
  // Both values share one grid cell, so the box is as wide as the longer one.
  return (
    <div style={{ display: "grid", overflow: "hidden", height: (style.fontSize as number) * 1.3, alignItems: "center" }}>
      <span style={{ ...style, gridArea: "1 / 1", justifySelf: "end", transform: `translateY(${-t * 110}%)`, opacity: 1 - Math.min(1, t) }}>{from}</span>
      <span style={{ ...style, gridArea: "1 / 1", justifySelf: "end", transform: `translateY(${(1 - t) * 110}%)`, opacity: Math.min(1, t) }}>{to}</span>
    </div>
  );
}

export const Ingredients = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // Saved button -> card (width leads, height follows; a slight overshoot).
  const labelOut = interpolate(frame, [0, LABEL_OUT], [0, 1], clamp);
  const wS = sp(GROW_AT, { stiffness: 130, damping: 14 });
  const hS = sp(GROW_AT + 5, { stiffness: 120, damping: 14 });
  const w = interpolate(wS, [0, 1], [SAVE_BTN.w, RECIPE_CARD.w]);
  const h = interpolate(hS, [0, 1], [SAVE_BTN.h, RECIPE_CARD.h]);
  const y = interpolate(hS, [0, 1], [SAVE_BTN.y, RECIPE_CARD.y]);
  const radius = Math.min(h / 2, interpolate(hS, [0, 1], [SAVE_BTN.h / 2, RECIPE_CARD.radius], clamp));
  const outline = 1 - Math.min(1, wS);

  // Header and the servings stepper.
  const header = sp(HEADER_AT, { stiffness: 140, damping: 16 });
  const finger = sp(FINGER_AT, { stiffness: 170, damping: 16 });
  const fingerOut = interpolate(frame, [TAP_AT + 10, TAP_AT + 22], [0, 1], clamp);
  const pressDown = interpolate(frame, [TAP_AT, TAP_AT + 5], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const press = frame >= TAP_AT ? pressDown * (1 - sp(TAP_AT + 5, { stiffness: 170, damping: 12 })) : 0;

  const cardLeft = 540 - RECIPE_CARD.w / 2;
  const cardTop = RECIPE_CARD.y - RECIPE_CARD.h / 2;
  const plusX = cardLeft + RECIPE_CARD.w - PAD_X - 34; // centre of the + button
  const plusY = cardTop + HEADER_TOP + 34;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <div
        style={{
          position: "absolute",
          left: 540 - w / 2,
          top: y - h / 2,
          width: w,
          height: h,
          borderRadius: radius,
          backgroundColor: COLORS.white,
          boxShadow: `inset 0 0 0 ${4 * outline}px ${GREEN}, 0 30px 70px rgba(43,52,55,0.14), 0 2px 6px rgba(43,52,55,0.05)`,
          overflow: "hidden",
        }}
      >
        {/* "Saved", leaving */}
        {labelOut < 1 && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", opacity: 1 - labelOut, filter: `blur(${labelOut * 8}px)` }}>
            <span style={{ fontSize: 40, fontWeight: 600, color: GREEN }}>Saved</span>
          </div>
        )}

        {/* header: title + servings stepper (laid out at full card size, revealed as it grows) */}
        <div
          style={{
            position: "absolute",
            left: (w - RECIPE_CARD.w) / 2 + PAD_X,
            width: RECIPE_CARD.w - PAD_X * 2,
            top: (h - RECIPE_CARD.h) / 2 + HEADER_TOP,
            height: 68,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: interpolate(header, [0, 0.6], [0, 1], clamp),
            transform: `translateY(${(1 - header) * 20}px)`,
          }}
        >
          <span style={{ fontSize: 52, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.2 }}>Ingredients</span>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "0 0 0 8px", borderRadius: 34, backgroundColor: "rgba(43,52,55,0.05)", height: 68 }}>
            <div style={{ width: 68, height: 68, borderRadius: 34, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 500, color: COLORS.inkSubtle }}>−</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Roll from={`${BASE_SERVINGS}`} to={`${SCALED_SERVINGS}`} at={ROLL_AT} style={{ fontSize: 36, fontWeight: 700, color: COLORS.inkEmphasis, fontVariantNumeric: "tabular-nums" }} />
              <span style={{ fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle }}>servings</span>
            </div>
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: GREEN,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 40,
                fontWeight: 500,
                color: COLORS.white,
                transform: `scale(${1 - press * 0.14})`,
              }}
            >
              +
            </div>
          </div>
        </div>

        {/* rows */}
        {INGREDIENTS.map((ing, i) => {
          const at = ROWS_AT + i * ROW_GAP;
          const s = sp(at, { stiffness: 170, damping: 13 });
          const icon = sp(at + 3, { stiffness: 200, damping: 11 });
          const rollAt = ROLL_AT + 6 + i * 4;
          const flash = frame >= rollAt ? Math.max(0, 1 - (frame - rollAt) / 24) : 0;
          return (
            <div
              key={ing.name}
              style={{
                position: "absolute",
                left: (w - RECIPE_CARD.w) / 2 + PAD_X,
                width: RECIPE_CARD.w - PAD_X * 2,
                top: (h - RECIPE_CARD.h) / 2 + ROWS_TOP + i * ROW_H,
                height: ROW_H,
                display: "flex",
                alignItems: "center",
                gap: 22,
                borderBottom: i < INGREDIENTS.length - 1 ? "2px solid rgba(43,52,55,0.06)" : undefined,
                opacity: interpolate(s, [0, 0.5], [0, 1], clamp),
                transform: `translateY(${(1 - s) * -36}px)`,
              }}
            >
              <div style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(43,52,55,0.04)", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${icon})` }}>
                <Img src={ing.icon} style={{ width: 42, height: 42, objectFit: "contain" }} />
              </div>
              <span style={{ flex: 1, fontSize: 38, fontWeight: 500, color: COLORS.inkEmphasis }}>{ing.name}</span>
              <Roll
                from={ing.base}
                to={ing.scaled}
                at={rollAt}
                style={{ fontSize: 38, fontWeight: 600, color: interpolateColors(flash, [0, 1], [COLORS.inkEmphasis, GREEN]), whiteSpace: "nowrap" }}
              />
            </div>
          );
        })}
      </div>

      {/* fingertip on + */}
      {frame >= FINGER_AT && fingerOut < 1 && (
        <div
          style={{
            position: "absolute",
            left: plusX - 46,
            top: plusY - 46 + (1 - finger) * 40,
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: "rgba(43,52,55,0.12)",
            border: "4px solid rgba(255,255,255,0.9)",
            boxShadow: "0 8px 20px rgba(43,52,55,0.25)",
            opacity: Math.min(1, finger) * (1 - fingerOut),
            transform: `scale(${1 - press * 0.15})`,
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export const INGREDIENTS_SFX: Cue[] = [
  { at: GROW_AT, sfx: "pop-lo", vol: 0.6 },
  ...INGREDIENTS.map((_, i) => ({ at: ROWS_AT + i * ROW_GAP, sfx: "tap-soft" as const, vol: 0.35 })),
  { at: TAP_AT, sfx: "tap" },
  ...INGREDIENTS.map((_, i) => ({ at: ROLL_AT + 6 + i * 4 + 8, sfx: "flap" as const, vol: 0.5 })),
];

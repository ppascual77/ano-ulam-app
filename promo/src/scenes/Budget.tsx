import { AbsoluteFill, Easing, Freeze, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import egg from "../../../assets/icons/egg-icon.png";
import fish from "../../../assets/icons/fish-icon.png";
import pork from "../../../assets/icons/pork-icon.png";
import veg from "../../../assets/icons/vegetable.icon.png";
import { Beat2, BEAT2_FRAMES, CARD } from "../Beat2";
import { useInterFont } from "../fonts";
import { clamp, Handoff, Headline, ratio, Rise } from "../kit";
import { drop, jump } from "../physics";
import { COLORS, SPRINGS } from "../theme";

// Budget: the card's price becomes a ₱ coin (orange flood from the price), the coin
// flips through the air and bounces three times, then stretches into a weekly budget
// bar. Meals drop onto the bar one by one and are absorbed, filling it.

export const BUDGET_FRAMES = 380;
export const BUDGET_BAR = { w: 860, h: 130, y: 960 };

const COIN = 240;
const KNOB = BUDGET_BAR.h;
const SHRINK_AT = 20;
const JUMP_AT = 66;
const CROUCH = 8;
const MORPH_AT = 150;
const CHIP_FALL = 22;
const CHIPS = [
  { at: 190, icon: pork, label: "Pork Adobo", fill: 0.36 },
  { at: 222, icon: veg, label: "Pinakbet", fill: 0.55 },
  { at: 254, icon: fish, label: "Paksiw na Isda", fill: 0.72 },
  { at: 286, icon: egg, label: "Tortang Talong", fill: 0.86 },
];
const absorbAt = (i: number) => CHIPS[i].at + CHIP_FALL + 8;

export const Budget = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps, width: W } = useVideoConfig();
  const sp = (at: number, config = SPRINGS.morph) => spring({ frame: frame - at, fps, config });

  // --- Card -> coin, flooding orange from where the price sat on the card.
  const shrink = sp(SHRINK_AT);
  const flood = interpolate(frame, [6, 30], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const floodR = interpolate(flood, [0, 1], [40, Math.hypot(CARD.w, CARD.h)]);

  // --- Coin -> bar.
  const m = sp(MORPH_AT);
  const coinW = ratio(CARD.w, COIN, shrink);
  const coinH = ratio(CARD.h, COIN, shrink);
  const w = frame < MORPH_AT ? coinW : interpolate(m, [0, 1], [COIN, BUDGET_BAR.w]);
  const h = frame < MORPH_AT ? coinH : ratio(COIN, BUDGET_BAR.h, m);
  const radius =
    frame >= MORPH_AT ? Math.min(w, h) / 2 : Math.min(Math.min(w, h) / 2, interpolate(shrink, [0, 1], [CARD.radius, COIN / 2], clamp));

  // --- The jump: crouch, flip through the air, three bounces.
  const j = jump(frame - JUMP_AT, 430, 20, 0.5);
  const maxSpeed = (2 * 430) / 20;
  const crouch = interpolate(frame, [JUMP_AT - CROUCH, JUMP_AT], [0, 0.14], { ...clamp, easing: Easing.out(Easing.quad) }) * (frame < JUMP_AT ? 1 : 0);
  let squash = 0;
  for (const hit of j.impacts) squash += (hit.speed / maxSpeed) * 0.22 * (1 - sp(hit.frame + JUMP_AT, SPRINGS.squash));
  const flipAngle = interpolate(frame, [JUMP_AT, JUMP_AT + 44], [0, Math.PI * 4], { ...clamp, easing: Easing.out(Easing.cubic) });
  const flip = Math.max(0.06, Math.abs(Math.cos(flipAngle)));
  const faceUp = Math.cos(flipAngle) > 0;

  // --- Meals absorbed into the bar: the fill grows and the bar gives a little each time.
  let fillFrac = KNOB / BUDGET_BAR.w;
  let barSquash = 0;
  CHIPS.forEach((c, i) => {
    const prev = i === 0 ? KNOB / BUDGET_BAR.w : CHIPS[i - 1].fill;
    fillFrac += (c.fill - prev) * sp(absorbAt(i), SPRINGS.bouncy);
    barSquash += 0.1 * (1 - sp(absorbAt(i), SPRINGS.squash)) * (frame >= absorbAt(i) ? 1 : 0);
  });
  const knobW = frame < MORPH_AT ? w : Math.max(KNOB * 0.85, interpolate(m, [0, 1], [w, KNOB]));
  const fillW = frame < absorbAt(0) ? knobW : fillFrac * BUDGET_BAR.w;

  const scaleY = 1 - crouch - squash - barSquash;
  const scaleX = (frame < MORPH_AT ? flip : 1) * (1 + (crouch + squash) * 0.8 + barSquash * 0.3);
  const glyphX = frame < MORPH_AT ? w / 2 : interpolate(m, [0, 1], [w / 2, KNOB / 2]);
  const glyphSize = frame < MORPH_AT ? 140 : interpolate(m, [0, 1], [140, 64]);
  const glyphIn = sp(40, SPRINGS.bouncy);

  const y = BUDGET_BAR.y - j.height;
  const barLeft = (W - BUDGET_BAR.w) / 2;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <Headline words="Fits your budget." at={JUMP_AT + 8} />

      {/* labels above the bar */}
      <div style={{ position: "absolute", left: barLeft + 10, right: barLeft + 10, top: BUDGET_BAR.y - BUDGET_BAR.h / 2 - 76, display: "flex", justifyContent: "space-between" }}>
        <Rise at={MORPH_AT + 16}>
          <span style={{ fontSize: 36, fontWeight: 500, color: COLORS.inkSubtle }}>This week</span>
        </Rise>
        <Rise at={MORPH_AT + 20}>
          <span style={{ fontSize: 36, fontWeight: 600, color: COLORS.inkEmphasis }}>₱1,500 budget</span>
        </Rise>
      </div>

      {/* coin / bar */}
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
          boxShadow: "0 24px 60px rgba(40,96,70,0.16), 0 2px 6px rgba(43,52,55,0.06)",
          transform: `scale(${scaleX}, ${scaleY})`,
          transformOrigin: "50% 100%",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: fillW,
            borderRadius: frame < MORPH_AT ? radius : h / 2,
            backgroundColor: COLORS.accent,
            clipPath: frame < 40 ? `circle(${floodR}px at 15% 70%)` : undefined,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: glyphX,
            top: "50%",
            transform: `translate(-50%, -54%) scale(${glyphIn})`,
            fontSize: glyphSize,
            fontWeight: 700,
            color: COLORS.white,
            opacity: faceUp || frame >= MORPH_AT ? 1 : 0,
          }}
        >
          ₱
        </div>
      </div>

      {/* meals dropping onto the bar */}
      {CHIPS.map((c, i) => {
        const restY = BUDGET_BAR.y - BUDGET_BAR.h / 2 - 44;
        const d = drop(frame - c.at, restY + 160, CHIP_FALL, 0);
        if (frame < c.at) return null;
        const hit = c.at + CHIP_FALL;
        const absorb = interpolate(frame, [hit + 2, absorbAt(i) + 2], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
        if (absorb >= 1) return null;
        const prev = i === 0 ? KNOB / BUDGET_BAR.w : CHIPS[i - 1].fill;
        const x = barLeft + prev * BUDGET_BAR.w + 120;
        const land = 1 - spring({ frame: frame - hit, fps, config: SPRINGS.squash });
        const smear = d.height > 0 ? (Math.abs(d.velocity) / ((2 * (restY + 160)) / CHIP_FALL)) * 0.14 : 0;
        return (
          <div
            key={c.label}
            style={{
              position: "absolute",
              left: x,
              top: restY - d.height + absorb * 70,
              transform: `translate(-50%, -50%) scale(${(1 - smear * 0.5 + land * 0.12) * (1 - absorb * 0.8)}, ${(1 + smear - land * 0.18) * (1 - absorb * 0.8)})`,
              transformOrigin: "50% 100%",
              opacity: 1 - absorb,
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "14px 28px 14px 16px",
              borderRadius: 999,
              backgroundColor: COLORS.white,
              boxShadow: "0 12px 30px rgba(43,52,55,0.12)",
              whiteSpace: "nowrap",
            }}
          >
            <Img src={c.icon} style={{ width: 52, height: 52, objectFit: "contain" }} />
            <span style={{ fontSize: 34, fontWeight: 600, color: COLORS.inkEmphasis }}>{c.label}</span>
          </div>
        );
      })}

      <Rise at={absorbAt(3) + 12} style={{ position: "absolute", left: 0, right: 0, top: BUDGET_BAR.y + BUDGET_BAR.h / 2 + 50, textAlign: "center" }}>
        <span style={{ fontSize: 42, fontWeight: 600, color: COLORS.primary }}>Planned for your budget</span>
      </Rise>

      <Handoff>
        <Freeze frame={BEAT2_FRAMES - 1}>
          <Beat2 />
        </Freeze>
      </Handoff>
    </AbsoluteFill>
  );
};

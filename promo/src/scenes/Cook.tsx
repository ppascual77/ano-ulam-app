import { AbsoluteFill, Easing, Img, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { drop } from "../physics";
import { INGREDIENTS, SCALED_SERVINGS, STEPS } from "../recipe";
import { COLORS } from "../theme";
import { HEADER_TOP, PAD_X, RECIPE_CARD } from "./Ingredients";

// #8 Steps, in a kaldero: the ingredient names fade and their icons line up in a row,
// waiting; the card shrinks into an orange kaldero. Each step shows in big type above
// and plays out in the pot: icons arc out of the row and drop in (the pot gives a
// little), the bottles tip and pour, pepper sprinkles, and for the simmer the lid
// drops on with a bounce, steam rises and a ring timer fills around the pot.

export const COOK_FRAMES = 480;

const ORANGE = COLORS.accent;
const CARD_LEFT = 540 - RECIPE_CARD.w / 2;
const CARD_TOP = RECIPE_CARD.y - RECIPE_CARD.h / 2;
const ROW_H = 104;
const ROWS_TOP = 170;

// The pot (screen coordinates).
const RIM_Y = 1130; // top of the pot's mouth
const POT_BOTTOM = 1400;
const POT_C = { x: 540, y: 1270 };
const MOUTH_Y = RIM_Y + 24; // where things disappear into the pot

// Waiting row of ingredient icons.
const WAIT_Y = 790;
const CHIP = 96;
const waitX = (i: number) => 540 + (i - 3) * 122;
const rowIconPos = (i: number) => ({ x: CARD_LEFT + PAD_X + 32, y: CARD_TOP + ROWS_TOP + i * ROW_H + ROW_H / 2 });

const COLLAPSE_AT = 4;
const STEP0_AT = 60;
const STEP_GAP = 72;
const stepAt = (i: number) => STEP0_AT + i * STEP_GAP;
const DROP_FRAMES = 22;

// Which ingredient (by index in INGREDIENTS) drops in when, relative to its step.
// 0 pork, 1 patatas, 2 bawang, 3 toyo, 4 suka, 5 laurel, 6 mantika
const DROPS = [
  { ing: 6, at: stepAt(0) + 6, dx: -40 },
  { ing: 0, at: stepAt(0) + 20, dx: 20 },
  { ing: 2, at: stepAt(1) + 6, dx: -30 },
  { ing: 1, at: stepAt(1) + 20, dx: 30 },
  { ing: 5, at: stepAt(3) + 6, dx: 0 },
];
const POURS = [
  { ing: 3, side: -1 },
  { ing: 4, side: 1 },
];
const POUR_AT = stepAt(2) + 4;
const PEPPER_AT = stepAt(3) + 24;
const LID_AT = stepAt(4) + 6;
const STEAM_AT = LID_AT + 30;
const TIMER_AT = LID_AT + 24;
const TIMER_FRAMES = 70;

const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function Pot({ handles }: { handles: number }) {
  return (
    <g fill={ORANGE}>
      <rect x={250} y={RIM_Y - 22} width={580} height={44} rx={22} />
      <path d={`M292,${RIM_Y} L788,${RIM_Y} Q800,${POT_BOTTOM - 40} 700,${POT_BOTTOM} L380,${POT_BOTTOM} Q280,${POT_BOTTOM - 40} 292,${RIM_Y} Z`} />
      <g transform={`translate(272 ${RIM_Y + 70}) scale(${handles})`}>
        <rect x={-48} y={-22} width={70} height={44} rx={22} />
      </g>
      <g transform={`translate(808 ${RIM_Y + 70}) scale(${handles})`}>
        <rect x={-22} y={-22} width={70} height={44} rx={22} />
      </g>
    </g>
  );
}

export const Cook = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Collapse: names fade, icons line up, the card becomes the pot.
  const textOut = interpolate(frame, [COLLAPSE_AT, COLLAPSE_AT + 12], [0, 1], clamp);
  const shrink = sp(COLLAPSE_AT + 6, { stiffness: 120, damping: 15 });
  const cardW = interpolate(shrink, [0, 1], [RECIPE_CARD.w, 540]);
  const cardH = interpolate(shrink, [0, 1], [RECIPE_CARD.h, POT_BOTTOM - RIM_Y]);
  const cardY = interpolate(shrink, [0, 1], [RECIPE_CARD.y, (RIM_Y + POT_BOTTOM) / 2]);
  const cardColor = interpolateColors(frame, [COLLAPSE_AT + 8, COLLAPSE_AT + 30], [COLORS.white, ORANGE]);
  const potIn = interpolate(frame, [COLLAPSE_AT + 30, COLLAPSE_AT + 40], [0, 1], clamp);
  const handles = sp(COLLAPSE_AT + 34, { stiffness: 200, damping: 11 });

  // --- The pot gives a little each time something lands; the lid too.
  const landings = DROPS.map((d) => d.at + DROP_FRAMES);
  let squash = 0;
  for (const at of landings) if (frame >= at) squash += 0.05 * (1 - sp(at, { stiffness: 260, damping: 11 }));
  const lidH = 340;
  const lid = drop(frame - LID_AT, lidH, 20, 0.3);
  for (const hit of lid.impacts) squash += (hit.speed / ((2 * lidH) / 20)) * 0.07 * (1 - sp(LID_AT + hit.frame, { stiffness: 260, damping: 11 }));

  const timer = interpolate(frame, [TIMER_AT, TIMER_AT + TIMER_FRAMES], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* step text: "Step n" and the title, swapping per step */}
      {STEPS.map((step, i) => {
        const inn = sp(stepAt(i), { stiffness: 140, damping: 16 });
        const out = i < STEPS.length - 1 ? sp(stepAt(i + 1) - 4, { stiffness: 160, damping: 18 }) : 0;
        if (frame < stepAt(i) || out > 0.99) return null;
        const o = Math.min(1, inn) * (1 - Math.min(1, out));
        return (
          <div
            key={step.title}
            style={{
              position: "absolute",
              left: 40,
              right: 40,
              top: 420,
              textAlign: "center",
              opacity: o,
              transform: `translateY(${(1 - inn) * 40 - out * 40}px)`,
              filter: `blur(${(1 - Math.min(1, inn)) * 8 + Math.min(1, out) * 8}px)`,
            }}
          >
            <div style={{ fontSize: 34, fontWeight: 600, color: ORANGE }}>Step {i + 1}</div>
            <div style={{ marginTop: 6, fontSize: 68, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.6 }}>{step.title}</div>
          </div>
        );
      })}

      {/* the card, collapsing into the pot */}
      {potIn < 1 && (
        <div
          style={{
            position: "absolute",
            left: 540 - cardW / 2,
            top: cardY - cardH / 2,
            width: cardW,
            height: cardH,
            borderRadius: interpolate(shrink, [0, 1], [RECIPE_CARD.radius, 80], clamp),
            backgroundColor: cardColor,
            boxShadow: `0 30px 70px rgba(43,52,55,${0.14 * (1 - shrink)})`,
            opacity: 1 - potIn,
            overflow: "hidden",
          }}
        >
          {textOut < 1 && (
            <div style={{ opacity: 1 - textOut, filter: `blur(${textOut * 6}px)` }}>
              <div style={{ position: "absolute", left: PAD_X, top: HEADER_TOP, height: 68, display: "flex", alignItems: "center", fontSize: 52, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.2 }}>
                Ingredients
              </div>
              <div style={{ position: "absolute", right: PAD_X, top: HEADER_TOP, height: 68, display: "flex", alignItems: "center", gap: 10, fontSize: 30, color: COLORS.inkSubtle }}>
                <b style={{ fontSize: 36, color: COLORS.inkEmphasis }}>{SCALED_SERVINGS}</b> servings
              </div>
              {INGREDIENTS.map((ing, i) => (
                <div key={ing.name} style={{ position: "absolute", left: PAD_X + 86, right: PAD_X, top: ROWS_TOP + i * ROW_H, height: ROW_H, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 38, color: COLORS.inkEmphasis }}>
                  <span style={{ fontWeight: 500 }}>{ing.name}</span>
                  <span style={{ fontWeight: 600 }}>{ing.scaled}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ring timer around the pot (behind it) */}
      {frame >= TIMER_AT && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <circle cx={POT_C.x} cy={POT_C.y - 30} r={370} fill="none" stroke="rgba(43,52,55,0.08)" strokeWidth={12} opacity={interpolate(frame, [TIMER_AT, TIMER_AT + 10], [0, 1], clamp)} />
          <circle cx={POT_C.x} cy={POT_C.y - 30} r={370} fill="none" stroke={ORANGE} strokeWidth={12} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - timer} transform={`rotate(-90 ${POT_C.x} ${POT_C.y - 30})`} />
        </svg>
      )}

      {/* ingredient icons: from the rows to the waiting row, then into the pot */}
      {INGREDIENTS.map((ing, i) => {
        const from = rowIconPos(i);
        const gather = sp(COLLAPSE_AT + 6 + i * 2, { stiffness: 130, damping: 14 });
        let x = interpolate(gather, [0, 1], [from.x, waitX(i)]);
        let y = interpolate(gather, [0, 1], [from.y, WAIT_Y]) - Math.sin(Math.min(1, gather) * Math.PI) * 60;
        let size = interpolate(gather, [0, 1], [64, CHIP]);
        let rot = 0;
        let hidden = false;

        const d = DROPS.find((dd) => dd.ing === i);
        if (d && frame >= d.at) {
          // A parabola into the pot's mouth: up a little, then down with gravity.
          const t = interpolate(frame, [d.at, d.at + DROP_FRAMES], [0, 1], clamp);
          const tx = 540 + d.dx;
          x = waitX(i) + (tx - waitX(i)) * t;
          y = WAIT_Y + (MOUTH_Y + 40 - WAIT_Y) * t * t - 140 * t * (1 - t) * 1.2;
          size = CHIP * (1 - 0.3 * t);
          rot = t * 140;
          hidden = t >= 1;
        }
        const p = POURS.find((pp) => pp.ing === i);
        let tilt = 0;
        if (p && frame >= POUR_AT) {
          const move = sp(POUR_AT, { stiffness: 120, damping: 15 });
          const back = interpolate(frame, [POUR_AT + 50, POUR_AT + 60], [0, 1], clamp);
          x = interpolate(move, [0, 1], [waitX(i), 540 + p.side * 120]);
          y = interpolate(move, [0, 1], [WAIT_Y, RIM_Y - 170]);
          tilt = interpolate(frame, [POUR_AT + 12, POUR_AT + 22, POUR_AT + 44, POUR_AT + 52], [0, -p.side * 115, -p.side * 115, 0], { ...clamp, easing: Easing.inOut(Easing.quad) });
          size = CHIP;
          if (back >= 1) hidden = true;
          if (back > 0) size = CHIP * (1 - back);
        }
        if (hidden) return null;
        return (
          <div
            key={ing.name}
            style={{
              position: "absolute",
              left: x - size / 2,
              top: y - size / 2,
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: COLORS.white,
              boxShadow: "0 10px 24px rgba(43,52,55,0.14)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `rotate(${rot + tilt}deg)`,
              zIndex: 1,
            }}
          >
            <Img src={ing.icon} style={{ width: size * 0.62, height: size * 0.62, objectFit: "contain" }} />
          </div>
        );
      })}

      {/* the pot, the pours, the pepper, the lid, the steam, the sparks */}
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, zIndex: 2 }}>
        {/* pouring streams (behind the rim: they disappear into the pot) */}
        {POURS.map((p) => {
          const on = interpolate(frame, [POUR_AT + 20, POUR_AT + 26, POUR_AT + 44, POUR_AT + 50], [0, 1, 1, 0], clamp);
          if (on <= 0) return null;
          // from the tipped bottle's mouth (inboard of the bottle) down into the pot
          const sx = 540 + p.side * 120 - p.side * 52;
          return <rect key={p.ing} x={sx - 7} y={RIM_Y - 150} width={14} height={170} rx={7} fill={p.ing === 3 ? "#5A3A1E" : "#E8E2D6"} opacity={on} />;
        })}
        {/* pepper */}
        {frame >= PEPPER_AT &&
          Array.from({ length: 14 }, (_, i) => {
            const t = frame - PEPPER_AT - i * 1.5;
            if (t < 0) return null;
            const x = 540 + (rand(i, 1) - 0.5) * 160;
            const y = RIM_Y - 220 + 0.6 * t * t + t * 2;
            if (y > MOUTH_Y) return null;
            return <circle key={i} cx={x} cy={y} r={5} fill={COLORS.inkEmphasis} />;
          })}

        <g opacity={potIn} transform={`translate(${POT_C.x} ${POT_BOTTOM}) scale(${1 + squash * 0.6} ${1 - squash}) translate(${-POT_C.x} ${-POT_BOTTOM})`}>
          <Pot handles={handles} />
        </g>

        {/* sparks when something lands */}
        {landings.map((at, k) =>
          frame >= at && frame < at + 16
            ? Array.from({ length: 3 }, (_, j) => {
                const t = (frame - at) / 16;
                const a = (-90 + (j - 1) * 40) * (Math.PI / 180);
                return <circle key={`${k}-${j}`} cx={540 + DROPS[k].dx + Math.cos(a) * 60 * t} cy={RIM_Y - 30 + Math.sin(a) * 60 * t} r={7 * (1 - t)} fill={ORANGE} />;
              })
            : null,
        )}

        {/* the lid */}
        {frame >= LID_AT && (
          <g transform={`translate(0 ${-lid.height})`}>
            <path d={`M262,${RIM_Y - 22} Q540,${RIM_Y - 190} 818,${RIM_Y - 22} Z`} fill={ORANGE} />
            <circle cx={540} cy={RIM_Y - 120} r={28} fill={ORANGE} />
            <rect x={250} y={RIM_Y - 34} width={580} height={20} rx={10} fill={ORANGE} />
          </g>
        )}

        {/* steam */}
        {frame >= STEAM_AT &&
          [-90, 0, 90].map((dx, i) => {
            const cycle = ((frame - STEAM_AT - i * 12) % 60) / 60;
            if (frame - STEAM_AT - i * 12 < 0) return null;
            const y0 = RIM_Y - 170;
            return (
              <path
                key={dx}
                d={`M${540 + dx},${y0} c-24,-30 24,-50 0,-80 c-24,-30 24,-50 0,-80`}
                fill="none"
                stroke="rgba(43,52,55,0.28)"
                strokeWidth={10}
                strokeLinecap="round"
                transform={`translate(0 ${-cycle * 60})`}
                opacity={Math.sin(cycle * Math.PI)}
              />
            );
          })}
      </svg>
    </AbsoluteFill>
  );
};

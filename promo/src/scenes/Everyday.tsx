import { AbsoluteFill, Easing, Freeze, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import budget from "../../../assets/discover/budget.jpg";
import highProt from "../../../assets/discover/high_prot.jpg";
import kaldereta from "../../../assets/mock-kaldereta-meal.jpg";
import { Beat2, BEAT2_FRAMES, CARD } from "../Beat2";
import { useInterFont } from "../fonts";
import { clamp, Handoff, Headline, ratio } from "../kit";
import { COLORS, SPRINGS } from "../theme";
import { Pantry, PANTRY_CARD, PANTRY_FRAMES } from "./Pantry";

// Every day: the pantry card shrinks to a green squircle that spins in with an
// overshoot (like a compass settling), then opens into a meal card with the photo
// zooming past full size. Cards swipe through, and the last one is the Pork Adobo
// card from beat 2, which grows back to full size so the outro picks up from it.

export const EVERYDAY_FRAMES = 470;

const SQUIRCLE = { size: 300, radius: 72 };
const SCALE = 0.84; // carousel cards sit a little smaller, leaving room for the headline
const CY = 880; // carousel centre
const SHRINK_AT = 8;
const SPIN_AT = 26;
const OPEN_AT = 58;
const SWIPES = [150, 228, 306]; // each brings in the next card; the last brings the adobo card
const SETTLE_AT = 390; // adobo card grows to full size / beat 2 position

const CARDS = [
  { photo: kaldereta, fit: "cover" as const, title: "Beef Kaldereta", chip: "Dinner", color: COLORS.primary },
  { photo: budget, fit: "contain" as const, title: "Budget picks", chip: "Budget", color: COLORS.accent },
  { photo: highProt, fit: "contain" as const, title: "High protein", chip: "Nutrition goal", color: COLORS.primary },
];

export const Everyday = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number } = SPRINGS.morph) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Pantry card -> squircle, spinning in with overshoot.
  const shrink = sp(SHRINK_AT);
  const sqW = ratio(PANTRY_CARD.w, SQUIRCLE.size, shrink);
  const sqH = ratio(PANTRY_CARD.h, SQUIRCLE.size, shrink);
  const sqY = interpolate(shrink, [0, 1], [PANTRY_CARD.y, CY]);
  const spinS = sp(SPIN_AT, { stiffness: 90, damping: 9 }); // springy: overshoots, swings back
  const spin = interpolate(spinS, [0, 1], [0, 360]);

  // --- Squircle -> first card.
  const open = sp(OPEN_AT, { stiffness: 130, damping: 15, mass: 1.1 });
  const cardW = CARD.w * SCALE;
  const cardH = CARD.h * SCALE;
  const w = frame < OPEN_AT ? sqW : ratio(SQUIRCLE.size, cardW, open);
  const h = frame < OPEN_AT ? sqH : ratio(SQUIRCLE.size, cardH, open);
  const radius = frame < OPEN_AT
    ? Math.min(Math.min(sqW, sqH) / 2, interpolate(shrink, [0, 1], [PANTRY_CARD.radius, SQUIRCLE.radius], clamp))
    : interpolate(open, [0, 1], [SQUIRCLE.radius, CARD.radius * SCALE], clamp);
  const photoIn = interpolate(open, [0.2, 0.7], [0, 1], clamp);

  // Swipes: card i leaves at SWIPES[i]; card i+1 (or the adobo card) enters then.
  const leave = (i: number) => sp(SWIPES[i], { stiffness: 140, damping: 18 });
  const enter = (i: number) => sp(SWIPES[i - 1], { stiffness: 150, damping: 15 });

  // Final settle: the adobo card grows from carousel size to beat 2's exact frame.
  const settle = sp(SETTLE_AT, { stiffness: 120, damping: 20 });
  const adoboIn = enter(3);
  const adoboScale = interpolate(settle, [0, 1], [SCALE, 1]) * interpolate(adoboIn, [0, 1], [0.9, 1]);
  const adoboShift = (CY - 960) * (1 - settle);
  const settled = settle > 0.999;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <Headline words={"Something new\nto cook, every day."} at={OPEN_AT + 20} outAt={SETTLE_AT - 6} top={CY + cardH / 2 + 70} size={64} />

      {CARDS.map((c, i) => {
        if (i > 0 && frame < SWIPES[i - 1]) return null;
        const out = frame >= SWIPES[i] ? leave(i) : 0;
        if (out > 1.2) return null;
        const inn = i === 0 ? 1 : enter(i);
        const x = (1 - inn) * 1100 - out * 1150;
        const rot = (1 - inn) * 10 - out * 14 + (i === 0 ? spin - 360 : 0);
        const s = (i === 0 ? 1 : interpolate(inn, [0, 1], [0.9, 1])) * (1 - out * 0.08);
        const zoom = i === 0 ? interpolate(open, [0, 1], [1.3, 1]) : interpolate(inn, [0, 1], [1.25, 1]);
        const isFirstMorphing = i === 0 && open < 0.999;
        const cw = isFirstMorphing ? w : cardW;
        const ch = isFirstMorphing ? h : cardH;
        const cr = isFirstMorphing ? radius : CARD.radius * SCALE;
        const cy = i === 0 && frame < OPEN_AT ? sqY : CY;
        const contentIn = i === 0 ? photoIn : 1;
        return (
          <div
            key={c.title}
            style={{
              position: "absolute",
              left: "50%",
              top: cy,
              width: cw,
              height: ch,
              marginLeft: -cw / 2,
              marginTop: -ch / 2,
              borderRadius: cr,
              backgroundColor: COLORS.white,
              boxShadow: "0 30px 70px rgba(43,52,55,0.18)",
              transform: `translateX(${x}px) rotate(${rot}deg) scale(${s})`,
              overflow: "hidden",
            }}
          >
            {/* green squircle face, fading as the card opens */}
            <div style={{ position: "absolute", inset: 0, backgroundColor: COLORS.primary, opacity: i === 0 ? 1 - photoIn : 0 }} />
            <div style={{ position: "absolute", left: 18, right: 18, top: 18, height: ch * 0.68, borderRadius: cr * 0.75, overflow: "hidden", opacity: contentIn, backgroundColor: COLORS.white }}>
              <Img
                src={c.photo}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: c.fit,
                  transform: `scale(${zoom})`,
                  filter: `blur(${(1 - contentIn) * 14}px)`,
                }}
              />
            </div>
            <div style={{ position: "absolute", left: 48, right: 48, top: ch * 0.68 + 52, opacity: contentIn }}>
              <div style={{ fontSize: 60, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.2 }}>{c.title}</div>
              <div
                style={{
                  display: "inline-block",
                  marginTop: 18,
                  padding: "12px 24px",
                  borderRadius: 999,
                  backgroundColor: `${c.color}1A`,
                  color: c.color,
                  fontSize: 30,
                  fontWeight: 600,
                }}
              >
                {c.chip}
              </div>
            </div>
          </div>
        );
      })}

      {/* the Pork Adobo card from beat 2, swiping in last and settling into place */}
      {frame >= SWIPES[2] && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformOrigin: "540px 960px",
            transform: `translate(${(1 - adoboIn) * 1100}px, ${adoboShift}px) rotate(${(1 - adoboIn) * 10}deg) scale(${adoboScale})`,
          }}
        >
          {/* until it settles: the card's own shadow, and beat 2's frame clipped exactly to the card */}
          {!settled && (
            <div
              style={{
                position: "absolute",
                left: (1080 - CARD.w) / 2,
                top: (1920 - CARD.h) / 2,
                width: CARD.w,
                height: CARD.h,
                borderRadius: CARD.radius,
                boxShadow: "0 24px 60px rgba(40,96,70,0.16), 0 2px 6px rgba(43,52,55,0.06)",
              }}
            />
          )}
          <div
            style={{
              position: "absolute",
              inset: 0,
              clipPath: settled ? undefined : `inset(${(1920 - CARD.h) / 2}px ${(1080 - CARD.w) / 2}px round ${CARD.radius}px)`,
            }}
          >
            <Freeze frame={BEAT2_FRAMES - 1}>
              <Beat2 />
            </Freeze>
          </div>
        </div>
      )}

      <Handoff>
        <Freeze frame={PANTRY_FRAMES - 1}>
          <Pantry />
        </Freeze>
      </Handoff>
    </AbsoluteFill>
  );
};

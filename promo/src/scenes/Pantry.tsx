import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import egg from "../../../assets/icons/egg-icon.png";
import fish from "../../../assets/icons/fish-icon.png";
import grains from "../../../assets/icons/grains-icon.png";
import pork from "../../../assets/icons/pork-icon.png";
import spices from "../../../assets/icons/spices-icon.png";
import veg from "../../../assets/icons/vegetable.icon.png";
import adobo from "../../../assets/mock-adobo-meal.jpg";
import kaldereta from "../../../assets/mock-kaldereta-meal.jpg";
import highProt from "../../../assets/discover/high_prot.jpg";
import { useInterFont } from "../fonts";
import { blobPath, clamp, Headline, ratio } from "../kit";
import { drop } from "../physics";
import { COLORS, SPRINGS } from "../theme";
import { BLOB } from "./Planner";

// Pantry: the green blob from the planner sits in the middle; ingredients pop up around
// it, get tapped and fly in. Each one makes the blob jiggle and grow, and it morphs
// circle -> clover -> circle -> star -> circle along the way. Then it opens into a
// card of meals you can cook with what you have.

export const PANTRY_FRAMES = 480;
export const PANTRY_CARD = { w: 900, h: 1040, y: 1000, radius: 64 };

const RING = 370;
const CHIP = 150;
const ITEMS = [pork, egg, veg, fish, grains, spices];
const POP_AT = 18;
const TAP_AT = 70;
const TAP_GAP = 16;
const FLY = 14;
const CLOVER_IN = 112;
const CLOVER_OUT = 150;
const STAR_IN = 166;
const STAR_OUT = 214;
const CARD_AT = 244;
const ROWS_AT = 280;

const MEALS = [
  { photo: adobo, name: "Pork Adobo", status: "You have everything", ok: true },
  { photo: kaldereta, name: "Beef Kaldereta", status: "Missing one or two things", ok: false },
  { photo: highProt, name: "Chicken Inasal", status: "You have everything", ok: true },
];

const chipPos = (i: number) => {
  const a = -Math.PI / 2 + (i / ITEMS.length) * Math.PI * 2;
  return { x: BLOB.x + Math.cos(a) * RING, y: BLOB.y + Math.sin(a) * RING };
};
const flyAt = (i: number) => TAP_AT + i * TAP_GAP + 8;

export const Pantry = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number; mass?: number } = SPRINGS.morph) =>
    spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // --- Blob shape: circle -> clover -> circle -> star -> circle (k only changes while round).
  const clover = sp(CLOVER_IN) - sp(CLOVER_OUT);
  const star = sp(STAR_IN) - sp(STAR_OUT);
  const isStar = frame >= (CLOVER_OUT + STAR_IN) / 2;
  const k = isStar ? 5 : 4;
  const amount = isStar ? 0.24 * star : 0.2 * clover;
  const sharp = isStar ? 1.5 : 0.5;
  const spin = frame * 0.006;

  // Each absorbed ingredient: the blob grows a little and jiggles.
  let r = BLOB.r;
  let jiggle = 0;
  ITEMS.forEach((_, i) => {
    const hit = flyAt(i) + FLY;
    r += 7 * sp(hit, SPRINGS.bouncy);
    if (frame >= hit) {
      const dt = frame - hit;
      jiggle += 0.07 * Math.exp(-dt / 9) * Math.sin(dt * 0.7);
    }
  });
  const blobR = r * (1 + jiggle);

  // --- Blob -> card.
  const card = sp(CARD_AT, { ...SPRINGS.morph, mass: 1.15 });
  const cardW = ratio(blobR * 2, PANTRY_CARD.w, card);
  const cardH = ratio(blobR * 2, PANTRY_CARD.h, card);
  const cardY = interpolate(card, [0, 1], [BLOB.y, PANTRY_CARD.y]);
  const cardRadius = Math.min(Math.min(cardW, cardH) / 2, interpolate(card, [0.5, 1], [blobR, PANTRY_CARD.radius], clamp));
  const showCard = frame >= CARD_AT;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <Headline words={"Tap what you\nalready have."} at={POP_AT + 8} outAt={CARD_AT - 16} top={250} />
      <Headline words="See what to cook." at={CARD_AT + 4} top={290} />

      {!showCard && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <defs>
            <radialGradient id="blobFill" cx="35%" cy="30%" r="80%">
              <stop offset="0" stopColor="#3D7A5C" />
              <stop offset="1" stopColor={COLORS.primary} />
            </radialGradient>
          </defs>
          {/* flat green to match the planner's blob, then the gradient eases in */}
          <path d={blobPath(BLOB.x, BLOB.y, blobR, k, amount, sharp, spin)} fill={COLORS.primary} />
          <path d={blobPath(BLOB.x, BLOB.y, blobR, k, amount, sharp, spin)} fill="url(#blobFill)" opacity={interpolate(frame, [0, 24], [0, 1], clamp)} />
        </svg>
      )}

      {showCard && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: cardY,
            width: cardW,
            height: cardH,
            marginLeft: -cardW / 2,
            marginTop: -cardH / 2,
            borderRadius: cardRadius,
            background: `radial-gradient(circle at 35% 30%, #3D7A5C, ${COLORS.primary} 80%)`,
            boxShadow: "0 30px 70px rgba(40,96,70,0.3)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 50,
              top: 48,
              fontSize: 40,
              fontWeight: 600,
              color: "rgba(255,255,255,0.85)",
              opacity: interpolate(card, [0.6, 1], [0, 1], clamp),
            }}
          >
            Meals you can cook now
          </div>
          {MEALS.map((meal, i) => {
            const at = ROWS_AT + i * 9;
            const d = drop(frame - at, 260, 20, 0.25);
            const inn = interpolate(frame, [at, at + 8], [0, 1], clamp);
            let squash = 0;
            for (const hit of d.impacts) squash += (hit.speed / 26) * 0.08 * (1 - sp(at + hit.frame, SPRINGS.squash));
            return (
              <div
                key={meal.name}
                style={{
                  position: "absolute",
                  left: 40,
                  right: 40,
                  top: 130 + i * 300 - d.height,
                  height: 270,
                  borderRadius: 40,
                  backgroundColor: COLORS.white,
                  opacity: inn,
                  transform: `scale(${1 + squash * 0.3}, ${1 - squash})`,
                  transformOrigin: "50% 100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 36,
                  padding: "0 30px",
                  boxShadow: "0 10px 24px rgba(0,0,0,0.12)",
                }}
              >
                <Img src={meal.photo} style={{ width: 210, height: 210, borderRadius: 30, objectFit: "cover" }} />
                <div>
                  <div style={{ fontSize: 46, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1 }}>{meal.name}</div>
                  <div style={{ marginTop: 10, fontSize: 30, fontWeight: 600, color: meal.ok ? COLORS.primary : COLORS.accent }}>{meal.status}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ingredients */}
      {ITEMS.map((icon, i) => {
        const pos = chipPos(i);
        const popIn = sp(POP_AT + i * 5, SPRINGS.bouncy);
        const tap = TAP_AT + i * TAP_GAP;
        const pressDown = interpolate(frame, [tap, tap + 4], [0, 1], clamp);
        const press = pressDown * (1 - sp(tap + 4, SPRINGS.bouncy)) * 0.14;
        const selected = sp(tap + 2, SPRINGS.bouncy);
        const fly = interpolate(frame, [flyAt(i), flyAt(i) + FLY], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
        if (fly >= 1) return null;
        const x = pos.x + (BLOB.x - pos.x) * fly;
        const y = pos.y + (BLOB.y - pos.y) * fly - Math.sin(fly * Math.PI) * 60; // a slight arc in
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - CHIP / 2,
              top: y - CHIP / 2,
              width: CHIP,
              height: CHIP,
              borderRadius: CHIP / 2,
              backgroundColor: COLORS.white,
              boxShadow: `0 14px 34px rgba(43,52,55,0.14), 0 0 0 ${6 * selected}px ${COLORS.primary}`,
              transform: `scale(${popIn * (1 - press) * (1 - fly * 0.7)})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Img src={icon} style={{ width: 88, height: 88, objectFit: "contain" }} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

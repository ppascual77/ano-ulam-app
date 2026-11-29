import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import adoboPhoto from "../../assets/mock-adobo-meal.jpg";
import { useInterFont } from "./fonts";
import { MEAL } from "./meal";
import { BAR, BUTTON, COLORS, QUESTION, QUESTION_SIZE, SPRINGS } from "./theme";

// Beat 2: the search bar grows into a meal card. The question stays pinned at the
// bottom as the input row, the photo zooms in past full size and settles, then the
// details follow one after another and the price counts up and lands.

// Beat 1 is cut this many frames after the send tap; beat 2 picks up from there.
export const CUT_AFTER_TAP = 12;
export const BEAT2_FRAMES = 180; // 3 s

export const CARD = { w: 900, h: 1340, radius: 64 };
const PHOTO = { inset: 20, h: 660, radius: 48 };
const ROW_H = BAR.h; // the input row keeps the bar's height

const GROW_AT = 6;
const PHOTO_AT = GROW_AT + 10;
const TITLE_AT = GROW_AT + 22;
const STAGGER = 4; // ~70 ms between detail lines
const COUNT_FRAMES = 26;
const CHIPS_AT = TITLE_AT + 3 * STAGGER + COUNT_FRAMES - 4;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// A line that slides up a little and un-blurs as it fades in.
function useRise(at: number) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: SPRINGS.morph });
  return {
    opacity: interpolate(s, [0, 0.7], [0, 1], clamp),
    transform: `translateY(${(1 - s) * 36}px)`,
    filter: `blur(${interpolate(s, [0, 0.6], [6, 0], clamp)}px)`,
  };
}

export const Beat2 = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps, height: H } = useVideoConfig();
  const floorY = H / 2;

  // --- Bar -> card: height grows upward and downward, the bottom row stays pinned.
  // Width gives a little as the card stretches tall (volume), then springs back.
  const grow = spring({ frame: frame - GROW_AT, fps, config: { ...SPRINGS.morph, mass: 1.2 } });
  const height = interpolate(grow, [0, 1], [BAR.h, CARD.h]);
  const give = interpolate(grow, [0, 0.35, 1], [0, 1, 0], clamp);
  const width = CARD.w - give * 48;
  const radius = interpolate(grow, [0, 1], [BAR.h / 2, CARD.radius], clamp);
  // Bottom edge moves from the bar's bottom to the card's bottom (card ends centred).
  const bottom = interpolate(grow, [0, 1], [floorY + BAR.h / 2, floorY + CARD.h / 2]);
  const top = bottom - height;

  // Button finishing its release from beat 1's tap.
  const release = spring({ frame: frame + CUT_AFTER_TAP - 5, fps, config: SPRINGS.bouncy });
  const buttonScale = 1 - (1 - release) * 0.14;

  // Beat 1's floor shadow lifts away as the card rises off the floor.
  const floorShadow = interpolate(frame, [GROW_AT, GROW_AT + 18], [1, 0], clamp);

  // --- Photo: zoom past full size, pull back, un-blur.
  const photo = spring({ frame: frame - PHOTO_AT, fps, config: SPRINGS.morph });
  const photoScale = interpolate(photo, [0, 1], [1.12, 1]);
  const photoIn = interpolate(photo, [0, 0.5], [0, 1], clamp);

  // --- Details.
  const title = useRise(TITLE_AT);
  const meta = useRise(TITLE_AT + STAGGER);
  const priceRow = useRise(TITLE_AT + 2 * STAGGER);
  const countStart = TITLE_AT + 2 * STAGGER + 2;
  const counted = interpolate(frame, [countStart, countStart + COUNT_FRAMES], [0, MEAL.pricePerServing], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const land = spring({ frame: frame - (countStart + COUNT_FRAMES), fps, config: SPRINGS.bouncy });
  const landScale = frame < countStart + COUNT_FRAMES ? 1 : 1 + Math.sin(Math.min(land, 1) * Math.PI) * 0.08;
  const chipA = spring({ frame: frame - CHIPS_AT, fps, config: SPRINGS.bouncy });
  const chipB = spring({ frame: frame - CHIPS_AT - STAGGER, fps, config: SPRINGS.bouncy });

  // Divider above the input row appears once the card has some height.
  const dividerIn = interpolate(height, [BAR.h + 60, BAR.h + 260], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* beat 1's contact shadow, fading as the card lifts */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: floorY + BAR.h / 2 + 18,
          width: BAR.w * 0.95,
          height: 26,
          marginLeft: (-BAR.w * 0.95) / 2,
          borderRadius: "50%",
          background: "rgba(43, 52, 55, 1)",
          opacity: 0.14 * floorShadow,
          filter: "blur(12px)",
        }}
      />

      {/* the card */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top,
          width,
          height,
          marginLeft: -width / 2,
          borderRadius: radius,
          backgroundColor: COLORS.white,
          backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0) 45%, rgba(40,96,70,0.08))`,
          boxShadow: "0 24px 60px rgba(40,96,70,0.16), 0 2px 6px rgba(43,52,55,0.06)",
          overflow: "hidden",
        }}
      >
        {/* photo */}
        <div
          style={{
            position: "absolute",
            left: PHOTO.inset,
            right: PHOTO.inset,
            top: PHOTO.inset,
            height: PHOTO.h,
            borderRadius: PHOTO.radius,
            overflow: "hidden",
            opacity: photoIn,
          }}
        >
          <Img
            src={adoboPhoto}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${photoScale})`,
              filter: `blur(${(1 - photoIn) * 16}px)`,
            }}
          />
        </div>

        {/* details */}
        <div style={{ position: "absolute", left: 56, right: 56, top: PHOTO.inset + PHOTO.h + 44 }}>
          <div style={{ ...title, fontSize: 64, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.2 }}>
            {MEAL.name}
          </div>
          <div style={{ ...meta, marginTop: 10, fontSize: 36, fontWeight: 500, color: COLORS.inkSubtle }}>
            Serves {MEAL.servings} · {MEAL.minutes} min
          </div>
          <div style={{ ...priceRow, marginTop: 26, display: "flex", alignItems: "baseline", gap: 14 }}>
            <span
              style={{
                display: "inline-block",
                fontSize: 104,
                fontWeight: 700,
                color: COLORS.primary,
                letterSpacing: -2,
                transform: `scale(${landScale})`,
                transformOrigin: "0% 80%",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              ₱{Math.round(counted)}
            </span>
            <span style={{ fontSize: 36, fontWeight: 500, color: COLORS.inkSubtle }}>/ serving</span>
          </div>
          <div style={{ marginTop: 22, display: "flex", gap: 16 }}>
            <Chip scale={chipA} color={COLORS.accent} label="Fits your budget" />
            <Chip scale={chipB} color={COLORS.primary} label={`${MEAL.proteinGrams} g protein`} />
          </div>
        </div>

        {/* input row, pinned to the bottom */}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: ROW_H }}>
          <div
            style={{
              position: "absolute",
              left: 40,
              right: 40,
              top: 0,
              height: 2,
              backgroundColor: "rgba(43,52,55,0.08)",
              opacity: dividerIn,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 56,
              top: 0,
              bottom: 0,
              display: "flex",
              alignItems: "center",
              fontSize: QUESTION_SIZE,
              fontWeight: 500,
              color: COLORS.inkEmphasis,
              letterSpacing: -0.5,
              whiteSpace: "nowrap",
            }}
          >
            {QUESTION}
          </div>
          <div
            style={{
              position: "absolute",
              right: (BAR.h - BUTTON) / 2,
              top: "50%",
              width: BUTTON,
              height: BUTTON,
              marginTop: -BUTTON / 2,
              borderRadius: BUTTON / 2,
              backgroundColor: COLORS.primary,
              transform: `scale(${buttonScale})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 8px 20px rgba(40,96,70,0.28)",
            }}
          >
            <svg width="58" height="58" viewBox="0 0 24 24" fill="none">
              <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

function Chip({ scale, color, label }: { scale: number; color: string; label: string }) {
  return (
    <div
      style={{
        transform: `scale(${scale})`,
        transformOrigin: "0% 50%",
        padding: "14px 26px",
        borderRadius: 999,
        backgroundColor: `${color}1A`, // 10% tint of the brand colour
        color,
        fontSize: 32,
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </div>
  );
}

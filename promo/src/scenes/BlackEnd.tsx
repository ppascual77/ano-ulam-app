import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logoWhite from "../../../assets/icons/logo_white.png";
import { clamp } from "../kit";
import { COLORS, PROMO_SCALE } from "../theme";

// The last beat: a quick switch from the end card to black with the white logo alone,
// and confetti bursting from the dot of its question mark.

export const BLACK_END_FRAMES = 180;

const LOGO_H = 560;
const LOGO_W = (LOGO_H * 255) / 374; // logo_white.png is 255×374
const LOGO = { left: 540 - LOGO_W / 2, top: 930 - LOGO_H / 2 };
// The question mark's dot in logo_white.png: centre at (16%, 92%) of the image.
const DOT = { x: LOGO.left + 0.159 * LOGO_W, y: LOGO.top + 0.918 * LOGO_H };
// The black reaches past the section's edges so it fills the frame at PROMO_SCALE.
const BLEED = { x: Math.ceil(((1 / PROMO_SCALE - 1) * 1080) / 2) + 2, y: Math.ceil(((1 / PROMO_SCALE - 1) * 1920) / 2) + 2 };

const BURST_AT = 3;
const PIECES = 46;
const COLORS_ON_BLACK = [COLORS.white, COLORS.accent, COLORS.glow, COLORS.carbs, COLORS.verified, COLORS.fats];

const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const BlackEnd = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const settle = spring({ frame, fps, config: { stiffness: 160, damping: 16, mass: 1 } });
  const t = frame - BURST_AT;

  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: -BLEED.x, right: -BLEED.x, top: -BLEED.y, bottom: -BLEED.y, backgroundColor: "#000" }} />
      <Img
        src={logoWhite}
        style={{ position: "absolute", left: LOGO.left, top: LOGO.top, width: LOGO_W, height: LOGO_H, transform: `scale(${1.04 - 0.04 * settle})`, transformOrigin: "50% 50%" }}
      />
      {t >= 0 && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          {Array.from({ length: PIECES }, (_, i) => {
            const angle = (-90 + (rand(i, 1) - 0.5) * 150) * (Math.PI / 180);
            const v = 14 + rand(i, 2) * 22;
            const drag = Math.pow(0.97, t); // air slows them, gravity pulls them down
            const dist = (v * (1 - drag)) / (1 - 0.97);
            const x = DOT.x + Math.cos(angle) * dist;
            const y = DOT.y + Math.sin(angle) * dist + 0.32 * t * t;
            const spin = t * (rand(i, 4) * 18 - 9);
            const fade = interpolate(t, [40 + rand(i, 5) * 20, 70 + rand(i, 5) * 20], [1, 0], clamp);
            const color = COLORS_ON_BLACK[i % COLORS_ON_BLACK.length];
            const round = i % 4 === 0;
            return round ? (
              <circle key={i} cx={x} cy={y} r={7} fill={color} opacity={fade} />
            ) : (
              <rect key={i} x={x - 9} y={y - 4.5} width={18} height={9} rx={2} fill={color} opacity={fade} transform={`rotate(${spin} ${x} ${y})`} />
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

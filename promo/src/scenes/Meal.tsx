import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import adobo from "../../../assets/mock-adobo-meal.jpg";
import { useInterFont } from "../fonts";
import { CaptionSwap, clamp, ratio } from "../kit";
import { MEAL } from "../meal";
import { COLORS } from "../theme";
import { CHECK_STROKE, checkPath, SEARCH_TILE } from "./Search";
import { type Cue } from "../sfx";

// #2 Meal: from the search section's check. The check blurs out while the box grows
// a little; a round crop of the dish opens from the centre, zooming past full size and
// turning a few degrees as it settles. "Meals found" becomes the meal's name.

export const MEAL_FRAMES = 120;
export const MEAL_BOX = { size: 560, radius: 130 };
export const PLATE = 440; // diameter of the round dish crop
export const BOX_Y = SEARCH_TILE.y;
export const captionTop = (boxSize: number) => BOX_Y + boxSize / 2 + 64;
export const CAPTION_SMALL = { fontSize: 50, fontWeight: 600, color: COLORS.inkEmphasis } as const;
export const CAPTION_NAME = { fontSize: 64, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.5 } as const;

// The box, the plate and their shadows, shared with the macros section.
export function Box({ size, radius, children }: { size: number; radius: number; children?: React.ReactNode }) {
  return (
    <div
      style={{
        position: "absolute",
        left: 540 - size / 2,
        top: BOX_Y - size / 2,
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: COLORS.white,
        boxShadow: "0 38px 80px rgba(43,52,55,0.18), 0 2px 6px rgba(43,52,55,0.06)",
      }}
    >
      {children}
    </div>
  );
}

export function Plate({ d, zoom = 1, turn = 0 }: { d: number; zoom?: number; turn?: number }) {
  if (d <= 0.5) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 540 - d / 2,
        top: BOX_Y - d / 2,
        width: d,
        height: d,
        borderRadius: "50%",
        overflow: "hidden",
        boxShadow: "0 16px 36px rgba(43,52,55,0.22)",
        transform: `rotate(${turn}deg)`,
      }}
    >
      <Img src={adobo} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "52% 50%", transform: `scale(${zoom * 1.25})` }} />
    </div>
  );
}

export const Meal = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  const checkOut = interpolate(frame, [2, 14], [0, 1], clamp);
  const grow = sp(4, { stiffness: 130, damping: 14 });
  const size = ratio(SEARCH_TILE.size, MEAL_BOX.size, grow);
  const radius = interpolate(grow, [0, 1], [SEARCH_TILE.radius, MEAL_BOX.radius]);

  const open = sp(8, { stiffness: 120, damping: 13 });
  const plate = interpolate(open, [0, 1], [0, PLATE]);
  const zoom = interpolate(sp(8, { stiffness: 70, damping: 14 }), [0, 1], [1.4, 1]);
  const turn = interpolate(sp(8, { stiffness: 100, damping: 11 }), [0, 1], [-18, 0]);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      <Box size={size} radius={radius} />
      <Plate d={plate} zoom={zoom} turn={turn} />
      {checkOut < 1 && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <path
            d={checkPath(540, BOX_Y)}
            fill="none"
            stroke={COLORS.accent}
            strokeWidth={CHECK_STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={1 - checkOut}
            style={{ filter: `blur(${checkOut * 8}px)` }}
            transform={`translate(540 ${BOX_Y}) scale(${1 - checkOut * 0.3}) translate(-540 ${-BOX_Y})`}
          />
        </svg>
      )}
      <CaptionSwap
        at={20}
        top={captionTop(size)}
        from={<span style={CAPTION_SMALL}>Meals found</span>}
        to={<span style={CAPTION_NAME}>{MEAL.name}</span>}
      />
    </AbsoluteFill>
  );
};

export const MEAL_SFX: Cue[] = [{ at: 8, sfx: "pop", vol: 0.8 }];

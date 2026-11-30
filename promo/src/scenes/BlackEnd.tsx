import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import appleLogo from "../../../assets/icons/apple-logo.png";
import logoWhite from "../../../assets/icons/logo_white.png";
import { clamp } from "../kit";
import { PROMO_SCALE } from "../theme";

// The last beat, straight from the AnoUlam end card: only the background goes dark.
// The logo stays exactly where it was (same size, same push-in), white on black; the
// green tile, the name and the store badges go; the Apple and Google Play logos, white,
// line up in a column under it.

export const BLACK_END_FRAMES = 180;

// The end card's layout (see Finale's EndCard): pushed in to 1.05 around (540, 1100).
const PUSH = 1.05;
const HEAD_Y = 900;
const TILE_C = { x: 540, y: HEAD_Y - 330 + 80 }; // where the logo tile's centre was
const LOGO_H = 104;
const LOGO_W = (LOGO_H * 255) / 374; // logo_white.png is 255×374
const LOGO = { left: TILE_C.x - LOGO_W / 2, top: TILE_C.y - LOGO_H / 2 };
// The store logos, white, in a column under the logo (evenly spaced, centred on it).
const STACK_GAP = 150;
const STORE_ICON = 64;
// The black reaches past the section's edges so it fills the frame at PROMO_SCALE.
const BLEED = { x: Math.ceil(((1 / PROMO_SCALE - 1) * 1080) / 2) + 2, y: Math.ceil(((1 / PROMO_SCALE - 1) * 1920) / 2) + 2 };

// The Google Play mark in one colour: its four facets in white with thin black seams, so
// it reads as Google Play (a plain triangle reads as a generic play button).
function PlayMark({ size }: { size: number }) {
  const seam = { stroke: "#000", strokeWidth: 1.1, strokeLinejoin: "round" as const };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M3.6 1.8 13.4 12 3.6 22.2c-.4-.2-.6-.6-.6-1.1V2.9c0-.5.2-.9.6-1.1z" fill="#fff" {...seam} />
      <path d="M3.6 1.8c.4-.2.9-.2 1.4.1l11.7 6.7L13.4 12z" fill="#fff" {...seam} />
      <path d="M13.4 12l3.3 3.4L5 22.1c-.5.3-1 .3-1.4.1z" fill="#fff" {...seam} />
      <path d="M16.7 8.6l3.4 1.9c1.1.6 1.1 2.4 0 3l-3.4 1.9L13.4 12z" fill="#fff" {...seam} />
    </svg>
  );
}

export const BlackEnd = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = (i: number) => spring({ frame: frame - 4 - i * 4, fps, config: { stiffness: 150, damping: 16, mass: 1 } });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: -BLEED.x, right: -BLEED.x, top: -BLEED.y, bottom: -BLEED.y, backgroundColor: "#000" }} />
      {/* the end card's layout, as it was: same push-in */}
      <div style={{ position: "absolute", inset: 0, transform: `scale(${PUSH})`, transformOrigin: "540px 1100px" }}>
        <Img src={logoWhite} style={{ position: "absolute", left: LOGO.left, top: LOGO.top, width: LOGO_W, height: LOGO_H }} />
        {[0, 1].map((i) => {
          const r = rise(i);
          const cy = TILE_C.y + STACK_GAP * (i + 1);
          return (
            <div key={i} style={{ position: "absolute", left: TILE_C.x - STORE_ICON / 2, top: cy - STORE_ICON / 2 + (1 - r) * 20, width: STORE_ICON, height: STORE_ICON, display: "flex", alignItems: "center", justifyContent: "center", opacity: interpolate(r, [0, 0.5], [0, 1], clamp) }}>
              {i === 0 ? <Img src={appleLogo} style={{ height: STORE_ICON, filter: "invert(1)" }} /> : <PlayMark size={STORE_ICON - 4} />}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

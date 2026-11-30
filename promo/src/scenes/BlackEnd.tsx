import { AbsoluteFill, Img } from "remotion";
import logoWhite from "../../../assets/icons/logo_white.png";
import { PROMO_SCALE } from "../theme";

// The last beat, straight from the AnoUlam end card: only the background goes dark.
// The logo stays exactly where it was (same size, same push-in), white on black; the
// green tile, the name and the store badges go.

export const BLACK_END_FRAMES = 180;

// The end card's layout (see Finale's EndCard): pushed in to 1.05 around (540, 1100).
const PUSH = 1.05;
const HEAD_Y = 900;
const TILE_C = { x: 540, y: HEAD_Y - 330 + 80 }; // where the logo tile's centre was
const LOGO_H = 104;
const LOGO_W = (LOGO_H * 255) / 374; // logo_white.png is 255×374
const LOGO = { left: TILE_C.x - LOGO_W / 2, top: TILE_C.y - LOGO_H / 2 };
// The black reaches past the section's edges so it fills the frame at PROMO_SCALE.
const BLEED = { x: Math.ceil(((1 / PROMO_SCALE - 1) * 1080) / 2) + 2, y: Math.ceil(((1 / PROMO_SCALE - 1) * 1920) / 2) + 2 };

export const BlackEnd = () => {
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: -BLEED.x, right: -BLEED.x, top: -BLEED.y, bottom: -BLEED.y, backgroundColor: "#000" }} />
      {/* the end card's layout, as it was: same push-in */}
      <div style={{ position: "absolute", inset: 0, transform: `scale(${PUSH})`, transformOrigin: "540px 1100px" }}>
        <Img src={logoWhite} style={{ position: "absolute", left: LOGO.left, top: LOGO.top, width: LOGO_W, height: LOGO_H }} />
      </div>
    </AbsoluteFill>
  );
};

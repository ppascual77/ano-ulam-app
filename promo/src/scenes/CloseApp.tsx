import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logoWhite from "../../../assets/icons/logo_white.png";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { COLORS, PROMO_SCALE } from "../theme";
import { EndCard } from "./Finale";

// #11 Outro, closing like an app: the end card rounds its corners and crops toward a
// square as it shrinks into the AnoUlam icon on a white home screen filling the frame (the other
// apps are plain outlines), which zooms in softly behind it. The icon's label appears and
// it holds.

export const CLOSE_FRAMES = 180;

const ICON = 180;
const COLS = 4;
const GAP_X = (1080 - COLS * ICON - 2 * 54) / (COLS - 1);
const ROW_H = 300;
const GRID_TOP = 230;
const iconX = (col: number) => 54 + ICON / 2 + col * (ICON + GAP_X);
const iconY = (row: number) => GRID_TOP + ICON / 2 + row * ROW_H;
const APP = { col: 1, row: 2 }; // where AnoUlam lives
const ROWS = 4;
// The other apps: plain, unbranded outlines, all the same.
const OUTLINE = "rgba(43,52,55,0.14)";

// How far the home screen reaches past the section's edges (so it covers the frame at PROMO_SCALE).
const HOME_BLEED = { x: Math.ceil(((1 / PROMO_SCALE - 1) * 1080) / 2) + 2, y: Math.ceil(((1 / PROMO_SCALE - 1) * 1920) / 2) + 2 };

const CLOSE_AT = 10;
const HOME_AT = 8;

export const CloseApp = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // The app closing into its icon (an iOS-like spring: quick, smooth, a soft settle).
  const p = sp(CLOSE_AT, { stiffness: 110, damping: 17 });
  const pc = Math.min(1, p);
  const visibleH = interpolate(pc, [0, 1], [1920, 1080]); // crop toward a square
  const radius = interpolate(pc, [0, 1], [0, 1080 * 0.225]);
  const k = interpolate(p, [0, 1], [1, ICON / 1080]);
  const tx = interpolate(p, [0, 1], [0, iconX(APP.col) - 540]);
  const ty = interpolate(p, [0, 1], [0, iconY(APP.row) - 960]);
  const toIcon = interpolate(pc, [0.7, 0.95], [0, 1], clamp);

  // The home screen zooming in softly behind.
  const home = sp(HOME_AT, { stiffness: 90, damping: 20 });
  const homeScale = interpolate(home, [0, 1], [1.12, 1]);
  const labelIn = sp(CLOSE_AT + 26, { stiffness: 140, damping: 16 });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* home screen: fills the whole frame, the same area as the app (it reaches past the
          section's edges so it still fills the frame when the reel draws content at 85%) */}
      <div
        style={{
          position: "absolute",
          left: -HOME_BLEED.x,
          right: -HOME_BLEED.x,
          top: -HOME_BLEED.y,
          bottom: -HOME_BLEED.y,
          overflow: "hidden",
          opacity: interpolate(home, [0, 0.4], [0, 1], clamp),
          transform: `scale(${homeScale})`,
          backgroundColor: COLORS.white,
        }}
      >
        {/* icon grid */}
        {Array.from({ length: ROWS * COLS }, (_, i) => {
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          if (col === APP.col && row === APP.row) return null;
          return (
            <div key={i} style={{ position: "absolute", left: HOME_BLEED.x + iconX(col) - ICON / 2, top: HOME_BLEED.y + iconY(row) - ICON / 2, width: ICON, height: ICON + 70, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
              <div style={{ width: ICON, height: ICON, borderRadius: ICON * 0.225, border: `3px solid ${OUTLINE}`, boxSizing: "border-box" }} />
              <div style={{ width: 96, height: 16, borderRadius: 8, backgroundColor: OUTLINE }} />
            </div>
          );
        })}
        {/* dock */}
        <div style={{ position: "absolute", left: HOME_BLEED.x + 40, right: HOME_BLEED.x + 40, bottom: HOME_BLEED.y + 60, height: 240, borderRadius: 72, border: `3px solid ${OUTLINE}`, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-around", padding: "0 30px" }}>
          {[0, 1, 2, 3].map((d) => (
            <div key={d} style={{ width: ICON, height: ICON, borderRadius: ICON * 0.225, border: `3px solid ${OUTLINE}`, boxSizing: "border-box" }} />
          ))}
        </div>
        {/* AnoUlam's label */}
        <div style={{ position: "absolute", left: HOME_BLEED.x + iconX(APP.col) - 150, width: 300, top: HOME_BLEED.y + iconY(APP.row) + ICON / 2 + 14, textAlign: "center", fontSize: 34, fontWeight: 600, color: COLORS.inkEmphasis, opacity: interpolate(labelIn, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - labelIn) * 10}px)` }}>
          AnoUlam
        </div>
      </div>

      {/* the app (the end card) shrinking into its icon */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transformOrigin: "540px 960px",
          transform: `translate(${tx}px, ${ty}px) scale(${k})`,
          clipPath: `inset(${(1920 - visibleH) / 2}px 0px round ${radius}px)`,
        }}
      >
        <div style={{ position: "absolute", inset: 0, opacity: 1 - toIcon }}>
          <EndCard />
        </div>
        {/* the icon it becomes */}
        <div style={{ position: "absolute", left: 0, top: (1920 - 1080) / 2, width: 1080, height: 1080, backgroundColor: COLORS.primary, opacity: toIcon, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Img src={logoWhite} style={{ height: 680 }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

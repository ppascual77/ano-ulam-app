import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logoWhite from "../../../assets/icons/logo_white.png";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { COLORS } from "../theme";
import { EndCard } from "./Finale";

// #11 Outro, closing like an app: the end card rounds its corners and crops toward a
// square as it shrinks into the AnoUlam icon on a phone home screen (plain placeholder
// icons, no real apps), which zooms in softly behind it. The icon's label appears and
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
// Soft, unbranded placeholder icon colours.
const TINTS = ["#F3C9A8", "#BFD9C9", "#C7D2F0", "#F0D58C", "#E6B8C4", "#B9DCE6", "#D7C8EC", "#C9E2B3"];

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
      {/* home screen, with rounded corners so it reads as a phone */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 96,
          overflow: "hidden",
          opacity: interpolate(home, [0, 0.4], [0, 1], clamp),
          transform: `scale(${homeScale})`,
          background: "linear-gradient(165deg, #E6F0EA 0%, #F4EEE6 55%, #F6E7DA 100%)",
          boxShadow: "0 40px 90px rgba(43,52,55,0.18)",
        }}
      >
        {/* icon grid */}
        {Array.from({ length: ROWS * COLS }, (_, i) => {
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          if (col === APP.col && row === APP.row) return null;
          return (
            <div key={i} style={{ position: "absolute", left: iconX(col) - ICON / 2, top: iconY(row) - ICON / 2, width: ICON, height: ICON + 70, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
              <div style={{ width: ICON, height: ICON, borderRadius: ICON * 0.225, backgroundColor: TINTS[i % TINTS.length], boxShadow: "0 6px 16px rgba(43,52,55,0.08)" }} />
              <div style={{ width: 96, height: 16, borderRadius: 8, backgroundColor: "rgba(43,52,55,0.12)" }} />
            </div>
          );
        })}
        {/* dock */}
        <div style={{ position: "absolute", left: 40, right: 40, bottom: 60, height: 240, borderRadius: 72, backgroundColor: "rgba(255,255,255,0.45)", display: "flex", alignItems: "center", justifyContent: "space-around", padding: "0 30px" }}>
          {[0, 1, 2, 3].map((d) => (
            <div key={d} style={{ width: ICON, height: ICON, borderRadius: ICON * 0.225, backgroundColor: TINTS[(d + 3) % TINTS.length] }} />
          ))}
        </div>
        {/* AnoUlam's label */}
        <div style={{ position: "absolute", left: iconX(APP.col) - 150, width: 300, top: iconY(APP.row) + ICON / 2 + 14, textAlign: "center", fontSize: 34, fontWeight: 600, color: COLORS.inkEmphasis, opacity: interpolate(labelIn, [0, 0.6], [0, 1], clamp), transform: `translateY(${(1 - labelIn) * 10}px)` }}>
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

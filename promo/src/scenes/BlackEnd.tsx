import { AbsoluteFill, Easing, Img, interpolate, useCurrentFrame } from "remotion";
import logoWhite from "../../../assets/icons/logo_white.png";
import { useInterFont } from "../fonts";
import { clamp } from "../kit";
import { COLORS, PROMO_SCALE } from "../theme";

// The last beat, straight from the AnoUlam end card: only the background goes dark.
// The logo and name stay exactly where they were (same size, same push-in); the green
// tile and the store badges go, the logo and name turn white, and the app's own doodle
// confetti (frontend/components/ui/Confetti.tsx + doodles.tsx) bursts from the dot of the
// logo's question mark.

export const BLACK_END_FRAMES = 180;

// The end card's layout (see Finale's EndCard): pushed in to 1.05 around (540, 1100).
const PUSH = 1.05;
const HEAD_Y = 900;
const TILE_C = { x: 540, y: HEAD_Y - 330 + 80 }; // where the logo tile's centre was
const LOGO_H = 104;
const LOGO_W = (LOGO_H * 255) / 374; // logo_white.png is 255×374
const LOGO = { left: TILE_C.x - LOGO_W / 2, top: TILE_C.y - LOGO_H / 2 };
// The question mark's dot: centre at (16%, 92%) of logo_white.png.
const DOT = { x: LOGO.left + 0.159 * LOGO_W, y: LOGO.top + 0.918 * LOGO_H };
// The black reaches past the section's edges so it fills the frame at PROMO_SCALE.
const BLEED = { x: Math.ceil(((1 / PROMO_SCALE - 1) * 1080) / 2) + 2, y: Math.ceil(((1 / PROMO_SCALE - 1) * 1920) / 2) + 2 };

// ---- The app's confetti (Confetti.tsx), its numbers scaled up for the video. ----
const K = 2.6; // app points -> video px
const PARTICLE_COUNT = 16;
const DURATION = 54; // 900 ms
const GRAVITY = 60 * K;
const DISTANCE_MIN = 50 * K;
const DISTANCE_RANGE = 80 * K;
const ANGLE_SCATTER_DEG = 20;
const DELAY_RANGE = 8; // 140 ms
const FAN = { from: -180, span: 180 }; // "up"
const BOIL = 6; // 100 ms between hand-drawn versions
const BURST_AT = 3;
const DOODLE_COLORS = [COLORS.primary, COLORS.accent];

// doodles.tsx: hand-drawn shapes in a 24×24 box.
type Pt = [number, number];
type Doodle = { strokes: { points: Pt[]; closed?: boolean }[]; dots?: [number, number, number][]; filled?: boolean };
const ring = (cx: number, cy: number, r: number, steps: number): Pt[] => Array.from({ length: steps }, (_, i) => [cx + Math.cos((i / steps) * Math.PI * 2) * r, cy + Math.sin((i / steps) * Math.PI * 2) * r]);
const DOODLES: Doodle[] = [
  { strokes: [{ points: [[6, 4], [20, 12], [6, 20]], closed: true }], filled: true }, // triangle
  { strokes: [{ points: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 === 0 ? 10 : 4.2; return [12 + Math.cos(a) * r, 12 + Math.sin(a) * r] as Pt; }), closed: true }] }, // star
  { strokes: [{ points: Array.from({ length: 23 }, (_, i) => { const a = i * 0.45; const r = 1.2 + a * 0.85; return [12 + Math.cos(a) * r, 12 + Math.sin(a) * r] as Pt; }) }] }, // spiral
  { strokes: [{ points: ring(12, 12, 8, 16), closed: true }] }, // circle
  { strokes: [{ points: [[3, 9], [7, 5], [11, 9], [15, 5], [19, 9]] }, { points: [[5, 17], [9, 13], [13, 17], [17, 13], [21, 17]] }] }, // zigzags
  { strokes: [], dots: [[7, 16, 2.6], [12, 7, 2.6], [17.5, 15, 2.6]], filled: true }, // dots
];

// Seeded randomness so every render is the same.
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const R = rng(424242);
const JITTER = 0.8;
const draw = (d: Doodle) => {
  const j = (v: number) => v + (R() - 0.5) * 2 * JITTER;
  const path = d.strokes
    .map(({ points, closed }) => {
      const [first, ...rest] = points.map(([x, y]) => `${j(x).toFixed(1)} ${j(y).toFixed(1)}`);
      return `M${first}${rest.map((p) => ` L${p}`).join("")}${closed ? " Z" : ""}`;
    })
    .join(" ");
  return { path, dots: (d.dots ?? []).map(([x, y, r]) => [j(x), j(y), r] as [number, number, number]), filled: !!d.filled };
};
const shapeOffset = Math.floor(R() * DOODLES.length);
const PARTICLES = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
  const baseDeg = FAN.from + (i / (PARTICLE_COUNT - 1)) * FAN.span;
  const angle = ((baseDeg + (R() - 0.5) * 2 * ANGLE_SCATTER_DEG) * Math.PI) / 180;
  const distance = DISTANCE_MIN + R() * DISTANCE_RANGE;
  const doodle = DOODLES[(i + shapeOffset) % DOODLES.length];
  return {
    dx: Math.cos(angle) * distance,
    dy: Math.sin(angle) * distance,
    rotate: (R() - 0.5) * 360,
    size: (12 + R() * 6) * K,
    delay: R() * DELAY_RANGE,
    color: DOODLE_COLORS[(i + Math.floor(i / DOODLES.length)) % DOODLE_COLORS.length],
    versions: [draw(doodle), draw(doodle)] as const,
  };
});

export const BlackEnd = () => {
  useInterFont();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: -BLEED.x, right: -BLEED.x, top: -BLEED.y, bottom: -BLEED.y, backgroundColor: "#000" }} />
      {/* the end card's layout, as it was: same push-in */}
      <div style={{ position: "absolute", inset: 0, transform: `scale(${PUSH})`, transformOrigin: "540px 1100px", fontFamily: "Inter" }}>
        <Img src={logoWhite} style={{ position: "absolute", left: LOGO.left, top: LOGO.top, width: LOGO_W, height: LOGO_H }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: HEAD_Y - 90, display: "flex", justifyContent: "center", fontSize: 132, fontWeight: 700, letterSpacing: -4, color: COLORS.white }}>AnoUlam</div>

        {/* the app's doodle confetti, from the logo's dot */}
        {frame >= BURST_AT &&
          PARTICLES.map((p, i) => {
            const raw = (frame - BURST_AT - p.delay) / DURATION;
            if (raw <= 0) return null;
            const t = Easing.out(Easing.cubic)(Math.min(1, raw));
            const opacity = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
            if (opacity <= 0) return null;
            const v = p.versions[Math.floor((frame - BURST_AT) / BOIL) % 2]; // the line boil
            const x = DOT.x + p.dx * t;
            const y = DOT.y + p.dy * t + GRAVITY * t * t;
            const scale = 0.4 + 0.6 * Math.min(t * 3, 1);
            return (
              <svg
                key={i}
                width={p.size}
                height={p.size}
                viewBox="0 0 24 24"
                style={{ position: "absolute", left: x - p.size / 2, top: y - p.size / 2, opacity: interpolate(opacity, [0, 1], [0, 1], clamp), transform: `rotate(${p.rotate * t}deg) scale(${scale})`, overflow: "visible" }}
              >
                {v.path && <path d={v.path} stroke={p.color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill={v.filled ? p.color : "none"} />}
                {v.dots.map(([cx, cy, r], k) => (
                  <circle key={k} cx={cx} cy={cy} r={r} fill={p.color} />
                ))}
              </svg>
            );
          })}
      </div>
    </AbsoluteFill>
  );
};

import "@fontsource/inter/400.css";
import "@fontsource/inter/800.css";
import { AbsoluteFill, Easing, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import blob from "../../../assets/onboarding/blob-bg/circular-blob.png";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { tanglePath, voiceAt } from "../scenes/Voice";

// MOCK: a proposed onboarding slide for cook mode, drawn like the app's content slides
// (ContentSlide: art 352x332 pt, eyebrow, hero, description; the rotating blobs; the
// hop indicator). The art is an animated loop instead of a doodle GIF: the voice orb
// reads a step aloud, the tangle unwinds into a step timer that counts down, the ring
// empties into a small alarm clock that gives three shakes and lands, and it winds back
// into the orb. Drawn in pt at 3x (an iPhone 15/16 screen, 393x852 pt).

export const MOCK_LOOP = 300; // 5 s at 60 fps
export const MOCK_SIZE = { w: 393 * 3, h: 852 * 3 };

const C = { primary: "#286046", accent: "#E36B17", ink: "#444444", inkSubtle: "#666666", inkEmphasis: "#2B3437", white: "#FFFFFF" };
const PT = 3;
const ART_SCALE = 0.6; // the art, 40% smaller than the other slides' 352x332

// The loop, in frames.
const UNWIND_AT = 110; // the tangle unwinds, the time shows
const COUNT_AT = 128; // 0:03 -> 0:00, the ring emptying with it
const COUNT_FRAMES = 66;
const RING_AT = COUNT_AT + COUNT_FRAMES; // 0:00: the clock pops out of the middle
const SHAKE_AT = RING_AT + 18;
const SHAKE_FRAMES = 36;
const LAND_AT = SHAKE_AT + SHAKE_FRAMES;
const WIND_AT = LAND_AT + 18; // back into the orb
const ORB_D = 210; // pt
const STROKE = 3.4;
const CLOCK_D = 92;

function CookArt({ f }: { f: number }) {
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: f - at, fps, config: { mass: 1, ...config } });
  const cx = 176;
  const cy = 170;
  const ring = ORB_D / 2 - STROKE;

  // the orb: speaking until UNWIND_AT; winds back in from WIND_AT (ring and tangle drawing on)
  const unwind = interpolate(f, [UNWIND_AT, UNWIND_AT + 16], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const windIn = interpolate(f, [WIND_AT + 8, MOCK_LOOP], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const tangle = f < WIND_AT ? 1 - unwind : windIn;
  const speak = f < UNWIND_AT ? voiceAt(f + 40) : f >= WIND_AT ? voiceAt(f - MOCK_LOOP + 40) : 1;
  const voice = 1 + (speak - 1) * (f < UNWIND_AT ? 1 - unwind : windIn);
  const phase = (f / MOCK_LOOP) * Math.PI * 2;
  const turn = (f / MOCK_LOOP) * 360;
  // the ring: full, empties with the countdown, draws back on with the orb
  const count = interpolate(f, [COUNT_AT, RING_AT], [0, 1], clamp);
  const ringDrawn = f < WIND_AT ? 1 - count : windIn;

  // the time in the middle
  const timeIn = f >= UNWIND_AT + 6 ? sp(UNWIND_AT + 6, { stiffness: 190, damping: 13 }) : 0;
  const timeOut = f >= RING_AT - 2 ? sp(RING_AT - 2, { stiffness: 240, damping: 20 }) : 0;
  const time = Math.max(0, timeIn - timeOut);
  const secs = Math.max(0, 3 - Math.floor(count * 3.999));

  // the alarm clock: pops out of the middle, three shakes, lands, rests, shrinks back to a dot
  const pop = f >= RING_AT ? sp(RING_AT, { stiffness: 170, damping: 12 }) : 0;
  const parts = f >= RING_AT + 6 ? sp(RING_AT + 6, { stiffness: 180, damping: 13 }) : 0;
  const back = f >= WIND_AT ? sp(WIND_AT, { stiffness: 150, damping: 16 }) : 0;
  const clockD = f < RING_AT ? 0 : f < WIND_AT ? ratio(8, CLOCK_D, pop) : ratio(CLOCK_D, 10, back) * (1 - windIn);
  const partsShown = Math.max(0, parts - (f >= WIND_AT - 4 ? sp(WIND_AT - 4, { stiffness: 240, damping: 20 }) : 0));
  const shakeT = interpolate(f, [SHAKE_AT, LAND_AT], [0, 1], clamp);
  const shake = f >= SHAKE_AT && f < LAND_AT ? Math.sin(shakeT * Math.PI * 6) * 7 * (1 - 0.4 * shakeT) : 0;
  const lift = f < SHAKE_AT ? 0 : f < LAND_AT ? 8 * interpolate(f, [SHAKE_AT, SHAKE_AT + 6], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) }) : 8 * (1 - sp(LAND_AT, { stiffness: 180, damping: 12 }));

  return (
    <svg width={352 * PT * ART_SCALE} height={332 * PT * ART_SCALE} viewBox="0 0 352 332">
      {ringDrawn > 0.001 && (
        <circle cx={cx} cy={cy} r={ring} fill="none" stroke={C.accent} strokeWidth={STROKE} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - ringDrawn} transform={`rotate(-90 ${cx} ${cy})`} />
      )}
      {tangle > 0.001 && (
        <g transform={`translate(${cx} ${cy}) rotate(${turn}) scale(${voice}) translate(${-cx} ${-cy})`}>
          <path d={tanglePath(cx, cy, ring * 0.62, tangle, phase)} fill="none" stroke={C.accent} strokeWidth={STROKE * 0.75} strokeLinejoin="round" strokeLinecap="round" />
        </g>
      )}
      {time > 0.001 && (
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontFamily="Inter" fontWeight={800} fontSize={46} letterSpacing={-1.2} fill={C.inkEmphasis} style={{ fontVariantNumeric: "tabular-nums" }} transform={`translate(${cx} ${cy}) scale(${time}) translate(${-cx} ${-cy})`}>
          0:0{secs}
        </text>
      )}
      {clockD > 0.5 && (
        <g transform={`translate(${cx} ${cy + clockD / 2 - lift}) rotate(${shake}) translate(0 ${-clockD / 2})`}>
          <g transform={`scale(${clockD / 100})`}>
            {partsShown > 0.001 &&
              [-1, 1].map((side) => (
                <g key={side}>
                  <g transform={`rotate(${side * 40}) translate(0 -50) scale(${partsShown}) translate(0 50)`}>
                    <path d="M -17 -52 A 17 17 0 0 1 17 -52 Z" fill={C.accent} />
                  </g>
                  <line x1={side * 28} y1={36} x2={side * (28 + 12 * partsShown)} y2={36 + 17 * partsShown} stroke={C.accent} strokeWidth={9} strokeLinecap="round" />
                </g>
              ))}
            <circle r={50} fill={C.accent} />
          </g>
        </g>
      )}
    </svg>
  );
}

export const CookModeSlide = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const f = frame % MOCK_LOOP;
  const spin = (frame / (60 * 60)) * 360; // the blobs turn slowly
  const blobW = 2000 * (1800 / 1755);
  const text = (size: number, weight: number, color: string, extra = {}) => ({ fontFamily: "Inter", fontSize: size * PT, fontWeight: weight, color, ...extra });

  return (
    <AbsoluteFill style={{ backgroundColor: C.white, overflow: "hidden" }}>
      {/* the rotating blobs, top right and bottom left (RotatingBlob, 17%) */}
      <Img src={blob} style={{ position: "absolute", width: blobW * PT, height: 2000 * PT, left: (393 - 120) * PT, top: -852 * 1.1 * PT, opacity: 0.17, transform: `rotate(${spin}deg)` }} />
      <Img src={blob} style={{ position: "absolute", width: blobW * PT, height: 2000 * PT, left: (120 - blobW) * PT, bottom: -852 * 1.1 * PT, opacity: 0.17, transform: `rotate(${spin}deg)` }} />

      {/* the slide (px-10), sitting low: a smaller gap above the indicator */}
      <div style={{ position: "absolute", left: 40 * PT, right: 40 * PT, top: 59 * PT, bottom: 120 * PT, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 32 * PT }}>
          <div style={{ width: 352 * PT * ART_SCALE, height: 332 * PT * ART_SCALE, flex: "none" }}>
            <CookArt f={f} />
          </div>
        </div>
        <div style={text(14, 600, C.inkSubtle, { letterSpacing: 2 * PT, textTransform: "uppercase", marginBottom: 8 * PT })}>Cook mode</div>
        <div style={text(70, 800, C.inkEmphasis, { lineHeight: `${76 * PT}px`, letterSpacing: -1.2 * PT })}>
          <span style={{ color: C.primary }}>Cook</span>
          <br />
          along<span style={{ color: C.accent }}>.</span>
        </div>
        <div style={text(16, 400, C.ink, { lineHeight: `${24 * PT}px`, marginTop: 12 * PT })}>
          Each step is <b style={{ fontWeight: 600, color: C.primary }}>read aloud</b> as you go, and <b style={{ fontWeight: 600, color: C.primary }}>step timers</b> keep counting on your <b style={{ fontWeight: 600, color: C.primary }}>lock screen</b>, even when you leave the app.
        </div>
      </div>

      {/* the hop indicator (rough): the active pill and the other dots */}
      <div style={{ position: "absolute", left: 40 * PT, bottom: (34 + 24 + 12) * PT, display: "flex", alignItems: "center", gap: 8 * PT }}>
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} style={{ width: (i === 4 ? 22 : 8) * PT, height: 8 * PT, borderRadius: 4 * PT, backgroundColor: i === 4 ? C.accent : "rgba(43,52,55,0.18)" }} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

import { AbsoluteFill, Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { useInterFont } from "../fonts";
import { clamp, ratio } from "../kit";
import { COLORS } from "../theme";
import { BADGE, badgeOutline, SCALLOP } from "./Verified";
import { type Cue } from "../sfx";

// #6 Save: from the verified badge to the app's Save Meal button, a compact one.
// 1. the check blurs away, the scallops smooth out and the badge shrinks to a ball,
//    fading from blue to green, with a subtle springy settle;
// 2. the ball stretches into a compact pill (a soft overshoot); "Save Meal" and its
//    bookmark follow a beat later, like the search bar;
// 3. a fingertip taps it: it presses in with a ripple and springs back;
// 4. the app's loader: the label blurs out, a white wave rolls across, then it
//    straightens, is pulled taut and snaps in the middle;
// 5. it becomes the white outlined "Saved" state, with a small confetti burst.

export const SAVE_FRAMES = 300;

const CX = 540;
export const SAVE_BTN = { y: BADGE.y, h: 120, w: 400 };
const CY = SAVE_BTN.y;
const BALL = SAVE_BTN.h; // the button's height: the ball it starts as
const BTN_W = SAVE_BTN.w;
const GREEN = COLORS.primary;
const WAVE_INSET = 50; // the app's Button: the wave's inset from the sides
const WAVE_W = 5;

const SHRINK_AT = 2;
const STRETCH_AT = 30;
const LABEL_AT = STRETCH_AT + 12;
const FINGER_AT = 80;
const TAP_AT = 90;
const LOAD_AT = TAP_AT + 8;
const WAVE_AT = LOAD_AT + 6;
const DONE_AT = 178; // the wave straightens
const SNAP_AT = DONE_AT + 18;
const SAVED_AT = SNAP_AT + 12;

const BOOKMARK = "M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"; // lucide "bookmark"

function Bookmark({ color, filled }: { color: string; filled: boolean }) {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill={filled ? color : "none"} stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={BOOKMARK} />
    </svg>
  );
}

// Deterministic "random" for the confetti.
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const CONFETTI_COLORS = [COLORS.primary, COLORS.accent, COLORS.carbs, COLORS.verified, COLORS.fats];

export const SaveMeal = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = (at: number, config: { stiffness: number; damping: number }) => spring({ frame: frame - at, fps, config: { mass: 1, ...config } });

  // 1. Badge -> ball.
  const checkOut = interpolate(frame, [0, 10], [0, 1], clamp);
  const shrink = sp(SHRINK_AT, { stiffness: 130, damping: 13 });
  const smooth = Math.min(1, sp(SHRINK_AT, { stiffness: 120, damping: 18 }));
  const ballR = ratio(BADGE.r, BALL / 2, shrink);
  const color = interpolateColors(frame, [4, 28], [COLORS.verified, GREEN]);

  // 2. Ball -> compact pill, content following.
  const stretch = sp(STRETCH_AT, { stiffness: 150, damping: 13 });
  const w = interpolate(stretch, [0, 1], [BALL, BTN_W]);
  const labelIn = sp(LABEL_AT, { stiffness: 140, damping: 16 });

  // 3. Tap.
  const finger = sp(FINGER_AT, { stiffness: 170, damping: 16 });
  const fingerOut = interpolate(frame, [TAP_AT + 10, TAP_AT + 22], [0, 1], clamp);
  const pressDown = interpolate(frame, [TAP_AT, TAP_AT + 5], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const release = sp(TAP_AT + 5, { stiffness: 170, damping: 12 });
  const press = frame >= TAP_AT ? pressDown * (1 - release) : 0;
  const ripple = interpolate(frame, [TAP_AT + 2, TAP_AT + 26], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const tapX = 70; // where the fingertip lands, from the button's centre

  // 4. Loader.
  const labelOut = interpolate(frame, [LOAD_AT, LOAD_AT + 8], [0, 1], clamp);
  const waveIn = interpolate(frame, [WAVE_AT, WAVE_AT + 10], [0, 1], clamp);
  const straighten = interpolate(frame, [DONE_AT, DONE_AT + 10], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const taut = interpolate(frame, [DONE_AT + 10, SNAP_AT], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const recoil = interpolate(frame, [SNAP_AT, SNAP_AT + 14], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const amp = 11 * waveIn * (1 - straighten);
  const phase = (frame - WAVE_AT) / 66; // one wave rolls past in 1.1 s, like the app
  const waveSpan = BTN_W - WAVE_INSET * 2;

  // 5. Saved.
  const saved = interpolate(frame, [SAVED_AT, SAVED_AT + 12], [0, 1], clamp);
  const savedPop = frame >= SAVED_AT ? 1 + 0.06 * Math.sin(Math.min(1, sp(SAVED_AT, { stiffness: 170, damping: 12 })) * Math.PI) : 1;
  const savedIn = sp(SAVED_AT + 4, { stiffness: 140, damping: 16 });

  const isButton = frame >= STRETCH_AT;
  const btnScale = (1 - press * 0.06) * savedPop;

  // The wave as a path, in the button's own coordinates.
  const wavePath = (() => {
    const y = BALL / 2;
    const pull = 8 * taut;
    let d = "";
    const n = 90;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = WAVE_INSET - pull + t * (waveSpan + pull * 2);
      const yy = y - amp * Math.sin(2 * Math.PI * (t * 3 + phase));
      d += `${i ? "L" : "M"}${x.toFixed(1)},${yy.toFixed(1)}`;
    }
    return d;
  })();

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* 1. the badge smoothing and shrinking into the ball */}
      {!isButton && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          <path d={badgeOutline(CX, CY, ballR, SCALLOP * (1 - smooth))} fill={color} />
          {checkOut < 1 && (
            <path
              d={`M${CX - 60},${CY + 2} L${CX - 18},${CY + 44} L${CX + 64},${CY - 40}`}
              fill="none"
              stroke="#fff"
              strokeWidth={26}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={1 - checkOut}
              style={{ filter: `blur(${checkOut * 6}px)` }}
              transform={`translate(${CX} ${CY}) scale(${ballR / BADGE.r}) translate(${-CX} ${-CY})`}
            />
          )}
        </svg>
      )}

      {/* 2-5. the button */}
      {isButton && (
        <div
          style={{
            position: "absolute",
            left: CX - w / 2,
            top: CY - BALL / 2,
            width: w,
            height: BALL,
            borderRadius: BALL / 2,
            backgroundColor: interpolateColors(saved, [0, 1], [GREEN, COLORS.white]),
            boxShadow: `inset 0 0 0 ${4 * saved}px ${GREEN}, 0 18px 40px rgba(40,96,70,${0.25 * (1 - saved) + 0.1})`,
            transform: `scale(${btnScale})`,
            overflow: "hidden",
          }}
        >
          {/* ripple from the tap */}
          {ripple > 0 && ripple < 1 && (
            <div
              style={{
                position: "absolute",
                left: w / 2 + tapX - 260 * ripple,
                top: BALL / 2 - 260 * ripple,
                width: 520 * ripple,
                height: 520 * ripple,
                borderRadius: "50%",
                backgroundColor: "rgba(255,255,255,0.35)",
                opacity: 1 - ripple,
              }}
            />
          )}

          {/* Save Meal */}
          {labelOut < 1 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                opacity: interpolate(labelIn, [0, 0.6], [0, 1], clamp) * (1 - labelOut),
                filter: `blur(${(1 - Math.min(1, labelIn)) * 6 + labelOut * 8}px)`,
                transform: `translateY(${(1 - labelIn) * 14}px)`,
              }}
            >
              <span style={{ fontSize: 40, fontWeight: 600, color: COLORS.white, whiteSpace: "nowrap" }}>Save Meal</span>
              <Bookmark color={COLORS.white} filled={false} />
            </div>
          )}

          {/* the wave loader */}
          {frame >= WAVE_AT && frame < SNAP_AT && (
            <svg width={BTN_W} height={BALL} style={{ position: "absolute", left: (w - BTN_W) / 2, top: 0 }}>
              <path d={wavePath} fill="none" stroke="#fff" strokeWidth={WAVE_W - taut * 2} strokeLinecap="round" opacity={waveIn} />
            </svg>
          )}
          {frame >= SNAP_AT && recoil < 1 && (
            <svg width={BTN_W} height={BALL} style={{ position: "absolute", left: (w - BTN_W) / 2, top: 0 }}>
              {[-1, 1].map((side) => {
                const mid = BTN_W / 2;
                const end = side < 0 ? WAVE_INSET - 8 : BTN_W - WAVE_INSET + 8;
                const inner = mid + (end - mid) * recoil * 0.92;
                return <line key={side} x1={end} y1={BALL / 2} x2={inner} y2={BALL / 2} stroke="#fff" strokeWidth={WAVE_W - 2} strokeLinecap="round" opacity={1 - recoil} />;
              })}
            </svg>
          )}

          {/* Saved */}
          {frame >= SAVED_AT && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                opacity: interpolate(savedIn, [0, 0.6], [0, 1], clamp),
                transform: `translateY(${(1 - savedIn) * 14}px)`,
              }}
            >
              <span style={{ fontSize: 40, fontWeight: 600, color: GREEN }}>Saved</span>
              <Bookmark color={GREEN} filled />
            </div>
          )}
        </div>
      )}

      {/* the fingertip */}
      {frame >= FINGER_AT && fingerOut < 1 && (
        <div
          style={{
            position: "absolute",
            left: CX + tapX - 46,
            top: CY - 46 + (1 - finger) * 40,
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: "rgba(255,255,255,0.35)",
            border: "4px solid rgba(255,255,255,0.85)",
            boxShadow: "0 8px 20px rgba(43,52,55,0.25)",
            opacity: Math.min(1, finger) * (1 - fingerOut),
            transform: `scale(${1 - press * 0.15})`,
          }}
        />
      )}

      {/* confetti from the save */}
      {frame >= SAVED_AT && (
        <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
          {Array.from({ length: 20 }, (_, i) => {
            const t = frame - SAVED_AT;
            const angle = (-90 + (rand(i, 1) - 0.5) * 110) * (Math.PI / 180);
            const speed = 14 + rand(i, 2) * 12;
            const x = CX + (rand(i, 3) - 0.5) * 180 + Math.cos(angle) * speed * t;
            const y = CY - 40 + Math.sin(angle) * speed * t + 0.55 * t * t;
            const spin = t * (rand(i, 4) * 16 - 8);
            const fade = interpolate(t, [30, 52], [1, 0], clamp);
            return (
              <rect key={i} x={x - 8} y={y - 4} width={16} height={8} rx={2} fill={CONFETTI_COLORS[i % CONFETTI_COLORS.length]} opacity={fade} transform={`rotate(${spin} ${x} ${y})`} />
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

export const SAVE_SFX: Cue[] = [
  { at: STRETCH_AT, sfx: "pop", vol: 0.7 },
  { at: TAP_AT, sfx: "tap" },
  { at: SNAP_AT, sfx: "pop-hi", vol: 0.7 },
  { at: SAVED_AT, sfx: "pop", vol: 0.9 },
];

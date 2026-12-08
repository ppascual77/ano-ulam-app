import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useInterFont } from "./fonts";
import { drop } from "./physics";
import { BAR, BUTTON, COLORS, PROMO_SCALE, SPRINGS } from "./theme";

// The budget typed into the field, for 2 servings (Pork Adobo at ₱110 a serving: see meal.ts). SAMPLE.
export const BUDGET = "220";
export const BUDGET_SERVINGS = 2;
export const BUDGET_LABEL = "Magkano budget?";

// The field's content: the label, then ₱ and the amount, each digit springing in as it's typed.
export function BudgetContent({ frame, typeAt, framesPerChar, caretOn, typed = BUDGET.length }: { frame: number; typeAt: number; framesPerChar: number; caretOn: boolean; typed?: number }) {
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 2 }}>
      <div style={{ fontSize: 30, fontWeight: 500, color: COLORS.inkSubtle, lineHeight: 1.1 }}>{BUDGET_LABEL}</div>
      <div style={{ display: "flex", alignItems: "center", fontSize: 72, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -1.5, lineHeight: 1.05, fontVariantNumeric: "tabular-nums" }}>
        <span style={{ marginRight: 6 }}>₱</span>
        {BUDGET.slice(0, typed)
          .split("")
          .map((d, i) => {
            const at = typeAt + (i + 1) * framesPerChar;
            const s = spring({ frame: frame - at, fps, config: SPRINGS.bouncy });
            return (
              <span key={i} style={{ display: "inline-block", transform: `translateY(${(1 - s) * 18}px) scale(${0.6 + 0.4 * s})`, transformOrigin: "50% 80%" }}>
                {d}
              </span>
            );
          })}
        <span style={{ display: "inline-block", width: 4, height: 64, marginLeft: 6, borderRadius: 2, backgroundColor: COLORS.primary, opacity: caretOn ? 1 : 0 }} />
        {/* the servings, once the amount is in */}
        {typed >= BUDGET.length && (() => {
          const s = spring({ frame: frame - (typeAt + (BUDGET.length + 1) * framesPerChar + 2), fps, config: SPRINGS.bouncy });
          return frame >= typeAt + (BUDGET.length + 1) * framesPerChar + 2 ? (
            <span style={{ marginLeft: 22, fontSize: 40, fontWeight: 600, color: COLORS.inkSubtle, letterSpacing: -0.5, opacity: interpolate(s, [0, 0.4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), transform: `translateY(${(1 - s) * 16}px)`, display: "inline-block" }}>
              for {BUDGET_SERVINGS} servings
            </span>
          ) : null;
        })()}
      </div>
    </div>
  );
}

// Beat 1: a green ball drops in under gravity and bounces, squashing on each landing,
// comes to rest, then stretches into a white bar while the green condenses into the send
// button: the app's budget field ("Magkano budget?"), where the amount types itself in.

const BALL = 84; // diameter

const FALL_FRAMES = 24; // 400 ms from above the frame to the floor
const RESTITUTION = 0.5; // each bounce half as fast: ~4 visible bounces, then rest
const STRETCH_AT = 74; // ball -> bar, once it has come to rest
const BUTTON_AT = STRETCH_AT + 3; // the green follows the container a beat later
export const TYPE_AT = STRETCH_AT + 24;
export const FRAMES_PER_CHAR = 9; // one digit at a time, like a thumb on the number pad
export const TAP_AT = TYPE_AT + (BUDGET.length + 1) * FRAMES_PER_CHAR + 34; // send is tapped
// The next section (search) picks up this many frames after the tap.
export const CUT_AFTER_TAP = 12;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Beat1 = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps, height: H } = useVideoConfig();
  const floorY = H / 2; // where the shape's centre rests

  // --- Drop: real gravity, bounces losing half their speed each time ---------
  const startHeight = floorY / PROMO_SCALE + BALL; // starts just above the top edge, even with the reel scaled down
  const d = drop(frame, startHeight, FALL_FRAMES, RESTITUTION);
  const maxSpeed = (2 * startHeight) / FALL_FRAMES;

  // In flight: smear along the direction of travel (stands in for motion blur).
  const airborne = d.height > 0.5;
  const smear = airborne ? (Math.abs(d.velocity) / maxSpeed) * 0.16 : 0;

  // On each impact: squash, then a jelly spring back (the spring's overshoot
  // gives the little stretch after the squash).
  let squash = 0;
  for (const hit of d.impacts) {
    const s = spring({ frame: frame - hit.frame, fps, config: SPRINGS.squash });
    squash += (hit.speed / maxSpeed) * 0.24 * (1 - s);
  }
  const scaleY = 1 + smear - squash;
  const scaleX = 1 - smear * 0.55 + squash * 0.85;

  // --- Stretch: ball -> search bar (width leads, height follows) -------------
  const wSpring = spring({ frame: frame - STRETCH_AT, fps, config: SPRINGS.morph });
  const hSpring = spring({ frame: frame - STRETCH_AT - 4, fps, config: SPRINGS.morph });
  const width = interpolate(wSpring, [0, 1], [BALL, BAR.w]);
  const height = interpolate(hSpring, [0, 1], [BALL, BAR.h]);
  const toWhite = interpolate(wSpring, [0, 0.6], [0, 1], clamp);

  // --- The green condenses into the send button, which is later tapped -------
  const g = spring({ frame: frame - BUTTON_AT, fps, config: SPRINGS.bouncy });
  const inset = (BAR.h - BUTTON) / 2;
  // Interpolate by ratio so the spring's overshoot is a gentle dip below
  // button size (then back), not a collapse to nothing.
  const greenW = BUTTON * Math.pow(width / BUTTON, 1 - g);
  const greenH = Math.min(greenW, BUTTON * Math.pow(height / BUTTON, 1 - g));
  const greenRight = interpolate(g, [0, 1], [0, inset]);
  const arrowIn = interpolate(g, [0.5, 0.9], [0, 1], clamp);
  const pressDown = interpolate(frame, [TAP_AT, TAP_AT + 5], [0, 1], clamp);
  const release = spring({ frame: frame - TAP_AT - 5, fps, config: SPRINGS.bouncy });
  const press = pressDown * (1 - release) * 0.14;
  const buttonScale = 1 - press;

  // --- Typing ----------------------------------------------------------------
  const typed = Math.max(0, Math.floor((frame - TYPE_AT) / FRAMES_PER_CHAR));
  const shown = Math.min(typed, BUDGET.length);
  const typing = frame >= TYPE_AT && typed <= BUDGET.length;
  const caretOn = frame >= TYPE_AT - 6 && (typing || Math.floor(frame / 18) % 2 === 0);
  const contentIn = interpolate(frame, [TYPE_AT - 8, TYPE_AT + 4], [0, 1], clamp);

  // --- Contact shadow: tighter and darker as the shape nears the floor -------
  const near = interpolate(d.height, [0, 500], [1, 0], clamp);
  const shadowW = width * scaleX * interpolate(near, [0, 1], [0.5, 0.95]);

  const radius = height / 2;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* contact shadow on the floor */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: floorY + height / 2 + 18,
          width: shadowW,
          height: 26,
          marginLeft: -shadowW / 2,
          borderRadius: "50%",
          background: "rgba(43, 52, 55, 1)",
          opacity: 0.14 * near,
          filter: `blur(${interpolate(near, [0, 1], [26, 12])}px)`,
        }}
      />

      {/* the shape */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: floorY - d.height,
          width,
          height,
          marginLeft: -width / 2,
          marginTop: -height / 2,
          borderRadius: radius,
          backgroundColor: COLORS.white,
          backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0) 45%, rgba(40,96,70,${0.08 * toWhite}))`,
          boxShadow: `0 24px 60px rgba(40,96,70,${0.16 * toWhite}), 0 2px 6px rgba(43,52,55,${0.06 * toWhite})`,
          transform: `scale(${scaleX}, ${scaleY})`,
          transformOrigin: "50% 100%",
          overflow: "hidden",
        }}
      >
        {/* the budget field */}
        <div
          style={{
            position: "absolute",
            left: 60,
            top: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            opacity: contentIn,
            filter: `blur(${(1 - contentIn) * 6}px)`,
            whiteSpace: "nowrap",
          }}
        >
          <BudgetContent frame={frame} typeAt={TYPE_AT} framesPerChar={FRAMES_PER_CHAR} caretOn={caretOn} typed={shown} />
        </div>

        {/* send button */}
        <div
          style={{
            position: "absolute",
            right: greenRight,
            top: "50%",
            width: greenW,
            height: greenH,
            marginTop: -greenH / 2,
            borderRadius: greenH / 2,
            backgroundColor: COLORS.primary,
            transform: `scale(${buttonScale})`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 8px 20px rgba(40,96,70,${0.28 * toWhite})`,
          }}
        >
          <svg style={{ opacity: arrowIn }} width="58" height="58" viewBox="0 0 24 24" fill="none">
            <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

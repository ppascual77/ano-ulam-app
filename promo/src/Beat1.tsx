import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import { useEffect, useState } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { drop } from "./physics";
import { COLORS, SPRINGS } from "./theme";

// Beat 1: a green pill drops in under gravity, squashes on landing, hops once,
// then stretches into a white search bar while the green condenses into the send button,
// and the question types itself.

const PILL = { w: 240, h: 96 };
const BAR = { w: 900, h: 150 };
const BUTTON = 110;
const QUESTION = "Ano ulam ngayon?";

const FALL_FRAMES = 24; // 400 ms from above the frame to the floor
const RESTITUTION = 0.3; // one visible hop, then rest
const STRETCH_AT = 50; // pill -> bar
const BUTTON_AT = STRETCH_AT + 3; // the green follows the container a beat later
const TYPE_AT = STRETCH_AT + 24;
const FRAMES_PER_CHAR = 2.3;
const TAP_AT = 160; // send is tapped (lead-in to beat 2)

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

function useInterFont() {
  const [handle] = useState(() => delayRender("Loading Inter"));
  useEffect(() => {
    Promise.all([document.fonts.load('500 46px "Inter"'), document.fonts.load('600 46px "Inter"')]).then(() =>
      continueRender(handle),
    );
  }, [handle]);
}

export const Beat1 = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps, height: H } = useVideoConfig();
  const floorY = H / 2; // where the shape's centre rests

  // --- Drop: real gravity with one hop ---------------------------------------
  const startHeight = floorY + PILL.h; // starts just above the top edge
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

  // --- Stretch: pill -> search bar (width leads, height follows) -------------
  const wSpring = spring({ frame: frame - STRETCH_AT, fps, config: SPRINGS.morph });
  const hSpring = spring({ frame: frame - STRETCH_AT - 4, fps, config: SPRINGS.morph });
  const width = interpolate(wSpring, [0, 1], [PILL.w, BAR.w]);
  const height = interpolate(hSpring, [0, 1], [PILL.h, BAR.h]);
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
  const text = QUESTION.slice(0, Math.min(typed, QUESTION.length));
  const typing = frame >= TYPE_AT && typed < QUESTION.length;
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
        {/* question */}
        <div
          style={{
            position: "absolute",
            left: 56,
            top: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            fontSize: 46,
            fontWeight: 500,
            color: COLORS.inkEmphasis,
            letterSpacing: -0.5,
            opacity: contentIn,
            filter: `blur(${(1 - contentIn) * 6}px)`,
            whiteSpace: "nowrap",
          }}
        >
          {text}
          <span
            style={{
              display: "inline-block",
              width: 4,
              height: 54,
              marginLeft: 4,
              borderRadius: 2,
              backgroundColor: COLORS.primary,
              opacity: caretOn ? 1 : 0,
            }}
          />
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
          <svg style={{ opacity: arrowIn }} width="48" height="48" viewBox="0 0 24 24" fill="none">
            <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

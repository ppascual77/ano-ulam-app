import { AbsoluteFill, Easing, Freeze, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import logoWhite from "../../assets/icons/logo_white.png";
import { Beat2, BEAT2_FRAMES, CARD } from "./Beat2";
import { useInterFont } from "./fonts";
import { jump } from "./physics";
import { BAR, BUTTON, COLORS, SPRINGS } from "./theme";

// Outro: the card's contents dissolve, green spreads out from the send button,
// the card shrinks to a pill, the pill jumps and becomes the AnoUlam icon,
// lands with a bounce, and the tagline and call to action rise in below.

export const OUTRO_FRAMES = 324; // 5.4 s, a longer hold on the end card (keeps the reel at 50 s)

const PILL = { w: 240, h: 96 };
const ICON = { size: 340, radius: 80 };
const ICON_Y = 760; // centre of the icon at rest (leaves room for the tagline)

const FADE_AT = 2; // card contents start to dissolve
const FLOOD_AT = 8; // green spreads from the send button
const SHRINK_AT = 22; // card -> pill
const LAUNCH_AT = 52; // pill jumps
const CROUCH = 8; // frames of anticipation before the jump
const APEX = 240; // px
const RISE = 16; // frames to the top of the jump
const RESTITUTION = 0.3;
const TAGLINE = ["Ano", "ulam", "mo", "ngayon?"];
const STAGGER = 4;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Outro = () => {
  useInterFont();
  const frame = useCurrentFrame();
  const { fps, height: H } = useVideoConfig();
  const cardY = H / 2;

  // --- Contents dissolve first (the container leads on the way in, follows on the way out).
  const contentsOut = interpolate(frame, [FADE_AT, FADE_AT + 14], [0, 1], clamp);

  // --- Green floods out from the send button (a growing circle, clipped to the card).
  const flood = interpolate(frame, [FLOOD_AT, FLOOD_AT + 24], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const floodR = interpolate(flood, [0, 1], [BUTTON / 2, Math.hypot(CARD.w, CARD.h)]);

  // --- Card -> pill (by ratio, so the spring's overshoot can't collapse it).
  const shrink = spring({ frame: frame - SHRINK_AT, fps, config: SPRINGS.morph });
  const pillW = PILL.w * Math.pow(CARD.w / PILL.w, 1 - shrink);
  const pillH = PILL.h * Math.pow(CARD.h / PILL.h, 1 - shrink);
  const restY = interpolate(shrink, [0, 1], [cardY, ICON_Y]);

  // --- Pill -> icon, in the air.
  const toIcon = spring({ frame: frame - LAUNCH_AT - 2, fps, config: SPRINGS.morph });
  const w = interpolate(toIcon, [0, 1], [pillW, ICON.size]);
  const h = interpolate(toIcon, [0, 1], [pillH, ICON.size]);
  const radius = Math.min(h / 2, interpolate(toIcon, [0, 1], [CARD.radius, ICON.radius], clamp));

  // --- The jump: crouch, launch, real gravity down, squash on each landing.
  const j = jump(frame - LAUNCH_AT, APEX, RISE, RESTITUTION);
  const maxSpeed = (2 * APEX) / RISE;
  const crouchIn = interpolate(frame, [LAUNCH_AT - CROUCH, LAUNCH_AT], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.quad),
  });
  const crouch = frame < LAUNCH_AT ? crouchIn * 0.16 : 0;
  const launch = spring({ frame: frame - LAUNCH_AT, fps, config: SPRINGS.squash }); // stretch on take-off
  const takeoff = frame >= LAUNCH_AT ? (1 - launch) * 0.18 : 0;
  let squash = 0;
  for (const hit of j.impacts) {
    const s = spring({ frame: frame - hit.frame, fps, config: SPRINGS.squash });
    squash += (hit.speed / maxSpeed) * 0.2 * (1 - s);
  }
  const airborne = j.height > 0.5;
  const smear = airborne ? (Math.abs(j.velocity) / maxSpeed) * 0.1 : 0;
  const deform = takeoff + smear - crouch - squash;
  const scaleY = 1 + deform;
  const scaleX = 1 - deform * 0.7;

  // --- Logo pops in near the top of the jump.
  const logo = spring({ frame: frame - LAUNCH_AT - RISE + 4, fps, config: SPRINGS.bouncy });
  const landed = LAUNCH_AT + 2 * RISE; // first touchdown (same time up as down)

  // --- Floor shadow under the icon once it's up there.
  const shadowIn = interpolate(shrink, [0.6, 1], [0, 1], clamp);
  const near = interpolate(j.height, [0, APEX], [1, 0.3], clamp);

  const top = restY - j.height;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.background, fontFamily: "Inter" }}>
      {/* the white card under beat 2's dissolving contents */}
      {/* (beat 2's last frame, frozen, fades and blurs away on top of it) */}

      {/* floor shadow */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: restY + h / 2 + 22,
          width: w * 0.9 * scaleX * near,
          height: 30,
          marginLeft: (-w * 0.9 * scaleX * near) / 2,
          borderRadius: "50%",
          background: "rgba(43, 52, 55, 1)",
          opacity: 0.16 * shadowIn * near,
          filter: "blur(14px)",
        }}
      />

      {/* the shape */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top,
          width: w,
          height: h,
          marginLeft: -w / 2,
          marginTop: -h / 2,
          borderRadius: radius,
          backgroundColor: COLORS.white,
          boxShadow: "0 24px 60px rgba(40,96,70,0.18), 0 2px 6px rgba(43,52,55,0.06)",
          transform: `scale(${scaleX}, ${scaleY})`,
          transformOrigin: "50% 100%",
          overflow: "hidden",
        }}
      >
        {/* green flood, centred on where the send button was */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: COLORS.primary,
            clipPath: `circle(${floodR}px at calc(100% - ${BAR.h / 2}px) calc(100% - ${BAR.h / 2}px))`,
          }}
        />
        <Img
          src={logoWhite}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            height: ICON.size * 0.62,
            transform: `translate(-50%, -50%) scale(${logo})`,
            opacity: interpolate(logo, [0, 0.3], [0, 1], clamp),
          }}
        />
      </div>

      {/* beat 2's last frame dissolving on top */}
      {contentsOut < 1 && (
        <AbsoluteFill
          style={{
            opacity: 1 - contentsOut,
            filter: `blur(${contentsOut * 18}px)`,
            transform: `scale(${1 - contentsOut * 0.03})`,
          }}
        >
          <Freeze frame={BEAT2_FRAMES - 1}>
            <Beat2 />
          </Freeze>
        </AbsoluteFill>
      )}

      {/* tagline + call to action */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: ICON_Y + ICON.size / 2 + 110,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", gap: 22 }}>
          {TAGLINE.map((word, i) => (
            <Rise key={word} at={landed + 6 + i * STAGGER}>
              <span style={{ fontSize: 84, fontWeight: 700, color: COLORS.inkEmphasis, letterSpacing: -2 }}>
                {word}
              </span>
            </Rise>
          ))}
        </div>
        <Pop at={landed + 6 + TAGLINE.length * STAGGER + 14}>
          <div
            style={{
              marginTop: 56,
              padding: "26px 54px",
              borderRadius: 999,
              backgroundColor: COLORS.primary,
              color: COLORS.white,
              fontSize: 40,
              fontWeight: 600,
              boxShadow: "0 12px 30px rgba(40,96,70,0.28)",
            }}
          >
            Download AnoUlam
          </div>
        </Pop>
      </div>
    </AbsoluteFill>
  );
};

function Rise({ at, children }: { at: number; children: React.ReactNode }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: SPRINGS.bouncy });
  return (
    <div
      style={{
        opacity: interpolate(s, [0, 0.5], [0, 1], clamp),
        transform: `translateY(${(1 - s) * 60}px)`,
        filter: `blur(${interpolate(s, [0, 0.5], [8, 0], clamp)}px)`,
      }}
    >
      {children}
    </div>
  );
}

function Pop({ at, children }: { at: number; children: React.ReactNode }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: SPRINGS.bouncy });
  return <div style={{ transform: `scale(${s})`, opacity: interpolate(s, [0, 0.3], [0, 1], clamp) }}>{children}</div>;
}

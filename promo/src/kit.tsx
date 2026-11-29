import type { CSSProperties, ReactNode } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { MEAL } from "./meal";
import { COLORS, SPRINGS } from "./theme";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Size morph by ratio: a spring's overshoot becomes a gentle dip around the
// target instead of collapsing a big shape to nothing (or ballooning a small one).
export const ratio = (from: number, to: number, t: number) => to * Math.pow(from / to, 1 - t);

export function useSpring(at: number, config: { stiffness: number; damping: number; mass?: number } = SPRINGS.morph) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - at, fps, config: { mass: 1, ...config } });
}

// Rises a little, un-blurs and fades in, on a bouncy spring.
export function Rise({ at, children, distance = 60, style }: { at: number; children: ReactNode; distance?: number; style?: CSSProperties }) {
  const s = useSpring(at, SPRINGS.bouncy);
  return (
    <div
      style={{
        ...style,
        opacity: interpolate(s, [0, 0.5], [0, 1], clamp),
        transform: `translateY(${(1 - s) * distance}px)`,
        filter: `blur(${interpolate(s, [0, 0.5], [8, 0], clamp)}px)`,
      }}
    >
      {children}
    </div>
  );
}

export function Pop({ at, children, style }: { at: number; children: ReactNode; style?: CSSProperties }) {
  const s = useSpring(at, SPRINGS.bouncy);
  return <div style={{ ...style, transform: `scale(${s})`, opacity: interpolate(s, [0, 0.3], [0, 1], clamp) }}>{children}</div>;
}

// A scene headline: words rise in one after another, and leave together (blur out) at `outAt`.
export function Headline({ words, at, outAt, top = 250, size = 76, color = COLORS.inkEmphasis }: { words: string; at: number; outAt?: number; top?: number; size?: number; color?: string }) {
  const frame = useCurrentFrame();
  const out = outAt === undefined ? 0 : interpolate(frame, [outAt, outAt + 12], [0, 1], clamp);
  const lines = words.split("\n");
  let i = 0;
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 60,
        top,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 6,
        opacity: 1 - out,
        filter: `blur(${out * 14}px)`,
        transform: `translateY(${-out * 30}px)`,
      }}
    >
      {lines.map((line) => (
        <div key={line} style={{ display: "flex", gap: size * 0.26, flexWrap: "wrap", justifyContent: "center" }}>
          {line.split(" ").map((word) => (
            <Rise key={word + i} at={at + i++ * 4}>
              <span style={{ fontSize: size, fontWeight: 700, color, letterSpacing: -size * 0.025 }}>{word}</span>
            </Rise>
          ))}
        </div>
      ))}
    </div>
  );
}

// Superformula outline: a = 0 is a circle; k petals, `sharp` > 1 gives star points.
// Morph by interpolating k / amount / sharp, which keeps the outline smooth.
export function blobPath(cx: number, cy: number, r: number, k: number, amount: number, sharp: number, spin = 0, points = 180) {
  let d = "";
  for (let i = 0; i <= points; i++) {
    const t = (i / points) * Math.PI * 2;
    const wave = Math.cos(k * (t + spin));
    // sharp > 1 pinches the peaks into points, < 1 rounds them into petals
    const shaped = Math.sign(wave) * Math.pow(Math.abs(wave), sharp);
    const rr = r * (1 + amount * shaped);
    const x = cx + rr * Math.cos(t);
    const y = cy + rr * Math.sin(t);
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return d + "Z";
}

// Until the real catalog numbers are in src/meal.ts, every frame says so.
export function DraftTag() {
  if (!MEAL.isPlaceholder) return null;
  return (
    <div
      style={{
        position: "absolute",
        right: 28,
        bottom: 28,
        padding: "8px 16px",
        borderRadius: 999,
        backgroundColor: "rgba(43,52,55,0.08)",
        color: COLORS.inkSubtle,
        fontSize: 22,
        fontWeight: 600,
        fontFamily: "Inter",
      }}
    >
      DRAFT · sample meal numbers
    </div>
  );
}

// The previous scene's last frame, frozen, dissolving away on top of the new
// scene's first shape (which is drawn at the same place underneath).
export function Handoff({ children, from = 0, frames = 14 }: { children: ReactNode; from?: number; frames?: number }) {
  const frame = useCurrentFrame();
  const out = interpolate(frame, [from, from + frames], [0, 1], clamp);
  if (out >= 1) return null;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 1 - out,
        filter: `blur(${out * 18}px)`,
        transform: `scale(${1 - out * 0.03})`,
      }}
    >
      {children}
    </div>
  );
}

// A caption that swaps: the old text slides up and blurs out, the new one slides up in.
export function CaptionSwap({ from, to, at, top, style }: { from: ReactNode; to: ReactNode; at: number; top: number; style?: CSSProperties }) {
  const s = useSpring(at, SPRINGS.morph);
  const frame = useCurrentFrame();
  const t = frame >= at ? s : 0;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center", ...style }}>
      <div style={{ position: "relative", display: "flex", justifyContent: "center" }}>
        <div style={{ opacity: 1 - t, transform: `translateY(${-t * 34}px)`, filter: `blur(${t * 8}px)`, whiteSpace: "nowrap" }}>{from}</div>
        {t > 0 && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 0,
              opacity: t,
              transform: `translate(-50%, ${(1 - t) * 34}px)`,
              filter: `blur(${(1 - t) * 8}px)`,
              whiteSpace: "nowrap",
            }}
          >
            {to}
          </div>
        )}
      </div>
    </div>
  );
}

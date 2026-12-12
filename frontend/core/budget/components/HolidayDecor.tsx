import { View } from "react-native";
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { colors } from "@/frontend/constants/theme";

// Still drawings for "Handa for the Holidays": glossy baubles and a gold star
// hanging from the top of its red band, a small gift, and a few snow dots.
// Radial gradients (a bright spot up and to the left, darker at the far
// edge) give the ornaments their round, 3D shine. Decorative only, so hidden
// from screen readers, and never animated: no twinkle or sway.

// The points of a five-pointed star around (cx, cy), tip up.
function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + r * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join(" L")} Z`;
}

// One bauble's shine: white highlight, its color, a darker rim.
const SHINES = {
  red: [colors.festive.red, colors.festive.redDeep],
  gold: [colors.festive.gold, colors.accent],
  cream: [colors.white, colors.festive.cream],
} as const;
type Shine = keyof typeof SHINES;

function Shines() {
  return (
    <Defs>
      {(Object.keys(SHINES) as Shine[]).map((id) => (
        <RadialGradient key={id} id={`shine-${id}`} cx="35%" cy="30%" r="75%">
          <Stop offset="0" stopColor={colors.white} stopOpacity={0.95} />
          <Stop offset="0.22" stopColor={SHINES[id][0]} stopOpacity={1} />
          <Stop offset="1" stopColor={SHINES[id][1]} stopOpacity={1} />
        </RadialGradient>
      ))}
    </Defs>
  );
}

// A bauble hanging on a string from the top edge: string, gold cap, ball.
function Bauble({ x, drop, r, shine }: { x: number; drop: number; r: number; shine: Shine }) {
  const capTop = drop - 4;
  return (
    <G>
      <Line x1={x} y1={0} x2={x} y2={capTop} stroke={colors.festive.cream} strokeOpacity={0.7} strokeWidth={1} />
      <Rect x={x - r * 0.32} y={capTop} width={r * 0.64} height={5} rx={1.2} fill={colors.festive.gold} />
      <Circle cx={x} cy={drop + 1 + r} r={r} fill={`url(#shine-${shine})`} />
    </G>
  );
}

export const ORNAMENTS_WIDTH = 150;
export const ORNAMENTS_HEIGHT = 140;

/** The cluster at the band's top right: three baubles and a star at
 *  different drops, and a gift resting low. */
export function HangingOrnaments() {
  const starX = 98;
  const starDrop = 52;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width: ORNAMENTS_WIDTH, height: ORNAMENTS_HEIGHT }}
    >
      <Svg width={ORNAMENTS_WIDTH} height={ORNAMENTS_HEIGHT}>
        <Shines />
        <Bauble x={34} drop={26} r={15} shine="gold" />
        <Line x1={starX} y1={0} x2={starX} y2={starDrop - 16} stroke={colors.festive.cream} strokeOpacity={0.7} strokeWidth={1} />
        <Path d={starPath(starX, starDrop, 18, 7.5)} fill="url(#shine-gold)" />
        <Bauble x={130} drop={14} r={12} shine="cream" />
        <Bauble x={66} drop={62} r={19} shine="red" />

        {/* A gift tucked low on the right: box, lid, ribbon and bow. */}
        <G>
          <Rect x={104} y={104} width={34} height={28} rx={3} fill="url(#shine-cream)" />
          <Rect x={101} y={97} width={40} height={10} rx={2.5} fill="url(#shine-cream)" />
          <Rect x={118} y={97} width={6} height={35} fill={colors.festive.red} />
          <Path d="M121 97 C 110 84, 104 94, 121 97 Z" fill={colors.festive.red} />
          <Path d="M121 97 C 132 84, 138 94, 121 97 Z" fill={colors.festive.red} />
        </G>
      </Svg>
    </View>
  );
}

// Glitter over the whole band: 38 dots (42 less the ones behind the title)
// placed by a golden-ratio sequence,
// which spreads them evenly with no clumps, at fractions of the band's size
// so they sit the same on any width or height. Most show in the margins and
// gaps between the tiles; none sit behind the title. Every third is gold.
const GLITTER = Array.from({ length: 42 }, (_, i) => {
  const fx = (0.5 + i * 0.6180339887) % 1;
  const fy = (i + 0.5) / 42;
  const r = 1.2 + ((i * 7) % 5) * 0.3;
  return { fx, fy, r, gold: i % 3 === 0 };
})
  .filter(({ fx, fy }) => !(fy < 0.14 && fx < 0.62));

/** Faint white and gold glitter over the whole band (sized by its parent). */
export function SnowDots({ width, height }: { width: number; height: number }) {
  if (!width || !height) return null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, width, height }}
    >
      <Svg width={width} height={height}>
        {GLITTER.map(({ fx, fy, r, gold }, i) => (
          <Circle key={i} cx={fx * width} cy={fy * height} r={r} fill={gold ? colors.festive.gold : colors.white} fillOpacity={gold ? 0.55 : 0.35} />
        ))}
      </Svg>
    </View>
  );
}

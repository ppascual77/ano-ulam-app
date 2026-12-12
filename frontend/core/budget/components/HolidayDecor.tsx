import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { colors } from "@/frontend/constants/theme";

// Still drawings for "Handa for the Holidays": a parol (the Filipino star
// lantern) and a string of lights. Decorative only, so hidden from screen
// readers, and never animated (no twinkle or sway: calm, not busy).

// The points of a five-pointed star around (cx, cy), tip up.
function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + r * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join(" L")} Z`;
}

const PAROL_WIDTH = 64;
const PAROL_HEIGHT = 92;

/** A parol: gold star, red star inside it, a cream light at the middle, and
 *  two ribbon tails. Drawn at `size` wide. */
export function Parol({ size = 56 }: { size?: number }) {
  const scale = size / PAROL_WIDTH;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: PAROL_HEIGHT * scale }}
    >
      <Svg width={size} height={PAROL_HEIGHT * scale} viewBox={`0 0 ${PAROL_WIDTH} ${PAROL_HEIGHT}`}>
        {/* Tails first, so the star sits over their tops. */}
        <Path d="M27 56 C 24 66, 30 72, 25 82" stroke={colors.festive.gold} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Path d="M37 56 C 40 66, 34 72, 39 82" stroke={colors.festive.red} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Circle cx={25} cy={85} r={2.6} fill={colors.festive.red} />
        <Circle cx={39} cy={85} r={2.6} fill={colors.festive.gold} />
        <Path d={starPath(32, 32, 30, 12.5)} fill={colors.festive.gold} />
        <Path d={starPath(32, 32, 17, 7)} fill={colors.festive.red} />
        <Circle cx={32} cy={32} r={4.2} fill={colors.festive.cream} />
      </Svg>
    </View>
  );
}

const BULBS = [colors.festive.red, colors.festive.gold, colors.primary];
const GARLAND_HEIGHT = 22;
// About one swag per this many points of width, so it reads the same on a
// narrow or a wide phone.
const SWAG_WIDTH = 72;

/** A string of lights hanging in swags across its width, a bulb at the low
 *  point of each, red, gold and green in turn. */
export function Garland() {
  const [width, setWidth] = useState(0);
  const swags = Math.max(3, Math.round(width / SWAG_WIDTH));
  const step = width / swags;
  const top = 3;
  const dip = 12;

  const wire = Array.from({ length: swags }, (_, i) => {
    const x0 = i * step;
    return `${i === 0 ? `M${x0} ${top}` : ""} Q ${x0 + step / 2} ${top + dip * 2} ${x0 + step} ${top}`;
  }).join(" ");

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: GARLAND_HEIGHT }}
    >
      {width > 0 && (
        <Svg width={width} height={GARLAND_HEIGHT}>
          <Path d={wire} stroke={colors.ink.emphasis} strokeOpacity={0.35} strokeWidth={1.2} fill="none" />
          {Array.from({ length: swags }, (_, i) => {
            // A quadratic swag's low point is halfway along, at half the
            // control point's depth.
            const x = i * step + step / 2;
            const y = top + dip;
            return (
              <G key={i}>
                <Rect x={x - 1.6} y={y - 1} width={3.2} height={2.6} rx={0.6} fill={colors.ink.emphasis} fillOpacity={0.5} />
                <Circle cx={x} cy={y + 4.6} r={3.4} fill={BULBS[i % BULBS.length]} />
              </G>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

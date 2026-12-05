import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { colors } from "@/frontend/constants/theme";

// The plate of food on Partner with AnoUlam's dark green headers: a green
// rim, a white plate, two orange servings and two leaves. Decorative only;
// the header places and crops it.
export function PlateArt({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 210 210" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx={105} cy={105} r={92} fill={colors.primary} />
      <Circle cx={105} cy={105} r={70} fill={colors.white} />
      <Circle cx={105} cy={105} r={70} fill="none" stroke={colors.tintedBg} strokeWidth={6} />
      <Ellipse cx={88} cy={96} rx={26} ry={20} fill={colors.accent} />
      <Ellipse cx={124} cy={118} rx={22} ry={17} fill={colors.brandOrange} />
      <Path d="M112 74c14-6 28 0 30 12-12 4-24 0-30-12z" fill={colors.brandGreen.DEFAULT} />
      <Path d="M70 124c10 10 26 12 36 4-8-10-24-12-36-4z" fill={colors.brandGreen.DEFAULT} />
      <Circle cx={132} cy={92} r={5} fill={colors.white} />
      <Circle cx={96} cy={132} r={4} fill={colors.white} />
    </Svg>
  );
}

import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { type LucideIcon } from "lucide-react-native";
import { Text } from "./Text";
import { colors } from "@/frontend/constants/theme";

type TileButtonProps = {
  Icon: LucideIcon;
  title: string;
  /** Small line under the title ("21 to buy"). */
  detail: string;
  /** Big line under that (a price). */
  value?: string;
  /** Dark green: the main one of a pair, or the picked one. */
  filled: boolean;
  /** Top right corner: an arrow, a check, a badge. */
  corner?: ReactNode;
  onPress: () => void;
  /** Set when the tiles pick one of several (radio); omit for a plain button. */
  selected?: boolean;
};

// A large button for sitting two side by side in a row (each takes an equal
// share): the grocery lists on the meal plan and in the grocery sheet.
export function TileButton({ Icon, title, detail, value, filled, corner, onPress, selected }: TileButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={selected === undefined ? "button" : "radio"}
      accessibilityState={selected === undefined ? undefined : { selected }}
      accessibilityLabel={[title, detail.trim(), value?.trim()].filter(Boolean).join(", ")}
      className={`flex-1 rounded-2xl border px-4 py-3.5 active:opacity-80 ${filled ? "border-brand-green-dark bg-brand-green-dark" : "border-primary/20 bg-mood-bg"}`}
    >
      <View className="h-6 flex-row items-center justify-between">
        <Icon color={filled ? colors.white : colors.brandGreen.dark} size={22} />
        {corner}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit className={`mt-2 font-inter-bold text-body-lg ${filled ? "text-white" : "text-ink-emphasis"}`}>
        {title}
      </Text>
      <Text numberOfLines={1} adjustsFontSizeToFit className={`font-inter-regular text-small ${filled ? "text-white/70" : "text-ink-subtle"}`}>
        {detail}
      </Text>
      {value !== undefined && (
        <Text numberOfLines={1} adjustsFontSizeToFit className={`mt-1 font-inter-extrabold text-subheading ${filled ? "text-white" : "text-primary"}`}>
          {value}
        </Text>
      )}
    </Pressable>
  );
}

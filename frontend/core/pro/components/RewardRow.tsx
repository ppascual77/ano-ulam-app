import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Check, ChevronRight, type LucideIcon } from "lucide-react-native";
import { colors } from "@/frontend/constants/theme";

/** One reward on one slim line: what to do, and its days (or Done). With
 *  `onPress` it's tappable, with a chevron (EarnProOffer). */
export function RewardRow({
  icon: Icon,
  title,
  days,
  note,
  done = false,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  days: number;
  /** A word or two after the days, when they don't start right away. */
  note?: string;
  done?: boolean;
  onPress?: () => void;
}) {
  const content = (
    <>
      {done ? <Check color={colors.primary} size={18} strokeWidth={3} /> : <Icon color={colors.accent} size={18} />}
      <Text className="flex-1 font-inter-medium text-body text-ink-emphasis">{title}</Text>
      <Text className="font-inter-regular text-small text-ink-subtle">
        <Text className={`font-inter-semibold text-small ${done ? "text-primary" : "text-accent"}`}>{done ? "Done" : `${days} days`}</Text>
        {note && !done ? ` ${note}` : ""}
      </Text>
    </>
  );
  if (!onPress) return <View className="flex-row items-center gap-3 py-3">{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${days} days of Pro free${note ? ` ${note}` : ""}`}
      className="flex-row items-center gap-3 py-3 active:opacity-60"
    >
      {content}
      <ChevronRight color={colors.ink.subtle} size={16} />
    </Pressable>
  );
}

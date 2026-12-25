import { Pressable, View } from "react-native";
import { Text } from "@/frontend/components/ui/Text";
import { Check, ChevronRight, type LucideIcon } from "lucide-react-native";
import { colors } from "@/frontend/constants/theme";

/** One reward: what to do, a line on when it counts, and its days (or
 *  Done). With `onPress` it's a tappable row with a chevron (EarnProOffer). */
export function RewardRow({
  icon: Icon,
  title,
  days,
  detail,
  done = false,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  days: number;
  detail: string;
  done?: boolean;
  onPress?: () => void;
}) {
  const content = (
    <>
      <View className={`h-10 w-10 items-center justify-center rounded-full ${done ? "bg-primary/10" : "bg-accent/10"}`}>
        {done ? <Check color={colors.primary} size={18} strokeWidth={3} /> : <Icon color={colors.accent} size={18} />}
      </View>
      <View className="flex-1">
        <Text className="font-inter-semibold text-body text-ink-emphasis">{title}</Text>
        <Text className="font-inter-regular text-small text-ink-subtle">{detail}</Text>
      </View>
      <View className={`rounded-full px-2.5 py-1 ${done ? "bg-primary/10" : "bg-accent/10"}`}>
        <Text className={`font-inter-bold text-small ${done ? "text-primary" : "text-accent"}`}>{done ? "Done" : `${days} days`}</Text>
      </View>
    </>
  );
  if (!onPress) return <View className="flex-row items-center gap-3 px-4 py-4">{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${days} days of Pro free. ${detail}`}
      className="flex-row items-center gap-3 py-3 pl-4 pr-3 active:opacity-60"
    >
      {content}
      <ChevronRight color={colors.ink.subtle} size={16} />
    </Pressable>
  );
}

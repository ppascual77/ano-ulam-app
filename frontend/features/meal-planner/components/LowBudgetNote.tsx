import { View } from "react-native";
import { TriangleAlert } from "lucide-react-native";
import { AppText, Button, NoticeBanner } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { formatPeso } from "../utils/generatePlan";
import type { LowBudget } from "../utils/lowBudget";

// Before building on a low budget: what to expect from it, and a one-tap
// better one. Amber when meals will repeat, red when there may be no plan.
// The screen turns building off while it's red.
export function LowBudgetNote({ low, onUseBudget }: { low: LowBudget; onUseBudget: (budget: number) => void }) {
  const tight = low.level === "tight";
  const perDay = `${formatPeso(low.perDay)} a day per person`;

  return (
    <NoticeBanner
      compact
      tone={tight ? "danger" : "notice"}
      icon={<TriangleAlert color={tight ? colors.like : colors.notice.icon} size={18} />}
    >
      <View className="gap-3">
        <View className="gap-1">
          <AppText variant="bodyBold" className={tight ? "text-like" : "text-notice-text"}>
            {tight ? "This budget is too tight for a full plan." : "Your meals might repeat a lot."}
          </AppText>
          <AppText variant="caption" className={tight ? "text-ink" : "text-notice-text"}>
            {tight
              ? `${perDay} is less than our cheapest meals cost, so we might not find a plan.`
              : `${perDay} only covers a handful of our meals, so expect the same few dishes most days.`}
          </AppText>
        </View>
        <Button variant="muted" label={`Use ${formatPeso(low.suggested)} instead`} onPress={() => onUseBudget(low.suggested)} />
      </View>
    </NoticeBanner>
  );
}

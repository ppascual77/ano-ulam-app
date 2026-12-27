import { ReactNode } from "react";
import { View } from "react-native";

const TONE_CLASSES = {
  notice: "border border-notice-border bg-notice-bg",
  positive: "bg-notice-positive-bg",
  danger: "border border-like/20 bg-like-soft",
} as const;

type NoticeBannerProps = {
  icon: ReactNode;
  children: ReactNode;
  /** "notice" (default): amber, bordered — for disclaimers/warnings.
   *  "positive": soft green, no border — for calm reassurance notes.
   *  "danger": soft red, bordered — for what will likely fail. */
  tone?: keyof typeof TONE_CLASSES;
  /** Tighter padding, the icon at the first line's top, for a short note
   *  inside a sheet (e.g. the grocery list's). */
  compact?: boolean;
};

// Icon + text row in a tinted rounded box (e.g. a meal card's price note,
// Budget's "Personalize your suggestions" prompt, Preferences' save note).
export function NoticeBanner({ icon, children, tone = "notice", compact = false }: NoticeBannerProps) {
  return (
    <View
      className={`flex-row gap-2 rounded-xl ${compact ? "px-3 py-2.5 items-start" : "px-4 py-6 items-center"} ${TONE_CLASSES[tone]}`}
    >
      {icon}
      <View className="flex-1">{children}</View>
    </View>
  );
}

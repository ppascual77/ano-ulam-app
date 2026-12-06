import { Pressable, View } from "react-native";
import { ArrowRight, CalendarDays, ShoppingCart, Soup } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { AppText, showGlobalToast } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import { emailFallbackMessage, openEmail } from "@/lib/openEmail";
import { PARTNER_AUDIENCE, PARTNER_EMAIL } from "../partnerContent";

// Building blocks shared by the Partner details page and the per-kind pages.

/** A section of a partner page: a dotted title over its content. */
export function PartnerSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-4">
      <AppText variant="sectionSubtitle" dot>
        {title}
      </AppText>
      {children}
    </View>
  );
}

const AUDIENCE_LOOK = [
  { Icon: Soup, tileClass: "bg-category-breakfast", color: colors.accent },
  { Icon: ShoppingCart, tileClass: "bg-tinted-bg", color: colors.primary },
  { Icon: CalendarDays, tileClass: "bg-info-soft", color: colors.info },
] as const;

/** Who a partner reaches, one icon row each. `boxed`: in a bordered card
 *  with lines between rows (the details page); plain rows otherwise (the
 *  sheet). */
export function PartnerAudience({ boxed = false }: { boxed?: boolean }) {
  return (
    <View className={boxed ? "rounded-3xl border border-ink-emphasis/10 px-4 py-1" : "gap-4"}>
      {PARTNER_AUDIENCE.map((line, i) => {
        const { Icon, tileClass, color } = AUDIENCE_LOOK[i];
        const divider = boxed && i < PARTNER_AUDIENCE.length - 1 ? "border-b border-ink-emphasis/10" : "";
        return (
          <View key={line.title} className={`flex-row items-center gap-3.5 ${boxed ? "py-3.5" : ""} ${divider}`}>
            <View className={`h-10 w-10 items-center justify-center rounded-xl ${tileClass}`}>
              <Icon color={color} size={20} />
            </View>
            <View className="flex-1">
              <Text className="font-inter-bold text-body-lg text-ink-emphasis">{line.title}</Text>
              <Text className="mt-0.5 font-inter-regular text-body leading-5 text-ink-subtle">{line.body}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** "Ways to work together": numbered tiles. */
export function PartnerWays({ ways }: { ways: { title: string; body: string }[] }) {
  return (
    <View className="gap-3">
      {ways.map((way, i) => (
        <View key={way.title} className="flex-row gap-3.5 rounded-2xl bg-mood-bg p-4">
          <Text className="w-6 pt-0.5 font-inter-extrabold text-small text-primary">{`0${i + 1}`}</Text>
          <View className="flex-1">
            <Text className="font-inter-bold text-body-lg text-ink-emphasis">{way.title}</Text>
            <Text className="mt-1 font-inter-regular text-body leading-5 text-ink-subtle">{way.body}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** "What you get": a two-column grid of short tiles. */
export function PartnerGets({ gets }: { gets: { title: string; body: string }[] }) {
  return (
    <View className="flex-row flex-wrap gap-2.5">
      {gets.map((get) => (
        // Two per row: half the width less half the gap.
        <View key={get.title} className="gap-1.5 rounded-2xl bg-mood-bg p-4" style={{ width: "48.5%" }}>
          <Text className="font-inter-bold text-body text-ink-emphasis">{get.title}</Text>
          <Text className="font-inter-regular text-small text-ink-subtle">{get.body}</Text>
        </View>
      ))}
    </View>
  );
}

/** Opens an email to the team with `subject`; where no mail app opens, the
 *  address is copied and a toast says so. */
export async function contactPartners(subject: string) {
  const result = await openEmail(PARTNER_EMAIL, subject);
  const message = emailFallbackMessage(result, PARTNER_EMAIL);
  if (message) showGlobalToast({ message, tone: result === "copied" ? "success" : "error" });
}

/** The closing panel every partner page ends on, with the only "Let’s work
 *  together" button: contact comes after the details, never before. */
export function PartnerCta({ title, body, subject }: { title: string; body: string; subject: string }) {
  return (
    <View className="gap-4 rounded-3xl bg-brand-green-dark p-6">
      <View className="gap-1.5">
        <Text className="font-inter-extrabold text-heading-sm tracking-tight text-white">{title}</Text>
        <Text className="font-inter-regular text-body-lg text-white/80">{body}</Text>
      </View>
      <Pressable
        onPress={() => void contactPartners(subject)}
        accessibilityRole="button"
        accessibilityHint="Opens an email to the AnoUlam team"
        className="h-14 flex-row items-center justify-center gap-2.5 rounded-2xl bg-white active:opacity-80"
      >
        <Text className="font-inter-bold text-body-lg text-brand-green-dark">Let’s work together</Text>
        <ArrowRight color={colors.brandGreen.dark} size={20} />
      </Pressable>
      <Text className="text-center font-inter-regular text-small text-white/75">Opens an email to the AnoUlam team</Text>
    </View>
  );
}

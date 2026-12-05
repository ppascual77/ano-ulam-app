import type { ReactNode } from "react";
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { Check, Clock, CookingPot, Heart, HeartPulse, Package, Soup } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { colors } from "@/frontend/constants/theme";
import type { PartnerTypeId } from "../partnerContent";

// Each kind of partner's look: the icon and tile on its "Are you a…?" row,
// its page's header color and chip, and the preview card that shows what it
// could look like in the app. Previews are made-up examples (marked so),
// never real meals' data.

type PartnerTheme = {
  Icon: LucideIcon;
  /** The row's icon tile. */
  tileClass: string;
  iconColor: string;
  /** The page's header background and its chip. */
  heroClass: string;
  chipClass: string;
  preview: ReactNode;
};

/** A preview's meal name, a line under it, and an "Example" tag. */
function PreviewHeader({ name, meta }: { name: string; meta: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-1">
        <Text className="font-inter-extrabold text-subheading text-ink-emphasis">{name}</Text>
        <Text className="mt-0.5 font-inter-regular text-small text-ink-subtle">{meta}</Text>
      </View>
      <View className="rounded-lg bg-tinted-bg px-2 py-1">
        <Text className="font-inter-bold text-small text-primary">Example</Text>
      </View>
    </View>
  );
}

function IngredientLine({ name }: { name: string }) {
  return (
    <View className="flex-row items-center gap-2.5">
      <Check color={colors.primary} size={16} strokeWidth={2.6} />
      <Text className="font-inter-regular text-body text-ink">{name}</Text>
    </View>
  );
}

/** A tinted strip with an icon, a bold line and a line under it. */
function PreviewBanner({ className, icon, title, body, dark = false }: { className: string; icon: ReactNode; title: string; body: string; dark?: boolean }) {
  return (
    <View className={`flex-row items-center gap-3 rounded-2xl px-3.5 py-3 ${className}`}>
      {icon}
      <View className="flex-1">
        <Text className={`font-inter-bold text-body ${dark ? "text-white" : "text-ink-emphasis"}`}>{title}</Text>
        <Text className={`mt-0.5 font-inter-regular text-small ${dark ? "text-white/80" : "text-ink"}`}>{body}</Text>
      </View>
    </View>
  );
}

const FoodBrandPreview = (
  <>
    <PreviewHeader name="Pork Sinigang" meta="5 ingredients · serves 4" />
    <View className="gap-2.5">
      <IngredientLine name="Pork belly" />
      <IngredientLine name="Kangkong" />
      <IngredientLine name="Radish and tomatoes" />
      <View className="-mx-2 flex-row items-center gap-2.5 rounded-xl bg-category-breakfast px-2 py-2.5">
        <Check color={colors.primary} size={16} strokeWidth={2.6} />
        <Text className="flex-1 font-inter-bold text-body text-ink-emphasis">Sinigang mix · [Your Brand]</Text>
        <View className="rounded-md bg-white px-1.5 py-0.5">
          <Text className="font-inter-bold text-sub uppercase text-price-rise">Sponsored</Text>
        </View>
      </View>
      <IngredientLine name="Fish sauce" />
    </View>
  </>
);

const MealPrepPreview = (
  <>
    <PreviewHeader name="Chicken Adobo" meta="45 min · serves 4" />
    <PreviewBanner
      dark
      className="bg-brand-green-dark"
      icon={
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-white/10">
          <Clock color={colors.white} size={20} />
        </View>
      }
      title="No time to cook today?"
      body="Get it ready-made from [Your Kitchen]"
    />
  </>
);

const KitchenPreview = (
  <>
    <PreviewHeader name="Lechon Kawali" meta="Crispy pork belly · serves 4" />
    <View className="flex-row gap-2">
      <View className="h-10 flex-1 items-center justify-center rounded-xl border border-ink-emphasis/10">
        <Text className="font-inter-semibold text-body text-ink-subtle">Stovetop</Text>
      </View>
      <View className="h-10 flex-1 items-center justify-center rounded-xl bg-primary">
        <Text className="font-inter-bold text-body text-white">Air fryer</Text>
      </View>
    </View>
    <PreviewBanner
      className="bg-info-soft"
      icon={<CookingPot color={colors.info} size={22} />}
      title="Made with [Your Brand] air fryer"
      body="Less oil, same crunch"
    />
  </>
);

/** A made-up macro bar (no numbers: it only shows the idea). */
function MacroBar({ label, fill, barClass }: { label: string; fill: `${number}%`; barClass: string }) {
  return (
    <View className="flex-row items-center gap-2.5">
      <Text className="w-14 font-inter-regular text-small text-ink">{label}</Text>
      <View className="h-2 flex-1 overflow-hidden rounded-full bg-mood-bg">
        <View className={`h-2 rounded-full ${barClass}`} style={{ width: fill }} />
      </View>
    </View>
  );
}

const WellnessPreview = (
  <>
    <PreviewHeader name="Ginisang Monggo" meta="Mung bean stew · serves 4" />
    <View className="gap-2">
      <MacroBar label="Protein" fill="62%" barClass="bg-macro-protein" />
      <MacroBar label="Carbs" fill="78%" barClass="bg-macro-carbs" />
      <MacroBar label="Fats" fill="30%" barClass="bg-macro-fats" />
    </View>
    <PreviewBanner
      className="bg-category-fastfood"
      icon={<Heart color={colors.category.fastfoodIcon} size={22} />}
      title="In the high-protein plan by [Your Name]"
      body="Registered nutritionist-dietitian"
    />
  </>
);

export const PARTNER_THEME: Record<PartnerTypeId, PartnerTheme> = {
  "food-brands": {
    Icon: Package,
    tileClass: "bg-category-breakfast",
    iconColor: colors.accent,
    heroClass: "bg-category-breakfast",
    chipClass: "bg-ink-emphasis",
    preview: FoodBrandPreview,
  },
  "meal-prep": {
    Icon: Soup,
    tileClass: "bg-tinted-bg",
    iconColor: colors.primary,
    heroClass: "bg-mood-bg",
    chipClass: "bg-primary",
    preview: MealPrepPreview,
  },
  kitchen: {
    Icon: CookingPot,
    tileClass: "bg-info-soft",
    iconColor: colors.info,
    heroClass: "bg-info-soft",
    chipClass: "bg-ink-emphasis",
    preview: KitchenPreview,
  },
  wellness: {
    Icon: HeartPulse,
    tileClass: "bg-category-fastfood",
    iconColor: colors.category.fastfoodIcon,
    heroClass: "bg-category-fastfood",
    chipClass: "bg-ink-emphasis",
    preview: WellnessPreview,
  },
};

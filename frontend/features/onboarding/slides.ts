import type { LucideIcon } from "lucide-react-native";
import { Wallet, Drumstick, Leaf, Refrigerator, TrendingUp, Brain } from "lucide-react-native";
import type { ChipOption } from "@/frontend/components/ui";

// Five slide shapes so far: "content" (icon/eyebrow/hero/description),
// "preferences" (a title + a checkable options list), "preferenceGroups"
// (a title/subtitle + grouped chip-select sections), "pantryBasics" (the
// pantry's starting basics) and "accountPitch" (the closing signup pitch).
// Each renders via its own component (ContentSlide / PreferencesSlide /
// PreferenceGroupsSlide / PantryBasicsSlide / AccountPitchSlide);
// OnboardingScreen picks which one based on `type`.
// Add a new type here + a new component rather than branching inside an
// existing slide component as slide shapes grow.

export type HeroSegment = {
  text: string;
  color?: "primary" | "accent"; // omit for default ink.emphasis
  breakAfter?: boolean; // force a line break after this segment
};

export type ContentSlideData = {
  id: string;
  type: "content";
  caption: string;
  hero: HeroSegment[];
  /** Wrap key phrases in **double asterisks** to highlight them. */
  description: string;
  image?: number;
  /** The GIF plays only while the slide is on screen (paused when swiped
   *  away), instead of looping from the moment onboarding opens. */
  playOnView?: boolean;
  /** Draws the image bigger than the other slides' (1.25 = 25%), in the same
   *  352x332 space, so the text stays where it is on every slide. */
  imageScale?: number;
  /** A text link under the description that opens an explainer sheet. */
  link?: "numbers";
};

export type PreferenceOption = {
  id: string;
  label: string;
  icon: LucideIcon;
  defaultSelected?: boolean;
};

export type PreferencesSlideData = {
  id: string;
  type: "preferences";
  title: string;
  image?: number;
  options: PreferenceOption[];
};

export type PreferenceGroup = {
  id: string;
  title: string;
  mode: "single" | "multi";
  options: ChipOption[];
};

export type PreferenceGroupsSlideData = {
  id: string;
  type: "preferenceGroups";
  title: string;
  /** Wrap key phrases in **double asterisks** to highlight them. */
  subtitle: string;
  note: string;
  image?: number;
  groups: PreferenceGroup[];
};

export type PantryBasicsSlideData = {
  id: string;
  type: "pantryBasics";
  title: string;
  /** Wrap key phrases in **double asterisks** to highlight them. */
  subtitle: string;
  /** Basics (PANTRY_STAPLES labels) that start unticked: less common ones. */
  unticked: string[];
};

export type AccountPitchSlideData = {
  id: string;
  type: "accountPitch";
  hero: HeroSegment[];
  /** Wrap key phrases in **double asterisks** to highlight them. */
  subtitle: string;
  benefits: string[];
  image?: number;
};

export type OnboardingSlideData =
  | ContentSlideData
  | PreferencesSlideData
  | PreferenceGroupsSlideData
  | PantryBasicsSlideData
  | AccountPitchSlideData;

export const onboardingSlides: OnboardingSlideData[] = [
  {
    id: "1",
    type: "content",
    caption: "Find Filipino meals",
    hero: [
      { text: "Discover", color: "primary", breakAfter: true },
      { text: "what to ", breakAfter: true },
      { text: "cook" },
    ],
    description:
      "Get an idea on what to cook based on your **budget, preferences and nutrition goals**. Recipes are gathered from **publicly shared Filipino cooking**.",
    image: require("@/assets/onboarding/slide-1.gif"),
  },
  {
    id: "scan-ref",
    type: "content",
    caption: "Cook from your ref",
    hero: [
      { text: "Scan", color: "primary", breakAfter: true },
      { text: "your ref" },
    ],
    description:
      "Take a photo of your open ref. We'll list **what's inside**, then show you **meals you can cook with it**. Your **first scan is free**.",
    image: require("@/assets/onboarding/slide-scan.gif"),
  },
  {
    id: "2",
    type: "content",
    caption: "Make every peso count",
    hero: [
      { text: "Shop", color: "primary", breakAfter: true },
      { text: "Smarter" },
    ],
    description:
      "Keep an eye on ingredient prices with **Price Watch**, using the **Department of Agriculture's daily market prices**, so you can spot what's affordable before you shop.",
    image: require("@/assets/onboarding/slide-2.gif"),
  },
  {
    id: "3",
    type: "content",
    caption: "How meal prices work",
    hero: [
      { text: "Priced by", color: "primary", breakAfter: true },
      { text: "what you use" },
    ],
    description:
      "Meal costs only count **the amount of each ingredient the recipe uses**. If a meal uses 2 tbsp from a ₱120 liter of cooking oil, it counts as **about ₱4**, based on local market prices. You'll still buy the full bottle at the store, but it lasts for many meals.",
    image: require("@/assets/onboarding/slide-7.gif"),
  },
  {
    id: "4",
    type: "content",
    caption: "From cravings to grocery",
    hero: [
      { text: "Plan ", color: "primary" },
      { text: "your", breakAfter: true },
      { text: "meals" },
    ],
    description:
      "**Balance your macros** and see **what you need to buy**, all in one place. Nutrition is based on **official food databases** whenever available.",
    image: require("@/assets/onboarding/slide-3.gif"),
    link: "numbers",
  },
  {
    id: "cook-mode",
    type: "content",
    caption: "Hands-free cooking",
    hero: [
      { text: "Cook", color: "primary", breakAfter: true },
      { text: "along" },
    ],
    description:
      "Each step is **read aloud** as you go, and **step timers** keep counting on your **lock screen**, even when you leave the app.",
    image: require("@/assets/onboarding/slide-8-2.gif"),
    playOnView: true,
    imageScale: 1,
  },
  {
    id: "5",
    type: "preferences",
    title: "What matters to you?",
    image: require("@/assets/onboarding/preferences.gif"),
    options: [
      // Nothing preselected: the picks should be the user's own.
      { id: "save-money", label: "Save money", icon: Wallet },
      { id: "protein", label: "Eat more protein", icon: Drumstick },
      { id: "healthier", label: "Eat healthier", icon: Leaf },
      { id: "use-what-i-have", label: "Use what I already have", icon: Refrigerator },
      { id: "track-macros", label: "Track macros", icon: TrendingUp },
      { id: "decision-fatigue", label: "Reduce decision fatigue", icon: Brain },
    ],
  },
  {
    id: "6",
    type: "preferenceGroups",
    title: "Preferences",
    subtitle: "Tell us a bit about how you eat. This is **optional**, and you can **change it anytime**.",
    image: require("@/assets/onboarding/preferences-icon.gif"),
    note: "Your preferences are saved automatically. Update them anytime in Profile settings.",
    groups: [
      {
        id: "dietary-focus",
        title: "Dietary focus",
        mode: "single",
        // No "None" chip in either group: nothing selected means none.
        options: [
          { id: "vegetarian", label: "Vegetarian" },
          { id: "vegan", label: "Vegan" },
          { id: "pescatarian", label: "Pescatarian" },
          { id: "keto", label: "Keto" },
          { id: "paleo", label: "Paleo" },
        ],
      },
      {
        id: "allergens",
        title: "Allergens",
        mode: "multi",
        options: [
          { id: "nuts", label: "Nuts" },
          { id: "gluten", label: "Gluten" },
          { id: "dairy", label: "Dairy" },
          { id: "shellfish", label: "Shellfish" },
          { id: "soy", label: "Soy" },
          { id: "coconut", label: "Coconut" },
          { id: "sesame", label: "Sesame" },
        ],
      },
    ],
  },
  {
    id: "7",
    type: "pantryBasics",
    title: "In your kitchen",
    subtitle: "We ticked the **usual basics**. Untick what you're **out of**, so we don't ask you to buy what you already have.",
    unticked: ["Oyster sauce"],
  },
  {
    id: "9",
    type: "accountPitch",
    hero: [
      { text: "Make " },
      { text: "Ano", color: "primary" },
      { text: "Ulam", color: "accent" },
      { text: " yours" },
    ],
    subtitle: "Create a **free account** for the full AnoUlam experience.",
    benefits: [
      "Save your favorite meals",
      "Track your pantry and grocery list",
      "Set your preferences",
      "Keep your meal plan",
    ],
    image: require("@/assets/onboarding/slide-6.gif"),
  },
];

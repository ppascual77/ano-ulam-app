// Source of truth for brand values used outside className (StatusBar, icons,
// splash screen, chart libs). Tailwind classes stay in tailwind.config.js —
// keep the hex values below in sync with it when the palette changes.

export const colors = {
  primary: "#286046", // main CTA green
  accent: "#E36B17", // orange accent
  ink: {
    subtle: "#666666",
    normal: "#444444",
    emphasis: "#2B3437",
    // Input placeholders (placeholderTextColor), lighter than typed text.
    placeholder: "#9CA3AF",
  },
  white: "#FFFFFF",
  black: "#000000",
  // Web app (ano-ulam-reference) values for the Discover port — keep in
  // sync with tailwind.config.js's brand-green/brand-orange/verified/web-ink.
  brandGreen: { DEFAULT: "#006D4D", dark: "#18402F" },
  brandOrange: "#F88927",
  verified: "#1D9BF0",
  webInk: { DEFAULT: "#1F2937", soft: "#374151", body: "#4B5563", muted: "#9CA3AF", faint: "#D1D5DB" },
  info: "#3B82F6",
  webDivider: "#F3F4F6",
  avatar: {
    // Generated-avatar fallback palette only (see components/ui/Avatar.tsx).
    sage: "#89B6A1",
    navy: "#294E61",
  },
  category: {
    // Badge-icon colors for the Home Categories section.
    dinnerIcon: "#F4A188",
    fastfoodIcon: "#DF6969",
    // The selected category's highlight fill, animated between categories
    // (so it needs raw values). Same as tailwind.config.js's colors.category.
    breakfast: "#FEF1E6",
    lunch: "#EEEFE2",
    dinner: "#FDEFE0",
    fastfood: "#FCEBE1",
  },
  // tailwind.config.js's tinted-bg, for animated fills (Price Watch's
  // category highlight).
  priceRise: "#B8431D", // tailwind price-rise: Price Watch's "went up" board
  // Same as tailwind.config.js's festive: "Handa for the Holidays" decor
  // (SVG fills take raw values).
  festive: { red: "#B3261E", redDeep: "#7A1712", gold: "#E8B14A", cream: "#FBF4E8" },
  // Same as tailwind.config.js's macro-eats: Macro Eats Manila's sponsored
  // card (its gradient takes raw values).
  macroEats: { DEFAULT: "#3A1519", mid: "#1E0C0E", deep: "#140A0B", gold: "#D4B46A", cream: "#F1E2BC" },
  tintedBg: "#DFF3E3",
  like: "#EF4444",
  // The composer's STK (sticker) pill: its gradient ring and letters.
  rainbow: ["#EF4444", "#F59E0B", "#16A34A", "#3B82F6", "#8B5CF6"],
  // Same as tailwind.config.js's trend (icons take a color prop, not a class).
  trend: { down: "#16A34A", up: "#EF4444", flat: "#EAB308" },
  macro: {
    // Per-macro accent colors (DonutChart stroke colors, MacroBreakdown).
    protein: "#006D4D",
    carbs: "#FB923C",
    fats: "#F46767",
  },
  notice: {
    // Amber info/disclaimer banners (bg/border/text are Tailwind-only, see
    // tailwind.config.js's colors.notice).
    icon: "#F59E0B",
  },
  // The green headers' SVG fills. Same as tailwind.config.js's home.
  home: {
    top: "#2A4931",
    pale: "#CAD4BA",
    name: "#CFE5CA",
  },
  tag: {
    // SurpriseTag's paper fill (an SVG fill, so it can't take a className).
    // Same value as tailwind.config.js's tag.bg.
    bg: "#F2EDE1",
  },
} as const;

export const fonts = {
  light: "Inter_300Light",
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  extrabold: "Inter_800ExtraBold",
} as const;

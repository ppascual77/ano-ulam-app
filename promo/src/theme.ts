// Brand values, copied from the app's tailwind.config.js (keep in step by hand).
export const COLORS = {
  primary: "#286046", // main CTA green
  accent: "#E36B17", // orange accent
  inkEmphasis: "#2B3437",
  inkSubtle: "#666666",
  verified: "#1D9BF0", // verified (tailwind.config.js): the app's verified badge blue
  glow: "#5BE38A", // promo only: a bright green that reads on dark tiles (the brand green is too dark there)
  // macro.* in tailwind.config.js (MacroBreakdown's colours)
  protein: "#006D4D",
  carbs: "#FB923C",
  fats: "#F46767",
  brandGreenDark: "#18402F", // brand-green.dark: the budget scene's background
  background: "#F3F4F6", // web-divider: a soft neutral stage
  white: "#FFFFFF",
};

export const FPS = 60;
export const WIDTH = 1080;
export const HEIGHT = 1920;

// Spring presets (see the motion notes in README.md).
export const SPRINGS = {
  bouncy: { stiffness: 170, damping: 12, mass: 1 }, // one clear overshoot
  morph: { stiffness: 120, damping: 16, mass: 1 }, // settles with a small overshoot
  squash: { stiffness: 260, damping: 11, mass: 1 }, // quick jelly recovery on impact
};

// The search bar beat 1 ends on and beat 2 starts from.
// Sized for a phone held upright in a Reel: big enough to read, inside the safe zone
// (x 60-1020 clear of nothing important; caption area below y ~1500).
export const BAR = { w: 900, h: 180 };
export const BUTTON = 132;
export const QUESTION_SIZE = 54; // px, the typed question
export const QUESTION = "Pork adobo for dinner?";

// The whole reel's content is drawn at this scale (the frame stays 1080×1920).
export const PROMO_SCALE = 0.85;

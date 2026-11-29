// Brand values, copied from the app's tailwind.config.js (keep in step by hand).
export const COLORS = {
  primary: "#286046", // main CTA green
  accent: "#E36B17", // orange accent
  inkEmphasis: "#2B3437",
  inkSubtle: "#666666",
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
export const BAR = { w: 900, h: 150 };
export const BUTTON = 110;
export const QUESTION = "Pork adobo for dinner?";

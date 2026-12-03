// The cook timer's Live Activity: lock screen and Dynamic Island
// (docs/live-activity-plan.md). Made into a widget extension at prebuild by
// @bacons/apple-targets; the app starts and updates it through the local
// live-timer module (modules/live-timer). Colors follow constants/theme.ts.
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: "widget",
  name: "CookTimerWidget",
  displayName: "AnoUlam timers",
  // Live Activities with ActivityContent / stale dates need iOS 16.2.
  deploymentTarget: "16.2",
  frameworks: ["SwiftUI", "WidgetKit", "ActivityKit"],
  colors: {
    $accent: "#286046",
    $widgetBackground: "#FFFFFF",
    brandGreen: "#286046",
    brandOrange: "#E36B17",
    inkEmphasis: "#2B3437",
    inkSubtle: "#666666",
    tintedBg: "#DFF3E3",
  },
  images: {
    logo: "./logo.png",
  },
};

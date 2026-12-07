import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { useEffect, useState } from "react";
import { continueRender, delayRender } from "remotion";

// Holds the render until Inter is ready, so no frame shows a fallback font.
export function useInterFont() {
  const [handle] = useState(() => delayRender("Loading Inter"));
  useEffect(() => {
    Promise.all(["500", "600", "700"].map((w) => document.fonts.load(`${w} 46px "Inter"`))).then(() =>
      continueRender(handle),
    );
  }, [handle]);
}

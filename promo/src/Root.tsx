import { Composition } from "remotion";
import { Beat1 } from "./Beat1";
import { FPS, HEIGHT, WIDTH } from "./theme";

export const Root = () => (
  <Composition
    id="Beat1"
    component={Beat1}
    durationInFrames={Math.round(3.6 * FPS)}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
  />
);

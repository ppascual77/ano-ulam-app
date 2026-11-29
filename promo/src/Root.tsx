import { Composition, Series } from "remotion";
import { Beat1, TAP_AT } from "./Beat1";
import { Beat2, BEAT2_FRAMES, CUT_AFTER_TAP } from "./Beat2";
import { Outro, OUTRO_FRAMES } from "./Outro";
import { FPS, HEIGHT, WIDTH } from "./theme";

const BEAT1_IN_PROMO = TAP_AT + CUT_AFTER_TAP; // beat 2 takes over mid-release of the tap

const Promo = () => (
  <Series>
    <Series.Sequence durationInFrames={BEAT1_IN_PROMO}>
      <Beat1 />
    </Series.Sequence>
    <Series.Sequence durationInFrames={BEAT2_FRAMES}>
      <Beat2 />
    </Series.Sequence>
    <Series.Sequence durationInFrames={OUTRO_FRAMES}>
      <Outro />
    </Series.Sequence>
  </Series>
);

const video = { fps: FPS, width: WIDTH, height: HEIGHT };

export const Root = () => (
  <>
    <Composition id="Promo" component={Promo} durationInFrames={BEAT1_IN_PROMO + BEAT2_FRAMES + OUTRO_FRAMES} {...video} />
    <Composition id="Beat1" component={Beat1} durationInFrames={Math.round(3.6 * FPS)} {...video} />
    <Composition id="Beat2" component={Beat2} durationInFrames={BEAT2_FRAMES} {...video} />
    <Composition id="Outro" component={Outro} durationInFrames={OUTRO_FRAMES} {...video} />
  </>
);

import { Audio, Sequence, staticFile } from "remotion";

// Sound effects (public/sfx, made by scripts/make-sfx.py): crisp pops, taps and clunks only.
export type Sfx = "pop-lo" | "pop" | "pop-hi" | "tap" | "tap-soft" | "clunk" | "key" | "flap";
export type Cue = { at: number; sfx: Sfx; vol?: number };

export function SfxTrack({ cues }: { cues: Cue[] }) {
  return (
    <>
      {cues.map((c, i) => (
        <Sequence key={i} from={Math.round(c.at)} durationInFrames={30} layout="none">
          <Audio src={staticFile(`sfx/${c.sfx}.wav`)} volume={c.vol ?? 1} />
        </Sequence>
      ))}
    </>
  );
}

// The last digit of the app's split-flap price settles this many frames after it starts.
export const rollEnd = (at: number, digits: number) => at + (digits - 1) * 4 + 54;

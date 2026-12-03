import { useEffect, useRef } from "react";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";

// Cook mode's spoken timer cues, in the step narration's voice. Fixed lines,
// bundled with the app (assets/sounds/voice, made by
// generate-timer-voice.mjs), so every meal has them without a server call.
// One at a time: a cue said while another plays waits its turn.
export type TimerCue = "start" | "timesUp" | "nextSoon" | "startNext" | "check";

const CLIPS: Record<TimerCue, number> = {
  start: require("@/assets/sounds/voice/timer-start.wav"),
  timesUp: require("@/assets/sounds/voice/timer-times-up.wav"),
  nextSoon: require("@/assets/sounds/voice/timer-next-soon.wav"),
  startNext: require("@/assets/sounds/voice/timer-start-next.wav"),
  check: require("@/assets/sounds/voice/timer-check.wav"),
};

// A clip that never reports its end still lets the next one through.
const GIVE_UP_MS = 6000;

/** `enabled`: the speaker is on (the cues follow it, like the narration).
 *  `say(cue, delayMs)` queues a cue, after `delayMs` (e.g. once the chime
 *  has rung). */
export function useTimerVoice(enabled: boolean) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const queue = useRef<TimerCue[]>([]);
  const busy = useRef(false);
  const giveUp = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const playNext = () => {
    if (giveUp.current) clearTimeout(giveUp.current);
    const next = queue.current.shift();
    if (!next || !enabledRef.current) {
      busy.current = false;
      queue.current = [];
      return;
    }
    busy.current = true;
    try {
      player.replace(CLIPS[next]);
      player.play();
    } catch {
      busy.current = false;
      return;
    }
    giveUp.current = setTimeout(playNext, GIVE_UP_MS);
  };

  const ended = status.didJustFinish || (!status.playing && status.duration > 0 && status.currentTime >= status.duration - 0.15);
  useEffect(() => {
    if (busy.current && ended) playNext();
  }, [ended]);

  // Speaker off: quiet at once, nothing left waiting.
  useEffect(() => {
    if (enabled) return;
    queue.current = [];
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
    if (busy.current) {
      busy.current = false;
      try {
        player.pause();
      } catch {
        // already released
      }
    }
  }, [enabled]);

  useEffect(
    () => () => {
      for (const t of timers.current) clearTimeout(t);
      if (giveUp.current) clearTimeout(giveUp.current);
    },
    [],
  );

  const say = (cue: TimerCue, delayMs = 0) => {
    if (!enabledRef.current) return;
    const go = () => {
      queue.current.push(cue);
      if (!busy.current) playNext();
    };
    if (delayMs <= 0) return go();
    timers.current.push(setTimeout(go, delayMs));
  };

  return say;
}

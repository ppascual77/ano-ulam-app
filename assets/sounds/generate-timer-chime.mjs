// Generates timer-chime.wav: cook mode's "time's up", a bright two-note bell
// (G6 then C7) rung twice, clear enough to hear over a sizzling pan but
// short and friendly, not an alarm. Played when a step timer finishes
// while its cook mode is open (useTimerChime).
// Re-run after tweaking:  node assets/sounds/generate-timer-chime.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SR = 44100;
const LENGTH_S = 1.8;
// [start (s), pitch (Hz), loudness]
const NOTES = [
  [0, 1568, 0.8],
  [0.16, 2093, 1],
  [0.62, 1568, 0.7],
  [0.78, 2093, 0.9],
];
const TAU = Math.PI * 2;
const N = Math.ceil(LENGTH_S * SR);
const out = new Float32Array(N);

// A small bell: the fundamental with a medium decay, plus the inharmonic
// partials a struck bell has (2.76x, 5.4x), dying away faster.
for (const [at, f, gain] of NOTES) {
  const start = Math.round(at * SR);
  for (let s = 0; start + s < N; s++) {
    const t = s / SR;
    const tone =
      Math.sin(TAU * f * t) * Math.exp(-t * 4.5) +
      0.35 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 11) +
      0.15 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 25);
    out[start + s] += tone * Math.min(1, s / 40) * gain;
  }
}

let peak = 0;
for (const v of out) peak = Math.max(peak, Math.abs(v));
const fadeS = 0.35;
const buf = Buffer.alloc(44 + N * 2);
buf.write("RIFF", 0);
buf.writeUInt32LE(36 + N * 2, 4);
buf.write("WAVE", 8);
buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 2, 28);
buf.writeUInt16LE(2, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) {
  const left = (N - i) / SR;
  const fade = left >= fadeS ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * left) / fadeS);
  buf.writeInt16LE(Math.round((out[i] / peak) * 0.89 * fade * 32767), 44 + i * 2);
}
const dest = join(dirname(fileURLToPath(import.meta.url)), "timer-chime.wav");
writeFileSync(dest, buf);
console.log(`wrote ${dest}: ${LENGTH_S}s two-note bell, twice`);

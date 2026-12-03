// Generates cook mode's spoken timer cues (assets/sounds/voice/*.wav) in the
// step narration's voice: Google Chirp 3 HD Charon at 0.95 speed, the same
// as the narrate-meal edge function. Played by useTimerVoice.
//
// Needs the Google Cloud Text-to-Speech API key (the one set as the
// GOOGLE_TTS_API_KEY Supabase secret; Google Cloud console > APIs &
// Services > Credentials). Run once, and again after changing a line:
//   GOOGLE_TTS_API_KEY=... node assets/sounds/generate-timer-voice.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KEY = process.env.GOOGLE_TTS_API_KEY;
if (!KEY) {
  console.error("Set GOOGLE_TTS_API_KEY first (see the top of this file).");
  process.exit(1);
}

const VOICE = process.env.TTS_VOICE ?? "en-US-Chirp3-HD-Charon";
const SPEAKING_RATE = Number(process.env.TTS_SPEAKING_RATE ?? "0.95");

// file name -> what's said. Keep in step with useTimerVoice's CLIPS.
const LINES = {
  "timer-start": "Starting your timer. I'll tell you when it's done.",
  "timer-times-up": "Time's up.",
  "timer-next-soon": "Next timer starts in five seconds.",
  "timer-start-next": "Starting the next timer.",
  "timer-check": "Take a look. Is it done?",
};

const out = join(dirname(fileURLToPath(import.meta.url)), "voice");
mkdirSync(out, { recursive: true });

for (const [name, text] of Object.entries(LINES)) {
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: VOICE.split("-").slice(0, 2).join("-"), name: VOICE },
      // LINEAR16 comes back as a complete WAV file.
      audioConfig: { audioEncoding: "LINEAR16", speakingRate: SPEAKING_RATE, sampleRateHertz: 24000 },
    }),
  });
  if (!res.ok) {
    console.error(`${name}: Google TTS ${res.status} ${(await res.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const { audioContent } = await res.json();
  writeFileSync(join(out, `${name}.wav`), Buffer.from(audioContent, "base64"));
  console.log(`wrote voice/${name}.wav  "${text}"`);
}

"""Synthesises the promo's sound effects into public/sfx/*.wav.

Crisp and solid on purpose: short transients with a low "body" under them, gently
low-passed, no airy or shimmery tails. Run: python3 scripts/make-sfx.py
"""
import wave
from pathlib import Path

import numpy as np

SR = 48000
OUT = Path(__file__).resolve().parent.parent / "public" / "sfx"
rng = np.random.default_rng(7)


def t(dur):
    return np.arange(int(SR * dur)) / SR


def lowpass(x, cutoff):
    # one-pole low-pass, run twice for a gentler slope
    a = np.exp(-2 * np.pi * cutoff / SR)
    for _ in range(2):
        y = np.empty_like(x)
        prev = 0.0
        for i, v in enumerate(x):
            prev = (1 - a) * v + a * prev
            y[i] = prev
        x = y
    return x


def env(n, attack, decay):
    tt = np.arange(n) / SR
    e = np.exp(-tt / decay)
    a = int(SR * attack)
    if a > 0:
        e[:a] *= np.linspace(0, 1, a)
    return e


def sweep(f0, f1, dur, curve=18.0):
    tt = t(dur)
    f = f1 + (f0 - f1) * np.exp(-tt * curve)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def pop(f0, f1, dur=0.11):
    n = int(SR * dur)
    tone = sweep(f0, f1, dur) * env(n, 0.002, dur / 4.5)
    body = np.sin(2 * np.pi * 120 * t(dur)) * env(n, 0.001, 0.025) * 0.5
    click = lowpass(rng.standard_normal(n), 2500) * env(n, 0.0, 0.003) * 0.6
    return lowpass(tone + body + click, 5000)


def tap(f=220, dur=0.07):
    n = int(SR * dur)
    body = np.sin(2 * np.pi * f * t(dur)) * env(n, 0.0005, 0.018)
    knock = np.sin(2 * np.pi * f * 3.1 * t(dur)) * env(n, 0.0, 0.006) * 0.4
    click = lowpass(rng.standard_normal(n), 3000) * env(n, 0.0, 0.002) * 0.9
    return lowpass(body + knock + click, 6000)


def clunk(dur=0.28):
    n = int(SR * dur)
    low = sweep(95, 70, dur, 8) * env(n, 0.001, 0.09)
    mid = np.sin(2 * np.pi * 138 * t(dur)) * env(n, 0.001, 0.06) * 0.6
    knock = np.sin(2 * np.pi * 420 * t(dur)) * env(n, 0.0, 0.018) * 0.5
    thud = lowpass(rng.standard_normal(n), 900) * env(n, 0.0, 0.012) * 1.4
    return lowpass(low + mid + knock + thud, 3500)


def key(dur=0.04):
    n = int(SR * dur)
    body = np.sin(2 * np.pi * 300 * t(dur)) * env(n, 0.0003, 0.008)
    click = lowpass(rng.standard_normal(n), 2800) * env(n, 0.0, 0.0015) * 0.8
    return lowpass(body + click, 6000)


def flap(dur=0.05):
    n = int(SR * dur)
    clack = lowpass(rng.standard_normal(n), 1800) * env(n, 0.0, 0.006)
    body = np.sin(2 * np.pi * 250 * t(dur)) * env(n, 0.0003, 0.012) * 0.8
    return lowpass(clack + body, 5000)


def save(name, x, peak_db=-3.0):
    x = x / (np.max(np.abs(x)) + 1e-9) * (10 ** (peak_db / 20))
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    save("pop-lo", pop(480, 150, 0.13))
    save("pop", pop(680, 210, 0.11))
    save("pop-hi", pop(940, 300, 0.09))
    save("tap", tap(230))
    save("tap-soft", tap(180), peak_db=-6)
    save("clunk", clunk())
    save("key", key(), peak_db=-8)
    save("flap", flap(), peak_db=-6)
    print("wrote", sorted(p.name for p in OUT.glob("*.wav")))

#!/usr/bin/env python3
"""
Monster Clinic audio generator.

Writes soft chiptune SFX and two music loops to public/assets/audio/{sfx,music}
as .ogg and .mp3. Everything is synthesised here (pulse, triangle, noise), so
all audio is original.

Comfort rules this script follows (see .kiro/steering/art-and-audio.md):
  - Round, low-to-mid pitches. No piercing highs, no harsh noise, no loud clicks.
  - Short SFX (< 1 s), 5 ms fades, peaks at -3 dBFS. Relative loudness is set in
    src/audio/manifest.ts, so frequent sounds (click, typing) stay quiet.
  - Music loops are whole bars; echoes wrap around so the loop point is clean.

Requires: pip install numpy soundfile lameenc
Usage:    python3 tools/gen_audio.py public/assets/audio
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np

SR = 44100
PEAK = 10 ** (-3 / 20)  # -3 dBFS
RNG = np.random.default_rng(7)  # fixed seed: the output is reproducible


# ---------------------------------------------------------------- voices ----
def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def tt(dur: float) -> np.ndarray:
    return np.arange(int(dur * SR)) / SR


def phase(freq: np.ndarray | float, n: int) -> np.ndarray:
    f = np.full(n, freq, dtype=float) if np.isscalar(freq) else np.asarray(freq, dtype=float)
    return np.cumsum(f) / SR


def pulse(freq, n: int, duty: float = 0.25) -> np.ndarray:
    return np.where(phase(freq, n) % 1.0 < duty, 1.0, -1.0)


def tri(freq, n: int) -> np.ndarray:
    return 2.0 * np.abs(2.0 * (phase(freq, n) % 1.0) - 1.0) - 1.0


def noise(n: int) -> np.ndarray:
    return RNG.uniform(-1, 1, n)


def lowpass(x: np.ndarray, k: int) -> np.ndarray:
    """Moving-average low-pass: k samples. Softens the buzzy edges of pulse waves."""
    if k <= 1:
        return x
    return np.convolve(x, np.ones(k) / k, mode="same")


def decay(n: int, tau: float, attack: float = 0.003) -> np.ndarray:
    t = np.arange(n) / SR
    return np.minimum(1.0, t / max(attack, 1e-4)) * np.exp(-t / tau)


def window(n: int) -> np.ndarray:
    """Smooth rise and fall (sine window)."""
    return np.sin(np.linspace(0, np.pi, n))


def fade(x: np.ndarray, ms: float = 5.0) -> np.ndarray:
    k = min(int(SR * ms / 1000), len(x) // 2)
    if k > 0:
        ramp = np.linspace(0, 1, k)
        x = x.copy()
        x[:k] *= ramp
        x[-k:] *= ramp[::-1]
    return x


def place(buf: np.ndarray, x: np.ndarray, at: float, amp: float = 1.0) -> None:
    i = int(at * SR)
    j = min(len(buf), i + len(x))
    if i < len(buf):
        buf[i:j] += x[: j - i] * amp


def blank(dur: float) -> np.ndarray:
    return np.zeros(int(dur * SR))


def sweep(f0: float, f1: float, n: int) -> np.ndarray:
    return np.linspace(f0, f1, n)


# ---------------------------------------------------------------- notes -----
def pluck(freq: float, dur: float, kind: str = "tri", tau: float = 0.1, duty: float = 0.25, soft: int = 1) -> np.ndarray:
    n = int(dur * SR)
    w = tri(freq, n) if kind == "tri" else pulse(freq, n, duty)
    return lowpass(w, soft) * decay(n, tau)


def thump(f0: float, f1: float, dur: float, tau: float) -> np.ndarray:
    """A low 'bonk'. Starts at f0 and falls to f1. Kept above 60 Hz so small speakers play it."""
    n = int(dur * SR)
    f = f1 + (f0 - f1) * np.exp(-np.arange(n) / SR / (tau * 0.5))
    return tri(f, n) * decay(n, tau, 0.002)


def soft_noise(dur: float, tau: float, k: int) -> np.ndarray:
    n = int(dur * SR)
    return lowpass(noise(n), k) * decay(n, tau, 0.002)


# ------------------------------------------------------------------ sfx -----
def sfx_ui_click() -> np.ndarray:
    n = int(0.06 * SR)
    return tri(sweep(700, 520, n), n) * decay(n, 0.016)


def sfx_tool_select() -> np.ndarray:
    b = blank(0.14)
    place(b, thump(220, 150, 0.07, 0.03), 0.0, 0.9)
    place(b, soft_noise(0.04, 0.01, 18), 0.0, 0.5)
    place(b, pluck(880, 0.08, "tri", 0.025), 0.05, 0.45)
    return b


def sfx_dialog_blip() -> np.ndarray:
    n = int(0.04 * SR)
    return tri(330, n) * decay(n, 0.013)


def sfx_clue() -> np.ndarray:
    """Little 'bloop, ding-ding': the reward for finding something."""
    b = blank(0.5)
    n = int(0.08 * SR)
    place(b, tri(sweep(380, 760, n), n) * decay(n, 0.05), 0.0, 0.8)
    place(b, pluck(1175, 0.3, "pulse", 0.09, 0.25, 4), 0.08, 0.55)
    place(b, pluck(1568, 0.25, "pulse", 0.07, 0.25, 4), 0.15, 0.4)
    return b


def sfx_heartbeat() -> np.ndarray:
    """One 'lub-dub'. The manager plays it faster or slower with `rate`."""
    b = blank(0.36)
    place(b, thump(125, 80, 0.15, 0.045), 0.0, 1.0)
    place(b, thump(110, 72, 0.14, 0.04), 0.17, 0.75)
    return b


def sfx_string() -> np.ndarray:
    """Pin 'tick', then a rubber-band twang."""
    b = blank(0.24)
    place(b, soft_noise(0.02, 0.005, 6), 0.0, 0.5)
    n = int(0.2 * SR)
    t = np.arange(n) / SR
    f = 420 * (1 - 0.18 * (1 - np.exp(-t / 0.05))) * (1 + 0.03 * np.sin(2 * np.pi * 22 * t))
    place(b, lowpass(pulse(f, n, 0.5), 5) * decay(n, 0.06), 0.012, 0.7)
    return b


def sfx_stamp() -> np.ndarray:
    b = blank(0.3)
    place(b, thump(150, 62, 0.22, 0.07), 0.0, 1.0)
    place(b, soft_noise(0.08, 0.025, 28), 0.0, 0.5)
    return b


def sfx_cure() -> np.ndarray:
    """Happy 'pa-ra-ra-PAA'."""
    b = blank(0.95)
    for i, m in enumerate((72, 76, 79)):
        place(b, pluck(midi(m), 0.14, "pulse", 0.08, 0.25, 4), 0.1 * i, 0.6)
    place(b, pluck(midi(84), 0.6, "pulse", 0.22, 0.25, 4), 0.3, 0.65)
    place(b, pluck(midi(72), 0.6, "tri", 0.25), 0.3, 0.7)
    place(b, pluck(midi(88), 0.3, "tri", 0.1), 0.42, 0.25)
    return b


def sfx_worse() -> np.ndarray:
    """A gentle 'wah, wah, wah, waaah'. Funny, not sad."""
    b = blank(1.0)
    notes = [(196.0, 0.0, 0.2), (185.0, 0.22, 0.2), (175.0, 0.44, 0.2)]
    for f, at, d in notes:
        n = int(d * SR)
        w = lowpass(pulse(f, n, 0.5), 9) * np.minimum(1, np.arange(n) / (0.02 * SR)) * np.exp(-np.arange(n) / SR / 0.25)
        place(b, w, at, 0.7)
    n = int(0.38 * SR)
    t = np.arange(n) / SR
    f = sweep(165, 135, n) * (1 + 0.035 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.15))
    w = lowpass(pulse(f, n, 0.5), 9) * np.minimum(1, t / 0.02) * np.exp(-t / 0.3)
    place(b, w, 0.66, 0.75)
    return b


def sfx_wrong() -> np.ndarray:
    """A soft 'uh-oh' for a wrong map answer."""
    b = blank(0.34)
    place(b, pluck(330, 0.12, "tri", 0.07), 0.0, 0.8)
    place(b, pluck(247, 0.2, "tri", 0.1), 0.13, 0.8)
    return b


def sfx_arrive() -> np.ndarray:
    """Door bell: ding, dong."""
    b = blank(0.95)
    for f, at in ((659.0, 0.0), (523.0, 0.3)):
        place(b, pluck(f, 0.6, "tri", 0.2), at, 0.7)
        place(b, pluck(f * 2.76, 0.3, "tri", 0.07), at, 0.12)
    return b


def sfx_xray() -> np.ndarray:
    """Soft scanner sweep with a flutter."""
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    w = lowpass(pulse(sweep(180, 520, n), n, 0.125), 6) * (0.75 + 0.25 * np.sin(2 * np.pi * 16 * t))
    return w * window(n)


def sfx_beep() -> np.ndarray:
    """Digital thermometer: two short soft beeps."""
    b = blank(0.26)
    n = int(0.08 * SR)
    beep = lowpass(pulse(1175, n, 0.25), 4) * np.minimum(1, np.arange(n) / (0.006 * SR))
    place(b, fade(beep, 8), 0.0, 0.7)
    place(b, fade(beep, 8), 0.14, 0.7)
    return b


def sfx_thermo_tick() -> np.ndarray:
    n = int(0.03 * SR)
    return tri(620, n) * decay(n, 0.009)


def sfx_focus() -> np.ndarray:
    """Microscope whirr that settles with a click."""
    b = blank(0.5)
    n = int(0.38 * SR)
    t = np.arange(n) / SR
    f = sweep(210, 330, n) * (1 + 0.06 * np.sin(2 * np.pi * 11 * t))
    place(b, lowpass(pulse(f, n, 0.25), 7) * window(n), 0.0, 0.6)
    place(b, pluck(880, 0.08, "tri", 0.02), 0.39, 0.5)
    return b


def sfx_paper() -> np.ndarray:
    """A letter sliding over a desk."""
    n = int(0.3 * SR)
    return lowpass(noise(n), 7) * window(n) ** 2


SFX = {
    "sfx-ui-click": sfx_ui_click,
    "sfx-tool-select": sfx_tool_select,
    "sfx-dialog-blip": sfx_dialog_blip,
    "sfx-clue": sfx_clue,
    "sfx-heartbeat": sfx_heartbeat,
    "sfx-string": sfx_string,
    "sfx-stamp": sfx_stamp,
    "sfx-cure": sfx_cure,
    "sfx-worse": sfx_worse,
    "sfx-wrong": sfx_wrong,
    "sfx-arrive": sfx_arrive,
    "sfx-xray": sfx_xray,
    "sfx-beep": sfx_beep,
    "sfx-thermo-tick": sfx_thermo_tick,
    "sfx-focus": sfx_focus,
    "sfx-paper": sfx_paper,
}


# ---------------------------------------------------------------- music -----
def echo(x: np.ndarray, delay_s: float, feedback: float, taps: int = 3) -> np.ndarray:
    """Circular echo: the tail wraps to the start, so the loop point stays clean."""
    out = x.copy()
    d = int(delay_s * SR)
    for k in range(1, taps + 1):
        out += np.roll(x, d * k) * feedback**k
    return out


def wrap_tail(buf: np.ndarray, loop_len: int) -> np.ndarray:
    """Fold anything that rang past the loop end back onto the start."""
    out = buf[:loop_len].copy()
    tail = buf[loop_len:]
    out[: len(tail)] += tail[: loop_len]
    return out


def chord(root: int, kind: str) -> list[int]:
    return [root + i for i in {"min": (0, 3, 7), "maj": (0, 4, 7)}[kind]]


def night_shift() -> np.ndarray:
    """A minor, 110 BPM, 8 bars. Plucky and a little sneaky, like tiptoeing past a sleeping house."""
    bpm = 110
    step = 60 / bpm / 2  # eighth note
    bars = 8
    loop_len = int(bars * 8 * step * SR)
    buf = np.zeros(loop_len + SR * 2)
    # (bass root midi, chord kind, chord root midi)
    prog = [(45, "min"), (45, "min"), (41, "maj"), (41, "maj"), (48, "maj"), (43, "maj"), (50, "min"), (52, "maj")]

    bass = np.zeros_like(buf)
    arp = np.zeros_like(buf)
    mel = np.zeros_like(buf)
    perc = np.zeros_like(buf)
    for bar, (root, kind) in enumerate(prog):
        t0 = bar * 8 * step
        tones = chord(root + 24, kind)
        # bass: root, fifth, root an octave up
        place(bass, pluck(midi(root), step * 1.6, "tri", 0.16), t0, 0.9)
        place(bass, pluck(midi(root + 7), step * 1.4, "tri", 0.12), t0 + 4 * step, 0.7)
        place(bass, pluck(midi(root + 12), step * 1.2, "tri", 0.1), t0 + 6 * step, 0.6)
        # arpeggio on the off-beats
        for i, s in enumerate((1, 3, 5, 7)):
            m = tones[(0, 2, 1, 2)[i]]
            place(arp, pluck(midi(m), step * 0.9, "pulse", 0.08, 0.125, 3), t0 + s * step, 0.55)
        # wooden tick on beats 2 and 4
        for s in (2, 6):
            place(perc, soft_noise(0.03, 0.008, 14), t0 + s * step, 0.3)

    # melody: (bar, step, midi, length in steps)
    motif = [
        (0, 0, 76, 2), (0, 2, 72, 1), (0, 3, 74, 1), (0, 4, 76, 2), (0, 6, 69, 2),
        (1, 0, 72, 2), (1, 2, 71, 1), (1, 3, 69, 1), (1, 4, 64, 4),
        (2, 0, 72, 2), (2, 2, 69, 2), (2, 4, 65, 2), (2, 6, 69, 2),
        (3, 0, 72, 3), (3, 4, 69, 4),
        (4, 0, 76, 2), (4, 2, 74, 1), (4, 3, 72, 1), (4, 4, 67, 2), (4, 6, 64, 2),
        (5, 0, 74, 2), (5, 2, 71, 2), (5, 4, 67, 4),
        (6, 0, 77, 2), (6, 2, 74, 2), (6, 4, 69, 2), (6, 6, 65, 2),
        (7, 0, 68, 1), (7, 1, 71, 1), (7, 2, 76, 2), (7, 4, 76, 4),
    ]
    for bar, s, m, ln in motif:
        place(mel, pluck(midi(m), step * ln * 0.9, "pulse", step * ln * 0.55, 0.5, 6), (bar * 8 + s) * step, 0.5)

    arp = echo(arp, step * 3, 0.35)
    mel = echo(mel, step * 3, 0.3, 2)
    mix = bass * 0.9 + arp * 0.5 + mel * 0.6 + perc
    return wrap_tail(mix, loop_len)


def map_theme() -> np.ndarray:
    """D minor, 84 BPM, 8 bars. Slow and calm: a lamplit walk through the fog."""
    bpm = 84
    step = 60 / bpm / 2
    bars = 8
    loop_len = int(bars * 8 * step * SR)
    buf = np.zeros(loop_len + SR * 3)
    prog = [(50, "min"), (46, "maj"), (53, "maj"), (48, "maj"), (50, "min"), (46, "maj"), (43, "min"), (45, "maj")]

    pad = np.zeros_like(buf)
    arp = np.zeros_like(buf)
    bell = np.zeros_like(buf)
    for bar, (root, kind) in enumerate(prog):
        t0 = bar * 8 * step
        dur = 8 * step
        for m in chord(root + 12, kind):
            n = int(dur * 1.05 * SR)
            env = np.minimum(1, np.arange(n) / (0.25 * SR)) * np.exp(-np.arange(n) / SR / 2.2)
            place(pad, lowpass(tri(midi(m), n), 1) * env, t0, 0.35)
        place(pad, pluck(midi(root), dur, "tri", 0.7, 0.25, 1), t0, 0.7)
        tones = chord(root + 24, kind)
        for s in range(8):
            m = tones[(0, 1, 2, 1, 0, 1, 2, 1)[s]]
            place(arp, pluck(midi(m), step * 0.95, "pulse", 0.1, 0.25, 4), t0 + s * step, 0.35)
    # a sparse bell melody, one or two notes a bar
    tune = [(0, 0, 81), (0, 5, 77), (1, 2, 79), (2, 0, 81), (2, 6, 84), (3, 3, 79), (4, 0, 81), (4, 4, 77),
            (5, 2, 74), (6, 0, 79), (6, 5, 74), (7, 2, 73), (7, 6, 76)]
    for bar, s, m in tune:
        place(bell, pluck(midi(m), 0.7, "tri", 0.22), (bar * 8 + s) * step, 0.6)
        place(bell, pluck(midi(m) * 2.76, 0.3, "tri", 0.06), (bar * 8 + s) * step, 0.06)
    arp = echo(arp, step * 3, 0.4)
    bell = echo(bell, step * 4, 0.4, 3)
    return wrap_tail(pad * 0.8 + arp * 0.45 + bell * 0.55, loop_len)


MUSIC = {"music-night-shift": night_shift, "music-map": map_theme}


# --------------------------------------------------------------- export -----
def normalise(x: np.ndarray) -> np.ndarray:
    peak = float(np.max(np.abs(x)))
    return x / peak * PEAK if peak > 0 else x


def write(out_dir: Path, name: str, x: np.ndarray, loop: bool) -> None:
    import lameenc
    import soundfile as sf

    x = normalise(x)
    if not loop:
        x = fade(x, 5)
    out_dir.mkdir(parents=True, exist_ok=True)
    # Write in blocks: one call on a long buffer crashes libsndfile's Vorbis writer on Windows.
    with sf.SoundFile(out_dir / f"{name}.ogg", "w", SR, 1, format="OGG", subtype="VORBIS") as f:
        for i in range(0, len(x), 4096):
            f.write(x[i : i + 4096])
    enc = lameenc.Encoder()
    enc.set_bit_rate(96)
    enc.set_in_sample_rate(SR)
    enc.set_channels(1)
    enc.set_quality(2)
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()
    # Encode in 1 s chunks: one call on a long buffer overflows the stack in lameenc on Windows.
    step = SR * 2  # bytes: 16-bit mono
    data = b"".join(bytes(enc.encode(pcm[i : i + step])) for i in range(0, len(pcm), step))
    (out_dir / f"{name}.mp3").write_bytes(data + bytes(enc.flush()))
    print(f"{name:20s} {len(x) / SR:5.2f}s")


def main() -> None:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else "public/assets/audio")
    for name, fn in SFX.items():
        write(root / "sfx", name, fn(), loop=False)
    for name, fn in MUSIC.items():
        write(root / "music", name, fn(), loop=True)


if __name__ == "__main__":
    main()

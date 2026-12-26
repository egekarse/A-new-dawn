"""Synthesises every sound of the game, so there is nothing to license. Usage: python3 tools/sounds.py"""
import subprocess, tempfile, wave
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).parent.parent / 'assets' / 'sounds'
rng = np.random.default_rng(7)
t = lambda s: np.arange(int(SR * s)) / SR


def noise(sec, lo, hi):
    n = int(SR * sec)
    f = np.fft.rfft(rng.standard_normal(n))
    hz = np.fft.rfftfreq(n, 1 / SR)
    f *= np.exp(-((np.log2(np.maximum(hz, 1)) - np.log2((lo * hi) ** 0.5)) / (np.log2(hi / lo) / 2)) ** 2)
    x = np.fft.irfft(f, n)
    return x / np.abs(x).max()


# The notes below are written in C. The music (assets/music) is in A major, and two half steps up every one of them is a note of it.
UP = 2 ** (2 / 12)


def note(freq, sec=0.7, soft=1.0):
    """A small wooden mallet: strong first partial, a short bright one, a paper tick."""
    freq *= UP
    x = t(sec)
    y = np.sin(2 * np.pi * freq * x) * np.exp(-x * 6.5)
    y += 0.28 * np.sin(2 * np.pi * freq * 3.93 * x) * np.exp(-x * 24) * soft
    y += 0.1 * np.sin(2 * np.pi * freq * 9.2 * x) * np.exp(-x * 60) * soft
    y[: int(SR * 0.012)] += 0.2 * noise(0.012, 1500, 6000)[: int(SR * 0.012)]
    return y * np.minimum(1, x / 0.002)


def mix(*parts):
    n = max(int(SR * at) + len(y) for at, y, _ in parts)
    out = np.zeros(n)
    for at, y, g in parts:
        i = int(SR * at)
        out[i : i + len(y)] += y * g
    return out


def save(name, y, peak=0.7):
    y = y / np.abs(y).max() * peak
    fade = int(SR * 0.02)
    y[-fade:] *= np.linspace(1, 0, fade)
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        with wave.open(f.name, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((y * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-b:a', '96k', str(OUT / f'{name}.mp3')], check=True)


OUT.mkdir(parents=True, exist_ok=True)
x = t(0.09)
save('turn', noise(0.05, 1800, 5200) * np.exp(-t(0.05) * 90), 0.22)
save('lift', noise(0.06, 900, 2600) * np.exp(-t(0.06) * 70), 0.2)
save('drop', mix((0, np.sin(2 * np.pi * (150 + 70 * np.exp(-x * 60)) * x) * np.exp(-x * 42), 1), (0, noise(0.03, 900, 3200) * np.exp(-t(0.03) * 130), 0.45)), 0.6)
save('fuse', mix((0, np.sin(2 * np.pi * (190 + 90 * np.exp(-x * 50)) * x) * np.exp(-x * 36), 1), (0.045, note(392, 0.25, 0.4), 0.35)), 0.55)
save('snip', mix((0, noise(0.05, 2600, 9000) * np.exp(-t(0.05) * 60), 0.7), (0.07, noise(0.05, 3200, 11000) * np.exp(-t(0.05) * 90), 1)), 0.4)
# Pairs climb a pentatonic scale with size, each as two equal notes, like the two twins.
SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.26]
for i, f in enumerate(SCALE, 1):
    save(f'pair{i}', mix((0, note(f), 0.8), (0.085, note(f), 1), (0.17, note(f * 1.5), 0.55), (0.17, note(f * 2), 0.3)), 0.62)
save('win', mix(*[(k * 0.09, note(f, 0.9), 0.8) for k, f in enumerate([392, 523.25, 587.33, 784])]), 0.6)
save('family', mix(*[(k * 0.08, note(f, 1.1), 0.8) for k, f in enumerate([261.63, 329.63, 392, 523.25, 659.26, 784])]), 0.62)
save('over', mix((0, note(329.63, 0.8, 0.5), 0.8), (0.14, note(261.63, 0.8, 0.5), 0.8), (0.3, note(196, 1.1, 0.4), 0.9)), 0.5)


def sweep(sec, lo, hi, width=1.1):
    """Paper drawn through the air: noise whose middle slides from lo to hi, swelling and dying away."""
    n = int(SR * sec)
    out = np.zeros(n)
    steps = 14
    for k in range(steps):
        f = lo * (hi / lo) ** (k / (steps - 1))
        out += noise(sec, f / 2 ** (width / 2), f * 2 ** (width / 2))[:n] * np.exp(-(((t(sec)[:n] / sec) * (steps - 1) - k) / 1.6) ** 2)
    return out * np.sin(np.pi * np.minimum(1, t(sec)[:n] / sec)) ** 1.3


# Added later, below the others, so that those stay the same to the byte.
x = t(0.05)
save('tap', mix((0, np.sin(2 * np.pi * (430 + 150 * np.exp(-x * 120)) * x) * np.exp(-x * 95), 1), (0, noise(0.02, 1600, 4800) * np.exp(-t(0.02) * 200), 0.3)), 0.2)
save('fly', sweep(0.3, 700, 2600), 0.13)
# The seal comes down: a thud, a crunch of paper, and the chord that the four notes of the win were climbing to.
x = t(0.22)
THUD = mix((0, np.sin(2 * np.pi * (78 + 95 * np.exp(-x * 42)) * x) * np.exp(-x * 20), 1.5), (0, noise(0.07, 500, 2400) * np.exp(-t(0.07) * 55), 0.6))
CHORD = [(0.012, note(f, 1.3, 0.7), g) for f, g in ((392, 0.42), (523.25, 0.5), (659.26, 0.42))]
save('stamp', mix((0, THUD, 1), *CHORD), 0.66)
save('star', mix((0, THUD, 1), *CHORD, *[(0.09 + k * 0.065, note(f, 0.9, 0.8), 0.3) for k, f in enumerate((1046.5, 1318.5, 1568, 2093))]), 0.68)
# A shape that was never paired before: two bright notes, a step apart.
save('new', mix((0, note(987.77, 0.6), 0.6), (0.075, note(1318.5, 0.9), 0.8)), 0.34)

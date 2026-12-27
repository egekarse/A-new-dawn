"""Synthesises every sound of the game, so there is nothing to license. Usage: python3 tools/sounds.py"""
import re, subprocess, tempfile, wave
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


def write(path, y, rate):
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        with wave.open(f.name, 'wb') as w:
            w.setnchannels(y.ndim); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((y * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-b:a', f'{rate}k', str(path)], check=True)


def save(name, y, peak=0.7):
    y = y / np.abs(y).max() * peak
    fade = int(SR * 0.02)
    y[-fade:] *= np.linspace(1, 0, fade)
    write(OUT / f'{name}.mp3', y, 96)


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

# The moments that were silent or had only the tap of their button. No two equal notes here: those are the twins.


def knock(hz, bend, sec, die, quick=60):
    """Wood: it starts `bend` above its pitch and drops onto it, or climbs when that is negative."""
    x = t(sec)
    return np.sin(2 * np.pi * (hz + bend * np.exp(-x * quick)) * x) * np.exp(-x * die)


def tick(sec, lo, hi, die):
    return noise(sec, lo, hi) * np.exp(-t(sec) * die)


def ring(freq, sec=0.9, soft=0.8):
    """A note that dies away before its end."""
    y = note(freq, sec, soft)
    return y * np.minimum(1, (sec - t(sec)[: len(y)]) / (sec * 0.35))


def tune(*notes, soft=0.8):
    """Parts for mix, written as (time, pitch, gain)."""
    return [(at, ring(f, 1.0, soft), g) for at, f, g in notes]


def block(hz):
    """A hollow block. Its second tone is what the small speaker of a phone can play."""
    return mix((0, knock(hz, hz * 0.25, 0.13, 44), 1), (0, knock(hz * 2.76, hz * 0.3, 0.13, 78), 0.6), (0, tick(0.025, 600, 2000, 130), 0.4))


# A level begins: the board is laid down, and the first two notes of the win ask what the other two will answer.
save('start', mix((0, sweep(0.22, 480, 1500), 0.3), *tune((0.07, 392, 0.6), (0.16, 523.25, 0.8), (0.16, 1046.5, 0.1), soft=0.55)), 0.3)
# A light goes on: one chord, strummed.
save('hint', mix(*tune(*[(k * 0.028, f, g) for k, (f, g) in enumerate(((659.26, 0.5), (783.99, 0.55), (1046.5, 0.6), (1318.5, 0.7)))], soft=0.6)), 0.3)
# The pieces are swept off the board and tumble back into the tray.
save('restart', mix((0, sweep(0.3, 2400, 520), 0.55), *[(at, knock(hz, 90, 0.06, 80), g) for at, hz, g in ((0.09, 587.3, 0.45), (0.15, 440, 0.5), (0.215, 370, 0.55))], (0.29, block(220), 0.6)), 0.22)
# A window: paper that comes up with a small pop, and that slips away again.
save('open', mix((0, sweep(0.17, 480, 1900), 0.6), (0.045, knock(440, -170, 0.08, 50, 70), 0.7)), 0.16)
save('close', mix((0, sweep(0.15, 1700, 460), 0.6), (0.02, knock(293.7, 110, 0.08, 56), 0.6)), 0.13)
# A screen is pulled away, longer and lower than a window.
save('back', mix((0, sweep(0.24, 1500, 380), 0.6), (0.03, knock(440, 70, 0.05, 85), 0.6), (0.1, knock(293.7, 70, 0.07, 70), 0.7)), 0.16)
# A wooden switch: up is on, down is off.
save('on', mix((0, knock(370, 90, 0.04, 105), 0.7), (0, tick(0.015, 1800, 5200, 220), 0.25), (0.075, knock(554.4, 110, 0.06, 85), 1), (0.075, tick(0.015, 2000, 6000, 220), 0.3)), 0.2)
save('off', mix((0, knock(554.4, 90, 0.04, 105), 0.8), (0, tick(0.015, 1800, 5200, 220), 0.25), (0.075, knock(370, 90, 0.06, 80), 1), (0.075, tick(0.015, 1200, 3600, 220), 0.35)), 0.2)
# Not yet: two dull knocks on a closed box.
save('no', mix((0, block(246.9), 1), (0.1, block(220), 0.8)), 0.32)
# The lower sheet comes to light: the upper one is peeled off in small rips.
save('layer', mix((0, sweep(0.24, 1100, 3600, 0.9), 0.5), *[(at, tick(0.016, 2200, 7000, 180), g) for at, g in ((0.015, 0.25), (0.06, 0.35), (0.1, 0.42), (0.134, 0.5), (0.162, 0.56), (0.186, 0.62))], (0.215, block(370), 0.7)), 0.22)
# A day joins the row: it clicks into its place and rings, a sixth up.
save('streak', mix((0, block(293.7), 0.7), *tune((0.05, 523.25, 0.6), (0.15, 880, 0.75), (0.15, 1760, 0.08))), 0.42)
# Something falls into your box: two light notes, the bottom of it, and a warm chord out of the box.
BOX = mix((0, knock(146.8, 75, 0.12, 34), 0.9), (0, block(220), 0.6))
save('gain', mix(*tune((0, 1046.5, 0.4), (0.06, 1318.5, 0.45)), (0.16, BOX, 0.7), *tune((0.17, 523.25, 0.5), (0.17, 783.99, 0.4), soft=0.5)), 0.45)
# A chest: the lock, the lid, and what is in it comes up note by note. The daily one keeps time with its picture (src/ui/Chest.tsx),
# the ones from the shop are shorter and say how much is in them.
LOCK = mix((0, tick(0.02, 2600, 8000, 160), 0.6), (0, knock(740, 120, 0.04, 110), 0.5))
LID = sweep(0.33, 420, 1900)
CREAK = LID[: int(SR * 0.2)] * np.minimum(1, (0.2 - t(0.2)) / 0.05)
save('chest', mix((0.03, LOCK, 0.4), (0.11, LOCK, 0.6), (0.14, LID, 0.35), (0.44, BOX, 0.8), *tune((0.39, 659.26, 0.5), (0.465, 783.99, 0.55), (0.55, 1046.5, 0.7), (0.68, 1318.5, 0.22), (0.75, 1568, 0.2))), 0.5)

# The chests of the shop (src/ui/Show.tsx). They are a celebration, so everything in them climbs: the notes, the wood, the air, and how loud
# it is, from the first shake to the last heart that lands. Nothing may fall at the end. The notes are those of the A major chord and its
# scale (written a whole step lower, like all notes here), each pack begins lower and has further to climb.
LADDER = [196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33, 659.26, 783.99, 880, 987.77, 1174.66, 1318.5, 1568, 1760, 1975.53, 2349.32]
G3, A3, B3, D4, E4, G4, A4, B4, D5, E5, G5, A5, B5, D6, E6, G6, A6, B6, D7 = range(19)


def climb(at, gap, steps, soft, loud, sec=1.0):
    """The notes of the ladder with these numbers, one after the other, each a little louder."""
    n = max(1, len(steps) - 1)
    return [(at + i * gap, ring(LADDER[k], sec, 0.8), soft + (loud - soft) * i / n) for i, k in enumerate(steps)]


def bump(hz, g=1.0):
    """Wood that is hit from below: its pitch goes up."""
    return mix((0, knock(hz, -hz * 0.35, 0.16, 26, 40), g), (0, knock(hz * 2.76, -hz * 0.6, 0.12, 60), 0.5 * g), (0, tick(0.02, 1200, 4000, 160), 0.3 * g))


def swell(sec, steps, die=0.35):
    """A chord that grows until `die` before its end, warm and with a slow shimmer."""
    x = t(sec)
    y = sum(np.sin(2 * np.pi * LADDER[k] * UP * d * h * x) / h**1.7 for k in steps for h in (1, 2, 3) for d in (0.9985, 1.0015))
    y = y / np.abs(y).max() * (1 + 0.12 * np.sin(2 * np.pi * 6 * x))
    return y * np.minimum(1, x / (sec - die)) ** 1.6 * np.minimum(1, (sec - x) / die)


def boom(sec=0.9):
    """The lid flies open: deep, and going up."""
    x = t(sec)
    return mix((0, np.sin(2 * np.pi * (98 * x + 50 * x**2)) * np.exp(-x * 5), 1), (0, noise(sec, 1800, 11000) * np.exp(-x * 6) * np.minimum(1, x / 0.003), 0.3))


def shakes(n, first):
    """One knock for each shake, a step higher each time."""
    return [(0.03 + i * 0.33, bump(LADDER[first + i * 2] / 2, 1), 0.4 + 0.12 * i) for i in range(n)]


# From the first shake to the light and what leaps out. The light comes after 0.58, 0.58, 0.91 and 1.7 s.
save('pack1', mix(*shakes(1, D4), (0.3, sweep(0.32, 220, 900), 0.3), (0.56, bump(196), 0.5), *climb(0.56, 0.085, [G4, A4, B4], 0.4, 0.6)), 0.36)
save('pack2', mix(*shakes(1, D4), (0.25, sweep(0.38, 200, 1100), 0.4), (0.56, boom(0.7), 0.4), *climb(0.56, 0.07, [B3, D4, E4], 0.4, 0.5), *climb(0.8, 0.07, [G4, A4, B4, D5], 0.5, 0.75)), 0.42)
save('pack3', mix(*shakes(2, B3), (0.35, sweep(0.62, 160, 1200), 0.5), (0.89, boom(), 0.65), *climb(0.89, 0.065, [G3, B3, D4, E4], 0.35, 0.5), *climb(1.17, 0.075, [G4, A4, B4, D5], 0.5, 0.8), (0.95, swell(0.65, [G4, B4], 0.15), 0.25)), 0.48)
x = t(1.72)
up = (x / 1.72) ** 2
RUMBLE = sum(noise(1.72, lo, lo * 3) * np.exp(-(((x / 1.72) - at) ** 2) / 0.05) * g for at, lo, g in ((0.2, 70, 0.4), (0.5, 110, 0.6), (0.8, 180, 0.8), (1.0, 300, 1))) * (0.8 + 0.2 * np.sin(2 * np.pi * (9 * x + 5 * x**2)))
AIR = sum(noise(1.72, lo, lo * 2.6) * np.exp(-(((x / 1.72) - at) ** 2) / 0.03) * g for at, lo, g in ((0.35, 200, 0.12), (0.62, 380, 0.22), (0.85, 700, 0.34), (1.0, 1100, 0.5)))
KNOCKS, at, gap = [], 0.46, 0.19
while at < 1.6:
    KNOCKS.append((at, bump(150 * 2 ** (1.6 * (at - 0.46))), 0.2 + 0.5 * (at / 1.7) ** 2))
    at += gap
    gap = max(0.055, gap * 0.86)
save('pack4', mix((0, RUMBLE, 0.4), (0, AIR, 0.6), *KNOCKS, (0.5, swell(1.25, [G3, D4, G4], 0.06), 0.35), (1.68, boom(1.3), 0.95), *climb(1.68, 0.08, [G3, B3, D4, G4, A4, B4], 0.45, 0.7), (1.72, swell(0.55, [D4, G4, B4], 0.15), 0.35)), 0.52)
# What the fullest chest shows one by one, each higher than the one before.
for i, steps in enumerate(([B4, D5, E5], [E5, G5, A5], [A5, B5, D6]), 1):
    save(f'reveal{i}', mix((0, sweep(0.16, 600 + 200 * i, 2600 + 500 * i), 0.3), (0.03, bump(196 * 2 ** (i / 6)), 0.35), *climb(0.05, 0.07, steps, 0.45, 0.75)), 0.42 + 0.03 * i)
# And now it flies into the counters. It lands 0.62 s after it has left, one thing every 0.085 s, and the last and highest is the loudest.
WAY = lambda hi: (0.02, sweep(0.62, 640, hi), 0.34)
GLITTER = lambda at, g: [(at + 0.05 + i * 0.05, ring(LADDER[k], 1.1), g * (0.75 + 0.25 * i)) for i, k in enumerate((G6, B6, D7))]
save('soar1', mix(WAY(900), *climb(0.6, 0.11, [D5, E5, G5, A5, B5, D6, E6], 0.35, 0.7), (1.385, ring(LADDER[G6], 1.1), 0.75)), 0.42)
save('soar2', mix(WAY(900), *climb(0.6, 0.11, [E5, G5, A5, B5, D6, E6], 0.35, 0.7), (1.27, ring(LADDER[G6], 1.2), 0.75), (1.385, ring(LADDER[B6], 1.2), 0.7)), 0.5)
# Out of the big chest they wind their way up: 1.25 s for each, 25 of them, 0.07 s apart. Every note comes twice, like twins.
save('soar3', mix((0.02, sweep(1.25, 640, 900), 0.34), (1.3, swell(1.6, [D5, G5, B5], 0.12), 0.35), *climb(1.23, 0.125, [E5, E5, G5, G5, A5, A5, B5, B5, D6, D6, E6, E6], 0.35, 0.75), (2.75, ring(LADDER[G6], 1.3), 0.85), *GLITTER(2.86, 0.55)), 0.58)
# The last thing of the fullest chest, and the end of the show, all in one breath up.
save('soar4', mix((0, sweep(0.16, 1400, 4600), 0.3), (0.1, swell(1.0, [G5, B5, D6], 0.12), 0.5), (0.35, sweep(0.6, 900, 6000), 0.4), *climb(0.05, 0.3, [D6, E6, G6], 0.4, 0.75), (0.95, bump(784), 0.4), (0.95, ring(LADDER[B6], 1.6), 0.9), (0.95, ring(LADDER[G6], 1.6), 0.4), *GLITTER(0.97, 0.5)), 0.66)

# The openings have no sound of their own: the music begins with them. This writes the piece once more with a breath before its first bar and the
# wood of the letters in it, for src/music.ts. The times are read from the code that moves the letters, so after a change there this has to run again.
ROOT = Path(__file__).parent.parent
INTRO = (ROOT / 'src' / 'ui' / 'intro.ts').read_text()
moments = lambda name: {k: int(v) / 1000 for k, v in re.findall(r'(\w+): (\d+)', re.search(rf'const {name} = {{(.*?)}}', INTRO)[1])}
AT, TW, MUSIC = map(moments, ('AT', 'TW', 'MUSIC'))
PIECE = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / 'assets/music/tune.mp3'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, '<f4').astype(float).reshape(-1, 2)
# In that file: the first note, where the beat of its percussion begins, and a sixteenth.
FIRST, BEAT, STEP = 0.0865, 0.098, 0.15


def band(y, lo, hi=20000):
    """What lies between lo and hi, with soft edges."""
    hz = np.fft.rfftfreq(len(y), 1 / SR)
    keep = 1 / np.sqrt((1 + (lo / np.maximum(hz, 1)) ** 4) * (1 + (hz / hi) ** 4))
    return np.fft.irfft((np.fft.rfft(y, axis=0).T * keep).T, len(y), axis=0)


def room(low, high, sec, seed, pre=0.006, spread=0.034, early=0.5):
    """How a room answers, left and right: its walls one by one, then all of it. low and high: seconds until it is silent again at 200 Hz and at 6 kHz."""
    r, x = np.random.default_rng(seed), t(sec)
    hz, out = np.fft.rfftfreq(len(x), 1 / SR), np.zeros((len(x), 2))
    for c in 125 * 2 ** np.arange(0, 7.01, 0.5):
        last = low * (high / low) ** np.clip(np.log2(c / 200) / np.log2(30), 0, 1)
        for side in (0, 1):
            out[:, side] += np.fft.irfft(np.fft.rfft(r.standard_normal(len(x))) * np.exp(-((np.log2(np.maximum(hz, 1) / c) / 0.35) ** 2)), len(x)) * 10 ** (-3 * x / last) * c**-0.25
    out *= np.clip((x - pre) / 0.02, 0, 1)[:, None]
    out /= np.sqrt((out**2).sum(0).mean())
    for _ in range(11):
        at = pre + spread * r.random() ** 0.8
        g, p = early * (1 - (at - pre) / (spread * 1.5)) * r.uniform(0.5, 1) * r.choice((-1, 1)) * 0.245, r.uniform(-0.9, 0.9)
        out[int(at * SR)] += g * (1 - p), g * (1 + p)
    return out


def answer(y, walls):
    """The room alone, without what is heard in it."""
    n = len(y) + len(walls)
    return np.fft.irfft(np.fft.rfft(y, n, axis=0) * np.fft.rfft(walls, n, axis=0), n, axis=0)[: len(y)]


def wood(hz, body, touch, snap, r):
    """A small piece of wood is hit. body: how much the table under it sounds. touch: how long the two touch, a short touch is a bright one."""
    x = t(0.3)
    y = np.zeros(len(x))
    for k, q in enumerate((1, 1.58, 2.31, 2.92, 3.86, 4.7, 5.9, 7.2, 8.9, 10.7)):
        f = hz * q * (1 + r.normal(0, 0.02))
        if f > 13000:
            break
        y += 10 ** (-0.155 * k) * (1 + 0.22 * r.normal()) / np.sqrt(1 + (f * touch * 1.15) ** 4) * np.sin(2 * np.pi * f * x + r.uniform(-0.4, 0.4)) * np.exp(-98 * x * (f / 1000) ** 0.72)
    for f, g, last in ((131, 0.8, 0.17), (197, 1, 0.14), (288, 0.75, 0.11), (423, 0.5, 0.085)):
        f *= 1 + r.normal(0, 0.03)
        y += body * g * knock(f, f * 0.06, 0.3, 6.91 / last, 90)
    n = int(SR * 0.004)
    y[:n] += snap * band(r.standard_normal(n + 200), 2200, 9000)[200:] * np.exp(-t(0.004)[:n] / 0.0007)
    return y * np.minimum(1, x / 0.00025)


def opening(first, letters):
    """first: the wood of the first two halves, together with the first note. letters: when the halves of each meet, then its pitch, how loud, and
    where from left (-1) to right (1). Each comes with the nearest half step of the beat, never more than 26 ms from its picture."""
    r, begin = np.random.default_rng(4), MUSIC['at']
    n, m = SR * 3, int(SR * (begin + FIRST))
    y, bus = np.zeros((n, 2)), np.zeros((n, 2))

    def hit(at, hz, gain, pan, body, touch=0.00026):
        # The other half a moment later, from the other side. On its own side each is louder, and a little earlier.
        for late, up, long, snap, g, p in ((0, 1, touch, 0.25, gain, pan), (0.0035, 1.083, touch * 1.3, 0.15, gain * 0.6, -pan)):
            z = wood(hz * up, body, long, snap, r)
            for side, share in enumerate((np.cos, np.sin)):
                i = round(SR * (at + late)) + int(SR * 0.00035 * max(0, -p if side else p))
                bus[i : i + len(z), side] += z * g * 2**0.5 * share((p + 1) * np.pi / 4)

    hit(begin + FIRST, *first, 0.5, 0.0004)
    for at, hz, gain, pan in letters:
        hit(begin + BEAT + round((at - begin - BEAT) / STEP * 2) / 2 * STEP, hz, gain, pan, 0.35 if gain > 0.22 else 0.12)
    # A breath in: the first chord backwards.
    one = np.zeros((SR, 2))
    k = int(SR * 0.45)
    one[:k] = PIECE[int(SR * FIRST) :][:k] * np.minimum(1, np.linspace(9, 0, k))[:, None]
    breath = band((answer(one, room(1.1, 0.45, 1.4, 6, 0.01, 0.04, 0.2))[:m][::-1].T * np.linspace(0, 1, m) ** 1.6 * np.minimum(1, np.linspace(m / SR / 0.004, 0, m))).T, 220)
    y[:m] = breath / np.abs(breath).max() * 0.17
    y += 0.8 * (bus + 0.22 * answer(band(bus, 180, 7000), room(0.5, 0.22, 0.575, 5)))
    i = int(SR * begin)
    whole = np.concatenate((np.zeros((i, 2)), PIECE))
    whole[:n] += (y.T * np.minimum(1, np.linspace(9, 0, n))).T
    return whole


# TWINZLE, and the four pieces of the menu, each in its place 167 ms after it began to move. The N comes down as the Z. TIPATIP moves to the same beat: TIP, its
# twin with the N and the Z, and the A with the E.
LETTERS = [(TW['w'], 988, 0.15, -0.35), (TW['i'], 1319, 0.18, -0.05), (TW['n'], 1109, 0.24, 0.25), (TW['z'], 740, 0.27, 0.3), (TW['l'], 1175, 0.18, 0.5), (TW['e'], 880, 0.25, 0.6)]
MENU = [(TW['lead'] + AT['menu'] + 0.07 * k + 0.167, *w) for k, w in enumerate(((1319, 0.09, -0.3), (1109, 0.11, 0.3), (1319, 0.13, -0.2), (988, 0.2, 0.1)))]
y = opening((740, 0.34, 0), LETTERS + MENU)
write(ROOT / 'assets/music/opening.mp3', y, 160)

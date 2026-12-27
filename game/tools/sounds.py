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
save('pack1', mix((0, LOCK, 0.6), (0.03, CREAK, 0.3), (0.12, BOX, 0.8), *tune((0.17, 523.25, 0.55), (0.25, 659.26, 0.6), (0.33, 783.99, 0.75))), 0.42)
save('pack2', mix((0, LOCK, 0.6), (0.03, CREAK, 0.3), (0.12, BOX, 0.85), *tune((0.17, 392, 0.5), (0.245, 523.25, 0.55), (0.32, 659.26, 0.6), (0.395, 783.99, 0.65), (0.47, 1046.5, 0.8))), 0.48)
save('pack3', mix((0, LOCK, 0.6), (0.03, CREAK, 0.3), (0.12, THUD, 0.8), *tune((0.17, 392, 0.5), (0.235, 523.25, 0.55), (0.3, 659.26, 0.6), (0.365, 783.99, 0.65), (0.43, 1046.5, 0.7), (0.495, 1318.5, 0.75)), *tune(*[(0.6 + k * 0.06, f, 0.22) for k, f in enumerate((1568, 2093, 1568, 2093))])), 0.55)

# The two openings, each written over the movement of its letters. The times are read from the code that moves them, so after a change there this has to run again.
INTRO = (Path(__file__).parent.parent / 'src' / 'ui' / 'intro.ts').read_text()
moments = lambda name: {k: int(v) / 1000 for k, v in re.findall(r'(\w+): (\d+)', re.search(rf'const {name} = {{(.*?)}}', INTRO)[1])}
AT, TW = moments('AT'), moments('TW')


def glow(freq, sec=1.1):
    """A note without its mallet: it swells and stays for a while."""
    x = t(sec)
    y = np.sin(2 * np.pi * freq * UP * x) + 0.18 * np.sin(4 * np.pi * freq * UP * x) * np.exp(-x * 4)
    return y * np.minimum(1, x / 0.05) * np.exp(-x * 2.6) * np.minimum(1, (sec - x) / (sec * 0.45))


def letter(at, freq, gain, wood=0.25, under=()):
    """A letter is whole: its note, the wood it is made of, and what sounds below the heavy ones."""
    return [*tune((at, freq, gain), (at, freq * 2, gain * 0.14)), (at, BOX if wood > 0.5 else block(293.7), wood), *[(at, glow(f, 0.55), 0.17) for f in under]]


def opening(at, *parts):
    """Both end alike: one chord with a note for each piece of the menu, and a glint for the rim of the name. It is gone a second
    later, because the music waits until nothing is heard."""
    chord = tune(*[(at + k * 0.07, f, g) for k, (f, g) in enumerate(((392, 0.52), (493.88, 0.54), (587.33, 0.58), (987.77, 0.68)))], soft=0.6)
    warm = [(at + d, glow(f), g) for d, f, g in ((0, 196, 0.26), (0, 293.66, 0.22), (0.07, 493.88, 0.13), (0.14, 587.33, 0.1))]
    glint = [(at + d, ring(f, 0.75, 0.4), g) for d, f, g in ((0.3, 1174.66, 0.15), (0.38, 1567.98, 0.12))]
    y = mix(*parts, (at, BOX, 0.45), *chord, *warm, *glint)[: int(SR * (at + 1.05))]
    fade = int(SR * 0.3)
    y[-fade:] *= np.linspace(1, 0, fade)
    return y


# TWINZLE: every letter is two halves that meet, so each has its note, and the seven climb one octave. The Z is the N on its side: the same note again.
# A piece of the menu is in its place 167 ms after it began to move.
save('twinzle', opening(
    TW['lead'] + AT['menu'] + 0.167,
    (TW['lean'], sweep(TW['meet'] - TW['lean'], 500, 1900), 0.16), (TW['meet'], tick(0.08, 1200, 4200, 45), 0.22),
    *letter(TW['meet'], 392, 0.8, 0.8, (196, 392)), *letter(TW['w'], 440, 0.48), *letter(TW['i'], 493.88, 0.52), *letter(TW['n'], 587.33, 0.75, 0.4),
    (TW['tip'], sweep(TW['z'] - TW['tip'], 420, 1300), 0.12),
    *letter(TW['z'], 587.33, 0.75, 0.8, (261.63, 392)), *letter(TW['l'], 659.26, 0.52), *letter(TW['e'], 783.99, 0.8, 0.4),
    (TW['lift'], sweep(TW['rise'] + 0.04, 480, 2400), 0.18),
), 0.55)
# TIPA TIP: the T pops apart and there are two, so there are two equal notes. Then the name lands the way it is said, in three beats, and the menu is the fourth.
beat = lambda k: AT['land'] + k * 0.146
save('tipatip', opening(
    beat(3),
    (AT['part'] - 0.13, sweep(0.15, 700, 380), 0.12), (AT['part'], knock(440, -190, 0.09, 42, 60), 0.6),
    *letter(AT['part'], 392, 0.62, 0, (196,)), *letter(AT['part'] + 0.225, 493.88, 0.5), *letter(AT['part'] + 0.31, 493.88, 0.62),
    (AT['fly'], sweep(AT['land'] - AT['fly'], 480, 2400), 0.18),
    *letter(beat(0), 587.33, 0.75, 0.8, (261.63, 392)), *letter(beat(1), 659.26, 0.56, 0.3), *letter(beat(2), 783.99, 0.8, 0.7),
), 0.5)

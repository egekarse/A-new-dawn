#!/usr/bin/env python3
"""Makes the levels after the chapter Layers, 166 to 315: python3 tools/more-levels.py [seconds per chapter]

Runs the generators from 12 on of tools/levelgen.cpp, lets the bots of tools/try-levels.cpp measure a shortlist, and picks
fifteen levels for each chapter along a curve that rises in three waves: every fifth level is a peak, the next one a rest.
The first 150 levels stay as they are, because saved games refer to them. POOL=/some/folder picks again from files that were made before.
"""
import glob, json, math, os, statistics, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
FILE = f'{HERE}/../src/data/levels.json'
KEEP, PER = 150, 15
TMP = os.environ.get('POOL') or tempfile.mkdtemp()
WAVE = [0, .08, .18, .3, .45, .2, .32, .45, .58, .72, .42, .55, .7, .85, 1]

paper = lambda l: l['b'].count('o')
area = lambda l: sum(l['b'].count(c) for c in 'o.')
mix = lambda l: len(set(l['p']))

# generator: easiest and hardest level (log10 of the tries the bots need), what counts at all, what looks and plays better.
CHAPTERS = {
    12: (1.2, 2.7, lambda l: l['blobs'] <= 4 and l['sol'] <= 60, lambda l: l['blobs'] * .2 + (l['pairs'] < 2) * 1.2 + (len(l['p']) < 3) * .4),
    13: (0.9, 2.9, lambda l: l['blobs'] <= 5 and l['sol'] <= 24, lambda l: l['blobs'] * .2 - l['pairs'] * .3 - paper(l) * .02 - len(l['p']) * .3),
    14: (1.0, 3.0, lambda l: l['pairs'] >= 2, lambda l: (mix(l) < 3) * .5 - l['pairs'] * .2),
    15: (1.1, 3.1, lambda l: l['blobs'] <= 3 and paper(l) >= 9, lambda l: l['sol'] * .1 + len(l['u']) * .1 + l['blobs'] * .2 + (l['pairs'] < 2) * .5),
    19: (1.3, 3.2, lambda l: l['pairs'] >= 2 and l['blobs'] <= 7 and l['sol'] <= 60, lambda l: l['blobs'] * .15 - l['pairs'] * .3 + (mix(l) < 2) * .6 + (len(l['p']) < 3) * .4),
    16: (1.5, 3.4, lambda l: l['pairs'] >= 2 and l['sol'] <= 400, lambda l: math.log10(l['sol'] + 1) * .3 + l['blobs'] * .2 + (mix(l) < 2) + (len(l['p']) < 3) * .8),
    20: (1.4, 3.4, lambda l: l['pairs'] >= 2 and l['sol'] <= 1000, lambda l: math.log10(l['sol'] + 1) * .3 - l['pairs'] * .2 + (mix(l) < 2) * .5),
    17: (1.5, 3.5, lambda l: l['blobs'] <= 4 and l['sol'] <= 60, lambda l: l['blobs'] * .3 + math.log10(l['sol'] + 1) * .3 - paper(l) * .03),
    21: (1.6, 3.7, lambda l: l['sol'] == 1 and l['blobs'] <= 5 and len(l['p']) + l['s'] >= 2, lambda l: l['blobs'] * .1 - len(l['p']) * .5 - l['s'] * .4),
    18: (2.0, 4.0, lambda l: l['blobs'] <= 6, lambda l: l['blobs'] * .1 - l['pairs'] * .3 + (mix(l) < 3) * .3),
}

# Chapters where every level has a board from a list, and how long a board rests before it comes again.
BOARDS = {14: 0, 18: 7, 19: 5}


def build(name):
    out = f'{TMP}/{name}'
    subprocess.run(['g++', '-O3', '-march=native', '-std=c++20', '-w', '-o', out, f'{HERE}/{name}.cpp'], check=True)
    return out


def generate(seconds):
    exe = build('levelgen')
    jobs = [(c, seed) for seed in (1, 2, 3, 4) for c in CHAPTERS]
    # Four at a time.
    for i in range(0, len(jobs), 4):
        run = [subprocess.Popen([exe, str(c), str(s), str(seconds / 4)], stdout=open(f'{TMP}/{c}-{s}.jsonl', 'w'), stderr=subprocess.DEVNULL) for c, s in jobs[i:i + 4]]
        for r in run:
            r.wait()


def pool(c):
    """What the generator found. One way also takes the boards of other chapters that turned out to have a single solution."""
    seen, out = set(), []
    for k in CHAPTERS if c == 21 else [c]:
        for file in sorted(glob.glob(f'{TMP}/{k}-*.jsonl')):
            for line in open(file):
                l = json.loads(line)
                if CHAPTERS[c][2](l) and (l['b'], l['p']) not in seen:
                    seen.add((l['b'], l['p']))
                    out.append(l)
    return out


def shortlist(c, n=130):
    """The nicest of every degree of difficulty, as far as the generator can tell it."""
    nice = CHAPTERS[c][3]
    groups = {}
    for l in pool(c):
        groups.setdefault(l['g'] if c in BOARDS else l['c'] if c == 21 else (l['s'], len(l['p']), l['pairs']), []).append(l)
    out = []
    for g in groups.values():
        g.sort(key=lambda l: (l['d'], l['b']))
        want = min(len(g), max(9, n // len(groups)))
        for i in range(want):
            part = g[i * len(g) // want:(i + 1) * len(g) // want]
            out.append(min(part, key=nice))
    return out


def measure(levels, solvers):
    """How hard each level is: log10 of the tries that players without the answer need, over several kinds of players."""
    path = f'{TMP}/measure.txt'
    with open(path, 'w') as f:
        for l in levels:
            rows = l['b'].split('/')
            print(len(rows[0]), len(rows), ''.join(rows), ('>' if l.get('o') else '') + (l['p'] or '-'), l.get('s', 0), len(l.get('u', [])), *l.get('u', []), file=f)
    exe = build('try-levels')
    hard = [[] for _ in levels]
    for s in solvers:
        for r in [subprocess.Popen([exe, 'x', *map(str, s), str(p), path], stdout=subprocess.PIPE, text=True) for p in range(4)]:
            for line in r.communicate()[0].splitlines():
                n, tries, ok = map(int, line.split())
                hard[n - 1].append(math.log10(tries / max(ok, .5)))
    return [statistics.mean(h) for h in hard]


def pick(c, levels, taken):
    """Fifteen levels near the curve, none like the one before it."""
    lo, hi, _, nice = CHAPTERS[c]
    out = []
    for i, w in enumerate(WAVE):
        want = lo + (hi - lo) * w
        def cost(l):
            k = abs(l['hard'] - want) * 3 + nice(l)
            if out and l['p'] == out[-1]['p'] and l['p']: k += 1
            # Four boards of the last chapter have the pieces in order.
            if c == 18 and l['o'] != (i in (3, 7, 11)): k += 1.5
            # The very last level has the most to clear.
            if c == 18 and i == 14: k -= l['pairs'] * 2
            # In One way no two levels in a row are of the same kind.
            if c == 21 and out and l['c'] == out[-1]['c']: k += 1.5
            return k
        free = [l for l in levels if l['b'] + l['p'] not in taken and (c != 14 or l['g'] == i) and not (BOARDS.get(c) and l['g'] in [q['g'] for q in out[-BOARDS[c]:]])]
        best = min(free, key=cost)
        taken.add(best['b'] + best['p'])
        out.append(best)
    return out


if __name__ == '__main__':
    if not os.environ.get('POOL'):
        generate(float(sys.argv[1]) if len(sys.argv) > 1 else 60)
    lists = {c: shortlist(c, 200 if c in (19, 21) else 130) for c in CHAPTERS}
    flat = [l for ls in lists.values() for l in ls]
    # Fewer tries than tools/bots.py takes: good enough to put them in order.
    for l, h in zip(flat, measure(flat, [(1, 2, 12, 1200), (0, 2, 12, 20000), (1, 7, 12, 2000), (1, 1, 12, 900)])):
        l['hard'] = h
    data = json.load(open(FILE))[:KEEP]
    taken = set()
    for c, ls in lists.items():
        chosen = pick(c, ls, taken)
        print(c, len(ls), 'of', len(pool(c)), '|', ' '.join(f'{l["hard"]:.1f}' for l in chosen))
        for l in chosen:
            data.append({'b': l['b'], 'p': l['p'], **({'o': 1} if l['o'] else {}), **({'s': l['s']} if l['s'] else {}), **({'u': l['u']} if l['u'] else {}), 'a': l['a']})
    with open(FILE, 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(l, separators=(',', ':')) for l in data) + '\n]\n')

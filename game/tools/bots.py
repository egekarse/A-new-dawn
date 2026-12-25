#!/usr/bin/env python3
"""Checks the balance of the game with bots.

python3 tools/bots.py           endless games, about two minutes
python3 tools/bots.py levels    how hard each level is, as log10 of the tries four solvers need
python3 tools/bots.py goals     writes the goal of every daily game to src/data/goals.json, about one minute
"""
import datetime, json, math, os, statistics, subprocess, sys, tempfile

from plays import daily_seed

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = tempfile.mkdtemp()


def build(name):
    out = f'{TMP}/{name}'
    subprocess.run(['g++', '-O3', '-march=native', '-std=c++20', '-w', '-o', out, f'{HERE}/{name}.cpp'], check=True)
    return out


def endless():
    # Name, games, then: kind, weight of the score, beam, seed, options.
    # "holds back" and "pairs at once" are equally strong; the second never lets a pair wait.
    bots = [
        ('random', 100, '0 0 1 0'),
        ('beginner', 100, '1 0 1 0'),
        ('casual', 100, '2 0 1 0'),
        ('holds back', 25, '3 0 5 0'),
        ('pairs at once', 25, '3 0 5 0 eager 1'),
    ]
    exe = build('bots')
    runs = [subprocess.Popen([exe, str(n), *args.split()], stdout=subprocess.PIPE, text=True) for _, n, args in bots]
    print(f'{"":14} {"pieces: 10%":>12} {"half":>6} {"90%":>6} {"score":>7} {"pairs":>6} {"largest":>8}')
    for (name, _, _), run in zip(bots, runs):
        rows = [[float(x) for x in line.split()] for line in run.communicate()[0].splitlines()]
        at = lambda col, p: sorted(r[col] for r in rows)[int(p * (len(rows) - 1))]
        print(f'{name:14} {at(1, .1):12.0f} {at(1, .5):6.0f} {at(1, .9):6.0f} {at(2, .5):7.0f} {at(3, .5):6.0f} {at(4, .5):8.0f}')


def levels():
    data = json.load(open(f'{HERE}/../src/data/levels.json'))
    path = f'{TMP}/levels.txt'
    with open(path, 'w') as f:
        for l in data:
            rows = l['b'].split('/')
            used = l.get('u', [])
            print(len(rows[0]), len(rows), ''.join(rows), ('>' if l.get('o') else '') + (l['p'] or '-'), l.get('s', 0), len(used), *used, file=f)
    exe = build('try-levels')
    # Look at the board (1) or not (0), how much the player guesses, solves wanted, most tries.
    solvers = [(1, 2, 20, 4000), (0, 2, 20, 60000), (1, 7, 20, 6000), (1, 1, 20, 3000)]
    hard = [[] for _ in data]
    for s in solvers:
        parts = [subprocess.Popen([exe, 'x', *map(str, s), str(p), path], stdout=subprocess.PIPE, text=True) for p in range(4)]
        for p in parts:
            for line in p.communicate()[0].splitlines():
                n, tries, ok = map(int, line.split())
                hard[n - 1].append(math.log10(tries / max(ok, 0.5)))
    for c in range(0, len(data), 15):
        chapter = [statistics.mean(h) for h in hard[c:c + 15]]
        print(f'chapter {c // 15 + 1}: {statistics.mean(chapter):.2f}  |', ' '.join(f'{x:.1f}' for x in chapter))


def goals(first='2026-12-01', years=5):
    """What a careful bot scores that day, in tens, kept between 140 and 260 so that no day is a gift or out of reach."""
    exe = build('bots')
    day = datetime.date.fromisoformat(first)
    seeds = [str(daily_seed(str(day + datetime.timedelta(i)))) for i in range(years * 365)]
    parts = [subprocess.Popen([exe, 'goals'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(4)]
    for i, p in enumerate(parts):
        p.stdin.write('\n'.join(seeds[i::4]))
        p.stdin.close()
    out = [0] * len(seeds)
    for i, p in enumerate(parts):
        out[i::4] = [max(14, min(26, int(x) // 10)) for x in p.stdout.read().split()]
    json.dump({'first': first, 'tens': out}, open(f'{HERE}/../src/data/goals.json', 'w'), separators=(',', ':'))
    print(len(out), 'days, the middle goal is', statistics.median(out) * 10)


{'levels': levels, 'goals': goals}.get(sys.argv[-1], endless)()

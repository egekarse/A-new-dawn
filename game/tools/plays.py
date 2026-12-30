"""What the two phone tests share: the levels, how to turn and drop a piece, and the moves of a whole daily game."""
import datetime, json, os, shutil, subprocess, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
LEVELS = json.load(open(os.path.join(HERE, '../src/data/levels.json')))
PIECES = {'1': [(0, 0)], '2': [(0, 0), (1, 0)], 'I': [(0, 0), (1, 0), (2, 0)], 'L': [(0, 0), (1, 0), (0, 1)]}


def norm(p):
    x0, y0 = min(x for x, _ in p), min(y for _, y in p)
    return sorted((x - x0, y - y0) for x, y in p)


def turned(p, n):
    for _ in range(n):
        p = [(-y, x) for x, y in p]
    return norm(p)


# GAP and GAIN in src/ui/Tray.tsx.
GAP, GAIN = 32, 1.4


def finger(start, x, y, density):
    """Where a finger that touched down at start has to go, so that the middle of the piece's lower edge comes to x, y. The piece runs ahead of it."""
    return start[0] + (x - start[0]) / GAIN, start[1] + (y + GAP * density - start[1]) / GAIN


def drop(board, w, density, kind, dealt, cells, start):
    """How often to turn a piece, and where the finger lets it go. dealt: the turns it already has. start: where the finger takes it."""
    u = (board[2] - board[0]) / w
    at = [(c % w, c // w) for c in cells]
    turns = next(r for r in range(4) if turned(PIECES[kind], dealt + r) == norm(at))
    x0, y0 = min(x for x, _ in at), min(y for _, y in at)
    pw, ph = (max(x for x, _ in at) - x0 + 1) * u, (max(y for _, y in at) - y0 + 1) * u
    return (turns, *finger(start, board[0] + x0 * u + pw / 2, board[1] + y0 * u + ph, density))


def cell_at(board, w, cell):
    u = (board[2] - board[0]) / w
    return board[0] + (cell % w + 0.5) * u, board[1] + (cell // w + 0.5) * u


def daily_seed(day):
    """Same as hashSeed in src/engine/rng.ts."""
    seed = 2166136261
    for c in 'daily ' + day:
        seed = ((seed ^ ord(c)) * 16777619) & 0xFFFFFFFF
    return seed - 2**32 if seed >= 2**31 else seed


def daily_game(day):
    """The daily game of a day like 2026-12-25, played by tools/bots.cpp: moves (slot or -1 for a cut, kind, dealt, cells), score, pairs."""
    # On a Mac the plain g++ is clang, which lacks a header the bots use.
    gcc = next(c for c in ('g++-15', 'g++-14', 'g++-13', 'g++-12', 'g++') if shutil.which(c))
    bots = os.path.join(tempfile.mkdtemp(), 'bots')
    subprocess.run([gcc, '-O3', '-std=c++20', '-w', '-o', bots, os.path.join(HERE, 'bots.cpp')], check=True)
    out = subprocess.run([bots, 'moves', str(daily_seed(day))], capture_output=True, text=True, check=True).stdout
    *lines, end = out.strip().split('\n')
    moves = []
    for line in lines:
        slot, dealt, *cells = map(int, line.split())
        straight = len({c % 7 for c in cells}) == 1 or len({c // 7 for c in cells}) == 1
        moves.append((slot, {1: '1', 2: '2', 3: 'I' if straight else 'L'}[len(cells)], dealt, cells))
    return (moves, *map(int, end.split()[1:]))


def old_save(version):
    """What this version of the app left on a device: 12 solved levels, level 13 half done and an Endless game. Made by playing that version in a browser (the hints were raised to 7)."""
    return json.load(open(os.path.join(HERE, 'old-saves', f'{version}.json')))


def day_save(day, row):
    """Someone who took `row` rewards in a row, the last one on the day before `day`."""
    now, d = int(time.time() * 1000), datetime.date.fromisoformat(day)
    before = lambda n: (d - datetime.timedelta(n)).isoformat()
    wallet = {'lives': 5, 'hints': 3, 'born': now - 9 * 86400000, 'seen': now, 'giftDay': before(1), 'giftRow': row, 'giftFrom': before(row), 'gifts': row}
    return {'v': 1, 'seen': ['privacy'], 'solved': list(range(30)), 'asks': 9, 'askedAt': now, 'wallet': wallet}


def over_save(day, row):
    """Today's daily puzzle has just come to its end, after `row` days in a row. Its counting begins as the screen opens."""
    game = json.load(open(os.path.join(HERE, 'daily-over.json')))
    before = [(datetime.date.fromisoformat(day) - datetime.timedelta(i + 1)).isoformat() for i in range(row)]
    save = day_save(day, 1)
    save['wallet']['giftDay'] = day
    rules = ['privacy', 'match', 'turn', 'mirror', 'once', 'cut', 'bridge', 'lives', 'stone', 'both', 'order', 'layers', 'fifth']
    return {**save, 'seen': rules, 'daily': {'day': day, 'game': game}, 'results': [{'day': d, 'score': 200, 'log': [1]} for d in before]}


def holds(save, **what):
    """Compares things in the wallet of a save. minutes: of unlimited lives, some of which may be over already."""
    w = save['wallet']
    has = {**w, 'minutes': (w.get('freeUntil', 0) / 1000 - time.time()) / 60}
    for k, v in what.items():
        if not (any(m - 4 < has[k] <= m + 0.2 for m in v) if k == 'minutes' else has[k] == v):
            raise RuntimeError(f'{k} should be {v} and is {has[k]}')


def kept(old, new):
    """Everything an old save held must still be there after the update."""
    for k in ('solved', 'best', 'album'):
        if old[k] != new[k]:
            raise RuntimeError(f'{k} was {old[k]} and is {new[k]}')
    if new['open']['12']['game']['cells'] != old['open']['12']['game']['cells'] or new['endless']['cells'] != old['endless']['cells']:
        raise RuntimeError('a game that was begun has changed')
    # Where a lost Endless game goes on from, since version 6.
    if old.get('stage') and (new.get('stage') or {}).get('cells') != old['stage']['cells']:
        raise RuntimeError('the checkpoint of Endless is gone')
    if not set(old['seen']) <= set(new['seen']):
        raise RuntimeError(f'the cards seen were {old["seen"]} and are {new["seen"]}')

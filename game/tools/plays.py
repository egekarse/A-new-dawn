"""What the two phone tests share: the levels, how to turn and drop a piece, and the moves of a whole daily game."""
import json, os, shutil, subprocess, tempfile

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


def drop(board, w, density, kind, dealt, cells):
    """How often to turn a piece, and where the finger lets it go. dealt: the turns it already has."""
    u = (board[2] - board[0]) / w
    at = [(c % w, c // w) for c in cells]
    turns = next(r for r in range(4) if turned(PIECES[kind], dealt + r) == norm(at))
    x0, y0 = min(x for x, _ in at), min(y for _, y in at)
    pw, ph = (max(x for x, _ in at) - x0 + 1) * u, (max(y for _, y in at) - y0 + 1) * u
    # The piece floats above the finger, so the finger ends lower.
    return turns, board[0] + x0 * u + pw / 2, board[1] + y0 * u + ph + 46 * density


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

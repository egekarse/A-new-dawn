"""Plays the installed APK on an Android emulator with real touches, and saves pictures and timings in ./phone.

Needs adb and one running emulator:  python3 tools/phone.py tipatip.apk
"""
import json, os, re, subprocess, sys, tempfile, time
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
LEVELS = json.load(open(os.path.join(HERE, '../src/data/levels.json')))
PIECES = {'1': [(0, 0)], '2': [(0, 0), (1, 0)], 'I': [(0, 0), (1, 0), (2, 0)], 'L': [(0, 0), (1, 0), (0, 1)]}
OUT = 'phone'
os.makedirs(OUT, exist_ok=True)
failed = []


def adb(*a, raw=False):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=120)
    return r.stdout if raw else r.stdout.decode(errors='replace')


def sh(c):
    return adb('shell', c)


def shot(name):
    open(f'{OUT}/{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', raw=True))


def nodes():
    """Everything on screen: (label, id, x0, y0, x1, y1)."""
    for _ in range(4):
        sh('uiautomator dump /sdcard/ui.xml')
        xml = sh('cat /sdcard/ui.xml')
        if '<hierarchy' in xml:
            out = []
            for n in ET.fromstring(xml[xml.index('<?xml'):]).iter('node'):
                box = tuple(int(v) for v in re.findall(r'-?\d+', n.get('bounds')))
                out.append((n.get('content-desc') or n.get('text') or '', n.get('resource-id') or '', *box))
            sh('rm /sdcard/ui.xml')
            return out
        time.sleep(0.5)
    raise RuntimeError('no screen content')


def find(pattern, by=0, wait=6):
    end = time.time() + wait
    while True:
        hits = [n for n in nodes() if re.search(pattern, n[by])]
        if hits:
            return hits[-1][2:]
        if time.time() > end:
            raise RuntimeError(f'not on screen: {pattern}')


def tap(box):
    sh(f'input tap {(box[0] + box[2]) // 2} {(box[1] + box[3]) // 2}')


def check(name, f):
    try:
        f()
        print('ok  ', name, flush=True)
    except Exception as e:
        failed.append(name)
        print('FAIL', name, e, flush=True)
        shot('fail-' + re.sub(r'\W+', '-', name))


norm = lambda p: sorted((x - min(a for a, _ in p), y - min(b for _, b in p)) for x, y in p)


def turned(p, n):
    for _ in range(n):
        p = [(-y, x) for x, y in p]
    return norm(p)


def move(screen, w, density, slot, kind, dealt, cells):
    """Turns a piece of the tray until it matches the cells, and drags it there. dealt: the turns it already has."""
    box = lambda name: next(n[2:] for n in screen if n[1].endswith(name))
    board, piece = box('board'), box(f'piece-{slot}')
    u = (board[2] - board[0]) / w
    at = [(c % w, c // w) for c in cells]
    for _ in range(next(r for r in range(4) if turned(PIECES[kind], dealt + r) == norm(at))):
        tap(piece)
        time.sleep(0.25)
    x0, y0 = min(x for x, _ in at), min(y for _, y in at)
    pw, ph = (max(x for x, _ in at) - x0 + 1) * u, (max(y for _, y in at) - y0 + 1) * u
    # The piece floats above the finger, so the finger ends lower.
    tx, ty = board[0] + x0 * u + pw / 2, board[1] + y0 * u + ph / 2 + ph / 2 + 46 * density
    sh(f'input swipe {(piece[0] + piece[2]) // 2} {(piece[1] + piece[3]) // 2} {tx:.0f} {ty:.0f} 450')
    time.sleep(0.5)


def cut(screen, w, cell):
    board = next(n[2:] for n in screen if n[1].endswith('board'))
    u = (board[2] - board[0]) / w
    sh(f'input tap {board[0] + (cell % w + 0.5) * u:.0f} {board[1] + (cell // w + 0.5) * u:.0f}')
    time.sleep(1)


def solve(i, density):
    level = LEVELS[i]
    w = level['b'].index('/')
    tray = list(level['p'])
    for kind, *cells in level['a']:
        screen = nodes()
        if kind == 'x':
            # Scissors come on by themselves once no piece is left.
            if any(tray):
                tap(find('^Scissors'))
                time.sleep(0.3)
            cut(screen, w, cells[0])
            continue
        slot = tray.index(kind)
        tray[slot] = None
        move(screen, w, density, slot, kind, 0, cells)


def daily(density):
    """Plays today's whole daily game the way tools/bots.cpp would, over its first stone, and shares the result."""
    seed = 2166136261
    for c in 'daily ' + sh('date +%F').strip():
        seed = ((seed ^ ord(c)) * 16777619) & 0xFFFFFFFF
    bots = os.path.join(tempfile.mkdtemp(), 'bots')
    subprocess.run(['g++', '-O3', '-std=c++20', '-w', '-o', bots, os.path.join(HERE, 'bots.cpp')], check=True)
    *moves, end = subprocess.run([bots, 'moves', str(seed - 2**32 if seed >= 2**31 else seed)], capture_output=True, text=True, check=True).stdout.split('\n')[:-1]
    score, pairs = end.split()[1:]
    tap(find(r'^Daily\.'))
    time.sleep(1.5)
    screen = nodes()
    counting = stone = False
    for line in moves:
        slot, dealt, *cells = map(int, line.split())
        if slot < 0:
            tap(find('^Scissors'))
            time.sleep(0.3)
            cut(screen, 7, cells[0])
        else:
            straight = len({c % 7 for c in cells}) == 1 or len({c // 7 for c in cells}) == 1
            move(screen, 7, density, slot, {1: '1', 2: '2', 3: 'I' if straight else 'L'}[len(cells)], dealt, cells)
        fresh_count = any('5 pairs until' in x[0] for x in nodes())
        counting |= not fresh_count
        if counting and fresh_count and not stone:
            # The counter has started again, so the first stone is down.
            stone = True
            time.sleep(1)
            shot('stone')
    time.sleep(2)
    shot('daily-over')
    find(f'^{score}$')
    find(f'^{pairs}$')
    if not stone:
        raise RuntimeError('no stone')
    tap(find('^Share$'))
    time.sleep(3)
    shot('share')
    top = sh('dumpsys activity activities | grep -E "ResumedActivity"')
    print('on top while sharing:', top.strip())
    text = [n[0] for n in nodes() if 'Tıpatıp' in n[0]]
    print('text offered:', text)
    if PKG in top:
        raise RuntimeError('no share sheet')
    sh('input keyevent BACK')
    time.sleep(1)
    find('^Share$')
    # The bar at the bottom of the phone is called Home as well; the button is the largest.
    tap(max((n[2:] for n in nodes() if n[0] == 'Home'), key=lambda b: (b[2] - b[0]) * (b[3] - b[1])))
    time.sleep(1)


def fresh(size=None, density=420):
    sh(f'am force-stop {PKG}')
    sh(f'wm size {size}' if size else 'wm size reset')
    sh(f'wm density {density}')
    time.sleep(1)


# A slow emulator likes to say that its own home screen hangs. That would cover the game.
sh('settings put global hide_error_dialogs 1')
sh('am force-stop com.google.android.apps.nexuslauncher')
adb('install', '-r', sys.argv[1])
PKG = re.search(r'com\.\w+\.game', sh('pm list packages -3'))[0]
time.sleep(20)
print('permissions:', re.findall(r'(android\.permission\.\w+)', sh(f'dumpsys package {PKG} | grep -A20 "requested permissions"')))
adb('logcat', '-c')

times = []
for _ in range(4):
    sh(f'am force-stop {PKG}')
    time.sleep(1)
    m = re.search(r'TotalTime: (\d+)', sh(f'am start -W -n {PKG}/.MainActivity'))
    times.append(int(m[1]) if m else -1)
print('cold start ms:', times)

DEN = int(re.findall(r'\d+', sh('wm density'))[-1]) / 160
time.sleep(2)
check('home', lambda: (find(r'^(Play|Levels)\.'), shot('home')))
check('open level 1', lambda: (tap(find(r'^(Play|Levels)\.')), time.sleep(1), shot('level-1')))


def slow_drag():
    """Moves the first piece by hand, step by step, with a picture on the way."""
    screen = nodes()
    p = next(n[2:] for n in screen if n[1].endswith('piece-0'))
    b = next(n[2:] for n in screen if n[1].endswith('board'))
    x, y = (p[0] + p[2]) // 2, (p[1] + p[3]) // 2
    u = (b[2] - b[0]) / 5
    tx, ty = b[0] + 4.5 * u, b[1] + 4 * u + 46 * DEN
    sh(f'input motionevent DOWN {x} {y}')
    for i in range(1, 11):
        sh(f'input motionevent MOVE {x + (tx - x) * i / 10:.0f} {y + (ty - y) * i / 10:.0f}')
    time.sleep(0.4)
    shot('drag-held')
    sh(f'input motionevent UP {tx:.0f} {ty:.0f}')
    shot('drag-up')
    time.sleep(1.5)
    shot('drag-done')
    tap(find(r'^Next level$'))
    time.sleep(0.6)


check('drag step by step', slow_drag)
sh(f'dumpsys gfxinfo {PKG} reset')
for i in range(1, 12):
    check(f'solve level {i + 1}', lambda i=i: (solve(i, DEN), time.sleep(0.8), i in (1, 6) and shot(f'won-{i + 1}'), tap(find(r'^Next level$')), time.sleep(0.6)))
g = sh(f'dumpsys gfxinfo {PKG}')
print('\n'.join(re.findall(r'(?:Total frames|Janky frames|\d+th percentile|\d+th gpu percentile).*', g)[:14]))

check('back to the list', lambda: (sh('input keyevent BACK'), time.sleep(0.8), find('^Level 14$'), shot('levels')))
check('back to home', lambda: (sh('input keyevent BACK'), time.sleep(0.8), find(r'^Endless\.')))
check('progress survives a restart', lambda: (sh(f'am force-stop {PKG}'), sh(f'am start -W -n {PKG}/.MainActivity'), time.sleep(2), find(r'^Levels\. 1[12] of')))
check('endless', lambda: (tap(find(r'^Endless\.')), time.sleep(1.2), shot('endless'), sh('input keyevent BACK'), time.sleep(0.8)))
check('a whole daily game, its stone and sharing it', lambda: daily(DEN))
check('settings', lambda: (tap(find('^Settings$')), time.sleep(1), shot('settings'), sh('input keyevent BACK'), time.sleep(0.8)))
check('shapes', lambda: (tap(find(r'^Shapes\.')), time.sleep(1), shot('shapes'), sh('input keyevent BACK'), time.sleep(0.8)))


def fold():
    """Opens the phone in the middle of a game and closes it again."""
    tap(find(r'^Endless\.'))
    time.sleep(1)
    for name, size, density in [('fold-open', '1840x2208', 374), ('fold-cover', '968x2376', 420), ('small', '720x1280', 320)]:
        sh(f'wm size {size}')
        sh(f'wm density {density}')
        time.sleep(3)
        find('board', by=1)
        shot(name)
        screen = nodes()
        pieces = sorted((n for n in screen if 'piece-' in n[1]), key=lambda n: n[1])
        if name == 'fold-open':
            b = next(n[2:] for n in screen if n[1].endswith('board'))
            p = pieces[0][2:]
            sh(f'input swipe {(p[0] + p[2]) // 2} {(p[1] + p[3]) // 2} {(b[0] + b[2]) // 2} {b[1] + (b[3] - b[1]) * 0.7:.0f} 450')
            time.sleep(1)
            shot('fold-played')
            tray = [n[:2] for n in sorted((n for n in nodes() if 'piece-' in n[1]), key=lambda n: n[1])]
        elif [n[:2] for n in pieces] != tray:
            raise RuntimeError(f'the tray changed while folding: {tray}, {pieces}')
    sh('wm size reset')
    sh('wm density reset')
    time.sleep(3)
    find('board', by=1)


check('unfold during a game', fold)
sh('cmd uimode night yes')
time.sleep(2)
shot('dark')
sh('cmd uimode night no')

mem = re.search(r'TOTAL PSS:\s+(\d+)', sh(f'dumpsys meminfo {PKG}'))
print('memory MB:', int(mem[1]) // 1024 if mem else '?')
log = adb('logcat', '-d')
open(f'{OUT}/logcat.txt', 'w').write(log)
bad = [l for l in log.splitlines() if re.search(r'Process: PKG|>>> PKG|ReactNativeJS.*(Error|Warn)|ANR in PKG'.replace('PKG', PKG), l)]
print('crashes and script errors:', len(bad), *bad[:10], sep='\n')
if failed:
    pid = sh(f'pidof {PKG}').strip()
    print('\n'.join('LOG ' + l[:400] for l in adb('logcat', '-d', f'--pid={pid}').splitlines() if 'ReactNativeJS' in l or re.search(r' [EW] ', l))[-9000:])
print('failed:', failed)
sys.exit(bool(failed or bad))

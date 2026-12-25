"""Plays the installed APK on an Android emulator with real fingers, several at once, and saves pictures in ./phone.

Needs adb, one running emulator that allows root, and answers.json from scripts/answers.mts:
    python3 scripts/phone.py ikilim.apk
"""
import json, math, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

PKG = 'app.ikilim'
OUT = 'phone'
HERE = os.path.dirname(os.path.abspath(__file__))
ANSWERS = json.load(open(os.path.join(HERE, '..', 'answers.json')))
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


def find(pattern, by=0, wait=8):
    end = time.time() + wait
    while True:
        seen = nodes()
        hits = [n for n in seen if re.search(pattern, n[by])]
        if hits:
            return hits[-1][2:]
        if time.time() > end:
            raise RuntimeError(f'not on screen: {pattern}. There is: {[n[0] or n[1] for n in seen if n[0] or n[1]][:25]}')


def middle(b):
    return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2


def tap(b):
    x, y = middle(b)
    sh(f'input tap {x:.0f} {y:.0f}')


def check(name, f):
    try:
        f()
        print('ok  ', name, flush=True)
    except Exception as e:
        failed.append(name)
        print('FAIL', name, e, flush=True)
        shot('fail-' + re.sub(r'\W+', '-', name))
        # Start afresh, so that one failure does not drag the next checks down.
        sh('wm size reset'); sh('wm density reset'); sh(f'am force-stop {PKG}'); sh(f'am start -W -n {PKG}/.MainActivity'); time.sleep(3)


# Fingers. "input tap" has only one, so these write to the touch screen itself.
class Hand:
    def __init__(self):
        listing = sh('getevent -pl')
        device = next(d for d in listing.split('add device')[1:] if re.search(r'multi_touch_1"', d))
        self.dev = re.search(r'/dev/input/event\d+', device)[0]
        self.max = [int(re.search(rf'ABS_MT_POSITION_{a}.*?max (\d+)', device)[1]) for a in 'XY']
        self.w, self.h = map(int, re.findall(r'\d+', sh('wm size'))[-2:])
        self.down = {}
        self.count = 100

    def send(self, events):
        lines = [f'sendevent {self.dev} {t} {c} {v}' for t, c, v in events] + [f'sendevent {self.dev} 0 0 0']
        sh('; '.join(lines))

    def at(self, x, y):
        return [(3, 53, round(x / self.w * self.max[0])), (3, 54, round(y / self.h * self.max[1]))]

    def press(self, *points):
        """points: (finger, x, y). All of them land in the same moment."""
        e = []
        for k, x, y in points:
            self.count += 1
            e += [(3, 47, k), (3, 57, self.count), *self.at(x, y), (3, 58, 80), (3, 48, 5)]
            self.down[k] = True
        self.send(e + [(1, 330, 1)])

    def move(self, k, x, y):
        self.send([(3, 47, k), *self.at(x, y)])

    def lift(self, *ks):
        e = []
        for k in ks:
            e += [(3, 47, k), (3, 57, -1)]
            self.down.pop(k, None)
        self.send(e + ([] if self.down else [(1, 330, 0)]))


def sit(hand, thumb=None):
    red, blue = find('seat-red', by=1), find('seat-blue', by=1)
    hand.press((0, *middle(red)), (1, *middle(blue)))
    time.sleep(0.1)
    hand.lift(0, 1)
    time.sleep(2.9)
    # While a game runs its clock never stands still, and the screen reader only works on a still screen.
    # So the board's place comes from the two edges beside it.
    return red[0], blue[1], red[2], blue[3]


def grid(n, w, h):
    """The same sums as gridFor in src/core/weave.ts."""
    return min((c for c in range(1, n + 1) if n % c == 0), key=lambda c: abs(math.log((w / c) / (h / (n / c)) / 0.8)))


def tile_places(r, den, b):
    if r['kind'] == 'thread':
        b = (b[0], b[1] + 26 * den, b[2], b[3] - 26 * den)
    n = len(r['tiles'])
    cols = r.get('cols') or grid(n, b[2] - b[0], b[3] - b[1])
    rows = n // cols
    return [(b[0] + (b[2] - b[0]) * (i % cols + 0.5) / cols, b[1] + (b[3] - b[1]) * (i // cols + 0.5) / rows) for i in range(n)]


def play_round(hand, r, name, den, rest, area):
    """`rest` is how far down a resting thumb lies, or None."""
    at = tile_places(r, den, area)
    shot(name)
    if rest:
        # A thumb resting on the red edge must not get in the way of anything.
        hand.press((5, hand.w * 0.2, rest))
    if r['kind'] == 'match':
        # The board closes after ten seconds. Any touch opens it.
        time.sleep(10); shot(name + '-closed')
        hand.press((0, hand.w * 0.4, hand.h * 0.5)); hand.lift(0); time.sleep(0.5)
        x, y = at[r['answer']]
        hand.press((0, x - 30 * den / 2.6, y))
        time.sleep(0.3)
        hand.press((1, x + 40 * den / 2.6, y + 20))
        time.sleep(0.6)
        shot(name + '-found')
        # Fingers that stay down must not answer the next round.
        time.sleep(1.4)
        hand.lift(0, 1)
    elif r['kind'] == 'trail':
        for i in r['order'][1:]:
            hand.press((0, *at[i]))
            hand.lift(0)
            time.sleep(0.1)
        time.sleep(1.2)
    elif r['kind'] == 'thread':
        path = [at[i] for i in r['path']]
        hand.press((0, *path[0]))
        for a, z in zip(path, path[1:]):
            for f in (0.35, 0.7, 1):
                hand.move(0, a[0] + (z[0] - a[0]) * f, a[1] + (z[1] - a[1]) * f)
            if z == path[-2]:
                shot(name + '-drawing')
        hand.lift(0)
        time.sleep(1.4)
    if rest:
        hand.lift(5)


def tap_text(p, **k):
    tap(find(p, **k))
    time.sleep(0.9)


sh('settings put global hide_error_dialogs 1')
# Android explains full screen once per app. A person taps "Got it"; here it would sit on top of the game.
sh('settings put secure immersive_mode_confirmations confirmed')
sh('am force-stop com.google.android.apps.nexuslauncher')
print(adb('install', '-r', sys.argv[1]).strip())
adb('root')
time.sleep(4)
adb('wait-for-device')
time.sleep(14)
print('permissions:', re.findall(r'(android\.permission\.\w+)', sh(f'dumpsys package {PKG} | grep -A20 "requested permissions"')))
adb('logcat', '-c')

times = []
for _ in range(4):
    sh(f'am force-stop {PKG}')
    time.sleep(1)
    m = re.search(r'TotalTime: (\d+)', sh(f'am start -W -n {PKG}/.MainActivity'))
    times.append(int(m[1]) if m else -1)
print('cold start ms:', times)
den = int(re.findall(r'\d+', sh('wm density'))[-1]) / 160
hand = Hand()
time.sleep(2)


def guide():
    shot('learn-1')
    time.sleep(1.4)
    shot('learn-1-tipped')
    tap_text('^Next$'); shot('learn-2')
    sh('input keyevent BACK'); time.sleep(0.6)
    find('^Two pictures, one tile$')
    tap_text('^Next$'); tap_text('^Next$'); shot('learn-3')
    tap_text('^Next$'); shot('learn-4')
    # Leave the guide by its button, then the first game by Back.
    tap(find('^Play a first game$')); time.sleep(1.2); shot('ready')
    sh('input keyevent BACK'); time.sleep(1)
    find('^Today')
    shot('home')


check('guide', guide)


def daily():
    today = sh('date +%Y-%m-%d').strip()
    rounds = ANSWERS[today]
    sh(f'dumpsys gfxinfo {PKG} reset')
    tap_text('^Today|Today’s weave')
    for i, r in enumerate(rounds):
        area = sit(hand)
        play_round(hand, r, f'daily-{i + 1}-{r["kind"]}', den, area[3] + 30 * den if i else None, area)
        print('    round', i + 1, r['kind'], flush=True)
        if i == 1:
            print('    brightness:', re.findall(r'(?:mScreenBrightnessOverride\w*|screenBrightness)\s*=\s*[\w.\-]+', sh('dumpsys display') + sh('dumpsys window'))[:4])
    time.sleep(1.5)
    find('^No snags$')
    shot('result')


check('daily weave, five rounds without a snag', daily)


def low_thumb():
    """The same with a thumb in the strip where Android waits for its own swipe up."""
    sh(f'am force-stop {PKG}'); sh(f'am start -W -n {PKG}/.MainActivity'); time.sleep(3)
    rounds = ANSWERS[sh('date +%Y-%m-%d').strip()]
    tap_text('^Today|Today’s weave')
    for i, r in enumerate(rounds[:2]):
        area = sit(hand)
        play_round(hand, r, f'low-{i + 1}-{r["kind"]}', den, hand.h * 0.985, area)
    find('seat-red', by=1)
    sh(f'am force-stop {PKG}'); sh(f'am start -W -n {PKG}/.MainActivity'); time.sleep(3)


g = sh(f'dumpsys gfxinfo {PKG}')
print('\n'.join(re.findall(r'(?:Total frames|Janky frames|\d+th percentile).*', g)[:7]))


def at_home():
    find('^One phone. Two views.$')


def lower():
    """The last row of the first screen is below the edge on most phones."""
    at_home()
    sh(f'input swipe {hand.w // 2} {hand.h * 0.75:.0f} {hand.w // 2} {hand.h * 0.3:.0f} 300'); time.sleep(0.8)


def hide_keyboard():
    if 'mInputShown=true' in sh('dumpsys input_method'):
        sh('input keyevent BACK'); time.sleep(0.9)


def naming():
    tap(find('^word$', by=1)); time.sleep(1.2)
    sh('input text angry%sant'); time.sleep(0.8); shot('naming')
    hide_keyboard(); tap_text('^Save$')
    tap_text('^Home$')
    at_home()


check('naming a motif', naming)


def pausing():
    tap_text('^Match\\.')
    sit(hand)
    shot('match')
    sh('input keyevent BACK'); time.sleep(0.6); shot('paused')
    find('^Paused$')
    tap_text('^Carry on$')
    sh('input keyevent BACK'); time.sleep(0.5)
    sh('input keyevent BACK'); time.sleep(0.9)
    at_home()


check('Back pauses first, then leaves', pausing)


def note():
    tap_text('^Secret note', wait=8)
    tap(find('note-red', by=1)); time.sleep(1); sh('input text Dinner?'); time.sleep(0.4)
    tap(find('note-blue', by=1)); time.sleep(0.6); sh('input text My%splace'); time.sleep(0.6); shot('note-typing')
    hide_keyboard(); shot('note')
    tap(find('^Share$')); time.sleep(4); shot('note-sharing')
    files = sh(f'find /data/data/{PKG}/cache -name "*.png"').split()
    print('    shared pictures:', files)
    assert files, 'no picture was made'
    adb('pull', files[-1], f'{OUT}/note-card.png')
    sh('input keyevent BACK'); time.sleep(0.8); sh('input keyevent BACK'); time.sleep(0.8)


check('secret note is drawn and shared', note)


def kilim():
    sh(f'am force-stop {PKG}'); sh(f'am start -W -n {PKG}/.MainActivity'); time.sleep(3)
    lower()
    sh(f'rm -rf /data/data/{PKG}/cache/*.png /data/data/{PKG}/cache/ReactNative-snapshot*')
    tap_text('^Our kilim$'); shot('kilim')
    tap(find('^Share$')); time.sleep(4)
    files = sh(f'find /data/data/{PKG}/cache -name "*.png"').split()
    assert files, 'no picture was made'
    adb('pull', files[-1], f'{OUT}/kilim-card.png')
    sh('input keyevent BACK'); time.sleep(0.8); sh('input keyevent BACK'); time.sleep(0.8)
    lower(); tap_text('^Our words$'); find('angry ant'); shot('words')
    sh('input keyevent BACK'); time.sleep(0.8)


check('progress survives a restart, kilim is shared', kilim)


def tilt():
    """Settings, then the help for people who cannot lean: hold an edge and the board tips."""
    lower(); tap_text('^Settings$'); shot('settings')
    sh(f'input swipe {hand.w // 2} {hand.h * 0.75:.0f} {hand.w // 2} {hand.h * 0.4:.0f} 300'); time.sleep(0.6)
    tap_text('^Tilt it for me')
    sh('input keyevent BACK'); time.sleep(0.9)
    sh(f'input swipe {hand.w // 2} {hand.h * 0.4:.0f} {hand.w // 2} {hand.h * 0.8:.0f} 300'); time.sleep(0.8)
    tap_text('^Match\\.'); sit(hand)
    for side, x, y in (('red', 0.4, 0.955), ('blue', 0.955, 0.5)):
        hand.press((0, hand.w * x, hand.h * y)); time.sleep(0.6); shot(f'tilt-{side}'); hand.lift(0); time.sleep(0.5)
    sh('input keyevent BACK'); time.sleep(0.5); sh('input keyevent BACK'); time.sleep(0.8)


check('tilting help', tilt)


def fold():
    """Opens the phone in the middle of a game and closes it again."""
    tap_text('^Thread\\.'); sit(hand)
    for name, size, density in [('fold-open', '1840x2208', 374), ('fold-cover', '968x2376', 420), ('small', '720x1280', 320)]:
        sh(f'wm size {size}'); sh(f'wm density {density}'); time.sleep(3)
        shot(name)
        # Still the same game if Back pauses it. A restarted app would be at home.
        sh('input keyevent BACK'); time.sleep(0.8); find('^Paused$'); tap_text('^Carry on$')
    sh('wm size reset'); sh('wm density reset'); time.sleep(3)


check('unfold during a game', fold)
check('a thumb at the very bottom', low_thumb)

mem = re.search(r'TOTAL PSS:\s+(\d+)', sh(f'dumpsys meminfo {PKG}'))
print('memory MB:', int(mem[1]) // 1024 if mem else '?')
log = adb('logcat', '-d')
open(f'{OUT}/logcat.txt', 'w').write(log)
bad = [l for l in log.splitlines() if re.search(r'FATAL EXCEPTION|ReactNativeJS.*(Error|Warn)|ANR in ' + PKG, l)]
print('crashes and script errors:', len(bad), *bad[:10], sep='\n')
print('failed:', failed)
sys.exit(bool(failed or bad))

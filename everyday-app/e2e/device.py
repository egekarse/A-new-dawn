#!/usr/bin/env python3
"""Walks the real Android app on an emulator or phone, over adb.

    python3 e2e/device.py app-release.apk

Checks that it starts, counts, saves, draws, survives a restart and copes with a foldable being opened.
Screenshots go to shots/device/.
"""
# The emulator is an American phone, so lengths here are in inches.
import pathlib, re, subprocess, sys, time
import xml.etree.ElementTree as ET

APP = 'com.egekarse.karis'
OUT = pathlib.Path('shots/device')
OUT.mkdir(parents=True, exist_ok=True)


def adb(*a, binary=False, check=True):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=120)
    if check and r.returncode:
        sys.exit(f'adb {" ".join(a)}: {r.stderr.decode()}')
    return r.stdout if binary else r.stdout.decode(errors='replace')


def shot(name):
    (OUT / f'{name}.png').write_bytes(adb('exec-out', 'screencap', '-p', binary=True))
    print('shot ', name, flush=True)


def picture():
    raw = adb('exec-out', 'screencap', binary=True)
    w, h = int.from_bytes(raw[:4], 'little'), int.from_bytes(raw[4:8], 'little')
    return w, h, raw[len(raw) - w * h * 4:]


def differs(a, b):
    """Share of the screen, status bar left out, that is clearly another colour. Looks at every third pixel."""
    if a[:2] != b[:2]:
        return 1.0
    w, h = a[:2]
    seen = off = 0
    for y in range(h // 16, h, 3):
        p, q = a[2][y * w * 4:(y + 1) * w * 4], b[2][y * w * 4:(y + 1) * w * 4]
        seen += w // 3
        if p != q:
            off += sum(any(abs(p[x + i] - q[x + i]) > 48 for i in range(3)) for x in range(0, w * 4 - 11, 12))
    return off / seen


def box(n):
    return tuple(map(int, re.findall(r'-?\d+', n.get('bounds'))))


def texts(node, out):
    if node.get('text') and node.get('package') == APP:
        out.append((node.get('text'), box(node)))
    for c in node:
        texts(c, out)
    return out


problems = []


def tidy(name):
    """No two pieces of text on top of each other, and none off the sides of the screen."""
    shot(name)
    # Compressed leaves out what a screen reader is told to skip, such as the screen under an open page.
    seen = nodes('--compressed')
    got = [t for n in seen[:1] for t in texts(n, [])]
    if not got:
        problems.append(f'{name}: no text on the screen')
    wide = max((b[2] for n in seen for b in [box(n)]), default=0)
    for i, (a, p) in enumerate(got):
        if p[0] < 0 or p[2] > wide:
            problems.append(f'{name}: "{a}" runs off the screen {p}')
        for b, q in got[i + 1:]:
            w, h = min(p[2], q[2]) - max(p[0], q[0]), min(p[3], q[3]) - max(p[1], q[1])
            if w > 4 and h > 4:
                problems.append(f'{name}: "{a}" {p} overlaps "{b}" {q}')


def nodes(*how):
    for _ in range(6):
        adb('shell', 'rm', '-f', '/sdcard/ui.xml')
        adb('shell', 'uiautomator', 'dump', *how, '/sdcard/ui.xml', check=False)
        xml = adb('exec-out', 'cat', '/sdcard/ui.xml', check=False)
        try:
            return list(ET.fromstring(xml[xml.index('<hierarchy'):].strip()).iter('node'))
        except (ValueError, ET.ParseError):
            time.sleep(1)
    return []


def find(what, tries=12):
    """A node by test id, or by its label or text."""
    for _ in range(tries):
        seen = nodes()
        # A slow emulator's own launcher can stop responding and cover the app. If it is Karış itself, that is a failure.
        for n in seen:
            if n.get('resource-id') == 'android:id/alertTitle' and 'responding' in n.get('text'):
                if 'Karış' in n.get('text'):
                    sys.exit(n.get('text'))
                print('note ', n.get('text'), flush=True)
                x0, y0, x1, y1 = next(box(b) for b in seen if b.get('resource-id') == 'android:id/aerr_wait')
                adb('shell', 'input', 'tap', str((x0 + x1) // 2), str((y0 + y1) // 2))
        for n in reversed(seen):
            label = n.get('content-desc') or n.get('text') or ''
            if n.get('resource-id') == what or label == what or label.startswith(what + ':'):
                x0, y0, x1, y1 = map(int, re.findall(r'\d+', n.get('bounds')))
                if x1 > x0 and y1 > y0:
                    return (x0 + x1) // 2, (y0 + y1) // 2
        time.sleep(1)
    shot('missing')
    print([(n.get('resource-id'), n.get('content-desc'), n.get('text')) for n in nodes() if n.get('text') or n.get('content-desc')])
    print('\n'.join(problems))
    alive()
    sys.exit(f'not found: {what}')


def tap(what, times=1):
    x, y = find(what)
    for _ in range(times):
        adb('shell', 'input', 'tap', str(x), str(y))
        time.sleep(0.35)
    time.sleep(0.5)


def alive():
    log = adb('logcat', '-d', '-s', 'AndroidRuntime:E', 'ReactNativeJS:E', 'ReactNativeJS:W')
    lines = [l for l in log.splitlines() if not l.startswith('-')]
    print('\n'.join(lines[:60]))
    if not adb('shell', 'pidof', APP, check=False).strip():
        sys.exit('the app is not running')
    if f'ANR in {APP}' in adb('logcat', '-d', '-s', 'ActivityManager:E'):
        sys.exit('the app stopped responding')
    if lines:
        sys.exit('the app logged an error')


def launch():
    adb('shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1')
    time.sleep(4)


# The emulator's own launcher often hangs just after a cold start and its warning covers everything.
# Give it time, and keep such warnings off the screen. alive() reads the log for one about Karış.
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
time.sleep(25)
adb('install', '-r', sys.argv[1])
adb('logcat', '-c')
launch()
tidy('01-start')
tap('start-go')
tap('height')
adb('shell', 'input', 'text', '70')
tidy('02-height')
tap('height-next')
tidy('03-guess')
tap('start-skip')
tap('hop-field', 4)
tap('part-0.5')
tidy('04-measured')
tap('measure-save')
tidy('05-save')
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
alive()
tap('tab-fit')
tap('example')
time.sleep(1)
tidy('06-fit')
adb('shell', 'input', 'swipe', '500', '1500', '500', '700', '300')
time.sleep(1)
tap('Front door')
time.sleep(3)
tidy('07-door')
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
tap('tab-book')
tidy('08-notebook')

# Closing it for good and opening it again keeps everything.
adb('shell', 'am', 'force-stop', APP)
launch()
tap('tab-book')
find('Kitchen gap')
print('ok    kept after a restart')

# The keyboard must not cover the field being typed in, and back closes one thing at a time.
tap('Add place')
time.sleep(1)
tidy('08-add-place')
tap('Opening height, in')
adb('shell', 'input', 'text', '80')
time.sleep(1)
tidy('08-keyboard')
adb('shell', 'input', 'keyevent', 'BACK')
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
tap("Don't save")
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
find('hop-field')
print('ok    back closes one thing at a time')
adb('shell', 'input', 'swipe', '950', '330', '100', '330', '300')
time.sleep(1)
tap('Screen')
time.sleep(1)
tidy('08-ruler')
tap('tab-book')

# A foldable opened while the app is running, then closed again.
size = re.findall(r'Physical size: (\d+x\d+)', adb('shell', 'wm', 'size'))[0]
for name, wh in (('unfolded', '1768x2208'), ('unfolded-sideways', '2208x1768'), ('outer', '1080x2520')):
    adb('shell', 'wm', 'size', wh)
    time.sleep(3)
    for tab in ('measure', 'fit', 'book'):
        tap(f'tab-{tab}')
        tidy(f'09-{name}-{tab}')
adb('shell', 'wm', 'size', 'reset')

# Opening it can change the density too. A half-filled form must still be there.
density = re.findall(r'Physical density: (\d+)', adb('shell', 'wm', 'density'))[0]
tap('tab-book')
tap('Add place')
tap('Opening height, in')
adb('shell', 'input', 'text', '79.5')
adb('shell', 'input', 'keyevent', 'BACK')
adb('shell', 'wm', 'size', '1768x2208')
adb('shell', 'wm', 'density', '380' if density != '380' else '400')
time.sleep(4)
tidy('09-unfolded-form')
if not any('79.5' in (n.get('text') or '') for n in nodes()):
    problems.append('unfolding lost a half-filled form')
adb('shell', 'wm', 'size', 'reset')
adb('shell', 'wm', 'density', 'reset')
time.sleep(3)
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
tap("Don't save")

# Text and drawings must be redrawn for the new density too: compare with a fresh start at that density.
def three(name):
    out = []
    for tab in ('measure', 'fit', 'book'):
        tap(f'tab-{tab}')
        time.sleep(2)
        shot(f'{name}-{tab}')
        out.append(picture())
    return out


def restart():
    adb('shell', 'am', 'force-stop', APP)
    launch()


restart()
three('09-before')
adb('shell', 'wm', 'size', '1768x2208')
adb('shell', 'wm', 'density', '330')
time.sleep(4)
opened = three('09-opened')
restart()
for tab, a, b in zip(('measure', 'fit', 'book'), opened, three('09-fresh')):
    d = differs(a, b)
    print(f'differs {tab}: {d:.2%}', flush=True)
    if d > 0.002:
        problems.append(f'{tab}: {d:.2%} of the screen is drawn differently after unfolding than on a fresh start')
adb('shell', 'wm', 'size', 'reset')
adb('shell', 'wm', 'density', 'reset')
time.sleep(3)

# The largest text the phone offers.
adb('shell', 'settings', 'put', 'system', 'font_scale', '1.6')
time.sleep(3)
for tab in ('measure', 'fit', 'book'):
    tap(f'tab-{tab}')
    tidy(f'10-large-text-{tab}')
adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0')

# What a screen reader is given on the counting screen: the count first, then the length, and nothing from under a panel.
restart()
tap('hop-field', 3)
said = next((n.get('content-desc') for n in nodes() if n.get('resource-id') == 'hop-field'), '')
print('says ', said, flush=True)
if not said.startswith('3 '):
    problems.append(f'the counting screen says "{said}"')
tap('Settings')
time.sleep(1)
tap('Your hand')
time.sleep(1)
under = [n.get('content-desc') for n in nodes('--compressed') if n.get('content-desc') in ('Settings', 'Take one back', 'Your hand')]
if under:
    problems.append(f'a screen reader still reaches what is under the open page: {under}')
adb('shell', 'input', 'keyevent', 'BACK')
adb('shell', 'input', 'keyevent', 'BACK')

# The narrow outer screen of a foldable, the phone's largest text, both languages.
adb('shell', 'wm', 'size', '903x2315')
adb('shell', 'settings', 'put', 'system', 'font_scale', '2.0')
for lang, door, hand, settings in (('en-US', 'Front door', 'Your hand', 'Settings'), ('tr-TR', 'Dış kapı', 'Elinin ölçüsü', 'Ayarlar')):
    adb('shell', 'cmd', 'locale', 'set-app-locales', APP, '--locales', lang, check=False)
    restart()
    tap('hop-field', 4)
    tidy(f'11-{lang}-measure')
    tap('tab-fit')
    tidy(f'11-{lang}-fit')
    tap('tab-book')
    tidy(f'11-{lang}-book')
    tap(settings)
    time.sleep(1)
    tidy(f'11-{lang}-settings')
    tap(hand)
    time.sleep(1)
    tidy(f'11-{lang}-hand')
adb('shell', 'wm', 'size', 'reset')
adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0')
alive()
print('\n'.join(problems))
if problems:
    sys.exit(f'{len(problems)} layout problems')
print('all passed')

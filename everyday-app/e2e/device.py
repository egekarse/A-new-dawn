#!/usr/bin/env python3
"""Walks the real Android app on an emulator or phone, over adb.

    python3 e2e/device.py app-release.apk

Checks that it starts, counts, saves, draws, survives a restart and copes with a foldable being opened.
Screenshots go to shots/device/.
"""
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


def nodes():
    for _ in range(6):
        adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False)
        xml = adb('exec-out', 'cat', '/sdcard/ui.xml', check=False)
        try:
            return list(ET.fromstring(xml[xml.index('<hierarchy'):].strip()).iter('node'))
        except (ValueError, ET.ParseError):
            time.sleep(1)
    return []


def find(what, tries=12):
    """A node by test id, or by its label or text."""
    for _ in range(tries):
        for n in reversed(nodes()):
            label = n.get('content-desc') or n.get('text') or ''
            if n.get('resource-id') == what or label == what or label.startswith(what + ':'):
                x0, y0, x1, y1 = map(int, re.findall(r'\d+', n.get('bounds')))
                if x1 > x0 and y1 > y0:
                    return (x0 + x1) // 2, (y0 + y1) // 2
        time.sleep(1)
    shot('missing')
    print([(n.get('resource-id'), n.get('content-desc'), n.get('text')) for n in nodes() if n.get('text') or n.get('content-desc')])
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
    if lines:
        sys.exit('the app logged an error')


def launch():
    adb('shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1')
    time.sleep(4)


adb('install', '-r', sys.argv[1])
adb('logcat', '-c')
launch()
shot('01-start')
tap('start-go')
tap('height')
adb('shell', 'input', 'text', '178')
shot('02-height')
tap('height-next')
shot('03-guess')
tap('start-skip')
tap('hop-field', 4)
tap('part-0.5')
shot('04-measured')
tap('measure-save')
shot('05-save')
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
alive()
tap('tab-fit')
tap('example')
time.sleep(1)
shot('06-fit')
adb('shell', 'input', 'swipe', '500', '1500', '500', '700', '300')
time.sleep(1)
tap('Front door')
time.sleep(3)
shot('07-door')
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
tap('tab-book')
shot('08-notebook')

# Closing it for good and opening it again keeps everything.
adb('shell', 'am', 'force-stop', APP)
launch()
tap('tab-book')
find('Kitchen gap')
print('ok    kept after a restart')

# The keyboard must not cover the field being typed in, and back closes one thing at a time.
tap('add-place')
time.sleep(1)
shot('08-add-place')
tap('Opening height, cm')
adb('shell', 'input', 'text', '203')
time.sleep(1)
shot('08-keyboard')
adb('shell', 'input', 'keyevent', 'BACK')
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
tap("Don't save")
adb('shell', 'input', 'keyevent', 'BACK')
time.sleep(1)
find('hop-field')
print('ok    back closes one thing at a time')
tap('Screen')
time.sleep(1)
shot('08-ruler')
tap('tab-book')

# A foldable opened while the app is running, then closed again.
size = re.findall(r'Physical size: (\d+x\d+)', adb('shell', 'wm', 'size'))[0]
for name, wh in (('unfolded', '1768x2208'), ('unfolded-sideways', '2208x1768'), ('outer', '1080x2520')):
    adb('shell', 'wm', 'size', wh)
    time.sleep(3)
    for tab in ('measure', 'fit', 'book'):
        tap(f'tab-{tab}')
        shot(f'09-{name}-{tab}')
adb('shell', 'wm', 'size', 'reset')

# The largest text the phone offers.
adb('shell', 'settings', 'put', 'system', 'font_scale', '1.6')
time.sleep(3)
for tab in ('measure', 'fit', 'book'):
    tap(f'tab-{tab}')
    shot(f'10-large-text-{tab}')
adb('shell', 'settings', 'put', 'system', 'font_scale', '1.0')
alive()
print('all passed')

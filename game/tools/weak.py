"""Measures the game on an emulator whose processor is slowed down to that of a cheap phone. Runs on a Linux machine with KVM and root.

    python3 tools/weak.py app.apk 6400

6400 is the CoreMark score of one Cortex-A53 at 2 GHz (about 3.2 per MHz), the core of a Helio G25. Only the processor of the phone is slowed.
The picture is still drawn by the machine around it, so nothing here speaks for the graphics chip of a phone.
Every scene is found and prepared at full speed. Only what is measured runs slowly. Traces go to ./weak.
"""
import json, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

from plays import LEVELS, daily_game, drop

APK, TARGET = sys.argv[1], float(sys.argv[2])
# With 'film' it records the screen instead of measuring. The emulator around the phone records, not the slowed phone.
FILM = 'film' in sys.argv
# With 'blind' Android leaves out the drawing itself. The picture then no longer waits for the graphics of the emulator, which are far slower
# than any phone, and what is left is the work of the game: script, layout and animation.
BLIND = 'blind' in sys.argv
PKG = 'com.aegeanworks.tipatip'
OUT = 'weak'
os.makedirs(OUT, exist_ok=True)


def run(*a, raw=False, ok=False, t=240):
    r = subprocess.run(a, capture_output=True, timeout=t)
    if not ok and r.returncode:
        print('!', a, r.stderr.decode(errors='replace')[:300], flush=True)
    return r.stdout if raw else r.stdout.decode(errors='replace')


adb = lambda *a, **k: run('adb', *a, **k)
sh = lambda c, **k: adb('shell', c, ok=True, **k)
root = lambda c: run('sudo', 'sh', '-c', c)
shot = lambda n: open(f'{OUT}/{n}.png', 'wb').write(adb('exec-out', 'screencap', '-p', raw=True))

# ---------------------------------------------------------------- the slow processor
CG = '/sys/fs/cgroup/weak'


def vcpus():
    pid = run('pgrep', '-f', 'qemu-system').split()
    pid = max(pid, key=lambda p: len(os.listdir(f'/proc/{p}/task')))
    found = set()
    for _ in range(15):
        found |= set(root(f'grep -l kvm_vcpu /proc/{pid}/task/*/stack 2>/dev/null; true').split())
        time.sleep(0.1)
    return pid, sorted(int(f.split('/')[4]) for f in found)


def setup():
    pid, cpus = vcpus()
    print('processor threads of the phone:', cpus, flush=True)
    if not cpus:
        sys.exit('no processor threads found')
    root(f'mkdir -p {CG} && echo {pid} > {CG}/cgroup.procs')
    for i, tid in enumerate(cpus):
        root(f'mkdir -p {CG}/v{i} && echo threaded > {CG}/v{i}/cgroup.type')
    root(f'echo +cpu > {CG}/cgroup.subtree_control')
    for i, tid in enumerate(cpus):
        root(f'echo {tid} > {CG}/v{i}/cgroup.threads')
    return len(cpus)


def speed(share):
    """The part of the time in which the phone may compute. The slices are as short as Linux allows, 1 ms."""
    limit = 'max 100000' if share >= 1 else f'1000 {round(1000 / share)}'
    root(f'for i in {" ".join(map(str, range(N)))}; do echo {limit} > {CG}/v$i/cpu.max; done')


def coremark():
    out = sh('/data/local/tmp/coremark 0x0 0x0 0x66 20000 7 1 2000')
    m = re.search(r'Iterations/Sec\s*:\s*([\d.]+)', out)
    if not m:
        sys.exit('coremark: ' + out[:500])
    return float(m[1])


# ---------------------------------------------------------------- hands and eyes
def nodes():
    for calm in (False, True, True, True):
        if calm:
            sh('settings put global transition_animation_scale 0')
            time.sleep(0.6)
        sh('uiautomator dump /sdcard/ui.xml')
        xml = sh('cat /sdcard/ui.xml; rm /sdcard/ui.xml')
        if calm:
            sh('settings put global transition_animation_scale 1')
        if '<hierarchy' in xml:
            return [(n.get('content-desc') or n.get('text') or '', n.get('resource-id') or '', *(int(v) for v in re.findall(r'-?\d+', n.get('bounds')))) for n in ET.fromstring(xml[xml.index('<?xml'):]).iter('node')]
        time.sleep(0.5)
    raise RuntimeError('no screen content')


def find(p, by=0, wait=8):
    end = time.time() + wait
    while True:
        hits = [n for n in nodes() if re.search(p, n[by])]
        if hits:
            return hits[-1][2:]
        if time.time() > end:
            raise RuntimeError(f'not on screen: {p}')


mid = lambda b: f'{(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}'
tap = lambda b: sh(f'input tap {mid(b)}')


def lesson():
    time.sleep(1.5)
    try:
        card = [n for n in nodes() if n[0] == 'Got it']
    except RuntimeError:
        card = []
    if card:
        tap(card[-1][2:])
    else:
        w, h = (int(v) for v in re.findall(r'\d+', sh('wm size'))[-2:])
        sh(f'input tap {w // 2} {int(h * 0.915)}')
    time.sleep(1)


def swipe_for(screen, w, slot, kind, dealt, cells, ms):
    box = lambda name: next(n[2:] for n in screen if n[1].endswith(name))
    piece = box(f'piece-{slot}')
    turns, x, y = drop(box('board'), w, DEN, kind, dealt, cells)
    for _ in range(turns):
        tap(piece)
        time.sleep(0.3)
    return f'input swipe {mid(piece)} {x:.0f} {y:.0f} {ms}'


# ---------------------------------------------------------------- measuring
CONFIG = '''buffers { size_kb: 131072 fill_policy: DISCARD }
data_sources { config { name: "linux.ftrace" ftrace_config { ftrace_events: "sched/sched_switch" ftrace_events: "sched/sched_waking" atrace_categories: "gfx" atrace_categories: "view" atrace_apps: "%s" buffer_size_kb: 16384 drain_period_ms: 500 } } }
data_sources { config { name: "linux.process_stats" process_stats_config { scan_all_processes_on_start: true } } }
data_sources { config { name: "android.surfaceflinger.frametimeline" } }
duration_ms: %d
'''


def measure(name, act, secs):
    """act is a command for the phone, started once the slow processor and the recording run."""
    if FILM:
        speed(SHARE)
        time.sleep(0.5)
        print(adb('emu', 'screenrecord', 'start', '--fps', '60', '--bit-rate', '8000000', '--time-limit', str(secs + 5), os.path.abspath(f'{OUT}/{name}.webm')).strip(), flush=True)
        time.sleep(1)
        begun = time.time()
        if act:
            sh(act)
        time.sleep(max(0, secs - time.time() + begun))
        adb('emu', 'screenrecord', 'stop')
        time.sleep(2)
        speed(1)
        return print('filmed', name, flush=True)
    open('/tmp/p.cfg', 'w').write(CONFIG % (PKG, secs * 1000))
    adb('push', '/tmp/p.cfg', '/data/misc/perfetto-configs/p.cfg')
    sh('rm -f /data/misc/perfetto-traces/t')
    speed(SHARE)
    time.sleep(0.5)
    p = subprocess.Popen(['adb', 'shell', 'perfetto --txt -c /data/misc/perfetto-configs/p.cfg -o /data/misc/perfetto-traces/t'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.5)
    said = sh(act) if act else ''
    p.wait(timeout=240)
    speed(1)
    adb('pull', '/data/misc/perfetto-traces/t', f'{OUT}/{name}.pftrace')
    print('measured', name, said.replace('\n', ' ')[:200], flush=True)


def part(name, f):
    try:
        f()
    except Exception as e:
        speed(1)
        print('FAIL', name, repr(e), flush=True)
        shot('fail-' + name)
        sh(f'am force-stop {PKG}')
        sh(f'am start -W -n {PKG}/.MainActivity')
        time.sleep(6)


adb('root')
time.sleep(3)
adb('wait-for-device')
sh('settings put global hide_error_dialogs 1')
adb('push', 'coremark', '/data/local/tmp/coremark')
adb('install', '-r', APK)
time.sleep(25)
# Google's services are busy after the first start of a phone. Wait until they rest.
for _ in range(24):
    a = [int(v) for v in sh('cat /proc/stat | head -1').split()[1:]]
    time.sleep(6)
    b = [int(v) for v in sh('cat /proc/stat | head -1').split()[1:]]
    busy = 1 - (b[3] - a[3]) / (sum(b) - sum(a))
    if busy < 0.04:
        break
print(f'busy before the start: {busy:.0%}', flush=True)
N = setup()
speed(1)
top = coremark()
SHARE = TARGET / top if TARGET else 1
for _ in range(3 if TARGET else 0):
    speed(SHARE)
    got = coremark()
    print(f'CoreMark: {top:.0f} at full speed, {got:.0f} at {SHARE:.1%}, wanted {TARGET:.0f}', flush=True)
    if abs(got / TARGET - 1) < 0.05:
        break
    SHARE *= TARGET / got
speed(1)
DEN = int(re.findall(r'\d+', sh('wm density'))[-1]) / 160
HOME = r'^(Classic|Play)\.'
if BLIND:
    sh('setprop debug.hwui.drawing_enabled false')



def seek(p):
    for _ in range(8):
        try:
            return find(p, wait=1)
        except RuntimeError:
            sh('input swipe 360 1000 360 500 300')
            time.sleep(1)
    raise RuntimeError(f'not on the page: {p}')


def chest(name, pack, secs):
    """Buys a pack on a fresh phone and measures from the touch on 'Pay' until everything has landed."""
    sh(f'pm clear {PKG}')
    sh(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(12)
    tap(find('^Shop$'))
    time.sleep(2)
    if pack == 'The Full Set':
        tap(seek('^Show The .* offer'))
        time.sleep(5)
        find('^Get it · ')
        sh('input keyevent BACK')
        time.sleep(2)
        tap(find('^Shop$'))
        time.sleep(2)
    tap(seek(rf'^{pack}\. '))
    time.sleep(1.5)
    tap(find('^Get it · '))
    time.sleep(1.5)
    measure(name, f'input tap {mid(find("^Pay .test.$"))}', secs)
    if pack != 'The Full Set':
        find('^Continue$')
        print('bought', name, flush=True)


if 'chest' in sys.argv:
    for i in (1, 2, 3):
        part(f'full-set-{i}', lambda: chest(f'full-set-{i}', 'The Full Set', 12))
    for i in (1, 2):
        part(f'big-haul-{i}', lambda: chest(f'big-haul-{i}', 'Big Haul', 9))
    sys.exit()

sh(f'am start -W -n {PKG}/.MainActivity')
time.sleep(12)
sh(f'am force-stop {PKG}')
time.sleep(1)
for i in (1, 2):
    part(f'start-{i}', lambda: (sh(f'am force-stop {PKG}'), time.sleep(2), measure(f'start-{i}', f'am start -W -n {PKG}/.MainActivity', 14)))
part('home', lambda: (time.sleep(6), shot('home'), measure('home', '', 14)))


def levels():
    b = find(HOME)
    measure('open-level', f'input tap {mid(b)}', 6)
    time.sleep(1)
    shot('level')
    for i in range(0, 5):
        level = LEVELS[i]
        w = level['b'].index('/')
        if i + 1 == 3:
            lesson()
        for k, (kind, *cells) in enumerate(level['a']):
            tray = list(level['p'])
            screen = nodes()
            left = [n[1][-1] for n in screen if 'piece-' in n[1]]
            slot = next(s for s in range(len(tray)) if tray[s] == kind and str(s) in left)
            last = k == len(level['a']) - 1
            c = swipe_for(screen, w, slot, kind, 0, cells, 1200)
            if i in (1, 3, 4) and last:
                measure(f'drag-match-win-{i + 1}', c, 7)
            else:
                sh(c)
                time.sleep(1.2)
        time.sleep(1)
        b = find('^Next level$')
        if i == 3:
            measure('next-level', f'input tap {mid(b)}', 4)
        else:
            tap(b)
        time.sleep(1)


part('levels', levels)


def restart():
    sh(f'am force-stop {PKG}')
    sh(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(8)


def daily():
    restart()
    moves, *_ = daily_game(sh('date +%F').strip())
    tap(find(r'^Daily\.'))
    time.sleep(2)
    for i, (slot, kind, dealt, cells) in enumerate(moves[:12]):
        if slot < 0:
            break
        try:
            screen = nodes()
        except RuntimeError:
            screen = []
        if any(n[0] == 'Got it' for n in screen) or not any(n[1].endswith('board') for n in screen):
            lesson()
            screen = nodes()
        c = swipe_for(screen, 7, slot, kind, dealt, cells, 1000)
        if i in (3, 5, 7, 9, 11):
            measure(f'daily-move-{i + 1}', c, 5)
        else:
            sh(c)
            time.sleep(1.5)
    shot('daily')


part('daily', daily)


def rest():
    restart()
    measure('shop', f'input tap {mid(find("^Shop$"))}', 5)
    shot('shop')
    w, h = (int(v) for v in re.findall(r'\d+', sh('wm size'))[-2:])
    measure('shop-scroll', f'input swipe {w // 2} {h * 3 // 4} {w // 2} {h // 4} 500; sleep 1; input swipe {w // 2} {h // 4} {w // 2} {h * 3 // 4} 500', 5)
    restart()
    measure('list', f'input tap {mid(find(r"^Levels[.]"))}', 5)
    shot('list')
    measure('list-scroll', f'input swipe {w // 2} {h * 3 // 4} {w // 2} {h // 4} 500; sleep 1; input swipe {w // 2} {h * 3 // 4} {w // 2} {h // 4} 500', 5)
    restart()
    measure('trophies', f'input tap {mid(find(r"^Trophies[.]"))}', 5)
    shot('trophies')


part('rest', rest)
json.dump({'apk': APK, 'target': TARGET, 'share': SHARE, 'full': top}, open(f'{OUT}/run.json', 'w'))
mem = re.search(r'TOTAL PSS:\s+(\d+)', sh(f'dumpsys meminfo {PKG}'))
print('memory MB:', int(mem[1]) // 1024 if mem else '?')

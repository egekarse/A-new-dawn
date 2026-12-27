"""Looks why the board of the home screen sometimes seems to stand still on the emulator. For one try, not part of the tests."""
import os, re, sys, time

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
src = open(os.path.join(here, 'phone.py')).read()
exec(src[:src.index("sh('settings put global hide_error_dialogs 1')")])
sh('settings put global hide_error_dialogs 1')
sh('am force-stop com.google.android.apps.nexuslauncher')
adb('install', '-r', sys.argv[1])
PKG = 'com.aegeanworks.tipatip'
STORE = f'/data/data/{PKG}/databases/RKStorage'
exec(src[src.index('def start('):src.index('def see_ad(')])
adb('root')
time.sleep(3)
adb('wait-for-device')
start(8)
day = sh('date +%F').strip()
save = day_save(day, 4)
save['wallet']['giftDay'] = day


def look(name, secs=150):
    find(r'^Classic\.')
    x0, y0, x1, y1 = find(r'^Classic\.')
    e = find(r'^Endless\.')
    print(name, 'classic', (x0, y0, x1, y1), 'endless', e, flush=True)
    sh(f'dumpsys gfxinfo {PKG} reset')
    pid = sh(f'pidof {PKG}').strip()
    adb('logcat', '-c')
    begin, last, line, n = time.time(), {}, [], 0
    cpu = lambda: {l.split()[-1]: 0 for l in []}
    while time.time() - begin < secs:
        a = time.time() - begin
        raw = adb('exec-out', 'screencap', raw=True)
        b = time.time() - begin
        w = int.from_bytes(raw[:4], 'little')
        cut_ = lambda r: [raw[16 + (y * w + r[0] + 60) * 4:16 + (y * w + r[2] - 60) * 4:16] for y in range(r[1] + (r[3] - r[1]) // 10, r[1] + (r[3] - r[1]) // 2, 12)]
        now = {'B': cut_((x0, y0, x1, y1)), 'E': cut_(e)}
        line.append(f'{a:.1f}-{b:.1f}' + ''.join(k for k in now if last and now[k] != last[k]))
        last = now
        n += 1
        if n % 8 == 0:
            frames = re.search(r'Total frames rendered: (\d+)', sh(f'dumpsys gfxinfo {PKG}'))
            top = [' '.join(l.split()[-3:]) for l in sh(f'top -H -b -n 1 -m 9 -o PID,%CPU,TIME+,CMDLINE').splitlines()[-9:]]
            line.append(f'[{time.time() - begin:.0f}s frames {frames and frames[1]} load {sh("cat /proc/loadavg").split()[0]} {top}]')
    print('\n   '.join(line), flush=True)
    log = adb('logcat', '-d')
    print('GC', len(re.findall(r'GC freed', log)), 'skipped', re.findall(r'Skipped (\d+) frames', log)[:40], flush=True)
    shot(name)


for i in range(2):
    stored({**save, 'settings': {'lang': 'en'}})
    start(6)
    look(f'plain-{i}')

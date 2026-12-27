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
    x0, y0, x1, y1 = find(r'^Classic\.')
    e = find(r'^Endless\.')
    pid = sh(f'pidof {PKG}').strip()
    adb('logcat', '-c')
    skew = float(sh('date +%s.%N').strip()) - time.time()
    begin, last, line = time.time(), {}, []

    def threads():
        out = {}
        for l in sh(f'cat /proc/{pid}/task/*/stat 2>/dev/null').splitlines():
            m = re.match(r'(\d+) \((.*?)\) \S+ (.*)', l)
            if m:
                f = m[3].split()
                out[m[1] + ' ' + m[2]] = int(f[10]) + int(f[11])
        return out

    was, at = threads(), time.time()
    n = 0
    cut_ = lambda raw, w, r: [raw[16 + (y * w + r[0] + 60) * 4:16 + (y * w + r[2] - 60) * 4:16] for y in range(r[1] + (r[3] - r[1]) // 10, r[1] + (r[3] - r[1]) // 2, 12)]
    while time.time() - begin < secs:
        a = time.time() - begin
        raw = adb('exec-out', 'screencap', raw=True)
        w = int.from_bytes(raw[:4], 'little')
        now = {'B': cut_(raw, w, (x0, y0, x1, y1)), 'E': cut_(raw, w, e)}
        line.append((a, 'seen ' + ''.join(k for k in now if last and now[k] != last[k])))
        last = now
        n += 1
        if n % 8 == 0:
            new, t = threads(), time.time()
            use = sorted(((new[k] - was.get(k, 0)) / (t - at), k) for k in new)[::-1][:7]
            line.append((t - begin, 'cpu% ' + ', '.join(f'{u:.0f} {k}' for u, k in use) + ' load ' + sh('cat /proc/loadavg').split()[0]))
            was, at = new, t
    for l in adb('logcat', '-d', '-v', 'epoch').splitlines():
        m = re.search(r'^\s*(\d+\.\d+).*?HOME (.*)', l)
        if m:
            line.append((float(m[1]) - skew - begin, '      JS ' + m[2]))
    print('=====', name)
    for t, l in sorted(line):
        print(f'{t:6.1f} {l}')
    sys.stdout.flush()


for i, (name, numbers) in enumerate([('drift', False), ('still', True), ('drift', False), ('still', True)]):
    stored({**save, 'settings': {'lang': 'en', 'numbers': numbers}})
    start(6)
    look(f'{name}-{i}', 130)

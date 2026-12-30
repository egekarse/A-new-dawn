"""Plays the installed APK on an Android emulator with real touches, and saves pictures and timings in ./phone.

Needs adb and one running emulator whose shell can be root:  python3 tools/phone.py tipatip.apk
Older APKs named old-<version>.apk beside it are updated to the new one.
"""
import glob, json, os, re, sqlite3, subprocess, sys, time
import xml.etree.ElementTree as ET

from plays import LEVELS, cell_at, daily_game, day_save, drop, finger, holds, kept, old_save, over_save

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
    """Everything on screen: (label, id, x0, y0, x1, y1). Android reads only a screen that rests, and the pieces of Endless on the
    home screen never do. So a moving screen is read with less motion switched on in the settings of the phone, just for that moment."""
    for calm in (False, True, True, True):
        if calm:
            sh('settings put global transition_animation_scale 0')
            time.sleep(0.5)
        sh('uiautomator dump /sdcard/ui.xml')
        xml = sh('cat /sdcard/ui.xml')
        if calm:
            sh('settings put global transition_animation_scale 1')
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


def scroll_to(pattern, by=0):
    """Scrolls a page down until something is well in view, and says where it is."""
    for _ in range(8):
        hits = [n[2:] for n in nodes() if re.search(pattern, n[by]) and 300 < n[3] and n[5] < 2100]
        if hits:
            return hits[-1]
        sh('input swipe 540 1600 540 1000 400')
        time.sleep(0.8)
    raise RuntimeError(f'not on the page: {pattern}')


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
        # The next check starts on the home screen, wherever this one stopped.
        sh('cmd statusbar collapse')
        sh(f'am force-stop {PKG}')
        sh(f'am start -W -n {PKG}/.MainActivity')
        time.sleep(3)


def move(screen, w, density, slot, kind, dealt, cells):
    box = lambda name: next(n[2:] for n in screen if n[1].endswith(name))
    piece = box(f'piece-{slot}')
    turns, x, y = drop(box('board'), w, density, kind, dealt, cells, ((piece[0] + piece[2]) // 2, (piece[1] + piece[3]) // 2))
    for _ in range(turns):
        tap(piece)
        time.sleep(0.25)
    sh(f'input swipe {(piece[0] + piece[2]) // 2} {(piece[1] + piece[3]) // 2} {x:.0f} {y:.0f} 450')
    time.sleep(0.5)


def cut(screen, w, cell):
    x, y = cell_at(next(n[2:] for n in screen if n[1].endswith('board')), w, cell)
    sh(f'input tap {x:.0f} {y:.0f}')
    time.sleep(1)


def lesson():
    """A new rule comes with a card once. It plays without end, and a moving screen cannot be read, so its button is tapped by place."""
    time.sleep(1.5)
    shot('lesson')
    w, h = (int(v) for v in re.findall(r'\d+', sh('wm size'))[-2:])
    sh(f'input tap {w // 2} {int(h * 0.915)}')
    time.sleep(0.8)


def past_lesson():
    """What is on screen, after sending away a card that may have come up."""
    try:
        now = nodes()
    except RuntimeError:
        lesson()
        return nodes()
    card = [n for n in now if n[0] == 'Got it']
    if not card:
        return now
    tap(card[0][2:])
    time.sleep(0.8)
    return nodes()


def solve(i, density):
    level = LEVELS[i]
    w = level['b'].index('/')
    tray = list(level['p'])
    # As in src/data/lessons.ts. After its card the level leads by the hand.
    if i + 1 in (3, 6, 8, 10, 11):
        lesson()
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
    """Plays today's whole daily game, over its first stone, and looks it up in the calendar."""
    moves, score, pairs = daily_game(sh('date +%F').strip())
    tap(find(r'^Daily\.'))
    # A window says first how many pieces there are.
    time.sleep(1.5)
    shot('daily-intro')
    tap(find('^Start$'))
    time.sleep(1)
    screen = nodes()
    counting = stone = warned = False
    for slot, kind, dealt, cells in moves:
        if slot < 0:
            tap(find('^Scissors'))
            time.sleep(0.3)
            cut(screen, 7, cells[0])
        else:
            move(screen, 7, density, slot, kind, dealt, cells)
        now = past_lesson()
        if not warned and any('next match creates an obstacle' in x[0] for x in now):
            # The card about stones comes before the first one, once the pair is gone.
            warned = True
            time.sleep(1.5)
            past_lesson()
        restarted = any('5 matches until' in x[0] for x in now)
        counting |= not restarted
        if counting and restarted and not stone:
            # The counter has started again, so the first stone is down.
            stone = True
            time.sleep(1.5)
            shot('stone')
    time.sleep(2)
    shot('daily-over')
    find(f'^{score}$')
    find(f'^{pairs}$')
    if not stone:
        raise RuntimeError('no stone')
    find('^Calendar$')
    # Two buttons have this name; the lower one is in the panel.
    tap(max((n[2:] for n in nodes() if n[0] == 'Calendar'), key=lambda b: b[1]))
    time.sleep(1)
    find(r'^\d+ \w+, ' + str(score) + r'\b')
    shot('calendar')
    sh('input keyevent BACK')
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
PKG = 'com.aegeanworks.tipatip'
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
if -1 in times:
    # It dies before the first screen. Nothing else here can work, so say why and stop.
    time.sleep(2)
    print('\n'.join('LOG ' + l[:400] for l in adb('logcat', '-d').splitlines() if 'AndroidRuntime' in l or 'ReactNativeJS' in l)[:9000])
    sys.exit(1)

DEN = int(re.findall(r'\d+', sh('wm density'))[-1]) / 160
time.sleep(2)
check('the word about privacy', lambda: (find('^Continue$', wait=20), shot('privacy'), tap(find('^Continue$')), time.sleep(1)))
check('home', lambda: (find(r'^Classic\.'), shot('home')))
check('open level 1', lambda: (tap(find(r'^Classic\.')), time.sleep(1), shot('level-1')))


def vibrates():
    """The phone keeps a list of what asked its motor for something. An emulator has no motor to feel, so the list has to do."""
    asked = [l for l in sh('dumpsys vibrator_manager').splitlines() if PKG in l]
    print('\n'.join('VIBRATION ' + l.strip()[:300] for l in asked[-6:]))
    if not any('USAGE_MEDIA' in l or 'usage: MEDIA' in l for l in asked):
        raise RuntimeError('nothing asked for a vibration')


def slow_drag():
    """Moves the first piece by hand, step by step, with a picture on the way."""
    screen = nodes()
    p = next(n[2:] for n in screen if n[1].endswith('piece-0'))
    b = next(n[2:] for n in screen if n[1].endswith('board'))
    x, y = (p[0] + p[2]) // 2, (p[1] + p[3]) // 2
    u = (b[2] - b[0]) / 5
    tx, ty = finger((x, y), b[0] + 4.5 * u, b[1] + 4 * u, DEN)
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
check('vibration', vibrates)
sh(f'dumpsys gfxinfo {PKG} reset')
for i in range(1, 12):
    check(f'solve level {i + 1}', lambda i=i: (solve(i, DEN), time.sleep(0.8), i in (1, 6) and shot(f'won-{i + 1}'), tap(find(r'^Next level$')), time.sleep(0.6)))
g = sh(f'dumpsys gfxinfo {PKG}')
print('\n'.join(re.findall(r'(?:Total frames|Janky frames|\d+th percentile|\d+th gpu percentile).*', g)[:14]))

check('back to the list', lambda: (sh('input keyevent BACK'), time.sleep(0.8), find('^Level 14$'), shot('levels')))


def rings(box):
    """Taps this until one more sound is at work than the music. A tap is over by then, so it comes from one of the players that change
    their sound all the time (src/sound.ts)."""
    pid = sh(f'pidof {PKG}').strip()
    at_work = lambda: len(re.findall(rf'u/pid:\d+/{pid} state:started', sh('dumpsys audio')))
    before = at_work()
    for _ in range(4):
        tap(box)
        time.sleep(0.3)
        if at_work() > before:
            return
        time.sleep(1.2)
    raise RuntimeError(f'no sound but the {before} from before')


def beside_hint():
    """A hint is advice: the other piece can still be taken. Level 14 has two alike, the hint marks the left one."""
    tap(find('^Level 14$'))
    time.sleep(1.5)
    level = LEVELS[13]
    screen = nodes()
    rings(next(n[2:] for n in screen if n[0].startswith('Hint')))
    time.sleep(1)
    # The mark on the board breathes, so from here on places are used that were read before.
    shot('hint')
    move(screen, level['b'].index('/'), DEN, 1, 'I', 0, level['a'][1][1:])
    time.sleep(1)
    left = [n[1] for n in nodes() if 'piece-' in n[1]]
    shot('hint-beside')
    if len(left) != 2 or any(i.endswith('piece-1') for i in left):
        raise RuntimeError(f'the piece beside the hint did not go: {left}')
    # It is a right move, only earlier than in the stored solution. Another hint must not take it back.
    tap(next(n[2:] for n in nodes() if n[0].startswith('Hint')))
    time.sleep(1)
    shot('hint-again')
    sh('input keyevent BACK')
    time.sleep(0.8)
    tap(find('^Level 14$'))
    time.sleep(1.5)
    left = [n[1] for n in nodes() if 'piece-' in n[1]]
    if len(left) != 2:
        raise RuntimeError(f'the second hint took the move back: {left}')
    sh('input keyevent BACK')
    time.sleep(0.8)


check('another piece than the hinted one', beside_hint)


def back_home():
    """After eight solved levels the menu brings up the phone's own question, with nothing of ours before it."""
    sh('input keyevent BACK')
    time.sleep(1.5)
    # The gift of the day goes first. The question waits until the menu comes back once more.
    find('^Day 1, ')
    shot('gift')
    tap(find('^Collect$'))
    time.sleep(1.5)
    tap(find(r'^Levels\.'))
    time.sleep(1)
    sh('input keyevent BACK')
    time.sleep(2)
    shot('question')
    tap(find("^Don.t allow$"))
    time.sleep(1)
    find(r'^Endless\.')
    shot('home-later')


check('the phone asks about reminders, once back at home', back_home)
check('progress survives a restart', lambda: (sh(f'am force-stop {PKG}'), sh(f'am start -W -n {PKG}/.MainActivity'), time.sleep(2), find(r'^Levels\. 1[12] of')))


def from_launcher():
    """A tap on the icon in the launcher, filmed: the icon grows into the start picture, and that into the opening. The pictures of it go into the log."""
    sh(f'am force-stop {PKG}')
    sh('input keyevent HOME')
    time.sleep(1.5)
    size = [int(v) for v in re.findall(r'\d+', sh('wm size'))[-2:]]
    sh(f'input swipe {size[0] // 2} {size[1] * 4 // 5} {size[0] // 2} {size[1] // 5} 200')
    icon = find('^Twinzle$')
    film = subprocess.Popen(['adb', 'shell', 'screenrecord', '--time-limit', '16', '/sdcard/start.mp4'])
    time.sleep(1.5)
    tap(icon)
    film.wait(timeout=40)
    subprocess.run(['adb', 'pull', '/sdcard/start.mp4', 'phone/start.mp4'], check=True)


def greets():
    """The music begins with the opening and goes on in the menu: with nobody touching the phone it is heard, and does not stop again."""
    sh(f'am force-stop {PKG}')
    sh(f'am start -n {PKG}/.MainActivity')
    begun, first, at = time.time(), None, 0
    while first is None or at < first + 8:
        pid = sh(f'pidof {PKG}').strip()
        on = bool(pid and re.search(rf'u/pid:\d+/{pid} state:started', sh('dumpsys audio')))
        at = round(time.time() - begun, 1)
        if on and first is None:
            first = at
            shot('opening')
        if (first is None and at > 30) or (first is not None and not on):
            raise RuntimeError(f'heard from {first} s after the start, and not any more at {at} s')
    print(f'the music begins {first} s after the start of the app and is still heard at {at} s')


def plays(yes, wait=8):
    """Waits until the game makes a sound, or none. With nobody touching it that is the music."""
    pid = sh(f'pidof {PKG}').strip()
    for _ in range(wait):
        state = sh('dumpsys audio')
        on = re.findall(rf'u/pid:\d+/{pid} state:started.*', state)
        if bool(on) == yes:
            return state
        time.sleep(1)
    raise RuntimeError(f'music {"missing" if yes else "still there"}: {on} {re.findall("(?i)ringer mode.*", state)[:3]}')


def music():
    """The music plays on the home screen, makes way for a call, and is quiet as soon as the game is out of sight."""
    plays(True)
    adb('emu', 'gsm', 'call', '5551234')
    time.sleep(2)
    shot('call')
    state = plays(False)
    print('sound goes to:', re.findall(r'-- pack: (\S+)', state), 'mode:', re.findall(r'(?i)^.*mode owner.*$|^.*mMode.*$', state, re.M)[:2])
    adb('emu', 'gsm', 'cancel', '5551234')
    plays(True, 12)
    sh('input keyevent HOME')
    plays(False, 3)
    # The phone stops the player at once, the game gives the sound back a moment later.
    for _ in range(3):
        if PKG not in re.findall(r'-- pack: (\S+)', sh('dumpsys audio')):
            break
        time.sleep(1)
    else:
        raise RuntimeError('the game still claims the sound')
    sh(f'am start -W -n {PKG}/.MainActivity')
    plays(True)
    find(r'^Endless\.')


def ringer():
    return re.findall(r'mode \(external\) = (\w+)', sh('dumpsys audio'))[:1]


def on_silent():
    """The game follows the media volume, so it is heard on a phone that only vibrates or is silent, also when it is started there."""
    seen = set()
    try:
        for mode in ('VIBRATE', 'SILENT'):
            sh(f'cmd audio set-ringer-mode {mode}')
            if ringer() == ['NORMAL']:
                # Not every Android knows that word. With no volume left the ringer falls silent too.
                sh('cmd media_session volume --stream 2 --set 0')
            time.sleep(2)
            print('    asked for', mode, 'and the ringer is on', ringer(), flush=True)
            if ringer() in ([], ['NORMAL']):
                raise RuntimeError('the ringer cannot be switched off')
            seen.add(ringer()[0])
            plays(True)
            sh(f'am force-stop {PKG}')
            sh(f'am start -W -n {PKG}/.MainActivity')
            time.sleep(4)
            plays(True, 20)
    finally:
        sh('cmd audio set-ringer-mode NORMAL')
        sh('cmd media_session volume --stream 2 --set 5')
    print('    heard while the ringer was on', seen)
    find(r'^Endless\.')


check('from the launcher into the opening', from_launcher)
check('the opening with its music', greets)
check('music', music)
check('sound while the phone is on vibrate or silent', on_silent)
check('endless', lambda: (tap(find(r'^Endless\.')), time.sleep(1.2), shot('endless'), sh('input keyevent BACK'), time.sleep(0.8)))
check('a whole daily game, its stone and its day in the calendar', lambda: daily(DEN))
# It lasts 58 seconds, and that game takes longer.
check('the music goes round', lambda: plays(True))


def lives():
    # A gift life adds its time to the label.
    find(r'^\d+ lives(\. |$)')
    return next(int(n[0].split()[0]) for n in nodes() if re.search(r'^\d+ lives(\. |$)', n[0]))


def shop():
    """Buys lives in the test shop and watches one of Google's test ads."""
    tap(find('^Shop$'))
    time.sleep(2)
    shot('shop')
    # Lives may already be above five by now: opening the game and the daily game bring some.
    had = lives()
    if had > 5:
        tap(find(r'^Remember to use your bonus lives'))
        # Its clock ticks every second, so the screen is never quiet enough to be read. The picture shows it.
        time.sleep(1.5)
        shot('gift-life')
        sh('input keyevent BACK')
        time.sleep(0.5)
        find('^Shop$')
    tap(scroll_to(r'^5 Lives\. '))
    # The window comes first and nothing is bought by a look. The test shop stands in for the payment sheet of Google.
    tap(find(r'^Get it · '))
    tap(find('^Cancel$'))
    tap(find(r'^Get it · '))
    tap(find(r'^Pay \(test\)$'))
    find('^Purchase complete')
    shot('bought')
    tap(find('^Continue$'))
    time.sleep(0.8)
    find(rf'^{had + 5} lives(\. |$)')
    tap(scroll_to('^Watch an ad for a hint$'))
    time.sleep(12)
    shot('ad')
    top = sh('dumpsys activity activities | grep -E "ResumedActivity"')
    print('on top during the ad:', top.strip()[:160], '| said:', [n[0] for n in nodes() if 'ad' in n[0]][:4])
    # A test ad depends on Google's servers, so its absence is shown in the picture and the line above, but is no failure.
    sh(f'am force-stop {PKG}')
    sh(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(2)
    tap(find('^Shop$'))
    find(rf'^{had + 5} lives(\. |$)')
    sh('input keyevent BACK')
    time.sleep(1)


check('shop, lives and an ad', shop)
def keeps_playing():
    """The small board of the home screen makes a pair every nine seconds and never stops for good."""
    # The label is on the first square of the card, and the small board covers about two and a half of them each way.
    x0, y0, x1, y1 = find(r'^Classic\.')
    side = x1 - x0
    # A look takes several seconds when the machine is busy, so what counts is how long the board stays as it is, not how many turns are seen.
    begin, last, looks, moved = time.time(), None, [], [0.0]
    while time.time() - begin < 80 or (len(looks) < 12 and time.time() - begin < 240):
        raw = adb('exec-out', 'screencap', raw=True)
        at = round(time.time() - begin, 1)
        w = int.from_bytes(raw[:4], 'little')
        now = [raw[16 + (y * w + x0 + side // 3) * 4:16 + (y * w + x0 + side * 5 // 2) * 4:16] for y in range(y0 + side // 3, y0 + side * 9 // 4, 12)]
        if last and now != last:
            moved.append(at)
        last = now
        looks.append(at)
        time.sleep(0.3)
    print('looked at the board of the home screen at', looks, 'and it had moved at', moved[1:])
    still = max(b - a for a, b in zip(moved, moved[1:] + looks[-1:]))
    if still > 30:
        raise RuntimeError(f'the board of the home screen stood still for {still:.0f} s')


check('the home screen keeps playing', keeps_playing)


def settings():
    """The bar of the music, pulled to its left end, stops it. A tap on its sign brings it back."""
    tap(find('^Settings$'))
    time.sleep(1)
    shot('settings')
    named = [n[2:] for n in nodes() if n[0] == 'Music']
    # From left to right and down: the sign, the word, the bar.
    sign, bar = min(named), max(named, key=lambda b: b[3])
    y = (bar[1] + bar[3]) // 2
    plays(True)
    sh(f'input swipe {bar[2] - 40} {y} {bar[0] + 5} {y} 600')
    plays(False)
    shot('settings-quiet')
    tap(sign)
    plays(True)
    sh('input keyevent BACK')
    time.sleep(0.8)


check('settings', settings)


def reminders():
    """Agrees to reminders, gets one on the home screen of the phone and opens the game with it."""
    tap(find('^Settings$'))
    time.sleep(1)
    tap(find('^Notifications$'))
    time.sleep(1.5)
    shot('ask')
    tap(find('^Allow$'))
    time.sleep(2)
    planned = len(re.findall(rf'RTC_WAKEUP #\d+: Alarm.*{PKG}', sh('dumpsys alarm')))
    print('reminders planned:', planned)
    if planned < 20:
        raise RuntimeError('too few reminders')
    tap(scroll_to('^Send a notification in 10'))
    sh('input keyevent HOME')
    for _ in range(12):
        time.sleep(5)
        if 'Your daily puzzle is ready!' in sh('dumpsys notification --noredact'):
            break
    sh('cmd statusbar expand-notifications')
    time.sleep(2)
    shot('reminder')
    tap(find('Your daily puzzle is ready!'))
    time.sleep(3)
    shot('reminder-opened')
    find('^Calendar$')
    sh('input keyevent BACK')
    time.sleep(1)
    find(r'^Endless\.')


check('a reminder', reminders)
check('shapes', lambda: (tap(find(r'^Trophies\.')), time.sleep(1), shot('shapes'), sh('input keyevent BACK'), time.sleep(0.8)))


def ultimate():
    """Has the limited offer come up on the home screen and sends it away."""
    tap(find('^Shop$'))
    time.sleep(1.5)
    for _ in range(3):
        sh('input swipe 540 1900 540 400 200')
    time.sleep(1)
    tap(find('^Show The .* offer'))
    # Its countdown changes every second, and the screen can only be read when it stands still. So look at the picture.
    time.sleep(4)
    shot('offer')
    if '.MainActivity' not in sh('dumpsys activity activities | grep ResumedActivity'):
        raise RuntimeError('the game is not in front')
    # Back closes the offer and must not leave the game.
    sh('input keyevent BACK')
    time.sleep(2)
    find(r'^Endless\.')


check('the limited offer', ultimate)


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
            x, y = (p[0] + p[2]) // 2, (p[1] + p[3]) // 2
            tx, ty = finger((x, y), (b[0] + b[2]) / 2, b[1] + (b[3] - b[1]) * 0.7 - 20 * DEN, DEN)
            sh(f'input swipe {x} {y} {tx:.0f} {ty:.0f} 450')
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

STORE = f'/data/data/{PKG}/databases/RKStorage'


def start(wait=4):
    sh(f'am start -W -n {PKG}/.MainActivity')
    time.sleep(wait)


def stored(change=None):
    """The save on the phone, as the app wrote it. `change` puts another one in its place while the app is off."""
    if change:
        sh(f'am force-stop {PKG}')
        time.sleep(1)
    else:
        time.sleep(1.5)
    for f in glob.glob('RKStorage*'):
        os.remove(f)
    for end in ('', '-wal', '-journal'):
        if sh(f'[ -s {STORE}{end} ] && echo yes').strip():
            open('RKStorage' + end, 'wb').write(adb('exec-out', f'cat {STORE}{end}', raw=True))
    db = sqlite3.connect('RKStorage')
    if change:
        db.execute('create table if not exists catalystLocalStorage (key text primary key, value text not null)')
        db.execute("insert or replace into catalystLocalStorage values ('tipatip/1', ?)", (json.dumps(change),))
        db.commit()
        db.execute('pragma wal_checkpoint(truncate)')
        db.execute('pragma journal_mode=delete')
        db.close()
        adb('push', 'RKStorage', '/data/local/tmp/save')
        # Written into the file that is there, so that it stays the app's own.
        sh(f'cat /data/local/tmp/save > {STORE}; rm -f {STORE}-wal {STORE}-shm {STORE}-journal')
        return change
    row = db.execute("select value from catalystLocalStorage where key = 'tipatip/1'").fetchone()
    db.close()
    return json.loads(row[0])


def see_ad(most=100):
    """Google's test ad, to its end. Its last screen has a cross, which a phone can only sometimes be asked about."""
    on_top = lambda: 'AdActivity' in sh('dumpsys activity activities | grep ResumedActivity')
    begin = time.time()
    while not on_top():
        if time.time() - begin > 20:
            raise RuntimeError('no ad came')
        time.sleep(1)
    time.sleep(12)
    shot('ad-double')
    while on_top():
        at = time.time() - begin
        if at > most:
            raise RuntimeError('the ad does not close')
        try:
            seen = nodes()
        except RuntimeError:
            seen = []
        close = [n for n in seen if re.search('(?i)close|dismiss', n[0] + ' ' + n[1]) and n[4] > n[2]]
        print(f'    the ad at {at:.0f} s:', [n[:2] for n in seen if n[0] or n[1]][:12], flush=True)
        # Before its end a tap on the cross only asks whether to leave without the reward.
        if at > 34:
            if close:
                tap(close[-1][2:])
            else:
                sh('input keyevent BACK')
        time.sleep(3)
    time.sleep(2)


def doubled():
    """Day 4 brings two lives, and an ad makes them four."""
    stored(day_save(sh('date +%F').strip(), 3))
    start()
    find('^Day 4, 2 lives', wait=15)
    time.sleep(1)
    shot('reward')
    tap(find('^Watch an ad to double your reward$'))
    see_ad()
    shot('doubled')
    holds(stored(), lives=9, hints=3, giftRow=4)
    find(r'^Endless\.')
    # Once a day.
    sh(f'am force-stop {PKG}')
    start(6)
    find(r'^Endless\.')
    if any(n[0].startswith('Day ') for n in nodes()):
        raise RuntimeError('the reward came up twice on one day')


def puzzle_chests():
    """The end of a daily puzzle on its third and on its seventh day in a row."""
    day = sh('date +%F').strip()
    for row, name, has in ((2, 'small', {'lives': 6, 'hints': 4, 'minutes': (15,)}), (6, 'big', {'lives': 7, 'hints': 5, 'minutes': (30,)})):
        stored(over_save(day, row))
        start()
        tap(find(r'^Daily\.', wait=15))
        for i in range(4):
            time.sleep(0.6)
            shot(f'puzzle-{name}-{i}')
        time.sleep(9)
        shot(f'puzzle-{name}')
        holds(stored(), **has)
        find('^Puzzle gift: ')
        sh('input keyevent BACK')
        time.sleep(1)


def big_chest():
    """Day 7. From here on a clock ticks on the home screen, so the save and the pictures are looked at."""
    stored(day_save(sh('date +%F').strip(), 6))
    start()
    tap(find('^Open the chest$', wait=15))
    for i in range(4):
        shot(f'chest-big-{i}')
    # Its show takes six seconds, longer on a slow machine.
    time.sleep(9)
    shot('chest-big')
    holds(stored(), lives=7, hints=5, giftRow=7, minutes=(15, 30))
    sh('input keyevent BACK')
    time.sleep(1.5)
    shot('chest-big-after')


def pack():
    """The fullest pack that is always there: its window, a look without buying, then a purchase in the test shop."""
    save = day_save(sh('date +%F').strip(), 3)
    save['wallet']['giftDay'] = sh('date +%F').strip()
    stored(save)
    start()
    tap(find('^Shop$', wait=15))
    time.sleep(1.5)
    tap(scroll_to(r'^Big Haul\. '))
    time.sleep(4)
    shot('pack')
    find(r'^Get it · ')
    sh('input keyevent BACK')
    time.sleep(1.5)
    holds(stored(), lives=5, hints=3)
    tap(scroll_to(r'^Big Haul\. '))
    time.sleep(3)
    tap(find(r'^Get it · '))
    tap(find(r'^Pay \(test\)$'))
    find('^Purchase complete')
    shot('pack-bought')
    holds(stored(), lives=15, hints=18)
    tap(find('^Continue$'))
    time.sleep(1)


def welcome():
    """The starter pack: its contents fly into the counters, and after that it is gone from the shop."""
    save = day_save(sh('date +%F').strip(), 3)
    save['wallet']['giftDay'] = sh('date +%F').strip()
    stored(save)
    start()
    tap(find('^Shop$', wait=15))
    time.sleep(1.5)
    tap(scroll_to(r'^Welcome Pack\. '))
    time.sleep(3)
    shot('welcome')
    tap(find(r'^Get it · '))
    tap(find(r'^Pay \(test\)$'))
    for i in range(6):
        shot(f'welcome-{i}')
    find('^Purchase complete')
    shot('welcome-bought')
    holds(stored(), lives=10, hints=8)
    tap(find('^Continue$'))
    time.sleep(1)


def language():
    """The language key, on an English phone in Türkiye. Each choice counts at once and after a restart."""
    sh('setprop persist.sys.timezone Europe/Istanbul')
    time.sleep(1)
    save = day_save(sh('date +%F').strip(), 3)
    save['wallet']['giftDay'] = sh('date +%F').strip()
    stored(save)
    start()
    tap(find('^Settings$', wait=15))
    time.sleep(1.5)
    for key, choice, name, then in (('Language', 'English', 'en', 'Language'), ('Language', 'Türkçe', 'tr', 'Dil'), ('Dil', 'Cihaz dili', 'system', 'Language')):
        tap(scroll_to(f'^{key}$'))
        time.sleep(1.2)
        shot(f'language-before-{name}')
        tap(find(f'^{choice}$'))
        time.sleep(1.5)
        scroll_to(f'^{then}$')
        shot(f'language-{name}')
        if stored()['settings']['lang'] != name:
            raise RuntimeError(f'the language is not {name}')
        if name == 'tr':
            sh(f'am force-stop {PKG}')
            start(6)
            shot('home-tr')
            tap(find('^Ayarlar$', wait=15))
            time.sleep(1.5)
    sh('setprop persist.sys.timezone GMT')


def icon():
    """The icon among the other apps, for the pictures only."""
    sh('input keyevent HOME')
    time.sleep(4)
    sh('input swipe 540 1900 540 500 250')
    time.sleep(4)
    shot('icon')
    sh('input keyevent HOME')


def old(version):
    """Someone who played an older version gets this one. Where its APK is at hand the older app itself runs first."""
    save, apk = old_save(version), os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), f'old-{version}.apk')
    if os.path.exists(apk):
        adb('uninstall', PKG)
        adb('install', apk)
        sh(f'pm grant {PKG} android.permission.POST_NOTIFICATIONS')
        start(8)
        stored(save)
        start(8)
        shot(f'old-{version}-before')
        sh(f'am force-stop {PKG}')
        said = adb('install', '-r', sys.argv[1])
        if 'Success' not in said:
            raise RuntimeError(f'no update from version {version}: {said}')
        print(f'    updated from the real version {version}')
    else:
        stored(save)
    start(6)
    # Nobody was told about their data before version 7.
    if version < 7:
        tap(find('^Continue$', wait=15))
    # The first reward comes right after it, because more than three levels are solved.
    find('^Day 1, ', wait=15)
    shot(f'old-{version}')
    tap(find('^Collect$'))
    time.sleep(1.5)
    find(r'^Levels\. 12 of')
    now = stored()
    kept(save, now)
    holds(now, lives=save['wallet']['lives'] + 1, hints=save['wallet']['hints'])
    tap(find(r'^Classic\.'))
    time.sleep(1.5)
    # The piece that was put down before the update is still on the board.
    left = [n[1] for n in nodes() if 'piece-' in n[1]]
    shot(f'old-{version}-level')
    if len(left) != 1:
        raise RuntimeError(f'level 13 is not as it was left: {left}')
    sh('input keyevent BACK')
    time.sleep(1)


def reward_reminder():
    """Day 4 was taken today, so tomorrow the phone tells of day 5. The clock goes on by a day, and a tap opens that reward."""
    sh(f'pm grant {PKG} android.permission.POST_NOTIFICATIONS')
    day = sh('date +%F').strip()
    # One of the texts of this kind, by chance.
    texts = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/remind/texts.ts'), encoding='utf-8').read()
    rewards = re.findall(r"en: '([^']+)'", texts.split('  reward: [')[1].split('],')[0])
    save = day_save(day, 4)
    save['wallet']['giftDay'] = day
    stored({**save, 'settings': {'remind': True, 'lang': 'en'}})
    start(8)
    sh('input keyevent HOME')
    time.sleep(5)
    sh('settings put global auto_time 0')
    # All of the first span is over by then.
    sh(f"date $(date -d '{day} 14:05:00' +%m%d%H%M%Y.%S)")
    sh('date @$(($(date +%s) + 86400))')
    print('    the phone says', sh('date').strip())
    for _ in range(18):
        time.sleep(5)
        said = sh('dumpsys notification --noredact')
        if any(t in said for t in rewards):
            break
    sh('cmd statusbar expand-notifications')
    time.sleep(2)
    shot('reward-reminder')
    tap(find('^(' + '|'.join(map(re.escape, rewards)) + ')$'))
    time.sleep(4)
    find('^Day 5, ', wait=15)
    shot('reward-reminder-opened')


def root():
    """The connection breaks off when the shell becomes root, sometimes only seconds later and sometimes before adb has said a word. So it has to answer three times in a row."""
    adb('root')
    good, end = 0, time.time() + 60
    while good < 3 and time.time() < end:
        time.sleep(2)
        adb('wait-for-device')
        good = good + 1 if 'uid=0' in sh('id') else 0
    return good == 3


rooted = root()
print('root:', rooted)
sh(f'pm grant {PKG} android.permission.POST_NOTIFICATIONS')
check('a reward, doubled by an ad', doubled)
check('the big chest of day 7', big_chest)
check('the two chests of the daily puzzle', puzzle_chests)
check('the window of a pack and a purchase', pack)
check('the welcome pack', welcome)
check('the language key', language)
check('the icon', icon)
for v in (3, 4, 5, 6, 7, 8):
    check(f'a save of version {v}', lambda v=v: old(v))
check('a reminder of the reward', reward_reminder)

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

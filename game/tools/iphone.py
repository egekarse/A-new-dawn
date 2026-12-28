"""Plays a simulator build on an iPhone and an iPad simulator with real touches, and saves pictures in ./iphone.

Needs a Mac and WebDriverAgent built for testing (see .github/workflows/game-iphone.yml):
    python3 tools/iphone.py built/*.app ../driver/out iPhone iPad
"""
import glob, hashlib, json, os, re, subprocess, sys, time
import urllib.error, urllib.request

from plays import LEVELS, cell_at, daily_game, day_save, drop, holds, kept, old_save, over_save

APP, DRIVER, KINDS = sys.argv[1], sys.argv[2], sys.argv[3:]
PKG = 'com.aegeanworks.tipatip'
OUT = 'iphone'
os.makedirs(OUT, exist_ok=True)
failed = []


def simctl(*a):
    return subprocess.run(['xcrun', 'simctl', *a], capture_output=True, text=True, timeout=900)


def newest(kind):
    """The newest plain model of a kind: the standard iPhone, the smallest iPad."""
    found = []
    for runtime, devices in json.loads(simctl('list', 'devices', 'available', '-j').stdout)['devices'].items():
        for d in devices:
            if 'iOS' in runtime and re.match(r'iPhone \d+$' if kind == 'iPhone' else 'iPad mini', d['name']):
                found.append(([int(n) for n in re.findall(r'\d+', runtime)], d['name'], d['udid']))
    return max(found)


def died():
    """Why the app went away."""
    name = os.path.splitext(os.path.basename(APP.rstrip('/')))[0]
    # The report takes a while to appear.
    time.sleep(20)
    for f in glob.glob(os.path.expanduser('~/Library/Logs/DiagnosticReports/' + name + '*'))[:1]:
        report = json.loads(open(f).read().split('\n', 1)[1])
        print('CRASH', report.get('exception'), report.get('termination'), report.get('asi'), str(report.get('lastExceptionBacktrace'))[:1500], flush=True)
        for t in report.get('threads', []):
            if t.get('triggered'):
                print(*[x.get('symbol') or x.get('imageOffset') for x in t['frames'][:40]], sep='\n   ', flush=True)
    log = simctl('spawn', 'booted', 'log', 'show', '--last', '3m', '--style', 'compact', '--predicate', f'process == "{name}" AND messageType >= 16').stdout
    print(log[-3000:], flush=True)


class Phone:
    def __init__(self, kind, port):
        self.kind, self.port = kind, port
        version, name, self.id = newest(kind)
        print(f'== {name}, iOS {".".join(map(str, version))}', flush=True)
        simctl('boot', self.id)
        # The first start of a fresh simulator can take many minutes on a shared Mac.
        simctl('bootstatus', self.id, '-b')
        r = simctl('install', self.id, APP)
        assert not r.returncode, r.stderr
        run = glob.glob(f'{DRIVER}/Build/Products/*.xctestrun')[0]
        # On a busy Mac the driver can need minutes, and now and then it never comes up; then a second start helps.
        for _ in range(3):
            self.driver = subprocess.Popen(
                ['xcodebuild', 'test-without-building', '-xctestrun', run, '-destination', f'id={self.id}'],
                stdout=open(f'{OUT}/driver-{kind}.txt', 'w'), stderr=subprocess.STDOUT, env={**os.environ, 'TEST_RUNNER_USE_PORT': str(port)})
            if self.answers(600):
                break
            print('the driver did not start, once more', flush=True)
            self.driver.terminate()
            self.driver.wait()
        else:
            raise SystemExit('the driver did not start:\n' + open(f'{OUT}/driver-{kind}.txt').read()[-3000:])
        self.open()
        # A new player is told about their data first.
        self.find('^Continue$', wait=20)
        self.shot('privacy')
        self.press('^Continue$')

    def answers(self, seconds):
        end = time.time() + seconds
        while time.time() < end and self.driver.poll() is None:
            try:
                self.call('GET', '/status')
                return True
            except (OSError, RuntimeError):
                time.sleep(2)
        return False

    def call(self, method, path, body=None):
        q = urllib.request.Request(f'http://127.0.0.1:{self.port}{path}', method=method, headers={'Content-Type': 'application/json'}, data=None if body is None else json.dumps(body).encode())
        # A busy Mac now and then lets a question wait for more than a minute. Looking twice does no harm, touching twice would.
        for last in (method != 'GET', True):
            try:
                return json.load(urllib.request.urlopen(q, timeout=90))['value']
            except urllib.error.HTTPError as e:
                raise RuntimeError(e.read().decode()[:400])
            except TimeoutError:
                if last:
                    raise

    def open(self, *words):
        simctl('terminate', self.id, PKG)
        caps = {'bundleId': PKG, 'shouldWaitForQuiescence': False, 'forceAppLaunch': True, 'arguments': list(words)}
        self.session = '/session/' + self.call('POST', '/session', {'capabilities': {'alwaysMatch': caps}})['sessionId']
        # Some outlines breathe without end, so do not wait for a quiet screen.
        self.call('POST', self.session + '/appium/settings', {'settings': {'waitForIdleTimeout': 0, 'animationCoolOffTimeout': 0}})
        time.sleep(3)
        try:
            self.settle()
        except RuntimeError:
            died()
            raise

    def stored(self, change=None):
        """The save on the phone, as the app wrote it. `change` puts another one in its place while the app is off."""
        if change:
            # iCloud would join it with what was played here before.
            change = {**change, 'settings': {**change.get('settings', {}), 'cloud': False}}
            simctl('terminate', self.id, PKG)
        time.sleep(1.5)
        at = os.path.join(simctl('get_app_container', self.id, PKG, 'data').stdout.strip(), 'Library/Application Support', PKG, 'RCTAsyncLocalStorage_V1')
        key, manifest = 'tipatip/1', os.path.join(at, 'manifest.json')
        big = os.path.join(at, hashlib.md5(key.encode()).hexdigest())
        if change:
            all_ = json.load(open(manifest))
            # Long values have a file of their own.
            all_[key] = None
            json.dump(change, open(big, 'w'))
            json.dump(all_, open(manifest, 'w'))
            return change
        short = json.load(open(manifest)).get(key)
        return json.loads(short) if short else json.load(open(big))

    def tracking(self, yes):
        """Answers Apple's tracking question if it is up."""
        try:
            if 'track' not in (self.call('GET', self.session + '/alert/text') or '').lower():
                return False
        except RuntimeError:
            return False
        self.shot('tracking')
        self.call('POST', self.session + ('/alert/accept' if yes else '/alert/dismiss'), {'name': 'Allow' if yes else 'Ask App Not to Track'})
        time.sleep(1)
        return True

    def see_ad(self, most=150):
        """Google's test ad, to its end, and away with it."""
        begin = time.time()
        home = lambda seen: any(re.search(r'^(Collect$|Endless\.)', n[0]) and n[4] > n[2] for n in seen)
        while home(self.nodes()):
            if time.time() - begin > 150:
                raise RuntimeError('no ad came')
            # On a slow Mac Google has no ad ready at the first asking. The button says so until it is pressed again.
            time.sleep(8)
            # Whoever says no gets the ad and its reward all the same.
            if self.tracking(False):
                print('    said no to tracking', flush=True)
                begin = time.time()
                continue
            again = [n for n in self.nodes() if n[0] in ('Watch an ad to double your reward', 'No ad available right now') and n[4] > n[2]]
            if again:
                print('    asks for the ad once more', flush=True)
                self.tap(*middle(again[-1][2:]))
                time.sleep(4)
        begin = time.time()
        time.sleep(12)
        self.shot('ad-double')
        tries = 0
        while True:
            seen, at = self.nodes(), time.time() - begin
            if home(seen):
                return
            if at > most:
                raise RuntimeError('the ad does not close')
            print(f'    the ad at {at:.0f} s:', [n[:2] for n in seen if n[0]][:12], flush=True)
            # Before its end a tap on the cross only asks whether to leave without the reward.
            if at > 40:
                spot = self.cross(seen, tries)
                print('    touches', [round(v) for v in spot], 'of', [n for n in seen if re.search('(?i)close|dismiss', n[0] + ' ' + n[1])], flush=True)
                self.tap(*spot)
                tries += 1
            time.sleep(3)

    def cross(self, seen, tries):
        """Where to touch to close the ad. Google's consent form waits unseen behind it and has a "close" of its own, so only one in the upper right corner counts; every second time the place where the cross is drawn."""
        w, h = max(n[4] for n in seen[:3]), max(n[5] for n in seen[:3])
        corner = [m for m in (middle(n[2:]) for n in seen if re.search('(?i)close|dismiss', n[0] + ' ' + n[1]) and n[4] > n[2]) if w * 0.8 < m[0] < w and 0 < m[1] < h * 0.15]
        if corner and tries % 2 == 0:
            return corner[-1]
        return (w * 0.945, h * (0.098 if self.kind == 'iPhone' else 0.032))

    def settle(self):
        """Waits until the buttons of the home screen have kept their places for longer than the opening leaves them alone. Until then they are on their way, and the app is still busy starting."""
        before, since, end = None, time.time(), time.time() + 60
        while time.time() < end:
            now = [tuple(round(v) for v in n[2:]) for n in self.nodes() if re.match(r'(Settings|Ayarlar)$|(Classic|Levels|Klasik)\.', n[0]) and n[4] > n[2]]
            if len(now) < 2 or now != before:
                before, since = now, time.time()
            elif time.time() - since > 4:
                return
            time.sleep(0.5)

    def shot(self, name):
        simctl('io', self.id, 'screenshot', f'{OUT}/{self.kind}-{name}.png')

    def nodes(self):
        """Everything on screen: (label, id, x0, y0, x1, y1)."""
        out = []

        def walk(n):
            r = n.get('rect') or {}
            x, y = r.get('x', 0), r.get('y', 0)
            out.append((n.get('label') or '', n.get('rawIdentifier') or n.get('name') or '', x, y, x + r.get('width', 0), y + r.get('height', 0)))
            for c in n.get('children') or []:
                walk(c)
        walk(self.call('GET', self.session + '/source?format=json'))
        return out

    def find(self, pattern, by=0, wait=8):
        end = time.time() + wait
        while True:
            seen = self.nodes()
            hits = [n for n in seen if re.search(pattern, n[by]) and n[4] > n[2]]
            if hits:
                return hits[-1][2:]
            if time.time() > end:
                raise RuntimeError(f'not on screen: {pattern}. There is: {list(dict.fromkeys(n[0] or n[1] for n in seen if n[0] or n[1]))[:30]}')
            time.sleep(0.4)

    def scroll_to(self, pattern):
        """Scrolls a page up until something is well in view."""
        for _ in range(8):
            screen = self.nodes()
            w, h = max(n[4] for n in screen[:3]), max(n[5] for n in screen[:3])
            if any(re.search(pattern, n[0]) and n[4] > n[2] and 120 < n[3] and n[5] < h - 60 for n in screen):
                return
            self.finger(w / 2, h * 0.7, (400, w / 2, h * 0.45), (200, w / 2, h * 0.45))
            time.sleep(0.6)
        raise RuntimeError(f'not on the page: {pattern}')

    def finger(self, x, y, *way):
        """Down at x, y, then along the way of (ms, x, y), then up."""
        steps = [{'type': 'pointerMove', 'duration': 0, 'x': x, 'y': y}, {'type': 'pointerDown', 'button': 0}]
        steps += [{'type': 'pointerMove', 'duration': ms, 'x': a, 'y': b} for ms, a, b in way] + [{'type': 'pointerUp', 'button': 0}]
        self.call('POST', self.session + '/actions', {'actions': [{'type': 'pointer', 'id': 'f', 'parameters': {'pointerType': 'touch'}, 'actions': steps}]})

    def tap(self, x, y):
        self.finger(x, y, (60, x, y))

    def press(self, pattern, after=0.9):
        self.tap(*middle(self.find(pattern)))
        time.sleep(after)

    def move(self, screen, w, slot, kind, dealt, cells):
        piece, board = middle(box(screen, f'piece-{slot}')), box(screen, 'board')
        turns, x, y = drop(board, w, 1, kind, dealt, cells, piece)
        for _ in range(turns):
            self.tap(*piece)
            time.sleep(0.3)
        self.finger(*piece, (600, x, y), (250, x, y))
        time.sleep(0.5)

    def cut(self, screen, w, cell):
        self.tap(*cell_at(box(screen, 'board'), w, cell))
        time.sleep(1)


def middle(b):
    return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2


def box(screen, name):
    hits = [n[2:] for n in screen if n[1] == name and n[4] > n[2]]
    if not hits:
        raise RuntimeError(f'no {name}. There is: {[n[:2] for n in screen if n[0] or n[1]][:40]}')
    return hits[-1]


def play(kind, port):
    p = Phone(kind, port)
    begin = time.time()

    def check(name, f):
        # ONLY='reminders|an ad' plays just these steps.
        if not re.search(os.environ.get('ONLY') or '', name):
            return
        try:
            f()
            print('ok  ', name, flush=True)
        except Exception as e:
            failed.append(f'{kind}: {name}')
            print('FAIL', name, str(e)[:900], flush=True)
            p.shot('fail-' + re.sub(r'\W+', '-', name))
            p.open()

    # The simulators are slow on a shared Mac, so the iPad plays the short version.
    many = 12 if kind == 'iPhone' else 3

    def lesson(must=False):
        """A new rule comes with a card once."""
        time.sleep(0.6)
        if must:
            p.find('^Got it$')
        if any(n[0] == 'Got it' for n in p.nodes()):
            p.shot('lesson')
            p.press('^Got it$')

    def reminders():
        p.press('^Settings')
        p.find('^Save to iCloud$')
        p.press('^Notifications$')
        for _ in range(6):
            time.sleep(2)
            p.shot('ask')
            try:
                p.call('POST', p.session + '/alert/accept', {})
                break
            except RuntimeError:
                pass
        else:
            raise RuntimeError('no question from the phone')
        time.sleep(2)
        # Only shown once the phone has agreed.
        p.scroll_to('^Send a notification in 10')
        p.shot('reminders')
        p.open()
    check('reminders and iCloud', reminders)

    def levels():
        p.shot('home')
        p.press(r'^Classic\.')
        for i in range(many):
            level = LEVELS[i]
            w = level['b'].index('/')
            tray = list(level['p'])
            lesson()
            for kind_, *cells in level['a']:
                screen = p.nodes()
                # On a slow Mac the card of a new rule can come after the look for it above, and lies over the board then.
                if any(n[0] == 'Got it' for n in screen):
                    lesson()
                    screen = p.nodes()
                if kind_ == 'x':
                    p.cut(screen, w, cells[0])
                    continue
                slot = tray.index(kind_)
                tray[slot] = None
                p.move(screen, w, slot, kind_, 0, cells)
            p.find('^Next level$')
            if i in (0, 6):
                time.sleep(1)
                p.shot(f'won-{i + 1}')
            p.press('^Next level$')
            print('    level', i + 1, flush=True)
    check(f'{many} levels', levels)

    def restart():
        p.open()
        # Three levels are solved, so the day has its gift now.
        p.find('^Day 1, ')
        p.shot('gift')
        p.press('^Collect$', 1.5)
        p.find(rf'^Levels\. {many} of')
        p.press(r'^Levels\.')
        p.shot('levels')
        p.press('^Back$')
    check('progress survives a restart', restart)

    def daily():
        moves, score, pairs = daily_game(time.strftime('%Y-%m-%d'))
        p.press(r'^Daily\.', 1.5)
        p.shot('daily-intro')
        p.press('^Start$', 1)
        screen = p.nodes()
        counting = stone = warned = False
        for slot, kind_, dealt, cells in moves:
            if slot < 0:
                p.press('^Scissors', 0.3)
                p.cut(screen, 7, cells[0])
            else:
                p.move(screen, 7, slot, kind_, dealt, cells)
            now = p.nodes()
            if any(n[0] == 'One match per shape' for n in now):
                # Whoever has not got as far as level 8 meets its rule here.
                lesson()
                now = p.nodes()
            if not warned and any('next match creates an obstacle' in n[0] for n in now):
                warned = True
                time.sleep(1.5)
                lesson(must=True)
            restarted = any('5 matches until' in n[0] for n in now)
            counting |= not restarted
            if counting and restarted and not stone:
                stone = True
                time.sleep(1.5)
                p.shot('stone')
        time.sleep(2)
        p.shot('daily-over')
        p.find(f'^{score}$')
        p.find(f'^{pairs}$')
        assert stone, 'no stone'
        p.open()
        p.find(r'^Daily\. Today: ' + str(score))
        p.press(r'^Daily\.', 1)
        p.find(r'^\d+ \w+, ' + str(score) + r'\b')
        p.shot('calendar')
        p.press('^Back$', 1)

    def pages():
        for name in ('Endless', 'Trophies', 'Settings'):
            p.press(rf'^{name}\b')
            p.shot(name.lower())
            if name == 'Endless':
                # Only who has not met the rule in level 8 gets its card here.
                lesson()
            p.press('^Home$' if name == 'Endless' else '^Back$')
    check('endless, shapes and settings', pages)

    def rewards():
        """A reward that an ad doubles, and the big chest."""
        day = time.strftime('%Y-%m-%d')
        p.stored(day_save(day, 3))
        p.open()
        p.find('^Day 4, 2 lives', wait=20)
        p.shot('reward')
        p.press('^Watch an ad to double your reward$', 0)
        p.see_ad()
        p.shot('doubled')
        holds(p.stored(), lives=9, hints=3, giftRow=4)
        p.stored(day_save(day, 6))
        p.open()
        p.press('^Open the chest$', 0)
        for i in range(3):
            p.shot(f'chest-big-{i}')
        # Its show takes six seconds, longer on a slow machine.
        time.sleep(9)
        p.shot('chest-big')
        holds(p.stored(), lives=7, hints=5, giftRow=7, minutes=(15, 30))
        p.press('^Continue$')

    def puzzle_chests():
        """The end of a daily puzzle on its third and on its seventh day in a row."""
        for row, name, has in ((2, 'small', {'lives': 6, 'hints': 4, 'minutes': (15,)}), (6, 'big', {'lives': 7, 'hints': 5, 'minutes': (30,)})):
            p.stored(over_save(time.strftime('%Y-%m-%d'), row))
            p.open()
            p.press(r'^Daily\.', 0)
            for i in range(3):
                p.shot(f'puzzle-{name}-{i}')
            time.sleep(9)
            p.shot(f'puzzle-{name}')
            holds(p.stored(), **has)
            p.find('^Puzzle gift: ')

    def pack():
        """The window of the fullest pack, a look without buying, then a purchase in the test shop."""
        save = day_save(time.strftime('%Y-%m-%d'), 3)
        save['wallet']['giftDay'] = time.strftime('%Y-%m-%d')
        p.stored(save)
        p.open()
        p.press('^Shop$', 1.5)
        p.scroll_to(r'^Big Haul\. ')
        p.press(r'^Big Haul\. ', 4)
        p.shot('pack')
        # The veil has the same name as the cross.
        p.tap(*middle(min((n[2:] for n in p.nodes() if n[0] == 'Close' and n[4] > n[2]), key=lambda b: (b[2] - b[0]) * (b[3] - b[1]))))
        time.sleep(1.5)
        holds(p.stored(), lives=5, hints=3)
        p.press(r'^Big Haul\. ', 3)
        p.press('^Get it · ')
        p.press(r'^Pay \(test\)$')
        p.find('^Purchase complete')
        p.shot('pack-bought')
        holds(p.stored(), lives=15, hints=18)
        p.press('^Continue$')

    def hints():
        """Five hints, which fly into the counter without a chest."""
        save = day_save(time.strftime('%Y-%m-%d'), 3)
        save['wallet']['giftDay'] = time.strftime('%Y-%m-%d')
        p.stored(save)
        p.open()
        p.press('^Shop$', 1.5)
        p.shot('shop')
        p.scroll_to(r'^5 Hints\. ')
        p.press(r'^5 Hints\. ', 1.5)
        p.press('^Get it · ')
        p.press(r'^Pay \(test\)$', 0)
        for i in range(4):
            p.shot(f'hints-{i}')
        time.sleep(3)
        p.shot('hints-bought')
        holds(p.stored(), lives=5, hints=8)
        p.press('^Continue$')

    def language():
        """The language key, on an English iPhone in Türkiye. Each choice counts at once and after a restart."""
        turkey = ('-AppleLanguages', '(en)', '-AppleLocale', 'en_TR')
        p.open(*turkey)
        p.press('^Settings', 1.5)
        for key, choice, name, then in (('Language', 'English', 'en', 'Language'), ('Language', 'Türkçe', 'tr', 'Dil'), ('Dil', 'Cihaz dili', 'system', 'Language')):
            p.scroll_to(f'^{key}$')
            p.press(f'^{key}$', 1.2)
            p.shot(f'language-before-{name}')
            p.press(f'^{choice}$', 1.5)
            p.scroll_to(f'^{then}$')
            p.shot(f'language-{name}')
            assert p.stored()['settings']['lang'] == name
            if name == 'tr':
                p.open(*turkey)
                p.press('^Ayarlar', 1.5)
        p.open()

    def old(version):
        """Someone who played an older version gets this one."""
        save = p.stored(old_save(version))
        p.open()
        # Nobody was told about their data before version 7. The first reward comes right after, because more than three levels are solved.
        p.press('^Continue$')
        p.find('^Day 1, ', wait=20)
        p.press('^Collect$', 1.5)
        p.find(r'^Levels\. 12 of')
        p.shot(f'old-{version}')
        now = p.stored()
        kept(save, now)
        holds(now, lives=save['wallet']['lives'] + 1, hints=save['wallet']['hints'])
        p.press(r'^Classic\.', 1.5)
        # The piece that was put down before the update is still on the board.
        left = {n[1] for n in p.nodes() if n[1].startswith('piece-')}
        p.shot(f'old-{version}-level')
        if len(left) != 1:
            raise RuntimeError(f'level 13 is not as it was left: {left}')
        p.press('^Home$|^Back$')

    def turkish():
        simctl('ui', p.id, 'appearance', 'dark')
        p.open('-AppleLanguages', '(tr)', '-AppleLocale', 'tr_TR')
        p.find(r'^Klasik\.')
        p.shot('tr-dark')
        p.press(r'^Sonsuz\.')
        p.shot('tr-dark-endless')
        simctl('ui', p.id, 'appearance', 'light')
        p.open()
    check('dark, on a Turkish phone', turkish)

    if kind == 'iPhone':
        # About a hundred touches: too many for a Mac that is having a slow day.
        if time.time() - begin < 900:
            check('a whole daily game, its stone and its day in the calendar', daily)
        else:
            print('skip', 'the daily game, because this Mac is slow', flush=True)

    check('a reward doubled by an ad, and the big chest', rewards)
    check('the two chests of the daily puzzle', puzzle_chests)
    check('the window of a pack and a purchase', pack)
    check('five hints from the shop', hints)
    check('the language key', language)
    for v in (3, 4, 5, 6):
        check(f'a save of version {v}', lambda v=v: old(v))

    p.driver.terminate()
    log = simctl('spawn', p.id, 'log', 'show', '--last', '20m', '--style', 'compact', '--predicate', 'subsystem == "com.facebook.react.log"').stdout
    errors = [l for l in log.splitlines() if re.search(r'react.log.*(Error|Warn|error:)', l)]
    print('script errors:', len(errors), *errors[:8], sep='\n')
    simctl('shutdown', p.id)
    return errors


if __name__ == '__main__':
    bad = []
    for k, kind in enumerate(KINDS):
        bad += play(kind, 8100 + k)
    name = os.path.splitext(os.path.basename(APP.rstrip('/')))[0]
    crashes = [f for f in glob.glob(os.path.expanduser('~/Library/Logs/DiagnosticReports/*')) if os.path.basename(f).startswith(name)]
    print('crashes:', len(crashes))
    for f in crashes[:2]:
        print(open(f).read()[:3000])
    print('failed:', failed)
    sys.exit(bool(failed or bad or crashes))

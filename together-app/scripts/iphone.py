"""Plays the app on an iPhone and an iPad simulator with several fingers at once, and saves pictures in ./iphone.

Needs a Mac, a simulator build, WebDriverAgent built for testing, and answers.json from scripts/answers.mts:
    python3 scripts/iphone.py built/ikilim.app ../driver/out iPhone iPad
"""
import glob, json, math, os, re, subprocess, sys, threading, time
import urllib.request

APP, DRIVER, KINDS = sys.argv[1], sys.argv[2], sys.argv[3:]
PKG = 'app.ikilim'
OUT = 'iphone'
HERE = os.path.dirname(os.path.abspath(__file__))
ANSWERS = json.load(open(os.path.join(HERE, '..', 'answers.json')))
os.makedirs(OUT, exist_ok=True)
failed = []


def simctl(*a, **k):
    return subprocess.run(['xcrun', 'simctl', *a], capture_output=True, text=True, timeout=900, **k)


def newest(kind):
    """The newest plain model of a kind: the standard iPhone, the smallest iPad."""
    found = []
    for runtime, devices in json.loads(simctl('list', 'devices', 'available', '-j').stdout)['devices'].items():
        version = [int(n) for n in re.findall(r'\d+', runtime)]
        for d in devices:
            if 'iOS' in runtime and re.match(r'iPhone \d+$' if kind == 'iPhone' else r'iPad mini', d['name']):
                found.append((version, d['name'], d['udid']))
    return max(found)


class Phone:
    def __init__(self, kind, port):
        self.kind, self.port = kind, port
        version, self.name, self.id = newest(kind)
        print(f'== {self.name}, iOS {".".join(map(str, version))}', flush=True)
        simctl('boot', self.id)
        t = time.time()
        # The first start of a fresh simulator can take many minutes on a shared Mac.
        simctl('bootstatus', self.id, '-b')
        print(f'started in {time.time() - t:.0f} s', flush=True)
        r = simctl('install', self.id, APP)
        assert not r.returncode, r.stderr
        run = glob.glob(f'{DRIVER}/Build/Products/*.xctestrun')[0]
        # The driver reads its port from the environment that xcodebuild passes on.
        self.driver = subprocess.Popen(['xcodebuild', 'test-without-building', '-xctestrun', run, '-destination', f'id={self.id}'],
                                       stdout=open(f'{OUT}/driver-{kind}.txt', 'w'), stderr=subprocess.STDOUT,
                                       env={**os.environ, 'TEST_RUNNER_USE_PORT': str(port)})
        for _ in range(90):
            try:
                self.call('GET', '/status'); break
            except OSError:
                time.sleep(2)
        else:
            raise SystemExit('the driver did not start:\n' + open(f'{OUT}/driver-{kind}.txt').read()[-3000:])
        self.open()

    def call(self, method, path, body=None):
        q = urllib.request.Request(f'http://127.0.0.1:{self.port}{path}', method=method, data=None if body is None else json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
        try:
            return json.load(urllib.request.urlopen(q, timeout=240))['value']
        except urllib.error.HTTPError as e:
            raise RuntimeError(e.read().decode()[:400])

    def open(self, *words):
        simctl('terminate', self.id, PKG)
        caps = {'bundleId': PKG, 'shouldWaitForQuiescence': False, 'forceAppLaunch': True, 'arguments': list(words)}
        self.session = '/session/' + self.call('POST', '/session', {'capabilities': {'alwaysMatch': caps}})['sessionId']
        # The game's clock never stands still, so do not wait for a quiet screen.
        self.call('POST', self.session + '/appium/settings', {'settings': {'waitForIdleTimeout': 0, 'animationCoolOffTimeout': 0}})
        time.sleep(3)
        size = self.call('GET', self.session + '/window/size')
        self.w, self.h = size['width'], size['height']

    def shot(self, name):
        simctl('io', self.id, 'screenshot', f'{OUT}/{self.kind}-{name}.png')

    def seen(self):
        out = []

        def walk(n):
            r = n.get('rect') or {}
            out.append((n.get('label') or '', n.get('rawIdentifier') or n.get('name') or '', r.get('x', 0), r.get('y', 0), r.get('x', 0) + r.get('width', 0), r.get('y', 0) + r.get('height', 0)))
            for c in n.get('children') or []:
                walk(c)
        walk(self.call('GET', self.session + '/source?format=json'))
        return out

    def find(self, pattern, by=0, wait=8):
        end = time.time() + wait
        while True:
            seen = self.seen()
            hits = [n for n in seen if re.search(pattern, n[by]) and n[4] > n[2]]
            if hits:
                return hits[-1][2:]
            if time.time() > end:
                raise RuntimeError(f'not on screen: {pattern}. There is: {list(dict.fromkeys(n[0] or n[1] for n in seen if n[0] or n[1]))[:30]}')
            time.sleep(0.4)

    def fingers(self, *lines):
        """Each finger is a list of (ms, x, y): down at the first, up at the last."""
        def one(k, line):
            t, x, y = line[0]
            steps = [{'type': 'pointerMove', 'duration': 0, 'x': x, 'y': y}, {'type': 'pause', 'duration': t}, {'type': 'pointerDown', 'button': 0}]
            for (a, *_), (b, x, y) in zip(line, line[1:]):
                steps.append({'type': 'pointerMove', 'duration': b - a, 'x': x, 'y': y})
            return {'type': 'pointer', 'id': f'f{k}', 'parameters': {'pointerType': 'touch'}, 'actions': steps + [{'type': 'pointerUp', 'button': 0}]}
        self.call('POST', self.session + '/actions', {'actions': [one(k, l) for k, l in enumerate(lines)]})

    def tap(self, b):
        x, y = middle(b)
        self.fingers([(0, x, y), (60, x, y)])

    def tap_text(self, p, **k):
        self.tap(self.find(p, **k))
        time.sleep(0.9)

    def has(self, pattern):
        return any(re.search(pattern, n[0]) for n in self.seen())

    def step(self, press, then):
        """Tap until the next screen is there. A busy Mac can lose a tap."""
        for _ in range(4):
            if self.has(press): self.tap(self.find(press))
            try:
                self.find(then, wait=6); time.sleep(0.5); return
            except RuntimeError:
                pass
        raise RuntimeError(f'{press} does not lead to {then}')

    def drag(self, y0, y1):
        self.fingers([(0, self.w / 2, self.h * y0), (350, self.w / 2, self.h * y1), (500, self.w / 2, self.h * y1)])
        time.sleep(0.9)

    def type(self, text):
        self.call('POST', self.session + '/wda/keys', {'value': list(text)})
        time.sleep(0.8)


def middle(b):
    return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2


def grid(n, w, h):
    """The same sums as gridFor in src/core/weave.ts."""
    return min((c for c in range(1, n + 1) if n % c == 0), key=lambda c: abs(math.log((w / c) / (h / (n / c)) / 0.8)))


def tile_places(r, b):
    if r['kind'] == 'thread':
        b = (b[0], b[1] + 26, b[2], b[3] - 26)
    n = len(r['tiles'])
    cols = r.get('cols') or grid(n, b[2] - b[0], b[3] - b[1])
    rows = n // cols
    place = lambda c, y: (b[0] + (b[2] - b[0]) * (c + 0.5) / cols, b[1] + (b[3] - b[1]) * (y + 0.5) / rows)
    if r['kind'] == 'thread' and rows > cols and (b[2] - b[0]) / cols > (b[3] - b[1]) / rows * 1.35:
        raise RuntimeError('this screen lays the thread on its side, which the script cannot follow')
    return [place(i % cols, i // cols) for i in range(n)]


def play(kind, port):
    p = Phone(kind, port)

    def check(name, f):
        try:
            f(); print('ok  ', name, flush=True)
        except Exception as e:
            failed.append(f'{kind}: {name}'); print('FAIL', name, str(e)[:900], flush=True)
            p.shot('fail-' + re.sub(r'\W+', '-', name))
            try:
                p.open()
                # A guide that was not finished comes back at every start.
                if p.has('^Skip$'): p.step('^Skip$', '^One phone. Two views.$')
            except Exception as e:
                print('could not start again:', str(e)[:300], flush=True)

    def sit():
        red, blue = p.find('seat-red', by=1), p.find('seat-blue', by=1)
        # Both players tap in the same moment.
        p.fingers([(0, *middle(red)), (80, *middle(red))], [(0, *middle(blue)), (80, *middle(blue))])
        time.sleep(2.6)
        return red[0], blue[1], red[2], blue[3]

    def leave():
        p.tap_text('^Paused$'); p.shot('paused'); p.tap_text('^Leave this game$'); home()

    def home():
        p.find('^One phone. Two views.$')

    def lower():
        home(); p.drag(0.75, 0.3)

    def guide():
        time.sleep(1.5); p.shot('learn-1')
        for i, title in ((2, '^Lay the phone flat'), (3, '^Now lean down low$'), (4, '^Can you both read it')):
            p.step('^Next$', title); p.shot(f'learn-{i}')
        p.step('^Play a first game$', '^Red: tap when ready$'); p.shot('ready')
        p.step('^Close$', '^One phone. Two views.$'); p.shot('home')
    check('guide', guide)

    def daily():
        p.tap_text('^Today|Today’s weave')
        for i, r in enumerate(ANSWERS[time.strftime('%Y-%m-%d')]):
            name = f'daily-{i + 1}-{r["kind"]}'
            b = sit(); at = tile_places(r, b); p.shot(name)
            # From the second round on a thumb rests on the red edge, and must not get in the way.
            thumb = lambda ms: [[(0, p.w * 0.2, b[3] + 28), (ms, p.w * 0.2, b[3] + 28)]] if i else []
            if r['kind'] == 'match':
                time.sleep(10); p.shot(name + '-closed')
                x, y = at[r['answer']]
                # One tap opens the board again, then both press. All in one go, since the board closes by itself.
                p.fingers([(0, *middle(b)), (60, *middle(b))], [(1500, x - 14, y), (2600, x - 14, y)], [(1900, x + 16, y + 10), (2600, x + 16, y + 10)], *thumb(2700))
                p.shot(name + '-found'); time.sleep(1.4)
            elif r['kind'] == 'trail':
                for t in r['order'][1:]:
                    p.fingers([(150, *at[t]), (220, *at[t])], *thumb(400)); time.sleep(0.15)
                time.sleep(1.2)
            else:
                way = [at[t] for t in r['path']]
                p.fingers([(200 + 220 * k, *xy) for k, xy in enumerate(way)], *thumb(600 + 220 * len(way))); time.sleep(1.5)
            print('    round', i + 1, r['kind'], flush=True)
        time.sleep(1.5); p.shot('result'); p.find('^No snags$')
    check('daily weave, five rounds without a snag', daily)

    def naming():
        p.tap(p.find('^word$', by=1)); time.sleep(1.2); p.type('angry ant'); p.shot('naming')
        p.type('\n'); time.sleep(0.5); p.shot('named'); p.tap_text('^Home$'); home()
    check('naming a motif', naming)

    def modes():
        for m in ('Match', 'Trail', 'Thread', 'Race'):
            p.tap_text(f'^{m}\\.'); sit(); p.shot(f'mode-{m.lower()}'); leave()
    check('every mode opens, pauses and leaves', modes)

    def pictures():
        data = simctl('get_app_container', p.id, PKG, 'data').stdout.strip()
        return glob.glob(f'{data}/**/*.png', recursive=True)

    def note():
        p.tap_text('^Secret note'); p.tap(p.find('note-red', by=1)); time.sleep(0.8); p.type('Dinner?')
        p.tap(p.find('note-blue', by=1)); time.sleep(0.6); p.type('My place'); p.shot('note-typing'); p.type('\n'); p.shot('note')
        p.tap(p.find('^Share$')); time.sleep(4); p.shot('note-sharing')
        made = pictures(); print('    shared pictures:', len(made)); assert made, 'no picture was made'
        os.system(f'cp "{made[-1]}" {OUT}/{kind}-note-card.png')
        p.open(); home()
    check('secret note is drawn and shared', note)

    def kilim():
        lower(); p.tap_text('^Our kilim$'); p.shot('kilim'); p.tap_text('^Back$')
        lower(); p.tap_text('^Our words$'); p.find('angry ant'); p.shot('words'); p.tap_text('^Back$')
    check('progress survives a restart', kilim)

    def tilt():
        lower(); p.tap_text('^Settings$'); p.shot('settings'); 
        for _ in range(4):
            if p.find('^Tilt it for me')[3] < p.h * 0.93: break
            p.drag(0.75, 0.4)
        p.tap_text('^Tilt it for me'); p.tap_text('^Back$')
        p.open(); p.tap_text('^Match\\.'); b = sit()
        for side, x, y in (('red', middle(b)[0], b[3] + 28), ('blue', b[2] + 28, middle(b)[1])):
            hold = threading.Thread(target=p.fingers, args=([(0, x, y), (4000, x, y)],))
            hold.start(); time.sleep(2); p.shot(f'tilt-{side}'); hold.join(); time.sleep(0.5)
        leave()
    check('tilting help', tilt)

    def helped():
        p.tap_text('^Thread\\.'); sit(); p.tap_text('^Paused$'); p.shot('paused-help')
        p.tap_text('^Dark board$'); p.tap_text('^Draw half of the way'); p.shot('helped'); leave()
    check('help and dark board from the pause screen', helped)

    def turkish():
        p.open('-AppleLanguages', '(tr)', '-AppleLocale', 'tr_TR'); p.find('^Tek telefon. İki bakış.$'); p.shot('tr-home')
        p.tap_text('^İz\\.'); p.shot('tr-ready'); sit(); p.shot('tr-trail')
        p.open('-AppleLanguages', '(en)', '-AppleLocale', 'en_US')
    check('Turkish phone', turkish)

    p.driver.terminate()
    log = simctl('spawn', p.id, 'log', 'show', '--last', '20m', '--style', 'compact', '--predicate', f'subsystem == "com.facebook.react.log" OR (process CONTAINS "kilim" AND messageType == fault)').stdout
    open(f'{OUT}/log-{kind}.txt', 'w').write(log)
    errors = [l for l in log.splitlines() if re.search(r'react.log.*(Error|Warn|error:)', l)]
    print('script errors:', len(errors), *errors[:8], sep='\n')
    simctl('shutdown', p.id)
    return errors


bad = []
for k, kind in enumerate(KINDS):
    bad += play(kind, 8100 + k)
crashes = [f for f in glob.glob(os.path.expanduser('~/Library/Logs/DiagnosticReports/*')) if 'kilim' in f]
print('crashes:', len(crashes))
for f in crashes[:2]:
    print(open(f).read()[:3000])
print('failed:', failed)
sys.exit(bool(failed or bad or crashes))

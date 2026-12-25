"""Walks the real app on an iPhone and an iPad simulator and saves pictures in shots/iphone/.

Needs a Mac, a simulator build and WebDriverAgent built for testing (see .github/workflows/everyday-app-iphone.yml):
    python3 e2e/iphone.py built/karis.app ../driver/out iPhone iPad
"""
import glob, json, os, re, subprocess, sys, time
import urllib.error, urllib.request

APP, DRIVER, KINDS = sys.argv[1], sys.argv[2], sys.argv[3:]
PKG = 'com.egekarse.karis'
OUT = 'shots/iphone'
os.makedirs(OUT, exist_ok=True)
failed = []


def simctl(*a):
    return subprocess.run(['xcrun', 'simctl', *a], capture_output=True, text=True, timeout=900)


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
        # The first start of a fresh simulator can take many minutes on a shared Mac.
        simctl('bootstatus', self.id, '-b')
        r = simctl('install', self.id, APP)
        assert not r.returncode, r.stderr
        run = glob.glob(f'{DRIVER}/Build/Products/*.xctestrun')[0]
        log = f'{OUT}/driver-{kind}.txt'
        self.driver = subprocess.Popen(['xcodebuild', 'test-without-building', '-xctestrun', run, '-destination', f'id={self.id}'],
                                       stdout=open(log, 'w'), stderr=subprocess.STDOUT, env={**os.environ, 'TEST_RUNNER_USE_PORT': str(port)})
        for _ in range(90):
            try:
                self.call('GET', '/status')
                break
            except OSError:
                time.sleep(2)
        else:
            sys.exit('the driver did not start:\n' + open(log).read()[-3000:])

    def call(self, method, path, body=None):
        data = None if body is None else json.dumps(body).encode()
        q = urllib.request.Request(f'http://127.0.0.1:{self.port}{path}', method=method, data=data, headers={'Content-Type': 'application/json'})
        try:
            return json.load(urllib.request.urlopen(q, timeout=90))['value']
        except urllib.error.HTTPError as e:
            raise RuntimeError(e.read().decode()[:400])

    def open(self, *words):
        simctl('terminate', self.id, PKG)
        caps = {'bundleId': PKG, 'shouldWaitForQuiescence': False, 'forceAppLaunch': True, 'arguments': list(words)}
        self.session = '/session/' + self.call('POST', '/session', {'capabilities': {'alwaysMatch': caps}})['sessionId']
        time.sleep(4)

    def shot(self, name):
        time.sleep(0.6)
        simctl('io', self.id, 'screenshot', f'{OUT}/{self.kind}-{name}.png')
        print('shot ', name, flush=True)

    def seen(self):
        out = []

        def walk(n):
            r = n.get('rect') or {}
            x, y = r.get('x', 0), r.get('y', 0)
            out.append((n.get('label') or '', n.get('rawIdentifier') or n.get('name') or '', (x, y, x + r.get('width', 0), y + r.get('height', 0))))
            for c in n.get('children') or []:
                walk(c)
        walk(self.call('GET', self.session + '/source?format=json'))
        return out

    def find(self, what, wait=10):
        """The place of a test id, or of a label, or of a label that goes on after a colon or comma."""
        end = time.time() + wait
        while True:
            seen = self.seen()
            hits = [b for label, name, b in seen if b[2] > b[0] and (name == what or label == what or re.match(re.escape(what) + '[:,]', label))]
            if hits:
                return hits[-1]
            if time.time() > end:
                raise RuntimeError(f'not on screen: {what}. There is: {list(dict.fromkeys(l or n for l, n, _ in seen if l or n))[:40]}')
            time.sleep(0.4)

    def tap(self, what, times=1):
        x0, y0, x1, y1 = self.find(what)
        for _ in range(times):
            self.touch(((x0 + x1) / 2, (y0 + y1) / 2))
            time.sleep(0.3)
        time.sleep(0.7)

    def touch(self, *line):
        steps = [{'type': 'pointerMove', 'duration': 0, 'x': line[0][0], 'y': line[0][1]}, {'type': 'pointerDown', 'button': 0}]
        steps += [{'type': 'pointerMove', 'duration': 350, 'x': x, 'y': y} for x, y in line[1:]] or [{'type': 'pause', 'duration': 60}]
        steps.append({'type': 'pointerUp', 'button': 0})
        self.call('POST', self.session + '/actions', {'actions': [{'type': 'pointer', 'id': 'f', 'parameters': {'pointerType': 'touch'}, 'actions': steps}]})

    def drag(self, y0, y1):
        s = self.call('GET', self.session + '/window/size')
        self.touch((s['width'] / 2, s['height'] * y0), (s['width'] / 2, s['height'] * y1))
        time.sleep(1.2)

    def type(self, text):
        self.call('POST', self.session + '/wda/keys', {'value': list(text)})
        time.sleep(0.6)

    def turn(self, way):
        self.call('POST', self.session + '/orientation', {'orientation': way})
        time.sleep(2)


def walk(kind, port):
    p = Phone(kind, port)

    def check(name, f):
        try:
            f()
            print('ok   ', name, flush=True)
        except Exception as e:
            failed.append(f'{kind}: {name}')
            print('FAIL ', name, str(e)[:900], flush=True)
            p.shot('fail-' + re.sub(r'\W+', '-', name))
            p.open()

    def first():
        p.open('-AppleLanguages', '(en)', '-AppleLocale', 'en_GB')
        p.shot('01-start')
        p.tap('start-go')
        p.tap('height')
        p.type('178')
        p.shot('02-height')
        p.tap('height-next')
        p.shot('03-guess')
        p.tap('start-skip')
        p.tap('hop-field', 4)
        p.shot('04-measured')
        p.tap('measure-save')
        p.shot('05-save')
        p.tap('Back')
    check('first length', first)

    def fit():
        p.tap('tab-fit')
        p.tap('example')
        p.shot('06-fit')
        p.drag(0.8, 0.35)
        p.tap('Front door')
        time.sleep(3)
        p.shot('07-door')
        p.tap('Back')
    check('will it fit', fit)

    def book():
        p.tap('tab-book')
        p.shot('08-notebook')
        p.tap('Add place')
        p.tap('Opening height, cm')
        p.type('203')
        p.shot('09-keyboard')
        p.tap('Back')
        p.shot('10-leave')
        p.tap("Don't save")
    check('notebook', book)

    def settings():
        p.tap('Settings')
        p.shot('11-settings')
        p.tap('Your hand')
        p.shot('12-hand')
    check('settings', settings)

    def kept():
        p.open('-AppleLanguages', '(tr)', '-AppleLocale', 'tr_TR')
        p.tap('tab-book')
        p.find('Mutfak boşluğu' if any(l.startswith('Mutfak') for l, _, _ in p.seen()) else 'Kitchen gap')
        p.shot('13-tr-notebook')
        p.tap('tab-fit')
        p.shot('14-tr-fit')
        p.tap('tab-measure')
        p.tap('hop-field', 3)
        p.shot('15-tr-measure')
    check('kept after a restart, in Turkish', kept)

    def sideways():
        p.turn('LANDSCAPE')
        for tab in ('measure', 'fit', 'book'):
            p.tap(f'tab-{tab}')
            p.shot(f'16-sideways-{tab}')
        p.tap('Ayarlar')
        p.shot('17-sideways-settings')
        p.turn('PORTRAIT')
    check('on its side', sideways)

    p.driver.terminate()
    log = simctl('spawn', p.id, 'log', 'show', '--last', '20m', '--style', 'compact', '--predicate', 'subsystem == "com.facebook.react.log"').stdout
    errors = [l for l in log.splitlines() if re.search(r'react.log.*(Error|Warn|error:)', l)]
    print('script errors:', len(errors), *errors[:8], sep='\n', flush=True)
    simctl('shutdown', p.id)
    return errors


bad = []
for k, kind in enumerate(KINDS):
    bad += walk(kind, 8100 + k)
crashes = [f for f in glob.glob(os.path.expanduser('~/Library/Logs/DiagnosticReports/*')) if os.path.basename(f).startswith('Kar')]
print('crashes:', len(crashes))
for f in crashes[:2]:
    print(open(f).read()[:3000])
print('failed:', failed)
sys.exit(bool(failed or bad or crashes))

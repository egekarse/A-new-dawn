"""Reads what the game sends over the network on an iPhone simulator, after a no and after a yes to Apple's tracking question.

Needs a Mac, mitmdump and WebDriverAgent (see .github/workflows/game-traffic.yml):
    python3 tools/traffic.py built.app ../driver/out

For each answer the game is started three times: new, again, and after it was removed and put back. What stays the same between the first two
and changes with the third can tell one player from another. Values are printed shortened. They belong to a simulator with test ads.
"""
import collections, glob, json, os, plistlib, re, subprocess, sys, time, urllib.parse

APP, DRIVER = sys.argv[1:3]
sys.argv = [sys.argv[0], APP, DRIVER, 'iPhone']
import iphone
from iphone import PKG, Phone, middle, simctl
from plays import day_save

FLOW = 'traffic.jsonl'
APPLE = r'(^|\.)(apple|icloud|mzstatic|apple-dns|aaplimg|cdn-apple)\.(com|net)$'


def sockets(name):
    """Open connections of the game and of its web views that do not go through the proxy."""
    out = subprocess.run(['lsof', '-nP', '-i', '-F', 'pcn'], capture_output=True, text=True).stdout
    cmd, seen = '', set()
    for l in out.splitlines():
        if l[0] == 'c':
            cmd = l[1:]
        elif l[0] == 'n' and '->' in l and re.search(name + '|WebKit', cmd, re.I):
            seen.add((cmd, l[1:].split('->')[1]))
    return seen


def flat(x, at=''):
    if isinstance(x, dict):
        for k, v in x.items():
            yield from flat(v, f'{at}.{k}' if at else str(k))
    elif isinstance(x, list):
        for v in x:
            yield from flat(v, at + '[]')
    else:
        yield at, str(x)


def values(r):
    """Every named value of a request."""
    url = urllib.parse.urlsplit(r['url'])
    yield from urllib.parse.parse_qsl(url.query, keep_blank_values=True)
    body, kind = r['body'], r['headers'].get('content-type', '')
    try:
        if 'json' in kind or body[:1] in '{[':
            yield from (('body:' + k, v) for k, v in flat(json.loads(body)))
        elif 'urlencoded' in kind or re.match(r'[\w.-]+=[^\s]*&', body):
            yield from (('body:' + k, v) for k, v in urllib.parse.parse_qsl(body, keep_blank_values=True))
        elif body:
            yield 'body', body
    except ValueError:
        yield 'body', body
    for h in ('cookie', 'authorization', 'x-goog-api-key', 'user-agent'):
        if h in r['headers']:
            yield 'header:' + h, r['headers'][h]


def prefs(p):
    at = simctl('get_app_container', p.id, PKG, 'data').stdout.strip()
    out = {}
    for f in glob.glob(at + '/Library/Preferences/*.plist'):
        try:
            out[os.path.basename(f)] = plistlib.load(open(f, 'rb'))
        except Exception as e:
            print('   unread', f, e)
    return out


p = None
runs, direct, saved = {}, {}, {}
name = os.path.splitext(os.path.basename(APP.rstrip('/')))[0]
for answer in ('no', 'yes'):
    for time_ in ('new', 'again', 'put back'):
        begin = sum(1 for _ in open(FLOW)) if os.path.exists(FLOW) else 0
        if not p:
            p = Phone('iPhone', 8100)
        elif time_ != 'again':
            simctl('terminate', p.id, PKG)
            simctl('uninstall', p.id, PKG)
            r = simctl('install', p.id, APP)
            assert not r.returncode, r.stderr
            p.open()
        p.stored(day_save(time.strftime('%Y-%m-%d'), 3))
        p.open()
        p.press('^Watch an ad to double your reward$', 0)
        seen = set()
        asked = False
        for i in range(25):
            seen |= sockets(name)
            asked = asked or p.tracking(answer == 'yes')
            time.sleep(1)
        p.shot(f'{answer}-{time_}')
        saved[answer, time_] = prefs(p)
        simctl('terminate', p.id, PKG)
        time.sleep(4)
        run = (answer, time_)
        runs[run] = [json.loads(l) for l in open(FLOW)][begin:]
        direct[run] = {s for s in seen if not re.search(r'(127\.0\.0\.1|\[::1\])', s[1])}
        print('==', *run, len(runs[run]), 'requests, asked:', asked, flush=True)
p.driver.terminate()

short = lambda v: v if len(v) < 70 else v[:50] + f'… ({len(v)})'
print('\n#### HOSTS')
for run, rs in runs.items():
    print(run, dict(collections.Counter(r['host'] for r in rs)))
    print('   past the proxy:', sorted(direct[run]))

for answer in ('no', 'yes'):
    print(f'\n#### VALUES, tracking {answer}: name, new | again | put back')
    table = collections.defaultdict(lambda: collections.defaultdict(set))
    for (b, t), rs in runs.items():
        if b == answer:
            for r in rs:
                if not re.search(APPLE, r['host']):
                    where = r['host'] + re.sub(r'\d{5,}', 'N', urllib.parse.urlsplit(r['url']).path)[:60]
                    for k, v in values(r):
                        table[where, k][t].add(v)
    for (where, k), by in sorted(table.items()):
        a, b, c = by['new'], by['again'], by['put back']
        both = {v for v in a & b if len(v) > 5}
        mark = 'PLAYER' if both - c else 'same' if both else ''
        print(f'{mark:7}{where} {k}: ' + ' | '.join('; '.join(short(v) for v in sorted(x)[:2]) or '-' for x in (a, b, c)))

print('\n#### ONLY AFTER ONE ANSWER (Google ad requests)')
names = {b: {(r['host'], k) for (x, _), rs in runs.items() if x == b for r in rs if not re.search(APPLE, r['host']) for k, _ in values(r)} for b in ('no', 'yes')}
print('only after a yes:', sorted(names['yes'] - names['no']))
print('only after a no: ', sorted(names['no'] - names['yes']))

print('\n#### KEPT ON THE PHONE')
for run, files in saved.items():
    for f, d in files.items():
        for k, v in sorted(flat(d)):
            print(run, f, k, '=', short(v))

"""Reads the traces of weak.py:  python3 tools/weak-read.py weak   (pip install perfetto)"""
import glob, os, re, sys
from perfetto.trace_processor import TraceProcessor

PKG = 'com.aegeanworks.tipatip'


def pct(v, p):
    v = sorted(v)
    return v[min(len(v) - 1, int(len(v) * p))] if v else 0


def read(f):
    tp = TraceProcessor(trace=f)
    q = lambda s: list(tp.query(s))
    me = f"(select upid from process where name='{PKG}' or cmdline='{PKG}' union select upid from thread where is_main_thread and name='{PKG[-15:]}')"
    print('\n###', os.path.basename(f)[:-8])
    # What the main thread and the drawing thread need for one picture.
    main = q(f"select s.id id, s.ts ts, s.dur dur, not exists (select 1 from ancestor_slice(s.id) x where x.name glob 'Choreographer#doFrame*') outmost from slice s join thread_track k on s.track_id=k.id join thread t using(utid) where t.upid in {me} and t.is_main_thread and s.name glob 'Choreographer#doFrame*' and s.dur>0 order by ts")
    draw = q(f"select s.id id, s.ts ts, s.dur dur from slice s join thread_track k on s.track_id=k.id join thread t using(utid) where t.upid in {me} and t.name='RenderThread' and s.name glob 'DrawFrame*' and s.depth=0 and s.dur>0 order by ts")
    wait = {}
    for r in q(f"select a.id id, sum(d.dur) w from slice a join thread_track k on a.track_id=k.id join thread t using(utid) join descendant_slice(a.id) d where t.upid in {me} and t.name='RenderThread' and a.name glob 'DrawFrame*' and a.depth=0 and (d.name glob '*encode' or d.name glob 'dequeueBuffer*' or d.name glob 'waiting for*' or d.name glob 'waitForever*' or d.name glob 'eglSwapBuffers*') and not exists (select 1 from ancestor_slice(d.id) x where x.name glob '*encode' or x.name glob 'dequeueBuffer*' or x.name glob 'eglSwapBuffers*' or x.name glob 'waiting for*' or x.name glob 'waitForever*') group by a.id"):
        wait[r.id] = r.w
    # The main thread waits for the drawing thread, and that one for the graphics of the emulator. Neither is work of the game.
    held = {}
    for r in q(f"select a.id id, sum(d.dur) w from slice a join thread_track k on a.track_id=k.id join thread t using(utid) join descendant_slice(a.id) d where t.upid in {me} and t.is_main_thread and a.name glob 'Choreographer#doFrame*' and d.name='postAndWait' group by a.id"):
        held[r.id] = r.w
    # One picture is in the trace twice, one inside of the other. Only the outer one counts. A turn that changes nothing on screen has no traversal.
    main = [r for r in main if r.outmost and r.id in held]
    m = [(r.dur - held[r.id]) / 1e6 for r in main]
    d = [(r.dur - wait.get(r.id, 0)) / 1e6 for r in draw]
    print(f'main thread per picture ms: n={len(m)} p50={pct(m, .5):.1f} p90={pct(m, .9):.1f} p99={pct(m, .99):.1f} max={max(m, default=0):.0f}  over 16.7 ms: {sum(x > 16.7 for x in m) / max(1, len(m)):.0%}')
    print(f'drawing thread without waiting ms: n={len(d)} p50={pct(d, .5):.1f} p90={pct(d, .9):.1f} p99={pct(d, .99):.1f} max={max(d, default=0):.0f}  whole p50={pct([r.dur / 1e6 for r in draw], .5):.1f}')
    # Pictures per second, second by second.
    end = q('select start_ts a, end_ts b from trace_bounds')[0]
    n = int((end.b - end.a) / 1e9) + 1
    per = [0] * n
    for r in main:
        per[int((r.ts - end.a) / 1e9)] += 1
    print('pictures in each second:', *per)
    half = [0] * (4 * n)
    for r in main:
        half[int((r.ts - end.a) / 25e7)] += 1
    print('pictures in each quarter of a second (15 is all):', *half)
    # While something moves without a rest, pictures follow each other every 16.7 ms. A gap of up to 700 ms between two is a stutter.
    gaps = [(b.ts - a.ts) / 1e6 for a, b in zip(main, main[1:]) if b.ts - a.ts < 700e6]
    lost = sum(max(0, round(x / 16.67) - 1) for x in gaps)
    print(f'rate while moving: {1000 * len(gaps) / max(1, sum(gaps)):.0f} fps, lost {lost} of {lost + len(gaps)}, longest gap ms: {max(gaps, default=0):.0f}')
    print('longest main ms at s:', *(f'{(r.dur - held[r.id]) / 1e6:.0f}@{(r.ts - end.a) / 1e9:.1f}' for r in sorted(main, key=lambda r: held[r.id] - r.dur)[:8]))
    for r in q(f"select coalesce(jank_type,'') j, count(*) c from actual_frame_timeline_slice where upid in {me} group by j order by c desc"):
        print('  frame:', r.j, r.c)
    span = (end.b - end.a)
    print('busy:', *(f'{r.n}={r.d / span:.0%}' for r in q(f"select t.name n, sum(s.dur) d from sched s join thread t using(utid) where t.upid in {me} and s.dur>0 group by t.name order by d desc limit 8")))
    print('others:', *(f'{r.n}={r.d / span:.0%}' for r in q(f"select p.name n, sum(s.dur) d from sched s join thread t using(utid) join process p using(upid) where t.upid not in {me} and s.dur>0 and p.name is not null group by p.name order by d desc limit 6")))
    # The longest stretches in which the script runs almost without a rest.
    runs = []
    for r in q(f"select s.ts ts, s.dur dur from sched s join thread t using(utid) where t.upid in {me} and t.name glob 'mqt*js*' and s.dur>0 order by ts"):
        if runs and r.ts - runs[-1][1] < 4e6:
            runs[-1][1] = r.ts + r.dur
        else:
            runs.append([r.ts, r.ts + r.dur])
    print('script, longest stretches ms at s:', *(f'{(b - a) / 1e6:.0f}@{(a - end.a) / 1e9:.1f}' for a, b in sorted(runs, key=lambda r: r[0] - r[1])[:6]))
    for who, cond in (('main', 't.is_main_thread'), ('RenderThread', "t.name='RenderThread'")):
        top = q(f"select s.name n, count(*) c, sum(s.dur - coalesce((select sum(k2.dur) from slice k2 where k2.parent_id=s.id),0)) d from slice s join thread_track k on s.track_id=k.id join thread t using(utid) where t.upid in {me} and {cond} and s.dur>0 group by s.name order by d desc limit 12")
        print(f'  {who} own time ms:', '; '.join(f'{r.n[:44]} {r.d / 1e6:.0f}/{r.c}' for r in top))
    # What the main thread does between the touch and the first second of a show.
    if 'full-set' in f or 'big-haul' in f:
        for a, b in ((1.2, 1.9), (1.9, 2.6), (2.6, 3.4)):
            sums = {}
            for r in q(f"select s.name n, s.dur - coalesce((select sum(k2.dur) from slice k2 where k2.parent_id=s.id),0) d from slice s join thread_track k on s.track_id=k.id join thread t using(utid) where t.upid in {me} and t.is_main_thread and s.dur>0 and s.ts between {end.a + int(a * 1e9)} and {end.a + int(b * 1e9)}"):
                n = re.sub(r'\d+', '', r.n)[-60:]
                sums[n] = (sums.get(n, (0, 0))[0] + r.d / 1e6, sums.get(n, (0, 0))[1] + 1)
            print(f'  main {a}-{b} s:', '; '.join(f'{n} {d:.0f}/{c}' for n, (d, c) in sorted(sums.items(), key=lambda x: -x[1][0])[:9]))
    tp.close()


for f in sorted(glob.glob(sys.argv[1] + '/*.pftrace'), key=os.path.getmtime):
    try:
        read(f)
    except Exception as e:
        print('cannot read', f, str(e)[:600])

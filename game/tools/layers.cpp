// Levels in which some squares hold two sheets of paper (chapter "Layers"), and the test that chose this rule.
// Built backwards from an empty board and proven forwards by an exhaustive solver, like tools/levelgen.cpp.
// g++ -O3 -march=native -std=c++20 -w -o /tmp/layers tools/layers.cpp
// /tmp/layers gen <seed> <seconds> <w> <h> <pieces> <pairs>   candidates for the chapter, one JSON per line
// /tmp/layers compare <seconds>                               layers against walls and pushes, on equal boards
#define main lgmain
#include "levelgen.cpp"
#undef main
enum Rule { LAYERS, WALLS, PUSH, PLAIN };
static Rule RULE = LAYERS;
// Squares that paper joins across, by direction. A wall takes a bit away on both of its sides.
static u64 okR, okL, okD, okU, STONES;
static void noWalls() { okR = NOTR, okL = NOTL, okD = okU = FULL; }
static inline u64 growZ(u64 b) { return (b | ((b & okR) << 1) | ((b & okL) >> 1) | ((b & okD) << W) | ((b & okU) >> W)) & FULL; }
static inline u64 floodZ(u64 seed, u64 b) {
  for (u64 p = 0; p != seed;) p = seed, seed = growZ(seed) & b;
  return seed;
}
struct Z {
  u64 b = 0, d = 0;  // paper, and the squares with a second sheet below
  array<signed char, 4> p{};
  int push = 0;
  vector<u64> spent;
};
static inline int cnt(u64 m) { return __builtin_popcountll(m); }
/** Twins leave with their upper sheet. What was below stays, and may have a twin of its own. Same order as pairUp in game.ts. */
static int resolveZ(Z& s, u64 seed) {
  int pairs = 0;
  deque<u64> q{seed & -seed};
  while (!q.empty()) {
    u64 at = q.front();
    q.pop_front();
    if (!(at & s.b)) continue;
    u64 me = floodZ(at, s.b), c = canon(me);
    if (isSpent(s.spent, c)) continue;
    int n = cnt(me);
    for (u64 rest = s.b & ~me; rest;) {
      u64 f = floodZ(rest & -rest, s.b);
      rest &= ~f;
      if (cnt(f) != n || canon(f) != c) continue;
      u64 gone = me | f, stay = gone & s.d;
      s.b = (s.b & ~gone) | stay;
      s.d &= ~gone;
      s.spent.push_back(c);
      sort(s.spent.begin(), s.spent.end());
      pairs++;
      for (u64 m = stay; m;) {
        u64 part = floodZ(m & -m, stay);
        m &= ~part;
        q.push_back(part & -part);
      }
      break;
    }
  }
  return pairs;
}
static u64 step1(u64 f, int dir) {
  if (dir == 0) return f & ~NOTR ? 0 : f << 1;
  if (dir == 1) return f & ~NOTL ? 0 : f >> 1;
  if (dir == 2) return f >> (N - W) ? 0 : f << W;
  return f & ((1ull << W) - 1) ? 0 : f >> W;
}
static u64 slid(u64 f, u64 others, int dir) {
  for (u64 n; (n = step1(f, dir)) && !(n & others);) f = n;
  return f;
}
static string keyZ(const Z& s) {
  string k((char*)&s.b, 8);
  k.append((char*)&s.d, 8);
  k.append((char*)s.p.data(), 4);
  k.push_back(s.push);
  k.append((char*)s.spent.data(), s.spent.size() * 8);
  return k;
}
static int leftZ(const Z& s) { return s.p[0] + s.p[1] + s.p[2] + s.p[3]; }
static unordered_map<string, R> memoZ;
/** EAGER: a player who takes a pair whenever there is one. */
static bool EAGER = false;
template <class F> static void movesZ(const Z& s, F f) {
  for (int t = 0; t < 4; t++)
    if (s.p[t])
      for (u64 m : placeOf[t])
        if (!(m & s.b)) {
          Z z = s;
          z.p[t]--;
          z.b |= m;
          f(z, resolveZ(z, m), t, m);
        }
  if (s.push)
    for (u64 r = s.b; r;) {
      u64 b = floodZ(r & -r, s.b);
      r &= ~b;
      for (int k = 0; k < 4; k++) {
        u64 to = slid(b, (s.b & ~b) | STONES, k);
        if (to == b) continue;
        Z z = s;
        z.push--;
        z.b = (s.b & ~b) | to;
        f(z, resolveZ(z, to), -1 - k, b);
      }
    }
}
static R solveZ(const Z& s) {
  int L = leftZ(s);
  if (!s.b && !L) return {1, 1};
  if (!L && !s.push) return {0, 0};
  string k = keyZ(s);
  auto it = memoZ.find(k);
  if (it != memoZ.end()) return it->second;
  if (++nodes > NLIM) return {0, 0};
  double sum = 0, sol = 0, all = 0, eager = 0;
  long n = 0, ne = 0;
  movesZ(s, [&](const Z& z, int got, int, u64) {
    n++;
    if (got) ne++;
    if (L + s.push == 1 && !got) return;
    R r = solveZ(z);
    sum += r.p;
    sol += r.sol;
    if (got) eager += r.p;
  });
  R r{!n ? 0 : EAGER && ne ? eager / ne : sum / n, sol};
  return memoZ[k] = r;
}
struct ActZ { int t; u64 m; };
struct Made { Z s; vector<ActZ> way; int pairs = 0, chain = 0, moves = 0; };
/** A copy of a shape on free squares that touches no paper it does not cover. */
static bool cleanOver(u64 A, u64 b) { return !(growZ(A) & b & ~A); }
static bool build(int np, int pushes, int pairs, int smin, int smax, Made& o) {
  u64 b = 0, d = 0, st = STONES;
  vector<u64> made;
  Z z;
  int did = 0, steps = np + pushes, chainAt = RULE == LAYERS && pairs > steps ? -2 : -1;
  vector<ActZ> back;
  for (int i = 0; i < steps; i++) {
    int rem = steps - i, want = pairs - did >= rem ? (pairs - did + rem - 1) / rem : i == 0 ? 1 : ri(2);
    if (RULE == LAYERS && want && did + want < pairs && !ri(3)) want++;
    u64 A = 0, last = 0;
    for (int k = 0; k < want; k++) {
      bool found = false;
      for (int tr1 = 0; tr1 < 30 && !found; tr1++) {
        int s = smin + ri(smax - smin + 1);
        u64 av = FULL & ~st & ~d;
        u64 a = 0;
        if (RULE == LAYERS && b && (k || ri(4))) {
          // Grown over paper that is already there, which turns into the lower sheet.
          u64 host = k ? last : 0;
          if (!host) {
            vector<u64> bl;
            for (u64 r = b; r;) {
              u64 f = floodZ(r & -r, b);
              r &= ~f;
              bl.push_back(f);
            }
            host = bl[ri(bl.size())];
          }
          if (host & ~av) continue;
          s = max(s, cnt(host) + 1);
          a = host;
          while (cnt(a) < s) {
            u64 e = growZ(a) & ~a & av;
            if (!e) break;
            int q = ri(cnt(e));
            while (q--) e &= e - 1;
            a |= e & -e;
          }
          if (cnt(a) != s) continue;
        } else {
          a = 1ull << ri(N);
          if (a & ~av) continue;
          while (cnt(a) < s) {
            u64 e = growZ(a) & ~a & av;
            if (!e) break;
            int q = ri(cnt(e));
            while (q--) e &= e - 1;
            a |= e & -e;
          }
          if (cnt(a) != s) continue;
        }
        if (floodZ(a & -a, a) != a || !cleanOver(a, b) || (RULE != LAYERS && (a & b))) continue;
        u64 c = canon(a);
        if (isSpent(made, c)) continue;
        for (int tr2 = 0; tr2 < 12 && !found; tr2++) {
          u64 e = randCopy(a, av & ~growZ(a));
          if (!e) break;
          if (floodZ(e & -e, e) != e || !cleanOver(e, b) || (RULE != LAYERS && (e & b))) continue;
          d |= (a | e) & b;
          b |= a | e;
          made.push_back(c);
          last = A = ri(2) ? a : e;
          did++;
          found = true;
        }
      }
      if (!found) return false;
    }
    bool doPush = pushes && (i >= np || ri(2));
    bool ok = false;
    if (doPush) {
      pushes--;
      if (!A) return false;
      for (int tr1 = 0; tr1 < 40 && !ok; tr1++) {
        u64 f = randBlob(1 + ri(max(1, cnt(A) - 1)), A);
        if (!f || f == A) continue;
        int dir = ri(4), far = 1 + ri(3);
        u64 from = f, others = (b & ~f) | st;
        bool free = true;
        for (int q = 0; q < far; q++) {
          u64 n = step1(from, dir ^ 1);
          if (!n || (n & others)) {
            free = q > 0;
            break;
          }
          from = n;
        }
        if (!free || from == f || !cleanOver(from, b & ~f)) continue;
        b = (b & ~f) | from;
        back.push_back({-1 - dir, from});
        z.push++;
        ok = true;
      }
    } else {
      u64 host = (A ? A : b) & ~d;
      for (int tr1 = 0; tr1 < 40 && !ok; tr1++) {
        int t = ri(4);
        if (t == 0 && ri(2)) continue;
        u64 m = placeOf[t][ri(placeOf[t].size())];
        if (m & ~host) continue;
        b &= ~m;
        z.p[t]++;
        back.push_back({t, m});
        ok = true;
      }
    }
    if (!ok) return false;
  }
  if (did < pairs || !b) return false;
  z.b = b;
  z.d = d;
  // Nothing may be waiting to leave on its own.
  set<u64> seen;
  for (u64 r = b; r;) {
    u64 f = floodZ(r & -r, b);
    r &= ~f;
    if (!seen.insert(canon(f)).second) return false;
  }
  reverse(back.begin(), back.end());
  Z s = z;
  o = {z, back, 0, 0, (int)back.size()};
  for (auto& a : back) {
    if (a.t >= 0) {
      if (a.m & s.b) return false;
      s.p[a.t]--;
      s.b |= a.m;
      int got = resolveZ(s, a.m);
      o.pairs += got;
      o.chain = max(o.chain, got);
    } else {
      if (a.m & ~s.b) return false;
      u64 to = slid(a.m, (s.b & ~a.m) | STONES, -1 - a.t);
      s.b = (s.b & ~a.m) | to;
      int got = resolveZ(s, to);
      o.pairs += got;
      o.chain = max(o.chain, got);
    }
  }
  return !s.b;
}
static void walls(int n) {
  noWalls();
  while (n--) {
    int c = ri(N);
    if (ri(2)) {
      if (c % W == W - 1) continue;
      okR &= ~(1ull << c);
      okL &= ~(1ull << (c + 1));
    } else {
      if (c + W >= N) continue;
      okD &= ~(1ull << c);
      okU &= ~(1ull << (c + W));
    }
  }
}
static void fresh() {
  memoZ.clear();
  nodes = 0;
}
static void compare(double secs) {
  setup(5, 5);
  STONES = 0;
  NLIM = 60000;
  const char* names[] = {"layers", "walls", "pushes", "plain"};
  printf("%-8s %7s %11s %10s %10s %10s %12s\n", "", "levels", "few answers", "pairs/move", "chains", "trap", "luck, log10");
  for (Rule r : {PLAIN, WALLS, PUSH, LAYERS}) {
    RULE = r;
    rng.seed(7);
    noWalls();
    mkPlace(0);
    auto t0 = chrono::steady_clock::now();
    long n = 0, few = 0, trap = 0, chain = 0;
    double pm = 0, luck = 0;
    while (chrono::duration<double>(chrono::steady_clock::now() - t0).count() < secs) {
      if (cm.size() > 2000000) cm.clear();
      if (r == WALLS) walls(6);
      Made o;
      if (!build(r == PUSH ? 1 : 2, r == PUSH ? 1 : 0, r == LAYERS ? 2 + ri(2) : 2, 2, 6, o)) continue;
      if (cnt(o.s.b) > 16) continue;
      EAGER = false;
      fresh();
      R q = solveZ(o.s);
      if (nodes > NLIM || q.sol <= 0) continue;
      n++;
      few += q.sol <= 4;
      luck += -log10(q.p);
      pm += (double)o.pairs / o.moves;
      chain += o.chain > 1;
      EAGER = true;
      fresh();
      trap += solveZ(o.s).p <= 0;
    }
    printf("%-8s %7ld %10.0f%% %10.2f %9.0f%% %9.0f%% %12.2f\n", names[r], n, 100. * few / n, pm / n, 100. * chain / n, 100. * trap / n, luck / n);
    fflush(stdout);
  }
}
int main(int argc, char** v) {
  if (string(v[1]) == "compare") {
    compare(atof(v[2]));
    return 0;
  }
  rng.seed(atoi(v[2]) * 7919 + 11);
  double secs = atof(v[3]);
  setup(atoi(v[4]), atoi(v[5]));
  int np = atoi(v[6]), pairs = atoi(v[7]);
  STONES = 0;
  noWalls();
  mkPlace(0);
  NLIM = 250000;
  set<string> seen;
  auto t0 = chrono::steady_clock::now();
  while (chrono::duration<double>(chrono::steady_clock::now() - t0).count() < secs) {
    if (cm.size() > 2000000) cm.clear();
    Made o;
    if (!build(np, 0, pairs, 1, 7, o)) continue;
    int fill = cnt(o.s.b), two = cnt(o.s.d);
    if (!two || fill > N * 0.66 || o.pairs < pairs) continue;
    string rows;
    int blobs = 0;
    for (u64 q = o.s.b; q; blobs++) q &= ~floodZ(q & -q, q);
    for (int i = 0; i < N; i++) {
      if (i && i % W == 0) rows += '/';
      rows += o.s.d >> i & 1 ? 'O' : o.s.b >> i & 1 ? 'o' : '.';
    }
    if (!seen.insert(rows).second) continue;
    EAGER = false;
    fresh();
    R q = solveZ(o.s);
    if (nodes > NLIM || q.sol <= 0) continue;
    EAGER = true;
    fresh();
    bool trap = solveZ(o.s).p <= 0;
    string ps;
    for (int t = 3; t >= 0; t--) ps += string(o.s.p[t], PN[t]);
    printf("{\"d\":%.2f,\"sol\":%.0f,\"blobs\":%d,\"pairs\":%d,\"chain\":%d,\"two\":%d,\"trap\":%d,\"b\":\"%s\",\"p\":\"%s\",\"a\":[", -log10(q.p), q.sol, blobs, o.pairs, o.chain, two, trap, rows.c_str(), ps.c_str());
    for (size_t i = 0; i < o.way.size(); i++) {
      printf("%s[\"%c\"", i ? "," : "", PN[o.way[i].t]);
      for (int j = 0; j < N; j++)
        if (o.way[i].m >> j & 1) printf(",%d", j);
      printf("]");
    }
    printf("]}\n");
    fflush(stdout);
  }
}

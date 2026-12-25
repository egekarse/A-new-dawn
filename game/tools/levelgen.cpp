// Level generator for Tıpatıp. Builds candidate boards backwards from an empty board,
// then proves them forwards with an exhaustive solver.
// g++ -O2 -std=c++20 -o /tmp/levelgen tools/levelgen.cpp && /tmp/levelgen <chapter> <seed> <seconds>
#include <bits/stdc++.h>
using namespace std;
typedef uint64_t u64;
typedef vector<int> VI;
static mt19937_64 rng;
static int W, H, N;
static u64 FULL, NOTL, NOTR;
static int ri(int n) { return rng() % n; }
static inline u64 grow(u64 b) { return (b | ((b & NOTR) << 1) | ((b & NOTL) >> 1) | (b << W) | (b >> W)) & FULL; }
static void setup(int w, int h) {
  W = w;
  H = h;
  N = w * h;
  FULL = N == 64 ? ~0ull : ((1ull << N) - 1);
  NOTL = NOTR = 0;
  for (int y = 0; y < h; y++)
    for (int x = 0; x < w; x++) {
      if (x) NOTL |= 1ull << (y * w + x);
      if (x < w - 1) NOTR |= 1ull << (y * w + x);
    }
}
static inline u64 flood(u64 seed, u64 b) {
  u64 p = 0;
  while (p != seed) {
    p = seed;
    seed = grow(seed) & b;
  }
  return seed;
}
typedef vector<pair<int, int>> Pts;
static Pts pts(u64 m) {
  Pts r;
  while (m) {
    int i = __builtin_ctzll(m);
    m &= m - 1;
    r.push_back({i % W, i / W});
  }
  return r;
}
// canonical form over the 8 symmetries, on a 8-wide grid; matches src/engine/shape.ts
static u64 norm8(Pts p) {
  int mx = 99, my = 99;
  for (auto& q : p) mx = min(mx, q.first), my = min(my, q.second);
  u64 r = 0;
  for (auto& q : p) r |= 1ull << ((q.second - my) * 8 + q.first - mx);
  return r;
}
static Pts tr(const Pts& p, int k) {
  Pts r;
  for (auto [x, y] : p) {
    for (int i = 0; i < (k & 3); i++) {
      int t = x;
      x = -y;
      y = t;
    }
    if (k & 4) x = -x;
    r.push_back({x, y});
  }
  return r;
}
static unordered_map<u64, u64> cm;
static u64 canon(u64 m) {
  int s = __builtin_ctzll(m);
  (void)s;
  auto it = cm.find(m);
  if (it != cm.end()) return it->second;
  Pts p = pts(m);
  u64 b = ~0ull;
  for (int k = 0; k < 8; k++) b = min(b, norm8(tr(p, k)));
  cm[m] = b;
  return b;
}
static const vector<Pts> PC = {{{0, 0}}, {{0, 0}, {1, 0}}, {{0, 0}, {1, 0}, {2, 0}}, {{0, 0}, {1, 0}, {0, 1}}};
static const char* PN = "12IL";
static vector<u64> placeOf[4];
static void mkPlace(u64 stones) {
  for (int t = 0; t < 4; t++) {
    set<u64> s;
    for (int k = 0; k < 4; k++) {
      Pts q = tr(PC[t], k);
      int mx = 99, my = 99;
      for (auto& a : q) mx = min(mx, a.first), my = min(my, a.second);
      for (int y = 0; y < H; y++)
        for (int x = 0; x < W; x++) {
          u64 m = 0;
          bool ok = true;
          for (auto& a : q) {
            int X = a.first - mx + x, Y = a.second - my + y;
            if (X >= W || Y >= H) {
              ok = false;
              break;
            }
            m |= 1ull << (Y * W + X);
          }
          if (ok && !(m & stones)) s.insert(m);
        }
    }
    placeOf[t].assign(s.begin(), s.end());
  }
}
struct St {
  u64 b;
  array<signed char, 4> p;
  int snip;
  vector<u64> spent;
};
static bool isSpent(const vector<u64>& s, u64 c) { return find(s.begin(), s.end(), c) != s.end(); }
// resolve: blob touching 'seed' against all others. returns true if pair cleared
static bool resolve(St& s, u64 seed) {
  u64 me = flood(seed, s.b);
  u64 c = canon(me);
  if (isSpent(s.spent, c)) return false;
  int n = __builtin_popcountll(me);
  u64 rest = s.b & ~me;
  while (rest) {
    u64 f = flood(rest & -rest, s.b);
    rest &= ~f;
    if (__builtin_popcountll(f) == n && canon(f) == c) {
      s.b &= ~(me | f);
      s.spent.push_back(c);
      sort(s.spent.begin(), s.spent.end());
      return true;
    }
  }
  return false;
}
static bool atRest(u64 b, const vector<u64>& spent) {
  set<u64> seen;
  while (b) {
    u64 f = flood(b & -b, b);
    b &= ~f;
    u64 c = canon(f);
    if (isSpent(spent, c)) continue;
    if (!seen.insert(c).second) return false;
  }
  return true;
}
static string key(const St& s) {
  string k((char*)&s.b, 8);
  k.append((char*)s.p.data(), 4);
  k.push_back(s.snip);
  k.append((char*)s.spent.data(), s.spent.size() * 8);
  return k;
}
struct R {
  double p;
  double sol;
};
static unordered_map<string, R> memo;
static long nodes, NLIM;
// Set when the pieces have to go down in this order.
static VI SEQ;
static inline bool turnOf(int t, int left) { return SEQ.empty() || SEQ[SEQ.size() - left] == t; }
// Squares that a board with a shape of its own does not have. The solver sees them as stones.
static u64 HOLES = 0;
static int left(const St& s) { return s.p[0] + s.p[1] + s.p[2] + s.p[3]; }
static R solve(const St& s) {
  int L = left(s);
  if (!s.b && L == 0) return {1, 1};
  if (!s.b && L > 0) {
  }
  if (L == 0 && s.snip == 0) return {0, 0};
  string k = key(s);
  auto it = memo.find(k);
  if (it != memo.end()) return it->second;
  if (++nodes > NLIM) return {0, 0};
  double sum = 0, sol = 0;
  long n = 0;
  if (L == 1 && s.snip == 0) {  // cheap prune: total must split into pairs
    int t = 0;
    while (!s.p[t]) t++;
    int tot = __builtin_popcountll(s.b) + (int)PC[t].size();
    if (tot & 1) {
      return memo[k] = {0, 0};
    }
  }
  for (int t = 0; t < 4; t++)
    if (s.p[t] && turnOf(t, L))
      for (u64 m : placeOf[t]) {
        if (m & s.b) continue;
        n++;
        St z = s;
        z.p[t]--;
        z.b |= m;
        bool c = resolve(z, m);
        if (L == 1 && !c && s.snip == 0) continue;
        R r = solve(z);
        sum += r.p;
        sol += r.sol;
      }
  if (s.snip) {
    u64 b = s.b;
    while (b) {
      u64 c = b & -b;
      b &= ~c;
      n++;
      St z = s;
      z.snip--;
      z.b &= ~c;
      u64 nb = grow(c) & z.b;
      while (nb) {
        u64 q = nb & -nb;
        u64 f = flood(q, z.b);
        nb &= ~f;
        if (q & z.b) resolve(z, q);
        nb &= z.b;
      }
      R r = solve(z);
      sum += r.p;
      sol += r.sol;
    }
  }
  R r{n ? sum / n : 0, sol};
  return memo[k] = r;
}
struct Act {
  int t;
  u64 m;
};  // t=-1 snip
static bool findSol(const St& s, vector<Act>& out) {
  if (!s.b && left(s) == 0) return true;
  R r = solve(s);
  if (r.sol <= 0) return false;
  for (int t = 3; t >= 0; t--)
    if (s.p[t] && turnOf(t, left(s)))
      for (u64 m : placeOf[t]) {
        if (m & s.b) continue;
        St z = s;
        z.p[t]--;
        z.b |= m;
        resolve(z, m);
        R q = solve(z);
        if (q.sol > 0) {
          out.push_back({t, m});
          if (findSol(z, out)) return true;
          out.pop_back();
        }
      }
  if (s.snip) {
    u64 b = s.b;
    while (b) {
      u64 c = b & -b;
      b &= ~c;
      St z = s;
      z.snip--;
      z.b &= ~c;
      u64 nb = grow(c) & z.b;
      while (nb) {
        u64 q = nb & -nb;
        u64 f = flood(q, z.b);
        nb &= ~f;
        if (q & z.b) resolve(z, q);
        nb &= z.b;
      }
      R q = solve(z);
      if (q.sol > 0) {
        out.push_back({-1, c});
        if (findSol(z, out)) return true;
        out.pop_back();
      }
    }
  }
  return false;
}
static u64 randBlob(int n, u64 avail) {
  vector<int> a;
  for (int i = 0; i < N; i++)
    if (avail >> i & 1) a.push_back(i);
  if (a.empty()) return 0;
  u64 b = 1ull << a[ri(a.size())];
  while (__builtin_popcountll(b) < n) {
    u64 e = grow(b) & ~b & avail;
    if (!e) return 0;
    int k = ri(__builtin_popcountll(e));
    while (k--) e &= e - 1;
    b |= e & -e;
  }
  return b;
}
static u64 randCopy(u64 sh, u64 avail) {
  Pts p = pts(sh);
  vector<u64> c;
  for (int k = 0; k < 8; k++) {
    Pts q = tr(p, k);
    int mx = 99, my = 99;
    for (auto& a : q) mx = min(mx, a.first), my = min(my, a.second);
    for (int y = 0; y < H; y++)
      for (int x = 0; x < W; x++) {
        u64 m = 0;
        bool ok = true;
        for (auto& a : q) {
          int X = a.first - mx + x, Y = a.second - my + y;
          if (X >= W || Y >= H) {
            ok = false;
            break;
          }
          m |= 1ull << (Y * W + X);
        }
        if (ok && !(m & ~avail)) c.push_back(m);
      }
  }
  if (c.empty()) return 0;
  return c[ri(c.size())];
}
struct Cfg {
  int w, h, pmin, pmax, pairMin, pairMax, smin, smax, snips, stones, used;
  double lo, hi;
  bool bridge, mirror;
};
// lo..hi: window for -log10(chance that random play solves it)
static const Cfg CH[] = {{5, 5, 1, 2, 1, 1, 2, 4, 0, 0, 0, 0.6, 2.6, false, false},    // 1 Pairs
                         {5, 5, 2, 3, 1, 2, 3, 5, 0, 0, 0, 1.8, 4.2, true, false},     // 2 Bridges
                         {6, 6, 0, 0, 1, 3, 3, 7, 3, 0, 0, 0.7, 9.0, false, false},    // 3 Halves: no pieces, only cuts
                         {4, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, false, false},        // 4 From nothing: see scratch()
                         {5, 6, 2, 4, 1, 2, 3, 6, 0, 0, 3, 2.4, 6.6, false, false},    // 5 Used up
                         {6, 6, 2, 4, 1, 3, 3, 6, 0, 3, 0, 3.0, 6.6, false, false},    // 6 Stones
                         {5, 5, 2, 3, 1, 2, 3, 6, 1, 0, 0, 2.6, 5.6, false, false},    // 7 Scissors
                         {7, 7, 4, 6, 3, 4, 3, 8, 2, 2, 0, 0, 99, false, false},       // 8 Everything, too big to solve fully
                         {5, 5, 2, 3, 2, 3, 2, 4, 0, 0, 0, 0.6, 4.6, false, false},    // 9 Two or three small pairs, for the first chapters
                         {0, 0, 2, 4, 1, 3, 3, 7, 0, 0, 0, 2.2, 7.0, false, false},    // 10 Shapes: boards from BOARDS
                         {5, 5, 3, 5, 1, 3, 2, 6, 0, 0, 0, 2.0, 7.0, false, false}};   // 11 In order

static const vector<vector<string>> BOARDS = {
    {"_..._", ".....", ".....", ".....", "_..._"},                                // round
    {".....", ".....", ".._..", ".....", "....."},                                // frame
    {"__..__", "__..__", "......", "......", "__..__", "__..__"},                 // plus
    {"___.___", "__...__", "_....._", ".......", "_....._", "__...__", "___.___"},  // diamond
    {".....", ".....", "_..._", "__.__", "_..._", ".....", "....."},              // hourglass
    {"..__..", "..__..", "......", "......", "..__..", "..__.."},                 // H
    {"..____", "....__", "......", "__....", "____.."},                           // stairs
    {"_.._.._", ".......", ".......", "_....._", "__...__", "___.___"},           // heart
    {"......", "......", "__..__", "__..__", "__..__"},                           // T
    {"..._...", ".......", ".......", "..._..."},                                 // two rooms
    {".....", ".....", "..___", ".....", "....."},                                // C
    {"_....", "...__", ".....", "__...", "...._"},                                // S
    {"__.__", "_..._", ".....", ".....", ".._.."},                                // house
    {"_...._", "......", "..__..", "..__..", "......", "_...._"},                 // ring
    {"_..._", ".....", ".._..", ".....", ".._.."},                                // A
    {"....", "....", "..__", "....", "..__", "..__"},                             // F
    {"...__", "...__", ".....", "__...", "__..."},                                // two squares
    {".._..", ".....", "_..._", ".....", ".._.."},                                // butterfly
};

static string rowsOf(u64 b, u64 st) {
  string rows;
  for (int i = 0; i < N; i++) {
    if (i && i % W == 0) rows += '/';
    rows += HOLES >> i & 1 ? '_' : st >> i & 1 ? '#' : b >> i & 1 ? 'o' : '.';
  }
  return rows;
}
static void print(int ch, double d, double sols, int pairs, u64 b, u64 st, const St& s, const vector<Act>& sol) {
  string ps;
  for (int t = 3; t >= 0; t--)
    for (int i = 0; i < s.p[t]; i++) ps += PN[t];
  for (size_t i = 0; i < SEQ.size(); i++) ps[i] = PN[SEQ[i]];
  int blobs = 0;
  for (u64 q = b; q;) {
    q &= ~flood(q & -q, q);
    blobs++;
  }
  printf("{\"c\":%d,\"d\":%.2f,\"sol\":%.0f,\"blobs\":%d,\"pairs\":%d,\"b\":\"%s\",\"p\":\"%s\",\"o\":%d,\"s\":%d,\"u\":[", ch, d, sols, blobs, pairs,
         rowsOf(b, st).c_str(), ps.c_str(), (int)!SEQ.empty(), s.snip);
  for (size_t i = 0; i < s.spent.size(); i++) printf("%s\"%llx\"", i ? "," : "", (unsigned long long)s.spent[i]);
  printf("],\"a\":[");
  for (size_t i = 0; i < sol.size(); i++) {
    printf("%s[\"%c\"", i ? "," : "", sol[i].t < 0 ? 'x' : PN[sol[i].t]);
    for (int j = 0; j < N; j++)
      if (sol[i].m >> j & 1) printf(",%d", j);
    printf("]");
  }
  printf("]}\n");
  fflush(stdout);
}
/** Plays a list of steps. True when the board ends empty; pairs counts the twins that left. */
static bool playThrough(St s, const vector<Act>& acts, int& pairs) {
  pairs = 0;
  for (auto& a : acts) {
    if (a.t >= 0) {
      if (a.m & s.b) return false;
      s.b |= a.m;
      pairs += resolve(s, a.m);
    } else {
      if (!(a.m & s.b)) return false;
      s.b &= ~a.m;
      for (u64 nb = grow(a.m) & s.b; nb;) {
        u64 q = nb & -nb;
        u64 fl = flood(q, s.b);
        nb &= ~fl;
        pairs += resolve(s, q);
        nb &= s.b;
      }
    }
  }
  return !s.b;
}
/** The same cell seen from the other side, so that stones look placed and not spilled. */
static u64 twinStone(u64 m, int how) {
  int i = __builtin_ctzll(m), x = i % W, y = i / W;
  if (how != 1) x = W - 1 - x;
  if (how != 2) y = H - 1 - y;
  return 1ull << (y * W + x);
}
/** Chapter 4: an empty board. Both twins have to be built from the pieces. */
static void scratch(double secs) {
  auto t0 = chrono::steady_clock::now();
  set<string> seen;
  static const int SZ[][2] = {{3, 3}, {4, 3}, {4, 4}, {4, 4}, {5, 4}, {5, 5}};
  while (chrono::duration<double>(chrono::steady_clock::now() - t0).count() < secs) {
    auto z = SZ[ri(6)];
    if (z[0] != W || z[1] != H) cm.clear();
    setup(z[0], z[1]);
    u64 st = 0;
    int how = ri(3);
    for (int i = N < 12 ? ri(2) : ri(3); i > 0; i--) {
      u64 m = 1ull << ri(N);
      st |= m | twinStone(m, how);
    }
    mkPlace(st);
    St s;
    s.b = 0;
    s.p = {0, 0, 0, 0};
    s.snip = 0;
    int cells = 0;
    for (int n = 3 + ri(4); n > 0; n--) {
      int t = ri(4);
      s.p[t]++;
      cells += PC[t].size();
    }
    if (cells & 1) continue;
    string id = rowsOf(0, st) + string((char*)s.p.data(), 4);
    if (!seen.insert(id).second) continue;
    memo.clear();
    nodes = 0;
    NLIM = 400000;
    R r = solve(s);
    if (nodes > NLIM || r.sol <= 0) continue;
    vector<Act> sol;
    if (!findSol(s, sol)) continue;
    int pairs;
    playThrough(s, sol, pairs);
    print(4, -log10(r.p), r.sol, pairs, 0, st, s, sol);
  }
}
int main(int c, char** v) {
  int ch = atoi(v[1]) - 1;
  rng.seed(atoi(v[2]) * 1000 + ch);
  double secs = atof(v[3]);
  const Cfg& g = CH[ch];
  if (ch == 3) {
    scratch(secs);
    return 0;
  }
  const bool big = ch == 7, shapes = ch == 9, order = ch == 10;
  auto t0 = chrono::steady_clock::now();
  if (!shapes) setup(g.w, g.h);
  set<string> seen;
  long tries = 0;
  while (chrono::duration<double>(chrono::steady_clock::now() - t0).count() < secs) {
    tries++;
    if (cm.size() > 2000000) cm.clear();
    u64 st = 0;
    SEQ.clear();
    if (shapes) {
      auto& rows = BOARDS[ri(BOARDS.size())];
      if (W != (int)rows[0].size() || H != (int)rows.size()) cm.clear();
      setup(rows[0].size(), rows.size());
      HOLES = 0;
      for (int i = 0; i < N; i++)
        if (rows[i / W][i % W] == '_') HOLES |= 1ull << i;
      st = HOLES;
    }
    int how = ri(3);
    for (int i = 0; i < g.stones; i++) {
      u64 m = 1ull << ri(N);
      st |= m | twinStone(m, how);
    }
    vector<Act> back;
    vector<u64> used;
    if (g.used) {
      int n = 1 + ri(g.used);
      while ((int)used.size() < n) {
        u64 b = randBlob(max(2, g.smin - 1) + ri(3), FULL);
        if (!b) continue;
        u64 k = canon(b);
        if (!isSpent(used, k)) used.push_back(k);
      }
      sort(used.begin(), used.end());
    }
    int snips = ch == 2 ? 1 + ri(g.snips) : g.snips;
    int np = g.pmin + ri(g.pmax - g.pmin + 1), pairs = g.pairMin + ri(g.pairMax - g.pairMin + 1);
    pairs = min(pairs, np + snips);
    u64 b = 0;
    array<signed char, 4> P{0, 0, 0, 0};
    int placed = 0, did = 0, sn = 0;
    bool ok = true;
    mkPlace(st);
    bool wantMirror = g.mirror, gotBridge = false, gotMirror = false;
    vector<u64> made;
    int steps = np + snips;
    for (int i = 0; i < steps && ok; i++) {
      int rem = steps - i;
      bool un = (did < pairs) && (i == 0 || (pairs - did) >= rem || ri(2));
      u64 A = 0;
      if (un) {
        int s = g.smin + ri(g.smax - g.smin + 1);
        u64 av = FULL & ~st & ~grow(b);
        A = randBlob(s, av);
        if (!A) {
          ok = false;
          break;
        }
        u64 k = canon(A);
        if (isSpent(used, k) || isSpent(made, k)) {
          ok = false;
          break;
        }
        u64 B = randCopy(A, av & ~grow(A));
        if (!B) {
          ok = false;
          break;
        }
        // chiral check
        Pts pa = pts(A);
        u64 nb = norm8(pts(B));
        bool rot = false;
        for (int k2 = 0; k2 < 4; k2++)
          if (norm8(tr(pa, k2)) == nb) rot = true;
        if (!rot) gotMirror = true;
        made.push_back(k);
        b |= A | B;
        did++;
      }
      bool snipStep = sn < snips && (ri(steps) < 1 || np - placed == 0);
      if (snipStep) {
        u64 e = grow(un ? A : b) & ~b & FULL & ~st;
        if (!e) {
          ok = false;
          break;
        }
        int k = ri(__builtin_popcountll(e));
        while (k--) e &= e - 1;
        b |= e & -e;
        back.push_back({-1, e & -e});
        sn++;
      } else {
        if (placed >= np) {
          ok = false;
          break;
        }
        bool f = false;
        for (int a = 0; a < 40 && !f; a++) {
          int t = ri(4);
          if (t == 0 && ri(2)) continue;
          auto& pl = placeOf[t];
          u64 m = pl[ri(pl.size())];
          u64 host = un ? A : b;
          if (m & ~host) continue;
          P[t]++;
          placed++;
          b &= ~m;
          back.push_back({t, m});
          f = true;
          if (un) {
            u64 r = A & ~m;
            if (r && flood(r & -r, r) != r) gotBridge = true;
          }
        }
        if (!f) ok = false;
      }
    }
    if (!ok || did < pairs || placed != np || sn != snips || !b) continue;
    if (g.bridge && !gotBridge) continue;
    if (wantMirror && !gotMirror) continue;
    int fill = __builtin_popcountll(b);
    if (fill < 2 || fill > (N - __builtin_popcountll(HOLES)) * 0.62) continue;
    if (!atRest(b, used)) continue;
    if (order) {
      for (auto a = back.rbegin(); a != back.rend(); ++a) SEQ.push_back(a->t);
      if (set<int>(SEQ.begin(), SEQ.end()).size() < 2) continue;  // equal pieces have no order
    }
    // no stone may be useless clutter in the far corner only: fine
    St s;
    s.b = b;
    s.p = P;
    s.snip = snips;
    s.spent = used;
    if (big) {
      // Proven by playing the way it was built. Random play must never get there.
      reverse(back.begin(), back.end());
      int got;
      if (!playThrough(s, back, got) || got < pairs) continue;
      if (!seen.insert(rowsOf(b, st)).second) continue;
      print(8, np + snips + pairs, 0, got, b, st, s, back);
      continue;
    }
    memo.clear();
    nodes = 0;
    NLIM = 150000;
    R r = solve(s);
    if (nodes > NLIM || r.sol <= 0) continue;
    double d = -log10(r.p);
    if (d < g.lo || d > g.hi) continue;
    if (snips && np) {
      St z = s;
      z.snip = 0;
      if (solve(z).sol > 0) continue;
    }  // scissors must be needed
    if (ch == 4) {
      St z = s;
      z.spent.clear();
      auto keep = memo;
      memo.clear();
      nodes = 0;
      R q = atRest(b, {}) ? solve(z) : R{0, 0};
      memo = keep;
      nodes = 0;
      if (q.sol > 0 && fabs(-log10(q.p) - d) < 0.15) continue;
    }  // the used shapes must matter
    vector<Act> sol;
    if (!findSol(s, sol)) continue;
    if (!seen.insert(rowsOf(b, st)).second) continue;
    print(ch + 1, d, r.sol, did, b, st, s, sol);
  }
  fprintf(stderr, "chapter %d tries %ld kept %zu\n", ch + 1, tries, seen.size());
}

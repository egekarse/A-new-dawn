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
// The same for turned copies only, so that twins which match only in the mirror can be told apart.
static u64 turnKey(u64 m) {
  static unordered_map<u64, u64> seen;
  static int w = 0, h = 0;
  if (w != W || h != H || seen.size() > 2000000) seen.clear(), w = W, h = H;
  auto [it, fresh] = seen.try_emplace(m, ~0ull);
  if (fresh) {
    Pts p = pts(m);
    for (int k = 0; k < 4; k++) it->second = min(it->second, norm8(tr(p, k)));
  }
  return it->second;
}
// Set to count only solutions where every pair needs the mirror.
static bool FLIPS = false;
// Set to count only solutions with a single pair.
static bool ONCE = false;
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
      if ((FLIPS && turnKey(f) == turnKey(me)) || (ONCE && (s.b & ~(me | f) || s.p != array<signed char, 4>{} || s.snip))) {
        // Not the kind of pair that is asked for: paper stays and nothing is left to play, so this way is dead.
        s.p = {};
        s.snip = 0;
        return true;
      }
      s.b &= ~(me | f);
      s.spent.push_back(c);
      sort(s.spent.begin(), s.spent.end());
      return true;
    }
  }
  return false;
}
// Takes out cell c. The parts look for a twin in the order of neighbours() in src/engine/game.ts: left, right, up, down.
// It matters when three equal shapes meet. Returns the pairs that left.
static int cutOut(St& z, u64 c) {
  z.b &= ~c;
  const u64 b = z.b, side[4] = {(c & NOTL) >> 1, (c & NOTR) << 1, c >> W, (c << W) & FULL};
  u64 seen = 0;
  int got = 0;
  for (u64 q : side)
    if (q & b & ~seen) {
      seen |= flood(q, b);
      if (q & z.b) got += resolve(z, q);
    }
  return got;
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
// Set to prove that a level needs a cut that frees two pairs at once.
static bool NOCHAIN = false;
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
  if (L == 1 && s.snip == 0) {  // the last piece has to leave exactly two twins
    int t = 0;
    while (!s.p[t]) t++;
    int tot = __builtin_popcountll(s.b) + (int)PC[t].size();
    if (tot & 1) return memo[k] = {0, 0};
    for (u64 m : placeOf[t]) {
      if (m & s.b) continue;
      n++;
      u64 all = s.b | m, me = flood(m, all), rest = all & ~me;
      if (__builtin_popcountll(me) * 2 != tot || flood(rest & -rest, rest) != rest) continue;
      u64 c = canon(me);
      if (c == canon(rest) && !isSpent(s.spent, c) && !(FLIPS && turnKey(me) == turnKey(rest))) sol++;
    }
    return memo[k] = {n ? sol / n : 0, sol};
  }
  for (int t = 0; t < 4; t++)
    if (s.p[t] && turnOf(t, L))
      for (u64 m : placeOf[t]) {
        if (m & s.b) continue;
        n++;
        St z = s;
        z.p[t]--;
        z.b |= m;
        resolve(z, m);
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
      if (cutOut(z, c) > 1 && NOCHAIN) continue;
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
      cutOut(z, c);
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
  /** Every pair is only a pair in the mirror. */
  bool flips = false;
  bool order = false;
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
                         {5, 5, 3, 5, 1, 3, 2, 6, 0, 0, 0, 2.0, 7.0, false, false},    // 11 In order
                         {6, 6, 2, 3, 1, 2, 4, 7, 0, 0, 0, 1.6, 7.0, false, true, true},          // 12 Mirrors
                         {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, false, false},                   // 13 Chains: see chains()
                         {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, false, false},                   // 14 Letters: see letters()
                         {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, false, false},                   // 15 Second look: see blocked()
                         {5, 5, 2, 4, 2, 3, 2, 6, 1, 0, 0, 1.6, 8.0, false, false, false, true},  // 16 The right moment: in order, with one cut
                         {6, 6, 2, 4, 1, 1, 8, 11, 0, 0, 0, 1.6, 9.0, false, false},              // 17 Giants: one large pair
                         {0, 0, 4, 6, 3, 5, 3, 8, 2, 2, 2, 0, 99, false, false},                  // 18 Everything again, on boards from LARGE
                         {0, 0, 2, 4, 2, 3, 3, 7, 0, 0, 0, 1.6, 7.0, false, false},               // 19 Islands: boards from ISLANDS
                         {5, 5, 3, 5, 2, 3, 2, 6, 0, 0, 0, 1.0, 8.0, false, false},               // 20 Tight: small boards, and a piece that does not fit yet
                         {5, 6, 2, 4, 2, 3, 3, 7, 1, 2, 1, 1.6, 9.0, false, false}};              // 21 One way: exactly one solution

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

// The chapter of letters spells both names of the game, and ends with a heart.
static const vector<vector<string>> LETTERS = {
    {".....", ".....", "__.__", "__.__", "__.__"},                      // T
    {"._._.", "._._.", "._._.", ".....", "_._._"},                      // W
    {"....", "_.._", "_.._", "_.._", "...."},                           // I
    {".___.", "..__.", "..._.", "._...", ".__..", ".___."},             // N
    {"....", "__..", "_.._", "..__", "...."},                           // Z
    {"..__", "..__", "..__", "....", "...."},                           // L
    {"....", "..__", "....", "..__", "...."},                           // E
    {"......", "......", "__..__", "__..__", "__..__"},                 // T
    {".....", "_..._", "_..._", "....."},                               // I
    {"....", ".._.", "....", "..__", "..__"},                           // P
    {"_.._", "....", ".__.", "....", ".__."},                           // A
    {".....", ".....", "_..._", "_..._"},                               // T
    {"....", "....", "_.._", "_.._", "....", "...."},                   // I
    {"...._", ".__..", ".__..", "...._", "..___", "..___"},             // P
    {"_._._", ".....", ".....", "_..._", "__.__"},                      // heart
};
static const vector<vector<string>> LARGE = {
    {"_....._", ".......", ".......", ".......", ".......", ".......", "_....._"},  // cushion
    {".......", ".......", ".......", "...._..", ".......", ".......", "......."},  // a hole off the middle
    {"__...__", "__...__", ".......", ".......", ".......", "__...__", "__...__"},  // plus
    {".......", ".......", "..___..", "..___..", "..___..", ".......", "......."},  // frame
    {"..._...", "..._...", ".......", ".......", ".......", "..._...", "..._..."},  // H
    {".......", ".......", "_....._", "__...__", "_....._", ".......", "......."},  // hourglass
    {"_.._.._", ".......", ".......", ".......", "_....._", "__...__", "___.___"},  // heart
    {"....___", "....___", ".......", ".......", ".......", "___....", "___...."},  // two rooms
    {"___.___", "__...__", "_....._", ".......", "_....._", "__...__", "___.___"},  // diamond
    {"_....._", ".......", "._..._.", ".......", ".......", "_....._", "_._._._"},  // skull
    {"._..._.", ".......", "..._...", ".......", "..._...", ".......", "._..._."},  // eyes
    {"......_", "......_", "..__...", "..__...", ".......", "_......", "_......"},  // slanted
};

// Boards in parts. Paper cannot reach from one to the other, but twins find each other across the water.
static const vector<vector<string>> ISLANDS = {
    {"..._...", "..._...", "..._...", "..._...", "..._..."},                        // two rooms
    {"..._...", "..._...", "..._...", "_______", "..._...", "..._...", "..._..."},  // four rooms
    {".......", ".......", "_______", ".......", "......."},                        // two bars
    {"...._..", "...._..", "...._..", "_______", ".._....", ".._....", ".._...."},  // pinwheel
    {"..___..", "..___..", "__...__", "__...__", "__...__", "..___..", "..___.."},  // five of a die
    {"..____", ".._...", ".._...", ".._...", "..____", "......"},                  // an L around a square
    {".......", "._____.", "._..._.", "._..._.", "._..._.", "._____.", "......."},  // moat
    {".._._..", ".._._..", ".._._..", ".._._..", ".._._.."},                        // three towers
    {".......", ".......", "_______", "..._...", "..._...", "..._..."},             // one above two
    {".._..", ".._..", ".._..", "_____", ".._..", ".._..", ".._.."},                // window
    {"....._.", "....._.", "....._.", "....._.", "....._."},                        // a large one and a pier
    {"....___", "....___", "...._..", "...._..", "_____..", "......."},             // a square and a hook
    {"..._...", "..._...", "..._...", "___.___", "..._...", "..._..."},             // five rooms
    {"_..._", ".....", "_____", ".....", ".....", "_..._"},                         // a boat and its reflection
};

static int GROUP = -1;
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
  if (GROUP >= 0) printf("{\"g\":%d,", GROUP);
  else printf("{");
  printf("\"c\":%d,\"d\":%.2f,\"sol\":%.0f,\"blobs\":%d,\"pairs\":%d,\"b\":\"%s\",\"p\":\"%s\",\"o\":%d,\"s\":%d,\"u\":[", ch, d, sols, blobs, pairs,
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
      pairs += cutOut(s, a.m);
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
static bool boardOf(const vector<string>& rows) {
  if (W != (int)rows[0].size() || H != (int)rows.size()) cm.clear();
  setup(rows[0].size(), rows.size());
  HOLES = 0;
  for (int i = 0; i < N; i++)
    if (rows[i / W][i % W] == '_') HOLES |= 1ull << i;
  return true;
}
static double secondsSince(chrono::steady_clock::time_point t0) { return chrono::duration<double>(chrono::steady_clock::now() - t0).count(); }
/** Chapter 14: empty boards in the shape of letters, like scratch(). */
static void letters(double secs) {
  auto t0 = chrono::steady_clock::now();
  set<string> seen;
  for (long tries = 0; secondsSince(t0) < secs; tries++) {
    GROUP = tries % LETTERS.size();
    boardOf(LETTERS[GROUP]);
    int room = N - __builtin_popcountll(HOLES);
    mkPlace(HOLES);
    St s{0, {0, 0, 0, 0}, 0, {}};
    int cells = 0;
    for (int n = 3 + ri(5); n > 0; n--) {
      int t = ri(4);
      if (t == 0 && ri(3) == 0) t = 3;
      s.p[t]++;
      cells += PC[t].size();
    }
    if (cells & 1 || cells < room * 0.5 || cells > room * 1.7) continue;
    if (!seen.insert(to_string(GROUP) + string((char*)s.p.data(), 4)).second) continue;
    memo.clear();
    nodes = 0;
    NLIM = 120000;
    R r = solve(s);
    if (nodes > NLIM || r.sol <= 0) continue;
    vector<Act> sol;
    if (!findSol(s, sol)) continue;
    int pairs;
    playThrough(s, sol, pairs);
    print(14, -log10(r.p), r.sol, pairs, 0, HOLES, s, sol);
  }
}
/** Chapter 13: one cut lets two pairs go at once. */
static void chains(double secs) {
  auto t0 = chrono::steady_clock::now();
  set<string> seen;
  static const int SZ[][2] = {{5, 5}, {5, 6}, {6, 6}, {6, 6}};
  while (secondsSince(t0) < secs) {
    auto z = SZ[ri(4)];
    if (z[0] != W || z[1] != H || cm.size() > 2000000) cm.clear();
    setup(z[0], z[1]);
    mkPlace(0);
    St s{0, {0, 0, 0, 0}, 1 + (ri(2) == 0), {}};
    vector<u64> made;
    bool ok = true;
    for (int k = 0; k < s.snip && ok; k++) {
      u64 free = FULL & ~grow(s.b);
      if (!free) ok = false;
      if (!ok) break;
      int n = ri(__builtin_popcountll(free));
      u64 q = free;
      while (n--) q &= q - 1;
      u64 cut = q & -q;
      free &= ~cut;
      u64 all = 0;
      // Two pairs for the last cut. A cut before it only frees one, for want of room.
      for (int j = 0; j < (k ? 1 : 2) && ok; j++) {
        // One twin touches the cut, the other is anywhere.
        u64 room = free & ~grow(all), A = randBlob((k ? 1 : 2) + ri(k ? 3 : j ? 4 : 5), room);
        if (!A || !(grow(cut) & A)) {
          ok = false;
          break;
        }
        u64 c = canon(A);
        if (isSpent(made, c)) ok = false;
        u64 B = randCopy(A, room & ~grow(A));
        if (!B) ok = false;
        made.push_back(c);
        all |= A | B;
      }
      s.b |= all | cut;
    }
    if (!ok) continue;
    // Then some paper goes back into the hand.
    int np = s.snip > 1 ? ri(2) : ri(8) ? 1 + ri(2) : 0;
    for (int i = 0, a = 0; i < np && a < 60; a++) {
      int t = ri(4);
      u64 m = placeOf[t][ri(placeOf[t].size())];
      if (m & ~s.b) continue;
      s.b &= ~m;
      s.p[t]++;
      i++;
    }
    if (left(s) != np || !s.b || !atRest(s.b, {}) || __builtin_popcountll(s.b) > N * 0.66) continue;
    if (!seen.insert(rowsOf(s.b, 0)).second) continue;
    memo.clear();
    nodes = 0;
    NLIM = 60000;
    NOCHAIN = false;
    R r = solve(s);
    if (nodes > NLIM || r.sol <= 0) continue;
    vector<Act> sol;
    if (!findSol(s, sol)) continue;
    memo.clear();
    nodes = 0;
    NOCHAIN = true;
    R q = solve(s);
    bool slow = nodes > NLIM;
    NOCHAIN = false;
    if (slow || q.sol > 0) continue;
    int pairs;
    playThrough(s, sol, pairs);
    print(13, -log10(r.p), r.sol, pairs, s.b, 0, s, sol);
  }
}
/** The shapes that pair on any way to a solution. */
static void shapesOf(const St& s, map<u64, int>& keys, unordered_set<string>& seen) {
  if (!seen.insert(key(s)).second) return;
  auto on = [&](const St& z) {
    if (z.b || left(z)) {
      if (solve(z).sol <= 0) return;
      shapesOf(z, keys, seen);
    }
    for (u64 c : z.spent)
      if (!isSpent(s.spent, c)) keys[c]++;
  };
  for (int t = 0; t < 4; t++)
    if (s.p[t])
      for (u64 m : placeOf[t]) {
        if (m & s.b) continue;
        St z = s;
        z.p[t]--;
        z.b |= m;
        resolve(z, m);
        on(z);
      }
  if (s.snip)
    for (u64 b = s.b; b; b &= b - 1) {
      u64 c = b & -b;
      St z = s;
      z.snip--;
      cutOut(z, c);
      on(z);
    }
}
/** Chapter 15: boards with more than one answer, where the easy ones are blocked by shapes that are used up. */
static void blocked(double secs) {
  auto t0 = chrono::steady_clock::now();
  set<string> seen;
  static const int SZ[][2] = {{5, 5}, {5, 6}, {6, 6}};
  while (secondsSince(t0) < secs) {
    auto z = SZ[ri(3)];
    if (z[0] != W || z[1] != H || cm.size() > 2000000) cm.clear();
    setup(z[0], z[1]);
    mkPlace(0);
    // One piece of paper, or two, that falls apart into twins after some cuts. Now and then a piece as well.
    St s{0, {0, 0, 0, 0}, 1 + ri(3), {}};
    u64 b = randBlob(8 + ri(12), FULL);
    if (!b) continue;
    if (ri(3) == 0) {
      u64 b2 = randBlob(3 + ri(5), FULL & ~grow(b));
      if (!b2) continue;
      b |= b2;
    }
    s.b = b;
    int cells = __builtin_popcountll(b);
    if (ri(3) == 0) {
      int t = ri(4);
      s.p[t]++;
      cells += PC[t].size();
    }
    if ((cells - s.snip) & 1 || !atRest(b, {}) || !seen.insert(rowsOf(b, 0)).second) continue;
    memo.clear();
    nodes = 0;
    NLIM = 40000;
    R r = solve(s);
    if (nodes > NLIM || r.sol < 3) continue;
    map<u64, int> keys;
    unordered_set<string> been;
    shapesOf(s, keys, been);
    // Take away the shape that leaves the fewest answers, then perhaps a second one.
    double now = r.sol;
    St best = s;
    for (int round = 0; round < 2; round++) {
      St from = best;
      double least = now;
      for (auto& [c, n] : keys) {
        if (isSpent(from.spent, c)) continue;
        St q = from;
        q.spent.push_back(c);
        sort(q.spent.begin(), q.spent.end());
        if (!atRest(b, q.spent)) continue;
        memo.clear();
        nodes = 0;
        double sol = solve(q).sol;
        if (sol > 0 && sol < least) least = sol, best = q;
      }
      now = least;
      if (now <= 2) break;
    }
    if (best.spent.empty() || now > 8 || now > r.sol / 2) continue;
    memo.clear();
    nodes = 0;
    R q = solve(best);
    vector<Act> sol;
    if (!findSol(best, sol)) continue;
    int pairs;
    playThrough(best, sol, pairs);
    print(15, -log10(q.p), q.sol, pairs, b, 0, best, sol);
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
  if (ch >= 12 && ch <= 14) {
    ch == 12 ? chains(secs) : ch == 13 ? letters(secs) : blocked(secs);
    return 0;
  }
  const bool last = ch == 17, big = ch == 7 || last, isles = ch == 18, shapes = ch == 9 || last || isles;
  auto t0 = chrono::steady_clock::now();
  if (!shapes) setup(g.w, g.h);
  set<string> seen;
  long tries = 0;
  while (chrono::duration<double>(chrono::steady_clock::now() - t0).count() < secs) {
    tries++;
    if (cm.size() > 2000000) cm.clear();
    u64 st = 0;
    SEQ.clear();
    // The last chapter has the pieces in order on every third board.
    const bool order = ch == 10 || g.order || (last && tries / LARGE.size() % 2 == 0);
    if (shapes) {
      boardOf(last ? LARGE[GROUP = tries % LARGE.size()] : isles ? ISLANDS[GROUP = tries % ISLANDS.size()] : BOARDS[ri(BOARDS.size())]);
      st = HOLES;
    }
    if (ch == 19) {
      static const int SZ[][2] = {{4, 4}, {5, 4}, {4, 5}, {6, 4}, {5, 5}};
      auto z = SZ[ri(5)];
      if (z[0] != W || z[1] != H) cm.clear();
      setup(z[0], z[1]);
    }
    int how = ri(3);
    for (int i = ch == 20 ? ri(g.stones + 1) : g.stones; i > 0; i--) {
      u64 m = 1ull << ri(N);
      st |= m | twinStone(m, how);
    }
    vector<Act> back;
    vector<u64> used;
    if (g.used && (ch != 20 || ri(2))) {
      int n = 1 + ri(g.used);
      while ((int)used.size() < n) {
        u64 b = randBlob(max(2, g.smin - 1) + ri(3), FULL);
        if (!b) continue;
        u64 k = canon(b);
        if (!isSpent(used, k)) used.push_back(k);
      }
      sort(used.begin(), used.end());
    }
    int snips = ch == 2 ? 1 + ri(g.snips) : ch == 20 ? ri(4) == 0 : g.snips;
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
        if (rot && g.flips) {
          ok = false;
          break;
        }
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
    if (fill < 2 || fill > (N - __builtin_popcountll(HOLES)) * (ch == 19 ? 0.9 : 0.62)) continue;
    if (ch == 19) {
      // Some piece has to wait for a pair to make room, but not all of them.
      int fits = 0, waits = 0;
      for (int t = 0; t < 4; t++)
        if (P[t]) (any_of(placeOf[t].begin(), placeOf[t].end(), [&](u64 m) { return !(m & (b | st)); }) ? fits : waits)++;
      if (!waits || !fits) continue;
    }
    if (isles) {
      // No island lies there for nothing: all have paper, or get some.
      u64 on = b;
      for (auto& a : back) on |= a.m;
      bool idle = false;
      for (u64 q = FULL & ~HOLES; q;) {
        u64 f = flood(q & -q, FULL & ~HOLES);
        q &= ~f;
        idle |= !(f & on);
      }
      if (idle) continue;
    }
    if (!atRest(b, used)) continue;
    if (order) {
      for (auto a = back.rbegin(); a != back.rend(); ++a)
        if (a->t >= 0) SEQ.push_back(a->t);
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
      print(ch + 1, np + snips + pairs, 0, got, b, st, s, back);
      continue;
    }
    memo.clear();
    nodes = 0;
    NLIM = 150000;
    R r = solve(s);
    if (nodes > NLIM || r.sol <= 0) continue;
    if (ch == 20 && r.sol != 1) continue;
    double d = -log10(r.p);
    if (d < g.lo || d > g.hi) continue;
    if (snips && np) {
      St z = s;
      z.snip = 0;
      if (solve(z).sol > 0) continue;
    }  // scissors must be needed
    if (g.flips || ch == 16) {
      auto keep = memo;
      memo.clear();
      (g.flips ? FLIPS : ONCE) = true;
      R q = solve(s);
      FLIPS = ONCE = false;
      memo = keep;
      if (q.sol != r.sol) continue;
    }  // no way around the mirror, or around the one large pair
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
    if (ch > 10) playThrough(s, sol, did);
    print(ch + 1, d, r.sol, did, b, st, s, sol);
  }
  fprintf(stderr, "chapter %d tries %ld kept %zu\n", ch + 1, tries, seen.size());
}

"""The Batcave's plan, the one place its numbers live (u east, v south, metres from the cave's middle; the walking level is 0 everywhere, the rock is cut
deep round it). cave_rock.py carves the stone from it and writes src/caveNav.js (where one can walk, the rails); cave_decks.py builds the steel on it."""
import math
import numpy as np
WATER, BED = -9.0, -12.0                 # the river, and the rock under it
A, B, H = 34.5, 30.5, 19.0               # half width, half depth, height of the great room
# the gulf: everything inside this line falls away to the river. West of it the terrace, south of it the workshop floor, east the car's way out
GULF = [(-13.5, -36), (-13.5, -11.5), (-10.5, -8), (-6.6, -5), (-6.0, 7), (-3.5, 12), (1.5, 14.6), (10, 15.2), (20, 16), (25.8, 16.2), (27.6, 14.5), (27.8, 10.6), (31, 6.5), (40, 5), (40, -36)]
CAR = (14.5, 5.0, 6.4)                   # the car's pillar of rock: flat out to here
COMP = (0.0, -17.2, 9.4)                 # the computer's round deck (steel), on its own pillar
PAD = (26.0, -8.0, 5.3)                  # the jet's pad (steel), on another
PILLARS = [(CAR[0], CAR[1], CAR[2]), (COMP[0], COMP[1] + .4, 5.0), (PAD[0], PAD[1], 2.9)]
ARCH = ((-7.4, 3.0), (9.0, 4.4), 1.75)   # the natural bridge: from, to, half width
BRIDGES = {                              # steel: from, to, half width
    'west': ((-15.3, -14.2), (-7.5, -14.2), 1.45), 'car': ((4.8, -11.6), (11.7, 1.3), 1.3), 'south': ((13.7, 9.7), (13.0, 17.0), 1.6),
    'out': ((17.9, 7.6), (29.3, 15.1), 2.5), 'pad': ((17.2, 1.4), (23.9, -5.4), 1.3)}
TUN = (15.5, 4.3)                        # the tunnel: its v, its half width
STAIR = dict(u=-22.5, v0=23.0, n=36, run=.30, rise=.17, half=1.25)     # the stair down from the study clock: its first step, going south and up


def poly(u, v, pts):
    """metres inside a polygon (negative = outside)"""
    d = np.full(np.shape(u), 1e6); ins = np.zeros(np.shape(u), bool)
    for (a, b), (c, e) in zip(pts, pts[1:] + pts[:1]):
        x, y = c - a, e - b; t = np.clip(((u - a) * x + (v - b) * y) / (x * x + y * y), 0, 1); d = np.minimum(d, np.hypot(u - a - x * t, v - b - y * t))
        with np.errstate(divide='ignore', invalid='ignore'): ins ^= ((b > v) != (e > v)) & (u < (c - a) * (v - b) / (e - b + 1e-12) + a)
    return np.where(ins, d, -d)


def strip(u, v, br):
    """metres inside a bridge"""
    (a, b), (c, e), w = br; L = math.hypot(c - a, e - b); x, y = (c - a) / L, (e - b) / L; s = (u - a) * x + (v - b) * y; q = np.abs((v - b) * x - (u - a) * y); return np.minimum(w - q, np.minimum(s, L - s))


def land(u, v):
    """metres of flat rock round a point (negative = over the river)"""
    d = -poly(u, v, GULF)
    for a, b, r in PILLARS: d = np.maximum(d, r - np.hypot(u - a, v - b))
    return d


def steel(u, v):
    d = np.full(np.shape(u), -1e6)
    for a, b, r in (COMP, PAD): d = np.maximum(d, r - np.hypot(u - a, v - b))
    for br in BRIDGES.values(): d = np.maximum(d, strip(u, v, br))
    return d


def floor(u, v): return np.maximum(np.maximum(land(u, v), steel(u, v)), strip(u, v, ARCH))


def contour(f, level, c=.2):
    """the lines where f = level, as lists of points"""
    U = np.arange(-36, 36, c); V = np.arange(-32, 32, c); F = f(*np.meshgrid(U, V, indexing='ij')) - level; seg = {}
    def cut(i, j, k, l): a, b = F[i, j], F[k, l]; t = a / (a - b); return (round(U[i] + (U[k] - U[i]) * t, 4), round(V[j] + (V[l] - V[j]) * t, 4))
    s = F > 0; mix = (s[:-1, :-1] != s[1:, :-1]) | (s[:-1, :-1] != s[:-1, 1:]) | (s[1:, 1:] != s[1:, :-1]) | (s[1:, 1:] != s[:-1, 1:])
    for i, j in zip(*np.nonzero(mix)):
        q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; p = [cut(*q[k], *q[(k + 1) % 4]) for k in range(4) if s[q[k]] != s[q[(k + 1) % 4]]]
        for a, b in zip(p[::2], p[1::2]): seg.setdefault(a, []).append(b); seg.setdefault(b, []).append(a)
    out = []
    while seg:
        ends = [k for k, w in seg.items() if len(w) == 1]; p = ends[0] if ends else next(iter(seg)); L = [p]
        while p in seg:
            w = seg[p]; n = w.pop(); (seg.pop(p) if not w else None)
            if n in seg: seg[n].remove(p); (seg.pop(n) if not seg[n] else None)
            L.append(n); p = n
        out.append(np.array(L))
    return out


def rails(blocked):
    """2.4 m lengths (k 0) and 1.2 m ones (k 1) along every drop, a hand in from the edge: [u, v, yaw, k]; blocked(u, v) = no rail there"""
    out = []
    for L in contour(floor, .30):
        if len(L) < 4: continue
        d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(L, axis=0).T))]); at = lambda s: np.array([np.interp(s, d, L[:, 0]), np.interp(s, d, L[:, 1])]); s = 0.
        while s < d[-1] - 1.0:
            for k, w in ((0, 2.4), (1, 1.2)):
                e = s + w
                while e < d[-1] and np.hypot(*(at(e) - at(s))) < w: e += .05
                if e > d[-1] + .02: continue
                a, b = at(s), at(e); x = (b - a) / np.hypot(*(b - a)); pts = [at(s + (e - s) * t) for t in np.linspace(0, 1, 9)]
                if max(abs((p[0] - a[0]) * x[1] - (p[1] - a[1]) * x[0]) for p in pts) > .16 + .16 * (k == 0) or any(blocked(*p) for p in pts): continue
                m = (a + b) / 2; out.append([round(float(m[0]), 3), round(float(m[1]), 3), round(math.atan2(-(b[1] - a[1]), b[0] - a[0]), 4), k]); s = e; break
            else: s += .15
    return out


if __name__ == '__main__':
    R = rails(lambda u, v: strip(u, v, ARCH) > -.35 and land(u, v) < 1 or abs(u / 34) ** 3 + abs(v / 30) ** 3 > .9)
    M = [['.' if floor(np.array(u), np.array(v)) > .3 else ' ' for u in np.arange(-36, 36, .5)] for v in np.arange(-32, 32, 1.)]
    for u, v, y, k in R: M[int(v + 32)][int((u + 36) / .5)] = '=' if k == 0 else '-'
    print('\n'.join(''.join(r) for r in M)); print(len(R), sum(r[3] for r in R))

"""Real motorbikes, scooters and a quad, the numbers part (no Blender): what each source part becomes, true size, nose to -Y, wheels found.
Same rule as the cars (real.py): one openly licensed model of ONE real machine each (CARS.md says which), then our own name, marks off.
A part is a slot, or a list of (test, slot) ending in a slot. Tests see q: x (signed), y (nose at -), z, w (distance to the nearer axle as a share of
the wheel's radius), ax = |x|."""
import math
import numpy as np
W = lambda slot, other, lim=.93, half=.5: [(lambda q: (q.w < lim) & (q.ax < half), slot), other]

BIKES = {
    'strada': dict(seat=(.30, .78), grip=(.32, -.31, .87), foot=(.2, .32, .35), mark=('CORSA', -.12, .885, .05), plate=.66,
        src='ee644039', name='Strada 9', maker='Corsa Reale', desc='Italian sport bike', L=2.07, paint='#a3121a', price=16800, speed=62, kind='sport', rim=(.02, .02, .022),
                   map={12: W('disc', 'chrome', .8), 17: 'engine', 16: 'alu', 4: 'plast', 0: [(lambda q: q.z > .93, 'screen'), (lambda q: q.y < -.3, 'head'), 'lens'], 20: W('rim', 'paint2'), 18: 'disc', 15: 'plast', 19: 'tyre', 21: 'paint', 9: 'gold', 14: 'lamp_a',
                        6: 'alu', 13: 'seat', 10: 'tail', 2: 'plast', 11: 'lamp_a', 1: 'X', 8: 'gold', 3: 'lensr', 5: 'alu', 7: 'plast'}),
    'moto': dict(seat=(.17, .94), grip=(.35, -.25, 1.17), foot=(.2, .1, .40), mark=('KITSUNE', -.115, .845, .036), marks=True,
        src='15207bdc', name='MX 250', maker='Kitsune', desc='motocross bike', L=2.18, paint='#c2182b', price=7900, speed=36, kind='dirt', rim=(.015, .015, .017),
                 map={3: 'gold', 0: [(lambda q: (q.y > .25) & (q.y < .5) & (q.z > .72), 'paint'), (lambda q: (q.y > .4) & (q.ax > .095) & (q.z < .5), 'alu'), (lambda q: (q.w < .95) & (q.ax < .2), 'rim'), (lambda q: (q.z > .5) & (q.y < -.42) & (q.ax > .09), 'gold'), (lambda q: q.z > .55, 'paint2'), 'gloss'], 6: W('rim', 'paint', .9, .12), 4: 'alu', 9: [(lambda q: (q.y > .25) & (q.y < .5) & (q.z > .72), 'paint'), (lambda q: q.w < 1.06, 'X'), (lambda q: q.z > .55, 'paint2'), 'gold'], 12: [(lambda q: (q.w > .8) & (q.w < 1.1) & (q.ax < .09), 'X'), (lambda q: q.y > -.45, 'seat'), 'plast'],
                      7: [(lambda q: (q.y > .4) & (q.ax > .095) & (q.z < .5), 'alu'), 'paint2'], 14: 'chrome', 1: 'alu', 11: 'tyre', 8: 'X', 5: 'X', 13: 'X', 10: 'X', 2: 'X'}),
    'quad': dict(seat=(.26, .75), grip=(.30, -.27, 1.05), foot=(.27, .02, .33), mark=('700', -.12, .80, .07),
        src='b026fcf1', name='Dune 700', maker='Kitsune', desc='sport quad', L=1.85, paint='#1f3f7a', price=8600, speed=32, kind='quad', rim=(.45, .46, .48),
                 map={0: [(lambda q: (q.w < .62) & (q.ax > .33), 'rim'), 'alu'], 2: 'tyre', 3: 'paint', 1: [(lambda q: (q.y > -.1) & (q.z < 1.0), 'seat'), 'gloss']}),
    'piccola': dict(seat=(.17, .83), grip=(.33, -.23, 1.0), foot=(.12, -.17, .37), mark=('Piccola', .40, .525, .036), lay=.006, plate=.42,
        src='bf369977', name='Piccola 150', maker='Corsa Reale', desc='sixties scooter', L=1.77, paint='#7fc0b2', price=5400, speed=25, kind='scooter', rim=(.55, .56, .57), rake=.42, front=lambda n, c: c[2] < -14 and not n.startswith(('Cylinder014', 'Sphere')) or n.startswith(('GUIDON', 'POIGNEE', 'FREIN', 'PHARE', 'CADRAN', 'KM')),
                    map={0: 'paint', 1: [(lambda q: (q.z < .2) & (np.abs(q.y) < .4), 'X'), 'seat'], 2: [(lambda q: (q.z < .19) & (np.abs(q.y) < .4), 'X'), 'chrome'], 5: W('rim', 'alu'), 8: W('rim', 'alu'), 6: 'tyre', 7: 'white', 3: 'head', 4: 'gloss', 9: 'tail', 10: 'gloss'}),
    'nero': dict(seat=(.34, .62), grip=(.42, -.22, 1.07), foot=(.24, .0, .33), mark=('CORSA', -.14, .92, .045), plate=.56,
        src='46978b70', name='Nero S', maker='Corsa Reale', desc='power cruiser', L=2.25, paint='#0f1013', price=22400, speed=60, kind='cruiser', rim=(.02, .02, .022),
                 map={4: [(lambda q: (q.y > -.35) & (q.y < -.05) & (q.z > .9) & (q.ax > .16), 'X')] + W('disc', 'alu', .8), 2: [(lambda q: (q.z > .66) & (q.y > .1), 'seat'), 'plast'], 1: [(lambda q: q.z > .66, 'paint'), 'engine'], 0: 'chrome', 3: 'alu', 5: W('rim', 'gloss'), 10: 'tyre', 9: 'gloss', 6: [(lambda q: q.z > .66, 'paint'), 'gloss'], 14: [(lambda q: q.z > .66, 'paint'), 'X'], 7: 'head', 13: 'tail', 8: 'gold', 12: 'lamp_a', 11: 'lens'}),
    'highway': dict(seat=(.23, .75), grip=(.40, -.3, 1.08), foot=(.28, -.25, .30), mark=('IRONHEAD', -.2, .83, .04), plate=.46, drop=lambda q: (q.z < .2) & (q.x > .1) & (np.abs(q.y) < .3),
        src='79dc0029', name='Highway King', maker='Ironhead', desc='big American tourer', L=2.43, paint='#101114', price=24500, speed=50, kind='tourer', rim=(.7, .7, .72), rake=.5, front=lambda n, c: c[2] > 470 or n in ('Object_145', 'Object_180', 'Object_186', 'Object_188', 'Object_190', 'Object_192'),
                    map={0: [(lambda q: (q.w < .9) & (q.ax < .09), 'rim'), (lambda q: (q.y > .6) & (q.z > .92), 'X'), 'chrome'], 1: [(lambda q: (q.y > .6) & (q.z > .9), 'X'), 'plast'], 4: 'paint', 5: 'engine', 2: 'plast', 7: 'gloss', 10: 'tail', 16: 'lamp_a', 17: [(lambda q: q.z > .95, 'screen'), 'head'],
                         14: [(lambda q: (q.y > .6) & (q.z > .9), 'X'), 'tail'], 9: 'plast', 8: 'seat', 15: 'lamp_a', 11: 'tyre', 13: 'chrome', 19: 'X', 12: 'tyre', 6: 'X', 18: 'X', 21: 'X', 3: 'gloss', 20: 'X'}),
    'fortytwo': dict(seat=(.1, .79), grip=(.27, -.3, 1.01), foot=(.24, -.2, .27), mark=('IRONHEAD', -.2, .77, .04), plate=.5,
        src='c7a16342', name="Forty-Two", maker='Ironhead', desc='wartime V-twin', L=2.24, r=.335, tyres='plain', paint='#4a4f34', price=19500, speed=30, kind='cruiser', rim=(.10, .11, .08),
                     map={0: [(lambda q: (q.w > .74) & (q.w < 1.05) & (q.ax < .09), 'tyre'), 'X'], 6: [(lambda q: (q.w < .84) & (q.ax < .1), 'rim'), 'paint'], 10: 'engine', 9: 'alu', 8: 'alu', 15: 'saddle', 3: 'paint', 5: 'paint', 7: [(lambda q: q.w < 1.1, 'tyre'), 'head'], 14: 'paint', 2: 'plast', 11: 'seat', 1: 'X', 12: 'chrome', 13: 'gloss', 16: 'alu', 4: 'alu'}),
    'tundra': dict(seat=(.25, .86), grip=(.36, -.2, 1.16), foot=(.2, .12, .35), mark=('KITSUNE', -.17, .87, .035), drop=lambda q: (q.z < .3) & (q.x > .1) & (np.abs(q.y) < .45),
        src='c530d12c', name='Tundra 500', maker='Kitsune', desc='seventies trail bike', L=2.17, tyres='knob', paint='#d9d6c8', price=6200, speed=38, kind='dirt', rim=(.55, .38, .12),
                   map={40: 'under', 3: 'alu', 10: 'plast', 2: [(lambda q: q.w < 1.06, 'tyre'), 'seat'], 1: 'gloss', 4: 'plast', 6: 'paint2', 0: W('rim', 'gold'), 30: 'plast', 36: 'engine', 35: 'engine', 29: 'plast', 18: 'plast', 11: 'plast', 34: 'paint', 23: 'plast', 28: 'paint2', 20: 'chrome', 17: 'plast', 25: 'paint2',
                        53: 'plast', 32: 'plast', 16: 'lamp_a', 44: 'plast', 45: 'paint2', 33: 'seat', 19: 'tail', 38: 'plast', 48: 'head', 22: 'tail', 39: 'gold', 27: 'plast', 50: 'X', 54: 'chrome', 42: 'gloss', 49: 'gloss', 52: 'gloss', 21: 'plate', 26: 'X', 31: 'X', 14: 'X', 24: 'X', 47: 'plast', None: 'alu'}),
    'ace': dict(seat=(.32, .76), grip=(.30, -.4, .87), foot=(.22, .3, .36), mark=('HALDEN', -.15, .86, .045), plate=.6, drop=lambda q: (q.z < .19) & (np.abs(q.y) < .35),
        src='dddd830a', name='Ace 750', maker='Halden', desc='cafe racer', L=2.05, paint='#2e4636', price=11200, speed=50, kind='cafe', rim=(.62, .62, .64),
                map={2: 'plast', 0: 'gloss', 1: 'engine', 3: W('rim', 'chrome'), 8: 'paint', 4: 'tyre', 6: 'tyre', 7: 'seat', 5: 'head', 9: 'gloss'}),
}


def soup(f, front=None):
    """real.py's reader, without Blender. front(node's name, its middle) says which pieces turn with the bars: their keys are material + 1000"""
    import os, survey as S
    s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'real.py')).read()
    g = {'np': np, 'S': S, 'math': math}
    g['key'] = lambda n, a, m: m + 1000 if front and front(n.get('name', ''), (a.min((0, 1)) + a.max((0, 1))) / 2) else m
    exec(s[s.index('def soup'):s.index('def parts')].replace("T.setdefault(p.get('material', -1), [])", "T.setdefault(key(n, a, p.get('material', -1)), [])"), g)
    return g['soup'](f)


class Q: pass


def straight(T, rule, rake):
    """A bike left on its stand with the bars turned: stood up on its rear wheel, the front end turned straight about the steering head."""
    ring = lambda fr: np.concatenate([v[0].reshape(-1, 3) for k, v in T.items() if rule(k) == 'tyre' and (k >= 1000) == fr])
    def axle(q):
        c = (q.min(0) + q.max(0)) / 2; a = np.linalg.eigh(np.cov((q - q.mean(0)).T))[1][:, 0]
        return c, a * np.sign(a[0])
    _, a = axle(ring(False)); f = np.cross(a, [0, 0, 1.]); f /= np.linalg.norm(f); f = f if f[1] > 0 else -f
    Z = np.array([a, f, np.cross(a, f)]); T = {k: (v[0] @ Z.T, v[1] @ Z.T) for k, v in T.items()}
    cr = axle(ring(False))[0]; cf, a = axle(ring(True)); u = np.array([0, math.sin(rake), math.cos(rake)])
    def turn(t):
        K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K
    t = max(np.linspace(-.9, .9, 721), key=lambda t: (turn(t) @ a)[0]); M = turn(t)
    print('stood up, bars turned back %.0f degrees, axle now %s' % (math.degrees(t), np.round(M @ a, 3)))
    mv = np.array([cr[0] - cf[0], 0, 0])
    return {k: (((v[0] - cf) @ M.T + cf + mv, v[1] @ M.T) if k >= 1000 else v) for k, v in T.items()}


def loose(P):
    """how big each triangle's own loose piece is (its longest side)"""
    key, G = np.unique(np.round(P.reshape(-1, 3) / 2e-4).astype(np.int64), axis=0, return_inverse=True); G = G.reshape(-1, 3); lab = np.arange(len(key))
    for _ in range(400):
        n = lab.copy(); np.minimum.at(n, G.ravel(), np.repeat(lab[G].min(1), 3)); n = n[n]
        if (n == lab).all(): break
        lab = n
    L = lab[G[:, 0]]; u, j = np.unique(L, return_inverse=True); lo = np.full((len(u), 3), 1e9); hi = -lo; np.minimum.at(lo, j, P.min(1)); np.maximum.at(hi, j, P.max(1)); return (hi - lo).max(1)[j]


def unmark(out):
    """the motocrosser came with its maker's stickers cut into it: each takes the colour of the panel it is on"""
    A = {k: [np.concatenate([v[i] for v in out[k]]) for i in (0, 1)] for k in ('paint', 'paint2')}; mv = []
    for k, (P, N) in A.items():
        c = P.mean(1); ax = abs(c[:, 0]); sz = loose(P); to = np.full(len(P), k, object)
        if k == 'paint2': to[(c[:, 1] > -.45) & (c[:, 1] < .08) & (c[:, 2] < 1.02) & (ax > .07)] = 'paint'; to[(sz < .07) & (c[:, 1] > .05) & (c[:, 1] < .36)] = 'paint'
        if k == 'paint': to[(sz < .05) & (c[:, 1] > .36)] = 'paint2'
        to[(ax > .075) & (c[:, 1] < -.45) & (c[:, 1] > -.72) & (c[:, 2] > .5) & (c[:, 2] < .86) & (sz < .12)] = 'gold'
        mv += [(q, P[to == q], N[to == q]) for q in set(to)]
    for k in A: out[k] = []
    for q, P, N in mv: out.setdefault(q, []).append((P, N))


def fit(f, s):
    """-> ({slot: (P, N)}, wheels [(y, z, r, half width, |x| of the middle)], front first)"""
    T = soup(f, s.get('front'))
    rule = lambda k: s['map'].get(k % 1000, s['map'].get(None, 'alu'))
    T = {k: v for k, v in T.items() if rule(k) != 'X'}
    P = np.concatenate([v[0].reshape(-1, 3) for v in T.values()])
    lo, hi = P.min(0), P.max(0); R = np.eye(3)
    if hi[0] - lo[0] > hi[1] - lo[1]: R = np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1.]])
    pts = {k: v[0] @ R.T for k, v in T.items()}
    ty = np.concatenate([p.reshape(-1, 3) for k, p in pts.items() if 'tyre' in str(rule(k)) or (isinstance(rule(k), list) and any(a[1] == 'tyre' for a in rule(k)[:-1]))])
    P = np.concatenate([p.reshape(-1, 3) for p in pts.values()]); lo, hi = P.min(0), P.max(0); c = (lo[1] + hi[1]) / 2
    lamps = {t: [p.reshape(-1, 3)[:, 1].mean() for k, p in pts.items() if rule(k) == t] for t in ('head', 'tail', 'seat')}
    # the seat is behind the middle, the bars (the widest, highest points) in front of it
    top = P[(P[:, 2] > lo[2] + (hi[2] - lo[2]) * .72)]; far = top[np.abs(top[:, 0] - np.median(top[:, 0])) > np.percentile(np.abs(top[:, 0] - np.median(top[:, 0])), 97)]
    front = s.get('nose') or (-1 if far[:, 1].mean() < c else 1)
    if front > 0: R = np.diag([-1, -1, 1.]) @ R
    if s.get('front'): T, R = straight({k: (v[0] @ R.T, v[1] @ R.T) for k, v in T.items()}, rule, s['rake']), np.eye(3)
    pts = {k: v[0] @ R.T for k, v in T.items()}; P = np.concatenate([p.reshape(-1, 3) for p in pts.values()]); lo, hi = P.min(0), P.max(0)
    ty = np.concatenate([p.reshape(-1, 3) for k, p in pts.items() if rule(k) == 'tyre' or isinstance(rule(k), list) and any(a[1] == 'tyre' for a in rule(k)[:-1])])
    k = s['L'] / (hi[1] - lo[1])
    o = np.array([(np.percentile(ty[:, 0], 1) + np.percentile(ty[:, 0], 99)) / 2, (lo[1] + hi[1]) / 2, np.percentile(ty[:, 2], .3) if s['src'] != 'c7a16342' else lo[2]])
    pts = {m: (p - o) * k for m, p in pts.items()}; ty = (ty - o) * k
    A = []
    for sg in (-1, 1):
        q = ty[(ty[:, 1] * sg > .2) & (ty[:, 2] < .9)]
        g_ = q[q[:, 2] < np.percentile(q[:, 2], .2) + .015][:, 1] * sg                              # where it touches the ground is right under the axle
        y = (np.percentile(g_, 2) + np.percentile(g_, 98)) / 2
        r = .3
        for _ in range(40):                                          # and as far out as it is high there
            r = min(max(r + ((q[np.abs(q[:, 2] - r) < .04][:, 1] * sg - y).max() - r) * .4, .18), .42)
        r = s.get('r', r)
        x = np.abs(q[(q[:, 2] < r * .35)][:, 0]); a, b = np.percentile(x, .5), np.percentile(x, 99.5)
        A.append((sg * y, r, r, (b - a) / 2 if a > .15 else b, (a + b) / 2 if a > .15 else 0.))
    out = {}
    for m, p in pts.items():
        N = T[m][1] @ R.T; q = Q(); e = p.mean(1); q.x, q.y, q.z = e.T; q.ax = np.abs(q.x)
        q.w = np.min([np.hypot(q.y - a[0], q.z - a[1]) / a[2] for a in A], 0)
        ru = rule(m); gone = s['drop'](q) if s.get('drop') else np.zeros(len(p), bool)
        lab = np.full(len(p), ru if isinstance(ru, str) else ru[-1], dtype=object)
        if not isinstance(ru, str):
            free = np.ones(len(p), bool)
            for test, slot in ru[:-1]:
                h = test(q) & free; lab[h] = slot; free &= ~h
        lab[gone] = 'X'
        for z in set(lab):
            if z != 'X': h = lab == z; out.setdefault(z, []).append((p[h], N[h]))
    if s.get('marks'): unmark(out)
    out = {z: (np.concatenate([a for a, _ in v]), np.concatenate([b for _, b in v])) for z, v in out.items()}
    # only what really goes round with a wheel may: a chain, a fork leg or a caliper inside its circle stays still
    for z in ('rim', 'disc'):
        if z not in out: continue
        P, N = out[z]; c = pieces(P); n = c.max() + 1; lo = np.full((n, 3), 9.); hi = -lo
        np.minimum.at(lo, c, P.min(1)); np.maximum.at(hi, c, P.max(1)); mid = (lo + hi) / 2
        ok = np.zeros(n, bool)
        for a in A: ok |= (np.hypot(mid[:, 1] - a[0], mid[:, 2] - a[1]) < .035) | (np.abs(np.abs(mid[:, 0]) - a[4]) + (hi - lo)[:, 0] / 2 < min(a[3], .075) + .012)
        ok = ok[c]
        out[z] = (P[ok], N[ok])
        if (~ok).any(): q = out.get('alu', (P[:0], N[:0])); out['alu'] = (np.concatenate([q[0], P[~ok]]), np.concatenate([q[1], N[~ok]]))
    return {z: v for z, v in out.items() if len(v[0])}, A


def pieces(P):
    """Which loose piece each triangle belongs to"""
    _, v = np.unique(np.round(P.reshape(-1, 3) * 5000).astype(np.int64), axis=0, return_inverse=True); v = v.reshape(-1, 3)
    up = list(range(v.max() + 1))
    def top(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for a, b, c in v.tolist():
        a = top(a); up[top(b)] = a; up[top(c)] = a
    return np.unique([top(i) for i in v[:, 0].tolist()], return_inverse=True)[1].reshape(-1)

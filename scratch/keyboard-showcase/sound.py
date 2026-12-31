"""The music and every key sound, made here from nothing (no samples, nobody else's track), hit for hit with the picture.

  python3 sound.py out.wav        120 beats a minute, D minor; 12 video frames = one beat
"""
import json, os, sys, wave
import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt
from scipy.ndimage import minimum_filter1d, uniform_filter1d

W = os.environ.get('WORK', '/tmp/work'); SR, FPS = 48000, 24
CUT = [('hook', 60), ('build', 132), ('arrows', 84), ('ai', 84), ('translate', 72), ('emoji', 60), ('pen', 96), ('layouts', 108), ('clip', 30), ('settings', 30), ('final', 108)]
START, n = {}, 0
for s, k in CUT: START[s] = n; n += k
TOTAL = n / FPS; N = int((TOTAL + 2.5) * SR); rng = np.random.default_rng(7); BEAT = .5
T = lambda shot, f: (START[shot] + f) / FPS
bus = {k: np.zeros((N, 2)) for k in ('drums', 'bass', 'pad', 'fx', 'keys', 'wet')}


def flt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0)
def t_(d): return np.arange(int(d * SR)) / SR
def env(d, a=.004, r=3.0): t = t_(d); return np.minimum(1, t / a) * np.exp(-t * r)
def noise(d): return rng.normal(0, 1, int(d * SR))


def add(b, at, x, gain=1., pan=0., wet=0.):
    i = int(at * SR)
    if i < 0 or i >= N: return
    x = x if x.ndim == 2 else np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.414
    x = x[:N - i] * gain; bus[b][i:i + len(x)] += x
    if wet: bus['wet'][i:i + len(x)] += x * wet


def hz(m): return 440 * 2 ** ((m - 69) / 12)
def saw(f, d, det=0): t = t_(d); p = np.cumsum(np.full(len(t), f * (1 + det))) / SR; return 2 * (p % 1) - 1


# ---- the kit ----
def kick(): t = t_(.42); return np.tanh((np.sin(2 * np.pi * (44 * t + 5.2 * (1 - np.exp(-t * 34)))) * np.exp(-t * 7.5)) * 1.7) + flt(noise(.42), 'high', 3000) * np.exp(-t * 260) * .25
def boom(d=2.6, f=36): t = t_(d); return np.tanh(np.sin(2 * np.pi * (f * t + 3.4 * (1 - np.exp(-t * 9)))) * np.exp(-t * 1.7) * 1.9) + flt(noise(d), 'low', 300) * np.exp(-t * 6) * .8
def clap():
    t = t_(.35); x = flt(noise(.35), 'band', (900, 4200)); e = sum(np.where(t > o, np.exp(-(t - o) * 90), 0) for o in (0, .011, .022)) + np.where(t > .028, np.exp(-(t - .028) * 17), 0) * .8; return x * e
def hat(r=70): return flt(noise(.12), 'high', 7500) * env(.12, .0008, r)
def impact():
    t = t_(2.2); m = sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t * (2.2 + i * .5)) for i, f in enumerate((73.4, 110, 174.6, 233.1, 311, 523))) * .14; return m + flt(noise(2.2), 'band', (200, 5000)) * np.exp(-t * 9) * .5
def riser(d):
    t = t_(d); u = t / d; x = noise(d); o = np.zeros(len(t)); k = 24
    for i in range(k):                                                   # the filter opens as it climbs
        a, b = int(i * len(t) / k), int((i + 1) * len(t) / k); lo = 250 * 2 ** (i / k * 4.6); o[a:b] = flt(x[max(0, a - 2000):b], 'band', (lo, lo * 2.2))[-(b - a):]
    ph = np.cumsum(110 * 2 ** (u * 2)) / SR; return (o * .8 + np.sin(2 * np.pi * ph) * .16) * u ** 2.4
def whoosh(d=.5, up=True): t = t_(d); u = t / d; e = np.sin(np.pi * u ** (1.6 if up else .6)) ** 2; return flt(noise(d), 'band', (400, 3600)) * e


def cap_(weight=1.):
    """A heavy keycap bottoming out: a click, a body, a little of the plate."""
    t = t_(.16); j = rng.uniform(.93, 1.07); c = flt(noise(.16), 'high', 2500) * np.exp(-t * 420) * .9
    b = np.sin(2 * np.pi * 190 * j / weight * t) * np.exp(-t * 58) * .8 + np.sin(2 * np.pi * 1240 * j * t) * np.exp(-t * 120) * .22 + flt(noise(.16), 'band', (600, 2000)) * np.exp(-t * 95) * .5; return c + b
def tap(): t = t_(.09); j = rng.uniform(.92, 1.08); return flt(noise(.09), 'high', 3200) * np.exp(-t * 600) * .5 + np.sin(2 * np.pi * 820 * j * t) * np.exp(-t * 110) * .35 + np.sin(2 * np.pi * 260 * j * t) * np.exp(-t * 80) * .4
def gold(m=74):
    t = t_(1.4); return cap_(1.5)[:0].sum() + sum(np.sin(2 * np.pi * hz(m) * r * t) * np.exp(-t * (3.5 + i * 2.4)) * g for i, (r, g) in enumerate(((1, .5), (2.01, .28), (3.98, .14), (5.4, .08))))
def chime():
    x = np.zeros(int(1.6 * SR))
    for i, m in enumerate((74, 81, 86)): g = gold(m) * .7; o = int(i * .055 * SR); x[o:] += g[:len(x) - o] if len(g) >= len(x) - o else np.pad(g, (0, len(x) - o - len(g)))
    return x


# ---- the music ----
ROOT = {0: 38, 1: 34, 2: 41, 3: 36}                                    # D, Bb, F, C under D minor
CH = {0: (62, 65, 69, 74), 1: (58, 62, 65, 74), 2: (60, 65, 69, 72), 3: (60, 64, 67, 72)}
drop = T('arrows', 0); end = T('final', 0); bars = int(TOTAL / (4 * BEAT)) + 1
bar_at = lambda b: drop + (b * 4) * BEAT


def pad(ch, d, bright):
    x = np.zeros((int(d * SR), 2))
    for m in ch:
        for det, p in ((-.004, -.7), (.0035, .7), (.0008, 0)): s = saw(hz(m - 12), d, det); x += np.stack([s * (1 - p) / 2, s * (1 + p) / 2], 1)
    t = t_(d); e = np.minimum(1, t / .35) * np.minimum(1, (d - t) / .3); return flt(x, 'low', bright) * e[:, None] * .1


# before the drop: a drone, a pulse that gathers, everything pointing at the first feature
d0 = drop; x = sum(np.sin(2 * np.pi * f * t_(d0) + p) for f, p in ((36.7, 0), (73.4, 1), (73.9, 2))) * .16; add('bass', 0, x * np.minimum(1, t_(d0) / .8))
add('pad', 0, pad((50, 57, 62), 2.5, 420), 1.0, wet=.4); add('pad', 2.5, pad((46, 53, 58, 62), 2.75, 620), 1.1, wet=.4); add('pad', 5.25, pad((48, 55, 60, 64), 2.75, 1100), 1.2, wet=.4)
for i, f in enumerate((6, 18, 30, 42)): at = T('hook', f); add('drums', at, boom(1.6, 41), .62); add('keys', at, cap_(1.9), .95, (-.5, -.2, .2, .5)[i], .35); add('keys', at, gold((62, 65, 69, 74)[i]), .42, (-.4, -.1, .1, .4)[i], .5)
add('fx', T('hook', 48), whoosh(.55), .35, wet=.4)
for i in range(16): at = T('build', 0) + 1.5 + i * .25; add('drums', at, hat(60 + i * 2), .05 + .012 * i, (-1) ** i * .35)
for i in range(8): add('drums', T('build', 24) + i * .5, kick(), .34 + .05 * i) if T('build', 24) + i * .5 < T('build', 92) else None
add('fx', T('build', 40), riser((92 - 40) / FPS), .62, wet=.3)
# the keys that lock down, in the order shots.py drops them
for i in range(35): f = 22 + i * 1.36; add('keys', T('build', f), cap_(rng.uniform(.8, 1.2)), .30 + .012 * i, rng.uniform(-.7, .7), .16)
for i in range(4): at = T('build', 72 + 6 * i); add('keys', at, cap_(2.1), 1.0, (-.5, -.2, .2, .5)[i], .4); add('drums', at, boom(1.0, 46), .5); add('keys', at, gold((62, 65, 69, 74)[i]), .5, (-.4, -.1, .1, .4)[i], .5)
add('drums', T('build', 96), boom(2.8, 34), 1.0, wet=.2); add('fx', T('build', 96), impact(), .8, wet=.5); add('fx', T('build', 96), chime(), .22, wet=.6); add('fx', T('build', 106), riser((132 - 106) / FPS), .5, wet=.2)
# from the drop to the last shot
b = 0
while bar_at(b) < end - .01:
    at, k = bar_at(b), b % 4; left = min(4 * BEAT, end - at); add('pad', at, pad(CH[k], left + .25, 3000 + 1400 * (b % 2)), 1.1, wet=.35)
    for q in range(8):                                                  # the bass pushes on the off-beats
        h = at + q * BEAT / 2
        if h >= end - .02: break
        m = ROOT[k] + (12 if q in (3, 6) else 0); t = t_(.27); s = np.tanh(flt(saw(hz(m), .27) + saw(hz(m), .27, .006), 'low', 520 if q % 2 else 300) * 1.3) * np.exp(-t * 5) * np.minimum(1, t / .004); add('bass', h, s, .34); add('bass', h, np.sin(2 * np.pi * hz(m) * t) * np.exp(-t * 6), .30)
    for q in range(4):
        h = at + q * BEAT
        if h >= end - .02: break
        add('drums', h, kick(), .92)
        if q % 2: add('drums', h, clap(), .75, 0, .22)
        for s in range(4): add('drums', h + s * BEAT / 4, hat(110 if s % 4 != 2 else 38), (.26, .15, .40, .18)[s], (-.25, .3, 0, .3)[s])
    for i, s in enumerate((0, 3, 6, 8, 11, 14)):                            # a plucked figure over the top
        h = at + s * BEAT / 4
        if h >= end - .02: break
        t = t_(.5); m = CH[k][(i * 3 + b) % 4] + 12; add('pad', h, (np.sin(2 * np.pi * hz(m) * t) + .3 * np.sin(4 * np.pi * hz(m) * t)) * np.exp(-t * 8) + .12 * flt(saw(hz(m), .5), 'high', 900) * np.exp(-t * 14), .20, .5 * (-1) ** i, .5)
    b += 1
for s, _ in CUT[2:]:                                                        # every cut lands
    at = T(s, 0); add('fx', at - .30, whoosh(.42), .30, wet=.3); add('drums', at, boom(1.2, 40), .42)
add('fx', drop, impact(), .7, wet=.5)
# the last shot: the keys come off the glass, and it rings out
add('fx', end - 1.25, riser(1.25), .5, wet=.2); h = T('final', 5); add('drums', end, boom(3.4, 32), 1.05, wet=.25); add('fx', end, impact(), .95, wet=.6); add('fx', end + .05, whoosh(1.1, False), .5, wet=.5)
for i in range(16): add('keys', h + .10 + i * .045 + rng.uniform(0, .02), tap(), .22, rng.uniform(-.8, .8), .4)
add('pad', end, pad((50, 57, 62, 65, 69), TOTAL - end + 1.6, 1500), 1.35, wet=.6); t = t_(TOTAL - end + 1.6); add('bass', end, np.sin(2 * np.pi * 36.7 * t) * np.exp(-t * .55), .5)
at = T('final', 48); add('drums', at, boom(2.4, 36), .85, wet=.2); add('fx', at, chime(), .42, wet=.7)
for i, m in enumerate((62, 65, 69, 74)): add('keys', T('final', 72) + i * BEAT / 2, cap_(1.8), .55, (-.5, -.2, .2, .5)[i], .4); add('keys', T('final', 72) + i * BEAT / 2, gold(m), .40, (-.4, -.1, .1, .4)[i], .6)
# what the fingers do
for shot, ev in json.load(open(W + '/screens/events.json')).items():
    for f, kind, *_ in ev:
        at = T(shot, f)
        if kind == 'key': add('keys', at, tap(), .40, rng.uniform(-.3, .3), .08)
        if kind == 'tap': add('keys', at, cap_(1.), .50, 0, .15)
        if kind == 'arrow': add('keys', at, cap_(1.7), .85, 0, .25); add('keys', at, gold(74), .30, 0, .5)
        if kind == 'pop': t = t_(.3); add('fx', at, np.sin(2 * np.pi * (240 * t + 16 * (1 - np.exp(-t * 22)))) * np.exp(-t * 13), .50, 0, .4); add('fx', at, whoosh(.5, False), .28, 0, .4)
        if kind == 'chime': add('fx', at, chime(), .38, 0, .6)
        if kind == 'swoosh': add('fx', at, whoosh(.6), .40, .2, .4)
        if kind == 'write':                                                 # the nib on the glass, louder when it moves fast
            P = np.array(json.load(open(W + '/screens/pen_path.json')))[6:75]; v = np.hypot(*np.diff(P[:, :2], axis=0).T); v = np.where(P[1:, 2] > .02, 0, np.minimum(v, 60)); d = len(v) / FPS
            e = np.interp(t_(d), np.arange(len(v)) / FPS, v / 60); add('fx', at, flt(noise(d), 'band', (2200, 6500)) * e, .07, -.1, .1)

# ---- the mix ----
t = t_(1.9); ir = np.stack([rng.normal(0, 1, len(t)), rng.normal(0, 1, len(t))], 1) * (np.exp(-t * 3.1) * np.minimum(1, t / .012))[:, None]; ir = flt(flt(ir, 'low', 5200), 'high', 260); ir /= np.sqrt((ir ** 2).sum(0))
wet = np.stack([fftconvolve(bus['wet'][:, c], ir[:, c])[:N] for c in (0, 1)], 1)
duck = np.ones(N); b = drop
while b < end - .01: i = int(b * SR); k = min(int(.30 * SR), N - i); duck[i:i + k] = np.minimum(duck[i:i + k], 1 - .62 * np.exp(-np.arange(k) / SR * 11)); b += BEAT
music = flt(bus['pad'], 'high', 140) * 1.05 * duck[:, None] + bus['bass'] * .85 * duck[:, None] + bus['drums'] * .80
x = music * .72 + bus['keys'] * 1.05 + flt(bus['fx'], 'high', 60) * .80 + wet * .40
x = x - flt(x, 'low', 75, 1) * .42 + flt(x, 'high', 2200, 1) * .95                # less rumble, more air: most people hear this on a phone
t = np.arange(N) / SR; x *= np.interp(t, [0, T('build', 60), T('build', 95), T('build', 96), end - .2, end, TOTAL], [1.0, .84, .92, 1, 1, 1.05, 1])[:, None]
x = flt(x, 'high', 27); x = x + flt(x, 'high', 5000, 1) * .5


def limit(x, drive, top=.80):
    """Loud without crackle: the gain dips a few milliseconds before a peak and comes back slowly."""
    x = x * drive; g = np.minimum(1, top / np.maximum(np.abs(x).max(1), 1e-9)); g = minimum_filter1d(g, int(.006 * SR)); r = np.empty_like(g); k, q = np.exp(-1 / (.09 * SR)), 1.
    for i, v in enumerate(g): q = v if v < q else 1 - (1 - q) * k if 1 - (1 - q) * k < v else v; r[i] = q
    return x * uniform_filter1d(r, int(.003 * SR))[:, None]


x /= np.sqrt((x[int(drop * SR):int(end * SR)] ** 2).mean()); x = limit(np.tanh(x * .17) / .17, .29)
m = int(TOTAL * SR); x = x[:m]; fade = int(.45 * SR); x[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5; x *= .86 / np.abs(resample_poly(x, 4, 1)).max()
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
print('seconds', TOTAL, {k: round(float(np.sqrt((v ** 2).mean())), 3) for k, v in bus.items()})

"""The real-look street's photo materials (scratch/office-look3/src/realStreet.js, tools/city/rstreet.py), put together from CC0 scans
(Poly Haven, .tools/ph-cache) so no slab, crack or stain repeats close by.
    .tools/blender.sh -b -t 2 --python tools/city/rs_tex.py
Writes assets/city/surf/rs_{walk,road,wear}/ (the game's ground) and .tools/tex-cache/rs_*/ (the buildings' concrete, for Blender)."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import bpy
import numpy as np
import common as C
C.reset()
PH = '/home/runner/workspace/.tools/ph-cache/t'
CACHE = '/home/runner/workspace/.tools/tex-cache'
SURF = os.path.normpath(os.path.join(HERE, '..', '..', 'scratch', 'office-look3', 'assets', 'city', 'surf'))
N = 2048
rng = np.random.default_rng(7)


def ph(t, k, n=N):
    return C._resize(C._load_np(f'{PH}/{t}/{k}.jpg'), n)[..., :3]


def lum(a):
    l = a @ np.array([.2126, .7152, .0722], dtype=np.float32)
    return l / l.mean()


def fn(beta, seed, n=N, lo=0, ax=(1, 1)):
    """tileable cloud noise, 0..1, beta = how soft; ax stretches it"""
    r = np.random.default_rng(seed)
    f = np.fft.rfft2(r.standard_normal((n, n)).astype(np.float32))
    fy = np.fft.fftfreq(n)[:, None] * n * ax[1]
    fx = np.fft.rfftfreq(n)[None, :] * n * ax[0]
    k = np.sqrt(fx * fx + fy * fy)
    k[0, 0] = 1
    g = k ** -beta * (k > lo)
    g[0, 0] = 0
    o = np.fft.irfft2(f * g, s=(n, n))
    a, b = np.percentile(o, [1, 99])
    return np.clip((o - a) / (b - a), 0, 1).astype(np.float32)


def st(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tile(a, k):
    s = C._resize(np.concatenate([a, np.ones_like(a[..., :1])], -1), N // k)[..., :3]
    return np.tile(s, (k, k, 1))


def blobs(n, r0, r1, seed, soft=.35):
    """round spots (gum, drips): the darkest wins; wraps"""
    r = np.random.default_rng(seed)
    m = np.zeros((N, N), np.float32)
    for _ in range(n):
        cx, cy, rad = r.integers(0, N), r.integers(0, N), r.uniform(r0, r1)
        R = int(rad * 1.6) + 2
        yy, xx = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32)
        a = np.arctan2(yy, xx)
        wob = 1 + .16 * np.sin(a * 2 + r.uniform(0, 6)) + .1 * np.sin(a * 3 + r.uniform(0, 6)) + .06 * np.sin(a * 5 + r.uniform(0, 6))
        d = np.hypot(xx, yy) / (rad * wob)
        v = (1 - st(1 - soft, 1 + soft * .4, d)) * r.uniform(.55, 1)
        ix, iy = (np.arange(-R, R + 1) + cx) % N, (np.arange(-R, R + 1) + cy) % N
        m[np.ix_(iy, ix)] = np.maximum(m[np.ix_(iy, ix)], v)
    return m


def cracks(paths, seed, w0, w1, steps, turn=.35, branch=.012, sl=5):
    r = np.random.default_rng(seed)
    m = np.zeros((N, N), np.float32)
    todo = [(r.uniform(0, N), r.uniform(0, N), r.uniform(0, 6.28), r.uniform(w0, w1), steps) for _ in range(paths)]
    while todo:
        x, y, a, w, n = todo.pop()
        a0 = a
        for i in range(int(n)):
            a += r.normal(0, turn)
            a += (a0 - a) * .12
            x += math.cos(a) * sl
            y += math.sin(a) * sl
            ww = w * (.55 + .45 * abs(math.sin(i * .21 + w))) * (1 - i / n) ** .3
            R = int(ww) + 2
            yy, xx = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32)
            v = np.clip(ww + .5 - np.hypot(xx - (x % 1), yy - (y % 1)), 0, 1)
            ix, iy = (np.arange(-R, R + 1) + int(x)) % N, (np.arange(-R, R + 1) + int(y)) % N
            m[np.ix_(iy, ix)] = np.maximum(m[np.ix_(iy, ix)], v)
            if r.random() < branch and n > 60:
                todo.append((x, y, a + r.choice([-1, 1]) * r.uniform(.5, 1.2), w * .6, n * .4))
    return m


def blur(m, s):
    f = np.fft.rfft2(m)
    fy = np.fft.fftfreq(N)[:, None]
    fx = np.fft.rfftfreq(N)[None, :]
    return np.fft.irfft2(f * np.exp(-2 * (math.pi * s) ** 2 * (fx * fx + fy * fy)), s=(N, N)).astype(np.float32)


def relief(base, h, k, nk=1.0):
    n = C.height_to_normal(h, k)
    b = base * 2 - 1
    b[..., :2] *= nk
    return C._combine_normals(b * .5 + .5, n)


def save(d, col, nrm, rgh, names=('color', 'normal', 'rough'), one=False):
    os.makedirs(d, exist_ok=True)
    if rgh.ndim == 2:
        rgh = np.repeat(rgh[..., None], 3, -1)
    for nm, a, cs in zip(names, (col, nrm, rgh), ('sRGB', 'Non-Color', 'Non-Color')):
        a = np.clip(a, 0, 1).astype(np.float32)
        C._save_np(np.concatenate([a, np.ones_like(a[..., :1])], -1), os.path.join(d, nm + '.jpg'), cs)
    print('SAVED', d)


V, U = np.mgrid[0:N, 0:N].astype(np.float32) / N


# ------------------------------------------------------------------ the pavement: 6 m, poured slabs 1.5 m square with tooled joints
def walk():
    M = 6.0
    px = N / M
    grit = lum(tile(ph('asphalt_04', 'Diffuse'), 4))
    nb = tile(ph('asphalt_04', 'nor_gl'), 4)
    sx, sy = np.floor(U * 4).astype(int), np.floor(V * 4).astype(int)
    tone = np.random.default_rng(3).normal(1, .045, (4, 4))
    warm = np.random.default_rng(4).normal(0, .009, (4, 4))
    t = tone[sy, sx].astype(np.float32)
    w = warm[sy, sx].astype(np.float32)
    fx, fy = np.minimum((U * 4) % 1, 1 - (U * 4) % 1) * 1.5, np.minimum((V * 4) % 1, 1 - (V * 4) % 1) * 1.5
    e = np.minimum(fx, fy) + (fn(1.2, 5) - .5) * .006           # metres to the nearest joint, a little ragged
    joint = 1 - st(.004, .011, e)
    lip = st(.010, .045, e)                                     # the trowelled border beside each joint
    big, mid = fn(1.9, 11, lo=1), fn(1.3, 12, lo=4)
    grime = st(.45, .95, big * .6 + mid * .4)
    edge = 1 - st(0, .16, e)
    gum = blobs(46, .018 * px, .034 * px, 21, .2)
    drip = blobs(26, .03 * px, .12 * px, 22, .8) * st(.3, .7, fn(1.1, 23, lo=6))
    crk = cracks(5, 31, .7, 1.5, 150)
    leafy = blobs(16, .02 * px, .05 * px, 24, .5)
    g = (grit - 1) * 1.15 + 1
    l = g * t * (1 - .34 * grime) * (1 - .13 * edge) * (1 - .06 * (1 - lip))
    l *= (1 - .40 * gum) * (1 - .36 * drip) * (1 - .72 * joint) * (1 - .7 * crk) * (1 - .16 * leafy)
    base = np.array([.515, .468, .428], np.float32)
    col = np.stack([base[0] * (1 + w), base[1] * np.ones_like(w), base[2] * (1 - w * 1.4)], -1) * l[..., None]
    col = col * (1 - grime[..., None] * .5) + col * np.array([.96, .98, 1.0], np.float32) * grime[..., None] * .5
    h = -joint * 1.0 + lip * .10 - crk * .55 + gum * .10 + fn(1.6, 40, lo=10) * .05
    rough = .80 + (1 - lum(grit[..., None].repeat(3, -1))) * .25 - .18 * drip - .22 * gum - .10 * grime + .1 * joint
    save(f'{SURF}/rs_walk', col, relief(nb, h, 5, .9), rough)


# ------------------------------------------------------------------ the road: 8 m of worn asphalt, cracks filled with tar, patches, oil
def road():
    M = 8.0
    px = N / M
    a = lum(tile(ph('asphalt_04', 'Diffuse'), 4))
    a2 = lum(tile(ph('worn_asphalt', 'Diffuse'), 4))
    nb = tile(ph('worn_asphalt', 'nor_gl'), 4)
    g = a * .45 + a2 * .55                                      # aggregate only: no scan's own crack may show four times
    big, mid = fn(1.9, 51, lo=0), fn(1.2, 52, lo=5)
    crk = cracks(8, 53, .9, 2.2, 260, .30)
    fine = cracks(26, 54, .5, 1.0, 60, .5)
    seal = blur(cracks(3, 55, 3.2, 5.0, 230, .22, .004), 1.2)
    seal = st(.35, .6, seal + (fn(.9, 56, lo=12) - .5) * .35)
    patch = np.zeros((N, N), np.float32)
    for x, y, w, h2 in ((.12, .2, .16, .28), (.62, .66, .24, .13), (.70, .08, .09, .19)):
        d = np.maximum(np.abs(((U - x + .5) % 1) - .5 - w / 2) - w / 2, np.abs(((V - y + .5) % 1) - .5 - h2 / 2) - h2 / 2) + (mid - .5) * .006
        patch = np.maximum(patch, 1 - st(-.002, .002, d))
    rim = np.clip(blur(patch, 5) * (1 - patch) * 3, 0, 1)
    oil = blobs(34, .03 * px, .17 * px, 57, .9) * st(.25, .7, fn(1.2, 58, lo=5))
    l = ((g - 1) * 1.5 + 1) * (.74 + .52 * big) * (.90 + .2 * mid)
    l = l * (1 - .32 * patch) * (1 - .34 * rim)
    l *= (1 - .75 * crk) * (1 - .5 * fine) * (1 - .52 * oil)
    l = l * (1 - seal * .8) + seal * .8 * .42
    base = np.array([.205, .200, .192], np.float32)
    col = base * l[..., None]
    dust = st(.55, .95, big * .5 + mid * .5)[..., None] * .22
    col = col * (1 - dust) + np.array([.30, .275, .24], np.float32) * lum(a[..., None].repeat(3, -1))[..., None] * dust
    h = -crk * .9 - fine * .4 + seal * .35 + patch * .12
    rough = .88 - .30 * oil - .34 * seal - .06 * patch + .05 * crk
    save(f'{SURF}/rs_road', col, relief(nb, h, 4, 1.25), rough)


# ------------------------------------------------------------------ worn street paint: how much of it is left (alpha)
def wear():
    c = fn(.75, 61, lo=6)
    b = fn(1.6, 62, lo=1)
    tr = fn(1.1, 63, lo=3, ax=(4, .5))
    m = st(.18, .42, c * .55 + b * .3 + tr * .25) * (1 - .85 * st(.3, .9, cracks(14, 64, 1, 2, 120, .4)))
    m = np.clip(m * (.72 + .28 * fn(.5, 65, lo=30)), 0, 1)
    save(f'{SURF}/rs_wear', np.repeat(m[..., None], 3, -1), np.ones((N, N, 3), np.float32) * np.array([.5, .5, 1], np.float32), np.full((N, N), .62, np.float32))


# ------------------------------------------------------------------ concrete for the buildings
def wall(tag, tint, rough_k, stain, seed, relk, sand=.5):
    r = lum(ph('rough_concrete', 'Diffuse'))
    b = lum(ph('brushed_concrete', 'Diffuse'))
    s = lum(ph('concrete_wall_008', 'Diffuse'))
    n = ph('rough_concrete', 'nor_gl') * rough_k + ph('concrete_wall_008', 'nor_gl') * (1 - rough_k)
    big, mid = fn(2.0, seed, lo=0), fn(1.2, seed + 1, lo=4)
    pits = blobs(240, 1.5, 6, seed + 2, .3)
    run = st(.45, 1.0, fn(1.9, seed + 3, lo=1, ax=(.8, 2.2)))
    crk = cracks(3, seed + 4, .5, 1.0, 120, .4)
    l = (r ** sand) * (b ** .10) * (s ** .10)
    l = l / l.mean() * (.80 + .40 * big) * (.92 + .16 * mid) * (1 - stain * .8 * run) * (1 - .5 * pits) * (1 - .55 * crk)
    hue = np.array(tint, np.float32) * (1 + (mid[..., None] - .5) * np.array([.10, .02, -.10], np.float32))
    h = -pits * .8 - crk * .5
    d = f'{CACHE}/{tag}'
    save(d, hue * l[..., None], relief(n, h, 3, relk), .88 - .10 * run + .06 * (big - .5), (f'{tag}_Color', f'{tag}_NormalGL', f'{tag}_Roughness'))


# ------------------------------------------------------------------ what is behind the upper windows: eight rooms, 4 x 2
def rooms():
    W, H = 4, 2
    cw, ch = N // W, N // H
    img = np.zeros((N, N, 3), np.float32)
    em = np.zeros((N, N, 3), np.float32)
    r = np.random.default_rng(91)
    y, x = np.mgrid[0:ch, 0:cw].astype(np.float32)
    x /= cw
    y /= ch                                                      # y up
    for i in range(8):
        wallc = np.array([[.30, .27, .23], [.24, .26, .27], [.33, .27, .20], [.20, .22, .26], [.28, .26, .24], [.31, .24, .19], [.22, .24, .22], [.27, .25, .27]][i], np.float32)
        far = 1 - .55 * np.clip(np.hypot(x - .5, y - .8), 0, 1)
        c = wallc * far[..., None] * .55
        ceil = st(.90, .93, y)[..., None]
        c = c * (1 - ceil) + wallc * .8 * ceil
        # furniture along the bottom, a picture, a lamp
        top = .14 + .16 * (np.sin(np.floor(x * (3 + i % 3)) * 7.1 + i) * .5 + .5)
        c = np.where((y < top)[..., None], np.array([.07, .055, .045], np.float32) * (.6 + .8 * r.random()), c)
        px0, py0 = r.uniform(.2, .6), r.uniform(.42, .55)
        pic = (np.abs(x - px0) < .10) & (np.abs(y - py0) < .11)
        c = np.where(pic[..., None], np.array(r.uniform(.10, .34) * (1 + r.uniform(-.25, .25, 3)), np.float32), c)
        lx = r.uniform(.15, .85)
        d = np.hypot((x - lx) * .75, y - .42)
        lit = wallc / wallc.max() * np.array([1.0, .72, .42], np.float32) * (np.exp(-d * d * 7) * 1.0 + .22)[..., None]
        shade = ((np.abs(x - lx) < .05 - (y - .42) * .15) & (y > .38) & (y < .48))[..., None]
        lit = np.where((y < top)[..., None], lit * .12, np.where(pic[..., None], lit * .5, lit))
        lit = np.where(shade, np.array([1.0, .82, .55], np.float32), lit)
        kind = i % 4
        if kind in (0, 2):                                       # curtains: folds, open by different amounts
            op = [.30, 0, .16, 0][kind] + r.uniform(0, .1)
            f = .5 + .5 * np.sin(x * 95 + 2.2 * np.sin(x * 17 + i) + y * 1.3)
            cur = np.abs(x - .5 - r.uniform(-.06, .06)) > op
            cc = np.array([[.52, .49, .44], [.40, .37, .33]][kind // 2], np.float32) * (.45 + .55 * f)[..., None] * (.8 + .2 * y)[..., None]
            c = np.where(cur[..., None], cc, c)
            lit = np.where(cur[..., None], np.array([.85, .62, .38], np.float32) * (.18 + .32 * f)[..., None] * (.5 + .6 * np.exp(-((x - lx) ** 2) * 6))[..., None], lit)
        elif kind == 1:                                          # venetian blinds part way down, a few slats out of true
            dn = r.uniform(.3, .7)
            sl = (y * 46 + .12 * np.sin(np.floor(y * 46) * 3.7) * x) % 1
            on = (y > dn)
            cc = np.array([.56, .55, .52], np.float32) * (.35 + .65 * st(0, .8, sl))[..., None]
            c = np.where((on & (sl > .14))[..., None], cc, c)
            lit = np.where((on & (sl > .14))[..., None], lit * .35 + .05, lit)
        else:                                                    # a roller blind
            dn = r.uniform(.45, .8)
            c = np.where((y > dn)[..., None], np.array([.50, .47, .41], np.float32) * (.9 + .1 * np.sin(x * 9))[..., None], c)
            lit = np.where((y > dn)[..., None], np.array([.55, .38, .20], np.float32) * .8, lit)
        gx, gy = i % 4, i // 4
        img[gy * ch:(gy + 1) * ch, gx * cw:(gx + 1) * cw] = c
        em[gy * ch:(gy + 1) * ch, gx * cw:(gx + 1) * cw] = lit
    img, em = (C._resize(np.concatenate([a, np.ones_like(a[..., :1])], -1), 1024)[..., :3] for a in (img, em))
    save(f'{CACHE}/rs_rooms', img, em, np.full((64, 64), .06, np.float32), ('rs_rooms_Color', 'rs_rooms_Emit', 'rs_rooms_Roughness'))


want = C.args() or ['walk', 'road', 'wear', 'col', 'pale', 'cast', 'rooms']
JOBS = {'walk': walk, 'road': road, 'wear': wear, 'rooms': rooms,
        'col': lambda: wall('rs_col', (.60, .54, .465), .97, .22, 71, .9, .75),
        'pale': lambda: wall('rs_pale', (.66, .62, .555), .8, .18, 81, .7, .55),
        'cast': lambda: wall('rs_cast', (.55, .535, .50), .7, .28, 85, .6, .45)}
for w in want:
    JOBS[w]()

"""White marble floor for the homes: honed slabs 1.2 x .6 m with soft grey clouding, bold broken veins and a little gold, tight joints. One repeat = 2.4 m.
Looked at first: Calacatta / Statuario floors in houses (big slabs, running joints, veins that wander and split, each slab cut from another part of the block).
blender -b --python tools/city/marble_tex.py -- <outdir>"""
import sys, os, numpy as np, bpy
out = sys.argv[-1]; os.makedirs(out, exist_ok=True); N = 2048; rng = np.random.default_rng(12)
k = np.fft.fftfreq(N) * N; KX, KY = np.meshgrid(k[:N // 2 + 1], k); K = np.hypot(KX, KY); K[0, 0] = 1
def field(lo, hi, p, stretch=1.0, ang=0):
    c, s = np.cos(ang), np.sin(ang); a = KX * c + KY * s; b = (-KX * s + KY * c) * stretch; q = np.hypot(a, b); q[0, 0] = 1
    F = np.fft.rfft2(rng.standard_normal((N, N)).astype(np.float32)); F *= (q ** -p) * np.exp(-(q / hi) ** 2) * (q > lo); f = np.fft.irfft2(F, (N, N)); return (f / f.std()).astype(np.float32)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
yy, xx = np.mgrid[0:N, 0:N]
def warp(f, dx, dy): return f[(yy + dy).astype(int) % N, (xx + dx).astype(int) % N]
wx, wy = field(1, 40, 1.9) * 46, field(1, 40, 1.9) * 46; fx, fy = field(8, 300, 1.4) * 5, field(8, 300, 1.4) * 5
def veins(lo, hi, w, keep, ang): 
    f = warp(field(lo, hi, 1.6, 1.7, ang), wx + fx, wy + fy); gy, gx = np.gradient(f); d = np.abs(f) / (np.hypot(gx, gy) + 2e-3)       # pixels from the vein
    th = w * (.35 + 1.1 * sm(-.8, 1.6, field(3, 60, 1.5))); on = sm(keep, keep + .9, field(2, 24, 1.6)); return np.exp(-(d / th) ** 1.3) * on, np.exp(-(d / (th * 7)) ** 1.1) * on
b, bs = veins(1.5, 7, 7.5, -.7, .6); m, ms = veins(3, 16, 2.6, -.2, .75); t, _ = veins(7, 40, 1.1, .1, .5)
cloud = sm(-1.2, 1.9, field(1.5, 26, 1.8)); fine = field(60, 700, .6)
dark = np.clip(.62 * b + .30 * bs + .42 * m + .13 * ms + .24 * t, 0, .86); gold = np.clip((.5 * bs + .5 * m) * sm(.3, 1.5, field(3, 20, 1.6)), 0, 1)
base = np.array([.905, .895, .875], np.float32); grey = np.array([.36, .375, .40], np.float32); au = np.array([.66, .53, .36], np.float32)
C = base[None, None] * (1 - .10 * cloud[..., None] + .010 * fine[..., None]); C = C * (1 - dark[..., None]) + grey * dark[..., None]; C = C * (1 - .34 * gold[..., None]) + au * .34 * gold[..., None]
R = .20 + .10 * dark + .02 * fine; H = -.4 * b
# the slabs: each from somewhere else in the block, some turned round
nx, ny = 2, 4; w, h = N // nx, N // ny; col = np.empty_like(C); rou = np.empty_like(R); hei = np.zeros_like(R)
for j in range(ny):
    for i in range(nx):
        ox, oy = rng.integers(0, N, 2); fl, fu = rng.integers(0, 2, 2); I = (np.arange(w)[::-1 if fl else 1] + ox) % N; J = (np.arange(h)[::-1 if fu else 1] + oy) % N; sh = w // 2 if j % 2 else 0
        X = (np.arange(w) + i * w + sh) % N; Y = np.arange(h) + j * h; g = 1 + rng.uniform(-.035, .02)
        col[np.ix_(Y, X)] = C[np.ix_(J, I)] * g; rou[np.ix_(Y, X)] = R[np.ix_(J, I)]
        ex = np.minimum(np.arange(w), w - 1 - np.arange(w)); ey = np.minimum(np.arange(h), h - 1 - np.arange(h)); e = np.minimum(ex[None], ey[:, None]).astype(np.float32); jt = e < 1.6; q = np.ix_(Y, X)
        cc = col[q]; cc[jt] = (.47, .455, .43); col[q] = cc; rr = rou[q]; rr[jt] = .8; rou[q] = rr; hei[q] = -2.2 * np.exp(-(e / 2.2) ** 2)
gx = np.roll(hei, -1, 1) - np.roll(hei, 1, 1); gy = np.roll(hei, -1, 0) - np.roll(hei, 1, 0); n = np.stack([-gx, gy, np.full_like(gx, 3.)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
def save(name, a):
    if a.ndim == 2: a = np.repeat(a[..., None], 3, -1)
    im = bpy.data.images.new(name, N, N); im.colorspace_settings.name = 'Non-Color'; px = np.ones((N, N, 4), np.float32); px[..., :3] = np.clip(a, 0, 1)[::-1]; im.pixels.foreach_set(px.ravel())
    s = bpy.context.scene.render.image_settings; im.filepath_raw = f'{out}/{name}.png'; im.file_format = 'PNG'; im.save()
save('color', col); save('rough', rou); save('normal', n * .5 + .5); print('saved', out)

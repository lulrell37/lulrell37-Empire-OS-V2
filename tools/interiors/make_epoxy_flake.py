"""A flake-epoxy garage floor (ours, generated): a dark grey resin with broadcast vinyl flakes in charcoal, grey, white and a
little tan, under a glossy clear coat. Writes assets/city/surf/epoxyflake/{color,normal,rough}.jpg (1024 x 512, tiles both ways:
every flake that crosses an edge is drawn again on the other side).
    blender -b --python tools/interiors/make_epoxy_flake.py   (Blender's Python has numpy)"""
import os, numpy as np
import bpy


def save(arr, path):
    """HxWx3 floats 0-1 (row 0 = top) -> JPEG through Blender (no PIL in its Python)."""
    h, w = arr.shape[:2]
    im = bpy.data.images.new(os.path.basename(path), w, h, alpha=False)
    px = np.concatenate([arr[::-1], np.ones((h, w, 1), np.float32)], -1).astype(np.float32).ravel()
    im.pixels.foreach_set(px)
    im.filepath_raw = path; im.file_format = 'JPEG'; im.save()
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'scratch', 'office-look3', 'assets', 'city', 'surf', 'epoxyflake')
W, H = 1024, 512
rng = np.random.default_rng(11)
col = np.zeros((H, W, 3), np.float32) + np.array([0.33, 0.34, 0.355], np.float32)
hgt = np.zeros((H, W), np.float32)
pal = np.array([[.16, .165, .17], [.24, .245, .25], [.44, .45, .46], [.66, .66, .65], [.5, .45, .38]], np.float32)
wts = np.array([.32, .3, .2, .13, .05])
n = 18000
xs, ys = rng.uniform(0, W, n), rng.uniform(0, H, n)
cs = rng.choice(len(pal), n, p=wts)
rs = rng.uniform(1.6, 4.2, n)
ang = rng.uniform(0, np.pi, n)
for x, y, c, r, a in zip(xs, ys, cs, rs, ang):
    # an irregular flake: an ellipse squashed along a random angle, drawn with wrap-around
    R = int(np.ceil(r)) + 1
    gy, gx = np.mgrid[-R:R + 1, -R:R + 1]
    u = (gx * np.cos(a) + gy * np.sin(a)) / r
    v = (-gx * np.sin(a) + gy * np.cos(a)) / (r * .55)
    m = (u * u + v * v) <= 1.0
    yy = (int(y) + gy[m]) % H
    xx = (int(x) + gx[m]) % W
    col[yy, xx] = pal[c] * rng.uniform(.9, 1.1)
    hgt[yy, xx] = .6
# soft cloudiness in the resin
v, u = np.mgrid[0:H, 0:W] / np.array([H, W])[:, None, None]
cloud = sum(np.sin(2 * np.pi * (fx * u + fy * v) + p) for fx, fy, p in [(3, 1, .4), (5, 2, 1.7), (2, 3, 2.9), (7, 4, .9)]) / 8
col *= (1 + cloud[..., None] * .06)
os.makedirs(OUT, exist_ok=True)
save(np.clip(col, 0, 1), os.path.join(OUT, 'color.jpg'))
for _ in range(3):   # soften the flake edges so they don't glitter at a distance
    hgt = (hgt + np.roll(hgt, 1, 0) + np.roll(hgt, -1, 0) + np.roll(hgt, 1, 1) + np.roll(hgt, -1, 1)) / 5
dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * .35
dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * .35
nrm = np.stack([-dx, -dy, np.ones_like(hgt)], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
save(nrm * .5 + .5, os.path.join(OUT, 'normal.jpg'))
rough = np.clip(.32 + .1 * (cloud * .5 + .5) + hgt * .05, 0, 1)
save(np.stack([rough] * 3, -1), os.path.join(OUT, 'rough.jpg'))
print('wrote', os.path.abspath(OUT))

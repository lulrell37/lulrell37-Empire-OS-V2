"""Lays the app's real screen into the filmed frames, adds glow, grade and titles, and cuts the shots together.

  python3 grade.py still <shot> <frame> <out.png>       one frame
  python3 grade.py film <frames folder> <out.mp4> [sound.wav]
"""
import json, math, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
import cv2
import numpy as np
import OpenEXR
from PIL import Image, ImageDraw, ImageFont

cv2.setNumThreads(1)
W, H, FPS = 1080, 1920, 24
WORK = os.environ.get('WORK', '/tmp/work'); FRAMES = os.environ.get('FRAMES', WORK + '/frames')
CUT = [('hook', 60), ('build', 132), ('arrows', 84), ('ai', 84), ('translate', 72), ('emoji', 60), ('pen', 96), ('layouts', 108), ('clip', 30), ('settings', 30), ('final', 108)]
SHUTTER = .4
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(np.float32)
LIN = lin(np.arange(256) / 255.)


# ---- the screen ----
def lit(shot, f):
    """How far the screen is turned up."""
    if shot == 'build': u = f - 96; return 0 if u < 0 else [.25, .6, .15, .75, .5, .85, .95, 1][min(u, 7)]
    return 1


@lru_cache(4)
def picture(p): return LIN[cv2.imread(p)[:, :, ::-1]]


@lru_cache(16)
def track(shot): return json.load(open(f'{FRAMES}/{shot}/cam.json'))


def pose(shot, f):
    t = track(shot); i = min(max(f + 1, 0), len(t) - 1.001); a, b, w = t[int(i)], t[int(i) + 1], i - int(i)
    m = lambda k: np.array(a[k]) * (1 - w) + np.array(b[k]) * w
    q = m('q'); q /= np.linalg.norm(q); return m('p'), q, float(m('lens')), float(m('focus')), float(m('a'))


def rot(q):
    w, x, y, z = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])


def plane(shot, f):
    """Screen pixels -> frame pixels, and 1/depth over the frame (on a plane it is linear across the picture)."""
    p, q, lens, focus, a = pose(shot, f); R = rot(q); F = W * lens / 24
    c = np.array([[0, 0], [1440, 0], [1440, 3120], [0, 3120]], float); P = np.stack([(c[:, 0] - 720) / 200, (1560 - c[:, 1]) / 200, np.zeros(4)], 1)
    # x = K [R^T (P - p)]: as a matrix straight from screen pixels, so corners behind the camera do no harm
    A = np.array([[1 / 200, 0, -3.6], [0, -1 / 200, 7.8], [0, 0, 0]]); A[:, 2] -= p
    C = R.T @ A; K = np.array([[F, 0, -W / 2], [0, -F, -H / 2], [0, 0, -1]]); M = K @ C
    inv = np.linalg.inv(M); n = -C[2] @ inv                 # depth d of the pixel (u,v): [x y 1] = s * inv @ [u v 1], d = s * n.[u v 1], s = 1 / inv[2].[u v 1]
    return M, inv[2] / 1.0, n, focus, a * F


def disc(r):
    k = int(math.ceil(r)); y, x = np.mgrid[-k:k + 1, -k:k + 1]; d = np.clip(r + .5 - np.hypot(x, y), 0, 1).astype(np.float32); return d / d.sum()


KERN = [0, 1.2, 2.4, 4.8, 9.6, 19.2]
DISC = {r: disc(r) for r in KERN if r}


@lru_cache(16)
def shown(shot): return json.load(open(f'{WORK}/screens/{shot}.json'))


@lru_cache(1)
def events(): return json.load(open(WORK + '/screens/events.json'))


def pulse(src, shot, f):
    """A soft ring where the finger lands on a button, so it is clear what was tapped."""
    for at, kind, x, y in events().get(shot, []):
        pics = shown(shot); end = next((q for q in range(at, at + 11) if q < len(pics) and pics[q] != pics[at]), at + 11) if kind == 'tap' else at + 11      # gone the moment the screen answers
        u = (f - at + 1) / (end - at + 1)
        if kind in ('tap', 'pop', 'arrow') and 0 < u < 1:
            r = 46 + 92 * (1 - (1 - u) ** 3); q = int(r) + 8; x0, y0 = max(0, x - q), max(0, y - q); src = src.copy(); s = src[y0:y + q, x0:x + q]; v, h = np.mgrid[y0:y0 + s.shape[0], x0:x0 + s.shape[1]]; d = np.hypot(h - x, v - y)
            a = (np.clip(r - d, 0, 1) * .05 + np.clip(1 - np.abs(d - r + 5) / 5, 0, 1) * .55) * (1 - u) ** 1.5; s += (1 - s) * a[:, :, None].astype(np.float32)
    return src


def screen(shot, f, pic):
    """The app's picture as this camera sees it: perspective, movement during the shutter, focus."""
    src = pulse(picture(pic), shot, f); acc = 0; G = np.array([[2, 0, .5], [0, 2, .5], [0, 0, 1.]])
    a, b = plane(shot, f - SHUTTER / 2)[0], plane(shot, f + SHUTTER / 2)[0]
    c = np.array([[0, 1440, 1440, 0], [1500, 1500, 3120, 3120], [1] * 4], float); pa, pb = a @ c, b @ c; move = np.abs(pa[:2] / pa[2] - pb[:2] / pb[2]).max()
    n = int(np.clip(math.ceil(move / 1.5), 1, 9))
    for i in range(n):
        M = plane(shot, f + SHUTTER * ((i + .5) / n - .5))[0]
        big = cv2.warpPerspective(src, G @ M, (2 * W, 2 * H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); acc = acc + cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA)
    img = acc / n
    _, s, d, focus, ap = plane(shot, f); v, u = np.mgrid[0:H, 0:W].astype(np.float32)
    inv = (s[0] * u + s[1] * v + s[2]) / (d[0] * u + d[1] * v + d[2]); r = np.abs(ap * (1 / focus - inv)).astype(np.float32)
    if r.max() < .5: return img
    lev = [img] + [cv2.filter2D(img, -1, DISC[k], borderType=cv2.BORDER_REPLICATE) if r.max() > KERN[i] else img for i, k in enumerate(KERN[1:])]
    res = np.zeros_like(img); x = np.interp(r, KERN, range(len(KERN)))
    for i, l in enumerate(lev): res += l * np.clip(1 - np.abs(x - i), 0, 1)[:, :, None].astype(np.float32)
    return res


def filmed(shot, f):
    """The rendered frame: light, and how much of each pixel is phone screen."""
    ch = OpenEXR.File(f'{FRAMES}/{shot}/{f:04d}.exr').channels(); g = {k: v.pixels for k, v in ch.items()}
    k = [k for k in g if 'Combined' in k][0]; m = [k for k in g if 'scr' in k][0]; a, m = g[k][:, :, :3].astype(np.float32), g[m].astype(np.float32)
    m = m[:, :, 0] if m.ndim == 3 else m
    e = cv2.dilate(((m > .03) & (m < .97)).astype(np.float32), np.ones((5, 5))); e = cv2.GaussianBlur(e, (0, 0), 1.5)[:, :]; m = m + (cv2.GaussianBlur(cv2.medianBlur(m, 5), (0, 0), 2.0) - m) * e      # few samples make a blurred edge speckle
    return np.maximum(cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC), 0), np.clip(cv2.resize(m, (W, H), interpolation=cv2.INTER_CUBIC), 0, 1)


# ---- titles ----
FONT = WORK + '/fonts/'
WHITE, GOLD, SOFT = (246, 242, 234), (236, 200, 132), (214, 205, 188)


@lru_cache(64)
def font(name, size, wght, wdth=100):
    p = [x for x in os.listdir(FONT) if x.startswith(name)][0]; t = ImageFont.truetype(FONT + p, size)
    ax = t.get_variation_axes(); t.set_variation_by_axes([wght if 'eight' in str(a['name']) else wdth if 'idth' in str(a['name']) else min(max(size, a['minimum']), a['maximum']) for a in ax]); return t


def fit(text, size, wght, wdth, track_, room):
    while size > 20:
        t = font('Archivo', size, wght, wdth); w = sum(t.getlength(c) for c in text) + track_ * size * (len(text) - 1)
        if w <= room: return size, w
        size -= 2


def line(size, text, wght, wdth, track_, color):
    t = font('Archivo', size, wght, wdth); xs, x = [], 0
    for c in text: xs.append(x); x += t.getlength(c) + track_ * size
    im = Image.new('L', (int(x) + 40, int(size * 1.5))); d = ImageDraw.Draw(im)
    for c, q in zip(text, xs): d.text((q + 10, size * .15), c, font=t, fill=255)
    return np.asarray(im, np.float32) / 255, np.array(color, np.float32) / 255


line = lru_cache(256)(line)
def quint(u): u = min(max(u, 0), 1); return 1 - (1 - u) ** 5


def put(img, text, x, y, f, t0, t1, size, wght=800, wdth=112, tr=.01, color=WHITE, align='l'):
    """One line of type: rises out of its own baseline, holds, and goes. x, y = left (or middle) and top."""
    if f < t0 or f >= t1: return
    a, c = line(size, text, wght, wdth, tr, color); h, w = a.shape; u = quint((f - t0) / 11); gone = min(1, (t1 - f) / 4)
    m = np.float32([[1, 0, 0], [0, 1, (1 - u) * size * 1.12]]); a = cv2.warpAffine(a, m, (w, h)); a = a * np.clip((h * .93 - np.arange(h)) / 6, 0, 1)[:, None] * min(1, u * 1.3) * gone
    x = int(round(x - (w - 40 + 20) / 2 if align == 'c' else x - 10)); y = int(round(y)); x0, y0 = max(0, x), max(0, y); a = a[y0 - y:, x0 - x:][:H - y0, :W - x0]
    s = img[y0:y0 + a.shape[0], x0:x0 + a.shape[1]]; s += (c - s) * a[:, :, None]


RAMP = np.arange(H, dtype=np.float32)


def shade(img, amount, y0=555, y1=690):
    """Room for the title: the top of the frame falls out of focus and into the dark."""
    if amount <= 0: return
    g = np.clip((y1 - RAMP) / (y1 - y0), 0, 1); g = (g * g * (3 - 2 * g))[:, None, None]; lo = cv2.GaussianBlur(cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), 5.5)
    soft = cv2.resize(lo, (W, H), interpolation=cv2.INTER_LINEAR); k = min(1, amount * 1.4) * g; img += (soft - img) * k; img *= 1 - amount * g


def bar(img, x, y, w, f, t0, t1):
    if t0 <= f < t1: q = int(w * quint((f - t0) / 12)); g = min(1, (t1 - f) / 4); s = img[y:y + 5, x:x + q]; s += (np.array(GOLD, np.float32) / 255 - s) * g


LABEL = dict(arrows=('ARROW KEYS', 'Go straight to the typo.'), ai=('AI BUILT IN', 'It fixes what you typed.'), translate=('TRANSLATE', 'As you type.'), emoji=('EVERY EMOJI', 'Search it. Drop it.'),
             pen=('PEN TO TEXT', 'Write it. It types.'), layouts=('SPLIT. FLOAT.', 'Put it where you want it.'), clip=('CLIPBOARD', 'Copy once. Paste anytime.'), settings=('SETTINGS', 'Set it your way.'))


def titles(img, shot, f, n):
    if shot in LABEL:
        a, b = LABEL[shot]; s, w = fit(a, 118, 850, 118, .0, 900); shade(img, .90 * quint((f + 8) / 12)); t = 2 if n > 40 else 1
        bar(img, 90, 286, 96, f, t, n + 9); put(img, a, 88, 306, f, t, n + 9, s, 850, 118, 0); put(img, b, 90, 306 + s * 1.22, f, t + 4, n + 9, 46, 500, 104, .005, SOFT)
    if shot == 'hook':
        shade(img, .55); s, _ = fit('ARROW KEYS.', 140, 880, 122, 0, 900); put(img, 'I NEEDED', 88, 300, f, -7, n + 9, 74, 600, 112, .02, SOFT); put(img, 'ARROW KEYS.', 86, 384, f, 1, n + 9, s, 880, 122, 0, GOLD)
    if shot == 'build':
        shade(img, .6 * min(1, (100 - f) / 10) if f < 100 else 0); s, _ = fit('MY OWN KEYBOARD.', 140, 880, 122, 0, 904)
        put(img, 'SO I BUILT', 88, 300, f, 6, 98, 74, 600, 112, .02, SOFT); put(img, 'MY OWN KEYBOARD.', 86, 390, f, 14, 98, s, 880, 122, 0, WHITE)
    if shot == 'final':
        g = quint((f - 44) / 20) if f > 44 else 0; shade(img, .5 * g, 520, 860); s, _ = fit('ARROW KEYBOARD', 150, 880, 122, 0, 920)
        put(img, 'ARROW KEYBOARD', W / 2, 296, f, 48, 999, s, 880, 122, 0, WHITE, 'c'); put(img, 'BUILT FROM SCRATCH', W / 2, 296 + s * 1.3, f, 56, 999, 40, 600, 112, .22, GOLD, 'c')


# ---- the look ----
VY, VX = np.mgrid[0:H, 0:W].astype(np.float32); VIG = 1 - .34 * np.clip(np.hypot((VX - W / 2) / W * .95, (VY - H / 2) / H) * 1.45, 0, 1.2) ** 2.4


def look(a, up=1.):
    a = a * 1.12 * up
    lo = cv2.resize(a, (W // 4, H // 4), interpolation=cv2.INTER_AREA); br = lo * np.clip((lo.max(2, keepdims=True) - .42) / .6, 0, 1); glow = 0
    for s, k in ((3, .06), (10, .07), (30, .08)): glow = glow + cv2.GaussianBlur(br, (0, 0), s) * k
    a = a + cv2.resize(glow, (W, H), interpolation=cv2.INTER_LINEAR) * np.array([1.05, .96, .82], np.float32)
    a = a * VIG[:, :, None]
    a = np.where(a > .7, .7 + .3 * (1 - np.exp(-(a - .7) / .3)), a)                # bright light rolls off instead of clipping
    a = np.clip(a, 0, 1); a = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
    y = a.mean(2, keepdims=True); a = a + (np.array([1.02, 1.0, .965], np.float32) - 1) * y * (1 - y) * 1.2                                       # a touch of warmth in the middle
    return a.astype(np.float32)


def frame(shot, f):
    a, m = filmed(shot, f); pics = f'{WORK}/screens/{shot}.json'; k = lit(shot, f)
    if m.max() > .01 and k:
        q = json.load(open(pics)); pic = q[min(f, len(q) - 1)]
        if shot == 'final': a = a * (1 - m[:, :, None] * .7 * min(1, max(0, (f - 30) / 30)))       # the end card's glass is clean
        a = a + screen(shot, f, pic) * m[:, :, None] * k
    up = 1.4 - .4 * min(1, max(0, (f - 60) / 36)) if shot == 'build' else 1.
    a = look(a, up); titles(a, shot, f, dict(CUT)[shot])
    rnd = np.random.default_rng(f * 31 + [c[0] for c in CUT].index(shot) * 7919); g = rnd.normal(0, 1, (H // 2, W // 2)).astype(np.float32); g = cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR)
    a = a + (g * .008 + rnd.normal(0, .005, (H, W)).astype(np.float32))[:, :, None] * (1 - .5 * a)
    return (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)


def job(x):
    shot, f = x; p = f'{WORK}/graded/{shot}_{f:04d}.png'
    if os.environ.get('KEEP') and os.path.exists(p): return p              # already graded: only what is missing
    cv2.imwrite(p, frame(shot, f)[:, :, ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 1]); return p


if __name__ == '__main__':
    if sys.argv[1] == 'still': cv2.imwrite(sys.argv[4], frame(sys.argv[2], int(sys.argv[3]))[:, :, ::-1])
    if sys.argv[1] == 'film':
        FRAMES = sys.argv[2]; os.makedirs(WORK + '/graded', exist_ok=True); every = [(s, f) for s, n in CUT for f in range(n)]
        with ProcessPoolExecutor(4) as ex: names = list(ex.map(job, every, chunksize=6))
        open(WORK + '/list.txt', 'w').write(''.join(f"file '{p}'\nduration {1 / FPS}\n" for p in names))
        snd = sys.argv[4:5]
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-r', str(FPS), '-i', WORK + '/list.txt', *(['-i', snd[0]] if snd else []), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'slow',
                        '-crf', '17', '-maxrate', '14M', '-bufsize', '28M', '-g', '48', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', *(['-c:a', 'aac', '-b:a', '320k', '-ar', '48000'] if snd else []), '-movflags', '+faststart', '-shortest', sys.argv[3]], check=True)

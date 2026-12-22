"""S.T.E.P.H.A.N.I.E.'s robots as real people-sized bodies: every part rides one bone of the shared 65-bone skeleton, so they walk, talk, carry and sit with the
same clips as everybody else.     .tools/blender.sh -b -t 3 --python tools/characters/build_robots.py -- servo pinky [render]
  servo : the base robot. Retro housekeeper: brushed silver, one big round eye on a barrel, an antenna, ball shoulders, bell forearms, a light in its waist, boot shins.
  pinky : Stephanie's own pink robot (owner, 2026-12-22: "the one with a single screen on the face and 2 spiked ears"): pointed helmet with a fin each side, one dark
          screen, a pale stripe down the chest, a silver waist, black hips, big flared thighs, knee cuffs, heeled boots.
Meshes come out as legs / torso / arms / head so the workstation can show one half built. Materials rb_shell and rb_accent are recoloured in the game."""
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interiors'))
import bpy
import numpy as np
from mathutils import Vector
import university2 as V
from university2 import D, C, Lz, rb, at, flat, glow, RX, RY, RZ, TAU, tube, loft, pbr, rod, turned, letters

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'models', 'characters')
met = lambda n, c, r, m=0.9, nr=0.18: (lambda: pbr('rb_' + n, asset='Metal049A', tint=c, mix=0.9, rough=r, metal=m, normal=nr, size=512))
D.MAKE.update({
    'shell': met('shell', (0.86, 0.85, 0.90), 0.36, 0.75), 'pink': lambda: flat('rb_shell', (0.72, 0.028, 0.20), 0.2, metal=0.3, coat=1.0),
    'pinkd': lambda: flat('rb_shelldark', (0.42, 0.03, 0.15), 0.3, metal=0.4), 'pale': met('accent', (0.80, 0.79, 0.80), 0.3, 0.7), 'silver': met('silver', (0.72, 0.72, 0.75), 0.24, 1.0),
    'dark': lambda: flat('rb_dark', (0.022, 0.022, 0.026), 0.38, metal=0.5), 'seam': lambda: flat('rb_seam', (0.05, 0.05, 0.06), 0.6), 'rub': lambda: flat('rb_rubber', (0.018, 0.018, 0.02), 0.8),
    'chr': lambda: flat('rb_chrome', (0.82, 0.82, 0.85), 0.1, metal=1.0), 'iris': lambda: glow('rb_eye', (0.10, 0.42, 0.75), (0.12, 0.5, 1.0), 1.5), 'pup': lambda: flat('rb_pupil', (0.004, 0.005, 0.01), 0.05, coat=1.0),
    'core': lambda: glow('rb_core', (0.35, 1.0, 0.72), (0.2, 1.0, 0.6), 2.4), 'lamp': lambda: glow('rb_lamp', (0.9, 1.0, 0.96), (0.8, 1.0, 0.95), 1.4), 'scr': lambda: flat('rb_screen', (0.006, 0.006, 0.010), 0.04, coat=1.0),
    'face': lambda: glow('rb_face', (1.0, 0.45, 0.70), (1.0, 0.35, 0.62), 2.2)})
se = lambda a, b, z, cx=0.0, cy=0.0, n=2.4, k=44: C.superellipse(a, b, n, k, cx, cy, z)
lerp = lambda a, b, t: a + (b - a) * t


class Shell:
    """a body of stacked rings, and things that lie on its skin (panels, seams, screens)"""
    def __init__(s, rows, n=2.4):
        s.r, s.n = np.array(rows, float), n     # z, a, b, cy
    def ring(s, z):
        return [float(np.interp(z, s.r[:, 0], s.r[:, i])) for i in (1, 2, 3)]
    def solid(s, M, m, sub=5, k=48):
        t = np.arange(len(s.r))
        T = np.linspace(0, len(s.r) - 1, (len(s.r) - 1) * sub + 1)
        # a smooth curve through the rows (monotone between them), so no ring shows as a crease
        d = np.gradient(s.r, axis=0)
        q = []
        for v in T:
            i = min(int(v), len(t) - 2)
            u = v - i
            q.append((2 * u ** 3 - 3 * u ** 2 + 1) * s.r[i] + (u ** 3 - 2 * u ** 2 + u) * d[i] * 0.8 + (3 * u ** 2 - 2 * u ** 3) * s.r[i + 1] + (u ** 3 - u ** 2) * d[i + 1] * 0.8)
        q = np.array(q)
        q[:, 1:3] = np.maximum(q[:, 1:3], 0.0015)
        s.r = q[np.argsort(q[:, 0], kind='stable')]
        return loft('sh', [se(a, b, z, 0, cy, s.n, k) for z, a, b, cy in q], M[m], cap_start=True, cap_end=True, uv=0.5)
    def pt(s, deg, z, off=0.0):
        a, b, cy = s.ring(z)
        c, w = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        f = lambda v: math.copysign(abs(v) ** (2 / s.n), v)
        return np.array(((a + off) * f(c), cy + (b + off) * f(w), z))
    def patch(s, M, m, d0, d1, z0, z1, off=0.003, r=6.0, bev=0.002, top=None):
        """a panel with rounded corners bent over the skin; top(u) lets its upper edge vary"""
        o, k = [], 56
        def P(q, a, h):
            c, w = math.cos(a), math.sin(a)
            u = q * math.copysign(abs(c) ** (2 / r), c)
            v = q * math.copysign(abs(w) ** (2 / r), w)
            return s.pt(lerp(d0, d1, (u + 1) / 2), lerp(z0, z1 if top is None else top(u), (v + 1) / 2), h)
        rg = [[P(1, TAU * j / k, -0.004) for j in range(k)], [P(1, TAU * j / k, off - bev) for j in range(k)], [P(1 - bev / 0.03, TAU * j / k, off) for j in range(k)]]
        rg += [[P(q, TAU * j / k, off) for j in range(k)] for q in (0.7, 0.4, 0.12)]
        return loft('pt', rg, M[m], cap_end=True, uv=0.5)
    def seam(s, M, pts, r=0.0011, m='seam'):
        return tube('sm', [tuple(s.pt(d, z, 0.0002)) for d, z in pts], radius=r, mat=M[m], res=2, bevel_res=1)
    def hoop(s, M, z, r=0.0011, d0=0, d1=360, m='seam'):
        return s.seam(M, [(d, z) for d in np.linspace(d0, d1, 41)], r, m)


def ball(M, m, r, loc, n=26, sq=1.0):
    return turned(M, m, [(0, -r * sq)] + [(r * math.cos(a), r * sq * math.sin(a)) for a in [math.pi * (k / 12 - 0.5) for k in range(1, 12)]] + [(0, r * sq)], loc, None, n)


def along_x(M, m, prof, x, y, z, s=1, n=32):
    """a turned part lying along the arm; prof = (radius, distance outward)"""
    return at(turned(M, m, [(r, d) for r, d in prof], (0, 0, 0), None, n), (x, y, z), RY(90 * s))


class Bot:
    def __init__(s, arm):
        s.M, s.P, s.arm = Lz(), [], arm
        mw = arm.matrix_world
        s.h = {b.name: np.array(mw @ b.head_local) for b in arm.data.bones}
    def add(s, bone, group, *objs):
        for o in objs:
            for q in (o if isinstance(o, (list, tuple)) else [o]):
                s.P.append((bone, group, q))
    def hand(s, sd, m, joint, fat=1.0):
        M, e = s.M, 'l' if sd > 0 else 'r'
        h = lambda n: s.h[f'{n}_{e}']
        w = h('hand')
        s.add('hand_' + e, 'arms', ball(M, joint, 0.021 * fat, tuple(w), 20))
        kn = [h(f + '_01') for f in ('index', 'middle', 'ring', 'pinky')]
        # the palm: a plate that widens to the knuckles, dark joints between it and each finger
        rg = []
        for t, wd, th in ((0.0, 0.017, 0.014), (0.18, 0.024, 0.016), (0.55, 0.036, 0.0155), (0.9, 0.040, 0.013), (1.0, 0.038, 0.009)):
            c = w + (np.mean(kn, 0) - w) * t
            rg.append([(c[0], c[1] + wd * fat * q[0], c[2] + th * fat * q[1]) for q in [(math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)), math.sin(a)) for a in [TAU * k / 24 for k in range(24)]]])
        s.add('hand_' + e, 'arms', loft('palm', rg, M[m], cap_start=True, cap_end=True, uv=0.5))
        for f, r in (('index', 0.0088), ('middle', 0.0092), ('ring', 0.0088), ('pinky', 0.0076), ('thumb', 0.0102)):
            p = [h(f'{f}_0{k}') for k in (1, 2, 3)]
            p.append(p[2] + (p[2] - p[1]) * 0.95)
            r *= fat
            for k in range(3):
                a, b = p[k], p[k + 1]
                q = lambda t: tuple(a + (b - a) * t)
                bn = f'{f}_0{k + 1}_{e}'
                s.add(bn, 'arms', ball(M, joint, r * (0.98 - k * 0.05), tuple(a), 12), rod(M, m, [q(0.12), q(0.2), q(0.5), q(0.82), q(0.96 if k < 2 else 1.06)], [r * 0.7, r * (1 - k * 0.06), r * (0.93 - k * 0.08), r * (0.9 - k * 0.08), r * (0.62 if k < 2 else 0.35)], 12))


# ================================================================ the base robot
def servo(b):
    M, H = b.M, b.h
    # ---- the head: a long, softly boxed shell on a thin neck; the eye barrel, the jaw plate, listening discs, the antenna
    b.add('neck_01', 'head', turned(M, 'dark', [(0, 1.45), (0.026, 1.45), (0.019, 1.468)] + [(0.0165 + 0.0035 * (k % 2), 1.474 + k * 0.0052) for k in range(14)] + [(0.024, 1.552), (0, 1.556)], (0, 0.032, 0), None, 26))
    hd = Shell([(1.548, 0.034, 0.045, 0.012), (1.553, 0.046, 0.062, 0.010), (1.585, 0.058, 0.086, 0.006), (1.64, 0.066, 0.104, 0.006), (1.70, 0.070, 0.112, 0.012), (1.75, 0.066, 0.106, 0.020), (1.785, 0.052, 0.086, 0.028), (1.80, 0.030, 0.054, 0.034), (1.803, 0.008, 0.016, 0.036)], 3.4)
    b.add('Head', 'head', hd.solid(M, 'shell', 5, 56), hd.patch(M, 'silver', 238, 302, 1.558, 1.612, 0.007, 7), hd.seam(M, [(d, 1.622) for d in np.linspace(196, 344, 30)], 0.0018), [hd.patch(M, 'dark', 254, 286, 1.572 + k * 0.011, 1.577 + k * 0.011, 0.0085, 9) for k in range(3)],
          hd.patch(M, 'shell', 250, 290, 1.752, 1.798, 0.005, 5), hd.patch(M, 'silver', 62, 118, 1.62, 1.74, 0.004, 5), [hd.patch(M, 'dark', 74, 106, 1.645 + k * 0.022, 1.653 + k * 0.022, 0.0055, 9) for k in range(4)])
    for s in (-1, 1):
        x = s * 0.066
        b.add('Head', 'head', along_x(M, 'silver', [(0, 0), (0.040, 0), (0.040, 0.006), (0.036, 0.010), (0.030, 0.010), (0.028, 0.007), (0.021, 0.007), (0.019, 0.013), (0, 0.016)], x, 0.026, 1.682, s, 36), along_x(M, 'dark', [(0, 0), (0.028, 0), (0.028, 0.0085), (0, 0.0085)], x, 0.026, 1.682, s, 30))
    ey, ez = -0.098, 1.702
    face = lambda m, prof, n=40: turned(M, m, prof, (0, ey, ez), RX(90), n)
    b.add('Head', 'head', face('shell', [(0, 0), (0.050, 0), (0.050, 0.012), (0.046, 0.018), (0.043, 0.020), (0.043, 0.052), (0.046, 0.056), (0.046, 0.066), (0.0405, 0.070), (0.0385, 0.062), (0, 0.060)]),
          face('dark', [(0.0440, 0.026), (0.0445, 0.026), (0.0445, 0.031), (0.0440, 0.031)]), face('chr', [(0.0385, 0.060), (0.0395, 0.067), (0.036, 0.069), (0.034, 0.063)]),
          face('iris', [(0, 0.0615), (0.034, 0.0615), (0.030, 0.0655), (0, 0.0665)]), [at(rb(M, 'scr', (0.0009, 0.012, 0.0006), (0, 0.022, 0), 0.0002), (0, ey - 0.0668, ez), RX(90)) for _ in range(0)],
          face('pup', [(0, 0.066), (0.0145, 0.0664), (0.012, 0.070), (0, 0.0718)]), turned(M, 'lamp', [(0, 0), (0.0042, 0), (0, 0.0015)], (0.011, ey - 0.0705, ez + 0.013), RX(90), 14))
    # the lid over the eye, that says surprised or tired with nothing else on the face
    rg = [[((0.052 - 0.002 * abs(t - 0.5)) * r * math.cos(a), ey - 0.030 - 0.038 * t, ez + (0.052 - 0.002 * abs(t - 0.5)) * r * math.sin(a)) for r, a in [(1, math.radians(d)) for d in np.linspace(18, 162, 22)] + [(0.94, math.radians(d)) for d in np.linspace(162, 18, 22)]] for t in (0, 0.03, 0.5, 0.97, 1)]
    b.add('Head', 'head', loft('lid', rg, M['silver'], cap_start=True, cap_end=True), [along_x(M, 'dark', [(0, 0), (0.007, 0), (0.007, 0.004), (0, 0.005)], s * 0.049, ey - 0.045, ez + 0.012, s, 16) for s in (-1, 1)])
    b.add('Head', 'head', turned(M, 'dark', [(0, 0), (0.021, 0), (0.019, 0.010), (0.011, 0.018), (0, 0.020)], (0, 0.055, 1.79), RX(-16), 26), rod(M, 'chr', [(0, 0.058, 1.80), (0, 0.076, 1.872), (0, 0.092, 1.945)], [0.0034, 0.0028, 0.0022], 12), ball(M, 'dark', 0.0105, (0, 0.093, 1.95), 20))
    # ---- the chest: a bell, wide at the shoulders; the door in front, the pack behind, the light under it
    ch = Shell([(1.212, 0.050, 0.046, 0.026), (1.216, 0.083, 0.072, 0.026), (1.235, 0.094, 0.082, 0.026), (1.29, 0.112, 0.096, 0.026), (1.35, 0.128, 0.106, 0.026), (1.40, 0.132, 0.104, 0.028), (1.435, 0.116, 0.088, 0.030), (1.452, 0.082, 0.062, 0.032), (1.458, 0.034, 0.030, 0.032)], 3.2)
    b.add('spine_03', 'torso', ch.solid(M, 'shell', 5, 56), ch.patch(M, 'shell', 238, 302, 1.268, 1.392, 0.0045, 6), ch.hoop(M, 1.236, 0.0016), [ch.patch(M, 'dark', 262 + k * 9, 268 + k * 9, 1.352, 1.376, 0.0056, 7) for k in range(2)], [ch.patch(M, 'silver', 246 + k * 46, 252 + k * 46, 1.302, 1.334, 0.0065, 6) for k in range(2)],
          ch.patch(M, 'shell', 52, 128, 1.262, 1.418, 0.014, 5), [ch.patch(M, 'dark', 66, 114, 1.292 + k * 0.021, 1.300 + k * 0.021, 0.0155, 9) for k in range(5)], turned(M, 'silver', [(0.022, 1.448), (0.040, 1.448), (0.042, 1.458), (0.036, 1.466), (0.024, 1.466)], (0, 0.032, 0), None, 36),
          turned(M, 'chr', [(0, 1.186), (0.040, 1.186), (0.052, 1.194), (0.064, 1.212), (0.05, 1.216), (0, 1.216)], (0, 0.026, 0), None, 40), at(letters('S', 0.03, M['chr'], (0, 0, 0), depth=0.0014, bevel=0.0003), tuple(ch.pt(270, 1.30, 0.0062)), RX(-9)))
    b.add('spine_02', 'torso', ball(M, 'core', 0.041, (0, 0.028, 1.143), 32), [rod(M, 'chr', [(s * 0.052, 0.062, 1.088), (s * 0.058, 0.072, 1.143), (s * 0.054, 0.062, 1.198)], [0.0045, 0.0045, 0.0045], 10) for s in (-1, 1)])
    b.add('spine_01', 'torso', turned(M, 'chr', [(0, 1.070), (0.06, 1.070), (0.064, 1.078), (0.052, 1.094), (0.040, 1.102), (0, 1.098)], (0, 0.030, 0), None, 40))
    hp = Shell([(0.838, 0.018, 0.020, 0.044), (0.846, 0.050, 0.050, 0.044), (0.885, 0.078, 0.076, 0.044), (0.94, 0.094, 0.090, 0.043), (1.00, 0.101, 0.092, 0.038), (1.045, 0.092, 0.080, 0.033), (1.068, 0.066, 0.058, 0.031), (1.074, 0.03, 0.028, 0.030)], 2.7)
    b.add('pelvis', 'torso', hp.solid(M, 'shell', 5, 52), hp.hoop(M, 1.026, 0.0018), hp.patch(M, 'silver', 246, 294, 0.915, 1.008, 0.0045, 5), hp.hoop(M, 0.90, 0.0014))
    for s in (-1, 1):
        e = 'l' if s > 0 else 'r'
        # ---- the arm: ball, slim rod, then the big bell over the forearm, the hand coming out of its dark mouth
        sh, el, wr = H['upperarm_' + e], H['lowerarm_' + e], H['hand_' + e]
        b.add('upperarm_' + e, 'arms', ball(M, 'shell', 0.055, tuple(sh), 34), along_x(M, 'dark', [(0.0245, 0.048), (0.030, 0.0475), (0.030, 0.056), (0.0235, 0.060), (0, 0.060)], *sh, s, 28), [at(turned(M, 'dark', [(0, 0), (0.021, 0), (0.021, 0.004), (0.016, 0.006), (0, 0.006)], (0, 0, 0), None, 26), (sh[0], sh[1] - 0.051, sh[2]), RX(90))],
              along_x(M, 'shell', [(0, 0.05), (0.022, 0.05), (0.0235, 0.07), (0.0225, 0.14), (0.020, 0.205), (0.022, 0.214), (0, 0.214)], *sh, s, 28), along_x(M, 'seam', [(0.0236, 0.118), (0.0242, 0.119), (0.0240, 0.122), (0.0234, 0.123)], *sh, s, 28))
        b.add('lowerarm_' + e, 'arms', ball(M, 'dark', 0.030, tuple(el), 22))
        rg = []
        L = wr[0] - el[0]
        for d, r, dz in ((-0.066, 0.003, -0.030), (-0.062, 0.011, -0.029), (-0.040, 0.030, -0.024), (-0.005, 0.050, -0.016), (0.045, 0.066, -0.008), (0.10, 0.074, -0.003), (0.15, 0.074, 0), (0.19, 0.068, 0), (0.206, 0.063, 0), (0.210, 0.058, 0), (0.206, 0.053, 0), (0.17, 0.047, 0), (0.10, 0.03, 0)):
            rg.append([(el[0] + s * d, el[1] + r * 0.86 * math.cos(a), el[2] + dz + r * math.sin(a)) for a in [TAU * k / 44 for k in range(44)]])
        b.add('lowerarm_' + e, 'arms', loft('bell', rg[:10], M['shell'], cap_start=True, uv=0.5), loft('mouth', rg[9:], M['dark'], cap_end=True), tube('rim', rg[8][::2] + [rg[8][0]], radius=0.0022, mat=M['silver'], res=2, bevel_res=2),
              tube('sm', [(q[0], q[1], q[2]) for q in rg[4][::2] + [rg[4][0]]], radius=0.0014, mat=M['seam'], res=2, bevel_res=1), along_x(M, 'dark', [(0, 0.10), (0.019, 0.10), (0.017, 0.235), (0, 0.24)], *el, s, 20))
        b.hand(s, 'dark', 'dark', 1.05)
        # ---- the leg: ball hip, slim thigh, a boot shin with a small lamp on it, a round shoe
        th, kn, an = H['thigh_' + e], H['calf_' + e], H['foot_' + e]
        v = lambda t: tuple(th + (kn - th) * t)
        b.add('thigh_' + e, 'legs', ball(M, 'shell', 0.052, tuple(th), 30), at(turned(M, 'dark', [(0, 0), (0.021, 0), (0.019, 0.005), (0, 0.006)], (0, 0, 0), None, 24), (th[0] + s * 0.048, th[1], th[2]), RY(90 * s)), rod(M, 'shell', [v(0.09), v(0.13), v(0.4), v(0.7), v(0.92), v(0.95)], [0.034, 0.040, 0.037, 0.031, 0.029, 0.02], 28))
        b.add('calf_' + e, 'legs', ball(M, 'dark', 0.035, tuple(kn), 24), turned(M, 'shell', [(0.026, 0.516), (0.044, 0.520), (0.053, 0.505), (0.060, 0.47), (0.063, 0.40), (0.066, 0.30), (0.073, 0.20), (0.082, 0.125), (0.085, 0.104), (0.083, 0.098), (0.077, 0.098), (0.070, 0.13)], (an[0], 0.045, 0), None, 48),
              turned(M, 'silver', [(0.0535, 0.503), (0.056, 0.507), (0.055, 0.514), (0.050, 0.517)], (an[0], 0.045, 0), None, 48), [turned(M, 'seam', [(r, z), (r + 0.0014, z + 0.001), (r, z + 0.003)], (an[0], 0.045, 0), None, 48) for r, z in ((0.0632, 0.385), (0.0792, 0.148))],
              turned(M, 'silver', [(0, 0), (0.020, 0), (0.020, 0.006), (0.015, 0.009), (0, 0.008)], (an[0], 0.045 - 0.0605, 0.445), RX(90), 28), turned(M, 'lamp', [(0, 0), (0.0135, 0), (0.010, 0.004), (0, 0.0055)], (an[0], 0.045 - 0.0685, 0.445), RX(90), 24), rod(M, 'dark', [v(1.0), (an[0], 0.055, 0.30), (an[0], 0.066, 0.075)], [0.02, 0.022, 0.026], 16))
        shoe = lambda rows, m, c0=True, c1=True: loft('shoe', [[(an[0] + a * math.copysign(abs(math.cos(t)) ** 0.8, math.cos(t)), y, max(z0, z0 + (z1 - z0) * (0.5 + 0.5 * math.copysign(abs(math.sin(t)) ** 0.7, math.sin(t))))) for t in [TAU * k / 32 for k in range(32)]] for y, a, z0, z1 in rows], M[m], cap_start=c0, cap_end=c1, uv=0.5)
        b.add('foot_' + e, 'legs', shoe(((0.128, 0.02, 0.012, 0.05), (0.122, 0.036, 0.012, 0.075), (0.09, 0.050, 0.012, 0.088), (0.03, 0.054, 0.012, 0.088), (-0.03, 0.055, 0.012, 0.078), (-0.064, 0.055, 0.012, 0.066)), 'shell'), shoe(((0.13, 0.03, 0.0, 0.014), (0.10, 0.053, 0.0, 0.014), (0.0, 0.057, 0.0, 0.014), (-0.064, 0.058, 0.0, 0.014)), 'rub'))
        b.add('ball_' + e, 'legs', shoe(((-0.058, 0.054, 0.012, 0.064), (-0.09, 0.054, 0.012, 0.058), (-0.12, 0.048, 0.012, 0.050), (-0.142, 0.034, 0.012, 0.038), (-0.150, 0.014, 0.014, 0.026)), 'silver'), shoe(((-0.058, 0.057, 0.0, 0.014), (-0.10, 0.056, 0.0, 0.014), (-0.14, 0.038, 0.0, 0.014), (-0.153, 0.016, 0.002, 0.014)), 'rub'))


# ================================================================ Stephanie's pink robot
def pinky(b):
    M, H = b.M, b.h
    # ---- the helmet: comes to a point at the chin, a fin sweeping out each side, one dark screen
    b.add('neck_01', 'head', rod(M, 'pink', [(0, 0.036, 1.452), (0, 0.032, 1.50), (0, 0.022, 1.56), (0, 0.014, 1.62)], [0.027, 0.0225, 0.0215, 0.025], 28), turned(M, 'silver', [(0.024, 1.448), (0.036, 1.448), (0.036, 1.458), (0.028, 1.464), (0.022, 1.464)], (0, 0.036, 0), None, 32), [tube('g', [(s * 0.009, 0.011 - 0.008 * k, 1.475 + k * 0.075) for k in (0, 1)], radius=0.0016, mat=M['seam'], res=1, bevel_res=1, smooth_path=False) for s in (-1, 1)])
    hd = Shell([(1.556, 0.004, 0.005, -0.078), (1.566, 0.014, 0.017, -0.070), (1.60, 0.034, 0.041, -0.050), (1.645, 0.054, 0.069, -0.026), (1.695, 0.070, 0.092, -0.006), (1.745, 0.079, 0.104, 0.004), (1.785, 0.079, 0.104, 0.009), (1.815, 0.069, 0.091, 0.013), (1.836, 0.048, 0.064, 0.017), (1.846, 0.018, 0.025, 0.019)], 2.35)
    b.add('Head', 'head', hd.solid(M, 'pink', 5, 60))
    z0, z1 = 1.694, 1.757
    b.add('Head', 'head', hd.patch(M, 'dark', 227, 313, z0 - 0.007, z1 + 0.007, 0.0042, 6.5), hd.patch(M, 'scr', 230.5, 309.5, z0, z1, 0.0052, 6.5, 0.0012), hd.patch(M, 'pink', 243, 297, 1.772, 1.842, 0.005, 5), hd.patch(M, 'pink', 62, 118, 1.70, 1.842, 0.005, 4.5),
          [hd.seam(M, [(270 + s * d, z) for d, z in ((50, 1.772), (49, 1.74), (47, 1.70), (44, 1.66), (40, 1.62), (34, 1.59))]) for s in (-1, 1)], hd.seam(M, [(270 + d, 1.677) for d in np.linspace(-44, 44, 17)]))
    for s in (-1, 1):
        # the fin: grows out of the cheek, sharpest at its top corner, hollow behind
        rg = []
        for k in range(17):
            t = k / 16
            z = 1.605 + 0.187 * t
            a, bb, cy = hd.ring(z)
            e = 0.074 * t ** 1.55
            fr, tip, bk = np.array((a * 0.74, cy - bb * 0.60)), np.array((a + e, 0.030 + 0.016 * t)), np.array((a * 0.70, cy + bb * 0.62))
            out = [fr + (tip - fr) * u + np.array((-1, 0.5)) * (-0.012 * t * math.sin(u * math.pi)) for u in np.linspace(0, 1, 10)]
            inn = [tip + (bk - tip) * u + np.array((-0.020 * t * math.sin(u * math.pi), 0)) for u in np.linspace(0.08, 1, 9)]
            rg.append([(s * p[0], p[1], z + 0.020 * t ** 3 * max(0, (p[0] - a * 0.7) / (e + a * 0.3))) for p in out + inn])
        top = np.array(rg[-1])
        cen = np.array((s * 0.045, 0.012, 1.800))
        rg.append([tuple(p + (cen - p) * 0.10 + np.array((0, 0, 0.0022))) for p in top])
        rg.append([tuple(p + (cen - p) * 0.75 + np.array((0, 0, 0.001))) for p in top])
        b.add('Head', 'head', loft('fin', rg, M['pink'], cap_start=True, cap_end=True, uv=0.5))
        # the eyes the screen can light up with (hidden until it talks or feels something: mesh "face")
        b.add('Head', 'face', hd.patch(M, 'face', 270 + s * 17 - 6, 270 + s * 17 + 6, 1.713, 1.739, 0.0062, 2.6, 0.0006))
    # ---- the chest: broad and smooth, the pale stripe across the collar and down the middle, gills under the ribs
    ch = Shell([(1.200, 0.052, 0.046, 0.024), (1.204, 0.071, 0.064, 0.024), (1.222, 0.076, 0.070, 0.022), (1.242, 0.094, 0.088, 0.018), (1.270, 0.118, 0.106, 0.013), (1.320, 0.133, 0.118, 0.012), (1.375, 0.138, 0.112, 0.018), (1.422, 0.136, 0.094, 0.026), (1.446, 0.124, 0.074, 0.031), (1.456, 0.085, 0.050, 0.034), (1.459, 0.035, 0.026, 0.035)], 3.6)
    b.add('spine_03', 'torso', ch.solid(M, 'pink', 5, 60), ch.patch(M, 'pale', 240, 300, 1.374, 1.446, 0.0036, 9), ch.patch(M, 'pale', 260, 280, 1.226, 1.386, 0.0036, 14), ch.patch(M, 'pink', 56, 124, 1.27, 1.42, 0.010, 5), [ch.patch(M, 'pinkd', 70, 110, 1.30 + k * 0.022, 1.309 + k * 0.022, 0.0112, 9) for k in range(4)],
          [ch.seam(M, [(270 + s * d, z) for d, z in ((34, 1.446), (36, 1.40), (44, 1.355), (60, 1.32), (84, 1.30))]) for s in (-1, 1)], ch.hoop(M, 1.234, 0.0014, 285, 615))
    for s in (-1, 1):
        for k in range(3):
            q = [ch.pt(270 + s * d, 1.2015 - k * 0.0165, 0.004 - k * 0.0035) for d in (52, 66, 80, 94, 108)]
            b.add('spine_02', 'torso', rod(M, 'pink', q, [0.0035, 0.0062, 0.0068, 0.0062, 0.0035], 12), turned(M, 'lamp', [(0, 0), (0.0036, 0), (0.0026, 0.0016), (0, 0.002)], tuple(np.array(q[2]) + np.array((s * 0.0058, 0, 0))), RY(90 * s), 12))
    b.add('spine_02', 'torso', turned(M, 'pinkd', [(0, 1.142), (0.050, 1.142), (0.056, 1.152), (0.058, 1.19), (0.062, 1.206), (0, 1.206)], (0, 0.026, 0), None, 40))
    ws = Shell([(1.052, 0.040, 0.036, 0.030), (1.056, 0.060, 0.054, 0.030), (1.074, 0.077, 0.069, 0.029), (1.100, 0.083, 0.074, 0.028), (1.126, 0.076, 0.068, 0.028), (1.143, 0.058, 0.052, 0.028), (1.147, 0.040, 0.036, 0.028)], 2.6)
    b.add('spine_01', 'torso', ws.solid(M, 'silver', 5, 52), [ws.seam(M, [(d, z) for z in np.linspace(1.058, 1.142, 9)], 0.0013) for d in (270, 90)], ws.hoop(M, 1.078, 0.0012), turned(M, 'pink', [(0, 1.036), (0.048, 1.036), (0.052, 1.042), (0.052, 1.054), (0.046, 1.060), (0, 1.060)], (0, 0.031, 0), None, 40))
    hp = Shell([(0.826, 0.012, 0.016, 0.040), (0.835, 0.024, 0.030, 0.040), (0.870, 0.044, 0.058, 0.042), (0.915, 0.062, 0.080, 0.043), (0.965, 0.088, 0.088, 0.040), (1.005, 0.102, 0.086, 0.036), (1.030, 0.092, 0.075, 0.033), (1.043, 0.058, 0.050, 0.031)], 2.6)
    b.add('pelvis', 'torso', hp.solid(M, 'dark', 5, 52), hp.patch(M, 'dark', 236, 304, 0.972, 1.028, 0.005, 5))
    for s in (-1, 1):
        e = 'l' if s > 0 else 'r'
        # ---- the arm: ball, two slim pale rods, a fat split cuff at the elbow, a fine pink hand
        sh, el, wr = H['upperarm_' + e], H['lowerarm_' + e], H['hand_' + e]
        b.add('upperarm_' + e, 'arms', ball(M, 'pink', 0.050, tuple(sh), 34), along_x(M, 'pinkd', [(0.018, 0.043), (0.026, 0.0425), (0.026, 0.050), (0.018, 0.053), (0, 0.053)], *sh, s, 28), [rod(M, 'pale', [(sh[0] + s * 0.045, sh[1] + q * 0.0095, sh[2]), (sh[0] + s * 0.215, sh[1] + q * 0.0095, sh[2])], [0.0108, 0.0098], 18) for q in (-1, 1)], along_x(M, 'silver', [(0, 0.118), (0.0215, 0.118), (0.0215, 0.124), (0, 0.124)], *sh, s, 26))
        cuff = [(0.016, -0.030), (0.035, -0.030), (0.042, -0.024), (0.0445, -0.010), (0.0445, 0.012), (0.042, 0.026), (0.035, 0.032), (0.016, 0.032)]
        b.add('lowerarm_' + e, 'arms', along_x(M, 'pink', cuff, *el, s, 40), along_x(M, 'dark', [(0, -0.026), (0.018, -0.026), (0.018, 0.028), (0, 0.028)], *el, s, 22), [along_x(M, 'seam', [(0.0444, d), (0.0457, d + 0.001), (0.0444, d + 0.0025)], *el, s, 40) for d in (-0.009, 0.009)],
              rod(M, 'pale', [(el[0] + s * 0.025, el[1], el[2]), (el[0] + s * 0.06, el[1], el[2]), (el[0] + s * 0.16, *(el[1:] + (wr - el)[1:] * 0.6)), (wr[0] - s * 0.022, *wr[1:])], [0.0225, 0.021, 0.0165, 0.0135], 26), along_x(M, 'pink', [(0, 0), (0.0175, 0), (0.020, 0.008), (0.0175, 0.017), (0, 0.017)], wr[0] - s * 0.030, wr[1], wr[2], s, 26))
        b.hand(s, 'pink', 'pinkd', 0.88)
        # ---- the leg: the hip drum, the big thigh shell with its point up at the hip, the knee cuff, a slim calf, the boot
        th, kn, an = H['thigh_' + e], H['calf_' + e], H['foot_' + e]
        ax = lambda m, r0, r1, l0, l1: at(turned(M, m, [(0, l0), (r0, l0), (r1, l0 + 0.004), (r1, l1 - 0.004), (r0, l1), (0, l1)], (0, 0, 0), None, 32), (s * 0.058, th[1] - 0.004, 0.948), RY(90 * s + s * 24))
        b.add('pelvis', 'torso', ax('dark', 0.030, 0.034, 0.0, 0.030), ax('pinkd', 0.027, 0.030, 0.028, 0.055))
        rg = []
        for z, cx, rx, ry, cy in ((0.548, 0.111, 0.020, 0.024, 0.036), (0.552, 0.111, 0.029, 0.035, 0.036), (0.60, 0.112, 0.034, 0.042, 0.038), (0.66, 0.115, 0.040, 0.050, 0.041), (0.73, 0.120, 0.047, 0.060, 0.045), (0.80, 0.127, 0.053, 0.069, 0.049), (0.86, 0.134, 0.055, 0.074, 0.051), (0.91, 0.144, 0.049, 0.072, 0.052), (0.95, 0.156, 0.037, 0.062, 0.052), (0.985, 0.168, 0.024, 0.045, 0.052), (1.012, 0.177, 0.012, 0.026, 0.052), (1.026, 0.181, 0.003, 0.008, 0.052)):
            rg.append(se(rx, ry, z, s * cx, cy, 2.2, 44))
        b.add('thigh_' + e, 'legs', loft('thigh', rg, M['pink'], cap_start=True, cap_end=True, uv=0.5), tube('sm', [(s * (0.1185 + 0.0002) + 0.0465 * math.cos(a), 0.044 + 0.0592 * math.sin(a), 0.715) for a in np.linspace(0, TAU, 41)], radius=0.0011, mat=M['seam'], res=1, bevel_res=1), ball(M, 'dark', 0.030, (th[0] + s * 0.006, th[1], th[2] - 0.01), 22))
        kx = lambda m, prof, d: at(turned(M, m, prof, (0, 0, 0), None, 34), (kn[0] + d, kn[1] + 0.002, kn[2]), RY(90))
        b.add('calf_' + e, 'legs', kx('pinkd', [(0, -0.026), (0.0335, -0.026), (0.0335, 0.026), (0, 0.026)], 0), [kx('dark', [(0, -0.006), (0.036, -0.006), (0.0395, -0.003), (0.0395, 0.004), (0.036, 0.007), (0, 0.007)], q * 0.032) for q in (-1, 1)], [kx('silver', [(0, -0.001), (0.011, -0.001), (0.009, 0.0022), (0, 0.003)][::1], 0.039), ])
        lg = Shell([(0.108, 0.020, 0.024, 0.070), (0.113, 0.0245, 0.029, 0.070), (0.17, 0.0255, 0.030, 0.066), (0.24, 0.033, 0.039, 0.060), (0.32, 0.043, 0.051, 0.054), (0.385, 0.047, 0.056, 0.049), (0.44, 0.042, 0.049, 0.042), (0.49, 0.034, 0.039, 0.036), (0.508, 0.026, 0.030, 0.034)], 2.2)
        o = lg.solid(M, 'pink', 5, 44)
        o.data.transform(__import__('mathutils').Matrix.Translation((an[0], 0, 0)))
        b.add('calf_' + e, 'legs', o)
        boot = lambda rows, m: loft('boot', [[(an[0] + a * math.cos(t), y, z0 + (z1 - z0) * (0.5 + 0.5 * math.copysign(abs(math.sin(t)) ** 0.8, math.sin(t)))) for t in [TAU * k / 32 for k in range(32)]] for y, a, z0, z1 in rows], M[m], cap_start=True, cap_end=True, uv=0.5)
        b.add('foot_' + e, 'legs', boot(((0.112, 0.010, 0.050, 0.085), (0.108, 0.022, 0.044, 0.118), (0.088, 0.029, 0.040, 0.128), (0.05, 0.031, 0.034, 0.122), (0.012, 0.032, 0.024, 0.092), (-0.03, 0.035, 0.011, 0.066), (-0.064, 0.037, 0.006, 0.052)), 'pink'), turned(M, 'dark', [(0, 0.0), (0.0115, 0.0), (0.0125, 0.006), (0.0125, 0.028), (0.019, 0.050), (0, 0.052)], (an[0], 0.088, 0), None, 24),
              turned(M, 'dark', [(0.026, 0.096), (0.0335, 0.098), (0.0345, 0.106), (0.0345, 0.126), (0.0335, 0.133), (0.026, 0.135)], (an[0], 0.072, 0), None, 36), [at(turned(M, 'silver', [(0, 0), (0.010, 0), (0.008, 0.003), (0, 0.0035)], (0, 0, 0), None, 20), (an[0] + q * 0.0335, 0.072, 0.115), RY(90 * q)) for q in (-1, 1)])
        b.add('ball_' + e, 'legs', boot(((-0.058, 0.0365, 0.004, 0.054), (-0.09, 0.037, 0.0, 0.045), (-0.12, 0.031, 0.0, 0.036), (-0.143, 0.020, 0.001, 0.027), (-0.154, 0.007, 0.004, 0.016)), 'pink'))


# ================================================================ putting them on the bones
def build(name, fn, render):
    C.reset()
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, 'stephanie_lod.glb'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for o in [o for o in bpy.data.objects if o is not arm]:
        bpy.data.objects.remove(o)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    for i in list(bpy.data.images):
        bpy.data.images.remove(i)
    C.MATS.clear()
    b = Bot(arm)
    fn(b)
    groups = {}
    for bone, g, o in b.P:
        o = C.apply_mods(o)
        C.apply_xform(o)
        o.vertex_groups.clear()
        o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1.0, 'REPLACE')
        groups.setdefault(g, []).append(o)
    parts = []
    for g, obs in groups.items():
        o = C.join(obs, 'rb_' + g)
        o.parent = arm
        o.modifiers.new('rig', 'ARMATURE').object = arm
        parts.append(o)
    print(name, {o.name: C.tri_count(o) for o in parts})
    save(arm, parts, os.path.join(OUT, name + '.glb'))
    if render:
        shots(name)
        for pb in arm.pose.bones:
            pb.matrix_basis.identity()
        bpy.context.view_layer.update()
    for o in parts:
        o.modifiers.clear()
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = 0.2 if o.name != 'rb_face' else 0.5
        bpy.context.view_layer.objects.active = o
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_apply(modifier='d')
        o.modifiers.new('rig', 'ARMATURE').object = arm
    print(name + '_lod', {o.name: C.tri_count(o) for o in parts})
    for i in bpy.data.images:
        if i.size[0] > 256:
            i.scale(256, 256)
    save(arm, parts, os.path.join(OUT, name + '_lod.glb'))


def save(arm, parts, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in [arm, *parts]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=False, export_skins=True, export_apply=False, export_image_format='WEBP', export_image_quality=85, export_yup=True)
    print(os.path.basename(path), round(os.path.getsize(path) / 1e6, 2), 'MB')


def shots(name):
    s = bpy.context.scene
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    from mathutils import Matrix
    bpy.context.view_layer.objects.active = arm
    for e, q in (('l', 1), ('r', -1)):
        for n, a in (('upperarm_', 80), ('lowerarm_', 5)):
            pb = arm.pose.bones[n + e]
            h = pb.matrix.translation.copy()
            ax = arm.matrix_world.to_3x3().inverted() @ Vector((0, 1, 0))
            pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(a * q), 4, ax) @ Matrix.Translation(-h) @ pb.matrix
            bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if o.name.startswith('rb_face'):
            o.hide_render = True
    s.view_settings.view_transform = 'Standard'
    s.view_settings.exposure = -0.55
    s.render.engine = 'CYCLES'
    s.cycles.samples, s.cycles.use_denoising = 24, True
    s.render.resolution_x, s.render.resolution_y = 620, 760
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.46, 0.52, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    for loc, e, sz in (((-2, -3, 3.2), 190, 1.6), ((2.6, -1.4, 1.8), 70, 1.2), ((0.6, 2.8, 2.8), 160, 1.4)):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size = e, sz
        o = bpy.data.objects.new('l', l)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 1.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        s.collection.objects.link(o)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    s.collection.objects.link(cam)
    s.camera = cam
    for tag, loc, to, f in (('a', (-1.2, -3.9, 1.25), (0, 0, 0.95), 68), ('b', (-0.42, -0.95, 1.72), (0, 0, 1.66), 60)):
        cam.location = loc
        cam.data.lens = f
        cam.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(os.environ.get('SHOTS', '/tmp'), f'{name}-{tag}.png')
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    for n in a:
        if n in ('servo', 'pinky'):
            build(n, {'servo': servo, 'pinky': pinky}[n], 'render' in a)

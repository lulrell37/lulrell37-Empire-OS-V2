"""Jackie's hillside house (src/jackieIn.js furnishes it): the pieces from his two pictures and his words (owner, 2026-12-22: "theme black, red and
grey"). Fronts face -Y; metres.
    .tools/blender.sh -b -t 3 --python tools/interiors/jackie.py -- all | jk_sofa jk_arm ...
Living: jk_sofa jk_arm jk_table jk_console jk_rug   Kitchen: jk_base jk_sink jk_dish jk_cook jk_fridge jk_oven jk_brick jk_coffee jk_island jk_stool jk_rugpat
Dining: jk_dtable (its six chairs with it)   Bedroom: jk_bed
"""
import os, sys, math, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import steph as ST
import kitchen as K
import kitchen_modern as KM
from steph import (D, C, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, loft, pbr, fab, ring)

D.MAKE.update({
    'red': lambda: pbr('jk_redleather', asset='Leather026', tint=(0.50, 0.022, 0.020), mix=0.94, rough=0.38, normal=0.45, size=512),
    'redlac': lambda: flat('jk_redlacquer', (0.46, 0.012, 0.014), 0.16, coat=1.0),
    'blackw': lambda: pbr('jk_blackash', asset='Wood051', tint=(0.022, 0.021, 0.022), mix=0.93, rough=0.42, normal=0.7, size=512),
    'matte': lambda: pbr('jk_matteblack', asset='Metal049A', tint=(0.030, 0.030, 0.033), mix=0.97, rough=0.52, normal=0.06, size=512),
    'ctop': lambda: pbr('jk_blackcounter', asset='Concrete034', tint=(0.045, 0.045, 0.050), mix=0.9, rough=0.34, normal=0.2, size=512),
    'bar': lambda: pbr('jk_barsteel', asset='Metal049A', tint=(0.70, 0.71, 0.73), rough=0.3, metal=1.0, normal=0.15, size=512),
    'winf': lambda: flat('jk_winframe', (0.16, 0.165, 0.175), 0.45, metal=0.4),
    'brick0': lambda: pbr('jk_brick0', asset='Concrete034', tint=(0.60, 0.60, 0.62), mix=0.75, rough=0.75, normal=0.6, size=512),
    'brick1': lambda: pbr('jk_brick1', asset='Concrete034', tint=(0.48, 0.485, 0.505), mix=0.75, rough=0.75, normal=0.6, size=512),
    'brick2': lambda: pbr('jk_brick2', asset='Concrete034', tint=(0.71, 0.705, 0.71), mix=0.75, rough=0.75, normal=0.6, size=512),
    'sheetw': fab('jksheet', (0.82, 0.81, 0.80)), 'throwg': fab('jkthrow', (0.20, 0.205, 0.215), 0.98, 1.2),
    'coffeeglass': lambda: flat('jk_glass', (0.75, 0.8, 0.82), 0.03, alpha=0.11), 'brew': lambda: flat('jk_brew', (0.03, 0.012, 0.006), 0.1),
})


def tuft(axis, sign, nu, nv, depth=0.032, stag=True):
    """pulls a grid of buttons into one face of a softbox (axis 0/1/2, sign), with the folds between them"""
    u, v = [a for a in (0, 1, 2) if a != axis]

    def f(co, half, r):
        co = co.copy()
        a, b = co[:, u] / half[u], co[:, v] / half[v]
        face = np.clip((co[:, axis] * sign / half[axis] - 0.5) * 2, 0, 1)
        fade = np.clip((1 - np.abs(a)) * 9, 0, 1) * np.clip((1 - np.abs(b)) * 5, 0, 1)
        pu, pv = (a + 1) / 2 * nu, (b + 1) / 2 * nv
        row = np.floor(pv)
        fu = np.abs(((pu + (row % 2) * 0.5 * stag) % 1) - 0.5) * 2
        fv = np.abs((pv % 1) - 0.5) * 2
        d = np.hypot((1 - fu) * half[u] / nu, (1 - fv) * half[v] / nv)      # distance to the cell's corner
        dimple = np.exp(-(d / 0.028) ** 2)
        seam = np.maximum(np.exp(-((1 - fu) * half[u] / nu / 0.012) ** 2), np.exp(-((1 - fv) * half[v] / nv / 0.012) ** 2)) * 0.32
        puff = 0.010 * np.cos(np.clip(fu, 0, 1) * math.pi / 2) * np.cos(np.clip(fv, 0, 1) * math.pi / 2)
        co[:, axis] += sign * face * fade * (puff - depth * np.maximum(dimple, seam))
        return co
    return f


def splay(M, x, y, h, m='blackw', out=0.05, r=0.022):
    """one turned leg leaning out, a steel shoe on it"""
    sx, sy = math.copysign(1, x), math.copysign(1, y)
    q = lambda t, rr: [(x + sx * out * (1 - t) + rr * math.cos(a), y + sy * out * 0.6 * (1 - t) + rr * math.sin(a), h * t) for a in [k * TAU / 16 for k in range(16)]]
    return [loft('leg', [q(0.12, r * 0.62), q(1, r * 1.15)], M[m], cap_start=True, cap_end=True), loft('shoe', [q(0, r * 0.6), q(0.12, r * 0.66)], M['bar'], cap_start=True, cap_end=True)]


def seating(L, seats, D=0.92):
    """his picture: red tufted back and seats held between flared black-sided arms, on splayed dark legs"""
    M, P = Lz(), []
    h0, arm = 0.17, 0.2
    inner = L - 2 * arm - 0.02
    for s in (-1, 1):
        for y in (-0.33, 0.33):
            P += splay(M, s * (L / 2 - 0.30), y, h0 + 0.02)
    P.append(rb(M, 'blackw', (L - 0.34, D - 0.14, 0.055), (0, 0.01, h0 + 0.02), 0.012))
    P.append(softbox('rail', (inner, D - 0.12, 0.13), radius=0.03, step=0.08, mat=M['red'], loc=(0, 0.0, h0 + 0.11)))
    w = inner / seats
    for k in range(seats):
        x = -inner / 2 + w * (k + 0.5)
        P.append(softbox('seat', (w - 0.008, 0.68, 0.16), radius=0.045, step=0.022, mat=M['red'], loc=(x, -0.10, h0 + 0.235), deform=tuft(2, 1, max(2, round(w / 0.24)), 3, 0.022, False)))
    P.append(at(softbox('back', (inner, 0.17, 0.50), radius=0.05, step=0.02, mat=M['red'], deform=tuft(1, -1, max(3, round(inner / 0.235)), 3, 0.034, False)), (0, 0.30, h0 + 0.46), RX(-9)))
    P.append(at(softbox('shell', (inner + 0.02, 0.05, 0.56), radius=0.02, step=0.1, mat=M['blackl']), (0, 0.405, h0 + 0.40), RX(-9)))
    for s in (-1, 1):                                     # the arm: a red pad flaring out at the top, a black panel let into its face and side
        lean = lambda t: 0.075 * t ** 1.6
        prof = lambda t, k: [(s * (L / 2 - arm / 2 + lean(t) + (arm / 2) * k * math.copysign(abs(math.cos(a)) ** 0.45, math.cos(a))), 0.0 + (D / 2) * (1 - 0.06 * (1 - t)) * k ** 0.3 * math.copysign(abs(math.sin(a)) ** 0.3, math.sin(a)), h0 + 0.02 + t * 0.50) for a in [j * TAU / 40 for j in range(40)]]
        P.append(loft('arm', [prof(0, 0.82), prof(0.05, 0.94), prof(0.35, 0.98), prof(0.7, 1.0), prof(0.9, 1.0), prof(0.97, 0.9), prof(1.0, 0.62)], M['red'], cap_start=True, cap_end=True))
        pn = lambda t, dx: (s * (L / 2 - arm / 2 + lean(t) + dx), -D / 2 * (1 - 0.06 * (1 - t)) - 0.006, h0 + 0.05 + t * 0.46)
        P.append(loft('inlay', [[pn(t, -0.045 - 0.012 * t), pn(t, 0.045 + 0.012 * t), (pn(t, 0.045 + 0.012 * t)[0], pn(t, 0)[1] + 0.03, pn(t, 0)[2]), (pn(t, -0.045 - 0.012 * t)[0], pn(t, 0)[1] + 0.03, pn(t, 0)[2])] for t in (0.02, 0.3, 0.6, 0.82)], M['blackw'], cap_start=True, cap_end=True, smooth=False))
        sd = lambda t, y: (s * (L / 2 + lean(t) - 0.002 + 0.006), y, h0 + 0.06 + t * 0.44)
        P.append(loft('side', [[sd(t, -0.34), sd(t, 0.34), (sd(t, 0)[0] - s * 0.03, 0.34, sd(t, 0)[2]), (sd(t, 0)[0] - s * 0.03, -0.34, sd(t, 0)[2])] for t in (0.02, 0.3, 0.55, 0.78)], M['blackw'], cap_start=True, cap_end=True, smooth=False))
    return P


def b_sofa():
    """the red tufted sofa in the living room: flared arms with black panels, splayed dark legs, three seats"""
    return seating(2.55, 3), 'A red tufted mid-century sofa with black side panels', {}


def b_arm():
    """the armchair to match it"""
    return seating(1.08, 1), 'A red tufted armchair with black side panels', {}


def b_table():
    """the low black coffee table: a slab on two solid ends, a shelf, magazines, a red bowl"""
    M, P = Lz(), []
    P += [rb(M, 'blackw', (1.5, 0.78, 0.05), (0, 0, 0.335), 0.006), rb(M, 'blackw', (1.36, 0.66, 0.025), (0, 0, 0.13), 0.004)]
    P += [rb(M, 'blackw', (0.05, 0.70, 0.31), (s * 0.66, 0, 0.155), 0.006) for s in (-1, 1)] + [rb(M, 'bar', (0.053, 0.703, 0.012), (s * 0.66, 0, 0.012), 0.002) for s in (-1, 1)]
    for i, (m, a) in enumerate((('sheetw', 4), ('redlac', -7), ('throwg', 11))):
        P.append(at(rb(M, m, (0.22, 0.29, 0.012), (0, 0, 0), 0.002), (-0.38, 0.02, 0.367 + i * 0.0125), RZ(a)))
    P.append(turned(M, 'redlac', [(0, 0), (0.06, 0), (0.07, 0.008), (0.13, 0.05), (0.155, 0.085), (0.148, 0.086), (0.12, 0.055), (0.06, 0.016), (0, 0.014)], (0.36, 0.04, 0.36), None, 48))
    P += [turned(M, 'sheetw', [(0, 0), (0.022, 0), (0.042, 0.02), (0.046, 0.045), (0.036, 0.075), (0, 0.082)], (0.30 + 0.09 * k, 0.03 + 0.05 * (k % 2), 0.378), None, 22) for k in range(2)]
    P.append(rb(M, 'lacq', (0.045, 0.17, 0.014), (0.02, -0.14, 0.367), 0.005))
    return P, 'A low black coffee table', {}


def b_console():
    """the black and red cabinet: red lacquer doors in a black case, long steel handles, splayed legs; a white sculpture and books on it"""
    M, P = Lz(), []
    W, Dp, H, z0 = 1.9, 0.44, 0.56, 0.2
    for s in (-1, 1):
        for y in (-0.15, 0.15):
            P += splay(M, s * (W / 2 - 0.16), y, z0 + 0.01, out=0.06, r=0.02)
    P += [rb(M, 'blackw', (W, Dp, 0.03), (0, 0, z0 + 0.015), 0.005), rb(M, 'blackw', (W, Dp, 0.03), (0, 0, z0 + H - 0.015), 0.005), rb(M, 'blackw', (W - 0.04, 0.02, H - 0.04), (0, Dp / 2 - 0.02, z0 + H / 2), 0.002)]
    P += [rb(M, 'blackw', (0.03, Dp, H - 0.05), (x, 0, z0 + H / 2), 0.004) for x in (-W / 2 + 0.015, -0.31, 0.31, W / 2 - 0.015)]
    for s in (-1, 1):
        P += [rb(M, 'redlac', (0.585, 0.02, H - 0.07), (s * 0.622, -Dp / 2 + 0.012, z0 + H / 2), 0.004), rb(M, 'bar', (0.014, 0.02, 0.24), (s * 0.38, -Dp / 2 - 0.022, z0 + H / 2), 0.005)]
        P += [rb(M, 'bar', (0.01, 0.03, 0.01), (s * 0.38, -Dp / 2 - 0.008, z0 + H / 2 + q * 0.1), 0.002) for q in (-1, 1)]
    for k in range(3):
        z = z0 + 0.035 + (k + 0.5) * (H - 0.07) / 3
        P += [rb(M, 'matte', (0.585, 0.02, (H - 0.07) / 3 - 0.006), (0, -Dp / 2 + 0.012, z), 0.003), rb(M, 'bar', (0.26, 0.02, 0.012), (0, -Dp / 2 - 0.02, z + 0.03), 0.004)]
        P += [rb(M, 'bar', (0.01, 0.026, 0.01), (q * 0.11, -Dp / 2 - 0.006, z + 0.03), 0.002) for q in (-1, 1)]
    T = z0 + H
    pts = []                                              # the white sculpture: one ribbon looped on itself
    for k in range(61):
        a = k / 60 * TAU
        pts.append((-0.55 + 0.12 * math.sin(a), 0.05 * math.sin(2 * a), T + 0.19 + 0.15 * math.cos(a)))
    P += [pipe(M, 'sheetw', pts, 0.026), turned(M, 'blackm', [(0, 0), (0.09, 0), (0.09, 0.02), (0, 0.02)], (-0.55, 0, T), None, 30)]
    for i, (m, t) in enumerate((('redlac', 0.03), ('lacq', 0.024), ('sheetw', 0.034), ('throwg', 0.022))):
        P.append(rb(M, m, (0.27 - i * 0.012, 0.2, t), (0.42, 0, T + 0.016 + i * 0.029), 0.003))
    P.append(turned(M, 'redlac', [(0, 0), (0.05, 0), (0.075, 0.05), (0.07, 0.13), (0.03, 0.2), (0.026, 0.27), (0.034, 0.29), (0.026, 0.288), (0.02, 0.2), (0, 0.19)], (0.75, 0, T), None, 40))
    return P, 'A black and red console cabinet', {}


def tex_rug(name, w, d, art, size=1024):
    o = C.rbox('rug', (w, d, 0.016), (0, 0, 0.008), None, bev=0.006, segs=3, uv=None)
    me = o.data
    uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for l in me.loops:
        c = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = (c.x / w + 0.5, c.y / d + 0.5)
    me.materials.clear()
    me.materials.append(pbr(name, rough=0.98, maps={'Color': C.gen_map(name + '_v1', size, art)}))
    return [o]


def grain(seed, c, k=0.22):
    r = np.random.default_rng(seed)
    q = c.shape[0]
    n = np.kron(r.random((q // 4, q // 4)), np.ones((4, 4))) * 0.5 + r.random((q, q)) * 0.5
    return np.clip(c * (1 - k / 2 + k * n[..., None]), 0, 1)


def b_rug():
    """the big dark grey rug with a lighter border"""
    def art(u, v):
        x, y = u * 5.0, v * 3.4
        e = np.minimum(np.minimum(x, 5.0 - x), np.minimum(y, 3.4 - y))
        c = np.where((e > 0.2)[..., None], np.array((0.105, 0.107, 0.115)), np.array((0.33, 0.335, 0.35)))
        c = np.where(((e > 0.26) & (e < 0.29))[..., None], np.array((0.33, 0.335, 0.35)), c)
        c = c * (0.94 + 0.08 * np.sin(y * 210))[..., None]
        return grain(3, c)
    return tex_rug('jk_rug2', 5.0, 3.4, art), 'A dark grey rug with a lighter border', {'origin': (0, 0, 0)}


def b_rugpat():
    """black and white, cells like a giraffe's coat, from the kitchen picture"""
    def art(u, v):
        r = np.random.default_rng(11)
        x, y = u * 2.6, v * 1.8
        X, Y = x + 0.05 * np.sin(y * 6 + 1) + 0.03 * np.sin(x * 9), y + 0.05 * np.sin(x * 5)
        d1, d2 = np.full(u.shape, 9.0), np.full(u.shape, 9.0)
        for j in range(-2, 9):
            for i in range(-2, 11):
                px, py = (i + 0.5 * (j % 2) + r.uniform(-0.3, 0.3)) * 0.33, (j + r.uniform(-0.28, 0.28)) * 0.29
                d = np.hypot(X - px, (Y - py) * 1.15)
                d2 = np.minimum(np.maximum(d, d1), d2)
                d1 = np.minimum(d, d1)
        m = np.clip((d2 - d1 - 0.045) * 60, 0, 1)[..., None]
        return grain(5, np.array((0.80, 0.79, 0.77)) * (1 - m) + np.array((0.018, 0.018, 0.02)) * m)
    return tex_rug('jk_rugpat2', 2.6, 1.8, art), 'A black and white rug', {'origin': (0, 0, 0)}


# ---------------------------------------------------------------- the kitchen: matte black, long steel bars, a black counter (kitchen.py's own measures)
FR, TOE, TOP, WY = K.CARC_FRONT, K.TOE, K.CARC_TOP, K.WALL_Y
CT = TOP + 0.035
ANCH = lambda: {'use': (0, FR - 0.45, 0), 'counter': (0, 0, CT)}


def handle(M, w, x, z, y, up=False):
    s = (0.016, 0.014, w) if up else (w, 0.014, 0.016)
    P = [rb(M, 'bar', s, (x, y - 0.034, z), 0.005)]
    for q in (-1, 1):
        P.append(rb(M, 'bar', (0.012, 0.03, 0.012), (x + (0 if up else q * (w / 2 - 0.05)), y - 0.016, z + (q * (w / 2 - 0.05) if up else 0)), 0.002))
    return P


def unit(M, w, fronts, hole=None):
    """fronts: heights from the top down (shares), or 'two' doors side by side"""
    P = K.carcass({'paint': M['matte'], 'carcass': M['dark'], 'kick': M['lacq']}, w)
    a, b, g = TOE + 0.004, TOP - 0.004, 0.004
    y = FR - 0.011
    if fronts == 'two':
        for s in (-1, 1):
            P.append(rb(M, 'matte', (w / 2 - 1.5 * g, 0.022, b - a), (s * w / 4, y, (a + b) / 2), 0.003))
            P += handle(M, w / 2 - 0.12, s * w / 4, b - 0.05, FR - 0.022)
    else:
        z, tot = b, sum(fronts)
        for h in fronts:
            h = h / tot * (b - a)
            P.append(rb(M, 'matte', (w - 2 * g, 0.022, h - g), (0, y, z - h / 2), 0.003))
            P += handle(M, w - 0.12, 0, z - 0.05, FR - 0.022)
            z -= h
    M2 = {'quartz': M['ctop']}
    c = C.rbox('counter', (w, 0.63, 0.035), (0, WY - 0.315, TOP + 0.0175), M['ctop'], bev=0.003, segs=2, uv=1.2)
    if hole:
        cx, cy, hw, hd = hole
        c = C.apply_mods(c)
        cut = loft('cut', [C.superellipse(hw, hd, 10, 64, cx, cy, z) for z in (TOP - 0.02, CT + 0.02)], None, cap_start=True, cap_end=True, smooth=False)
        c = C.boolean(c, cut)
        C.uv_box(c, 1.2)
        C.bevel(c, 0.002, 2, 40, True)
    P.append(c)
    P.append(rb(M, 'ctop', (w, 0.016, 0.1), (0, WY - 0.008, CT + 0.05), 0.002))       # a low upstand; the long brick starts above it
    return P


def b_base():
    M = Lz()
    return unit(M, 0.9, (0.3, 0.62)), '90 cm black drawers', ANCH(), None, {'wall': True}


def b_dish():
    M = Lz()
    P = unit(M, 0.6, (1,))
    P.append(rb(M, 'whitel', (0.012, 0.003, 0.004), (0.24, FR - 0.023, TOE + 0.02), 0.001))
    return P, '60 cm black dishwasher', ANCH(), None, {'wall': True}


def b_sink():
    M = Lz()
    hw, hd, cy = 0.36, 0.2, WY - 0.315
    P = unit(M, 0.9, 'two', (0, cy, hw, hd))
    P += K.sink_basin({'steel': M['matte'], 'chrome': M['bar'], 'kick': M['lacq'], 'carcass': M['dark'], 'paint': M['matte'], 'brass': M['bar']}, 0, cy, hw - 0.004, hd - 0.004, depth=0.22)
    P += [turned(M, 'bar', [(0, 0), (0.027, 0), (0.027, 0.008), (0.016, 0.016), (0.016, 0.2), (0, 0.2)], (0, WY - 0.075, CT), None, 30),
          pipe(M, 'bar', [(0, WY - 0.075, CT + 0.19), (0, WY - 0.075, CT + 0.33), (0, WY - 0.11, CT + 0.385), (0, WY - 0.2, CT + 0.4), (0, WY - 0.27, CT + 0.37), (0, WY - 0.285, CT + 0.30)], 0.012, True), pipe(M, 'bar', [(0.016, WY - 0.075, CT + 0.13), (0.08, WY - 0.075, CT + 0.15)], 0.006)]
    return P, '90 cm sink, black bowl', {'use': (0, FR - 0.42, 0), 'sink': (0, cy, CT - 0.1)}, None, {'wall': True}


def b_cook():
    """a black range: oven under a glass top with four zones, five steel knobs"""
    M = Lz()
    w, cy = 0.9, WY - 0.315
    P = K.carcass({'paint': M['matte'], 'carcass': M['dark'], 'kick': M['lacq']}, w)
    y = FR - 0.011
    P += [rb(M, 'matte', (w - 0.008, 0.024, 0.1), (0, y, TOP - 0.054), 0.004), rb(M, 'matte', (w - 0.008, 0.03, 0.53), (0, y - 0.003, TOP - 0.38), 0.006), rb(M, 'lacq', (0.66, 0.006, 0.30), (0, y - 0.019, TOP - 0.40), 0.003), rb(M, 'matte', (w - 0.008, 0.024, 0.11), (0, y, TOE + 0.062), 0.004)]
    P += handle(M, 0.74, 0, TOP - 0.155, FR - 0.028)
    P += [turned(M, 'bar', [(0, 0), (0.021, 0), (0.021, 0.006), (0.016, 0.01), (0.015, 0.032), (0, 0.034)], (x, FR - 0.022, TOP - 0.054), RX(90), 28) for x in (-0.33, -0.19, 0.0, 0.19, 0.33)]
    P += [rb(M, 'lacq', (w, 0.63, 0.035), (0, cy, TOP + 0.0175), 0.003), rb(M, 'ctop', (w, 0.016, 0.1), (0, WY - 0.008, CT + 0.05), 0.002)]
    for x, q, r in ((-0.23, -0.12, 0.105), (-0.23, 0.13, 0.08), (0.23, -0.12, 0.08), (0.23, 0.13, 0.105)):
        P += [ring(M, 'grey', r, 0.0012, (x, cy + q, CT + 0.0005), None, 48), ring(M, 'grey', r * 0.6, 0.0008, (x, cy + q, CT + 0.0005), None, 40)]
    return P, 'A black range', {'use': (0, FR - 0.45, 0), 'cooktop': (0, cy, CT + 0.01)}, None, {'wall': True}


def b_fridge():
    """a matte black fridge: two tall doors over two drawers, steel bars, a screen"""
    M, P = Lz(), []
    w, h, d = 0.92, 1.86, 0.70
    f = WY - d
    P += [rb(M, 'matte', (w, d - 0.05, h - 0.04), (0, WY - (d - 0.05) / 2, h / 2 + 0.02), 0.006), rb(M, 'lacq', (w - 0.06, 0.05, 0.05), (0, f + 0.09, 0.025), 0.003)]
    for s in (-1, 1):
        P.append(rb(M, 'matte', (w / 2 - 0.004, 0.05, 1.12), (s * w / 4, f + 0.02, h - 0.57), 0.01))
        P += handle(M, 0.86, s * 0.045, h - 0.6, f - 0.005, True)
    for z in (0.56, 0.24):
        P.append(rb(M, 'matte', (w - 0.004, 0.05, 0.31), (0, f + 0.02, z), 0.01))
        P += handle(M, w - 0.16, 0, z + 0.1, f - 0.005)
    P += [rb(M, 'lacq', (0.2, 0.006, 0.32), (-0.25, f - 0.007, 1.36), 0.004), rb(M, 'cyanl', (0.12, 0.002, 0.004), (-0.25, f - 0.011, 1.46), 0.0005)]
    return P, 'A matte black fridge', {'use': (0, f - 0.45, 0)}, None, {'wall': True}


def b_oven():
    """a tall black column: a microwave over an oven, a drawer, a cupboard above"""
    M, P = Lz(), []
    w, h, y = 0.62, 2.2, FR - 0.011
    P += [rb(M, 'matte', (w, WY - FR, h - TOE), (0, (WY + FR) / 2, TOE + (h - TOE) / 2), 0.003), rb(M, 'lacq', (w, 0.02, TOE), (0, FR + 0.06, TOE / 2), 0.001)]
    P += [rb(M, 'matte', (w - 0.008, 0.022, 0.30), (0, y, TOE + 0.154), 0.003), rb(M, 'matte', (w - 0.008, 0.022, 0.42), (0, y, h - 0.214), 0.003)] + handle(M, w - 0.12, 0, TOE + 0.26, FR - 0.022) + handle(M, w - 0.12, 0, h - 0.38, FR - 0.022)
    for z, hh in ((0.72, 0.58), (1.24, 0.40)):
        P += [rb(M, 'matte', (w - 0.02, 0.03, hh), (0, y - 0.003, z), 0.005), rb(M, 'lacq', (w - 0.12, 0.006, hh - 0.2), (0, y - 0.019, z - 0.03), 0.003), rb(M, 'cyanl', (0.06, 0.002, 0.012), (0, y - 0.0195, z + hh / 2 - 0.03), 0.0005)] + handle(M, w - 0.14, 0, z + hh / 2 - 0.075, FR - 0.026)
    return P, 'A tall oven column', {'use': (0, FR - 0.45, 0)}, None, {'wall': True}


BW, BH = 7.2, 3.38                                     # the brick wall: its size, and the two wide windows in it (jackieIn.js cuts the same holes)
WINS = ((-2.35, 1.12, 1.9, 0.72), (0.0, 1.12, 1.9, 0.72))     # centre x, sill, width, height


def b_brick():
    """the feature wall: pale grey long bricks laid dry, some a little proud, round two wide low windows in grey frames"""
    M, P = Lz(), []
    R = random.Random(8)
    row = 0.072
    vs, fs = {k: [] for k in range(3)}, {k: [] for k in range(3)}

    def brick(x0, x1, z0, z1):
        k, d, g = R.choice((0, 0, 0, 1, 1, 2)), 0.014 + R.random() * 0.016, 0.0022
        a, b, c, e = x0 + g, x1 - g, z0 + g, z1 - g
        if b - a < 0.02 or e - c < 0.01:
            return
        n, q, V, Fc = len(vs[k]), 0.003, vs[k], fs[k]
        V += [(a, 0, c), (b, 0, c), (b, 0, e), (a, 0, e), (a, -d + q, c), (b, -d + q, c), (b, -d + q, e), (a, -d + q, e), (a + q, -d, c + q), (b - q, -d, c + q), (b - q, -d, e - q), (a + q, -d, e - q)]
        for i in range(4):
            j = (i + 1) % 4
            Fc += [(n + i, n + j, n + 4 + j, n + 4 + i), (n + 4 + i, n + 4 + j, n + 8 + j, n + 8 + i)]
        Fc.append((n + 8, n + 9, n + 10, n + 11))
    holes = [(x - w / 2 - 0.05, x + w / 2 + 0.05, z - 0.05, z + h + 0.05) for x, z, w, h in WINS]
    z = 0.0
    while z < BH - 0.001:
        z1 = min(BH, z + row)
        x = -BW / 2 - R.random() * 0.4
        while x < BW / 2:
            x1 = x + R.uniform(0.28, 0.72)
            segs = [(max(x, -BW / 2), min(x1, BW / 2))]
            for a, b, c, e in holes:                      # cut round the windows
                if z1 > c + 0.01 and z < e - 0.01:
                    segs = [q for s in segs for q in ((s[0], min(s[1], a)), (max(s[0], b), s[1])) if q[1] - q[0] > 0.02]
            for s in segs:
                if s[1] - s[0] > 0.02:
                    brick(s[0], s[1], z, z1)
            x = x1
        z = z1
    for k in range(3):
        o = C.mesh_obj('bricks', vs[k], fs[k], M['brick%d' % k], smooth=False)
        C.uv_box(o, 0.9)
        P.append(o)
    for x, z, w, h in WINS:
        for zz in (z - 0.005, z + h + 0.005):
            P.append(rb(M, 'winf', (w + 0.13, 0.11, 0.06), (x, -0.02, zz), 0.006))
        for s in (-1, 1):
            P.append(rb(M, 'winf', (0.06, 0.11, h), (x + s * (w / 2 + 0.035), -0.02, z + h / 2), 0.006))
        P.append(rb(M, 'winf', (0.05, 0.08, h), (x, -0.01, z + h / 2), 0.004))
    return P, 'A wall of pale grey long brick with two wide windows', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def b_hood():
    """a slim black chimney hood, its foot at 0"""
    M, P = Lz(), []
    P += [rb(M, 'matte', (0.9, 0.48, 0.05), (0, 0.06, 0.03), 0.006), rb(M, 'bar', (0.902, 0.012, 0.022), (0, -0.184, 0.03), 0.003), rb(M, 'lacq', (0.8, 0.38, 0.006), (0, 0.06, 0.003), 0.001), rb(M, 'matte', (0.30, 0.27, 1.8), (0, 0.165, 0.95), 0.005)]
    P += [turned(M, 'warml', [(0, 0), (0.024, 0), (0.024, 0.003), (0, 0.003)], (s * 0.28, -0.05, -0.002), None, 22) for s in (-1, 1)]
    return P, 'A black chimney hood', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'wall': True}


def b_records():
    """nine framed record sleeves in black, white and red"""
    M, P = Lz(), []
    for i in range(3):
        for j in range(3):
            x, z, k = (i - 1) * 0.40, (j - 1) * 0.40, (i * 2 + j * 5) % 4
            P += [rb(M, 'lacq', (0.36, 0.025, 0.36), (x, 0, z), 0.003), rb(M, ('redlac', 'sheetw', 'throwg', 'sheetw')[k], (0.31, 0.004, 0.31), (x, -0.0135, z), 0.001)]
            y = -0.017
            if k == 0:
                P += [turned(M, 'lacq', [(0, 0), (0.12, 0), (0.12, 0.002), (0, 0.002)], (x, y + 0.001, z), RX(90), 40), turned(M, 'sheetw', [(0, 0), (0.035, 0), (0.035, 0.001), (0, 0.001)], (x, y - 0.0015, z), RX(90), 28)]
            elif k == 1:
                P += [rb(M, 'redlac', (0.03, 0.003, 0.24 - 0.05 * abs(q)), (x + q * 0.05, y, z), 0.001) for q in (-2, -1, 0, 1, 2)]
            elif k == 2:
                P += [ring(M, 'redlac', 0.03 + 0.03 * q, 0.004, (x, y, z), RX(90), 36) for q in range(4)]
            else:
                P += [at(rb(M, 'lacq', (0.26, 0.003, 0.035), (0, 0, 0), 0.001), (x, y, z + q * 0.075), RY(-24)) for q in (-1, 0, 1)]
    return P, 'Nine framed record sleeves', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def b_coffee():
    """the red coffee maker"""
    M, P = Lz(), []
    P += [rb(M, 'redlac', (0.2, 0.26, 0.035), (0, 0, 0.0175), 0.014), rb(M, 'redlac', (0.2, 0.1, 0.30), (0, 0.08, 0.17), 0.02), rb(M, 'redlac', (0.2, 0.26, 0.10), (0, 0, 0.335), 0.025), rb(M, 'bar', (0.17, 0.004, 0.05), (0, -0.131, 0.335), 0.003), rb(M, 'cyanl', (0.05, 0.002, 0.018), (0, -0.134, 0.338), 0.001)]
    P += [turned(M, 'lacq', [(0, 0), (0.07, 0), (0.07, 0.006), (0, 0.006)], (0, -0.04, 0.035), None, 30), turned(M, 'coffeeglass', [(0.05, 0), (0.072, 0.03), (0.076, 0.07), (0.055, 0.12), (0.052, 0.135)], (0, -0.04, 0.042), None, 34), turned(M, 'brew', [(0, 0.002), (0.049, 0.002), (0.070, 0.03), (0.073, 0.07), (0, 0.07)], (0, -0.04, 0.042), None, 30),
          turned(M, 'lacq', [(0, 0), (0.055, 0), (0.055, 0.014), (0.02, 0.022), (0, 0.022)], (0, -0.04, 0.177), None, 30), pipe(M, 'lacq', [(0.056, -0.07, 0.17), (0.1, -0.1, 0.165), (0.105, -0.1, 0.09), (0.075, -0.075, 0.075)], 0.007, True)]
    P += [turned(M, 'bar', [(0, 0), (0.012, 0), (0.012, 0.008), (0, 0.009)], (s * 0.05, -0.131, 0.302), RX(90), 18) for s in (-1, 1)]
    return P, 'A red coffee maker', {}


def b_stool():
    """a bar stool: a red tufted shell on a steel stem"""
    M, P = Lz(), []
    P += [turned(M, 'bar', [(0, 0), (0.21, 0), (0.212, 0.006), (0.19, 0.014), (0.05, 0.026), (0.028, 0.05), (0.026, 0.3), (0.02, 0.31), (0.02, 0.62), (0.05, 0.64), (0, 0.64)], (0, 0, 0), None, 48), ring(M, 'bar', 0.15, 0.009, (0, -0.02, 0.27), None, 44)]
    P += [pipe(M, 'bar', [(s * 0.024, 0, 0.27), (s * 0.15, -0.02, 0.27)], 0.007) for s in (-1, 1)]
    P.append(softbox('seat', (0.42, 0.40, 0.09), radius=0.04, step=0.02, mat=M['red'], loc=(0, 0, 0.685), deform=tuft(2, 1, 2, 2, 0.014, False)))
    P.append(at(softbox('back', (0.42, 0.07, 0.30), radius=0.032, step=0.02, mat=M['red'], deform=tuft(1, -1, 2, 2, 0.018, False)), (0, 0.185, 0.84), RX(-10)))
    return P, 'A red bar stool on a steel stem', {}


def b_island():
    """the island: black fronts, a thick grey stone top that runs down one end, a fruit bowl"""
    M, P = Lz(), []
    L, d, h = 2.6, 1.0, 0.92
    P += [rb(M, 'brick1', (L, d, 0.06), (0, 0, h - 0.03), 0.004), rb(M, 'brick1', (0.06, d, h - 0.06), (-L / 2 + 0.03, 0, (h - 0.06) / 2), 0.004), rb(M, 'matte', (L - 0.12, 0.62, h - 0.16), (0.02, 0.15, 0.1 + (h - 0.16) / 2), 0.004), rb(M, 'lacq', (L - 0.16, 0.54, 0.1), (0.02, 0.15, 0.05), 0.002)]
    w = (L - 0.14) / 3
    for k in range(3):                                    # drawers on the cook's side (+Y)
        x = -L / 2 + 0.09 + w * (k + 0.5)
        for z, q in ((0.70, 0.22), (0.34, 0.46)):
            P.append(rb(M, 'matte', (w - 0.006, 0.022, q), (x, 0.471, z), 0.003))
            P += [rb(M, 'bar', (w - 0.2, 0.014, 0.016), (x, 0.512, z + q / 2 - 0.05), 0.005)] + [rb(M, 'bar', (0.012, 0.03, 0.012), (x + s * (w / 2 - 0.15), 0.496, z + q / 2 - 0.05), 0.002) for s in (-1, 1)]
    P.append(turned(M, 'lacq', [(0, 0), (0.07, 0), (0.15, 0.05), (0.18, 0.1), (0.172, 0.1), (0.14, 0.055), (0, 0.014)], (0.5, 0.05, h), None, 48))
    for k in range(7):
        a, r = k * 2.4, 0.085 if k else 0.0
        P.append(turned(M, 'redlac', [(0, 0), (0.024, 0.002), (0.038, 0.028), (0.034, 0.056), (0.01, 0.064), (0, 0.058)], (0.5 + r * math.cos(a), 0.05 + r * math.sin(a), h + 0.03 + 0.03 * (k == 0) + 0.012 * (k > 0)), RX(8 * k), 22))
    return P, 'A black island with a grey stone top', {}


def dchair(M, x, y, rz):
    P = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += splay(M, sx * 0.17, sy * 0.17, 0.43, out=0.035, r=0.014)
    P += [softbox('s', (0.47, 0.46, 0.08), radius=0.034, step=0.03, mat=M['red'], loc=(0, 0, 0.46), deform=C.cushion_deform(0.01, 0.006, 0.003)), at(softbox('b', (0.46, 0.065, 0.42), radius=0.03, step=0.024, mat=M['red'], deform=tuft(1, -1, 2, 2, 0.016, False)), (0, 0.215, 0.70), RX(-9)), at(rb(M, 'blackw', (0.40, 0.02, 0.36), (0, 0, 0), 0.006), (0, 0.255, 0.69), RX(-9))]
    return [at(o, (x, y, 0), RZ(rz)) for o in P]


def b_dtable():
    """the dining table for six: a black slab on two leaning frames, red chairs, white plates, a low bowl of red roses"""
    M, P = Lz(), []
    L, W, H = 2.2, 1.0, 0.75
    P.append(rb(M, 'blackw', (L, W, 0.04), (0, 0, H - 0.02), 0.006))
    for s in (-1, 1):
        q = [(s * 0.72, -0.40, 0.015), (s * 0.86, -0.36, H - 0.05), (s * 0.86, 0.36, H - 0.05), (s * 0.72, 0.40, 0.015), (s * 0.72, -0.40, 0.015)]
        P += [at(rb(M, 'matte', (0.06, 0.02, math.dist(a, b) + 0.02), (0, 0, 0), 0.003), tuple((a[i] + b[i]) / 2 for i in range(3)), RX(-math.degrees(math.atan2(b[1] - a[1], b[2] - a[2])))) if abs(b[2] - a[2]) > 0.1 else rb(M, 'matte', (0.06, math.dist(a, b), 0.02), tuple((a[i] + b[i]) / 2 for i in range(3)), 0.003) for a, b in zip(q, q[1:])]
    for k in range(3):
        for s in (-1, 1):
            x = (k - 1) * 0.68
            P += dchair(M, x, s * 0.66, 0 if s > 0 else 180)
            P += [turned(M, 'sheetw', [(0, 0), (0.08, 0), (0.13, 0.012), (0.132, 0.016), (0.08, 0.006), (0, 0.005)], (x, s * 0.30, H), None, 40), turned(M, 'throwg', [(0, 0.006), (0.05, 0.006), (0.085, 0.02), (0.087, 0.024), (0.05, 0.012), (0, 0.011)], (x, s * 0.30, H), None, 32)]
            P += [rb(M, 'bar', (0.012, 0.19, 0.003), (x + q, s * 0.30, H + 0.002), 0.001) for q in (-0.165, 0.165)]
            P.append(turned(M, 'coffeeglass', [(0, 0), (0.03, 0), (0.003, 0.006), (0.003, 0.08), (0.034, 0.12), (0.03, 0.18)], (x + 0.17, s * 0.15, H), None, 22))
    P.append(turned(M, 'lacq', [(0, 0), (0.07, 0), (0.12, 0.04), (0.125, 0.08), (0.115, 0.08), (0, 0.06)], (0, 0, H), None, 40))
    for k in range(24):
        a, r = k * 2.4, 0.105 * math.sqrt((k + 0.4) / 24)
        z = H + 0.10 + 0.05 * (1 - (r / 0.105) ** 2)
        P.append(turned(M, 'redlac', [(0, 0), (0.018, 0.004), (0.026, 0.018), (0.022, 0.03), (0.014, 0.024), (0.016, 0.034), (0.006, 0.028), (0, 0.032)], (r * math.cos(a), r * math.sin(a), z), RX(-25 * r / 0.1 * math.sin(a)) @ RY(25 * r / 0.1 * math.cos(a)), 12))
    return P, 'A black dining table with six red chairs', {}


def b_bed():
    """her bed: a tall red tufted headboard between black wings, a black platform with a line of light under it, white sheets, a grey throw"""
    M, P = Lz(), []
    W, L = 2.05, 2.15
    y1 = L / 2 + 0.06                                     # the headboard's face
    P += [rb(M, 'blackw', (W + 0.34, L + 0.2, 0.14), (0, 0, 0.20), 0.01), rb(M, 'lacq', (W, L - 0.1, 0.13), (0, 0.02, 0.065), 0.004)]
    P += [pipe(M, 'whitel', [(-W / 2 - 0.05, -L / 2, 0.125), (W / 2 + 0.05, -L / 2, 0.125)], 0.008)] + [pipe(M, 'whitel', [(s * (W / 2 + 0.08), -L / 2, 0.125), (s * (W / 2 + 0.08), L / 2 - 0.1, 0.125)], 0.008) for s in (-1, 1)]
    P.append(softbox('head', (2.5, 0.16, 1.15), radius=0.05, step=0.024, mat=M['red'], loc=(0, y1 + 0.09, 0.88), deform=tuft(1, -1, 10, 5, 0.04, True)))
    for s in (-1, 1):
        P += [rb(M, 'blackw', (0.62, 0.06, 1.5), (s * 1.57, y1 + 0.13, 0.75), 0.008), rb(M, 'bar', (0.012, 0.07, 1.5), (s * 1.258, y1 + 0.125, 0.75), 0.002)]
    P.append(softbox('mat', (W, L, 0.28), radius=0.07, step=0.09, mat=M['sheetw'], loc=(0, 0, 0.41)))
    r = np.random.default_rng(4)
    ph = r.uniform(0, TAU, 8)

    def fold(co, half, rr):
        co = co.copy()
        x, y = co[:, 0], co[:, 1]
        t = np.clip(co[:, 2] / half[2], 0, 1)
        co[:, 2] += t * (0.014 * np.sin(5 * x + 3 * y + ph[0]) + 0.010 * np.sin(11 * x - 6 * y + ph[1]) + 0.006 * np.sin(19 * y + 7 * x + ph[2]))
        return co
    P.append(softbox('duvet', (W + 0.14, L * 0.68, 0.17), radius=0.08, step=0.045, mat=M['sheetw'], loc=(0, -L * 0.17, 0.535), deform=fold))
    P.append(softbox('turn', (W + 0.19, 0.36, 0.10), radius=0.04, step=0.05, mat=M['throwg'], loc=(0, L * 0.17 - 0.12, 0.625)))
    P.append(softbox('throw', (W + 0.23, 0.66, 0.235), radius=0.09, step=0.045, mat=M['throwg'], loc=(0, -L / 2 + 0.44, 0.555)))
    for x, y, m, w, h, lean in ((-0.5, 0.86, 'sheetw', 0.74, 0.5, 58), (0.5, 0.86, 'sheetw', 0.74, 0.5, 58), (-0.48, 0.70, 'throwg', 0.62, 0.46, 60), (0.48, 0.70, 'throwg', 0.62, 0.46, 60), (0.0, 0.56, 'red', 0.5, 0.34, 62)):
        P.append(at(softbox('pi', (w, h, 0.18), radius=0.08, step=0.035, mat=M[m], deform=C.pillow_deform(1.05, 0.07, 3.0, 0.08, int(x * 9) + 20), uv=0.4), (x, y, 0.58 + h * 0.42), RX(lean)))
    return P, "A black platform bed with a tall red tufted headboard", {}



D.MAKE.update({
    'cvb': lambda: flat('jk_canvasblack', (0.018, 0.018, 0.021), 0.8), 'cvw': lambda: flat('jk_canvaswhite', (0.80, 0.78, 0.75), 0.85),
    'pr0': lambda: flat('jk_paintred', (0.50, 0.012, 0.012), 0.42), 'pr1': lambda: flat('jk_paintwine', (0.17, 0.006, 0.010), 0.45), 'pg0': lambda: flat('jk_paintgrey', (0.30, 0.31, 0.33), 0.5),
    'pg1': lambda: flat('jk_paintdark', (0.075, 0.078, 0.085), 0.5), 'pw': lambda: flat('jk_paintwhite', (0.84, 0.83, 0.81), 0.45), 'walnutj': lambda: pbr('jk_walnutshelf', asset='Wood051', tint=(0.20, 0.105, 0.055), mix=0.85, rough=0.45, normal=0.6, size=512), 'bkgrey': lambda: flat('jk_bookgrey', (0.16, 0.165, 0.18), 0.6), 'bkbrown': lambda: flat('jk_bookbrown', (0.20, 0.085, 0.035), 0.6), 'bknavy': lambda: flat('jk_booknavy', (0.03, 0.05, 0.12), 0.6),
    'pgold': lambda: flat('jk_goldleaf', (0.72, 0.46, 0.16), 0.28, metal=1.0),
})


def ribbons(M, f, n, x0, x1, z0, z1, y, mats, seed=0, rad=(0.004, 0.010)):
    """strokes of thick paint: n lines that run together along f(x, k 0..1), kept inside the canvas"""
    r, P = random.Random(seed), []
    for i in range(n):
        k, run, m = (i + r.uniform(0.2, 0.8)) / n, [], mats[min(len(mats) - 1, int(len(mats) * ((i / n + r.uniform(-0.06, 0.06)) % 1)))]
        a = r.uniform(*rad)
        for j in range(33):
            x = x0 + (x1 - x0) * j / 32
            z = f(x, k)
            if z0 + a < z < z1 - a: run.append((x, y - a * 0.3, z))
            else:
                if len(run) > 2: P.append(pipe(M, m, run, a))
                run = []
        if len(run) > 2: P.append(pipe(M, m, run, a))
    return P


def b_art1():
    """three tall black canvases over her dresser with one wave of red, grey, white and gold paint running through all of them"""
    M, P = Lz(), []
    for c in (-0.80, 0.0, 0.80):
        P += [rb(M, 'cvb', (0.72, 0.035, 1.5), (c, 0, 0), 0.004)]
        P += [rb(M, 'bar', (0.745, 0.05, 0.010), (c, 0.004, s * 0.757), 0.002) for s in (-1, 1)] + [rb(M, 'bar', (0.010, 0.05, 1.524), (c + s * 0.367, 0.004, 0), 0.002) for s in (-1, 1)]
        w = lambda x, k: 0.30 * math.sin(1.75 * x + 0.5) + (k - 0.5) * (0.62 + 0.42 * math.sin(2.3 * x - 0.7)) + 0.05 * math.sin(6 * x + 9 * k)
        P += ribbons(M, w, 46, c - 0.352, c + 0.352, -0.745, 0.745, -0.0175, ('pg1', 'pg0', 'pw', 'pg0', 'pr1', 'pr0', 'pr0', 'pr0', 'pgold', 'pr1', 'pg1'), 5)
        v = lambda x, k: -0.42 + 0.22 * math.sin(2.1 * x + 2.4) + (k - 0.5) * 0.20
        P += ribbons(M, v, 9, c - 0.352, c + 0.352, -0.745, 0.745, -0.0175, ('pg1', 'pgold', 'pg0'), 8, (0.003, 0.006))
    return P, "Three black canvases with one wave of paint through them", {'origin': (0, 0, 0)}


def b_art2():
    """a red sun going down behind the hills, two palms in front of it: a white canvas in a black frame"""
    M, P = Lz(), []
    W, H = 2.3, 1.4
    P += [rb(M, 'cvw', (W, 0.02, H), (0, 0.01, 0), 0.002)] + [rb(M, 'blackw', (W + 0.10, 0.055, 0.05), (0, 0, s * (H / 2 + 0.025)), 0.006) for s in (-1, 1)] + [rb(M, 'blackw', (0.05, 0.055, H), (s * (W / 2 + 0.025), 0, 0), 0.006) for s in (-1, 1)]
    cx, cz, R = 0.28, 0.08, 0.46
    for i in range(46):                                   # the sun, laid on in level strokes
        z = -R + (i + 0.5) * 2 * R / 46
        h = math.sqrt(R * R - z * z)
        P.append(pipe(M, ('pr0', 'pr0', 'pr0', 'pr1')[(i * 7) % 11 % 4], [(cx + h * t, 0.0, cz + z) for t in (-1, -0.5, 0, 0.5, 1)], 0.0112))
    for b, (z, amp, ph, ms) in enumerate(((-0.20, 0.10, 0.4, ('pg0', 'pg0', 'pw')), (-0.36, 0.09, 2.2, ('pg1', 'pg0')), (-0.52, 0.06, 4.0, ('cvb', 'cvb', 'pg1')))):   # three hills, the near one the darkest
        P += ribbons(M, lambda x, k: z + amp * math.sin(2.2 * x + ph) + 0.03 * math.sin(5 * x + ph) - k * 0.17, 15, -W / 2 + 0.01, W / 2 - 0.01, -H / 2, H / 2, -0.012 - 0.012 * b, ms, 20 + b, (0.0075, 0.010))
    for px, top, lean in ((-0.55, 0.40, 0.10), (-0.22, 0.20, -0.06)):   # the palms
        y = -0.030
        P.append(pipe(M, 'cvb', [(px + lean * t * t, y, -0.52 + (top + 0.52) * t) for t in [j / 8 for j in range(9)]], 0.010))
        tx = px + lean
        for q in range(11):
            a = math.radians(-28 + q * 236 / 10)
            L = 0.27 + 0.04 * math.sin(q * 2.3)
            rib = [(tx + L * t * math.cos(a), y - 0.002, top + L * t * math.sin(a) - 0.22 * t * t) for t in [j / 6 for j in range(7)]]
            P.append(pipe(M, 'cvb', rib, 0.004))
            for j in range(1, 7):
                for g in (0.0, 0.5):
                    u = rib[j - 1]; v = rib[j]
                    x, z = u[0] + (v[0] - u[0]) * g, u[2] + (v[2] - u[2]) * g
                    P.append(pipe(M, 'cvb', [(x, y - 0.002, z), (x + 0.018 * math.cos(a), y - 0.002, z - 0.055 * (1.25 - j / 7))], 0.0028))
    return P, "A red sun over the hills, with palms", {'origin': (0, 0, 0)}



def b_art3():
    """the city at night in upright strokes, white and grey on black, a red moon behind it"""
    M, P, r = Lz(), [], random.Random(11)
    W, H = 2.0, 1.0
    P += [rb(M, 'cvb', (W, 0.02, H), (0, 0.01, 0), 0.002)] + [rb(M, 'bar', (W + 0.05, 0.045, 0.025), (0, 0, s * (H / 2 + 0.0125)), 0.004) for s in (-1, 1)] + [rb(M, 'bar', (0.025, 0.045, H), (s * (W / 2 + 0.0125), 0, 0), 0.004) for s in (-1, 1)]
    P.append(turned(M, 'pr0', [(0, 0), (0.205, 0), (0.21, 0.003), (0.205, 0.006), (0, 0.006)], (0.42, 0.0, 0.16), RX(90), 72))
    x = -W / 2 + 0.03
    while x < W / 2 - 0.06:                               # a tower at a time: its width, its height, the strokes that draw it
        w = r.uniform(0.07, 0.17)
        h = (0.16 + 0.50 * math.exp(-((x + 0.25) / 0.42) ** 2)) * r.uniform(0.62, 1.12)
        m, n = r.choice(('pw', 'pg0', 'pg0', 'pg1')), int(w / 0.0115)
        step = r.random() < 0.4
        for i in range(n):
            q = x + i * 0.0115
            if q > W / 2 - 0.03: break
            t = -0.40 + h * (1 if not step or 0.25 < i / n < 0.75 else 0.84)
            P.append(pipe(M, m, [(q, -0.012, -0.40), (q, -0.012, t)], 0.0042))
        if r.random() < 0.3: P.append(pipe(M, m, [(x + w / 2, -0.012, -0.40 + h), (x + w / 2, -0.012, -0.34 + h)], 0.003))
        x += w + 0.010
    P += [pipe(M, 'pg1' if k else 'pw', [(-W / 2 + 0.02, -0.008, -0.415 - 0.016 * k), (W / 2 - 0.02, -0.008, -0.415 - 0.016 * k)], 0.0045) for k in range(5)]
    return P, "The city at night, a red moon", {'origin': (0, 0, 0)}


def b_shelf():
    """Jackie's shelves: black steel uprights, thick walnut boards with a line of light under each, and her things on them"""
    M, P, r = Lz(), [], random.Random(3)
    W, D, H = 2.4, 0.34, 2.12
    wal = lambda size, at_: rb(M, 'walnutj', size, at_, 0.004)
    for x in (-W / 2 + 0.015, -0.4, 0.4, W / 2 - 0.015):
        P += [rb(M, 'matte', (0.028, 0.028, H), (x, y, H / 2), 0.002) for y in (-D / 2 + 0.014, D / 2 - 0.014)]
    Z = (0.10, 0.62, 1.00, 1.38, 1.76, 2.10)
    for k, z in enumerate(Z):
        P.append(wal((W - 0.002, D + 0.01, 0.036), (0, 0, z)))
        if k: P.append(pipe(M, 'whitel', [(-W / 2 + 0.05, D / 2 - 0.05, z - 0.021), (W / 2 - 0.05, D / 2 - 0.05, z - 0.021)], 0.004))
    for x in (-0.8, 0.0, 0.8):                            # cupboards along the bottom
        P += [rb(M, 'blackw', (0.74, 0.30, 0.46), (x, 0.01, 0.36), 0.004)] + [rb(M, 'blackw', (0.362, 0.018, 0.45), (x + s * 0.184, -0.150, 0.36), 0.004) for s in (-1, 1)] + [rb(M, 'pgold', (0.008, 0.014, 0.16), (x + s * 0.022, -0.164, 0.40), 0.002) for s in (-1, 1)]
    top = lambda k: Z[k] + 0.018

    def books(x0, x1, z, lean=False):
        x = x0
        while x < x1 - 0.02:
            t, h, d = r.uniform(0.018, 0.046), r.uniform(0.19, 0.285), r.uniform(0.15, 0.20)
            if x + t > x1: break
            c, y = r.choice(('lacq', 'redlac', 'bkgrey', 'sheetw', 'bkbrown', 'bknavy', 'lacq', 'bkgrey')), -0.02
            P.append(rb(M, 'sheetw', (t - 0.006, d - 0.008, h - 0.010), (x + t / 2, y + 0.003, z + h / 2), 0.001))      # the pages
            P.extend(rb(M, c, (0.003, d, h), (x + (0.0015 if s < 0 else t - 0.0015), y, z + h / 2), 0.001) for s in (-1, 1))
            P.append(rb(M, c, (t, 0.006, h), (x + t / 2, y - d / 2, z + h / 2), 0.002))
            for q in (0.16, 0.80): P.append(rb(M, 'pgold' if c != 'sheetw' else 'lacq', (t * 0.8, 0.001, 0.004), (x + t / 2, y - d / 2 - 0.0033, z + h * q), 0.0))
            x += t + 0.0012

    def flat_books(x, z, n):
        for i in range(n):
            w, t = 0.27 - i * 0.018, r.uniform(0.022, 0.036)
            c = ('lacq', 'sheetw', 'redlac', 'bkgrey')[i % 4]
            P.append(at(rb(M, 'sheetw', (w - 0.01, 0.19, t - 0.007), (0, 0, 0), 0.001), (x, -0.01, z + t / 2), RZ(r.uniform(-5, 5))))
            P.extend(at(rb(M, c, (w, 0.20, 0.003), (0, 0, s * (t / 2 - 0.0015)), 0.001), (x, -0.01, z + t / 2)) for s in (-1, 1))
            z += t
        return z
    # first board: the turntable, its records, the speakers
    z = top(1)
    P += [rb(M, 'blackw', (0.46, 0.31, 0.07), (0.0, -0.005, z + 0.045), 0.008)] + [turned(M, 'lacq', [(0, 0), (0.018, 0), (0.016, 0.012), (0, 0.012)], (a, b, z), None, 16) for a in (-0.19, 0.19) for b in (-0.12, 0.11)]
    P += [turned(M, 'bar', [(0, 0), (0.142, 0), (0.144, 0.012), (0, 0.012)], (-0.05, -0.005, z + 0.080), None, 60), turned(M, 'lacq', [(0, 0), (0.138, 0), (0.138, 0.0025), (0, 0.0025)], (-0.05, -0.005, z + 0.092), None, 60), turned(M, 'redlac', [(0, 0), (0.046, 0), (0.046, 0.001), (0, 0.001)], (-0.05, -0.005, z + 0.0945), None, 40)]
    P += [ring(M, 'bkgrey', q, 0.0007, (-0.05, -0.005, z + 0.0947), None, 60) for q in (0.06, 0.082, 0.104, 0.126)]
    P += [turned(M, 'bar', [(0, 0), (0.022, 0), (0.020, 0.034), (0, 0.034)], (0.165, 0.085, z + 0.08), None, 26), pipe(M, 'bar', [(0.165, 0.085, z + 0.108), (0.150, -0.03, z + 0.108), (0.075, -0.085, z + 0.100)], 0.004), rb(M, 'lacq', (0.018, 0.03, 0.010), (0.070, -0.089, z + 0.099), 0.002)]
    for x in (-0.55, 0.55):
        P += [rb(M, 'lacq', (0.19, 0.24, 0.31), (x, 0.0, z + 0.155), 0.010)]
        for dz, a in ((0.10, 0.068), (0.225, 0.030)):
            P += [turned(M, 'bkgrey', [(a, 0), (a + 0.006, 0.004), (a, 0.007), (a * 0.80, 0.002), (a * 0.36, -0.018 * a / 0.07), (a * 0.30, -0.008), (0, -0.002)], (x, -0.121, z + dz), RX(90), 40)]
    for s in (-1, 1):                                      # records standing in their sleeves
        for i in range(24):
            P.append(at(rb(M, ('lacq', 'bkgrey', 'redlac', 'sheetw', 'bknavy', 'bkbrown')[r.randrange(6)], (0.0045, 0.30, 0.305), (0, 0, 0), 0.0008), (s * 1.06 - 0.10 + i * 0.0085, 0.005, z + 0.153), RY(r.uniform(-1.5, 1.5))))
    # second board: books, a camera, a framed picture
    z = top(2)
    books(-1.16, -0.45, z); books(0.62, 1.15, z)
    P += [rb(M, 'lacq', (0.145, 0.062, 0.088), (-0.18, -0.03, z + 0.044), 0.010), rb(M, 'bar', (0.143, 0.060, 0.022), (-0.18, -0.03, z + 0.088), 0.006), rb(M, 'lacq', (0.044, 0.050, 0.026), (-0.18, -0.03, z + 0.110), 0.006),
          turned(M, 'lacq', [(0, 0), (0.034, 0), (0.034, 0.020), (0.031, 0.022), (0.031, 0.050), (0.027, 0.052), (0.024, 0.044), (0, 0.040)], (-0.18, -0.060, z + 0.045), RX(90), 40), ring(M, 'redlac', 0.0325, 0.0014, (-0.18, -0.093, z + 0.045), RX(90), 40)]
    flat_books(0.18, z, 4)
    # third board: the headphones on their stand, two awards, books lying down
    z = top(3)
    P += [turned(M, 'blackw', [(0, 0), (0.075, 0), (0.075, 0.014), (0, 0.016)], (-0.80, 0, z), None, 40), pipe(M, 'bar', [(-0.80, 0.02, z), (-0.80, 0.02, z + 0.235)], 0.006), pipe(M, 'lacq', [(-0.80 + 0.088 * math.cos(q), 0, z + 0.145 + 0.108 * math.sin(q)) for q in [math.pi * j / 18 for j in range(19)]], 0.0085)]
    for s in (-1, 1): P += [at(turned(M, 'lacq', [(0, -0.018), (0.040, -0.018), (0.044, -0.006), (0.044, 0.010), (0.036, 0.018), (0, 0.018)], (0, 0, 0), None, 36), (-0.80 + s * 0.086, 0, z + 0.125), RY(90)), at(turned(M, 'redlac', [(0, 0), (0.030, 0), (0.030, 0.002), (0, 0.002)], (0, 0, 0), None, 32), (-0.80 + s * 0.1045, 0, z + 0.125), RY(90 * s))]
    for x, h in ((-0.10, 0.25), (0.13, 0.20)):             # cups
        P += [rb(M, 'lacq', (0.085, 0.085, 0.045), (x, 0, z + 0.0225), 0.004), rb(M, 'pgold', (0.05, 0.002, 0.020), (x, -0.0435, z + 0.023), 0.0), turned(M, 'pgold', [(0, 0), (0.030, 0), (0.028, 0.008), (0.008, 0.022), (0.007, 0.05), (0.016, 0.062), (0.040, 0.092), (0.047, 0.135), (0.049, h - 0.05), (0.045, h - 0.05), (0.043, 0.135), (0.034, 0.095), (0, 0.075)], (x, 0, z + 0.045), None, 44)]
        P += [pipe(M, 'pgold', [(x + s * 0.044, 0, z + 0.045 + h - 0.066), (x + s * 0.074, 0, z + 0.045 + h - 0.072), (x + s * 0.070, 0, z + 0.045 + h - 0.110), (x + s * 0.040, 0, z + 0.045 + h - 0.125)], 0.0035) for s in (-1, 1)]
    e = flat_books(0.80, z, 5)
    P += [turned(M, 'redlac', [(0, 0), (0.030, 0), (0.052, 0.030), (0.050, 0.070), (0.022, 0.110), (0.020, 0.125), (0.026, 0.132), (0.018, 0.130), (0, 0.10)], (0.80, -0.01, e), None, 40)]
    # top: more books, a globe
    z = top(4)
    books(-0.36, 0.30, z); books(0.45, 0.90, z)
    P += [turned(M, 'blackw', [(0, 0), (0.07, 0), (0.066, 0.014), (0.012, 0.022), (0.010, 0.05), (0, 0.05)], (-0.80, 0, z), None, 40), turned(M, 'bkgrey', [(0.112 * math.cos(q), 0.112 * math.sin(q)) for q in [-math.pi / 2 + math.pi * j / 28 for j in range(29)]], (-0.80, 0, z + 0.165), RY(23), 44)]
    P += [at(ring(M, 'pgold', 0.1125 * math.cos(q), 0.0012, (0, 0, 0), None, 48), (-0.80 + 0.1125 * math.sin(q) * math.sin(math.radians(23)), 0, z + 0.165 + 0.1125 * math.sin(q) * math.cos(math.radians(23))), RY(23)) for q in (-0.9, -0.45, 0, 0.45, 0.9)]
    P += [pipe(M, 'pgold', [(-0.80 + 0.124 * math.cos(q), 0, z + 0.165 + 0.124 * math.sin(q)) for q in [math.radians(-90 - 23 + 180 * j / 20) for j in range(21)]], 0.004)]
    return P, "Jackie's shelves, with her things on them", {}


BUILDERS = {'jk_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and getattr(f, '__module__', '') == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)

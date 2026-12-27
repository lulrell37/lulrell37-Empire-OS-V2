"""Eastside, the working-class blocks next to downtown (src/eastsidePlan.js places them): rowhouses with marble steps, their yards and alleys, the corner store, the carryout,
the laundromat, the barber, the church, the rec centre, the flats, the school, the metro stop, the garden and what stands on the pavement.
    .tools/blender.sh -b -t 4 --python tools/city/eastside.py -- es_brick2a
Fronts face -Y (the game's +Z), origin = the middle of the building on the pavement. Looked up first (2026-12-26): rows are two or three storeys, two or three bays, 12-14 ft wide; white
marble steps on a marble-faced base; carved or pressed-metal cornices; cast "form" stone over brick from the 1940s; porch fronts from the 1910s; wood screens painted with a scene; boarded
houses in most blocks. All names, signs and pictures are our own.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import civic as V
from civic import F, C, ST, Wall, box, at, flat, glow, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, acunit
from schools import bake, skin, soldier, letters
from works import beam

BR = lambda n, t, mix=0.62, a='Bricks101': (lambda: C.pbr(n, asset=a, tint=t, mix=mix, rough=0.88, normal=1.1))
PT = lambda n, t, r=0.45: (lambda: flat(n, t, r, coat=0.15))
F.Lazy.MAKE.update({
    'bk_red': BR('es_brick_red', (0.33, 0.145, 0.105)), 'bk_deep': BR('es_brick_deep', (0.2, 0.085, 0.07), 0.72), 'bk_orange': BR('es_brick_orange', (0.4, 0.21, 0.145), 0.68),
    'bk_iron': BR('es_brick_iron', (0.37, 0.305, 0.235), 0.82), 'bk_back': BR('es_brick_back', (0.29, 0.155, 0.125), 0.68),
    'bk_white': BR('es_paint_white', (0.75, 0.73, 0.67), 0.93), 'bk_sage': BR('es_paint_sage', (0.29, 0.36, 0.28), 0.94), 'bk_blue': BR('es_paint_blue', (0.17, 0.26, 0.36), 0.94),
    'bk_gold': BR('es_paint_gold', (0.56, 0.47, 0.31), 0.95), 'bk_plum': BR('es_paint_plum', (0.26, 0.08, 0.1), 0.94), 'bk_grey': BR('es_paint_grey', (0.3, 0.3, 0.3), 0.94),
    'fs_a': lambda: C.pbr('es_formstone_a', asset='Rock030', tint=(0.5, 0.47, 0.42), mix=0.85, rough=0.95, normal=1.3), 'fs_b': lambda: C.pbr('es_formstone_b', asset='Rock030', tint=(0.42, 0.37, 0.31), mix=0.85, rough=0.95, normal=1.3),
    'fs_c': lambda: C.pbr('es_formstone_c', asset='Rock030', tint=(0.36, 0.36, 0.36), mix=0.85, rough=0.95, normal=1.3), 'mortar': lambda: C.pbr('es_mortar', asset='Concrete034', tint=(0.55, 0.52, 0.46), rough=0.95, normal=0.7),
    'marble': lambda: C.pbr('es_marble', asset='Concrete034', tint=(0.56, 0.535, 0.47), rough=0.88, normal=0.9), 'concr': lambda: C.pbr('es_concrete', asset='Concrete034', tint=(0.5, 0.49, 0.46), rough=0.92, normal=0.8),
    'vinyl': PT('es_vinyl', (0.78, 0.77, 0.73)), 'sashw': PT('es_sash_white', (0.66, 0.64, 0.58), 0.6), 'sashd': PT('es_sash_dark', (0.05, 0.055, 0.06)), 'corn_w': PT('es_cornice_white', (0.68, 0.66, 0.6), 0.55), 'corn_g': PT('es_cornice_green', (0.06, 0.15, 0.11), 0.5),
    'corn_b': PT('es_cornice_brown', (0.13, 0.07, 0.045), 0.5), 'corn_k': PT('es_cornice_black', (0.03, 0.03, 0.035), 0.45), 'corn_r': PT('es_cornice_red', (0.3, 0.05, 0.04), 0.5), 'd_red': PT('es_door_red', (0.36, 0.03, 0.03), 0.35), 'd_blue': PT('es_door_blue', (0.03, 0.1, 0.26), 0.35),
    'd_green': PT('es_door_green', (0.02, 0.13, 0.08), 0.35), 'd_black': PT('es_door_black', (0.02, 0.02, 0.022), 0.3), 'd_wood': lambda: C.pbr('es_door_wood', asset='Wood049', tint=(0.27, 0.13, 0.06), mix=0.6, rough=0.5, normal=0.6), 'd_white': PT('es_door_white', (0.7, 0.69, 0.65), 0.4), 'd_yellow': PT('es_door_yellow', (0.72, 0.42, 0.05), 0.35),
    'ironk': lambda: flat('es_iron', (0.018, 0.018, 0.02), 0.5, metal=0.5), 'galv': lambda: C.pbr('es_galv', asset='Metal032', tint=(0.5, 0.52, 0.53), mix=0.85, rough=0.45, metal=0.7, normal=0.5), 'gutter': lambda: flat('es_gutter', (0.6, 0.59, 0.55), 0.45, metal=0.1),
    'tar': lambda: C.pbr('es_tar', asset='Asphalt010', tint=(0.1, 0.1, 0.105), mix=0.8, rough=0.95, normal=0.7), 'silver': lambda: C.pbr('es_silver_roof', asset='Concrete034', tint=(0.5, 0.51, 0.52), mix=0.8, rough=0.7, normal=0.6), 'shingle': lambda: C.pbr('es_shingle', asset='RoofingTiles003', tint=(0.16, 0.14, 0.13), mix=0.7, rough=0.95, normal=1.2),
    'ply': lambda: C.pbr('es_plywood', asset='Wood051', tint=(0.52, 0.41, 0.265), mix=0.92, rough=0.95, normal=0.8), 'plyg': lambda: C.pbr('es_plywood_grey', asset='Wood051', tint=(0.38, 0.355, 0.31), mix=0.92, rough=0.98, normal=0.9), 'pine': lambda: C.pbr('es_pine', asset='Wood051', tint=(0.4, 0.29, 0.18), mix=0.55, rough=0.9, normal=0.9),
    'fencew': lambda: C.pbr('es_fence_wood', asset='Wood051', tint=(0.3, 0.24, 0.18), mix=0.6, rough=0.95, normal=1.0), 'lace': lambda: flat('es_curtain_lace', (0.74, 0.72, 0.66), 0.95), 'curt_a': lambda: C.pbr('es_curtain_a', asset='Fabric026', tint=(0.32, 0.1, 0.1), mix=0.9, rough=0.95, normal=0.4), 'curt_b': lambda: C.pbr('es_curtain_b', asset='Fabric026', tint=(0.12, 0.2, 0.3), mix=0.9, rough=0.95, normal=0.4),
    'aw_g': lambda: flat('es_awning_green', (0.03, 0.2, 0.11), 0.4, metal=0.1), 'aw_w': lambda: flat('es_awning_white', (0.72, 0.71, 0.67), 0.4, metal=0.1), 'aw_r': lambda: flat('es_awning_red', (0.42, 0.04, 0.03), 0.4, metal=0.1), 'aw_b': lambda: flat('es_awning_blue', (0.03, 0.09, 0.27), 0.4, metal=0.1),
    'porchl': lambda: glow('warm_porch', (0.95, 0.8, 0.55), (1.0, 0.72, 0.38), 1.6), 'openr': lambda: glow('neon_red_open', (0.8, 0.06, 0.04), (1.0, 0.07, 0.04), 2.2), 'openb': lambda: glow('neon_blue_open', (0.1, 0.24, 0.9), (0.1, 0.3, 1.0), 1.8),
    'sg_r': lambda: glow('es_sign_red', (0.62, 0.05, 0.04), (0.9, 0.1, 0.06), 0.35), 'sg_y': lambda: glow('es_sign_yellow', (0.95, 0.66, 0.1), (1.0, 0.7, 0.14), 0.5), 'sg_w': lambda: glow('es_sign_white', (0.9, 0.88, 0.82), (1.0, 0.95, 0.85), 0.5), 'sg_b': lambda: glow('es_sign_blue', (0.04, 0.16, 0.5), (0.05, 0.2, 0.7), 0.35), 'sg_g': lambda: glow('es_sign_green', (0.03, 0.3, 0.13), (0.04, 0.45, 0.18), 0.35),
    'sofa': PT('es_sofa_cloth', (0.115, 0.082, 0.055), 0.97), 'tick': PT('es_ticking', (0.36, 0.32, 0.245), 0.95),
    'ink': PT('es_ink', (0.03, 0.03, 0.035), 0.6), 'cs_a': PT('es_can_green', (0.03, 0.12, 0.07), 0.55), 'cs_b': PT('es_can_blue', (0.03, 0.1, 0.3), 0.55), 'cs_k': PT('es_can_black', (0.03, 0.03, 0.033), 0.6), 'milk': PT('es_crate', (0.1, 0.2, 0.55), 0.5), 'kidp': PT('es_kid_pink', (0.8, 0.16, 0.35), 0.4), 'kidy': PT('es_kid_yellow', (0.9, 0.6, 0.06), 0.4),
    'mu_sky': PT('es_mural_sky', (0.06, 0.18, 0.34), 0.75), 'mu_sun': PT('es_mural_sun', (0.9, 0.42, 0.07), 0.75), 'mu_red': PT('es_mural_red', (0.55, 0.07, 0.06), 0.75), 'mu_teal': PT('es_mural_teal', (0.03, 0.3, 0.3), 0.75), 'mu_gold': PT('es_mural_gold', (0.85, 0.58, 0.12), 0.75), 'mu_brown': PT('es_mural_brown', (0.22, 0.09, 0.045), 0.75), 'mu_cream': PT('es_mural_cream', (0.82, 0.74, 0.58), 0.75), 'mu_plum': PT('es_mural_plum', (0.2, 0.05, 0.2), 0.75),
    'curta': lambda: C.pbr('es_court', asset='Asphalt010', tint=(0.1, 0.2, 0.32), mix=0.9, rough=0.95, normal=0.5), 'courtr': lambda: C.pbr('es_court_red', asset='Asphalt010', tint=(0.4, 0.1, 0.07), mix=0.9, rough=0.95, normal=0.5), 'stainr': lambda: glow('warm_stained_a', (0.5, 0.04, 0.05), (0.9, 0.1, 0.08), 0.5), 'stainb': lambda: glow('warm_stained_b', (0.04, 0.1, 0.5), (0.1, 0.25, 1.0), 0.5), 'staing': lambda: glow('warm_stained_c', (0.7, 0.42, 0.06), (1.0, 0.7, 0.15), 0.6),
    'greenc': lambda: C.pbr('es_copper', asset='Metal032', tint=(0.2, 0.42, 0.34), mix=0.9, rough=0.7, metal=0.15, normal=0.5), 'melon': PT('es_melon', (0.05, 0.2, 0.05), 0.4), 'fr_o': PT('es_fruit_orange', (0.85, 0.3, 0.02), 0.45), 'fr_r': PT('es_fruit_red', (0.6, 0.04, 0.03), 0.35), 'fr_g': PT('es_fruit_green', (0.3, 0.5, 0.06), 0.4), 'ice': PT('es_ice', (0.75, 0.8, 0.84), 0.3),
})
Rn = random.Random


def done(M, P, desc, **cam):
    return bake([p for p in P if p] + ST.build(M)), desc, {'origin': (0, 0, 0)}, {'_keep_origin': True}, dict({'dir': (0.55, -1.0, 0.42), 'zoom': 1.1}, **cam)


def new(): ST.by.clear(); return F.Lazy(), []


def iron(M, P, pts, r=0.012, m='ironk', s=False): P.append(C.tube('ir', pts, radius=r, mat=M[m], res=3 if s else 1, bevel_res=1, smooth_path=s))


# ---------------------------------------------------------------- windows, doors, trim
def sash(w, o, fr='vinyl', room=None, ac=False, bars=False, screen=None, deep=0.13):
    """a double-hung window set back in the wall: head and jambs, two sashes one behind the other, glass, and what hangs inside"""
    u, wd, z0, z1 = o
    h, zc, r = z1 - z0, (z0 + z1) / 2, w.r
    for s in (-1, 1):
        w.b(fr, (0.07, 0.12, h), (u + s * (wd / 2 - 0.035), deep, zc), 0.006)
        w.b('dark', (0.02, 0.42, h), (u + s * (wd / 2 + 0.004), deep + 0.26, zc), 0.0)
    w.b(fr, (wd, 0.12, 0.07), (u, deep, z1 - 0.035), 0.006)
    w.b(fr, (wd + 0.02, 0.16, 0.05), (u, deep - 0.02, z0 + 0.025), 0.006)
    for k, y in ((0, deep + 0.045), (1, deep + 0.005)):                 # lower sash behind, upper in front
        a, b = (z0 + 0.05, zc + 0.02) if k == 0 else (zc - 0.02, z1 - 0.07)
        for z, t in ((a + 0.025, 0.05), (b - 0.02, 0.04)):
            w.b(fr, (wd - 0.14, 0.035, t), (u, y, z), 0.004)
        for s in (-1, 1):
            w.b(fr, (0.04, 0.035, b - a), (u + s * (wd / 2 - 0.09), y, (a + b) / 2), 0.004)
        w.b('clear', (wd - 0.2, 0.008, b - a - 0.06), (u, y + 0.005, (a + b) / 2), 0.0)
    kind = room or r.choice(['blind', 'blind', 'lace', 'curt_a', 'curt_b', 'shade', 'lace'])
    w.b('winglow' if r.random() < 0.62 else 'black', (wd, 0.02, h), (u, deep + 0.46, zc), 0.0)
    y = deep + 0.13
    if kind == 'blind':
        d = h * r.choice([0.35, 0.55, 0.97, 0.97])
        for k in range(int(d / 0.062)):
            w.b('cream', (wd - 0.18, 0.05, 0.004), (u, y, z1 - 0.1 - k * 0.062), 0.0, tilt=RX(36))
    elif kind == 'shade':
        d = h * r.choice([0.3, 0.45, 0.6]); w.b('cream', (wd - 0.18, 0.006, d), (u, y, z1 - 0.07 - d / 2), 0.0); w.b('cream', (wd - 0.18, 0.02, 0.025), (u, y, z1 - 0.07 - d), 0.004)
    else:
        for s in (-1, 1):
            cw = wd * (0.46 if kind == 'lace' else 0.3); rows = []
            for z in (z1 - 0.08, zc, z0 + 0.08):
                g = 1 if kind == 'lace' or z != zc else 0.8
                rows.append([(u + s * (wd / 2 - 0.09 - cw * g * i / 12), y + 0.022 * math.cos(i * 2.6 + z), z) for i in range(13)])
            w.put(C.loft('cu', rows, w.M[kind], closed=False, smooth=True, uv=0.5))
    if ac:                                                              # a window air conditioner, its bracket, the board that fills the gap
        q = min(wd - 0.2, 0.56)
        w.b('sashw', (q, 0.42, 0.36), (u, deep - 0.2, z0 + 0.25), 0.02, 2); w.b('dark', (q - 0.08, 0.01, 0.26), (u, deep - 0.415, z0 + 0.25), 0.0)
        for k in range(8): w.b('sashw', (q - 0.08, 0.02, 0.008), (u, deep - 0.42, z0 + 0.145 + k * 0.03), 0.0)
        w.b('sashw', (wd - 0.14, 0.02, 0.4), (u, deep + 0.02, z0 + 0.26), 0.0)
        for s in (-1, 1): w.put(pipe(w.M, 'galv', [(u + s * q * 0.35, deep - 0.38, z0 + 0.06), (u + s * q * 0.35, 0.0, z0 - 0.26)], 0.012))
    if bars:
        n = max(4, round(wd / 0.13))
        for k in range(n + 1): w.b('ironk', (0.014, 0.014, h), (u - wd / 2 + 0.03 + k * (wd - 0.06) / n, 0.03, zc), 0.0)
        for z in (z0 + 0.12, zc, z1 - 0.12): w.b('ironk', (wd, 0.012, 0.03), (u, 0.03, z), 0.0)
    if screen: painted(w, u, wd, z0, screen)


def painted(w, u, wd, z0, k):
    """a window screen painted with a scene, as they did on these streets: a cottage by a pond, swans, a red barn (our own)"""
    h = 0.72; W2 = wd - 0.2; y = 0.045
    w.b('d_green', (W2 + 0.06, 0.03, h + 0.06), (u, y + 0.02, z0 + 0.06 + h / 2), 0.004)
    def q(m, sx, sz, x, z, d=0): w.b(m, (sx, 0.006, sz), (u + x, y - 0.002 - d, z0 + 0.09 + z), 0.0)
    q('mu_sky' if k % 2 else 'mu_teal', W2, h * 0.55, 0, h * 0.7); q('d_green', W2, h * 0.3, 0, h * 0.28, .001); q('mu_teal' if k % 2 else 'mu_sky', W2, h * 0.16, 0, h * 0.06, .002)
    q('mu_cream', 0.2, 0.13, -0.08, h * 0.5, .003); q('mu_red', 0.24, 0.05, -0.08, h * 0.61, .004); q('mu_red', 0.03, 0.09, -0.02, h * 0.68, .003); q('mu_brown', 0.04, 0.09, -0.08, h * 0.47, .005)
    for s in (-1, 1): q('mu_cream', 0.07, 0.03, 0.12 * s + 0.08, h * 0.07, .004); q('mu_cream', 0.012, 0.06, 0.12 * s + 0.1, h * 0.12, .004)
    for x, z in ((0.17, 0.52), (0.24, 0.47), (-0.27, 0.5)): q('leaf', 0.1, 0.17, x, h * z, .003); q('mu_brown', 0.018, 0.08, x, h * (z - 0.16), .003)


def lintel(w, o, kind, cols, tr='marble'):
    u, wd, z0, z1 = o
    if kind == 'arch': soldier(w, u, wd, z1, cols, 0.22, 0.012)
    elif kind == 'stone': w.b(tr, (wd + 0.3, 0.2, 0.2), (u, 0.05, z1 + 0.1), 0.014, 2)
    elif kind == 'hood':
        w.b(tr, (wd + 0.26, 0.2, 0.14), (u, 0.03, z1 + 0.07), 0.012, 2); w.b(tr, (wd + 0.4, 0.34, 0.07), (u, -0.02, z1 + 0.18), 0.014, 2)
        for s in (-1, 1): w.b(tr, (0.1, 0.24, 0.24), (u + s * (wd / 2 + 0.06), 0.0, z1 + 0.02), 0.02, 2)
    elif kind == 'segment':
        n = 11
        for k in range(n):
            a = (k - (n - 1) / 2) / (n - 1) * 1.05; w.b(cols[k % 2], ((wd + 0.3) / n - 0.01, 0.1, 0.24), (u + math.sin(a) * (wd + 0.3) * 0.955, 0.04, z1 - 0.02 + (math.cos(a) - 0.87) * (wd + 0.3) * 0.9 + 0.08), 0.004, tilt=RY(math.degrees(a) * 0.9))
    w.b(tr if kind != 'plain' else 'concr', (wd + 0.2, 0.26, 0.085), (u, 0.03, z0 - 0.042), 0.012, 2)


def cornice(w, z, kind, m):
    """the pride of the row: modillions and dentils in carved wood, or pressed metal with panels and finial balls, or plain stepped brick"""
    L = w.L - 0.02
    if kind == 'wood':
        w.b(m, (L, 0.1, 0.5), (0, -0.03, z + 0.05), 0.008); w.b(m, (L, 0.16, 0.06), (0, -0.05, z - 0.2), 0.012, 2); w.b(m, (L, 0.62, 0.1), (0, -0.27, z + 0.4), 0.014, 2); w.b(m, (L, 0.7, 0.05), (0, -0.31, z + 0.475), 0.016, 2)
        n = round(L / 0.17)
        for k in range(n): w.b(m, (0.075, 0.1, 0.09), (-L / 2 + (k + 0.5) * L / n, -0.1, z + 0.29), 0.004)
        for k in range(5):
            x = -L / 2 + 0.12 + k * (L - 0.24) / 4
            for q, (y, zz, d, h) in enumerate(((-0.3, z + 0.3, 0.48, 0.12), (-0.2, z + 0.17, 0.28, 0.16), (-0.13, z - 0.02, 0.14, 0.26))): w.b(m, (0.13 - q * 0.012, d, h), (x, y, zz), 0.03, 2)
        for k in range(4):
            x = -L / 2 + 0.12 + (k + 0.5) * (L - 0.24) / 4; w.b(m, ((L - 0.24) / 4 - 0.3, 0.02, 0.2), (x, -0.09, z + 0.03), 0.012, 2)
    elif kind == 'metal':
        w.b(m, (L, 0.12, 0.62), (0, -0.04, z + 0.02), 0.01); w.b(m, (L, 0.4, 0.09), (0, -0.16, z + 0.36), 0.02, 2); w.b(m, (L, 0.5, 0.06), (0, -0.2, z + 0.44), 0.02, 2); w.b(m, (L, 0.2, 0.05), (0, -0.07, z - 0.27), 0.014, 2)
        n = 6
        for k in range(n):
            x = -L / 2 + (k + 0.5) * L / n; w.b(m, (L / n - 0.14, 0.03, 0.34), (x, -0.105, z + 0.04), 0.012, 2); w.put(turned(w.M, m, [(0, 0.05), (0.05, 0.04), (0.08, 0.015), (0.09, 0)], (x, -0.118, z + 0.04), RX(90), 12))
        for s in (-1, 1):
            w.b(m, (0.2, 0.34, 0.8), (s * (L / 2 - 0.1), -0.12, z + 0.06), 0.02, 2)
            w.put(turned(w.M, m, [(0, 0), (0.09, 0), (0.09, 0.05), (0.04, 0.07), (0.04, 0.12), (0.1, 0.17), (0.12, 0.25), (0.1, 0.33), (0.03, 0.38), (0.02, 0.46), (0, 0.48)], (s * (L / 2 - 0.1), -0.22, z + 0.46), segs=14))
    else:
        for k in range(4): w.b(m, (L, 0.1 + 0.05 * k, 0.075), (0, -0.0 - 0.025 * k, z + 0.16 + 0.076 * k), 0.004)
        n = round(L / 0.3)
        for k in range(n): w.b(m, (0.13, 0.12, 0.2), (-L / 2 + (k + 0.5) * L / n, -0.03, z + 0.05), 0.004)
        w.b('concr', (L, 0.46, 0.07), (0, 0.08, z + 0.49), 0.012, 2)


def door(w, u, wd, z0, z1, m, tr='sashw', trans=True, storm=False, num=None, grate=False, light=True):
    """panelled door in its frame, a transom with the house number, knob, letter slot, bell and the lamp beside it"""
    zt = z1 - 0.42 if trans else z1 - 0.06; h = zt - z0; y = 0.16
    for s in (-1, 1): w.b(tr, (0.09, 0.2, z1 - z0), (u + s * (wd / 2 - 0.045), y - 0.02, (z0 + z1) / 2), 0.01, 2)
    w.b(tr, (wd, 0.2, 0.08), (u, y - 0.02, z1 - 0.04), 0.01, 2); w.b(m, (wd - 0.18, 0.05, h), (u, y + 0.04, z0 + h / 2), 0.004); w.b('marble', (wd, 0.3, 0.04), (u, 0.1, z0 - 0.005), 0.01)
    W2 = wd - 0.18
    for a, b in ((0.1, 0.36), (0.44, 0.62), (0.7, 0.94)):
        for s in (-1, 1): w.b(m, (W2 * 0.34, 0.03, h * (b - a) - 0.03), (u + s * W2 * 0.22, y + 0.012, z0 + h * (a + b) / 2), 0.012, 2)
    w.put(turned(w.M, 'gold', [(0, 0.07), (0.028, 0.065), (0.032, 0.045), (0.012, 0.03), (0.012, 0.008), (0.032, 0.004), (0.032, 0)], (u + W2 * 0.41, y + 0.012, z0 + h * 0.47), RX(90), 14))
    w.b('gold', (0.24, 0.012, 0.055), (u, y + 0.006, z0 + h * 0.4), 0.004)
    if trans:
        w.b(tr, (wd, 0.18, 0.07), (u, y - 0.02, zt + 0.03), 0.01, 2); w.b('clear', (W2, 0.01, 0.32), (u, y + 0.03, zt + 0.21), 0.0); w.b('winglow', (W2, 0.01, 0.34), (u, y + 0.3, zt + 0.21), 0.0)
        if num: w.put(letters(num, 0.17, w.M['gold'], (u, y + 0.015, zt + 0.2), depth=0.003, bevel=0))
    if storm:
        for s in (-1, 1): w.b('vinyl', (0.09, 0.03, h), (u + s * (W2 / 2 - 0.045), y - 0.05, z0 + h / 2), 0.006)
        for z in (z0 + 0.14, z0 + h * 0.46, z0 + h - 0.05): w.b('vinyl', (W2, 0.03, 0.1 if z > z0 + 0.2 else 0.28), (u, y - 0.05, z), 0.006)
        w.b('clear', (W2 - 0.16, 0.006, h * 0.9), (u, y - 0.045, z0 + h * 0.52), 0.0)
    if grate:
        for k in range(9): w.b('ironk', (0.016, 0.016, h), (u - W2 / 2 + 0.03 + k * (W2 - 0.06) / 8, y - 0.07, z0 + h / 2), 0.0)
        for z in (0.08, 0.36, 0.5, 0.7, 0.97): w.b('ironk', (W2, 0.02, 0.035), (u, y - 0.07, z0 + h * z), 0.0)
        for s in (-1, 1): w.put(C.tube('sc', [(u + s * (0.05 + 0.1 * t * math.cos(t * 9)), y - 0.07, z0 + h * 0.6 + 0.1 * t * math.sin(t * 9)) for t in [i / 20 for i in range(21)]], radius=0.008, mat=w.M['ironk'], res=1, bevel_res=1))
    if light:
        x = u + wd / 2 + 0.2; w.b('ironk', (0.1, 0.03, 0.16), (x, -0.01, z0 + h * 0.86), 0.006); w.b('ironk', (0.12, 0.13, 0.025), (x, -0.08, z0 + h * 0.86 + 0.11), 0.01); w.b('porchl', (0.085, 0.09, 0.17), (x, -0.085, z0 + h * 0.86 + 0.005), 0.012); w.b('ironk', (0.1, 0.11, 0.02), (x, -0.085, z0 + h * 0.86 - 0.09), 0.006)
        w.b('white', (0.035, 0.015, 0.06), (x - 0.02, -0.005, z0 + h * 0.52), 0.003)


def steps(M, P, x, y0, z, wd=1.2, n=4, m='marble', rail=0, seed=1):
    """solid blocks, each worn hollow where feet land; out from the wall toward -Y"""
    r = z / n; g = 0.29
    for k in range(n):
        d = g * (n - k); ys = [y0 - d, y0 - d + 0.02, y0 - d + 0.15, y0 - d + 0.3 if k < n - 1 else y0]; Z = z - (n - 1 - k) * r - (z - n * r); rows = []
        zt = r * (k + 1)
        for i in range(9):
            t = -1 + i / 4; dip = 0.012 * max(0, 1 - (t * 1.5) ** 2); X = x + t * wd / 2
            rows.append([(X, y0 - d, zt - r), (X, y0 - d, zt - 0.05), (X, y0 - d - 0.025, zt - 0.04), (X, y0 - d - 0.025, zt - 0.012 - dip), (X, y0 - d + 0.0, zt - dip), (X, y0 - d + 0.16, zt - dip * 0.9), (X, y0, zt)])
        P.append(C.loft('st', rows, M[m], closed=False, smooth=False, uv=0.8))
        for s in (-1, 1): box(M, m, (0.012, d, r), (x + s * (wd / 2 - 0.006), y0 - d / 2, zt - r / 2), 0.0)
    for s in ((-1, 1) if rail == 2 else (rail,) if rail else ()):
        X = x + s * (wd / 2 - 0.05); a, b = Vector((X, y0 - g * n + 0.12, r)), Vector((X, y0 - 0.05, z))
        up = Vector((0, 0, 0.82)); iron(M, P, [a, a + up], 0.014); iron(M, P, [b, b + up], 0.014); iron(M, P, [a + up + Vector((0, -0.12, -0.12)), a + up + Vector((0, -0.09, -0.02)), a + up, b + up], 0.018)
        iron(M, P, [a + Vector((0, 0, 0.12)), b + Vector((0, 0, 0.12))], 0.01)
        for k in range(1, 8): q = a.lerp(b, k / 8); iron(M, P, [q + Vector((0, 0, 0.12)), q + up], 0.007)


def awning(w, u, wd, z, out=0.85, drop=0.55, m='aw_g', b='aw_w', step=0.11):
    """the striped aluminium awning: folded strips, sides, scalloped front, two struts"""
    n = max(4, round(wd / step)); q = wd / n
    for k in range(n):
        x = u - wd / 2 + (k + 0.5) * q; o = C.loft('aw', [[(x - q / 2, 0, z), (x + q / 2, 0, z)], [(x - q / 2, -out, z - drop), (x + q / 2, -out, z - drop)], [(x - q / 2, -out - 0.01, z - drop - 0.12), (x + q / 2, -out - 0.01, z - drop - (0.18 if k % 2 else 0.12))]], w.M[m if k % 2 else b], closed=False, smooth=False); C.solidify(o, 0.006); w.put(o)
        w.b(m if k % 2 else b, (0.014, 0.02, 0.02), (x + q / 2, -out / 2, z - drop / 2 + 0.012), 0.0, tilt=RX(math.degrees(math.atan2(drop, out))) @ Matrix.Scale(math.hypot(out, drop) / 0.02, 4, (0, 1, 0)))
    for s in (-1, 1):
        X = u + s * wd / 2; o = C.loft('as', [[(X, 0, z), (X, 0, z - drop - 0.05)], [(X, -out, z - drop), (X, -out, z - drop - 0.05)]], w.M[m], closed=False, smooth=False); C.solidify(o, 0.006); w.put(o)
        w.put(pipe(w.M, 'galv', [(X - s * 0.03, -out + 0.03, z - drop - 0.05), (X - s * 0.03, -0.0, z - drop - 0.35)], 0.011))


def formstone(w, z0, z1, ops, seed):
    """blocks of cast stone, no two the same, on a grey bed"""
    r = Rn(seed); skin(w, 'mortar', z0, z1, ops, 0.34, 0.02); z = z0
    while z < z1 - 0.06:
        h = min(z1 - z, r.choice([0.17, 0.22, 0.27, 0.32])); x = -w.L / 2
        while x < w.L / 2 - 0.05:
            l = min(w.L / 2 - x, r.uniform(0.26, 0.62)); parts = [(x, x + l)]
            for o in ops:
                if z + h > o[2] + 0.03 and z < o[3] - 0.03:
                    a, b = o[0] - o[1] / 2 - 0.06, o[0] + o[1] / 2 + 0.06; parts = [q for s, e in parts for q in ((s, min(e, a)), (max(s, b), e)) if q[1] - q[0] > 0.07]
            for s, e in parts: w.b(r.choice(['fs_a', 'fs_a', 'fs_b', 'fs_c']), (e - s - 0.018, 0.07 + r.random() * 0.02, h - 0.018), ((s + e) / 2, -0.03, z + h / 2), 0.016, uv=1.3)
            x += l
        z += h
    for o in ops:                                                       # brick-coloured quoins round the openings, the salesman's touch
        for s in (-1, 1):
            n = max(2, round((o[3] - o[2]) / 0.3))
            for k in range(n): w.b('fs_b', (0.1 + 0.07 * (k % 2), 0.12, (o[3] - o[2]) / n - 0.014), (o[0] + s * (o[1] / 2 + 0.04 + 0.03 * (k % 2)), -0.045, o[2] + (k + 0.5) * (o[3] - o[2]) / n), 0.014, uv=1.3)
        w.b('fs_a', (o[1] + 0.34, 0.13, 0.2), (o[0], -0.05, o[3] + 0.1), 0.016, uv=1.3)


def boards(w, o, m='ply', paint=None):
    u, wd, z0, z1 = o; r = w.r; h = z1 - z0
    w.b(m, (wd - 0.02, 0.02, h - 0.02), (u, 0.08, (z0 + z1) / 2), 0.0, uv=1.2)
    for z in (0.22, 0.78): w.b('pine', (wd + 0.0, 0.04, 0.09), (u, 0.055, z0 + h * z), 0.004)
    for x in (-0.4, 0.4):
        for z in (0.22, 0.78): w.b('galv', (0.03, 0.01, 0.03), (u + x * wd, 0.03, z0 + h * z), 0.004)
    if paint:                                                           # flower pots painted on the boards by the block club
        w.b(paint, (wd - 0.1, 0.006, h - 0.1), (u, 0.066, (z0 + z1) / 2), 0.0)
        if h < 2.2:
            w.b('mu_red', (0.26, 0.006, 0.2), (u, 0.058, z0 + h * 0.3), 0.0)
            for k, c in enumerate(('mu_sun', 'mu_cream', 'mu_gold')):
                x = u - 0.17 + k * 0.17; zz = z0 + h * (0.62 + 0.07 * (k % 2)); w.b('d_green', (0.018, 0.005, zz - z0 - h * 0.36), (x, 0.057, (zz + z0 + h * 0.36) / 2), 0.0); w.put(turned(w.M, c, [(0, 0), (0.075, 0), (0.075, -0.006)], (x, 0.05, zz), RX(90), 10)); w.put(turned(w.M, 'mu_brown', [(0, 0), (0.03, 0), (0.03, -0.006)], (x, 0.042, zz), RX(90), 8))


def dish(M, P, loc, rz=0):
    pr = [(0, 0), (0.1, 0.008), (0.2, 0.034), (0.29, 0.075), (0.295, 0.08)]; o = C.lathe('ds', pr, segs=20, mat=M['sashw'], cap=False); C.solidify(o, 0.008)
    P.append(at(o, loc, RZ(rz) @ RX(68))); v = Vector(loc); d = Vector((math.sin(math.radians(rz)), -math.cos(math.radians(rz)), 0)); iron(M, P, [v - d * 0.0, v - d * 0.22 + Vector((0, 0, -0.1)), v - d * 0.22 + Vector((0, 0, -0.35))], 0.016, 'galv'); iron(M, P, [v + Vector((0, 0, -0.2)), v + d * 0.34 + Vector((0, 0, 0.02))], 0.01, 'galv'); box(M, 'sashw', (0.06, 0.08, 0.06), v + d * 0.34 + Vector((0, 0, 0.04)), 0.01)


def flower(M, P, x, y, z, r, seed, cols=('fr_r', 'mu_gold')):
    q = Rn(seed)
    for k in range(26):
        a, d = q.uniform(0, TAU), r * math.sqrt(q.random()); X, Y = x + d * math.cos(a), y + d * math.sin(a); Z = z + q.uniform(0.08, 0.26); t = Rn(k).uniform(-40, 40)
        ST.add('leaf' if k % 3 else 'leaf_lite', (0.075, 0.045, 0.003), (0, 0, 0), 0.0, Matrix.Translation((X, Y, Z - 0.05)) @ RZ(q.uniform(0, 360)) @ RX(t) @ RY(t))
        if k % 2: ST.add(cols[k // 2 % len(cols)], (0.042, 0.042, 0.02), (0, 0, 0), 0.008, Matrix.Translation((X, Y, Z)) @ RZ(q.uniform(0, 90)) @ RX(q.uniform(-30, 30)))


def pot(M, P, x, y, z, r=0.16, seed=1, m='fr_r', **k):
    P.append(turned(M, 'bk_orange', [(0, 0), (r * .7, 0), (r * .95, r * 1.5), (r * 1.08, r * 1.5), (r * 1.08, r * 1.85), (r * .95, r * 1.85), (r * .92, r * 1.6), (0, r * 1.6)], (x, y, z), segs=18)); flower(M, P, x, y, z + r * 1.4, r * 1.15, seed, **k)


def can(M, P, x, y, rz=0, m='cs_a', lid=0, seed=0):
    """a wheeled bin with its hinged lid, handle, wheels"""
    T = Matrix.Translation((x, y, 0)) @ RZ(rz); rows = [[tuple(T @ Vector((a * w, b * d + o, z))) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, d, z, o in ((.23, .25, .05, 0), (.29, .34, .95, -.02), (.31, .37, .96, -.02), (.31, .37, 1.02, -.02))]
    P.append(C.loft('cn', rows, M[m], cap_start=True, closed=True, smooth=False)); L = Matrix.Translation((0, .33, 1.03)) @ RX(-lid)
    ST.add(m, (.66, .76, .035), (0, -.37, .03), .014, T @ L); ST.add(m, (.5, .56, .03), (0, -.36, .055), .014, T @ L); ST.add(m, (.52, .035, .035), (0, .42, .93), .012, T)
    for s in (-1, 1): ST.add(m, (.03, .1, .035), (s * .24, .38, .93), .008, T); P.append(at(turned(M, 'rubber', [(0, -.03), (.12, -.03), (.13, -.02), (.13, .02), (.12, .03), (0, .03)], segs=16), (0, 0, 0), T @ Matrix.Translation((s * .27, .28, .13)) @ RY(90)))
    if lid > 20:
        for k in range(4): q = Rn(seed + k); P.append(at(C.softbox('bg', (.3, .32, .26), radius=.12, step=.07, mat=M['black']), (0, 0, 0), T @ Matrix.Translation((q.uniform(-.1, .1), q.uniform(-.16, .1), .95 + .05 * k)) @ RZ(q.uniform(0, 90)) @ RX(q.uniform(-20, 20))))


# ---------------------------------------------------------------- a rowhouse
def row(desc, bk='bk_red', wd=4.3, D=11.0, n=2, base=0.72, bays=2, dl=1, lint='arch', corn=('wood', 'corn_w'), dm='d_red', fr='vinyl', num='1204', st='concr', rail=0, porch=None, form=False, shut=None, awn=None, ac=(), scr=(), bars=False, storm=False, grate=False,
        vacant=None, flowers=0, sat=False, bay=False, basem='marble', cols=('b1', 'b2'), fh=3.05, seed=1, side=False):
    M, P = new(); r = Rn(seed); H = base + n * fh + 0.35; w = Wall(M, P, wd, ((0, -D / 2, 0), 0), seed); s = -1 if dl < 0 else 1
    dx = s * (wd / 2 - 0.78); dw = 1.02; dz = (base, base + 2.55); ops = [(dx, dw, *dz)]
    if bays == 3: g = [(-s * (wd / 2 - 0.75), 0.8), (-s * (wd / 2 - 2.1), 0.8)]
    else: g = [(-s * 0.72, 1.12 if porch or bay else 0.92)]
    zf = base + 0.62; hs = [(u, q, zf, zf + 1.78) for u, q in g] if not bay else []; ops += hs; ups = []
    for f in range(1, n):
        z = base + f * fh + 0.62; hh = 1.68 if f < 2 else 1.45
        for u in ([-s * (wd / 2 - 0.75), -s * (wd / 2 - 2.1), dx] if bays == 3 else [-s * 0.95, s * 0.95]): ups.append((u, 0.84, z, z + hh))
    ops2 = ops + ups; bw = [(-s * 0.72, 0.85, 0.14, 0.52)] if not porch and not bay else []
    bm = basem if not vacant else 'concr'; skin(w, bm if bm != 'brick' else bk, 0, base - 0.02, bw, 0.36, 0.03); w.b(bm if bm != 'brick' else 'concr', (wd, 0.42, 0.07), (0, 0.13, base - 0.035), 0.012, 2)
    for o in bw:                                                        # cellar window: glass block or a grille
        if seed % 2:
            for i in range(4):
                for j in range(2): w.b('ice', (0.19, 0.08, 0.17), (o[0] - 0.3 + i * 0.2, 0.06, 0.24 + j * 0.18), 0.02, 2)
        else:
            w.b('black', (0.85, 0.02, 0.38), (o[0], 0.2, 0.33), 0.0)
            for i in range(9): w.b('ironk', (0.014, 0.014, 0.38), (o[0] - 0.38 + i * 0.095, 0.04, 0.33), 0.0)
    if form: formstone(w, base, H - 0.25, ops2, seed); skin(w, 'mortar', H - 0.25, H, [], 0.34, 0.02)
    else:
        skin(w, bk, base, H, ops2, 0.34)
        if bk == 'bk_iron' or n == 3:
            for f in range(1, n): w.b('marble' if n == 3 else bk, (wd, 0.1, 0.09), (0, 0.02, base + f * fh + 0.2), 0.012, 2)
    for k, o in enumerate(hs + ups):
        if not form: lintel(w, o, lint, cols, 'marble' if lint != 'hood' else corn[1])
        else: w.b('marble', (o[1] + 0.16, 0.26, 0.08), (o[0], 0.0, o[2] - 0.04), 0.012, 2)
        if vacant:
            if vacant == 'burnt' and k == 1: w.b('black', (o[1], 0.02, o[3] - o[2]), (o[0], 0.3, (o[2] + o[3]) / 2), 0); sash(w, o, 'sashw', 'none' if False else 'shade')
            else: boards(w, o, 'plyg' if k % 2 else 'ply', {'club': ['mu_sky', 'mu_teal', 'mu_plum'][k % 3]}.get(vacant))
            continue
        sash(w, o, fr, ac=k in ac, bars=bars and o[2] < base + 2, screen=(k + 1) if k in scr else None)
        if shut:
            for q in (-1, 1):
                sw, sh = min(0.36, o[1] / 2), o[3] - o[2]; X = o[0] + q * (o[1] / 2 + sw / 2 + 0.03)
                if abs(X) + sw / 2 > wd / 2 - 0.02: continue
                for z in (0.04, 0.5, 0.96): w.b(shut, (sw, 0.04, 0.09), (X, -0.025, o[2] + sh * z), 0.004)
                for v in (-1, 1): w.b(shut, (0.05, 0.04, sh), (X + v * (sw / 2 - 0.025), -0.025, (o[2] + o[3]) / 2), 0.004)
                for i in range(int(sh / 0.055)): w.b(shut, (sw - 0.1, 0.03, 0.006), (X, -0.022, o[2] + 0.04 + i * 0.055), 0.0, tilt=RX(40))
        if awn and o[2] > base + (0 if awn[1] == 'all' else 2): awning(w, o[0], o[1] + 0.24, o[3] + 0.12, 0.62, 0.42, awn[0])
    if bay:                                                             # a squared oriel of three windows on the ground floor with its own little roof
        bx, z0, z1 = -s * 0.75, base + 0.05, base + 2.65; pr = 0.62
        for q, (ln, fx, fy, rz) in enumerate(((1.5, 0, -pr, 0), (pr * 1.18, -0.93, -pr / 2, -58), (pr * 1.18, 0.93, -pr / 2, 58))):
            v = Wall(M, P, ln, ((bx + fx, -D / 2 + fy, 0), rz), seed + q); oo = [(0, ln - 0.34, z0 + 0.72, z1 - 0.35)]; skin(v, corn[1], z0, z1, oo, 0.12); sash(v, oo[0], fr, deep=0.05); v.b(corn[1], (ln - 0.3, 0.02, 0.42), (0, -0.01, z0 + 0.36), 0.012, 2)
        for z, e, t in ((z1 + 0.05, 0.16, 0.1), (z1 + 0.13, 0.22, 0.06), (z0 - 0.03, 0.05, 0.08)):
            ring = lambda zz, k=e: [(bx - 1.1 - k, -D / 2, zz), (bx - 0.76 - k * .6, -D / 2 - pr - k, zz), (bx + 0.76 + k * .6, -D / 2 - pr - k, zz), (bx + 1.1 + k, -D / 2, zz)]
            P.append(C.loft('br', [ring(z - t / 2), ring(z + t / 2)], M[corn[1]], cap_start=True, cap_end=True, smooth=False))
        a = [(bx - 1.3, -D / 2, z1 + 0.16), (bx - 0.88, -D / 2 - pr - 0.2, z1 + 0.16), (bx + 0.88, -D / 2 - pr - 0.2, z1 + 0.16), (bx + 1.3, -D / 2, z1 + 0.16)]; P.append(C.loft('bt', [a, [(bx + (x - bx) * 0.8, -D / 2 - 0.02 if i in (0, 3) else -D / 2 - 0.12, z1 + 0.6) for i, (x, y, z) in enumerate(a)]], M['shingle'], cap_end=True, smooth=False, uv=1.0))
        foot = lambda zz, k: [(bx - 1.1 + k, -D / 2, zz), (bx - 0.76 + k * .6, -D / 2 - pr + k, zz), (bx + 0.76 - k * .6, -D / 2 - pr + k, zz), (bx + 1.1 - k, -D / 2, zz)]   # it stands on a base of its own shape: brick, on a stone plinth, a stone course under the sill
        for m_, za, zb, k in ((bk, 0, base - .1, .05), ('marble', 0, .24, .0), ('marble', base - .12, base - .02, -.02)): P.append(C.loft('bf', [foot(za, k), foot(zb, k)], M[m_], cap_end=True, smooth=False, uv=1.8 if m_ == bk else 1.0))
    if not form: lintel(w, (dx, dw, dz[0], dz[1]), lint if lint != 'plain' else 'arch', cols, corn[1] if lint == 'hood' else 'marble')
    if vacant: boards(w, (dx, dw, *dz), 'ply', None if vacant != 'club' else 'mu_red'); w.b('sg_w', (0.3, 0.006, 0.4), (dx, 0.06, dz[0] + 1.5), 0.0); [w.b('ink', (0.22, 0.003, 0.012), (dx, 0.055, dz[0] + 1.62 - 0.05 * k), 0) for k in range(5)]
    else: door(w, dx, dw, *dz, dm, 'sashw' if corn[1] == 'corn_w' else corn[1], num=num, storm=storm, grate=grate)
    if awn and not vacant and not porch and awn[1] != 'up': awning(w, dx, dw + 0.4, dz[1] + 0.2, 0.95, 0.5, awn[0])
    cornice(w, H - 0.02, corn[0], corn[1]); top = H + 0.45
    # porch across the front: deck, brick piers, tapered or iron posts, hipped roof, a glider and things people keep out
    if porch:
        pd = 1.95; y0 = -D / 2 - pd; box(M, 'concr', (wd, pd, 0.14), (0, -D / 2 - pd / 2, base - 0.09), 0.01); box(M, bk, (wd, 0.24, base - 0.16), (0, y0 + 0.14, (base - 0.16) / 2), 0.0, uv=1.8)
        for q in (-1, 1): box(M, bk, (0.24, pd - 0.2, base - 0.16), (q * (wd / 2 - 0.12), -D / 2 - pd / 2, (base - 0.16) / 2), 0, uv=1.8)
        zr = base + 2.72
        for q in (-1, 1):
            X = q * (wd / 2 - 0.22)
            if porch == 'iron':
                for e in (-0.1, 0.1): iron(M, P, [(X + e, y0 + 0.2, base), (X + e, y0 + 0.2, zr)], 0.014)
                for k in range(6): z = base + 0.2 + k * 0.42; P.append(C.tube('sc', [(X + 0.085 * math.sin(t * TAU), y0 + 0.2, z + 0.4 * t) for t in [i / 12 for i in range(13)]], radius=0.008, mat=M['ironk'], res=1, bevel_res=1))
            else:
                box(M, bk, (0.42, 0.42, 0.95), (X, y0 + 0.24, base + 0.47), 0.0, uv=1.8); box(M, 'concr', (0.52, 0.52, 0.08), (X, y0 + 0.24, base + 0.98), 0.014)
                P.append(C.loft('po', [[(X + a * h, y0 + 0.24 + b * h, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for h, z in ((.15, base + 1.02), (.1, zr - .1), (.15, zr - .1), (.15, zr))], M[corn[1]], smooth=False))
        gx = dx - s * 0.62
        for a, b in (((-s * (wd / 2 - 0.4), y0 + 0.2), (gx, y0 + 0.2)),):                     # the rail, open at the steps
            for z in (0.12, 0.8): iron(M, P, [(a[0], a[1], base + z), (b[0], b[1], base + z)], 0.014)
            m = int(abs(a[0] - b[0]) / 0.12)
            for k in range(m + 1): X = a[0] + (b[0] - a[0]) * k / m; iron(M, P, [(X, a[1], base + 0.12), (X, a[1], base + 0.8)], 0.007)
        e = 0.18; W2 = wd / 2; a = [(-W2, -D / 2, zr + .1), (-W2, y0 - e, zr + .1), (W2, y0 - e, zr + .1), (W2, -D / 2, zr + .1)]; P.append(C.loft('pr', [a, [(-W2, -D / 2, zr + .78), (-W2, y0 + .5, zr + .3), (W2, y0 + .5, zr + .3), (W2, -D / 2, zr + .78)]], M['shingle'], smooth=False, uv=1.0, cap_end=True)); box(M, corn[1], (wd, pd + e, 0.2), (0, -D / 2 - (pd + e) / 2, zr + 0.02), 0.012); box(M, 'gutter', (wd, 0.11, 0.1), (0, y0 - e - 0.05, zr + 0.06), 0.02)
        steps(M, P, dx, y0, base, 1.15, 4, 'concr', s if rail else 0); gl = -s * 0.75                                       # glider
        for k in range(5): box(M, 'aw_g', (1.15, 0.07, 0.02), (gl, -D / 2 - 0.45 - k * 0.09, base + 0.4), 0.004); box(M, 'aw_g', (1.15, 0.02, 0.07), (gl, -D / 2 - 0.36, base + 0.5 + k * 0.09), 0.004)
        for q in (-1, 1): iron(M, P, [(gl + q * 0.58, -D / 2 - 0.95, base + 0.02), (gl + q * 0.58, -D / 2 - 0.85, base + 0.62), (gl + q * 0.58, -D / 2 - 0.4, base + 0.62), (gl + q * 0.58, -D / 2 - 0.3, base + 0.02)], 0.016, 'aw_w', True)
        P.append(turned(M, 'porchl', [(0, 0), (.09, 0), (.08, -.09), (0, -.12)], (0, -D / 2 - pd / 2, zr - .08), segs=14)); pot(M, P, dx - s * .75, y0 + .5, base, .15, seed)
        if flowers: pot(M, P, gx - s * .3, y0 + .5, base, .13, seed + 4, cols=('kidp', 'white'))
    else: steps(M, P, dx, -D / 2, base, 1.22, 4, st, s * rail if rail < 2 else 2)
    if flowers and not porch:                                           # a window box and a pot on the steps
        o = (hs or [(0, 1, zf, 0)])[0]; w.b('d_wood', (o[1] + 0.1, 0.24, 0.2), (o[0], -0.16, o[2] - 0.2), 0.012); flower(M, P, o[0] - .2, -D / 2 - .16, o[2] - .12, .2, seed); flower(M, P, o[0] + .2, -D / 2 - .16, o[2] - .12, .2, seed + 1, ('white', 'kidp')); pot(M, P, dx - s * 0.75, -D / 2 - 0.25, 0, 0.17, seed + 2)
    # ---- sides, back, roof: party walls capped above the roof, a rear wing one room narrower, the kitchen door
    zb = H - 0.45                                                       # the roof falls to the back
    for q in (-1, 1):
        a = [(q * wd / 2, -D / 2 + 0.3, 0), (q * wd / 2, D / 2, 0)]; o = C.loft('sd', [a if q > 0 else a[::-1], [(x, y, (top - .5 if y < 0 else zb)) for x, y, _ in (a if q > 0 else a[::-1])]], M['bk_back' if not form else 'bk_back'], closed=False, smooth=False, uv=1.8); P.append(o)
        P.append(C.loft('cp', [[(q * wd / 2 - q * .0, y, z), (q * (wd / 2 - .24), y, z), (q * (wd / 2 - .24), y, z + .3), (q * wd / 2, y, z + .3)] for y, z in ((-D / 2 + .3, top - .5), (D / 2, zb))], M['concr'], smooth=False, cap_start=True, cap_end=True, uv=.8))
    b = Wall(M, P, wd, ((0, D / 2, 0), 180), seed + 9); kd = (-1.35, 0.9, 0.5, 2.55); bo = [kd, (0.75, 0.84, 1.55, 2.75)] + [(u, 0.8, base + f * fh + .7, base + f * fh + 2.15) for f in range(1, n) for u in (-.95, .95)]
    skin(b, 'bk_back', 0, zb, bo, .3); b.b('gutter', (wd, .13, .11), (0, -.08, zb - .02), .02, 2); b.put(pipe(M, 'gutter', [(wd / 2 - .16, -.1, zb - .06), (wd / 2 - .16, -.05, zb - .3), (wd / 2 - .16, -.05, .25), (wd / 2 - .16, -.22, .12)], .04))
    for k, o in enumerate(bo[1:]):
        lintel(b, o, 'plain', cols); (boards(b, o, 'plyg') if vacant else sash(b, o, 'vinyl', ac=(k + seed) % 4 == 1, bars=k == 0 and seed % 3 == 0))
    if vacant: boards(b, kd, 'plyg')
    else: door(b, *kd, 'd_white', 'vinyl', trans=False, storm=True)
    for k in range(3): b.b('concr', (1.1, .28 * (3 - k), .166), (kd[0], -.14 * (3 - k), .083 + k * .166), .01)
    b.b('galv', (.24, .12, .4), (.1, -.06, 1.5), .02, 2); b.put(turned(M, 'clear', [(0, .1), (.08, .09), (.09, 0)], (.1, -.12, 1.6), RX(90), 14)); b.put(pipe(M, 'galv', [(.1, -.05, 1.7), (.1, -.05, zb - .4), (.1, -.25, zb - .3)], .018)); b.b('galv', (.26, .16, .2), (.55, -.09, .6), .02, 2); b.put(pipe(M, 'galv', [(.55, -.06, .1), (.55, -.06, .52)], .016))
    P.append(C.loft('rf', [[(-wd / 2 + .1, -D / 2 + .1, H + .02), (wd / 2 - .1, -D / 2 + .1, H + .02)], [(-wd / 2 + .1, D / 2, zb), (wd / 2 - .1, D / 2, zb)]], M['silver' if seed % 3 else 'tar'], closed=False, smooth=False, uv=.6)); P[-1].data.polygons[0].normal.z < 0 and P[-1].data.flip_normals()
    zr = lambda y: H + (zb - H) * (y + D / 2) / D
    for y, h in ((-1.6, 1.2), (3.0, 1.35)):                             # chimneys on the party wall
        X = (wd / 2 - .32) * (1 if seed % 2 else -1); box(M, 'bk_back', (.58, .8, h), (X, y, zr(y) + h / 2), 0, uv=1.8); box(M, 'concr', (.7, .92, .08), (X, y, zr(y) + h + .02), .012); [P.append(turned(M, 'bk_orange', [(0, 0), (.11, 0), (.09, .3), (.105, .3), (.105, .34), (.07, .34), (.07, .1), (0, .1)], (X, y + e, zr(y) + h + .05), segs=12)) for e in (-.19, .19)]
    y = .6; box(M, 'tar', (.8, 1.0, .34), (-.5, y, zr(y) + .15), .01); box(M, 'galv', (.88, 1.08, .06), (-.5, y, zr(y) + .34), .014); P.append(pipe(M, 'galv', [(.6, 2.0, zr(2) - .1), (.6, 2.0, zr(2) + .5)], .05))
    if sat: dish(M, P, (wd / 2 - .5, -D / 2 + .7, H + .95), 25)
    if not vacant and seed % 2: acunit_small(M, P, .5, 4.2, zr(4.2))
    w.put(pipe(M, 'gutter', [(s * (wd / 2 - .07), -.06, H - .35), (s * (wd / 2 - .07), -.06, .2), (s * (wd / 2 - .07), -.2, .08)], .036))
    if vacant:                                                          # weeds in the steps, an old notice, a stain of soot
        for k in range(16): q = Rn(k + seed); X = q.uniform(-wd / 2, wd / 2); flower(M, P, X, -D / 2 - .08, -.06, .1, k, ('leaf', 'grass_dry')) if k % 4 == 0 else None
    return done(M, P, desc)


def acunit_small(M, P, x, y, z):
    box(M, 'concr', (.8, .8, .08), (x, y, z + .06), .01); box(M, 'galv', (.68, .68, .66), (x, y, z + .43), .03)
    for k in range(9): box(M, 'dark', (.7, .7, .008), (x, y, z + .2 + k * .06), 0)
    P.append(turned(M, 'dark', [(0, .02), (.26, .02), (.28, 0), (.3, 0), (.3, .03)], (x, y, z + .77), segs=20))


HOUSES = {
    'es_brick2a': lambda: row('rowhouse, red brick, marble steps', 'bk_red', seed=3, num='1204', rail=1, scr=(0,), flowers=1),
    'es_brick2b': lambda: row('rowhouse, dark brick, green cornice', 'bk_deep', seed=4, num='1216', corn=('metal', 'corn_g'), dm='d_green', dl=-1, lint='segment', storm=True, ac=(1,), sat=True, fr='sashw'),
    'es_paint2a': lambda: row('rowhouse, painted white, black shutters', 'bk_white', seed=5, num='1231', corn=('wood', 'corn_k'), dm='d_red', shut='corn_k', lint='stone', rail=1, flowers=1, fr='sashw'),
    'es_paint2b': lambda: row('rowhouse, painted blue', 'bk_blue', seed=6, num='418', corn=('metal', 'corn_w'), dm='d_yellow', dl=-1, lint='hood', fr='vinyl', rail=2),
    'es_paint2c': lambda: row('rowhouse, painted sage, green awnings', 'bk_sage', seed=7, num='422', corn=('brick', 'bk_sage'), dm='d_white', lint='plain', awn=('aw_g', 'all'), storm=True, basem='concr', st='concr', rail=2),
    'es_form2a': lambda: row('rowhouse, cast-stone front', 'bk_red', seed=8, num='1209', form=True, corn=('metal', 'corn_w'), dm='d_white', storm=True, awn=('aw_g', 'door'), scr=(0,)),
    'es_form2b': lambda: row('rowhouse, cast-stone front, red awnings', 'bk_red', seed=11, num='1227', form=True, corn=('wood', 'corn_b'), dm='d_wood', dl=-1, awn=('aw_r', 'all'), ac=(2,), grate=True, bars=True, sat=True),
    'es_brick3a': lambda: row('three-storey rowhouse, stone lintels', 'bk_red', wd=5.2, D=12.5, n=3, bays=3, seed=12, num='310', corn=('wood', 'corn_g'), dm='d_green', lint='stone', rail=2, base=.95, basem='marble', shut='corn_g', flowers=1),
    'es_brick3b': lambda: row('three-storey rowhouse, painted gold, hoods', 'bk_gold', wd=5.2, D=12.5, n=3, bays=3, dl=-1, seed=13, num='326', corn=('metal', 'corn_b'), dm='d_wood', lint='hood', rail=1, base=.95, ac=(3, 5), sat=True, fr='sashw'),
    'es_brick3c': lambda: row('three-storey rowhouse, bay front', 'bk_iron', wd=5.2, D=12.5, n=3, bays=3, seed=14, num='334', corn=('metal', 'corn_r'), dm='d_blue', lint='stone', bay=True, base=.95, rail=1),
    'es_porch_a': lambda: row('porch-front rowhouse, iron-spot brick', 'bk_iron', wd=5.0, seed=15, num='2107', porch='pier', corn=('metal', 'corn_w'), dm='d_wood', lint='stone', rail=1, flowers=1, storm=True),
    'es_porch_b': lambda: row('porch-front rowhouse, iron posts', 'bk_orange', wd=5.0, seed=16, num='2111', porch='iron', corn=('brick', 'bk_orange'), dm='d_blue', dl=-1, lint='segment', awn=('aw_b', 'up'), rail=1, ac=(1,), sat=True),
    'es_porch_c': lambda: row('porch-front rowhouse, painted plum', 'bk_plum', wd=5.0, seed=18, num='2125', porch='pier', corn=('metal', 'corn_k'), dm='d_yellow', lint='stone', fr='sashd', flowers=1, rail=1),
    'es_board_a': lambda: row('boarded rowhouse', 'bk_deep', seed=20, corn=('wood', 'corn_b'), vacant='plain', lint='arch'),
    'es_board_c': lambda: row('boarded three-storey rowhouse', 'bk_iron', wd=5.2, D=12.5, n=3, bays=3, seed=22, base=.95, corn=('wood', 'corn_b'), vacant='plain', lint='stone'),
    'es_board_b': lambda: row('boarded rowhouse, painted by the block club', 'bk_white', seed=21, dl=-1, corn=('metal', 'corn_g'), vacant='club', lint='segment'),
}


# ---------------------------------------------------------------- shops: a storey of plate glass under flats
def shopwall(w, x0, x1, z0, z1, m, cols=3, room='sg_w', base='bk_deep', bars=False, trans=.55):
    u, wd = (x0 + x1) / 2, x1 - x0; h = z1 - z0; y = .14
    w.b(base, (wd, .3, z0), (u, .13, z0 / 2), .008, uv=1.8); w.b(m, (wd, .16, .08), (u, y - .03, z0 + .02), .01, 2)
    for k in range(cols + 1): w.b(m, (.07, .12, h), (x0 + .035 + k * (wd - .07) / cols, y, (z0 + z1) / 2), .008, 2)
    for z in ((z1 - trans, z1 - .035) if trans else (z1 - .035,)): w.b(m, (wd, .12, .07), (u, y, z), .008, 2)
    w.b('clear', (wd - .06, .012, h), (u, y + .02, (z0 + z1) / 2), 0); w.b('black' if room is None else 'winglow', (wd, .02, h), (u, 2.6, (z0 + z1) / 2), 0); w.b('concr', (wd, 2.4, .04), (u, 1.4, z0 - .1), 0); w.b('cream', (wd, 2.4, .03), (u, 1.4, z1 + .02), 0)
    for s in (-1, 1): w.b('cream', (.03, 2.4, h + .1), (u + s * wd / 2, 1.4, (z0 + z1) / 2), 0)
    if bars:
        n = round(wd / .12)
        for k in range(n + 1): w.b('ironk', (.012, .012, h - (trans or 0)), (x0 + .04 + k * (wd - .08) / n, .03, z0 + (h - (trans or 0)) / 2), 0)
        for z in (.2, .6, 1.0): w.b('ironk', (wd, .012, .03), (u, .03, z0 + z * (h - (trans or 0)) - .1), 0)


def shopdoor(w, u, wd, h, m='sashd', back=.7, z=.0):
    """a glazed shop door set back in the wall, push bar, kick plate, transom, hours on the glass"""
    y = back; w.b('concr', (wd + .1, back + .3, .05), (u, back / 2, z + .02), .006)
    for s in (-1, 1): w.b(m, (.07, .1, h), (u + s * (wd / 2 - .035), y, z + h / 2), .008, 2); w.b(m, (.09, .045, 2.15), (u + s * (wd / 2 - .12), y, z + 1.12), .006)
    for q, t in ((.13, .22), (2.17, .09)): w.b(m, (wd - .3, .045, t), (u, y, z + q), .006)
    for q in (2.26, h - .035): w.b(m, (wd, .1, .07), (u, y, z + q), .008, 2)
    w.b('clear', (wd - .1, .01, h - .1), (u, y + .02, z + h / 2), 0); w.b('winglow', (wd, .02, h), (u, y + 2.2, z + h / 2), 0); w.b('steel', (wd - .34, .05, .035), (u, y - .06, z + 1.05), .012, 2); w.b('cream', (.2, .004, .26), (u + .18, y + .012, z + 1.55), 0)
    for k in range(6): w.b('ink', (.15, .003, .012), (u + .18, y + .009, z + 1.64 - k * .035), 0)


def signbox(w, u, z, wd, h, lines, m='sg_r', edge='sashd', out=.3, lamps=0):
    w.b(edge, (wd + .1, out, h + .1), (u, -out / 2 + .05, z), .016, 2); w.b(m, (wd, .02, h), (u, -out + .045, z), .004)
    for t, s, dx, dz, c in lines: w.put(letters(t, s, w.M[c], (u + dx, -out + .03, z + dz), depth=.004, bevel=0))
    for k in range(lamps):                                              # gooseneck lamps over the board
        x = u - wd / 2 + (k + .5) * wd / lamps; w.put(pipe(w.M, 'ironk', [(x, 0, z + h / 2 + .16), (x, -.3, z + h / 2 + .42), (x, -.68, z + h / 2 + .36), (x, -.74, z + h / 2 + .24)], .014, True)); w.put(turned(w.M, 'ironk', [(.02, .13), (.05, .11), (.15, 0), (.14, 0), (.04, .1)], (x, -.74, z + h / 2 + .12), segs=18)); w.put(turned(w.M, 'porchl', [(0, .03), (.06, .04), (0, .07)], (x, -.74, z + h / 2 + .1), segs=12))


def neon(w, t, u, y, z, s, m): w.put(letters(t, s, w.M[m], (u, y, z), depth=.006, bevel=.004)); w.b('ink', (len(t) * s * .72 + .16, .012, s * 1.6), (u, y + .03, z), .004)


def shelves(w, x0, x1, y, z0, seed, n=4, tins=('sg_r', 'sg_y', 'mu_teal', 'aw_g', 'white', 'fr_o', 'milk', 'mu_plum')):
    r = Rn(seed)
    for k in range(n):
        z = z0 + k * .42; w.b('steel', (x1 - x0, .34, .025), ((x0 + x1) / 2, y, z), 0); x = x0 + .06; c = r.choice(tins)
        while x < x1 - .08:
            if r.random() < .22: c = r.choice(tins)
            q = r.uniform(.07, .13); h = r.uniform(.16, .3); w.b(c, (q - .012, .2, h), (x + q / 2, y - .03, z + h / 2 + .012), .01); x += q


def shell(M, P, wd, D, H, bk, ops, seed, front=True, sideops=(), backdoor=True, par=.55, roof='silver'):
    """brick box with a parapet: front openings cut, blind party sides, a plain back with its doors, roof and what stands on it"""
    f, b = Wall(M, P, wd, ((0, -D / 2, 0), 0), seed), Wall(M, P, wd, ((0, D / 2, 0), 180), seed + 1); L, R = Wall(M, P, D, ((-wd / 2, 0, 0), -90), seed + 2), Wall(M, P, D, ((wd / 2, 0, 0), 90), seed + 3)
    if front: skin(f, bk, 0, H + par, ops, .34)
    bo = [(-wd / 2 + 1.4, 1.05, .15, 2.35)] if backdoor else []; skin(b, 'bk_back', 0, H + par * .5, bo, .3)
    for o in bo:
        b.b('d_black', (o[1], .06, o[3] - o[2]), (o[0], .12, (o[2] + o[3]) / 2), .006); b.b('galv', (.04, .1, .2), (o[0] + .38, .06, 1.2), .01); b.b('ironk', (.3, .2, .16), (o[0], -.1, o[3] + .3), .02, 2); b.b('porchl', (.2, .1, .06), (o[0], -.14, o[3] + .21), .01); b.b('concr', (1.6, .9, .15), (o[0], -.45, .075), .012)
    so = list(sideops); skin(L, 'bk_back', 0, H + par, [], .3); skin(R, bk if so else 'bk_back', 0, H + par, so, .3)
    for w, k in ((f, par), (b, par * .5), (L, par), (R, par)): w.b('concr', (w.L + .06, .42, .08), (0, .15, H + k + .04), .012, 2)
    box(M, roof, (wd - .5, D - .5, .06), (0, 0, H), 0); b.b('gutter', (wd - .4, .12, .1), (0, -.07, H - .1), .02, 2); b.put(pipe(M, 'gutter', [(wd / 2 - .3, -.08, H - .1), (wd / 2 - .3, -.08, .2)], .05))
    b.b('galv', (.34, .2, .6), (wd / 2 - 1.2, -.1, 1.5), .02, 2); b.put(pipe(M, 'galv', [(wd / 2 - 1.2, -.06, 1.8), (wd / 2 - 1.2, -.06, H - .5)], .022)); acunit(M, P, wd * .12, D * .12, H)
    P.append(turned(M, 'galv', [(0, .9), (.26, .84), (.26, .7), (.16, .66), (.16, 0), (0, 0)], (-wd * .25, D * .28, H), segs=16)); P.append(pipe(M, 'galv', [(-wd * .3, -D * .1, H), (-wd * .3, -D * .1, H + .55)], .05))
    return f, b, L, R


def flats(w, H0, xs, z, h=1.7, wd=.9, lint='stone', fr='sashw', ac=(), cols=('b1', 'b2'), tr='marble'):
    for k, u in enumerate(xs): lintel(w, (u, wd, z, z + h), lint, cols, tr); sash(w, (u, wd, z, z + h), fr, ac=k in ac)


def es_market():
    """the corner store: door cut across the corner, signs, a cage on the glass, fruit out front, ice, flats over it. The street corner is the building's right front (+X, -Y)"""
    M, P = new(); W, D, H = 8.0, 12.0, 7.6; X = 1.5; bk = 'bk_red'; up = [(-2.9, .95, 4.5, 6.3), (-1.1, .95, 4.5, 6.3), (.8, .95, 4.5, 6.3)]; r = Rn(2)
    f = Wall(M, P, W - X, ((-X / 2, -D / 2, 0), 0), 1); uo = [(u + X / 2, *q) for u, *q in up]; ff = [(-1.15 + .0, 3.7, 0, 3.3), (2.15, 1.0, .02, 2.6)]
    skin(f, bk, 0, H + .55, ff + uo, .34); so = [(-4.0 + .0, 2.6, 0, 3.3), (-1.0, .95, 1.5, 3.0), (2.4, 1.05, .1, 2.5)] + [(u, .95, 4.5, 6.3) for u in (-3.9, -1.3, 1.3, 3.9)]
    s = Wall(M, P, D - X, ((W / 2, X / 2, 0), 90), 2); so = [(u + .15, *q) for u, *q in so]; skin(s, bk, 0, H + .55, so, .34)
    c = Wall(M, P, X * math.sqrt(2), ((W / 2 - X / 2, -D / 2 + X / 2, 0), 45), 3); co = [(0, 1.3, 0, 3.0), (0, .95, 4.5, 6.3)]; skin(c, bk, 0, H + .55, co, .34); shopdoor(c, 0, 1.26, 2.95, 'd_green', .22)
    shopwall(f, -3.0, .7, .75, 3.3, 'd_green', 3, bars=True); shopwall(s, -5.15, -2.55, .75, 3.3, 'd_green', 2, bars=True); shelves(f, -2.9, .6, 1.5, .8, 4); shelves(s, -5.1, -2.6, 1.6, .8, 7)
    door(f, 2.15, 1.0, .1, 2.6, 'd_black', 'd_green', num='901', grate=True); door(s, 2.55, 1.05, .1, 2.5, 'd_black', 'd_green', trans=False); lintel(s, so[1], 'plain', ()); sash(s, so[1], 'sashw', bars=True)
    for w, L in ((f, uo), (s, so[3:]), (c, co[1:])):
        for k, o in enumerate(L): lintel(w, o, 'stone', ()); sash(w, o, 'sashw', ac=(k == 1 and w is f) or (k == 2 and w is s))
    for w in (f, s, c): cornice(w, H + .12, 'metal' if w is not c else 'brick', 'corn_g'); w.b('d_green', (w.L, .2, .2), (0, .0, 4.05), .014, 2)
    signbox(f, -.35, 3.66, 5.4, .62, [('MILES & SON MARKET', .33, 0, .1, 'sg_y'), ('COLD DRINKS  ·  DELI  ·  PRODUCE', .13, 0, -.19, 'white')], 'aw_g', 'ironk', .24, 4); signbox(s, -3.7, 3.66, 3.4, .62, [('MARKET', .38, 0, 0, 'sg_y')], 'aw_g', 'ironk', .24, 2)
    c.b('sg_r', (.9, .08, 1.25), (0, -.7, 3.75), .02); c.b('ironk', (.05, .7, .05), (0, -.35, 4.2), .01)
    for dy in (-.745, -.655): c.put(at(letters('OPEN', .24, M['white'], (0, 0, 0), depth=.004, bevel=0), (0, dy, 3.98), RZ(0 if dy < -.7 else 180))); c.put(at(letters('24 HRS', .17, M['sg_y'], (0, 0, 0), depth=.004, bevel=0), (0, dy, 3.62), RZ(0 if dy < -.7 else 180)))
    neon(f, 'OPEN', -2.3, .1, 2.5, .2, 'openr'); neon(s, 'ICE', -4.7, .1, 2.5, .2, 'openb')
    for w, x, rows in ((f, -.2, (('SUBS', .2, 'sg_r'), ('HOT COFFEE', .11, 'ink'), ('1.25', .22, 'sg_g'))), (s, -3.2, (('MILK', .2, 'sg_b'), ('EGGS BREAD', .11, 'ink'), ('ATM INSIDE', .11, 'sg_r')))):
        w.b('sg_w', (.8, .004, 1.0), (x, .1, 1.75), 0); [w.put(letters(t, z, M[m], (x, .094, 2.06 - .29 * k), depth=.001, bevel=0)) for k, (t, z, m) in enumerate(rows)]
    # the stands on the pavement: tilted boxes of fruit under an awning, crates, the ice chest, a bench seat of milk crates
    for k in range(4):
        x = -3.45 + k * .92
        for j, (y, z) in enumerate(((-.35, .82), (-.8, .56))):
            f.b('pine', (.86, .5, .1), (x, y, z), .01, tilt=RX(18)); m = ('fr_o', 'fr_r', 'fr_g', 'mu_gold', 'fr_g', 'fr_r', 'fr_o', 'melon')[k * 2 + j]; big = m == 'melon'
            for i in range(6 if big else 28): q = Rn(k * 99 + i + j * 7); f.put(turned(M, m, [(0, -.045), (.032, -.032), (.045, 0), (.032, .032), (0, .045)] if not big else [(0, -.13), (.09, -.09), (.13, 0), (.09, .09), (0, .13)], (x + q.uniform(-.37, .37), y + q.uniform(-.19, .19), z + .1 + (.02 if i % 3 else .06)), segs=8 if not big else 14))
        for a in (-.38, .38): f.b('pine', (.05, .05, .8), (x + a, -.35, .4), .004); f.b('pine', (.05, .05, .5), (x + a, -.95, .25), .004)
        f.b('sg_w', (.24, .01, .15), (x, -1.04, .78), .003); f.put(letters(('3/1.00', '.99 LB', '4/2.00', '1.49')[k], .075, M['sg_r'], (x, -1.047, .78), depth=.001, bevel=0))
    awning(f, -1.15, 4.1, 3.3, 1.25, .5, 'aw_g', 'aw_w', .26)
    s.b('white', (1.5, .8, 1.75), (.75, -.45, .9), .03, 2); s.b('sg_b', (1.2, .01, .5), (.75, -.857, 1.35), .004); s.put(letters('ICE', .4, M['white'], (.75, -.866, 1.35), depth=.002, bevel=0)); s.b('steel', (.7, .02, .7), (.75, -.86, .55), .01)
    for k in range(5): f.b(('milk', 'sg_r', 'cs_k')[k % 3], (.34, .34, .3), (3.05 + (k % 2) * .02, -.25 - .0, .15 + k * .3) if k < 3 else (2.75, -.62 - .36 * (k - 3), .15), .012)
    shell(M, P, W, D, H, bk, [], 9, front=False, sideops=[(0, D + 1, -1, 99)])
    return done(M, P, 'corner store with flats over it', dir=(.9, -1, .4))


def store(desc, W, D, bk, corn, seed, shop, H=7.4, flat_=True, par=.55):
    """a shop in the row, one or two storeys: shop(f, M, P) builds the ground floor and returns its openings first"""
    M, P = new(); xs = [-W / 2 + 1.1 + k * (W - 2.2) / max(1, round(W / 2.0) - 1) for k in range(round(W / 2.0))]; f = Wall(M, P, W, ((0, -D / 2, 0), 0), seed); up = [(u, .95, 4.45, 6.2) for u in xs] if flat_ else []
    ops = shop(f, M, P); shell(M, P, W, D, H if flat_ else 4.3, bk, [], seed, front=False); skin(f, bk, 0, (H if flat_ else 4.3) + par, ops + up, .34)
    for k, o in enumerate(up): lintel(f, o, ('stone', 'segment', 'hood')[seed % 3], ('b1', 'b2'), corn[1] if seed % 3 == 2 else 'marble'); sash(f, o, 'sashw', ac=(k + seed) % 3 == 0)
    cornice(f, (H if flat_ else 4.3) + .1, *corn); return done(M, P, desc)


def carry(f, M, P):
    shopwall(f, -2.6, .55, .8, 3.0, 'sashd', 2, trans=0); shopdoor(f, 1.55, 1.2, 2.95, 'sashd', .5); f.b('bk_deep', (.62, .3, 3.0), (2.5, .15, 1.5), 0, uv=1.8)
    signbox(f, 0, 3.55, 5.6, .8, [('GOLDEN SPOON', .4, 0, .15, 'sg_y'), ('CARRY OUT  ·  CHICKEN  ·  SUBS  ·  LAKE TROUT', .14, 0, -.22, 'white')], 'sg_r', 'sashd', .34)
    f.b('steel', (3.0, .5, 1.05), (-1.05, 1.5, 1.2), .01); f.b('clear', (3.0, .03, 1.0), (-1.05, 1.3, 2.2), 0)       # counter behind thick glass, the menu lit over it
    for k in range(4): f.b('sg_w', (.68, .03, .5), (-2.15 + k * .73, 1.9, 2.62), .006); [f.b(('sg_r', 'ink', 'ink', 'ink')[j], (.5, .004, .03 if j else .06), (-2.15 + k * .73, 1.88, 2.78 - j * .09), 0) for j in range(4)]
    neon(f, 'OPEN', -1.9, .08, 2.55, .22, 'openr'); neon(f, 'WINGS', .0, .08, 2.55, .15, 'openb')
    for x, c, t in ((-1.9, 'fr_o', 'HALF & HALF'), (-.35, 'mu_gold', 'BOX 7.99')): f.b('sg_w', (.85, .004, .62), (x, .1, 1.35), 0); f.put(turned(M, c, [(0, 0), (.17, 0), (.17, -.004)], (x, .095, 1.44), RX(90), 18)); f.put(letters(t, .1, M['sg_r'], (x, .093, 1.13), depth=.001, bevel=0))
    return [(-1.0, 3.2, 0, 3.05), (1.55, 1.2, 0, 3.0)]


def laundry(f, M, P):
    shopwall(f, -4.1, .4, .5, 3.1, 'vinyl', 3, trans=.5); shopwall(f, 2.0, 4.1, .5, 3.1, 'vinyl', 2, trans=.5); shopdoor(f, 1.2, 1.5, 3.05, 'vinyl', .3)
    signbox(f, 0, 3.6, 8.2, .85, [('BRIGHT WASH', .48, -.9, .1, 'sg_b'), ('COIN LAUNDRY', .2, -.9, -.27, 'sg_r'), ('WASH  DRY  FOLD', .19, 2.7, .0, 'sg_b')], 'sg_w', 'galv', .32)
    for x in [-3.7 + .72 * k for k in range(6)] + [2.4, 3.12, 3.84]:                                                    # the big drums along the back wall, washers in front
        f.b('white', (.68, .5, 1.95), (x, 2.2, 1.0), .02); 
        for z in (.55, 1.45): f.put(turned(M, 'steel', [(.0, -.02), (.2, -.02), (.21, .02), (.26, .02), (.27, 0), (.27, -.03)], (x, 1.93, z), RX(90), 22)); f.put(turned(M, 'glass', [(0, .01), (.2, .0)], (x, 1.94, z), RX(90), 18))
        if x < .3: f.b('white', (.66, .6, .95), (x, 1.05, .5), .03, 2); f.b('sg_b', (.6, .1, .14), (x, 1.24, 1.02), .01)
    neon(f, 'OPEN 24 HRS', 3.05, .08, 2.35, .16, 'openb'); return [(-1.85, 4.5, 0, 3.15), (1.2, 1.5, 0, 3.1), (3.05, 2.1, 0, 3.15)]


def barber(f, M, P):
    shopwall(f, -2.0, .5, .7, 3.05, 'd_red', 2); shopdoor(f, 1.35, 1.15, 2.95, 'd_red', .45)
    signbox(f, 0, 3.58, 4.4, .72, [('EASTSIDE FADES', .33, 0, .1, 'sg_y'), ('BARBER SHOP', .15, 0, -.2, 'white')], 'ink', 'ironk', .22, 2); z = 1.6; x = 2.12
    for k in range(9):                                                  # the pole
        f.put(turned(M, ('sg_r', 'white', 'sg_b')[k % 3], [(0, 0), (.075, 0), (.075, .1), (0, .1)], (x, -.16, z + k * .1), segs=16))
    for zz in (z - .06, z + .9): f.put(turned(M, 'steel', [(0, 0), (.1, 0), (.1, .06), (0, .1)], (x, -.16, zz), segs=16)); f.b('steel', (.05, .16, .05), (x, -.08, zz + .03), .008)
    for u in (-1.35, -.1):                                              # chairs and mirrors through the glass
        f.b('wine', (.55, .55, .14), (u, 1.4, .62), .05, 2); f.b('wine', (.52, .14, .66), (u, 1.7, .98), .05, 2); f.put(turned(M, 'steel', [(0, 0), (.3, 0), (.3, .04), (.07, .08), (.07, .55), (0, .55)], (u, 1.4, 0), segs=20)); f.b('steel', (.5, .3, .04), (u, .98, .28), .01)
        f.b('glass', (.85, .02, 1.0), (u, 2.5, 1.75), .004); f.b('porchl', (.95, .03, .05), (u, 2.48, 2.32), .004)
    for k in range(6): f.b('sg_w', (.24, .004, .3), (-1.75 + (k % 3) * .28, .1, 1.05 + (k // 3) * .34), 0); f.b(('mu_brown', 'ink')[k % 2], (.12, .003, .16), (-1.75 + (k % 3) * .28, .096, 1.05 + (k // 3) * .34), .0)
    return [(-.75, 2.55, 0, 3.1), (1.35, 1.15, 0, 3.0)]


def pawn(f, M, P):
    shopwall(f, -2.7, .6, .8, 3.0, 'ironk', 3, bars=True, trans=0); shopdoor(f, 1.65, 1.2, 2.95, 'ironk', .5)
    signbox(f, 0, 3.55, 5.6, .75, [('LUCKY 7 PAWN', .42, 0, .1, 'sg_y'), ('GOLD  ·  TOOLS  ·  GUITARS  ·  LOANS', .14, 0, -.23, 'white')], 'sg_b', 'ironk', .26)
    for a in (-.2, .0, .2): f.put(turned(M, 'gold', [(0, .15), (.1, .11), (.15, 0), (.1, -.11), (0, -.15)], (2.5 + a, -.55, 3.0 - (.24 if a == 0 else 0)), segs=20))
    f.put(pipe(M, 'gold', [(2.5, 0, 3.4), (2.5, -.55, 3.4), (2.5, -.55, 3.2)], .02)); f.put(pipe(M, 'gold', [(2.28, -.55, 3.18), (2.72, -.55, 3.18)], .014)); shelves(f, -2.6, .5, 1.3, .85, 21, 4, ('d_wood', 'ink', 'steel', 'gold', 'sashd', 'mu_brown'))
    neon(f, 'WE BUY GOLD', -1.0, .1, 2.6, .16, 'openr'); return [(-1.05, 3.4, 0, 3.05), (1.65, 1.2, 0, 3.0)]


def es_church():
    """a corner church of the 1910s: gabled brick front, lancet windows of coloured glass, a square belfry with a copper cap, broad steps, the letterboard"""
    M, P = new(); W, D, H, bk = 12.0, 20.0, 7.2, 'bk_iron'; f = Wall(M, P, W, ((0, -D / 2, 0), 0), 5); base = 1.2; ap = 5.0
    # front: brick up to the gable, cut by the great window and the doors
    ops = [(0, 2.6, base, base + 3.4), (-4.0, 1.0, base + .8, base + 3.6), (4.0, 1.0, base + .8, base + 3.6), (0, 3.0, base + 4.4, base + 7.2)]; skin(f, bk, base, H, ops, .4); skin(f, 'concr', 0, base, [(0, 3.4, .9, base)], .44, .05)
    def lancet(w, u, wd, z0, z1, seed, out=.05):
        r = Rn(seed); n = 9; hw = wd / 2; sp = z1
        def edge(t): return hw * math.cos(t * math.pi / 2) ** .8, sp + wd * .95 * math.sin(t * math.pi / 2)
        zs = [z0 + (sp - z0) * i / 6 for i in range(7)]; bands = [(zs[i], zs[i + 1], hw, hw) for i in range(6)] + [(edge(i / 4)[1], edge((i + 1) / 4)[1], edge(i / 4)[0], edge((i + 1) / 4)[0]) for i in range(4)]
        for i, (a, b, p, q) in enumerate(bands):
            m = 5 if wd > 2 else 3
            for k in range(m):
                x0, x1 = -1 + 2 * k / m, -1 + 2 * (k + 1) / m; w.put(C.loft('gl', [[(u + x0 * p, .16, a), (u + x1 * p, .16, a)], [(u + x0 * q, .16, b), (u + x1 * q, .16, b)]], M[r.choice(['stainr', 'stainb', 'staing', 'stainb'])], closed=False, smooth=False))
                w.put(pipe(M, 'ironk', [(u + x0 * p, .145, a), (u + x0 * q, .145, b)], .014))
            w.b('ironk', (2 * p, .02, .025), (u, .145, a), 0)
        for s in (-1, 1): w.b('marble', (.16, .3, sp - z0), (u + s * (hw + .06), .1 - out, (z0 + sp) / 2), .014, 2)
        for i in range(8):
            a, b = edge(i / 8), edge((i + 1) / 8)
            for s in (-1, 1): L = math.hypot(b[0] - a[0], b[1] - a[1]) + .09; w.b('marble', (L, .3, .17), (u + s * ((a[0] + b[0]) / 2 + .05), .1 - out, (a[1] + b[1]) / 2 + .04), .012, 2, tilt=RY(-s * math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))))
        w.b('marble', (wd + .5, .36, .12), (u, .06 - out, z0 - .06), .014, 2)
    # gable in brick
    P.append(C.loft('gb', [[(-W / 2, -D / 2, H), (W / 2, -D / 2, H)], [(-.02, -D / 2, H + ap), (.02, -D / 2, H + ap)]], M[bk], closed=False, smooth=False, uv=1.8)); P.append(C.loft('gb', [[(W / 2, D / 2, H), (-W / 2, D / 2, H)], [(.02, D / 2, H + ap), (-.02, D / 2, H + ap)]], M['bk_back'], closed=False, smooth=False, uv=1.8))
    lancet(f, 0, 3.0, base + 4.4, base + 6.2, 1, .12); box(M, bk, (3.0, .1, 1.0), (0, -D / 2 + .5, H - .3), 0); [lancet(f, s * 4.0, 1.0, base + .8, base + 2.9, 2 + s) for s in (-1, 1)]
    an = math.degrees(math.atan2(ap, W / 2)); LL = math.hypot(ap, W / 2)
    for s in (-1, 1):
        f.b('marble', (LL + .3, .5, .16), (s * W / 4, .1, H + ap / 2 + .06), .016, 2, tilt=RY(s * an)); 
        P.append(C.loft('rf', [[(s * (W / 2 + .3), -D / 2 + .3, H - .25), (s * (W / 2 + .3), D / 2 - .0, H - .25)], [(0, -D / 2 + .3, H + ap), (0, D / 2, H + ap)]][::s], M['shingle'], closed=False, smooth=False, uv=1.0)); [q.data.flip_normals() for q in P[-1:] if q.data.polygons[0].normal.z < 0]
        box(M, 'gutter', (.13, D - .3, .12), (s * (W / 2 + .34), .1, H - .24), .02)
        v = Wall(M, P, D, ((s * W / 2, 0, 0), s * 90), 8 + s); vo = [(u, 1.0, base + .8, base + 3.4) for u in (-7.2, -3.6, 0, 3.6, 7.2)]; skin(v, bk if s > 0 else bk, base, H, vo, .34); skin(v, 'concr', 0, base, [], .4, .05); [lancet(v, u, 1.0, base + .8, base + 2.9, 20 + k) for k, (u, *_) in enumerate(vo)]
        for u in (-9, -5.4, -1.8, 1.8, 5.4, 9): v.b(bk, (.55, .7, H - 1.6), (u, -.25, (H - 1.6) / 2), 0, uv=1.8); v.b('marble', (.65, .8, .14), (u, -.27, H - 1.55), .014, 2, tilt=RX(-24))
    b = Wall(M, P, W, ((0, D / 2, 0), 180), 12); skin(b, 'bk_back', 0, H, [(4, 1.1, .1, 2.4)], .3); door(b, 4, 1.1, .1, 2.4, 'd_black', 'corn_k', trans=False)
    # doors, red, in a stone arch
    for s in (-1, 1):
        f.b('d_red', (1.24, .08, 3.3), (s * .64, .3, base + 1.65), .008); [f.b('d_red', (.9, .04, hh), (s * .64, .25, base + z), .02, 2) for z, hh in ((.5, .6), (1.4, .8), (2.5, .9))]; [f.put(pipe(M, 'ironk', [(s * 1.2, .24, base + z), (s * .5, .24, base + z)], .02)) for z in (.55, 2.7)]; f.b('gold', (.04, .06, .3), (s * .14, .22, base + 1.15), .01, 2)
        f.b('marble', (.3, .5, 3.5), (s * 1.45, .0, base + 1.75), .016, 2); f.b('ironk', (.2, .22, .42), (s * 1.95, -.16, base + 2.3), .02, 2); f.b('porchl', (.14, .16, .3), (s * 1.95, -.17, base + 2.28), .01)
    f.b('marble', (3.5, .56, .36), (0, -.02, base + 3.6), .02, 2); f.put(letters('GREATER HOPE BAPTIST CHURCH', .165, M['ink'], (0, -.31, base + 3.6), depth=.004, bevel=0)); steps(M, P, 0, -D / 2, base, 5.2, 7, 'marble', 2); [box(M, bk, (.4, 2.1, base + .35), (s * 2.85, -D / 2 - 1.0, (base + .35) / 2), 0, uv=1.8) for s in (-1, 1)]; [box(M, 'marble', (.54, 2.24, .12), (s * 2.85, -D / 2 - 1.0, base + .4), .016) for s in (-1, 1)]
    # belfry on the left corner
    x, y, t = -W / 2 - .6, -D / 2 + 1.9, 3.8; Ht = 13.0
    for rz, ox, oy in ((0, 0, -1), (90, 1, 0), (180, 0, 1), (-90, -1, 0)):
        w = Wall(M, P, t, ((x + ox * t / 2, y + oy * t / 2, 0), rz), 30 + rz); o = [(0, 1.5, Ht - 3.6, Ht - 1.3)]; skin(w, bk, 0, Ht, o, .36); w.b('dark', (1.5, .02, 2.3), (0, .34, Ht - 2.45), 0); [w.b('corn_w', (1.42, .16, .02), (0, .18, Ht - 3.5 + k * .19), 0, tilt=RX(35)) for k in range(12)]; w.b('marble', (1.8, .4, .16), (0, .04, Ht - 3.68), .014, 2); w.b('marble', (1.9, .36, .24), (0, .05, Ht - 1.18), .014, 2)
        [w.b('marble', (t + .14, .3, .16), (0, .06, z), .014, 2) for z in (1.2, 5.0, Ht - 4.4)]; cornice(w, Ht - .1, 'brick', 'bk_iron'); [w.b(bk, (.5, .16, Ht - 4.4), (s * (t / 2 - .25), -.06, (Ht - 4.4) / 2), 0, uv=1.8) for s in (-1, 1)]
        if rz == 0: lancet(w, 0, .9, 2.2, 3.7, 44)
    q = lambda e, z: [(x + a * e, y + b * e, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; P.append(C.loft('sp', [q(t / 2 + .3, Ht + .42), q(t / 2 + .1, Ht + .6), q(t / 2 - .5, Ht + 1.6), q(.5, Ht + 4.4), q(.08, Ht + 5.4)], M['greenc'], smooth=False, cap_start=True, cap_end=True, uv=1.0)); box(M, 'gold', (.09, .09, 1.3), (x, y, Ht + 6.0), .01); box(M, 'gold', (.75, .09, .09), (x, y, Ht + 6.2), .01)
    # the board on the lawn side
    bx = 4.3; by = -D / 2 - 2.1; box(M, bk, (2.4, .5, .7), (bx, by, .35), 0, uv=1.8); box(M, 'marble', (2.6, .62, .1), (bx, by, .75), .014); box(M, 'ink', (2.3, .22, 1.35), (bx, by, 1.5), .02); box(M, 'sg_w', (2.1, .02, 1.12), (bx, by - .11, 1.48), 0)
    for t_, s_, z in (('GREATER HOPE BAPTIST', .13, 1.92), ('SUNDAY WORSHIP 10 AM', .115, 1.68), ('BIBLE STUDY WED 7 PM', .115, 1.5), ('COME AS YOU ARE', .15, 1.2)): P.append(letters(t_, s_, M['ink'], (bx, by - .125, z), depth=.001, bevel=0))
    for k in range(7): flower(M, P, bx - 1.0 + k * .33, by - .5, -.02, .2, 60 + k, ('mu_gold', 'fr_r', 'white'))
    return done(M, P, 'corner church', dir=(.6, -1, .3))


def es_rec():
    """the recreation centre: a low modern block of buff brick and a gym behind it, with a mural of our own along the gym"""
    M, P = new(); W, D = 26.0, 11.0; bk = 'bk_iron'; ops = [(-9.6, 4.6, .6, 3.0), (-4.4, 4.0, .6, 3.0), (1.2, 4.4, 0, 3.2), (6.6, 4.4, .6, 3.0), (11.2, 1.6, .6, 3.0)]; f, b, L, R = shell(M, P, W, D, 4.2, bk, ops, 40, par=.4); f.b('corn_g', (W + .1, .5, .5), (0, -.05, 3.75), .02, 2)
    for a, c, n in ((-11.9, -7.3, 3), (-6.4, -2.4, 3), (4.4, 8.8, 3), (10.4, 12.0, 1)): shopwall(f, a, c, .6, 3.0, 'sashd', n, base=bk, trans=.6)
    for s in (-1, 1): shopdoor(f, 1.2 + s * 1.05, 2.0, 3.15, 'sashd', .3)
    box(M, 'corn_g', (7.0, 3.2, .3), (1.2, -D / 2 - 1.4, 3.55), .02); [P.append(turned(M, 'galv', [(0, 0), (.16, 0), (.16, .04), (.08, .06), (.08, 3.4), (0, 3.4)], (1.2 + s * 3.1, -D / 2 - 2.6, 0), segs=18)) for s in (-1, 1)]; [P.append(turned(M, 'porchl', [(0, 0), (.13, 0), (.12, -.03), (0, -.03)], (1.2 + k * 1.7, -D / 2 - 1.6, 3.4), segs=14)) for k in (-1, 0, 1)]
    f.put(letters('EASTSIDE RECREATION CENTER', .46, M['white'], (-6.0, -.34, 3.75), depth=.03, bevel=0)); gx, gy, GW, GD, GH = 3.0, 13.4, 20.0, 16.0, 8.4      # the gym
    for w, m, mur in ((Wall(M, P, GW, ((gx, gy - GD / 2, 0), 0), 50), bk, 0), (Wall(M, P, GW, ((gx, gy + GD / 2, 0), 180), 51), 'bk_back', 0), (Wall(M, P, GD, ((gx - GW / 2, gy, 0), -90), 52), bk, 0), (Wall(M, P, GD, ((gx + GW / 2, gy, 0), 90), 53), bk, 1)):
        o = [(u, 2.4, 6.0, 7.6) for u in ([-7, -3.5, 0, 3.5, 7] if w.L > 18 else [-5, 0, 5])]; skin(w, m, 0, GH, o, .34); w.b('concr', (w.L + .1, .5, .12), (0, .12, GH + .06), .014, 2)
        for u, wd, z0, z1 in o: [w.b('ice', (.38, .1, .38), (u - 1.0 + i * .4, .1, z0 + .2 + j * .4), .02, 1) for i in range(6) for j in range(4)]
        # piers between the windows, a block base, a band under the glass, a corbelled top, spouts, wall lamps, a steel door with its hood
        us = [k * 3.5 - 8.75 for k in range(6)] if w.L > 18 else [-7.6, -2.5, 2.5, 7.6]; pm = m
        w.b('concr', (w.L + .08, .1, .7), (0, .0, .35), .012); w.b('concr', (w.L + .04, .14, .14), (0, .0, 5.86), .012); w.b('concr', (w.L + .04, .12, .1), (0, .0, 7.75), .01)
        for j in range(3): w.b(pm, (w.L, .06 + .05 * j, .1), (0, -.02 - .02 * j, GH - .42 + j * .11), 0, uv=1.8)
        if not mur:
            for u in us: w.b(pm, (.56, .2, GH - 1.1), (u, -.06, (GH - 1.1) / 2 + .7), 0, uv=1.8)
            for u in us[1::2]: w.put(pipe(M, 'galv', [(u + .5, -.09, GH - .2), (u + .5, -.09, .25), (u + .5, -.25, .1)], .055)); w.b('galv', (.3, .2, .26), (u + .5, -.1, GH - .3), .02)
            u = (us[1] + us[2]) / 2; w.b('corn_g', (1.9, .08, 2.3), (u, -.01, 1.25), .01); [w.b('galv', (.03, .06, .22), (u + s * .12, -.07, 1.15), .008) for s in (-1, 1)]; w.b('ink', (.02, .01, 2.2), (u, -.055, 1.25), 0); w.b('concr', (2.3, .3, .2), (u, -.02, 2.55), .014)
            for q in us[:-1]: w.b('ironk', (.34, .22, .2), (q + 1.75, -.12, 5.35), .03, 2); w.b('porchl', (.26, .12, .03), (q + 1.75, -.15, 5.24), .006)
        if mur: mural(w, 0, .75, 14.6, 4.9, 'play')
    box(M, 'silver', (GW - .4, GD - .4, .08), (gx, gy, GH - .1), 0); acunit(M, P, gx - 4, gy + 3, GH - .05); acunit(M, P, gx + 5, gy - 2, GH - .05)
    return done(M, P, 'recreation centre with its gym', dir=(.9, -1, .5), zoom=1.0)


def mural(w, u, z0, W, H, kind='sun', y=-.022):
    """a wall painting built from flat cut shapes, our own design: a rising sun of rays, rowhouse roofs, big hands or a player reaching, flowers"""
    def pl(m, pts, d=0): o = C.loft('mu', [[(u + a, y - d, z0 + b) for a, b in pts[:len(pts) // 2]], [(u + a, y - d, z0 + b) for a, b in pts[len(pts) // 2:][::-1]]], w.M[m], closed=False, smooth=False); o.data.polygons[0].normal.y > 0 and o.data.flip_normals(); w.put(o)
    def disc(m, x, z, r, d, n=26, a0=0, a1=TAU, r0=0): o = C.loft('mu', [[(u + x + q * math.cos(a0 + (a1 - a0) * i / n), y - d, z0 + z + q * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)] for q in (max(r0, .001), r)], w.M[m], closed=False, smooth=False); o.data.polygons[-1].normal.y > 0 and o.data.flip_normals(); w.put(o)
    r = Rn(len(kind) * 7 + int(W)); pl('mu_sky', [(-W / 2, 0), (W / 2, 0), (W / 2, H), (-W / 2, H)]); sx = -W * .12; sz = H * .42
    for k in range(18):
        a0, a1 = math.pi * k / 18, math.pi * (k + .55) / 18; R = 99
        def hit(a): t = min((W / 2 - sx) / math.cos(a) if math.cos(a) > 1e-3 else 99, (-W / 2 - sx) / math.cos(a) if math.cos(a) < -1e-3 else 99, (H - sz) / max(1e-3, math.sin(a))); return sx + t * math.cos(a), sz + t * math.sin(a)
        p, q = hit(a0), hit(a1); pl(('mu_plum', 'mu_teal', 'mu_red')[k % 3], [(sx, sz), p, q, (sx + .01, sz)], .001)
    for k, (m, q) in enumerate((('mu_red', .5), ('mu_sun', .42), ('mu_gold', .33), ('mu_cream', .22))): disc(m, sx, sz, H * q, .002 + k * .001, 34, 0, math.pi)
    x = -W / 2                                                          # the roofs of the row across the bottom
    while x < W / 2 - .05:
        l = min(W / 2 - x, r.uniform(.8, 1.3)); h = H * r.uniform(.24, .38); m = r.choice(['mu_red', 'mu_teal', 'mu_cream', 'mu_gold', 'mu_plum', 'mu_brown']); pl(m, [(x, 0), (x + l, 0), (x + l, h), (x, h)], .007); pl('ink', [(x, h), (x + l, h), (x + l, h + .07), (x, h + .07)], .008)
        for i in range(2):
            for j in range(int(h / .62)): a = x + l * (.18 + .42 * i); pl('mu_gold' if r.random() < .5 else 'ink', [(a, .28 + j * .6), (a + l * .22, .28 + j * .6), (a + l * .22, .62 + j * .6), (a, .62 + j * .6)], .009)
        x += l
    if kind == 'play':                                                  # a player going up with the ball
        S = H * .92; bx = W * .24
        def limb(m, a, b, t0, t1, d): dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz); nx, nz = -dz / l, dx / l; pl(m, [(a[0] + nx * t0, a[1] + nz * t0), (a[0] - nx * t0, a[1] - nz * t0), (b[0] - nx * t1, b[1] - nz * t1), (b[0] + nx * t1, b[1] + nz * t1)], d); disc(m, *a, t0, d, 12); disc(m, *b, t1, d, 12)
        g = lambda x_, z_: (bx + x_ * S, z_ * S)
        for a, b, t0, t1, m, d in ((g(.02, .42), g(.17, .3), .07, .055, 'mu_brown', .012), (g(.17, .3), g(.1, .1), .055, .035, 'mu_brown', .012), (g(-.02, .42), g(-.13, .24), .07, .055, 'mu_brown', .013), (g(-.13, .24), g(-.28, .16), .052, .034, 'mu_brown', .013), (g(.0, .46), g(.05, .43), .1, .1, 'mu_gold', .014), (g(0, .68), g(.01, .5), .1, .085, 'mu_cream', .015), (g(.07, .72), g(.16, .86), .045, .035, 'mu_brown', .016), (g(.16, .86), g(.18, .98), .034, .026, 'mu_brown', .016), (g(-.08, .72), g(-.2, .66), .045, .034, 'mu_brown', .012), (g(-.2, .66), g(-.23, .78), .032, .025, 'mu_brown', .012), (g(.01, .76), g(.015, .8), .032, .03, 'mu_brown', .016)): limb(m, a, b, t0 * S, t1 * S, d)
        disc('mu_brown', *g(.025, .855), .058 * S, .017); disc('ink', *g(.02, .872), .06 * S, .0175, 20, .1, math.pi + .1); disc('fr_o', *g(.195, 1.03), .062 * S, .017); disc('ink', *g(.195, 1.03), .064 * S, .0175, 24, 0, TAU, .058 * S)
        w.put(letters('RISE', H * .24, w.M['mu_cream'], (u - W * .27, y - .02, z0 + H * .78), depth=.001, bevel=0))
    else:
        for k in range(7):                                              # sunflowers in front
            a = -W / 2 + W * (k + .5) / 7; h = H * (.34 + .1 * (k % 2)); pl('d_green', [(a - .03, 0), (a + .03, 0), (a + .03, h), (a - .03, h)], .012); [disc('mu_gold', a + .23 * math.cos(q * TAU / 10), h + .23 * math.sin(q * TAU / 10), .1, .013, 8) for q in range(10)]; disc('mu_brown', a, h, .19, .014, 16); [pl('d_green', [(a, h * .4), (a + s * .34, h * .52), (a + s * .36, h * .56), (a, h * .52)], .0125) for s in (-1, 1)]
        w.put(letters('EASTSIDE', H * .17, w.M['mu_cream'], (u + W * .16, y - .02, z0 + H * .86), depth=.001, bevel=0))


def es_mural():
    """the end wall of a row: brick with the painting on it, to stand against the last house (faces -Y)"""
    M, P = new(); w = Wall(M, P, 10.6, ((0, 0, 0), 0), 3); w.b('concr', (10.4, .02, 5.9), (0, -.012, 3.2), 0); mural(w, 0, .3, 10.2, 5.7); return done(M, P, 'painted end wall', dir=(.2, -1, .1))


def ghost(rows, m, kind):
    """a sign painted straight on the end wall a lifetime ago, worn back to the brick: letters and a border, chipped out in patches (faces -Y)"""
    def go():
        M, P = new(); w = Wall(M, P, 10.6, ((0, 0, 0), 0), 5); r = Rn(len(rows) + kind); W, H, z0 = 8.4, 3.7, 3.0
        for z, h in ((z0, .1), (z0 + H, .1)): w.b(m, (W, .004, h), (0, -.02, z), 0)
        for s in (-1, 1): w.b(m, (.1, .004, H), (s * W / 2, -.02, z0 + H / 2), 0)
        z = z0 + H - .3
        for text, size in rows: z -= size * .82; w.put(letters(text, size, M[m], (0, -.02, z + size * .32), depth=.001, bevel=0)); z -= size * .34
        for k in range(150):                                            # where the paint has let go
            a = r.uniform(.03, .16); w.b('bk_back', (a * r.uniform(1, 2.4), .003, a * .5), (r.uniform(-W / 2, W / 2), -.0245, z0 + r.uniform(-.03, H + .03)), 0, uv=1.8)
        return done(M, P, 'old painted sign', dir=(.2, -1, .1))
    return go


def es_flats():
    """garden apartments: three storeys of brick, a stair hall in the middle, balconies, one entrance canopy"""
    M, P = new(); W, D, H, bk = 24.0, 11.0, 9.0, 'bk_orange'; xs = [-10.4, -7.8, -4.4, -2.0 - .3, 4.4 - .0, 2.3, 7.8, 10.4]; ops = [(0, 1.9, .15, 2.6), (0, 1.5, 3.6, 5.0), (0, 1.5, 6.6, 8.0)] + [(u, 1.35, .95 + 2.95 * k, 2.4 + 2.95 * k) for k in range(3) for u in (-10.2, -3.2, 3.2, 10.2)] + [(u, 1.9, .3 + 2.95 * k, 2.45 + 2.95 * k) for k in range(3) for u in (-6.7, 6.7)]; f, b, L, R = shell(M, P, W, D, H, bk, ops, 60, par=.4)
    shopdoor(f, 0, 1.9, 2.4, 'sashd', .25, .15); [f.b('concr', (W, .08, .1), (0, -.0, .55 + 2.95 * k), .01) for k in range(3)]
    for o in ops[1:3]: sash(f, o, 'sashw', 'blind')
    for k, o in enumerate(ops[3:15]):
        f.b('concr', (o[1] + .16, .24, .08), (o[0], .03, o[2] - .04), .01); [sash(f, (o[0] + s * o[1] / 4, o[1] / 2, o[2], o[3]), 'sashw', ac=s > 0 and k % 3 == 0) for s in (-1, 1)]
    for k, (u, wd, z0, z1) in enumerate(ops[15:]):
        [sash(f, (u + s * .475, .95, z0, z1), 'sashw', 'curt_b' if k % 2 else 'lace') for s in (-1, 1)]; zz = z0 - .08
        if z0 > 1:
            f.b('concr', (3.2, 1.5, .16), (u, -.7, zz), .012); [f.b('ironk', (3.1, .03, .04), (u, -1.4, zz + h), .004) for h in (.16, 1.05)]; [f.b('ironk', (.016, .016, .9), (u - 1.5 + i * .125, -1.4, zz + .6), 0) for i in range(25)]
            for s in (-1, 1): [f.b('ironk', (.03, 1.4, .04), (u + s * 1.54, -.7, zz + h), .004) for h in (.16, 1.05)]; [f.b('ironk', (.016, .016, .9), (u + s * 1.54, -.1 - i * .13, zz + .6), 0) for i in range(11)]
            it = Rn(k); f.b(('aw_g', 'milk', 'd_wood')[k % 3], (.5, .5, .42), (u + it.uniform(-1, 1), -.6, zz + .3), .04, 2); k % 2 and pot(M, P, u + 1.1, -D / 2 - 1.1, zz + .08, .15, k); k % 3 == 0 and [f.b(('mu_red', 'white', 'mu_teal')[i], (.5, .02, .62), (u - .9 + i * .6, -1.43, zz + .78), .004) for i in range(3)]
    box(M, 'corn_g', (3.2, 1.9, .16), (0, -D / 2 - .9, 2.95), .014); [iron(M, P, [(s * 1.4, -D / 2 - 1.7, 0), (s * 1.4, -D / 2 - 1.7, 2.9)], .04) for s in (-1, 1)]; f.put(letters('BUILDING', .16, M['white'], (0, -1.87, 2.95), depth=.004, bevel=0)); P.append(turned(M, 'porchl', [(0, 0), (.15, 0), (.13, -.08), (0, -.1)], (0, -D / 2 - .9, 2.86), segs=16)); box(M, 'concr', (2.4, 1.6, .15), (0, -D / 2 - .8, .075), .012)
    bo = [(u, 1.35, .95 + 2.95 * k, 2.4 + 2.95 * k) for k in range(3) for u in (-9, -5, 1.5, 5, 9)]; [(b.b('concr', (o[1] + .16, .1, .08), (o[0], -.03, o[2] - .04), .01), b.b('sashw', (o[1], .05, o[3] - o[2]), (o[0], -.01, (o[2] + o[3]) / 2), .01), b.b('glass', (o[1] - .16, .01, o[3] - o[2] - .16), (o[0], -.04, (o[2] + o[3]) / 2), 0), b.b('sashw', (o[1], .02, .05), (o[0], -.045, (o[2] + o[3]) / 2), 0)) for o in bo]
    return done(M, P, 'garden apartments', dir=(.5, -1, .4))


def es_school():
    """an old city school of three tall brick storeys on a stone base: PUBLIC SCHOOL over the doors"""
    M, P = new(); W, D, H, bk = 34.0, 15.0, 11.6, 'bk_red'; bays = [-14.4, -11.2, -8.0, 8.0, 11.2, 14.4]; mid = [-3.6, 0, 3.6]; ops = [(u, 2.3, z, z + 2.5) for z in (1.5, 5.2, 8.5) for u in bays] + [(u, 2.1, z, z + 2.5) for z in (5.2, 8.5) for u in mid] + [(0, 3.2, .9, 4.2)] + [(s * 3.9, 1.3, 1.6, 3.8) for s in (-1, 1)]
    f, b, L, R = shell(M, P, W, D, H, bk, ops, 70, par=.9); f.b('concr', (W + .1, .5, .9), (0, .1, .45), .02, 2); [f.b('marble', (W + .06, .3, .2), (0, .04, z), .014, 2) for z in (1.2, 4.7, H + .2)]; [f.b(bk, (.8, .2, H - 1.2), (s * u, -.08, H / 2 + .5), 0, uv=1.8) for s in (-1, 1) for u in (5.9, 16.5)]
    for u, wd, z0, z1 in ops[:24] + ops[25:]:
        n = 3 if wd > 2 else 2; [sash(f, (u - wd / 2 + (k + .5) * wd / n, wd / n, z0, z1), 'corn_g', ('shade', 'blind')[k % 2]) for k in range(n)]; lintel(f, (u, wd, z0, z1), 'stone', ())
    [f.put(turned(M, 'marble', [(0, 0), (.42, 0), (.42, .12), (.34, .18), (.3, .3), (.28, 2.9), (.34, 3.0), (.42, 3.1), (.42, 3.25), (0, 3.25)], (s * 1.9, -.55, .9), segs=26)) for s in (-1, 1)]; f.b('marble', (5.2, 1.3, .5), (0, -.35, 4.42), .02, 2); f.b('marble', (5.6, 1.5, .14), (0, -.4, 4.74), .02, 2); f.put(letters('PUBLIC SCHOOL No. 14', .27, M['ink'], (0, -1.012, 4.42), depth=.006, bevel=0))
    [shopdoor(f, s * .8, 1.56, 3.2, 'd_green', .3, .9) for s in (-1, 1)]; steps(M, P, 0, -D / 2, .9, 5.0, 6, 'concr', 2); [cornice(w, H + .1, 'brick', bk) for w in (f,)]; f.b('marble', (6.4, .5, .9), (0, .02, H + 1.2), .02, 2); f.put(letters('1911', .5, M['ink'], (0, -.24, H + 1.2), depth=.01, bevel=0))
    for w, sg in ((L, 1), (R, -1), (b, 0)):
        for z in (1.5, 5.2, 8.5):
            for u in ([-4.8, -1.6, 1.6, 4.8] if sg else [-13, -9.5, -6, -2.5, 2.5, 6, 9.5, 13]): w.b('corn_g', (2.1, .06, 2.4), (u, -.02, z + 1.25), .01); w.b('glass', (1.94, .01, 2.24), (u, -.055, z + 1.25), 0); [w.b('corn_g', (.05, .03, 2.3), (u + q, -.06, z + 1.25), 0) for q in (-.35, .35)]; w.b('corn_g', (2.0, .03, .05), (u, -.06, z + 1.25), 0); w.b('marble', (2.4, .14, .12), (u, -.05, z - .02), .012); w.b('marble', (2.4, .1, .24), (u, -.04, z + 2.62), .012)
    P.append(turned(M, 'galv', [(0, 0), (.09, 0), (.05, 9), (0, 9)], (7.2, -D / 2 - 3.6, 0), segs=14)); P.append(turned(M, 'gold', [(0, .2), (.1, .1), (0, 0)], (7.2, -D / 2 - 3.6, 9), segs=12))
    return done(M, P, 'old public school', dir=(.5, -1, .35))


def es_metro():
    """the way down to the metro: stone parapet with rails, lit steps going under, the pylon with its M"""
    M, P = new(); L, W, T = 7.0, 2.6, .3; y0 = -L / 2; n = 16
    for s in (-1, 1): box(M, 'granite', (T, L, .95), (s * (W / 2 + T / 2), 0, .475), .02); box(M, 'marble', (T + .1, L + .1, .1), (s * (W / 2 + T / 2), 0, 1.0), .016); iron(M, P, [(s * (W / 2 - .1), y0 - .2, .92), (s * (W / 2 - .1), y0 + .1, .92), (s * (W / 2 - .1), L / 2 - .2, -2.4)], .024, 'steel')
    box(M, 'granite', (W + 2 * T, T, .95), (0, L / 2 - T / 2, .475), .02); box(M, 'marble', (W + 2 * T + .1, T + .1, .1), (0, L / 2 - T / 2, 1.0), .016)
    for k in range(n): box(M, 'concr', (W, .36, .17), (0, y0 + .2 + k * .34, -.1 - k * .17), .008); box(M, 'yell' if 'yell' in F.Lazy.MAKE else 'mu_gold', (W, .05, .012), (0, y0 + .05 + k * .34, -.012 - k * .17), 0)
    for s in (-1, 1): P.append(C.loft('tw', [[(s * W / 2, y0, .0), (s * W / 2, L / 2, .0)], [(s * W / 2, y0, -3.2), (s * W / 2, L / 2, -3.2)]][::s], M['white'], closed=False, smooth=False)); box(M, 'porchl', (.05, .9, .1), (s * (W / 2 - .03), .8, -.75), .01); box(M, 'aw_b', (.02, L - .4, .3), (s * (W / 2 - .02), 0, -1.6), 0)
    box(M, 'winglow', (W, .04, 2.2), (0, L / 2 - T, -2.0), 0); x = W / 2 + .9; y = y0 + .3
    box(M, 'granite', (.7, .5, .3), (x, y, .15), .02); box(M, 'ink', (.5, .22, 3.4), (x, y, 1.9), .03); box(M, 'sg_b', (.78, .26, .78), (x, y, 3.5), .03)
    for d, rz in ((-.14, 0), (.14, 180)): P.append(at(letters('M', .56, M['white'], (0, 0, 0), depth=.004, bevel=0), (x, y + d, 3.5), RZ(rz)))
    for d, rz in ((-.115, 0), (.115, 180)): P.append(at(letters('EASTSIDE', .23, M['white'], (0, 0, 0), depth=.003, bevel=0), (x, y + d, 2.1), RZ(rz) @ RY(-90)))
    return done(M, P, 'metro entrance', dir=(.6, -1, .7))


# ---------------------------------------------------------------- behind and between
def yard(seed, W=4.3, L=6.4):
    """a back yard from the kitchen door to the alley (origin = middle of the house's back wall, going +Y): slab, fence or wall, gate, and what a family keeps there"""
    def go():
        M, P = new(); r = Rn(seed); box(M, 'concr', (W - .1, L, .08), (0, L / 2, .03), .006); kind = ('wood', 'link', 'wall', 'wood')[seed % 4]
        if kind != 'wall' and seed % 2: box(M, 'soil', (W * .45, L * .6, .05), (-W * .24, L * .55, .06), .004); [flower(M, P, -W * .24 + r.uniform(-.8, .8), L * .55 + r.uniform(-1.6, 1.6), .0, .3, k, ('leaf', 'mu_gold')) for k in range(9)]
        runs = [((-W / 2 + .06, .1), (-W / 2 + .06, L)), ((W / 2 - .06, .1), (W / 2 - .06, L)), ((-W / 2, L), (W / 2 - 1.35, L))]
        for (ax, ay), (bx, by) in runs:
            l = math.hypot(bx - ax, by - ay); T = Matrix.Translation(((ax + bx) / 2, (ay + by) / 2, 0)) @ RZ(math.degrees(math.atan2(by - ay, bx - ax)))
            if kind == 'wood':
                n = int(l / .15)
                for k in range(n): q = Rn(k + int(ax * 9) + seed); ST.add('fencew', (.138, .02, 1.75 + q.uniform(-.03, .02)), (0, 0, 0), .0, T @ Matrix.Translation((-l / 2 + (k + .5) * l / n, 0, .92)) @ RY(q.uniform(-.8, .8)), .8)
                [ST.add('pine', (l, .04, .09), (0, .03, z), 0, T) for z in (.4, 1.5)]; [ST.add('pine', (.09, .09, 1.85), (-l / 2 + k * l / 3, .06, .92), .004, T) for k in range(4)]
            elif kind == 'link':
                [P.append(at(turned(M, 'galv', [(0, 0), (.03, 0), (.03, 1.25), (.04, 1.27), (0, 1.32)], segs=8), (0, 0, 0), T @ Matrix.Translation((-l / 2 + k * l / 3, 0, 0)))) for k in range(4)]; ST.add('galv', (l, .035, .035), (0, 0, 1.22), .01, T); m = int((l + 1.2) / .11)
                for k in range(m):
                    for s in (-1, 1):
                        a0, a1 = -l / 2 - 1.2 + k * .11 if s > 0 else -l / 2 + k * .11, None; x0, x1 = a0, a0 + s * 1.15; z0, z1 = .06, 1.2
                        if s < 0: x0, x1 = a0, a0 - 1.15
                        for q in (-l / 2, l / 2):
                            if (x0 - q) * (x1 - q) < 0:
                                t = (q - x0) / (x1 - x0); z = z0 + (z1 - z0) * t
                                if (x0 < -l / 2) if q < 0 else (x0 > l / 2): x0, z0 = q, z
                                else: x1, z1 = q, z
                        if max(x0, x1) > l / 2 + .01 or min(x0, x1) < -l / 2 - .01: continue
                        h = math.hypot(x1 - x0, z1 - z0); ST.add('galv', (h, .005, .005), (0, 0, 0), 0, T @ Matrix.Translation(((x0 + x1) / 2, 0, (z0 + z1) / 2)) @ RY(-math.degrees(math.atan2(z1 - z0, x1 - x0))))
            else: ST.add('bk_back', (l, .22, 1.7), (0, 0, .85), 0, T, 1.8); ST.add('concr', (l + .04, .3, .08), (0, 0, 1.74), .01, T)
        gx = W / 2 - .72; T = Matrix.Translation((gx + .55, L, 0)) @ RZ(-r.choice([0, 0, 35, 70])); m = 'fencew' if kind != 'link' else 'galv'      # the gate, some left open
        for k in range(7): ST.add(m, (.13, .02, 1.6) if kind != 'link' else (.012, .012, 1.1), (-.08 - k * .15, 0, .9 if kind != 'link' else .62), 0, T, .8)
        [ST.add('pine' if kind != 'link' else 'galv', (1.1, .035, .08), (-.55, .02, z), 0, T) for z in ((.4, 1.4) if kind != 'link' else (.1, 1.18))]
        can(M, P, -W / 2 + .55, L - .65, r.uniform(-12, 12) + 180, 'cs_k', 0, seed); can(M, P, -W / 2 + 1.3, L - .7, r.uniform(-12, 12) + 180, 'cs_b' if seed % 2 else 'cs_a', 60 if seed % 3 == 0 else 0, seed)
        t = seed % 5
        if t == 0:                                                      # a kettle grill and chairs
            P.append(turned(M, 'ink', [(0, .55), (.22, .6), (.29, .78), (.3, .8), (.28, .95), (.12, 1.05), (0, 1.07)], (1.0, 2.4, 0), segs=22)); [iron(M, P, [(1.0 + .1 * math.cos(a), 2.4 + .1 * math.sin(a), .62), (1.0 + .3 * math.cos(a), 2.4 + .3 * math.sin(a), .06)], .012, 'galv') for a in (0, 2.1, 4.2)]; [lawnchair(M, P, x, y, a) for x, y, a in ((.2, 3.4, 200), (-.9, 2.6, 120))]
        elif t == 1:                                                    # washing on the line
            [iron(M, P, [(x, y, 0), (x, y, 2.1)], .03, 'galv') for x, y in ((0, .5), (0, L - 1.4))]
            for q in (-.45, .45):
                iron(M, P, [(q, .5, 2.02), (q, L / 2, 1.93), (q, L - 1.4, 2.02)], .004, 'white')
                for k in range(5): h = r.uniform(.5, .95); w_ = r.uniform(.4, .75); y = .95 + k * .8; P.append(C.loft('cl', [[(q + .015 * math.sin(i * 1.9 + z * 5), y + w_ * (i / 8 - .5), 1.96 - z * h) for i in range(9)] for z in (0, .35, .7, 1)], M[r.choice(['white', 'curt_a', 'curt_b', 'mu_teal', 'lace', 'mu_gold'])], closed=False)); C.solidify(P[-1], .006)
            [iron(M, P, [(-.5, y, 2.02), (.5, y, 2.02)], .02, 'galv') for y in (.5, L - 1.4)]
        elif t == 2:                                                    # a child's bike and a paddling pool
            P.append(turned(M, 'mu_sky', [(0, .02), (.7, .02), (.74, .28), (.78, .28), (.72, 0), (0, 0)], (.2, 3.0, .05), segs=30)); P.append(turned(M, 'ice', [(0, 0), (.7, 0)], (.2, 3.0, .2), segs=30)); [P.append(at(C.lathe('w', [(.2, -.02), (.23, 0), (.2, .02)], segs=22, mat=M['rubber'], cap=False), (1.3, 1.3 + k * .62, .28), RY(82))) for k in (0, 1)]; iron(M, P, [(1.3, 1.3, .28), (1.3, 1.5, .52), (1.3, 1.82, .5), (1.3, 1.92, .28), (1.3, 1.62, .26), (1.3, 1.5, .52)], .016, 'kidp'); iron(M, P, [(1.3, 1.82, .5), (1.3, 1.8, .7), (1.12, 1.78, .74)], .012, 'steel'); box(M, 'kidy', (.1, .2, .05), (1.3, 1.48, .58), .02)
        elif t == 3:                                                    # planks, tyres, a ladder
            [P.append(at(C.lathe('ty', [(.19, -.09), (.29, -.1), (.32, -.05), (.32, .05), (.29, .1), (.19, .09), (.19, -.09)], segs=24, mat=M['rubber'], cap=False), (1.2, 2.2, .14 + k * .2), RZ(k * 20))) for k in range(3)]; [ST.add('pine', (.14, 2.2, .04), (0, 0, 0), 0, Matrix.Translation((-.6 + k * .05, 1.8, .14 + k * .045)) @ RZ(r.uniform(-4, 4)), .8) for k in range(6)]; [iron(M, P, [(1.95, .8 + a, .06), (1.95, .8 + a + .4, 2.3)], .025, 'galv') for a in (0, .4)]; [iron(M, P, [(1.95, .8 + .18 * k, .3 + k * .28 - .1), (1.95, 1.2 + .05 * k, .3 + k * .28)], .014, 'galv') for k in range(0)]
        else:                                                           # tomato pots and a table
            [pot(M, P, -1.5 + k * .55, 1.2, .07, .2, seed + k, cols=('fr_r', 'fr_g')) for k in range(4)]; box(M, 'white', (.9, .9, .04), (.7, 3.2, .74), .02); [box(M, 'white', (.05, .05, .7), (.7 + a * .38, 3.2 + b * .38, .4), .01) for a in (-1, 1) for b in (-1, 1)]; [lawnchair(M, P, x, y, a) for x, y, a in ((.7, 4.1, 180), (-.3, 3.2, 90))]
        return done(M, P, 'back yard', dir=(.5, 1, 1.1))
    return go


def lawnchair(M, P, x, y, rz, c=('aw_g', 'white')):
    T = Matrix.Translation((x, y, .06)) @ RZ(rz); q = lambda *p: tuple(T @ Vector(p))
    for s in (-1, 1): iron(M, P, [q(s * .28, -.28, 0), q(s * .28, .26, .42), q(s * .28, .4, .92)], .012, 'steel'); iron(M, P, [q(s * .28, .28, 0), q(s * .28, -.26, .4), q(s * .28, -.26, .62), q(s * .28, .3, .62)], .012, 'steel')
    for k in range(5): ST.add(c[k % 2], (.56, .08, .006), (0, -.22 + k * .1, .4 + .004 * k), 0, T); ST.add(c[k % 2], (.56, .006, .08), (0, .27 + k * .028, .5 + k * .095), 0, T @ Matrix())
    for k in range(5): ST.add(c[(k + 1) % 2], (.07, .46, .006), (-.22 + k * .11, 0, .408), 0, T)


def es_pole():
    """the alley's utility pole: two crossarms, insulators, a transformer can, a drop box, a lamp on its arm. Wires leave at x = +-1.05, z 9.1 and 8.0"""
    M, P = new(); P.append(turned(M, 'fencew', [(0, 0), (.17, 0), (.12, 9.8), (0, 9.84)], (0, 0, 0), segs=14))
    for z in (9.0, 7.9):
        box(M, 'fencew', (2.4, .1, .12), (0, -.14, z), .008); [iron(M, P, [(s * .7, -.17, z), (0, -.17, z - .5)], .014, 'galv') for s in (-1, 1)]; [P.append(turned(M, 'mu_brown' if z > 8 else 'ice', [(0, 0), (.02, 0), (.02, .05), (.06, .07), (.04, .1), (.055, .13), (.03, .18), (0, .19)], (x, -.14, z + .06), segs=12)) for x in (-1.05, -.5, .5, 1.05)]
    P.append(turned(M, 'galv', [(0, 0), (.24, 0), (.25, .04), (.25, .86), (.27, .88), (.24, .95), (0, .97)], (.42, 0, 6.4), segs=22)); [P.append(turned(M, 'mu_brown', [(0, 0), (.035, 0), (.05, .05), (.035, .08), (.045, .12), (.02, .2), (0, .2)], (.42 + s * .1, 0, 7.36), segs=10)) for s in (-1, 1)]; box(M, 'galv', (.3, .1, .5), (.2, 0, 6.9), .01); iron(M, P, [(.32, 0, 7.5), (.4, -.1, 7.8), (.5, -.14, 8.0)], .012, 'ink', True)
    box(M, 'cs_a', (.26, .2, .5), (0, -.22, 1.7), .02); P.append(pipe(M, 'galv', [(-.16, -.06, 0), (-.13, -.05, 5.8)], .03)); P.append(C.tube('arm', [(0, 0, 6.0), (0, -.8, 6.5), (0, -1.7, 6.6)], radius=.03, mat=M['galv'], res=4, bevel_res=2)); P.append(C.softbox('hd', (.24, .52, .12), radius=.05, step=.05, mat=M['galv'], loc=(0, -1.95, 6.58))); box(M, 'porchl', (.17, .36, .03), (0, -1.97, 6.51), .01)
    r = Rn(4); [box(M, r.choice(['sg_w', 'mu_gold', 'white']), (.18, .008, .24), (r.uniform(-.06, .06), -.165, 1.25 + k * .13), .0) for k in range(5) if k != 3]
    return done(M, P, 'utility pole', dir=(.5, -1, .2))


def es_garden():
    """the lot where a house came down, now a garden: raised beds, a painted fence, a shed, a bench, a sign"""
    M, P = new(); W, D = 12.6, 15.0; r = Rn(8); box(M, 'soil', (W, D, .06), (0, 0, .0), .004); box(M, 'pine', (1.5, D - .4, .03), (0, 0, .035), 0); 
    for i, x in enumerate((-3.6, 3.6)):
        for j in range(4):
            y = -5.2 + j * 3.3; [box(M, 'pine', (3.6, .07, .36), (x, y + s * .75, .18), .006) for s in (-1, 1)]; [box(M, 'pine', (.07, 1.5, .36), (x + s * 1.8, y, .18), .006) for s in (-1, 1)]; box(M, 'soil', (3.5, 1.42, .04), (x, y, .32), .0); k = i * 4 + j; q = Rn(k)
            for a in range(9):
                X, Y = x - 1.5 + (a % 5) * .75, y - .35 + (a // 5) * .7
                if k % 4 == 0: iron(M, P, [(X, Y, .3), (X, Y, 1.55)], .012, 'pine'); [flower(M, P, X, Y, .35 + t * .28, .2, k * 9 + a + t, ('fr_r', 'fr_r')) for t in range(4)]
                elif k % 4 == 1:
                    for b in range(12): t = q.uniform(0, 360); ST.add('leaf_lite', (.3, .13, .004), (0, 0, 0), 0, Matrix.Translation((X, Y, .42)) @ RZ(b * 30 + t * .05) @ Matrix.Translation((.14, 0, .05)) @ RY(-35))
                elif k % 4 == 2: flower(M, P, X, Y, .3, .3, k * 9 + a, ('mu_gold', 'fr_o', 'kidp'))
                else: [flower(M, P, X, Y, .32 + t * .12, .24, k * 9 + a + t, ('fr_g', 'melon')) for t in range(2)]
    n = int(W / .14); cl = ['mu_teal', 'mu_gold', 'mu_red', 'mu_cream', 'mu_plum', 'mu_sun']
    for k in range(n):
        x = -W / 2 + (k + .5) * W / n
        if abs(x) > .75: box(M, cl[(k // 3) % 6], (.115, .022, 1.02 + .08 * (k % 2)), (x, -D / 2, .55), 0)
    [box(M, 'pine', (W / 2 - .75, .04, .08), (s * (W / 4 + .375), -D / 2 + .03, z), 0) for s in (-1, 1) for z in (.3, .85)]
    [iron(M, P, [(s * .85, -D / 2, 0), (s * .85, -D / 2, 2.5)], .045, 'pine') for s in (-1, 1)]; box(M, 'mu_teal', (3.4, .05, .62), (0, -D / 2 - .03, 2.45), .01); P.append(letters('EASTSIDE GROWS', .28, M['mu_cream'], (0, -D / 2 - .06, 2.53), depth=.004, bevel=0)); P.append(letters('TAKE WHAT YOU NEED', .13, M['mu_gold'], (0, -D / 2 - .06, 2.26), depth=.003, bevel=0))
    x, y = -4.6, 6.2; box(M, 'aw_g', (2.4, 1.8, 2.0), (x, y, 1.0), 0); [box(M, 'aw_g', (.05, .03, 2.0), (x - 1.1 + k * .3, y - .91, 1.0), 0) for k in range(8)]; box(M, 'white', (.9, .04, 1.75), (x + .4, y - .93, .9), .006); P.append(C.loft('sr', [[(x - 1.35, y - 1.1, 1.95), (x + 1.35, y - 1.1, 1.95)], [(x - 1.35, y + 1.1, 2.5), (x + 1.35, y + 1.1, 2.5)]], M['shingle'], closed=False, smooth=False, uv=1.0)); C.solidify(P[-1], .05)
    [box(M, 'd_wood', (1.8, .11, .04), (3.6, 6.4 - k * .13, .46), .01) for k in range(4)]; [box(M, 'd_wood', (1.8, .03, .11), (3.6, 6.5, .62 + k * .14), .01) for k in range(3)]; [box(M, 'ironk', (.05, .5, .46), (3.6 + s * .8, 6.25, .23), .01) for s in (-1, 1)]
    P.append(turned(M, 'mu_sky', [(0, 0), (.29, 0), (.3, .3), (.28, .32), (.3, .6), (.29, .88), (0, .88)], (-2.9, 6.6, .03), segs=22)); [P.append(turned(M, 'galv', [(0, 0), (.12, 0), (.14, .26), (.13, .26), (.11, .02)], (1.2 + k * .4, 6.5, .03), segs=14)) for k in range(2)]
    return done(M, P, 'community garden', dir=(.5, -1, .8))


def es_stoop():
    """what people keep on the pavement: two folding chairs, a cooler, a crate table with a game of dominoes, a radio"""
    M, P = new(); lawnchair(M, P, -.75, 0, 90 - 180, ('mu_red', 'white')); lawnchair(M, P, .75, .05, 90); box(M, 'milk', (.34, .34, .3), (0, 0, .15), .012); box(M, 'milk', (.34, .34, .3), (0, 0, .45), .012); box(M, 'ply', (.8, .8, .02), (0, 0, .61), .004)
    r = Rn(5); [ST.add('white', (.05, .025, .01), (0, 0, 0), .003, Matrix.Translation((r.uniform(-.3, .3), r.uniform(-.3, .3), .626)) @ RZ(r.choice([0, 90, 0, 45]))) for k in range(18)]; [ST.add('white', (.05, .01, .03), (0, 0, 0), .002, Matrix.Translation((s * .33, -.13 + k * .055, .64)) @ RZ(90)) for s in (-1, 1) for k in range(5)]
    P.append(C.softbox('co', (.62, .38, .36), radius=.04, step=.08, mat=M['sg_r'], loc=(-.2, .95, .19))); P.append(C.softbox('cl', (.65, .41, .1), radius=.04, step=.08, mat=M['white'], loc=(-.2, .95, .41))); box(M, 'ink', (.55, .16, .28), (.62, .95, .14), .03); [P.append(turned(M, 'steel', [(0, .01), (.09, .01), (.1, 0)], (.62 + s * .16, .868, .14), RX(90), 18)) for s in (-1, 1)]; iron(M, P, [(.4, .95, .28), (.4, .95, .36), (.84, .95, .36), (.84, .95, .28)], .01, 'steel')
    return done(M, P, 'chairs, cooler and dominoes', dir=(.5, -1, .7))


def es_shelter():
    """bus shelter with a bench, a map and a timetable"""
    M, P = new()
    for x in (-1.7, 0, 1.7): box(M, 'ironk', (.08, .08, 2.4), (x, .6, 1.2), .008)
    [box(M, 'ironk', (.08, .08, 2.4), (x, -.6, 1.2), .008) for x in (-1.7,)]; [box(M, 'clear', (1.56, .012, 1.85), (s * .85, .6, 1.3), 0) for s in (-1, 1)]; box(M, 'clear', (.012, 1.1, 1.85), (-1.7, 0, 1.3), 0); [box(M, 'ironk', (3.5, .06, .06), (0, .6, z), .006) for z in (.34, 2.25)]
    P.append(C.loft('rf', [[(x, -.95 + .0, 2.42 + .22 * (1 - (x / 1.95) ** 2)) for x in [-1.95 + i * .39 for i in range(11)]], [(x, .8, 2.42 + .22 * (1 - (x / 1.95) ** 2)) for x in [-1.95 + i * .39 for i in range(11)]]], M['aw_g'], closed=False, uv=1)); C.solidify(P[-1], .04); [box(M, 'd_wood', (2.0, .1, .035), (.3, .2 + k * .12, .46), .01) for k in range(3)]; [box(M, 'ironk', (.05, .34, .44), (.3 + s * .85, .32, .22), .008) for s in (-1, 1)]
    box(M, 'ironk', (1.2, .14, 1.75), (-1.7 + .0, .0, 1.3), .02) if False else None; box(M, 'sg_w', (.9, .02, 1.3), (1.0, .57, 1.4), .004); box(M, 'mu_teal', (.8, .005, .6), (1.0, .557, 1.68), 0); [box(M, ('sg_r', 'sg_y', 'sg_b')[k], (.7, .004, .03), (1.0, .553, 1.5 + k * .13), 0) for k in range(3)]; [box(M, 'ink', (.7, .004, .02), (1.0, .557, 1.28 - k * .06), 0) for k in range(7)]; box(M, 'sg_b', (1.5, .05, .22), (.6, -.93, 2.42), .01); P.append(letters('EASTSIDE AVE', .13, M['white'], (.6, -.96, 2.42), depth=.002, bevel=0)); iron(M, P, [(1.7, -.6, 0), (1.7, -.6, 2.5)], .04)
    return done(M, P, 'bus shelter', dir=(.5, -1, .3))


def es_sale():
    """the agent's post and hanging board, FOR SALE, with its box of leaflets"""
    M, P = new(); box(M, 'white', (.09, .09, 1.75), (-.42, 0, .87), .008); box(M, 'white', (1.05, .07, .07), (.02, 0, 1.6), .008); P.append(turned(M, 'white', [(0, 0), (.06, 0), (.07, .05), (0, .11)], (-.42, 0, 1.75), segs=12)); [iron(M, P, [(x, 0, 1.57), (x, 0, 1.46)], .006, 'steel') for x in (-.2, .42)]
    box(M, 'sg_w', (.84, .03, .62), (.11, 0, 1.15), .006)
    for d, rz in ((-.0165, 0), (.0165, 180)): [P.append(at(letters(t, s, M[m], (0, 0, 0), depth=.002, bevel=0), (.11, d, z), RZ(rz))) for t, s, z, m in (('FOR SALE', .17, 1.31, 'sg_r'), ('EASTSIDE HOMES', .072, 1.15, 'ink'), ('ASK AT THE DOOR', .062, 1.0, 'ink'))]
    box(M, 'cs_b', (.16, .09, .22), (-.42, -.09, 1.0), .01); box(M, 'white', (.12, .03, .16), (-.42, -.1, 1.06), 0); return done(M, P, 'for sale sign', dir=(.4, -1, .2))


def es_sofa():
    """a couch put out on the pavement: one cushion gone, the stuffing out, a leg missing"""
    M, P = new(); sb = lambda n, s, at_, m, r=.07, rot=None: P.append(at(C.softbox(n, s, radius=r, step=.06, mat=M[m]), at_, rot) if rot else at(C.softbox(n, s, radius=r, step=.06, mat=M[m]), at_))
    sb('base', (1.95, .82, .26), (0, 0, .25), 'sofa'); sb('back', (1.95, .24, .62), (0, .33, .55), 'sofa', .1, RX(-9)); [sb('arm', (.24, .84, .46), (s * .9, 0, .4), 'sofa', .1) for s in (-1, 1)]
    sb('cu1', (.72, .6, .18), (-.4, -.06, .46), 'sofa', .07, RY(3)); sb('cu2', (.72, .6, .18), (.55, -.62, .12), 'sofa', .07, RZ(24)); box(M, 'cream', (.7, .56, .03), (.38, -.05, .392), .01); sb('st', (.26, .2, .09), (.3, -.1, .43), 'cream', .04)
    [box(M, 'ply', (.06, .06, .13), (x, y, .065), .006) for x, y in ((-.85, -.33), (-.85, .33), (.85, .33))]; return done(M, P, 'dumped couch', dir=(.4, -1, .4))


def es_mattress():
    """a stained mattress and its box spring leaned on a wall, bald tyres and a split bag by them"""
    M, P = new(); q = C.softbox('mt', (1.38, .22, 1.9), radius=.08, step=.08, mat=M['tick']); P.append(at(q, (0, -.42, .95), RX(-13))); P.append(at(C.softbox('bs', (1.36, .18, 1.86), radius=.03, step=.1, mat=M['concr']), (.24, -.16, .93), RX(-8)))
    ring = lambda: turned(M, 'black', [(.19, -.09), (.29, -.105), (.33, -.07), (.335, 0), (.33, .07), (.29, .105), (.19, .09), (.2, 0), (.19, -.09)], (0, 0, 0), segs=26)
    P.append(at(ring(), (1.15, -.5, .11))); P.append(at(ring(), (1.2, -.46, .32), RZ(20))); P.append(at(ring(), (1.72, -.3, .33), RX(78))); P.append(at(C.softbox('bg', (.5, .46, .38), radius=.17, step=.08, mat=M['black']), (-1.1, -.5, .19), RZ(30)))
    return done(M, P, 'dumped mattress', dir=(.4, -1, .4))


def es_shoes():
    """a pair of trainers tied by the laces, thrown over the wire; the origin is the wire"""
    M, P = new()
    for s in (-1, 1):
        P.append(pipe(M, 'cream', [(0, s * .012, .012), (s * .03, s * .03, -.2), (s * .05, s * .03, -.46)], .004)); g = [C.softbox('sh', (.1, .28, .085), radius=.035, step=.03, mat=M['white' if s > 0 else 'sg_r']), at(C.softbox('sa', (.092, .13, .09), radius=.03, step=.03, mat=M['white' if s > 0 else 'sg_r']), (0, .07, .07)), at(C.softbox('so', (.106, .292, .024), radius=.01, step=.04, mat=M['cream']), (0, 0, -.045))]
        [P.append(at(o, (s * .05, s * .03, -.56), RZ(s * 35) @ RX(38))) for o in g]
    return done(M, P, 'shoes over the wire', dir=(.4, -1, 0))


def es_dumpster():
    M, P = new(); sec = [(-.75, .2), (.62, .2), (.78, 1.25), (-.75, 1.45)]; P.append(C.loft('db', [[(x, y, z) for y, z in sec] for x in (-1.0, 1.0)], M['cs_a'], cap_start=True, cap_end=True, smooth=False)); [box(M, 'cs_a', (.07, 1.4, .07), (x, 0, .7), .01) for x in (-1.03, -.35, .35, 1.03)]; [box(M, 'cs_k', (.96, 1.62, .05), (s * .5, 0, 1.38), .02) for s in (-1, 1)]; [box(M, 'cs_a', (.1, .7, .16), (s * 1.08, 0, .85), .02) for s in (-1, 1)]; [P.append(at(turned(M, 'rubber', [(0, -.03), (.09, -.03), (.09, .03), (0, .03)], segs=14), (x, y, .09), RY(90))) for x in (-.8, .8) for y in (-.5, .5)]
    r = Rn(3); [P.append(at(C.softbox('bg', (.5, .44, .4), radius=.18, step=.09, mat=M['black']), (1.45 + r.uniform(-.1, .3), -.5 + k * .45, .2), RZ(r.uniform(0, 90)))) for k in range(3)]; [ST.add('ply', (.5, .02, .7), (0, 0, 0), 0, Matrix.Translation((-1.25 - k * .06, .2, .36)) @ RZ(80) @ RX(12)) for k in range(3)]
    return done(M, P, 'dumpster', dir=(.5, -1, .5))


BUILD = dict(HOUSES, es_sofa=es_sofa, es_mattress=es_mattress, es_shoes=es_shoes, es_ghost_a=ghost([('KEENE & DAUGHTERS', .62), ('COAL  ICE  MOVING', .5), ('SINCE 1908', .34), ('ANY HOUR', .5)], 'mu_cream', 1), es_ghost_b=ghost([('DRINK', .42), ('BLUE HERON', .95), ('BIRCH BEER', .72), ('5 CENTS', .4)], 'mu_cream', 2), es_market=es_market, es_church=es_church, es_rec=es_rec, es_mural=es_mural, es_flats=es_flats, es_school=es_school, es_metro=es_metro, es_pole=es_pole, es_garden=es_garden, es_stoop=es_stoop, es_shelter=es_shelter, es_dumpster=es_dumpster, es_sale=es_sale,
    es_carryout=lambda: store('carryout', 6.0, 11.0, 'bk_deep', ('brick', 'bk_deep'), 80, carry), es_laundry=lambda: store('coin laundry', 9.0, 12.0, 'bk_white', ('brick', 'bk_white'), 81, laundry, flat_=False), es_barber=lambda: store('barber shop', 4.8, 11.0, 'bk_red', ('metal', 'corn_k'), 82, barber), es_pawn=lambda: store('pawnbroker', 6.0, 11.0, 'bk_blue', ('metal', 'corn_b'), 83, pawn),
    **{'es_yard_' + 'abcde'[k]: yard(k + (1 if k == 9 else 0)) for k in range(5)})
if __name__ == '__main__':
    C.run(BUILD)

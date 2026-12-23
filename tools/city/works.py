"""The industrial district behind the quay (src/portPlan.js places it): trains, the factory, the warehouse, the power plant, the dockworkers' hall,
the scrapyard, the port's gate.
    .tools/blender.sh -b -t 2 --python tools/city/works.py -- loco factory
Buildings face -Y (the game's +Z), origin = the middle at ground level. Trains and track lie along X, the engine's nose at -X.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import civic as V
import port as Q
from civic import F, C, ST, box, at, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, Wall, acunit, bed_of
from schools import bake, skin, soldier, sill, doors, MW, flag
from airport import quad, under
from port import beam, sheet, print_, rails, stair, wheelset

F.Lazy.MAKE.update({
    'ballast': lambda: C.pbr('works_ballast', asset='Asphalt010', tint=(0.34, 0.32, 0.29), mix=0.75, rough=1.0, normal=1.6),
    'tie': lambda: C.pbr('works_tie', asset='Wood051', tint=(0.13, 0.09, 0.065), mix=0.9, rough=0.95, normal=1.0),
    'railst': lambda: C.pbr('works_rail', asset='Metal049A', tint=(0.5, 0.48, 0.46), rough=0.3, metal=0.9, normal=0.3),
    'rust': lambda: C.pbr('works_rust', asset='Metal032', tint=(0.3, 0.12, 0.05), mix=0.85, rough=0.9, metal=0.1, normal=1.2),
    'wagon': lambda: C.pbr('works_wagon', asset='Metal032', tint=(0.33, 0.07, 0.04), mix=0.85, rough=0.65, metal=0.0, normal=0.8),
    'wgrey': lambda: C.pbr('works_wagon_grey', asset='Metal032', tint=(0.5, 0.51, 0.5), mix=0.85, rough=0.6, metal=0.05, normal=0.7),
    'tank': lambda: C.pbr('works_tank', asset='Metal032', tint=(0.05, 0.055, 0.06), mix=0.85, rough=0.45, metal=0.1, normal=0.5),
    'clad': lambda: C.pbr('works_clad', asset='Metal032', tint=(0.66, 0.68, 0.69), mix=0.9, rough=0.5, metal=0.1, normal=0.3),
    'cladn': lambda: C.pbr('works_clad_navy', asset='Metal032', tint=(0.03, 0.075, 0.18), mix=0.9, rough=0.45, metal=0.1, normal=0.3),
    'tilt': lambda: C.pbr('works_concrete', asset='Concrete034', tint=(0.62, 0.6, 0.56), rough=0.9, normal=0.5),
    'tiltd': lambda: C.pbr('works_concrete_dark', asset='Concrete034', tint=(0.4, 0.39, 0.37), rough=0.92, normal=0.7),
    'sashp': lambda: flat('bus_glass', (0.03, 0.045, 0.055), 0.08, metal=0.3),
    'roller': lambda: C.pbr('works_roller', asset='Metal032', tint=(0.5, 0.52, 0.53), mix=0.85, rough=0.45, metal=0.4, normal=0.3),
    'redb': lambda: C.pbr('works_red', asset='Metal032', tint=(0.5, 0.03, 0.02), mix=0.88, rough=0.6, metal=0.0, normal=0.4),
    'scrapa': lambda: flat('scrap_blue', (0.05, 0.13, 0.3), 0.5, metal=0.2), 'scrapb': lambda: flat('scrap_white', (0.55, 0.54, 0.5), 0.5, metal=0.2),
    'scrapc': lambda: flat('scrap_red', (0.36, 0.04, 0.03), 0.5, metal=0.2), 'scrapd': lambda: flat('scrap_green', (0.08, 0.2, 0.12), 0.55, metal=0.2),
    'porc': lambda: flat('works_porcelain', (0.28, 0.1, 0.05), 0.2, coat=0.6),
})


def bbox_brick():
    """whichever brick the schools use"""
    return 'brickr' if 'brickr' in F.Lazy.MAKE else 'brickb'


BR = bbox_brick()


# ---------------------------------------------------------------- rail
def track():
    """12 m of single track on its ballast, along X"""
    ST.by.clear()
    M, P = F.Lazy(), []
    r = random.Random(3)
    sec = [(-2.6, -0.05), (-1.75, 0.2), (1.75, 0.2), (2.6, -0.05)]
    P.append(C.loft('ba', [[(x, y, z + (0.02 * math.sin(x * 3 + y) if 0 < i < 3 else 0)) for i, (y, z) in enumerate(sec)] for x in [-6 + 1.0 * k for k in range(13)]], M['ballast'], closed=False, smooth=False, uv=0.5))
    for k in range(20):
        x = -5.7 + k * 0.6
        ST.add('tie', (0.23, 2.55, 0.16), (0, 0, 0), 0.015, Matrix.Translation((x + r.uniform(-.01, .01), r.uniform(-.02, .02), 0.21)) @ RZ(r.uniform(-.6, .6)), 0.8)
        for s in (-1, 1):
            box(M, 'cast', (0.17, 0.3, 0.02), (x, s * 0.75, 0.3), 0.0)
    prof = [(-0.07, 0), (-0.07, 0.012), (-0.012, 0.03), (-0.01, 0.1), (-0.036, 0.115), (-0.036, 0.148), (-0.028, 0.155), (0.028, 0.155), (0.036, 0.148), (0.036, 0.115), (0.01, 0.1), (0.012, 0.03), (0.07, 0.012), (0.07, 0)]
    for s in (-1, 1):
        P.append(C.loft('rl', [[(x, s * 0.7525 + a, 0.31 + b) for a, b in (prof if True else prof)] for x in (6, -6)], M['railst'], closed=True, smooth=False))
    return bake(P + ST.build(M)), 'railway track 12 m', {'origin': (0, 0, 0)}, {'_keep_origin': True}


RT = 0.465                                                  # top of the rail


def truck(M, P, x, m='cast', r=0.46, wb=1.7):
    """a two-axle freight bogie"""
    for w in (-wb / 2, wb / 2):
        for s in (-1, 1):
            P.append(turned(M, 'railst', [(0, -0.07), (r * 0.9, -0.07), (r + 0.03, -0.06), (r + 0.03, -0.03), (r, 0), (r - 0.01, 0.07), (r * 0.82, 0.07), (r * 0.76, 0.02), (r * 0.3, 0.02), (r * 0.26, 0.1), (0, 0.1)], (x + w, s * 0.76, RT + r), RX(90 * s), 30))
            box(M, m, (0.3, 0.2, 0.3), (x + w, s * 1.02, RT + r), 0.04)
        beam('cast', (x + w, -0.76, RT + r), (x + w, 0.76, RT + r), 0.14, 0.14, 0.03)
    for s in (-1, 1):
        for a, b in (((-wb / 2, 0.02), (-0.4, 0.22)), ((-0.4, 0.22), (0.4, 0.22)), ((0.4, 0.22), (wb / 2, 0.02)), ((-wb / 2, 0.0), (-0.35, -0.2)), ((-0.35, -0.2), (0.35, -0.2)), ((0.35, -0.2), (wb / 2, 0.0))):
            beam(m, (x + a[0], s * 1.02, RT + r + a[1]), (x + b[0], s * 1.02, RT + r + b[1]), 0.14, 0.13, 0.02)
        for e in (-0.18, 0, 0.18):
            P.append(C.tube('sp', [(x + e + 0.06 * math.cos(q), s * 1.02 + 0.06 * math.sin(q), RT + r - 0.15 + 0.32 * q / (TAU * 4)) for q in [TAU * 4 * k / 40 for k in range(41)]], radius=0.013, mat=M['cast'], res=1, bevel_res=1))
    beam(m, (x, -1.0, RT + r + 0.12), (x, 1.0, RT + r + 0.12), 0.36, 0.24, 0.03)


def coupler(M, P, x, s):
    beam('cast', (x, 0, RT + 0.42), (x + s * 0.5, 0, RT + 0.42), 0.18, 0.2, 0.03)
    box(M, 'cast', (0.24, 0.32, 0.3), (x + s * 0.58, 0.02, RT + 0.42), 0.07)
    P.append(C.tube('ah', [(x + s * 0.1, 0.45, RT + 0.42), (x + s * 0.35, 0.42, RT + 0.12), (x + s * 0.62, 0.3, RT + 0.2)], radius=0.025, mat=M['black'], res=4, bevel_res=2))


def ladder(M, P, x, y, z0, z1, m='yell', w=0.42, ax='x'):
    d = Vector((w / 2, 0, 0)) if ax == 'x' else Vector((0, w / 2, 0))
    for s in (-1, 1):
        beam(m, Vector((x, y, z0)) + d * s, Vector((x, y, z1)) + d * s, 0.03, 0.03, 0.0)
    for k in range(int((z1 - z0) / 0.32) + 1):
        z = z0 + 0.12 + k * 0.32
        if z < z1:
            beam(m, Vector((x, y, z)) - d, Vector((x, y, z)) + d, 0.025, 0.025, 0.0)


def loco():
    """a four-axle road switcher in the port's navy and gold, 17.4 m"""
    ST.by.clear()
    M, P = F.Lazy(), []
    L, F0 = 8.4, 1.55
    truck(M, P, -5.4, r=0.5, wb=2.5)
    truck(M, P, 5.4, r=0.5, wb=2.5)
    box(M, 'crane', (2 * L, 2.9, 0.34), (0, 0, F0), 0.03)
    box(M, 'jgold', (2 * L + 0.02, 2.93, 0.09), (0, 0, F0 + 0.03), 0.01)
    P.append(C.softbox('ft', (3.6, 2.5, 0.85), radius=0.2, step=0.3, mat=M['dgrey'], loc=(0, 0, 0.98)))
    for s in (-1, 1):
        for k in range(2):
            P.append(turned(M, 'dgrey', [(0, -1.1), (0.14, -1.1), (0.18, -1.0), (0.18, 1.0), (0.14, 1.1), (0, 1.1)], (0.0, s * 1.3, 1.15 - k * 0.0), RY(90), 18))
        coupler(M, P, s * L, s)
        box(M, 'crane', (0.16, 2.9, 1.0), (s * L, 0, 1.15), 0.03)
        for k in range(8):                                    # the hazard chevrons on the end sills
            ST.add('jgold', (0.02, 0.2, 0.62), (0, 0, 0), 0.0, Matrix.Translation((s * (L + 0.085), -1.18 + k * 0.34, 1.18)) @ RX(28), 0.5)
        P.append(C.loft('pl', [[(s * (L + 0.1), y, 0.95), (s * (L + 0.42), y, 0.55)] for y in (-1.35, 1.35)][::s], M['crane'], closed=False, smooth=False))
        for y in (-1.42, 1.42):
            for x in (0, 1):
                box(M, 'grate', (0.5, 0.35, 0.03), (s * (L - 0.35), y * 0.93, 0.62 + x * 0.42), 0.0)
        rails(M, P, [(s * (L - 0.08), -1.4, F0 + 0.17), (s * (L - 0.08), 1.4, F0 + 0.17)], m='jgold', step=0.7, r=0.018)
    z0 = F0 + 0.17
    # long hood, short hood, cab between
    P.append(C.softbox('lh', (9.6, 1.75, 2.25), radius=0.14, step=0.3, mat=M['crane'], loc=(3.3, 0, z0 + 1.12)))
    P.append(C.softbox('sh', (2.6, 1.75, 1.45), radius=0.16, step=0.25, mat=M['crane'], loc=(-6.4, 0, z0 + 0.72)))
    P.append(C.softbox('cb', (2.7, 2.85, 2.6), radius=0.1, step=0.3, mat=M['crane'], loc=(-3.85, 0, z0 + 1.3)))
    P.append(C.softbox('cr', (2.95, 3.0, 0.16), radius=0.07, step=0.3, mat=M['jgold'], loc=(-3.85, 0, z0 + 2.66)))
    for s in (-1, 1):
        for x in (-4.45, -3.3):
            P.append(C.softbox('cw', (0.92, 0.04, 0.8), radius=0.015, step=0.2, mat=M['jglass'], loc=(x, s * 1.43, z0 + 1.85)))
        P.append(C.softbox('fw', (0.04, 0.95, 0.72), radius=0.015, step=0.2, mat=M['jglass'], loc=(-5.21, s * 0.8, z0 + 2.0)))
        P.append(C.softbox('bw', (0.04, 0.4, 0.72), radius=0.015, step=0.2, mat=M['jglass'], loc=(-2.49, s * 1.13, z0 + 1.9)))
        for k in range(9):                                    # the hood's doors, louvres and grab rails
            x = -0.9 + k * 0.92
            box(M, 'crane', (0.84, 0.03, 1.55), (x, s * 0.885, z0 + 0.95), 0.012)
            box(M, 'zinc', (0.05, 0.03, 0.12), (x + 0.33, s * 0.91, z0 + 0.95), 0.0)
            if k in (0, 3, 4, 7):
                for q in range(8):
                    ST.add('dgrey', (0.66, 0.02, 0.05), (0, 0, 0), 0.0, Matrix.Translation((x, s * 0.905, z0 + 0.62 + q * 0.1)) @ RX(s * 30), 0.5)
        box(M, 'jgold', (9.3, 0.02, 0.1), (3.3, s * 0.88, z0 + 0.12), 0.0)
        P.append(at(print_(M, 'EMPIRE HARBOR', 0.52, (0, 0, 0), m='cprint', spacing=1.2), (3.4, s * 0.925, z0 + 1.95), RZ(0 if s < 0 else 180)))
        P.append(at(print_(M, '1407', 0.5, (0, 0, 0), m='cprint'), (-3.85, s * 1.445, z0 + 0.75), RZ(0 if s < 0 else 180)))
        rails(M, P, [(-2.4, s * 1.42, z0), (8.2, s * 1.42, z0)], m='jgold', step=1.4, r=0.018)
        rails(M, P, [(-7.9, s * 1.42, z0), (-5.3, s * 1.42, z0)], m='jgold', step=1.2, r=0.018)
        # radiator grilles high at the back
        box(M, 'dgrey', (1.7, 0.05, 0.75), (6.9, s * 0.88, z0 + 1.75), 0.02)
        for q in range(14):
            box(M, 'zinc', (0.03, 0.03, 0.7), (6.15 + q * 0.115, s * 0.915, z0 + 1.75), 0.0)
    for x in (5.4, 7.0):                                       # fans, stacks, bell, horn
        P.append(turned(M, 'dgrey', [(0.5, 0), (0.52, 0.12), (0.46, 0.14), (0.44, 0.02), (0, 0.02)], (x, 0, z0 + 2.24), segs=28))
        for q in range(5):
            ST.add('zinc', (0.42, 0.12, 0.015), (0.22, 0, 0), 0.0, Matrix.Translation((x, 0, z0 + 2.3)) @ RZ(72 * q) @ RX(20), 0.5)
    for x in (1.2, 2.6):
        box(M, 'dgrey', (0.55, 0.26, 0.32), (x, 0, z0 + 2.35), 0.04)
    for k in range(3):
        P.append(turned(M, 'jgold', [(0.02, 0), (0.025, 0.25), (0.05, 0.42), (0.085, 0.47)], (-4.2, -0.15 + k * 0.15, z0 + 2.9), RY(-90), 14))
    P.append(turned(M, 'amber', [(0, 0.2), (0.08, 0.17), (0.1, 0)], (-3.4, 0, z0 + 2.74), segs=14))
    for s, x, z in ((-1, -7.72, z0 + 1.15), (1, 8.12, z0 + 1.9)):
        for y in (-0.16, 0.16):
            P.append(turned(M, 'lightbox', [(0, 0.03), (0.1, 0.025), (0.12, 0)], (x, y, z), RY(90 * s), 18))
    return bake([p for p in P if p] + ST.build(M)), 'switcher locomotive', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def underframe(M, P, L, m, tr=None):
    tr = tr or L - 2.4
    truck(M, P, -tr, r=0.42)
    truck(M, P, tr, r=0.42)
    beam(m, (-L, 0, 1.28), (L, 0, 1.28), 0.5, 0.4, 0.02)
    for s in (-1, 1):
        coupler(M, P, s * L, s)
        beam(m, (-L, s * 1.38, 1.36), (L, s * 1.38, 1.36), 0.12, 0.26, 0.01)
        P.append(turned(M, 'cast', [(0, 0), (0.24, 0), (0.24, 0.03), (0.2, 0.05), (0, 0.05)], (s * (L + 0.05), 0.9 * s, 2.0), RY(90 * s), 20))


def boxcar():
    ST.by.clear()
    M, P = F.Lazy(), []
    L, z0, H = 7.7, 1.45, 3.35
    underframe(M, P, L, 'wagon')
    for s in (-1, 1):
        rz = 0 if s < 0 else 180
        for a, b in ((-L, -1.6), (1.6, L)):
            P.append(sheet(M, 'wagon', a, b, z0, z0 + H - 0.1, s * 1.42, 0.98, 0.07, face=s))
        box(M, 'wagon', (3.3, 0.1, H - 0.25), (0.1 * s, s * 1.5, z0 + H / 2), 0.03)
        for k in range(5):
            box(M, 'wagon', (3.1, 0.05, 0.3), (0.1 * s, s * 1.55, z0 + 0.45 + k * 0.6), 0.02)
        for x in (-1.2, 1.2):
            beam('zinc', (x, s * 1.6, z0 + 0.1), (x, s * 1.6, z0 + H - 0.2), 0.04, 0.04, 0.01)
            box(M, 'zinc', (0.3, 0.05, 0.06), (x + 0.15, s * 1.63, z0 + 1.0), 0.01)
        for z in (z0 + 0.02, z0 + H - 0.08):
            box(M, 'cast' if z < 2 else 'wagon', (2 * L, 0.12, 0.12), (0, s * 1.47, z), 0.02)
        P.append(at(print_(M, 'EMPIRE HARBOR', 0.62, (0, 0, 0), spacing=1.1), (-4.7, s * 1.5, z0 + 2.45) if s < 0 else (4.7, s * 1.5, z0 + 2.45), RZ(rz)))
        P.append(at(print_(M, 'EHR 20418', 0.32, (0, 0, 0)), (4.6, s * 1.5, z0 + 2.45) if s < 0 else (-4.6, s * 1.5, z0 + 2.45), RZ(rz)))
        ladder(M, P, -L + 0.35, s * 1.55, 0.7, z0 + 1.8, 'zinc')
        ladder(M, P, L - 0.35, s * 1.55, 0.7, z0 + H, 'zinc')
        P.append(sheet(M, 'wagon', -1.4, 1.4, z0, z0 + H - 0.1, s * L if s < 0 else L, 0.7, 0.09, face=s, axis='y') if s < 0 else at(sheet(M, 'wagon', -1.4, 1.4, z0, z0 + H - 0.1, 0, 0.7, 0.09), (L, 0, 0), RZ(90)))
    P.append(C.loft('rf', [[(x, y, z0 + H + 0.16 * (1 - (y / 1.5) ** 2) - (0.0 if round(x * 10) % 2 else 0.03)) for y in (-1.5, -0.9, 0, 0.9, 1.5)] for x in [-L + 0.55 * k * 2 * L / (0.55 * 28) for k in range(29)]], M['wgrey'], closed=False, smooth=False))
    box(M, 'cast', (2 * L - 0.1, 2.8, 0.05), (0, 0, z0), 0.0)
    return bake([p for p in P if p] + ST.build(M)), 'boxcar', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def hopper():
    """a covered grain and cement hopper: ribbed sides, sloping ends, round hatches, three discharge chutes"""
    ST.by.clear()
    M, P = F.Lazy(), []
    L, z1 = 7.6, 4.55
    underframe(M, P, L, 'wgrey')
    side = [(0.0, 1.5), (1.38, 2.0), (1.5, 2.6), (1.5, 4.1), (1.35, 4.42), (0.7, z1), (-0.7, z1), (-1.35, 4.42), (-1.5, 4.1), (-1.5, 2.6), (-1.38, 2.0)]
    P.append(C.loft('bd', [[(x, y, z) for y, z in side] for x in (-5.4, 5.4)], M['wgrey'], closed=True, smooth=False, uv=0.4))
    for s in (-1, 1):
        low = [(s * 6.9, y, max(z, 3.15)) for y, z in side]
        mid = [(s * 5.4, y, z) for y, z in side]
        P.append(C.loft('en', [mid, low] if s > 0 else [low, mid], M['wgrey'], closed=True, smooth=False, uv=0.4))
        P.append(C.mesh_obj('cap', low if s > 0 else low[::-1], [tuple(range(len(low)))], M['wgrey']))
        for y in (-1.3, 1.3):
            beam('wgrey', (s * 7.3, y, 1.5), (s * 6.7, y, 3.6), 0.12, 0.12, 0.01)
        ladder(M, P, s * 7.35, 1.1, 0.8, 4.4, 'zinc', ax='y')
        for k in range(14):
            x = -5.2 + k * 0.8
            beam('wgrey', (x, s * 1.53, 2.55), (x, s * 1.53, 4.12), 0.09, 0.08, 0.01)
        beam('wgrey', (-7.5, s * 1.48, 1.55), (7.5, s * 1.48, 1.55), 0.1, 0.24, 0.02)
        P.append(at(print_(M, 'BAYLINE CEMENT', 0.56, (0, 0, 0), m='jnavy'), (0, s * 1.61, 3.45), RZ(0 if s < 0 else 180)))
        rails(M, P, [(-6.8, s * 0.95, z1), (6.8, s * 0.95, z1)], m='zinc', h=0.5, mid=False, step=2.2, r=0.014)
    for x in (-3.6, 0, 3.6):
        P.append(C.loft('ch', [[(x + a * 1.5, b * 1.25, 1.75) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(x + a * 0.45, b * 0.4, 0.95) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]][::-1], M['wgrey'], closed=True, smooth=False))
        box(M, 'cast', (1.1, 1.0, 0.12), (x, 0, 0.9), 0.02)
    for k in range(8):
        P.append(turned(M, 'zinc', [(0, 0.16), (0.3, 0.14), (0.38, 0.08), (0.38, 0)], (-6.0 + k * 1.72, 0, z1), segs=24))
    box(M, 'grate', (13.6, 0.5, 0.04), (0, -0.68, z1 + 0.05), 0.0, uv=1.2)
    return bake([p for p in P if p] + ST.build(M)), 'covered hopper', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def tankcar():
    ST.by.clear()
    M, P = F.Lazy(), []
    L, R, z = 7.4, 1.45, 2.85
    underframe(M, P, L, 'tank')
    prof = [(-6.9, 0.0), (-6.86, 0.45), (-6.7, 0.9), (-6.4, 1.22), (-6.05, 1.4), (-5.7, R)]
    prof = prof + [(-a, b) for a, b in reversed(prof)]
    P.append(C.loft('tk', [[(x, max(r, .01) * math.sin(q), z + max(r, .01) * math.cos(q)) for q in [TAU * j / 40 for j in range(40)]] for x, r in prof], M['tank']))
    for x in (-5.0, -2.5, 2.5, 5.0):
        P.append(C.tube('bn', [(x, (R + 0.02) * math.sin(q), z + (R + 0.02) * math.cos(q)) for q in [TAU * j / 32 for j in range(32)]], radius=0.035, mat=M['tank'], res=1, bevel_res=2, closed=True))
        for s in (-1, 1):
            beam('tank', (x, s * 1.3, 1.4), (x, s * 1.1, 2.0), 0.3, 0.1, 0.01)
    P.append(turned(M, 'tank', [(0.55, -0.1), (0.55, 0.35), (0.6, 0.37), (0.6, 0.45), (0, 0.5)], (0, 0, z + R), segs=28))
    box(M, 'grate', (3.0, 2.3, 0.05), (0, 0, z + R + 0.1), 0.0, uv=1.2)
    rails(M, P, [(-1.5, -1.15, z + R + 0.1), (1.5, -1.15, z + R + 0.1), (1.5, 1.15, z + R + 0.1), (-1.5, 1.15, z + R + 0.1), (-1.5, -1.15, z + R + 0.1)], h=0.95, m='zinc', step=1.2, r=0.016)
    for s in (-1, 1):
        ladder(M, P, 0, s * (R + 0.12), 1.2, z + R + 0.1, 'zinc')
        beam('zinc', (-7.2, s * 1.42, 1.95), (7.2, s * 1.42, 1.95), 0.04, 0.04, 0.0)
        box(M, 'grate', (14.4, 0.34, 0.04), (0, s * 1.42, 1.5), 0.0, uv=1.2)
        for x in (-7.1, -3.5, 3.5, 7.1):
            beam('zinc', (x, s * 1.42, 1.5), (x, s * 1.42, 1.95), 0.03, 0.03, 0.0)
        P.append(at(print_(M, 'EMPIRE FUELS', 0.62, (0, 0, 0)), (-3.6 * -s if False else (-3.7 if s < 0 else 3.7), s * (R + 0.03), z + 0.15), RZ(0 if s < 0 else 180)))
    return bake([p for p in P if p] + ST.build(M)), 'tank car', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def bufferstop():
    ST.by.clear()
    M, P = F.Lazy(), []
    for s in (-1, 1):
        beam('redb', (0, s * 0.75, 0.4), (0, s * 0.75, 1.6), 0.18, 0.2, 0.02)
        beam('redb', (1.7, s * 0.75, 0.42), (0.05, s * 0.75, 1.45), 0.16, 0.18, 0.02)
    beam('redb', (-0.14, -1.4, 1.35), (-0.14, 1.4, 1.35), 0.2, 0.42, 0.03)
    for k in range(5):
        ST.add('cprint', (0.012, 0.17, 0.36), (0, 0, 0), 0.0, Matrix.Translation((-0.246, -1.1 + k * 0.55, 1.35)) @ RX(25), 0.5)
    P.append(turned(M, 'navr', [(0, 0.2), (0.08, 0.17), (0.1, 0)], (0, 0, 1.58), segs=12))
    return bake(P + ST.build(M)), 'buffer stop', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def xsignal():
    """a level crossing's signal, facing -Y: mast on a plinth, the crossbuck, two hooded lamps, the bell, the motor that lifts the arm"""
    ST.by.clear()
    M, P = F.Lazy(), []
    box(M, 'tiltd', (0.95, 0.95, 0.28), (0, 0, 0.1), 0.04)
    P.append(turned(M, 'zinc', [(0, 4.05), (0.06, 4.04), (0.075, 3.98), (0.075, 0.42), (0.17, 0.36), (0.2, 0.24)], (0, 0, 0), segs=20))
    for a in (45, 135, 225, 315):
        P.append(turned(M, 'cast', [(0, 0.09), (0.03, 0.085), (0.035, 0)], (0.24 * math.cos(math.radians(a)), 0.24 * math.sin(math.radians(a)), 0.24), segs=8))
    for sg in (-1, 1):
        T = Matrix.Translation((0, -0.12 - 0.02 * (sg > 0), 3.45)) @ RY(sg * 42)
        ST.add('cprint', (1.75, 0.022, 0.24), (0, 0, 0), 0.008, T, 0.5)
        for q in (-0.105, 0.105):
            ST.add('redb', (1.7, 0.004, 0.012), (0, -0.0125, q), 0.0, T, 0.5)
    for sg, t in ((-1, 'RAIL       ROAD'), (1, 'CROSSING')):
        P.append(skew(print_(M, t, 0.155, (0, 0, 0), m='dark'), sg * 42, (0, -0.142 - 0.02 * (sg > 0), 3.45)))
    box(M, 'cprint', (0.62, 0.02, 0.3), (0, -0.1, 2.92), 0.005)
    P.append(skew(print_(M, '4 TRACKS', 0.12, (0, 0, 0), m='dark'), 0, (0, -0.12, 2.92)))
    P.append(C.tube('xa', [(-0.42, -0.1, 2.42), (0.42, -0.1, 2.42)], radius=0.03, mat=M['zinc'], res=1, bevel_res=4))
    for sx in (-0.38, 0.38):
        P.append(turned(M, 'dark', [(0, 0.02), (0.29, 0.02), (0.3, 0.0), (0.29, -0.02), (0.13, -0.03), (0.12, -0.16), (0, -0.18)], (sx, -0.2, 2.42), RX(90), 32))
        P.append(turned(M, 'redb', [(0, 0.035), (0.07, 0.03), (0.105, 0.0)], (sx, -0.225, 2.42), RX(90), 24))
        hood = [[(sx + 0.13 * math.cos(math.radians(a)), y, 2.42 + 0.13 * math.sin(math.radians(a))) for a in range(-10, 191, 20)] for y in (-0.22, -0.46)]
        o = C.loft('hd', hood, M['dark'], closed=False)
        C.solidify(o, 0.008)
        P.append(o)
    P.append(turned(M, 'zinc', [(0, 0.16), (0.08, 0.14), (0.14, 0.05), (0.15, 0.0), (0.03, 0.0), (0.03, -0.08)], (0, 0, 4.12), segs=24))
    box(M, 'zinc', (0.42, 0.42, 0.62), (0, 0.3, 1.1), 0.03)
    box(M, 'dgrey', (0.34, 0.01, 0.5), (0, 0.515, 1.1), 0.0)
    P.append(turned(M, 'cast', [(0, 0.16), (0.09, 0.16), (0.1, 0.14), (0.1, 0)], (0.1, 0.3, 1.1), RY(-90), 18))
    return bake([p for p in P if p] + ST.build(M)), 'crossing signal', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def skew(o, deg, loc):
    """lettering lying in the wall plane, turned about Y"""
    return at(o, loc, RY(deg))


def xarm():
    """the arm: origin on its pivot, lying out along -X, red and white, three lamps on top, counterweights behind"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for y in (-0.3, 0.3):
        beam('zinc', (0.0, y, 0), (0.75, y, 0), 0.05, 0.14, 0.01)
        beam('zinc', (0.0, y, 0), (-0.7, y * 0.12, 0), 0.05, 0.12, 0.01)
        box(M, 'cast', (0.36, 0.09, 0.42), (0.78, y, -0.02), 0.02)
    n = 11
    for k in range(n):
        a, b = -0.62 - k * 0.45, -0.62 - (k + 1) * 0.45
        w = 0.15 - 0.055 * k / n
        ST.add('redb' if k % 2 else 'cprint', (0.45, 0.045, w), ((a + b) / 2, 0, 0), 0.004, Matrix.Identity(4), 0.5)
    for x in (-1.6, -3.4, -5.45):
        P.append(turned(M, 'navr', [(0, 0.17), (0.05, 0.15), (0.065, 0.08), (0.065, 0.03), (0.04, 0)], (x, 0, 0.05), segs=16))
    P.append(turned(M, 'cast', [(0, 0.33), (0.07, 0.33), (0.07, -0.33), (0, -0.33)], (0, 0, 0), RX(90), 16))
    return bake(P + ST.build(M)), 'crossing arm', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def xlamp():
    """a lit red lens, laid over the signal's dark one. Facing -Y, origin on the lens"""
    ST.by.clear()
    M = F.Lazy()
    return bake([turned(M, 'navr', [(0, 0.05), (0.06, 0.042), (0.1, 0.02), (0.112, 0.0)], (0, 0, 0), RX(90), 24)]), 'crossing lamp', {'origin': (0, 0, 0)}, {'_keep_origin': True}


# ---------------------------------------------------------------- buildings
def sash(w, o, nx, nz, lit=0.35, vent=True):
    """a big steel factory window: a grid of small panes, some lit, some replaced, a centre-pivot light"""
    u, wd, z0, z1 = o
    h, y = z1 - z0, 0.22
    for s in (-1, 1):
        w.b('dgrey', (0.09, 0.12, h), (u + s * (wd / 2 - 0.045), y, (z0 + z1) / 2), 0.008)
        w.b('dgrey', (wd, 0.12, 0.09), (u, y, (z0 + z1) / 2 + s * (h / 2 - 0.045)), 0.008)
        w.b('dark', (0.02, 0.45, h + 0.03), (u + s * (wd / 2 + 0.006), 0.36, (z0 + z1) / 2), 0.0)
    pw, ph = (wd - 0.16) / nx, (h - 0.16) / nz
    glow_ = w.r.random() < lit
    for i in range(nx):
        for j in range(nz):
            m = 'winglow' if glow_ and w.r.random() < 0.88 else 'clad' if w.r.random() < 0.02 else 'sashp'
            w.b(m, (pw - 0.03, 0.02, ph - 0.03), (u - wd / 2 + 0.08 + (i + 0.5) * pw, y + 0.02 + w.r.uniform(-0.004, 0.004), z0 + 0.08 + (j + 0.5) * ph), 0.0)
    for i in range(1, nx):
        w.b('dgrey', (0.035, 0.07, h - 0.1), (u - wd / 2 + 0.08 + i * pw, y, (z0 + z1) / 2), 0.0)
    for j in range(1, nz):
        w.b('dgrey', (wd - 0.1, 0.07, 0.035), (u, y, z0 + 0.08 + j * ph), 0.0)
    if vent and nx >= 5:
        a = 2 * pw
        for s in (-1, 1):
            w.b('dgrey', (0.05, 0.11, 2 * ph), (u + s * a / 2, y - 0.03, z0 + 0.08 + (nz - 2) * ph), 0.004)
            w.b('dgrey', (a, 0.11, 0.05), (u, y - 0.03, z0 + 0.08 + (nz - 2) * ph + s * ph), 0.004)


def roller(w, u, wd, h, z0=0.0, no='', m='roller', shut=1.0):
    """a roller shutter in its guides, its box over it"""
    n = round(h * shut / 0.16)
    for k in range(n):
        w.b(m, (wd - 0.1, 0.05, 0.145), (u, 0.18, z0 + h - (k + 0.5) * 0.16), 0.018)
    if shut < 1:
        w.b('black', (wd, 0.05, h), (u, 1.6, z0 + h / 2), 0.0)
    for s in (-1, 1):
        w.b('yell', (0.14, 0.2, h), (u + s * (wd / 2 + 0.05), 0.06, z0 + h / 2), 0.02)
    w.b('dgrey', (wd + 0.4, 0.42, 0.44), (u, 0.0, z0 + h + 0.2), 0.04)
    if no:
        w.put(print_(w.M, no, 0.62, (u, -0.225, z0 + h + 0.95), m='cprint'))


def corners(M, P, HW, HD, parts, w=0.6, out=0.03):
    """closes the four corners where the walls meet: parts = (z0, z1, material)"""
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z0, z1, m in parts:
                P.append(box(M, m, (w, w, z1 - z0), (sx * (HW + out - w / 2), sy * (HD + out - w / 2), (z0 + z1) / 2), 0.0, uv=1.8 if m == BR else 0.5))


def factory():
    """Empire Works: brick, five saw-tooth bays with their glass to the west, steel windows, a stack, a covered loading dock on the west side"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, HD, E, B = 29.0, 20.0, 8.4, 11.6
    r = random.Random(4)
    bays = [-HW + B * (k + 0.5) for k in range(5)]
    for face, (L, fr) in {'s': (58, ((0, -HD, 0), 0)), 'n': (58, ((0, HD, 0), 180)), 'w': (40, ((-HW, 0, 0), -90)), 'e': (40, ((HW, 0, 0), 90))}.items():
        w = Wall(M, P, L, fr, 40 + ord(face))
        if face == 's':
            win = [(b, 7.6, 2.1, 6.9) for b in bays if abs(b) > 1]
            ops = win + [(0, 4.4, 0, 3.4), (0, 6.4, 4.4, 6.9)]
        elif face == 'n':
            win = [(b, 7.6, 2.1, 6.9) for b in bays]
            ops = win
        elif face == 'e':
            win = [(-15 + 7.5 * k, 5.0, 2.1, 6.9) for k in range(5)]
            ops = win
        else:
            win = [(16.4, 4.4, 4.6, 6.9)]
            ops = win + [(q, 3.8, 1.1, 5.2) for q in (-10.5, -4.0, 2.5)] + [(9.6, 1.5, 1.1, 3.4)]
        w.courses(0, 0.9, 2, 'tiltd', [o for o in ops if o[2] < 0.5], 0.52, 0.06, 0.02, 2.2, 0.01)
        skin(w, BR, 0.9, E, ops)
        for o in win:
            sash(w, o, round(o[1] / 0.85), round((o[3] - o[2]) / 0.6))
            soldier(w, o[0], o[1], o[3], ('b1', 'b2'), key='tilt')
            sill(w, o[0], o[1], o[2], 'tilt')
        n = 5 if L > 50 else 5
        for k in range(n + 1):                                # piers
            x = -L / 2 + k * L / n
            x = max(-L / 2 + 0.45, min(L / 2 - 0.45, x))
            if face == 'w' and any(abs(x - o[0]) < o[1] / 2 + 0.5 for o in ops):
                continue
            w.b(BR, (0.9, 0.2, E - 1.2), (x, -0.1, 0.9 + (E - 1.2) / 2), 0.0, uv=1.8)
            w.b('tilt', (1.0, 0.28, 0.16), (x, -0.12, E - 0.24), 0.02)
        for k in range(3):
            w.b('b2' if k % 2 else 'b1', (L, 0.1 + 0.05 * k, 0.085), (0, -0.03 - 0.02 * k, E - 0.1 + 0.09 * k), 0.006)
        if face in 'sn':                                       # the saw-tooth gables
            for k in range(5):
                a = -HW + k * B if face == 's' else HW - (k + 1) * B
                pts = [(0, E), (0, E + 0.1), (1.7, E + 4.2), (B, E + 0.35), (B, E)]
                if face == 's':
                    pr = [(a + p, z) for p, z in pts]
                else:
                    pr = [(-(-HW + k * B + p), z) for p, z in pts][::-1]
                o = C.loft('gb', [[(x, 0.0, z) for x, z in pr], [(x, 0.4, z) for x, z in pr]], M[BR], closed=True, smooth=False, uv=1.8, cap_start=True, cap_end=True)
                C.uv_box(o, 1.8)
                w.put(o)
                cp = [(x, z) for x, z in pr if z > E + 0.05]
                for (x0, zz0), (x1, zz1) in zip(cp, cp[1:]):
                    o2 = Vector(fr[0])
                    T = Matrix.Translation(o2) @ RZ(fr[1])
                    beam('tilt', T @ Vector((x0, 0.2, zz0 + 0.06)), T @ Vector((x1, 0.2, zz1 + 0.06)), 0.56, 0.12, 0.02)
                w.put(turned(M, 'dgrey', [(0, 0.02), (0.62, 0.02), (0.68, 0.0), (0.68, 0.06), (0, 0.07)], ((sum(p[0] for p in pr[1:4]) / 3), 0.0, E + 1.6), RX(90), 28))
    corners(M, P, HW, HD, ((0, E, BR),))
    # roofs: glass up the steep face, seamed metal down the long one
    for k in range(5):
        a = -HW + k * B
        y0, y1 = -HD + 0.4, HD - 0.4
        n = 24
        for i in range(n):
            y = y0 + (i + 0.5) * (y1 - y0) / n
            d = Vector((1.7, 0, 4.1)).normalized()
            ang = math.degrees(math.atan2(1.7, 4.1))
            for j in range(3):
                q = Vector((a, y, E + 0.1)) + d * (0.75 + j * 1.45)
                ST.add('winglow' if r.random() < 0.3 else 'sashp', (0.03, (y1 - y0) / n - 0.06, 1.38), (0, 0, 0), 0.0, Matrix.Translation(q) @ RY(ang), 0.5)
            beam('dgrey', (a, y0 + i * (y1 - y0) / n, E + 0.1), (a + 1.7, y0 + i * (y1 - y0) / n, E + 4.2), 0.05, 0.12, 0.0)
        P.append(C.loft('rs', [[(a + 1.7, y, E + 4.16), (a + B, y, E + 0.3)] for y in (y1, y0)], M['clad'], closed=False, smooth=False, uv=0.6))
        for i in range(60):
            y = y0 + (i + 0.5) * (y1 - y0) / 60
            beam('clad', (a + 1.7, y, E + 4.2), (a + B, y, E + 0.34), 0.03, 0.07, 0.0)
        beam('clad', (a + 1.7, y0, E + 4.24), (a + 1.7, y1, E + 4.24), 0.4, 0.1, 0.02)
        for y in (-11, 0, 11):                                  # ventilators
            P.append(turned(M, 'zinc', [(0, 1.0), (0.3, 0.96), (0.52, 0.8), (0.56, 0.62), (0.52, 0.45), (0.34, 0.36), (0.32, 0)], (a + 6.2, y, E + 2.2), segs=22))
    # the entrance: a stone frame, double doors, the name over it
    y = -HD
    for s in (-1, 1):
        P.append(box(M, 'tilt', (0.7, 0.5, 4.0), (s * 2.5, y - 0.12, 2.0), 0.04))
    P.append(box(M, 'tilt', (6.2, 0.66, 0.62), (0, y - 0.16, 4.0), 0.05))
    P.append(box(M, 'tiltd', (5.6, 2.4, 0.14), (0, y - 1.0, 0.07), 0.03))
    doors(M, P, 0, y, 0.12, 4.3, 2.6, 'dgrey')
    w = Wall(M, P, 58, ((0, y, 0), 0), 77)
    sash(w, (0, 6.4, 4.4, 6.9), 8, 4)
    P.append(box(M, 'dgrey', (17.6, 0.14, 1.7), (0, y - 0.3, 7.95), 0.03))
    P.append(letters('EMPIRE WORKS', 1.25, M['goldlit'], (0, y - 0.42, 7.92), depth=0.06, bevel=0.012, spacing=1.12))
    for s in (-1, 1):
        P.append(pipe(M, 'dgrey', [(s * 3.4, y - 0.05, 4.9), (s * 3.4, y - 0.9, 5.2), (s * 3.4, y - 1.0, 4.9)], 0.035, True))
        P.append(turned(M, 'dgrey', [(0.05, 0.3), (0.1, 0.24), (0.34, 0.0), (0.32, 0.0), (0.06, 0.2)], (s * 3.4, y - 1.0, 4.62), segs=22))
        P.append(turned(M, 'lightbox', [(0, 0.02), (0.13, 0.03), (0.1, 0.12), (0, 0.15)], (s * 3.4, y - 1.0, 4.62), segs=14))
    # the loading dock on the west side: platform, three shutters, a canopy on ties
    x = -HW
    box(M, 'tiltd', (4.2, 22.0, 1.1), (x - 2.1, 3.0, 0.55), 0.03)
    box(M, 'yell', (0.1, 22.0, 0.14), (x - 4.22, 3.0, 1.02), 0.01)
    w = Wall(M, P, 40, ((x, 0, 0), -90), 78)
    for i, u in enumerate((-10.5, -4.0, 2.5)):
        roller(w, u, 3.8, 4.1, 1.1, str(i + 1), shut=(1.0, 0.25, 1.0)[i])
        for e in (-1.3, 1.3):
            box(M, 'oldrub', (0.2, 0.35, 0.5), (x - 4.3, -u + e, 0.75), 0.03)
    w.b('redb', (1.4, 0.06, 2.25), (9.6, 0.15, 2.24), 0.01)
    P.append(C.loft('cn', [[(x - 0.1, yy, 6.3), (x - 5.0, yy, 5.75)] for yy in (14.5, -8.5)][::-1], M['clad'], closed=False, smooth=False, uv=0.6))
    P.append(under(C.loft('cu', [[(x - 0.1, yy, 6.24), (x - 5.0, yy, 5.69)] for yy in (14.5, -8.5)], M['clad'], closed=False, smooth=False, uv=0.6)) if False else C.loft('cu', [[(x - 0.1, yy, 6.24), (x - 5.0, yy, 5.69)] for yy in (14.5, -8.5)], M['clad'], closed=False, smooth=False, uv=0.6))
    beam('dgrey', (x - 5.0, -8.5, 5.76), (x - 5.0, 14.5, 5.76), 0.14, 0.26, 0.02)
    for k in range(6):
        yy = -8.0 + k * 4.4
        beam('dgrey', (x - 0.2, yy, 6.15), (x - 4.95, yy, 5.62), 0.12, 0.2, 0.01)
        P.append(pipe(M, 'dgrey', [(x - 0.05, yy, 8.1), (x - 4.6, yy, 5.85)], 0.03))
    stair(M, P, (x - 2.0, -11.2, 0.0), (x - 2.0, -8.0, 1.1), 1.2)
    # the stack
    cx, cy = 20.0, HD + 5.5
    P.append(turned(M, 'tiltd', [(3.2, 0), (3.2, 1.6), (2.9, 1.8), (0, 1.8)], (cx, cy, 0), segs=8))
    rr = lambda z: 2.35 - 0.95 * (z / 44)
    pr = [(rr(z), z) for z in [1.8 + (42.2) * k / 24 for k in range(25)]]
    o = C.lathe('ck', pr, segs=40, mat=M[BR], uv='cyl', cap=False)
    C.uv_cyl(o, 1.8)
    P.append(at(o, (cx, cy, 0)))
    for z in (8, 20, 32):
        P.append(C.tube('hp', [(cx + (rr(z) + 0.03) * math.cos(TAU * j / 36), cy + (rr(z) + 0.03) * math.sin(TAU * j / 36), z) for j in range(36)], radius=0.05, mat=M['dgrey'], res=1, bevel_res=2, closed=True))
    P.append(turned(M, 'b1', [(rr(41), 41), (rr(41) + 0.22, 41.4), (rr(41) + 0.22, 42.0), (rr(41) + 0.4, 42.4), (rr(41) + 0.4, 43.2), (rr(41) + 0.1, 44.2), (rr(41) - 0.35, 44.2), (rr(41) - 0.35, 42.0), (0, 42)], (cx, cy, 0), segs=40))
    for i, t in enumerate('EMPIRE'):
        z = 35.5 - i * 4.0
        P.append(letters(t, 3.1, M['cprint'], (cx, cy - rr(z) - 0.04, z), depth=0.03, bevel=0.0))
    ladder(M, P, cx + 0.0, cy + rr(20) + 0.42, 2.0, 43.0, 'dgrey')
    for s in (-1, 1):
        P.append(turned(M, 'navr', [(0, 0.3), (0.12, 0.26), (0.15, 0)], (cx + s * 1.5, cy, 44.2), segs=12))
    beam('zinc', (cx - 1.2, cy + 0.9, 44), (cx - 1.2, cy + 0.9, 47), 0.05, 0.05, 0.0)
    P.append(C.loft('du', [[(cx + 0.9 * math.cos(q), yy, 5.5 + 0.9 * math.sin(q)) for q in [TAU * j / 20 for j in range(20)]] for yy in (HD - 0.2, cy - 1.8)], M['zinc']))
    # downpipes, a fire escape at the back, bins and a board by the door
    for s in (-1, 1):
        for k in range(1, 5):
            xx = -HW + k * B
            yy = s * (HD + 0.14)
            P.append(pipe(M, 'dgrey', [(xx + 0.75, yy, E), (xx + 0.75, yy, 0.3), (xx + 0.75, yy + s * 0.15, 0.12)], 0.07))
    P.append(box(M, 'dgrey', (2.0, 0.12, 1.3), (-5.2, y - 0.25, 1.75), 0.03))
    P.append(box(M, 'cprint', (1.8, 0.04, 1.1), (-5.2, y - 0.32, 1.75), 0.01))
    for i, t in enumerate(('SHIFTS', 'DAY 7 - 3', 'LATE 3 - 11', 'NIGHT 11 - 7')):
        P.append(print_(M, t, 0.2 if i else 0.24, (-5.2, y - 0.345, 2.14 - i * 0.26), m='jnavy'))
    return bake([p for p in P if p] + ST.build(M)), 'factory: Empire Works', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.5, -1.0, 0.45), 'zoom': 0.9}


def warehouse():
    """Warehouse 7: concrete panels below, pressed steel above, six truck docks with their seals and levellers, a glazed office corner"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, HD, H = 29.0, 21.0, 11.2
    docks = [-24.5 + 6.2 * k for k in range(6)]
    # shell
    for face, (L, fr) in {'s': (58, ((0, -HD, 0), 0)), 'n': (58, ((0, HD, 0), 180)), 'w': (42, ((-HW, 0, 0), -90)), 'e': (42, ((HW, 0, 0), 90))}.items():
        w = Wall(M, P, L, fr, 60 + ord(face))
        ops = []
        if face == 's':
            ops = [(d, 3.0, 1.25, 4.35) for d in docks] + [(17.4, 4.6, 0, 5.2), (24.4, 7.6, 1.0, 4.0), (24.4, 7.6, 5.4, 8.4)]
        elif face == 'e':
            ops = [(-16.6, 7.0, 1.0, 4.0), (-16.6, 7.0, 5.4, 8.4), (6, 4.2, 0, 4.6)]
        cuts = sorted({-L / 2, L / 2, *[-L / 2 + 7.25 * k for k in range(1, int(L / 7.25) + 1) if -L / 2 + 7.25 * k < L / 2 - 1]})
        for z0, z1 in ((0, 5.0),):
            skin(w, 'tilt', z0, z1, ops, 0.35)
            for c in cuts[1:-1]:                               # panel joints
                if not any(abs(c - o[0]) < o[1] / 2 for o in ops):
                    w.b('tiltd', (0.05, 0.02, 5.0), (c, -0.004, 2.5), 0.0)
        # upper cladding, broken for the office corner
        spans = [(-L / 2, L / 2)]
        if face == 's':
            spans = [(-L / 2, 14.4)]
        if face == 'e':
            spans = [(-12.6, L / 2)]
        for a, b in spans:
            o = sheet(M, 'clad', a, b, 5.0, H - 1.5, 0, 0.4, 0.05)
            w.put(o)
            o = sheet(M, 'cladn', a, b, H - 1.5, H, 0, 0.4, 0.05)
            w.put(o)
            w.b('dgrey', (b - a, 0.14, 0.1), ((a + b) / 2, 0.0, 5.0), 0.01)
            w.b('jgold', (b - a, 0.1, 0.12), ((a + b) / 2, -0.03, H - 1.5), 0.01)
        w.b('cladn', (L + 0.2, 0.5, 0.22), (0, 0.15, H + 0.08), 0.03)
        if face == 's':
            w.b('cladn', (14.6, 0.3, H), (21.7, 0.35, H / 2), 0.0)
            for o in ops[-2:]:
                MW(w, o, True, 5)
            w.b('cladn', (14.2, 0.24, H - 8.6), (21.8, 0.12, 8.6 + (H - 8.6) / 2), 0.0, uv=0.3)
            w.b('cladn', (14.2, 0.24, 1.2), (21.8, 0.12, 4.75), 0.0, uv=0.3)
            for i, d in enumerate(docks):                      # the docks
                for s in (-1, 1):
                    w.b('oldrub', (0.5, 0.55, 3.7), (d + s * 1.7, -0.25, 3.0), 0.06)
                    w.b('yell', (0.06, 0.02, 3.2), (d + s * 1.66, -0.53, 3.0), 0.0)
                w.b('oldrub', (3.9, 0.55, 0.6), (d, -0.25, 4.65), 0.06)
                n = 19
                for k in range(n if i != 3 else 6):
                    w.b('cprint' if False else 'roller', (2.9, 0.05, 0.155), (d, 0.2, 4.3 - k * 0.163), 0.012)
                if i == 3:
                    w.b('winglow', (3.0, 0.03, 3.1), (d, 2.4, 2.8), 0.0)
                w.b('dgrey', (2.2, 0.5, 0.12), (d, -0.1, 1.25), 0.02)
                for s in (-1, 1):
                    w.b('oldrub', (0.3, 0.16, 0.6), (d + s * 0.9, -0.08, 0.85), 0.03)
                    w.b('yell', (0.18, 0.18, 1.0), (d + s * 2.4, -0.6, 0.5), 0.05)
                w.put(print_(M, '%02d' % (i + 1), 0.95, (d, -0.12, 5.95), m='jnavy'))
                w.b('redglow' if i % 3 == 1 else 'signgreen' if 'signgreen' in M.MAKE else 'amber', (0.16, 0.1, 0.16), (d + 2.35, -0.08, 2.4), 0.03)
                w.b('lightbox', (0.5, 0.25, 0.1), (d, -0.5, 5.35), 0.03)
        if face == 'e':
            for o in ops[:2]:
                MW(w, o, True, 4)
            w.b('cladn', (9.0, 0.24, H - 8.6), (-16.6, 0.12, 8.6 + (H - 8.6) / 2), 0.0, uv=0.3)
            w.b('cladn', (9.0, 0.24, 1.2), (-16.6, 0.12, 4.75), 0.0, uv=0.3)
            roller(w, 6, 4.2, 4.6)
        if face in 'nw':
            for k in range(4):
                u = -L / 2 + (k + 0.5) * L / 4
                w.b('clad', (1.2, 0.1, 1.2), (u, -0.05, 6.2), 0.02)
                for q in range(8):
                    w.b('dgrey', (1.0, 0.06, 0.04), (u, -0.12, 5.78 + q * 0.12), 0.0, tilt=RX(30))
    y = -HD
    corners(M, P, HW, HD, ((0, 5.0, 'tilt'), (5.0, H - 1.5, 'clad'), (H - 1.5, H, 'cladn')))
    P.append(box(M, 'cladn', (0.66, 0.66, H), (HW - 0.27, -HD + 0.27, H / 2), 0.0, uv=0.3))
    # the entrance under a deep steel frame
    doors(M, P, 17.4, y + 0.1, 0.05, 3.2, 2.5, 'dgrey')
    P.append(box(M, 'cladn', (0.7, 0.3, 5.2), (15.45, y + 0.12, 2.6), 0.0))
    P.append(box(M, 'cladn', (0.7, 0.3, 5.2), (19.35, y + 0.12, 2.6), 0.0))
    P.append(box(M, 'clear', (3.2, 0.02, 1.9), (17.4, y + 0.2, 4.2), 0.0))
    P.append(box(M, 'winglow', (3.2, 0.02, 1.9), (17.4, y + 1.2, 4.2), 0.0))
    P.append(box(M, 'jgold', (5.6, 2.6, 0.16), (17.4, y - 1.1, 3.5), 0.03))
    for s in (-1, 1):
        beam('jgold', (17.4 + s * 2.65, y - 2.3, 0), (17.4 + s * 2.65, y - 2.3, 3.45), 0.14, 0.14, 0.02)
    P.append(letters('EMPIRE LOGISTICS', 1.15, M['goldlit'], (21.6, y - 0.06, 9.85), depth=0.05, bevel=0.01, spacing=1.04))
    P.append(print_(M, 'WAREHOUSE', 1.5, (-9, y - 0.08, 8.25), m='jnavy', spacing=1.2))
    P.append(print_(M, '7', 3.6, (2.8, y - 0.08, 7.65), m='jnavy'))
    # roof: membrane, rooflights in rows, units, the parapet's gutters
    P.append(box(M, 'roof', (2 * HW - 0.2, 2 * HD - 0.2, 0.2), (0, 0, H - 0.25), 0.0, uv=0.2))
    for i in range(6):
        for j in range(4):
            q = (-24 + i * 9.6, -15 + j * 9.4)
            P.append(box(M, 'dgrey', (1.7, 2.9, 0.3), (*q, H), 0.03))
            P.append(C.softbox('rl', (1.5, 2.7, 0.26), radius=0.12, step=0.4, mat=M['lounge'], loc=(*q, H + 0.22)))
    for x, yy in ((-10, 9), (8, 9), (20, -12)):
        acunit(M, P, x, yy, H - 0.1)
    for s in (-1, 1):
        for k in range(5):
            P.append(pipe(M, 'dgrey', [(-HW + 1 + k * 14, s * (HD + 0.12), H - 0.1), (-HW + 1 + k * 14, s * (HD + 0.12), 0.2)], 0.075) if not (s < 0) else None)
    return bake([p for p in P if p] + ST.build(M)), 'warehouse 7', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.5, -1.0, 0.4), 'zoom': 0.9}


def powerplant():
    """Harbor Power: a stepped concrete turbine hall with tall fluted windows, the boiler house behind it, two banded stacks"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, HD, H = 21.0, 11.0, 17.0
    for face, (L, fr) in {'s': (42, ((0, -HD, 0), 0)), 'n': (42, ((0, HD, 0), 180)), 'w': (22, ((-HW, 0, 0), -90)), 'e': (22, ((HW, 0, 0), 90))}.items():
        w = Wall(M, P, L, fr, 80 + ord(face))
        n = 9 if L > 30 else 4
        pitch = L / n
        us = [-L / 2 + (k + 0.5) * pitch for k in range(n)]
        ops = [(u, 2.3, 3.2, 14.2) for u in us if not (face == 's' and abs(u) < 0.1)]
        if face == 's':
            ops.append((0, 3.4, 0, 14.2))
        w.courses(0, 2.4, 2, 'tiltd', [o for o in ops if o[2] < 1], 0.7, 0.18, 0.04, 3.0, 0.02)
        skin(w, 'tilt', 2.4, H, ops, 0.6)
        for o in ops:
            if o[2] > 1:
                sash(w, o, 3, 14, 0.6, vent=False)
                w.b('tiltd', (2.7, 0.4, 0.2), (o[0], 0.0, 3.1), 0.03)
        for k in range(n + 1):                                 # fluted piers running past the parapet
            x = -L / 2 + k * pitch
            x = max(-L / 2 + 0.6, min(L / 2 - 0.6, x))
            for e in (-0.42, 0, 0.42):
                w.b('tilt', (0.34, 0.46 - abs(e) * 0.4, H + 0.5 - 2.4 - abs(e) * 1.2), (x + e, -0.2, 2.4 + (H + 0.5 - 2.4 - abs(e) * 1.2) / 2), 0.05, 2)
        for k in range(3):
            w.b('tilt' if k % 2 else 'tiltd', (L, 0.2 + 0.1 * k, 0.3), (0, 0.0 - 0.04 * k, H - 1.5 + k * 0.42), 0.03)
    y = -HD
    corners(M, P, HW, HD, ((0, H + 0.3, 'tilt'),), 1.1, 0.12)
    P.append(box(M, 'tilt', (5.6, 1.0, 5.4), (0, y - 0.2, 2.7), 0.06) if False else None)
    for s in (-1, 1):
        for k in range(3):
            P.append(box(M, 'tilt', (0.5, 0.9 - k * 0.22, 6.2 + k * 1.0), (s * (2.0 + k * 0.52), y - 0.35 + k * 0.1, (6.2 + k) / 2), 0.05))
    P.append(box(M, 'tiltd', (3.8, 1.1, 0.7), (0, y - 0.4, 4.4), 0.06))
    doors(M, P, 0, y - 0.1, 0.1, 3.3, 2.9, 'bronze')
    w = Wall(M, P, 42, ((0, y, 0), 0), 99)
    sash(w, (0, 3.4, 4.8, 14.2), 4, 12, 1.0, vent=False)
    P.append(box(M, 'tiltd', (9.0, 2.6, 0.16), (0, y - 1.4, 0.08), 0.03))
    P.append(letters('HARBOR POWER', 1.7, M['goldlit'], (0, y - 0.45, H - 3.1 + 0.55), depth=0.08, bevel=0.015, spacing=1.25))
    # the winged bolt over the door
    bolt = [(0.25, 1.5), (-0.55, 0.1), (-0.05, 0.1), (-0.3, -1.3), (0.6, 0.35), (0.08, 0.35), (0.55, 1.5)]
    o = C.loft('bo', [[(a, y - 1.0, 6.4 + b) for a, b in bolt], [(a, y - 0.86, 6.4 + b) for a, b in bolt]], M['goldlit'], closed=True, smooth=False, cap_start=True, cap_end=True)
    P.append(o)
    P.append(box(M, 'roof', (2 * HW - 1, 2 * HD - 1, 0.3), (0, 0, H - 0.4), 0.0, uv=0.2))
    # clerestory monitor on the hall
    P.append(box(M, 'tilt', (30, 7, 3.0), (0, 0, H + 1.3), 0.05, uv=0.4))
    for s in (-1, 1):
        for k in range(12):
            P.append(box(M, 'winglow' if k % 3 else 'sashp', (2.0, 0.08, 1.6), (-13.2 + k * 2.4, s * 3.52, H + 1.4), 0.02))
    P.append(box(M, 'tiltd', (31, 8, 0.3), (0, 0, H + 2.9), 0.04))
    # the boiler house: taller, steel-framed, clad, with its ducts running to the stacks
    cy = HD + 9.0
    HB = 27.0
    for rz, L, d in ((0, 34, 8.5), (180, 34, 8.5), (90, 17, 17), (-90, 17, 17)):
        T = Vector((0, cy, 0))
        n = Vector((math.sin(math.radians(rz)), -math.cos(math.radians(rz)), 0))
        for z0, z1, m in ((0, 6, 'tiltd'), (6, 24, 'clad'), (24, HB, 'cladn')):
            o = sheet(M, m, -L / 2, L / 2, z0, z1, 0, 0.5 if m != 'tiltd' else L, 0.06 if m != 'tiltd' else 0.0)
            P.append(at(o, T + n * d, RZ(rz)))
        for z in (6, 12, 18, 24):
            o2 = T + n * (d + 0.06)
            a = Vector((math.cos(math.radians(rz)), math.sin(math.radians(rz)), 0)) * L / 2
            beam('dgrey', o2 - a + Vector((0, 0, z)), o2 + a + Vector((0, 0, z)), 0.16, 0.3, 0.02)
        if L > 20:
            for i in range(8):
                P.append(at(box(M, 'x', (0, 0, 0), (0, 0, 0)), (0, 0, 0)) if False else None)
                q = T + n * (d + 0.03) + Vector((math.cos(math.radians(rz)), math.sin(math.radians(rz)), 0)) * (-14 + i * 4)
                for z in (8.6, 14.6, 20.6):
                    ST.add('winglow' if (i + int(z)) % 3 else 'sashp', (2.6, 0.12, 1.3), (0, 0, 0), 0.02, Matrix.Translation(q + Vector((0, 0, z))) @ RZ(rz), 0.5)
    P.append(box(M, 'roof', (33.6, 16.6, 0.3), (0, cy, HB - 0.1), 0.0, uv=0.2))
    for k in range(5):
        P.append(turned(M, 'zinc', [(0, 1.6), (0.9, 1.5), (1.1, 1.1), (0.7, 0.9), (0.7, 0)], (-13 + k * 6.5, cy + 2, HB), segs=24))
    # stacks: concrete, red and white near the top, platforms with rails, warning lights
    for s in (-1, 1):
        sx, sy = s * 11.5, cy + 14.5
        rr = lambda z: 2.9 - 1.15 * (z / 62) ** 0.8
        cuts = [0, 36, 41, 46, 51, 56, 62]
        for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
            pr = [(rr(a + (b - a) * k / 6), a + (b - a) * k / 6) for k in range(7)]
            P.append(at(C.lathe('sk', pr, segs=36, mat=M['tilt' if i == 0 else 'redb' if i % 2 else 'cprint'], cap=False), (sx, sy, 0)))
        P.append(turned(M, 'cast', [(rr(62), 62), (rr(62) - 0.25, 62.1), (rr(62) - 0.3, 58), (0, 58)], (sx, sy, 0), segs=36))
        for z in (30, 60):
            q = rr(z)
            P.append(C.loft('pf', [[(sx + k * math.cos(TAU * j / 36), sy + k * math.sin(TAU * j / 36), z) for j in range(36)] for k in (q, q + 1.1)], M['grate']))
            P.append(C.loft('pg', [[(sx + k * math.cos(TAU * j / 36), sy + k * math.sin(TAU * j / 36), z - 0.08) for j in range(36)] for k in (q + 1.1, q)], M['grate']))
            for h in (0.55, 1.1):
                P.append(C.tube('pr', [(sx + (q + 1.05) * math.cos(TAU * j / 36), sy + (q + 1.05) * math.sin(TAU * j / 36), z + h) for j in range(36)], radius=0.03, mat=M['yell'], res=1, bevel_res=1, closed=True))
            for j in range(12):
                a = TAU * j / 12
                beam('yell', (sx + (q + 1.05) * math.cos(a), sy + (q + 1.05) * math.sin(a), z), (sx + (q + 1.05) * math.cos(a), sy + (q + 1.05) * math.sin(a), z + 1.1), 0.05, 0.05, 0.0)
                if j % 3 == 0:
                    P.append(turned(M, 'navr', [(0, 0.34), (0.14, 0.3), (0.17, 0)], (sx + (q + 0.8) * math.cos(a), sy + (q + 0.8) * math.sin(a), z + 0.05), segs=12))
        ladder(M, P, sx, sy + 3.0, 1, 60, 'dgrey')
        P.append(C.loft('dt', [[(sx + a * 1.4, yy, zz + b * 1.6) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for yy, zz in ((cy + 8.4, 14.5), (cy + 10.5, 14.5), (sy - 2.4, 11.5))], M['zinc'], closed=True, smooth=False))
        for yy, zz in ((cy + 8.9, 14.5), (cy + 10.4, 14.5), (cy + 11.6, 13.0)):
            box(M, 'zinc', (3.1, 0.16, 3.5), (sx, yy, zz), 0.02)
        beam('dgrey', (sx, cy + 10.4, 0), (sx, cy + 10.4, 12.9), 0.35, 0.35, 0.02)
    # pipes along the side of the hall
    for k in range(3):
        P.append(C.tube('pp', [(HW + 0.8 + k * 0.7, -6, 0), (HW + 0.8 + k * 0.7, -6, 3.0 + k * 0.6), (HW + 0.8 + k * 0.7, cy - 4, 3.0 + k * 0.6), (17.0, cy - 4 + k * 0.2, 3.0 + k * 0.6)], radius=0.26 - k * 0.04, mat=M['zinc' if k != 1 else 'jgold'], res=3, bevel_res=5, smooth_path=False))
    for yy in (-4, 2, 8):
        beam('dgrey', (HW + 2.8, yy, 0), (HW + 2.8, yy, 4.6), 0.18, 0.18, 0.01)
        beam('dgrey', (HW + 0.2, yy, 2.6), (HW + 2.8, yy, 2.6), 0.16, 0.16, 0.01)
    return bake([p for p in P if p] + ST.build(M)), 'power plant', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.6, -1.0, 0.35), 'zoom': 0.9}


def cooltower():
    """a hyperbolic cooling tower, 46 m, on its ring of raking legs"""
    ST.by.clear()
    M, P = F.Lazy(), []
    r = lambda z: 9.6 * math.sqrt(1 + ((z - 34) / 25.5) ** 2)
    N = 72
    zs = [4.2 + 41.8 * k / 26 for k in range(27)]
    P.append(C.loft('sh', [[(r(z) * math.cos(TAU * j / N), r(z) * math.sin(TAU * j / N), z) for j in range(N)] for z in zs], M['tilt'], uv=0.2))
    P.append(C.loft('in', [[((r(z) - 0.35) * math.cos(TAU * j / N), (r(z) - 0.35) * math.sin(TAU * j / N), z) for j in range(N)] for z in reversed(zs)], M['tiltd'], uv=0.2))
    for z, a in ((46.0, 0.0), (4.2, 0.0)):
        P.append(C.tube('rm', [((r(z) - 0.17) * math.cos(TAU * j / N), (r(z) - 0.17) * math.sin(TAU * j / N), z) for j in range(N)], radius=0.42, mat=M['tilt'], res=1, bevel_res=3, closed=True))
    for j in range(N // 2):                                    # ribs, then the legs in pairs
        a = TAU * j / (N // 2)
        P.append(C.tube('rb', [((r(z) + 0.02) * math.cos(a), (r(z) + 0.02) * math.sin(a), z) for z in zs[::2]], radius=0.07, mat=M['tilt'], res=1, bevel_res=1))
    for j in range(24):
        a = TAU * j / 24
        f = (17.4 * math.cos(a), 17.4 * math.sin(a), 0)
        for e in (-1, 1):
            b = a + e * TAU / 48
            P.append(C.tube('lg', [f, ((r(4.2) - 0.1) * math.cos(b), (r(4.2) - 0.1) * math.sin(b), 4.2)], radius=0.3, mat=M['tilt'], res=1, bevel_res=4))
    P.append(turned(M, 'tiltd', [(17.0, 0), (18.2, 0), (18.2, 0.9), (17.8, 0.9), (17.8, 0.5), (0, 0.5)], (0, 0, 0), segs=64))
    for k in range(9):
        box(M, 'tiltd', (0.3, 30, 1.6), (-14 + k * 3.5, 0, 2.4), 0.0) if abs(-14 + k * 3.5) < 6 else None
    for k in range(6):
        a = TAU * k / 6
        P.append(turned(M, 'navr', [(0, 0.4), (0.16, 0.34), (0.2, 0)], (r(46) * math.cos(a), r(46) * math.sin(a), 46.4), segs=12))
    return bake([p for p in P if p] + ST.build(M)), 'cooling tower', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def substation():
    """the switchyard: two transformers with fins and bushings, steel gantries, insulator strings, busbars"""
    ST.by.clear()
    M, P = F.Lazy(), []

    def ins(x, y, z, h=1.0, n=7, r=0.13):
        pr = [(0, 0)]
        for k in range(n):
            a = h * k / n
            pr += [(r * 0.45, a), (r, a + h / n * 0.35), (r * 0.95, a + h / n * 0.45), (r * 0.45, a + h / n * 0.6)]
        P.append(turned(M, 'porc', pr + [(0, h)], (x, y, z), segs=14))
        P.append(turned(M, 'zinc', [(0, 0), (0.05, 0), (0.05, 0.12), (0, 0.12)], (x, y, z + h), segs=10))
    for s in (-1, 1):
        x = s * 5.2
        box(M, 'tiltd', (4.6, 4.0, 0.3), (x, -2.4, 0.15), 0.03)
        box(M, 'wgrey', (2.6, 1.7, 2.3), (x, -2.4, 1.5), 0.08)
        box(M, 'wgrey', (2.8, 1.9, 0.16), (x, -2.4, 2.7), 0.03)
        for e in (-1, 1):
            for k in range(14):
                box(M, 'wgrey', (0.05, 0.55, 1.6), (x - 1.17 + k * 0.18, -2.4 + e * 1.2, 1.45), 0.01)
        P.append(turned(M, 'wgrey', [(0, -1.0), (0.34, -1.0), (0.38, -0.9), (0.38, 0.9), (0.34, 1.0), (0, 1.0)], (x, -1.7, 3.6), RY(90), 22))
        for k in (-0.8, 0, 0.8):
            ins(x + k, -2.7, 2.78, 1.2)
            ins(x + k, -2.1, 2.78, 0.6, 4, 0.09)
            P.append(C.tube('wr', [(x + k, -2.7, 4.1), (x + k, -1.2, 5.6), (x + k, 1.6, 6.6)], radius=0.02, mat=M['zinc'], res=6, bevel_res=1))
        box(M, 'redb', (0.5, 0.03, 0.5), (x + 0.6, -3.68, 1.5), 0.0) if False else None
    for y in (1.8, 5.6):                                       # gantries: lattice posts and beams
        for x in (-8.5, 0, 8.5):
            for a in (-0.22, 0.22):
                for b in (-0.22, 0.22):
                    beam('zinc', (x + a, y + b, 0), (x + a * 0.6, y + b * 0.6, 8.0), 0.06, 0.06, 0.0)
            for k in range(9):
                z = k * 0.85 + 0.3
                beam('zinc', (x - 0.21, y - 0.21, z), (x + 0.2, y - 0.2, z + 0.8), 0.035, 0.035, 0.0)
                beam('zinc', (x + 0.21, y + 0.21, z), (x - 0.2, y + 0.2, z + 0.8), 0.035, 0.035, 0.0)
        for a in (-0.18, 0.18):
            for z in (7.4, 7.8):
                beam('zinc', (-8.5, y + a, z), (8.5, y + a, z), 0.06, 0.06, 0.0)
        for k in range(28):
            x = -8.4 + k * 0.6
            beam('zinc', (x, y - 0.18, 7.4), (x + 0.6, y - 0.18, 7.8), 0.03, 0.03, 0.0)
        for x in (-6, -5.2, -4.4, 4.4, 5.2, 6):
            P.append(at(C.lathe('st', [(0, 0), *[q for k in range(8) for q in ((0.03, k * 0.14), (0.11, k * 0.14 + 0.05), (0.03, k * 0.14 + 0.08))], (0, 1.14)], segs=12, mat=M['porc']), (x, y, 7.35), RX(180)))
    for k, z in enumerate((4.6, 4.6, 4.6)):
        y = 3.0 + k * 0.7
        P.append(pipe(M, 'lip', [(-8, y, z), (8, y, z)], 0.05))
        for x in (-7, 0, 7):
            beam('zinc', (x, y, 0), (x, y, 3.5), 0.1, 0.1, 0.0)
            ins(x, y, 3.5, 1.0, 6)
    for x in (-2.0, 2.0):
        box(M, 'wgrey', (1.0, 0.7, 1.9), (x, -4.0, 1.0), 0.04)
        box(M, 'jgold', (0.3, 0.02, 0.3), (x, -4.36, 1.5), 0.0)
    return bake([p for p in P if p] + ST.build(M)), 'substation', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def dockhall():
    """the Dockworkers' Hall: two storeys of brick with a corner bar, The Anchor, a neon anchor and a wall painted with a ship"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, HD, H = 14.0, 8.0, 8.6
    for face, (L, fr) in {'s': (28, ((0, -HD, 0), 0)), 'n': (28, ((0, HD, 0), 180)), 'w': (16, ((-HW, 0, 0), -90)), 'e': (16, ((HW, 0, 0), 90))}.items():
        w = Wall(M, P, L, fr, 120 + ord(face))
        up = [(-L / 2 + 1.9 + k * (L - 3.8) / (n - 1), 1.3, 5.2, 7.3) for n in ((8 if L > 20 else 4),) for k in range(n)]
        if face == 's':
            low = [(-10.4, 4.6, 0.9, 3.5), (-1.2, 2.2, 0.9, 3.5), (6.9, 2.2, 0.9, 3.5), (10.9, 2.2, 0.9, 3.5)]
            door = [(-5.6, 2.2, 0, 3.4), (3.2, 2.6, 0, 3.4)]
        elif face == 'w':
            low, door = [(3.4, 4.6, 0.9, 3.5), (-3.4, 2.2, 0.9, 3.5)], []
        elif face == 'e':
            low, door, up = [], [], []
        else:
            low, door = [(-10, 1.3, 1.4, 3.2), (-4, 1.3, 1.4, 3.2), (8, 1.3, 1.4, 3.2)], [(2, 1.4, 0, 2.7)]
        ops = up + low + door
        w.courses(0, 0.7, 2, 'tiltd', door, 0.5, 0.05, 0.02, 1.4, 0.01)
        skin(w, BR, 0.7, H, ops)
        for o in up:
            w.window(o, w.r.random() < 0.6)
            soldier(w, o[0], o[1], o[3], ('b1', 'b2'), key='tilt')
        for o in low:
            w.window(o, True) if o[1] < 3 else sash(w, o, 5, 3, 1.0, vent=False)
            soldier(w, o[0], o[1], o[3], ('b1', 'b2'), key='tilt')
            if o[1] > 3:
                sill(w, o[0], o[1], o[2], 'tilt')
        n = round(L / 0.42)
        for k in range(n):
            w.b('b2' if k % 2 else 'b1', (0.2, 0.09, 0.2), (-L / 2 + (k + 0.5) * L / n, -0.045, H - 0.35), 0.006)
        w.b('tilt', (L + 0.3, 0.66, 0.2), (0, 0.15, H + 0.06), 0.03)
        w.b('tilt', (L, 0.12, 0.2), (0, -0.04, 4.5), 0.02)
        if face == 'n':
            w.b('redb', (1.3, 0.06, 2.6), (2, 0.15, 1.32), 0.01)
    y = -HD
    corners(M, P, HW, HD, ((0, 0.7, 'tiltd'), (0.7, H, BR), (H - 0.04, H + 0.15, 'tilt')))
    doors(M, P, -5.6, y, 0.05, 2.1, 2.45, 'redb')
    doors(M, P, 3.2, y, 0.05, 2.5, 2.45, 'bronze')
    # the bar's front: a painted fascia, an awning-less neon, lamps
    P.append(box(M, 'jnavy', (9.6, 0.2, 0.85), (-8.6, y - 0.12, 4.05), 0.03))
    P.append(letters('THE ANCHOR', 0.62, M['goldlit'], (-8.6, y - 0.25, 4.03), depth=0.03, bevel=0.006, spacing=1.1))
    ax, az = -13.0, 6.2
    A_ = lambda pts, m='pinkneon': P.append(C.tube('ne', [(ax + a, y - 0.55, az + b) for a, b in pts], radius=0.045, mat=M[m], res=5, bevel_res=3))
    P.append(box(M, 'dgrey', (0.1, 0.6, 0.1), (ax, y - 0.28, az + 1.0), 0.0))
    P.append(C.softbox('bk', (2.2, 0.1, 2.9), radius=0.05, step=0.5, mat=M['dark'], loc=(ax, y - 0.47, az)))
    A_([(0, 0.85), (0, -1.05)], 'blueglobe')
    A_([(-0.45, 0.55), (0.45, 0.55)], 'blueglobe')
    A_([(-0.8, -0.35), (-0.62, -0.85), (0, -1.1), (0.62, -0.85), (0.8, -0.35)], 'blueglobe')
    A_([(0.17 * math.cos(q), 1.03 + 0.17 * math.sin(q)) for q in [TAU * k / 14 for k in range(15)]], 'blueglobe')
    P.append(box(M, 'tilt', (7.0, 0.16, 1.0), (6.9 - 1.0, y - 0.1, 4.1), 0.03) if False else None)
    P.append(letters("DOCKWORKERS' HALL", 0.6, M['bronze'], (6.4, y - 0.08, 4.05), depth=0.04, bevel=0.008, spacing=1.08))
    P.append(letters('LOCAL 214', 0.42, M['bronze'], (3.2, y - 0.08, 7.75) if False else (10.6, y - 0.08, 7.75), depth=0.03, bevel=0.006, spacing=1.15) if False else None)
    # the painted end wall: sea, ship, sun, sky, the words
    x = HW + 0.02
    pq = lambda m, pts, d=0.0: P.append(C.mesh_obj('mu', [(x + d, a, b) for a, b in pts], [tuple(range(len(pts)))], M[m]))
    pq('cream', [(-7.4, 1.0), (7.4, 1.0), (7.4, 8.0), (-7.4, 8.0)])
    pq('teal', [(-7.4, 1.0), (7.4, 1.0), *[(7.4 - 14.8 * k / 40, 2.7 + 0.16 * math.sin(k * 0.9)) for k in range(41)]], 0.004)
    pq('jnavy', [(-7.4, 1.0), (7.4, 1.0), *[(7.4 - 14.8 * k / 40, 1.9 + 0.14 * math.sin(k * 1.1 + 1)) for k in range(41)]], 0.012)
    pq('orange', [(2.6 + 1.7 * math.cos(TAU * k / 40), 5.2 + 1.7 * math.sin(TAU * k / 40)) for k in range(40)], 0.006)
    pq('redb', [(-5.6, 2.55), (3.6, 2.55), (5.0, 4.1), (3.4, 4.1), (3.2, 3.7), (-6.0, 3.7)], 0.01)
    pq('cprint', [(-5.4, 3.7), (-3.2, 3.7), (-3.2, 6.2), (-5.4, 6.2)], 0.01)
    for i in range(5):
        for j in range(2 + (i * 7) % 2):
            pq(('jnavy', 'mustard' if False else 'yellow', 'teal', 'redb', 'jgold')[(i + j * 2) % 5], [(-2.7 + i * 1.12, 3.74 + j * 0.62), (-1.66 + i * 1.12, 3.74 + j * 0.62), (-1.66 + i * 1.12, 4.32 + j * 0.62), (-2.7 + i * 1.12, 4.32 + j * 0.62)], 0.014)
    P.append(at(print_(M, 'BUILT BY HANDS', 0.92, (0, 0, 0), m='jnavy', spacing=1.1), (x + 0.016, 0, 7.3), RZ(90)))
    # roof
    P.append(box(M, 'roof', (2 * HW - 0.6, 2 * HD - 0.6, 0.2), (0, 0, H - 0.3), 0.0, uv=0.2))
    acunit(M, P, -4, 2, H - 0.2)
    acunit(M, P, 5, 2, H - 0.2)
    P.append(turned(M, 'zinc', [(0, 1.5), (0.32, 1.45), (0.3, 1.2), (0.2, 1.15), (0.2, 0)], (-9, 3, H - 0.2), segs=18))
    for lx in (-11.6, -8.6, -5.6, 3.2):
        P.append(pipe(M, 'dgrey', [(lx, y - 0.1, 4.75), (lx, y - 0.6, 5.0), (lx, y - 0.72, 4.8)], 0.025, True))
        P.append(turned(M, 'dgrey', [(0.04, 0.22), (0.08, 0.18), (0.25, 0.0), (0.23, 0.0), (0.05, 0.14)], (lx, y - 0.72, 4.6), segs=18))
        P.append(turned(M, 'lightbox', [(0, 0.0), (0.09, 0.02), (0.07, 0.09), (0, 0.11)], (lx, y - 0.72, 4.6), segs=12))
    flag(M, P, 13.0, y - 2.4, 9.0)
    return bake([p for p in P if p] + ST.build(M)), "dockworkers' hall and The Anchor bar", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.5, -1.0, 0.35), 'zoom': 0.9}


def portgate():
    """the terminal's truck gate: a curved steel canopy on four columns over four lanes, glazed booths, arms, lane lights. Trucks pass along Y"""
    ST.by.clear()
    M, P = F.Lazy(), []
    f = lambda x: 6.4 + 0.9 * math.cos(x / 13 * math.pi / 2)
    xs = [-13 + 26 * k / 36 for k in range(37)]
    for y0, y1, dz, m in ((-3.6, 3.6, 0, 'clad'), (3.6, -3.6, -0.35, 'steelw')):
        P.append(C.loft('cn', [[(x, y, f(x) + dz) for x in xs] for y in (y0, y1)], M[m], closed=False))
    for y in (-3.6, 3.6):
        o = C.loft('fs', [[(x, y, f(x) + 0.16) for x in xs], [(x, y, f(x) - 0.62) for x in xs]][::(1 if y > 0 else -1)], M['crane'], closed=False)
        P.append(o)
        P.append(C.tube('gt', [(x, y, f(x) + 0.16) for x in xs], radius=0.05, mat=M['jgold'], res=1, bevel_res=2))
    for x in (-10.5, -3.5, 3.5, 10.5):
        for y in (-2.2, 2.2):
            P.append(turned(M, 'crane', [(0, 0), (0.34, 0), (0.34, 0.1), (0.2, 0.16), (0.16, 0.3), (0.16, f(x) - 0.5), (0, f(x) - 0.5)], (x, y, 0.15), segs=22))
            P.append(pipe(M, 'crane', [(x, y, 4.8), (x - 1.6, y, f(x - 1.6) - 0.4)], 0.08))
            P.append(pipe(M, 'crane', [(x, y, 4.8), (x + 1.6, y, f(x + 1.6) - 0.4)], 0.08))
    P.append(letters('PORT OF EMPIRE CITY', 1.15, M['goldlit'], (0, -3.75, 7.95), depth=0.06, bevel=0.012, spacing=1.12))
    P.append(at(letters('SAFE HOME', 0.9, M['goldlit'], (0, 0, 0), depth=0.06, bevel=0.012, spacing=1.12), (0, 3.75, 7.9), RZ(180)))
    for x in (-10.5, -3.5, 3.5, 10.5):                          # islands with a booth on the middle two, a kiosk on the outer ones
        P.append(C.loft('is', [[(x + a * k, b * k2, z) for a, b in [(0.75 * math.copysign(1, math.cos(q)) * abs(math.cos(q)) ** 0.5, 5.4 * math.sin(q)) for q in [TAU * j / 28 for j in range(28)]]] for z, k, k2 in ((0, 1, 1), (0.13, 1, 1), (0.16, 0.97, 0.99), (0.16, 0.01, 0.01))], M['tilt'], smooth=False))
        for y in (-5.0, 5.0):
            P.append(turned(M, 'yell', [(0, 0), (0.13, 0), (0.13, 1.0), (0.09, 1.07), (0, 1.09)], (x, y, 0.15), segs=18))
        if abs(x) < 5:
            box(M, 'crane', (1.2, 2.6, 1.0), (x, 0, 0.66), 0.03)
            for a in (-0.56, 0.56):
                for b in (-1.26, 0, 1.26):
                    beam('crane', (x + a, b, 1.1), (x + a, b, 2.6), 0.07, 0.07, 0.01)
                P.append(quad(M, 'clear', [(x + a * 1.03, -1.24, 1.16), (x + a * 1.03, 1.24, 1.16), (x + a * 1.03, 1.24, 2.5), (x + a * 1.03, -1.24, 2.5)][::(1 if a > 0 else -1)]))
            for b in (-1.29, 1.29):
                P.append(quad(M, 'clear', [(x - 0.55, b, 1.16), (x + 0.55, b, 1.16), (x + 0.55, b, 2.5), (x - 0.55, b, 2.5)][::(1 if b < 0 else -1)]))
            box(M, 'jgold', (1.7, 3.2, 0.14), (x, 0, 2.66), 0.04)
            box(M, 'dgrey', (0.9, 0.5, 0.05), (x, 0.4, 1.2), 0.01)
            box(M, 'winglow', (0.5, 0.04, 0.32), (x, 0.55, 1.45), 0.01)
        else:
            box(M, 'crane', (0.5, 0.5, 1.5), (x, 0, 0.9), 0.05)
            box(M, 'winglow', (0.03, 0.3, 0.24), (x + (0.26 if x < 0 else -0.26), 0, 1.4), 0.0)
    for k, x in enumerate((-7, 0, 7)):
        for y, s in ((-3.62, -1), (3.62, 1)):
            box(M, 'dark', (1.1, 0.16, 0.55), (x, y + s * 0.06, 6.15), 0.04)
            for e in (-0.27, 0.27):
                P.append(turned(M, 'redglow' if (e > 0) == (k == 1) else 'navg', [(0, 0.03), (0.17, 0.02), (0.18, 0)], (x + e, y + s * 0.15, 6.15), RX(-90 * s), 20))
        for e in (-1.6, 1.6):
            box(M, 'lightbox', (1.4, 0.3, 0.06), (x + e, 0, f(x + e) - 0.42), 0.02)
    # the arms, up on two lanes
    for x, up in ((-10.0, 78), (-3.0, 0), (4.0, 78)):
        box(M, 'yell', (0.36, 0.36, 1.0), (x, 2.9, 0.65), 0.05)
        T = Matrix.Translation((x, 2.7, 1.05)) @ RY(-up)
        for k in range(8):
            ST.add('redb' if k % 2 else 'cprint', (0.72, 0.05, 0.11), (0.36 + k * 0.72, 0, 0), 0.01, T, 0.5)
    return bake([p for p in P if p] + ST.build(M)), 'port gate', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.4, -1.0, 0.3), 'zoom': 0.9}


def watertower():
    """a riveted steel tank on six braced legs, a conical roof, the city's name round it"""
    ST.by.clear()
    M, P = F.Lazy(), []
    N, R0, R1, H = 6, 5.2, 3.5, 21.0
    leg = lambda j, z: ((R0 + (R1 - R0) * z / H) * math.cos(TAU * j / N), (R0 + (R1 - R0) * z / H) * math.sin(TAU * j / N), z)
    for j in range(N):
        P.append(C.tube('lg', [leg(j, 0), leg(j, H)], radius=0.2, mat=M['cranew'], res=1, bevel_res=4))
        P.append(turned(M, 'tiltd', [(0, 0), (0.7, 0), (0.6, 0.5), (0, 0.5)], (*leg(j, 0)[:2], 0), segs=8))
        for z in (7, 14):
            beam('cranew', leg(j, z), leg(j + 1, z), 0.16, 0.16, 0.01)
        for a, b in ((0.5, 7), (7, 14), (14, 20.6)):
            P.append(pipe(M, 'cranew', [leg(j, a), leg(j + 1, b)], 0.03))
            P.append(pipe(M, 'cranew', [leg(j + 1, a), leg(j, b)], 0.03))
    P.append(turned(M, 'cranew', [(0, 19.6), (1.2, 19.8), (3.0, 20.7), (4.1, 22.0), (4.5, 23.2), (4.5, 28.4), (4.75, 28.5), (4.7, 28.62), (0.4, 31.4), (0.4, 31.8), (0.2, 32.0), (0, 32.3)], segs=56))
    P.append(turned(M, 'cranew', [(0.3, 0), (0.3, 20)], segs=18))
    for z in (23.3, 25.0, 26.7, 28.3):
        P.append(C.tube('rv', [(4.52 * math.cos(TAU * j / 48), 4.52 * math.sin(TAU * j / 48), z) for j in range(48)], radius=0.05, mat=M['cranew'], res=1, bevel_res=1, closed=True))
    P.append(C.loft('wk', [[(k * math.cos(TAU * j / 40), k * math.sin(TAU * j / 40), 22.6) for j in range(40)] for k in (4.3, 5.4)], M['grate']))
    P.append(C.loft('wl', [[(k * math.cos(TAU * j / 40), k * math.sin(TAU * j / 40), 22.52) for j in range(40)] for k in (5.4, 4.3)], M['grate']))
    for h in (0.5, 1.05):
        P.append(C.tube('wr', [(5.35 * math.cos(TAU * j / 40), 5.35 * math.sin(TAU * j / 40), 22.6 + h) for j in range(40)], radius=0.03, mat=M['cranew'], res=1, bevel_res=1, closed=True))
    for j in range(20):
        a = TAU * j / 20
        beam('cranew', (5.35 * math.cos(a), 5.35 * math.sin(a), 22.6), (5.35 * math.cos(a), 5.35 * math.sin(a), 23.65), 0.04, 0.04, 0.0)
    for off in (0, 180):                                       # the name wraps the tank letter by letter
        t = 'EMPIRE CITY'
        for i, ch in enumerate(t):
            if ch != ' ':
                a = off + (i - (len(t) - 1) / 2) * 14.0
                q = math.radians(a - 90)
                P.append(at(print_(M, ch, 1.7, (0, 0, 0), m='jnavy'), (4.56 * math.cos(q), 4.56 * math.sin(q), 25.85), RZ(a)))
    ladder(M, P, 5.5, 0, 0.5, 22.6, 'cranew', ax='y')
    P.append(turned(M, 'navr', [(0, 0.4), (0.12, 0.34), (0.16, 0)], (0, 0, 32.2), segs=12))
    return bake([p for p in P if p] + ST.build(M)), 'water tower', {'origin': (0, 0, 0)}, {'_keep_origin': True}


# ---------------------------------------------------------------- the scrapyard
def scrap(seed, R, H, n):
    def f():
        ST.by.clear()
        M, P = F.Lazy(), []
        r = random.Random(seed)
        N = 30
        ph = [r.random() * TAU for _ in range(5)]
        rad = lambda a, k: R * k * (1 + 0.12 * math.sin(3 * a + ph[0]) + 0.08 * math.sin(7 * a + ph[1]))
        hh = lambda k: H * (1 - k ** 1.5)
        rings = [[(rad(TAU * j / N, k) * math.cos(TAU * j / N), rad(TAU * j / N, k) * math.sin(TAU * j / N), max(0, hh(k) * (0.8 + 0.2 * r.random()))) for j in range(N)] for k in (1.0, 0.85, 0.7, 0.52, 0.34, 0.15, 0.02)]
        P.append(C.loft('hp', rings, M['rust'], smooth=False))
        mats = ['rust', 'rust', 'cast', 'zinc', 'scrapa', 'scrapb', 'scrapc', 'scrapd', 'wgrey']
        for i in range(n):
            a, k = r.random() * TAU, math.sqrt(r.random()) * 0.98
            z = max(0.05, hh(k) * 0.92)
            loc = Vector((rad(a, k) * math.cos(a), rad(a, k) * math.sin(a), z))
            rot = RZ(r.random() * 360) @ RX(r.uniform(-50, 50)) @ RY(r.uniform(-50, 50))
            m, kind = r.choice(mats), r.random()
            if kind < 0.6:                                     # a buckled sheet
                w, h = r.uniform(0.5, 1.7), r.uniform(0.4, 1.2)
                q, s1, s2 = r.random() * 6, r.uniform(0.08, 0.3), r.uniform(1.5, 4)
                o = C.loft('sh', [[(w * (u / 5 - 0.5), h * (v / 4 - 0.5), s1 * math.sin(u * s2 / 2 + q) * math.cos(v * 1.1 + q)) for u in range(6)] for v in range(5)], M[m], closed=False)
                C.solidify(o, 0.015)
                P.append(at(o, loc, rot))
            elif kind < 0.76:
                ST.add(m, (r.uniform(1.2, 3.4), 0.16, 0.16), (0, 0, 0), 0.02, Matrix.Translation(loc) @ rot, 0.8)
            elif kind < 0.86:
                L_, rr = r.uniform(0.8, 2.6), r.uniform(0.06, 0.2)
                P.append(at(C.lathe('pi', [(rr * 0.8, 0), (rr, 0), (rr, L_), (rr * 0.8, L_), (rr * 0.8, 0)], segs=14, mat=M[m]), loc, rot))
            elif kind < 0.95:
                P.append(at(C.lathe('wh', [(0.15, -0.09), (0.3, -0.1), (0.34, 0), (0.3, 0.1), (0.15, 0.09), (0.15, -0.09)], segs=20, mat=M['oldrub' if r.random() < 0.6 else 'zinc']), loc, rot))
            else:
                P.append(at(C.softbox('ap', (0.65, 0.65, 0.9), radius=0.05, step=0.15, mat=M['scrapb'], deform=None), loc, rot))
        return bake([p for p in P if p] + ST.build(M)), 'scrap heap', {'origin': (0, 0, 0)}, {'_keep_origin': True}
    return f


def bales():
    """crushed cars stacked three high"""
    ST.by.clear()
    M, P = F.Lazy(), []
    r = random.Random(12)
    for i in range(3):
        for j in range(3 if i != 2 else 2):
            c = Vector((-2.4 + i * 2.35 + r.uniform(-.1, .1), r.uniform(-.15, .15), 0.42 + j * 0.83))
            m = r.choice(['scrapa', 'scrapb', 'scrapc', 'scrapd', 'wgrey'])
            ph = [r.random() * 6 for _ in range(4)]

            tri = lambda t: abs((t / 2) % 2 - 1) - 0.5

            def crush(co):
                x, y, z = co                                   # sharp folds, the roof caved in, a torn waist
                d = 0.17 * tri(x * 5.1 + y * 1.3 + ph[0]) + 0.12 * tri(y * 6.3 - x * 2.2 + ph[1]) + 0.07 * tri(y * 13 + z * 9 + ph[2])
                e = 0.16 * tri(y * 4.4 + z * 11 + ph[3])
                return (x + (e if abs(x) > 0.8 else 0.3 * e), y + (0.8 * d if abs(y) > 1.8 else 0.2 * d), z + (d - (0.1 if abs(y) < 1.0 else 0)) * (1 if z > 0 else 0.6))
            T = Matrix.Translation(c) @ RZ(r.uniform(-5, 5))
            o = C.softbox('cr', (2.0, 4.2, 0.8), radius=0.02, step=0.12, mat=M[m])
            for v in o.data.vertices:
                v.co = Vector(crush(v.co))
            for f in o.data.polygons:
                f.use_smooth = False
            o.matrix_basis = T
            P.append(o)
            for s in (-1, 1):
                for e in (-1.3, 1.25):
                    P.append(at(C.lathe('wh', [(0, -0.06), (0.16, -0.06), (0.18, -0.1), (0.29, -0.09), (0.32, 0), (0.29, 0.09), (0.18, 0.1), (0, 0.04)], segs=20, mat=M['oldrub']), c + Vector((s * 1.0, e, -0.1)), RY(90 + r.uniform(-12, 12))))
                for g in (-0.55, 0.45):                          # flattened windows and door seams
                    ST.add('jglass', (0.14, 0.8, 0.12), (0, 0, 0), 0.02, T @ Matrix.Translation((s * 1.0, g, 0.17)) @ RX(r.uniform(-7, 7)), 0.5)
                    ST.add('black', (0.16, 0.025, 0.55), (0, 0, 0), 0.0, T @ Matrix.Translation((s * 0.99, g - 0.5, -0.05)) @ RX(r.uniform(-14, 14)), 0.5)
                ST.add('lightbox', (0.3, 0.14, 0.13), (0, 0, 0), 0.03, T @ Matrix.Translation((s * 0.72, -2.08, 0.05)), 0.5)
                ST.add('zinc', (1.5, 0.06, 0.12), (0, 0, 0), 0.03, T @ Matrix.Translation((0, s * 2.12, -0.12)) @ RY(r.uniform(-9, 9)), 0.5)
    return bake([p for p in P if p] + ST.build(M)), 'crushed cars', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def grapple():
    """a tracked material handler with an orange-peel grab. The arm reaches to -Y"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for s in (-1, 1):
        tr = [(y, z) for y, z in [(-1.9, 0.45), (-1.75, 0.12), (-1.4, 0.0), (1.4, 0.0), (1.75, 0.12), (1.9, 0.45), (1.75, 0.8), (1.4, 0.92), (-1.4, 0.92), (-1.75, 0.8)]]
        P.append(C.loft('tr', [[(s * 1.35 + e, y, z) for y, z in tr] for e in ((-0.28, 0.28))], M['oldrub'], cap_start=True, cap_end=True, smooth=False))
        for k in range(15):
            box(M, 'cast', (0.6, 0.07, 0.05), (s * 1.35, -1.4 + k * 0.2, 0.93), 0.01)
            box(M, 'cast', (0.6, 0.07, 0.05), (s * 1.35, -1.4 + k * 0.2, 0.01), 0.01)
        for k in range(5):
            P.append(turned(M, 'cast', [(0, 0.02), (0.2, 0.02), (0.22, 0), (0.22, -0.05)], (s * 1.64, -1.3 + k * 0.65, 0.4), RY(90 * s), 16))
    P.append(turned(M, 'cast', [(0, 0), (0.8, 0), (0.8, 0.3), (0, 0.3)], (0, 0, 0.9), segs=26))
    P.append(C.softbox('bd', (2.7, 3.9, 1.15), radius=0.14, step=0.25, mat=M['yell'], loc=(0, 0.9, 1.8)))
    P.append(C.softbox('cw', (2.7, 0.8, 1.35), radius=0.25, step=0.2, mat=M['dgrey'], loc=(0, 2.75, 1.85)))
    beam('dgrey', (-0.85, -0.3, 1.8), (-0.85, -0.3, 3.1), 0.5, 0.5, 0.04)
    P.append(C.softbox('cb', (1.05, 1.5, 0.12), radius=0.05, step=0.2, mat=M['yell'], loc=(-0.85, -0.5, 4.85)))
    P.append(C.softbox('cf', (1.05, 1.5, 0.3), radius=0.05, step=0.2, mat=M['yell'], loc=(-0.85, -0.5, 3.2)))
    for a in (-1.33, -0.37):
        for b in (-1.2, 0.2):
            beam('dgrey', (a, b, 3.2), (a, b, 4.85), 0.06, 0.06, 0.0)
        P.append(C.softbox('cg', (0.03, 1.36, 1.4), radius=0.01, step=0.3, mat=M['jglass'], loc=(a, -0.5, 4.05)))
    P.append(C.softbox('cg', (0.9, 0.03, 1.4), radius=0.01, step=0.3, mat=M['jglass'], loc=(-0.85, -1.22, 4.05)))
    a, b, c, d = Vector((0.35, 0.2, 2.3)), Vector((0.35, -2.6, 8.2)), Vector((0.35, -8.2, 7.2)), Vector((0.35, -8.5, 4.3))
    beam('yell', a, b, 0.5, 0.7, 0.05)
    beam('yell', b + Vector((0, 0.5, 0.1)), c, 0.42, 0.5, 0.04)
    for e in (-0.38, 0.38):
        P.append(C.tube('rm', [(0.35 + e, -0.9, 2.2), (0.35 + e, -1.7, 5.6)], radius=0.11, mat=M['yell'], res=1, bevel_res=4))
        P.append(C.tube('rn', [(0.35 + e, -1.7, 5.6), (0.35 + e, -1.95, 6.6)], radius=0.06, mat=M['lip'], res=1, bevel_res=4))
    P.append(C.tube('ro', [(0.35, -1.9, 7.9), (0.35, -4.6, 8.4)], radius=0.1, mat=M['yell'], res=1, bevel_res=4))
    beam('cast', c, d, 0.14, 0.14, 0.01)
    P.append(turned(M, 'yell', [(0, 0), (0.34, 0), (0.42, -0.3), (0.3, -0.5), (0, -0.5)], d, segs=20))
    for k in range(5):
        q = TAU * k / 5
        pts = [(0.35, -0.35), (0.95, -0.75), (1.0, -1.4), (0.6, -2.0), (0.12, -2.3)]
        W = (0.2, 0.34, 0.4, 0.28, 0.03)
        T = Matrix.Translation(d) @ RZ(math.degrees(q))
        o = C.loft('tn', [[tuple(T @ Vector((x, e * w, z))) for e in (-1, 0, 1)] for (x, z), w in zip(pts, W)], M['rust'], closed=False)
        C.solidify(o, 0.06)
        P.append(o)
    P.append(turned(M, 'amber', [(0, 0.2), (0.08, 0.17), (0.1, 0)], (0.8, 2.0, 2.4), segs=12))
    return bake([p for p in P if p] + ST.build(M)), 'scrap handler', {'origin': (0, 0, 0)}, {'_keep_origin': True}


if __name__ == '__main__':
    C.run({'rtrack': track, 'loco': loco, 'boxcar': boxcar, 'hopper': hopper, 'tankcar': tankcar, 'bufferstop': bufferstop, 'factory': factory, 'warehouse': warehouse,
           'powerplant': powerplant, 'cooltower': cooltower, 'substation': substation, 'dockhall': dockhall, 'portgate': portgate, 'watertower': watertower,
           'scrap_a': scrap(5, 5.5, 4.2, 330), 'scrap_b': scrap(9, 3.6, 2.6, 180), 'bales': bales, 'grapple': grapple, 'xsignal': xsignal, 'xarm': xarm, 'xlamp': xlamp})

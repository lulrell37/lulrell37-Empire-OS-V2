"""Dion's mansion (src/dionIn.js furnishes it): the pieces only his house has. Fronts face -Y; metres; real construction.
    .tools/blender.sh -b -t 3 --python tools/interiors/dion.py -- all | dn_bed3 dn_butler …
Bedrooms: dn_bed3 (he sleeps there with both his wives) dn_bed_dino   House: dn_butler dn_chand dn_dtable dn_sofa dn_ctable dn_pool dn_rug
Music: dn_records dn_jerseys dn_console dn_mic dn_acoustic   Gym: dn_tread dn_rack dn_bike   Spa: dn_tub dn_sauna dn_massage
Elisa's studio: dn_cut dn_bolts dn_sew   Roof: dn_bar   Rest: dn_laundry dn_arcade
"""
import os, sys, math, random
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import university3 as W3
import university2 as V
import university as U
import bedroom as BR
from university2 import (D, C, Lz, rb, monitor, keyboard, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, tube, loft, pbr, soft, move, plate, rod, S_SERIF)

fab = lambda n, c, r=0.95, nr=0.8: (lambda: pbr('dn_' + n, asset='Fabric026', tint=c, mix=0.92, rough=r, normal=nr, size=512))
D.MAKE.update({
    'boucle': lambda: pbr('dn_boucle', asset='Fabric061', tint=(0.80, 0.75, 0.66), mix=0.9, rough=0.98, normal=1.1, size=1024, sheen=0.4),
    'char': fab('charcoal', (0.055, 0.056, 0.062)), 'velvet': fab('velvet', (0.03, 0.055, 0.16), 0.75, 0.5), 'wine': fab('wine', (0.16, 0.012, 0.03), 0.8, 0.5), 'linen': fab('linen', (0.70, 0.64, 0.54)),
    'blackm': lambda: pbr('dn_blackmarble', asset='Marble012', tint=(0.030, 0.030, 0.034), mix=0.72, rough=0.1, normal=0.05, size=1024),
    'whitem': lambda: pbr('dn_whitemarble', asset='Marble012', tint=(0.80, 0.78, 0.74), mix=0.45, rough=0.12, normal=0.05, size=1024),
    'walnut': lambda: pbr('dn_walnut', asset='Wood051', tint=(0.17, 0.085, 0.042), mix=0.55, rough=0.35, normal=0.4, size=1024),
    'cedar': lambda: pbr('dn_cedar', asset='Wood066', tint=(0.52, 0.27, 0.13), mix=0.55, rough=0.6, normal=0.5, size=1024),
    'brassb': lambda: pbr('dn_brass', asset='Metal049A', tint=(0.80, 0.58, 0.26), rough=0.24, metal=1.0, normal=0.15, size=512),
    'gunm': lambda: pbr('dn_gunmetal', asset='Metal049A', tint=(0.10, 0.10, 0.115), rough=0.34, metal=0.9, normal=0.2, size=512),
    'lacq': lambda: flat('dn_blacklacquer', (0.012, 0.012, 0.014), 0.08, coat=1.0), 'pearl': lambda: flat('dn_pearl', (0.86, 0.85, 0.82), 0.14, coat=1.0),
    'blackl': lambda: pbr('dn_blackleather', asset='Leather026', tint=(0.022, 0.022, 0.024), mix=0.9, rough=0.42, normal=0.5, size=512),
    'tanl': lambda: pbr('dn_tanleather', asset='Leather026', tint=(0.36, 0.17, 0.07), mix=0.85, rough=0.45, normal=0.5, size=512),
    'felt': fab('baize', (0.012, 0.10, 0.085), 0.95, 0.4), 'orangeb': lambda: pbr('dn_ballorange', asset='Leather026', tint=(0.62, 0.20, 0.045), mix=0.92, rough=0.65, normal=0.9, size=512),
    'platin': lambda: flat('dn_platinum', (0.86, 0.86, 0.88), 0.16, metal=1.0), 'golddisc': lambda: flat('dn_golddisc', (0.95, 0.68, 0.26), 0.17, metal=1.0),
    'eye': lambda: glow('dn_eye', (0.35, 0.85, 1.0), (0.3, 0.8, 1.0), 2.6), 'warml': lambda: glow('dn_warm', (1.0, 0.80, 0.52), (1.0, 0.72, 0.42), 2.0), 'vu': lambda: glow('dn_vu', (0.2, 1.0, 0.45), (0.15, 0.9, 0.4), 1.5),
    'crys': lambda: flat('dn_crystal', (0.93, 0.95, 0.97), 0.03, alpha=0.38, coat=0.8), 'clear': lambda: flat('dn_glass', (0.80, 0.90, 0.92), 0.04, alpha=0.06), 'smoke': lambda: flat('dn_smokedglass', (0.03, 0.032, 0.036), 0.05, alpha=0.62),
    'tubw': lambda: flat('dn_tubwater', (0.10, 0.52, 0.62), 0.03, alpha=0.62), 'foamw': lambda: flat('dn_bubbles', (0.9, 0.97, 1.0), 0.5, alpha=0.5), 'foam': fab('foam', (0.032, 0.032, 0.036), 1.0, 0.6),
    'amberg': lambda: flat('dn_amberbottle', (0.42, 0.15, 0.02), 0.06, alpha=0.8), 'greeng': lambda: flat('dn_greenbottle', (0.02, 0.13, 0.05), 0.06, alpha=0.85), 'blueg': lambda: flat('dn_bluebottle', (0.03, 0.13, 0.42), 0.06, alpha=0.8), 'clearb': lambda: flat('dn_clearbottle', (0.82, 0.88, 0.9), 0.05, alpha=0.42),
    'silk1': fab('silkrose', (0.62, 0.12, 0.17), 0.4, 0.2), 'silk2': fab('silkteal', (0.02, 0.24, 0.26), 0.4, 0.2), 'silk3': fab('silkgold', (0.66, 0.42, 0.10), 0.4, 0.2), 'silk4': fab('silkivory', (0.82, 0.77, 0.68), 0.45, 0.2), 'silk5': fab('silkviolet', (0.16, 0.05, 0.28), 0.4, 0.2),
    'scr2': lambda: glow('dn_screen', (0.04, 0.12, 0.20), (0.05, 0.22, 0.40), 0.9), 'wave': lambda: glow('dn_wave', (0.95, 0.55, 0.12), (1.0, 0.5, 0.1), 1.5), 'pinkn': lambda: glow('dn_neonpink', (1.0, 0.12, 0.45), (1.0, 0.1, 0.4), 2.2),
})
ball = lambda M, m, r, loc, n=24: turned(M, m, [(0, -r)] + [(r * math.cos(a), r * math.sin(a)) for a in [math.pi * (k / 10 - 0.5) for k in range(1, 10)]] + [(0, r)], loc, None, n)
cylx = lambda M, m, r, l, loc, n=24, b=0.004: at(turned(M, m, [(0, -l / 2), (r - b, -l / 2), (r, -l / 2 + b), (r, l / 2 - b), (r - b, l / 2), (0, l / 2)], (0, 0, 0), RY(90), n), loc)
cyly = lambda M, m, r, l, loc, n=24, b=0.004: at(turned(M, m, [(0, -l / 2), (r - b, -l / 2), (r, -l / 2 + b), (r, l / 2 - b), (r - b, l / 2), (0, l / 2)], (0, 0, 0), RX(90), n), loc)


_plate = plate


def plate(M, m, outer, holes=(), t=0.02, bev=0.004):
    """corners are sharp unless a point carries a third number"""
    return _plate(M, m, [p[:2] if len(p) > 2 else (*p, 1) for p in outer], holes, t, bev)


# =============================================================================== bedrooms
def b_bed3():
    return BR.bed('dn_bed3', 3.25, 2.12, ('Fabric030', (0.075, 0.078, 0.09)), ('Fabric045', (0.80, 0.77, 0.71)), 'Fabric061', 'The three-person bed: 3.25 m wide, one long channel-stitched headboard, '
                  'three pairs of pillows', channels=24, head_h=1.55, throw_col=(0.50, 0.33, 0.12), n_pillows=3, seed=21)


def b_bed_dino():
    objs, d, a = BR.bed('dn_bed_dino', 1.36, 1.95, ('Fabric045', (0.03, 0.06, 0.19)), ('Fabric062', (0.86, 0.86, 0.84)), 'Fabric061', '', channels=8, head_h=1.05, throw_col=(0.80, 0.27, 0.05), n_pillows=2, seed=8)
    return objs, "Dino's bed: a navy headboard, an orange throw", a


# =============================================================================== the robot butler (made by S.T.E.P.H.A.N.I.E.)
def b_butler():
    """1.82 m: pearl head with a smoked visor, a black lacquer tailcoat over a white shirt front, a bow tie, jointed arms and hands, a silver tray; under the coat's skirt he rides on one ball"""
    M, P = Lz(), []
    se = lambda a, b, z, cy=0.0, n=2.6: C.superellipse(a, b, n, 48, 0, cy, z)
    # the ball he rolls on, in its collar
    P += [ball(M, 'rubber', 0.15, (0, 0, 0.15), 36), turned(M, 'gunm', [(0.155, 0.17), (0.19, 0.16), (0.20, 0.19), (0.17, 0.27), (0.12, 0.30), (0.12, 0.17)], (0, 0, 0), None, 40), turned(M, 'eye', [(0.196, 0.196), (0.203, 0.196), (0.203, 0.204), (0.196, 0.204)], (0, 0, 0), None, 40)]
    # the trouser column, then the coat: narrow waist, broad chest, soft shoulders
    P.append(loft('leg', [se(a, b, z) for z, a, b in ((0.27, 0.13, 0.12), (0.30, 0.15, 0.13), (0.5, 0.135, 0.115), (0.8, 0.15, 0.118), (0.98, 0.158, 0.12))], M['gunm'], cap_start=True, cap_end=True))
    P.append(loft('coat', [se(a, b, z, cy) for z, a, b, cy in ((0.93, 0.176, 0.137, 0), (0.945, 0.182, 0.142, 0), (1.05, 0.168, 0.132, 0), (1.12, 0.166, 0.13, 0), (1.25, 0.195, 0.143, 0), (1.36, 0.215, 0.146, 0.003), (1.43, 0.205, 0.135, 0.008), (1.475, 0.15, 0.105, 0.012), (1.495, 0.075, 0.07, 0.012), (1.50, 0.055, 0.055, 0.012))], M['lacq'], cap_start=True, cap_end=True))
    P += [rb(M, 'black', (0.007, 0.012, 0.62), (0, -0.116, 0.61), 0.003)] + [pipe(M, 'velvet', [(s * 0.1515, 0, 0.32), (s * 0.137, 0, 0.5), (s * 0.151, 0, 0.8), (s * 0.158, 0, 0.94)], 0.0055, True) for s in (-1, 1)]
    # two tails down the back, split in the middle
    for s in (-1, 1):
        rg = []
        for k in range(12):
            t = k / 11
            z = 1.0 - 0.56 * t
            y = 0.118 + 0.05 * math.sin(t * 1.9)
            w0, w1 = 0.008 + 0.012 * t, 0.165 - 0.045 * t ** 2
            rg.append([(s * u, y - 0.055 * (abs(u) / 0.17) ** 2 + o, z) for u, o in ((w0, 0), (w0 + (w1 - w0) * 0.33, 0), (w0 + (w1 - w0) * 0.66, 0), (w1, 0), (w1, 0.012), (w0 + (w1 - w0) * 0.5, 0.013), (w0, 0.012))])
        P.append(loft('tail', rg, M['lacq'], cap_start=True, cap_end=True))
    # the shirt front, its studs, the lapels, the bow tie, a pocket square
    fy = lambda z: -(0.128 + 0.017 * math.sin(max(0, min(1, (z - 1.0) / 0.45)) * math.pi))
    P.append(loft('shirt', [[(u * w, fy(z) - 0.008 + 0.35 * (u * w) ** 2 * 6 * 0.35, z) for u in (-1, -0.6, -0.2, 0.2, 0.6, 1)] + [(u * w, fy(z) + 0.02, z) for u in (1, -1)] for z, w in ((1.0, 0.022), (1.1, 0.045), (1.22, 0.064), (1.34, 0.075), (1.43, 0.06), (1.468, 0.045))], M['pearl'], cap_start=True, cap_end=True))
    for z in (1.12, 1.21, 1.30):
        P.append(cyly(M, 'brassb', 0.007, 0.008, (0, fy(z) - 0.012, z), 14, 0.002))
    for s in (-1, 1):
        P.append(loft('lap', [[(s * (x + o), fy(z) - 0.008 - d, z) for o, d in ((0, 0.002), (w * 0.5, 0.008), (w, 0.002), (w, -0.012), (0, -0.012))] for x, z, w in ((0.02, 1.0, 0.012), (0.045, 1.1, 0.03), (0.064, 1.22, 0.045), (0.072, 1.33, 0.05), (0.064, 1.41, 0.03), (0.045, 1.462, 0.02))], M['velvet'], cap_start=True, cap_end=True))
        P.append(loft('bow', [[(s * x, -0.128 + 0.012 * math.cos(a), 1.468 + h * math.sin(a)) for a in [TAU * k / 14 for k in range(14)]] for x, h in ((0.006, 0.008), (0.02, 0.014), (0.045, 0.026), (0.058, 0.027), (0.062, 0.02))], M['wine'], cap_start=True, cap_end=True))
        P.append(turned(M, 'eye', [(0, 0), (0.0095, 0), (0.0075, 0.004), (0, 0.005)], (s * 0.034, -0.0885, 1.672), RX(90), 20))
    P += [ball(M, 'wine', 0.012, (0, -0.133, 1.468), 14), at(rb(M, 'silk4', (0.045, 0.006, 0.02), (0, 0, 0), 0.002), (0.125, -0.128, 1.315), RZ(18))]
    # the neck, the head: an egg of pearl with a wraparound smoked visor and a brass band
    P += [turned(M, 'gunm', [(0, 1.485), (0.046, 1.485), (0.04, 1.50), (0.043, 1.508), (0.039, 1.516), (0.043, 1.524), (0.039, 1.532), (0.043, 1.54), (0.038, 1.56), (0, 1.56)], (0, 0.01, 0), None, 30),
          turned(M, 'pearl', [(0.058, 1.478), (0.066, 1.49), (0.06, 1.512), (0.052, 1.512), (0.05, 1.48)], (0, 0.008, 0), None, 32)]
    hd = ((1.553, 0.03, 0.045, -0.005), (1.565, 0.05, 0.065, -0.005), (1.60, 0.068, 0.084, -0.003), (1.65, 0.079, 0.097, 0), (1.70, 0.083, 0.102, 0.004), (1.75, 0.078, 0.097, 0.008), (1.79, 0.06, 0.077, 0.011), (1.812, 0.035, 0.045, 0.013), (1.82, 0.01, 0.013, 0.013))
    P.append(loft('head', [se(a, b, z, cy, 2.15) for z, a, b, cy in hd], M['pearl'], cap_start=True, cap_end=True))
    vis = []
    for z in np.linspace(1.635, 1.71, 7):
        a, b, cy = [np.interp(z, [h[0] for h in hd], [h[i] for h in hd]) for i in (1, 2, 3)]
        e = 0.004 * (1 - ((z - 1.672) / 0.0385) ** 4)
        ts = [math.radians(d) for d in np.linspace(200, 340, 20)]
        vis.append([((a + e) * math.cos(t), cy + (b + e) * math.sin(t), z) for t in ts] + [((a - 0.006) * math.cos(t), cy + (b - 0.006) * math.sin(t), z) for t in reversed(ts)])
    P.append(loft('visor', vis, M['smoke'], cap_start=True, cap_end=True))
    P.append(loft('hair', [se(a + 0.0018, b + 0.0018, z, cy, 2.15) for z, a, b, cy in ((1.728, 0.0808, 0.0998, 0.0062), (1.733, 0.0803, 0.0992, 0.0066))], M['brassb'], cap_start=True, cap_end=True))
    for s in (-1, 1):
        P += [cylx(M, 'brassb', 0.021, 0.014, (s * 0.083, 0.012, 1.672), 26, 0.003), cylx(M, 'gunm', 0.012, 0.018, (s * 0.085, 0.012, 1.672), 20, 0.003)]
    P.append(rb(M, 'gunm', (0.03, 0.004, 0.004), (0, -0.0835, 1.606), 0.001))
    # arms: the left behind his back, the right forward with the tray
    def hand(p, d, up, s, flatp=False):
        """palm at p, fingers along d"""
        p, d, up = np.array(p, float), np.array(d, float), np.array(up, float)
        d /= np.linalg.norm(d)
        n = np.cross(d, up)
        o = [rod(M, 'pearl', [p, p + d * 0.03, p + d * 0.075], [0.02, 0.031, 0.029], 14, 1.0)]
        for k in range(4):
            q = p + d * 0.07 + n * (k - 1.5) * 0.0165
            l = (0.062, 0.072, 0.068, 0.054)[k]
            b = up * (0.004 if flatp else -0.014)
            o += [rod(M, 'pearl', [q, q + d * l * 0.45, q + d * l * 0.8 + b, q + d * l + b * 2], [0.0085, 0.009, 0.008, 0.005], 10), ball(M, 'gunm', 0.0092, tuple(q + d * l * 0.47), 10)]
        t = p + d * 0.02 + n * s * 0.026
        return o + [rod(M, 'pearl', [t, t + d * 0.025 + n * s * 0.016, t + d * 0.055 + n * s * 0.014], [0.0105, 0.011, 0.006], 10)]
    sh, z0 = 0.212, 1.392
    for s, el, wr in ((1, (0.262, -0.03, 1.155), (0.215, -0.26, 1.20)), (-1, (-0.285, 0.08, 1.15), (-0.10, 0.195, 1.09))):
        a, e, w = np.array((s * sh, 0.006, z0)), np.array(el), np.array(wr)
        P += [ball(M, 'lacq', 0.062, tuple(a), 28), rod(M, 'lacq', [a, a + (e - a) * 0.3, a + (e - a) * 0.7, e], [0.05, 0.052, 0.045, 0.04], 22), ball(M, 'gunm', 0.041, tuple(e), 22),
              rod(M, 'lacq', [e, e + (w - e) * 0.25, e + (w - e) * 0.72, e + (w - e) * 0.86], [0.038, 0.045, 0.038, 0.039], 22), rod(M, 'silk4', [e + (w - e) * 0.86, e + (w - e) * 0.95], [0.036, 0.035], 22), ball(M, 'brassb', 0.0065, tuple(e + (w - e) * 0.9 + np.array((s * 0.036, 0, 0))), 12)]
    P += hand((0.215, -0.262, 1.203), (-0.12, -1, 0.05), (0, 0, 1), -1, True) + hand((-0.10, 0.195, 1.09), (1, 0.06, -0.12), (0, 1, 0), 1)
    tx, ty, tz = 0.195, -0.355, 1.228
    P.append(turned(M, 'platin', [(0, 0), (0.15, 0), (0.168, 0.007), (0.176, 0.017), (0.18, 0.018), (0.17, 0.004), (0.152, -0.004), (0, -0.004)], (tx, ty, tz), None, 56))
    for dx, dy, h in ((-0.06, 0.03, 0.55), (0.055, 0.045, 0.6), (0.0, -0.07, 0.5)):
        P += [turned(M, 'crys', [(0, 0), (0.032, 0), (0.032, 0.003), (0.004, 0.008), (0.0035, 0.07), (0.012, 0.08), (0.034, 0.105), (0.038, 0.13), (0.033, 0.165), (0.0318, 0.165), (0.0365, 0.13), (0.032, 0.106), (0, 0.083)], (tx + dx, ty + dy, tz + 0.001), None, 28),
              turned(M, 'wine', [(0, 0.084), (0.031, 0.1065), (0.0355, 0.128), (0, 0.128)], (tx + dx, ty + dy, tz + 0.001), None, 28)]
    # the folded napkin over the arm behind, and S.T.E.P.H.A.N.I.E.'s maker's plate at the back of his collar
    P.append(at(letters('S.T.E.P.H.', 0.017, M['brassb'], (0, 0, 0), font=S_SERIF, depth=0.001, bevel=0.0002), (0, 0.122, 1.44), RZ(180)))
    return P, "the household's robot butler", {'origin': (0, 0, 0)}, None, {'dir': (0.45, -1.0, 0.28)}


# =============================================================================== the house
def b_chand():
    """the entrance hall's chandelier: seventy glass drops at seventy heights, falling 3.2 m in a slow spiral from a brass plate"""
    M, P = Lz(), []
    H = 3.6
    P += [turned(M, 'brassb', [(0, H - 0.05), (0.60, H - 0.05), (0.62, H - 0.035), (0.62, H), (0, H)], (0, 0, 0), None, 64)]
    for k in range(70):
        a, d = k * 2.39996, 0.56 * math.sqrt((k + 0.5) / 70)
        z = 0.05 + 3.0 * ((k * 0.618) % 1) ** 0.85 * (0.55 + 0.45 * d / 0.56)
        x, y = d * math.cos(a), d * math.sin(a)
        P += [turned(M, 'crys', [(0, 0), (0.03, 0.012), (0.046, 0.045), (0.04, 0.09), (0.02, 0.125), (0.011, 0.14), (0, 0.142)], (x, y, z), None, 18), turned(M, 'warml', [(0, 0.03), (0.013, 0.04), (0.015, 0.06), (0.008, 0.085), (0, 0.09)], (x, y, z), None, 10),
              turned(M, 'brassb', [(0, 0.138), (0.012, 0.138), (0.012, 0.165), (0.004, 0.175), (0, 0.175)], (x, y, z), None, 12), pipe(M, 'brassb', [(x, y, z + 0.17), (x, y, H - 0.05)], 0.0016)]
    return P, 'chandelier of glass drops', {'origin': (0, 0, 0)}


def place_setting(M, x, y, z, rz):
    P = [turned(M, 'brassb', [(0, 0), (0.15, 0), (0.158, 0.004), (0.15, 0.006), (0, 0.004)], (0, 0, 0), None, 26), turned(M, 'pearl', [(0, 0.005), (0.075, 0.005), (0.13, 0.017), (0.133, 0.019), (0.13, 0.02), (0.078, 0.009), (0, 0.009)], (0, 0, 0), None, 26),
         turned(M, 'pearl', [(0, 0.01), (0.05, 0.01), (0.092, 0.023), (0.094, 0.025), (0.09, 0.026), (0.052, 0.014), (0, 0.014)], (0, 0, 0), None, 22), soft(M, 'velvet', (0.055, 0.16, 0.012), (0, 0, 0.022), 0.005, 0.03), turned(M, 'brassb', [(0.03, -0.012), (0.034, -0.012), (0.034, 0.012), (0.03, 0.012), (0.03, -0.012)], (0, 0, 0.022), RX(90), 12)]
    for u, w in ((-0.185, 0.012), (-0.21, 0.011), (0.185, 0.013), (0.208, 0.010)):
        P += [rb(M, 'platin', (w * 0.45, 0.13, 0.003), (u, -0.035, 0.0035), 0.0012), soft(M, 'platin', (w * 1.5, 0.07, 0.0035), (u, 0.06, 0.0045), 0.0016, 0.02)]
    for u, v, r in ((0.17, 0.17, 0.04), (0.255, 0.13, 0.034)):
        P.append(turned(M, 'crys', [(0, 0), (r * 0.85, 0), (r * 0.85, 0.003), (0.005, 0.008), (0.004, 0.09), (r * 0.5, 0.105), (r, 0.14), (r * 1.04, 0.17), (r * 0.85, 0.215), (r * 0.82, 0.215), (r, 0.17), (r * 0.95, 0.142), (0, 0.104)], (u, v, 0), None, 14))
    return [at(p, (x, y, z), RZ(rz)) for p in P]


def b_dtable():
    """the formal table for twelve: one 4.6 m slab of black marble on two bronze pedestals, laid for dinner, candles and low flowers down the middle"""
    M, P = Lz(), []
    L, Wd, H = 4.6, 1.3, 0.76
    ring = lambda k, z: [(x * (1 - k / L * 2), y * (1 - k / Wd * 2), z) for x, y, _ in C.superellipse(L / 2, Wd / 2, 7, 96)]
    top = loft('top', [ring(0.03, H - 0.042), ring(0.004, H - 0.03), ring(0, H - 0.012), ring(0.004, H - 0.003), ring(0.012, H)], M['blackm'], cap_start=True, cap_end=True)
    C.uv_box(top, 1.8)
    P.append(top)
    for s in (-1, 1):
        rg = []
        for k in range(15):
            t = k / 14
            a = 0.16 + 0.26 * abs(2 * t - 1) ** 1.8
            tw = (t - 0.5) * 1.1
            rg.append([(s * 1.28 + (p[0] * math.cos(tw) - p[1] * math.sin(tw)), p[0] * math.sin(tw) + p[1] * math.cos(tw), 0.02 + t * (H - 0.066)) for p in C.superellipse(a, a * 0.92, 4, 40)])
        P += [loft('ped', rg, M['gunm'], cap_start=True, cap_end=True), turned(M, 'brassb', [(0, 0), (0.46, 0), (0.46, 0.014), (0.45, 0.02), (0, 0.02)], (s * 1.28, 0, 0), None, 60)]
    for k in range(5):
        for s in (-1, 1):
            P += place_setting(M, -1.72 + k * 0.86, s * 0.44, H, 0 if s < 0 else 180)
    P += place_setting(M, -2.06, 0, H, -90) + place_setting(M, 2.06, 0, H, 90)
    P.append(soft(M, 'linen', (3.4, 0.3, 0.004), (0, 0, H + 0.002), 0.0018, 0.1))
    rnd = random.Random(4)
    for x in (-0.95, 0.95):
        for q, h in ((-0.1, 0.22), (0, 0.3), (0.1, 0.17)):
            P += [turned(M, 'brassb', [(0, 0), (0.034, 0), (0.034, 0.006), (0.008, 0.016), (0.006, h - 0.02), (0.016, h - 0.01), (0.016, h), (0, h)], (x + q, q * 0.4, H + 0.004), None, 22), turned(M, 'silk4', [(0, 0), (0.0095, 0), (0.0095, 0.13), (0.004, 0.136), (0, 0.137)], (x + q, q * 0.4, H + h), None, 14),
                  turned(M, 'warml', [(0, 0), (0.004, 0.008), (0.0045, 0.014), (0.002, 0.026), (0, 0.032)], (x + q, q * 0.4, H + h + 0.139), None, 10)]
    P.append(turned(M, 'blackm', [(0, 0), (0.09, 0), (0.19, 0.05), (0.2, 0.075), (0.185, 0.075), (0.16, 0.05), (0, 0.045)], (0, 0, H + 0.004), None, 44))
    for k in range(46):                                      # white and wine roses: each a bud of turned petals
        a, r = k * 2.4, 0.185 * math.sqrt((k + 0.5) / 46)
        z = H + 0.075 + 0.075 * (1 - (r / 0.19) ** 2) + rnd.uniform(-0.01, 0.01)
        m = 'silk4' if k % 3 else 'wine'
        q = 0.024 + 0.006 * rnd.random()
        P.append(at(turned(M, m, [(0, 0), (q * 0.6, 0.002), (q, q * 0.5), (q * 1.05, q), (q * 0.8, q * 1.15), (q * 0.75, q * 0.8), (q * 0.5, q * 0.7), (q * 0.45, q * 1.2), (q * 0.25, q * 0.8), (0, q * 1.25)], (0, 0, 0), None, 9), (r * math.cos(a), r * math.sin(a), z), RX(-r * 200 * math.sin(a)) @ RY(r * 200 * math.cos(a))))
    for k in range(26):
        a = k * 2.1
        P.append(at(soft(M, 'forest', (0.03, 0.09, 0.003), (0, 0.045, 0), 0.0014, 0.012), (0.15 * math.cos(a), 0.15 * math.sin(a), H + 0.075), RZ(math.degrees(a) - 90) @ RX(rnd.uniform(-20, 25))))
    return P, 'dining table laid for twelve', {'origin': (0, 0, 0)}


def curved(ob, R):
    """bends a piece built along x round a centre in front of it (toward -Y), radius R"""
    for v in ob.data.vertices:
        t = v.co.x / R
        r = R + v.co.y
        v.co.x, v.co.y = r * math.sin(t), r * math.cos(t) - R
    ob.data.update()
    return ob


def b_sofa():
    """a deep curved sofa in cream boucle, 4.4 m round the bend, on a recessed plinth, with cushions and a throw"""
    M, P = Lz(), []
    L, R = 4.4, 3.6
    pc = lambda n, size, rad, loc, m='boucle', st=0.06, d=None: curved(softbox(n, size, rad, st, M[m], loc=loc, uv=0.5, **({'deform': d} if d else {})), R)
    P += [pc('plinth', (L - 0.3, 0.86, 0.08), 0.01, (0, 0, 0.04), 'gunm', 0.09), pc('base', (L, 1.06, 0.2), 0.09, (0, 0, 0.18))]
    for k in range(3):
        P.append(pc('seat', (L / 3 - 0.012, 0.86, 0.19), 0.075, ((k - 1) * (L / 3 - 0.06), -0.1, 0.36), d=C.cushion_deform(0.018, 0.012, 0.004)))
    P.append(pc('back', (L, 0.27, 0.56), 0.125, (0, 0.40, 0.52)))
    for s in (-1, 1):
        P.append(pc('arm', (0.27, 1.02, 0.4), 0.125, (s * (L / 2 - 0.13), 0.02, 0.44)))
    for x, m, a, sz in ((-1.72, 'velvet', 14, 0.52), (-1.32, 'silk3', -9, 0.44), (1.66, 'char', -12, 0.52), (1.25, 'wine', 8, 0.42), (0.1, 'velvet', 4, 0.46)):
        c = at(softbox('cu', (sz, sz, 0.16), 0.075, 0.03, M[m], deform=C.pillow_deform(1.05, 0.09, 3.0, 0.1, int(x * 10) + 30), uv=0.3), (0, 0, 0), RX(68) @ RZ(a))
        P.append(curved(at(c, (x, 0.17, 0.66)), R))
    return P, 'curved sofa', {'origin': (0, 0, 0)}


def b_ctable():
    """two round tables nested: black marble on a fluted drum, smoked glass on a brass hoop; books, a tray, a small bronze ball"""
    M, P = Lz(), []
    P += [turned(M, 'blackm', [(0, 0.34), (0.56, 0.34), (0.575, 0.348), (0.58, 0.362), (0.575, 0.376), (0.565, 0.38), (0, 0.38)], (0, 0, 0), None, 72), turned(M, 'walnut', [(0, 0), (0.40, 0), (0.40, 0.34), (0, 0.34)], (0, 0, 0), None, 60)]
    for k in range(60):
        a = TAU * k / 60
        P.append(turned(M, 'walnut', [(0, 0.01), (0.021, 0.01), (0.021, 0.335), (0, 0.335)], (0.405 * math.cos(a), 0.405 * math.sin(a), 0), None, 10))
    x, y = 0.72, -0.36
    P += [turned(M, 'smoke', [(0, 0.47), (0.36, 0.47), (0.365, 0.476), (0.36, 0.482), (0, 0.482)], (x, y, 0), None, 60), turned(M, 'brassb', [(0.352, 0.455), (0.372, 0.455), (0.372, 0.49), (0.366, 0.49), (0.366, 0.469), (0.352, 0.469)], (x, y, 0), None, 60), turned(M, 'brassb', [(0, 0), (0.24, 0), (0.24, 0.012), (0, 0.016)], (x, y, 0), None, 48)]
    for k in range(3):
        a = TAU * k / 3 + 0.5
        P.append(pipe(M, 'brassb', [(x + 0.2 * math.cos(a), y + 0.2 * math.sin(a), 0.012), (x + 0.345 * math.cos(a), y + 0.345 * math.sin(a), 0.458)], 0.011))
    z = 0.38
    for k, (m, w, d, h) in enumerate((('blackl', 0.34, 0.27, 0.035), ('silk4', 0.31, 0.24, 0.028), ('wine', 0.27, 0.21, 0.022))):
        P += [at(rb(M, m, (w, d, h), (0, 0, h / 2), 0.003), (-0.22, 0.12, z), RZ(8 + k * 6)), at(rb(M, 'paper', (w - 0.008, d - 0.008, h - 0.008), (0.006, -0.004, h / 2), 0.001), (-0.22, 0.12, z), RZ(8 + k * 6))]
        z += h
    P += [ball(M, 'brassb', 0.055, (-0.22, 0.12, z + 0.055), 36), rb(M, 'tanl', (0.42, 0.28, 0.02), (0.12, -0.24, 0.39), 0.006)]
    for u in (-0.08, 0.08):
        P.append(turned(M, 'crys', [(0, 0), (0.038, 0), (0.041, 0.004), (0.042, 0.088), (0.0395, 0.088), (0.0385, 0.012), (0, 0.011)], (0.12 + u, -0.24, 0.40), None, 26))
    P.append(turned(M, 'warml', [(0, 0.01), (0.032, 0.01), (0.032, 0.05), (0, 0.05)], (x, y, 0.482), None, 24))
    P.append(turned(M, 'smoke', [(0, 0), (0.04, 0), (0.043, 0.004), (0.043, 0.09), (0.04, 0.09), (0.04, 0.006), (0, 0.006)], (x, y, 0.482), None, 28))
    return P, 'nested coffee tables', {'origin': (0, 0, 0)}


BALLS = [('silk3', 0), ('blue', 0), ('red', 0), ('silk5', 0), ('orangeb', 0), ('forest', 0), ('wine', 0), ('lacq', 0), ('silk3', 1), ('blue', 1), ('red', 1), ('silk5', 1), ('orangeb', 1), ('forest', 1), ('wine', 1)]


def b_pool():
    """a nine-foot pool table: black lacquer and brass, teal baize, leather pockets, the balls racked, two cues and a chalk"""
    M, P = Lz(), []
    L, Wd, H = 2.74, 1.50, 0.80
    P += [rb(M, 'lacq', (L - 0.1, Wd - 0.1, 0.16), (0, 0, H - 0.15), 0.012), rb(M, 'felt', (L - 0.24, Wd - 0.24, 0.02), (0, 0, H - 0.055), 0.002)]
    px = [(-L / 2 + 0.115, -Wd / 2 + 0.115), (0, -Wd / 2 + 0.085), (L / 2 - 0.115, -Wd / 2 + 0.115), (-L / 2 + 0.115, Wd / 2 - 0.115), (0, Wd / 2 - 0.085), (L / 2 - 0.115, Wd / 2 - 0.115)]
    for s in (-1, 1):
        for q in (-1, 1):
            P += [rb(M, 'walnut', (L / 2 - 0.22, 0.13, 0.05), (q * L / 4, s * (Wd / 2 - 0.045), H - 0.015), 0.014), loft('cush', [[(q * (0.075 + e), s * (Wd / 2 - 0.11), H - 0.045), (q * (0.075 + e), s * (Wd / 2 - 0.11), H + 0.004), (q * (0.075 + e + 0.035 * (1 if i == 0 else -1)), s * (Wd / 2 - 0.16), H - 0.004), (q * (0.075 + e + 0.03 * (1 if i == 0 else -1)), s * (Wd / 2 - 0.155), H - 0.028)] for i, e in enumerate((0, L / 2 - 0.275))], M['felt'], cap_start=True, cap_end=True, smooth=False)]
        P += [rb(M, 'walnut', (0.13, Wd - 0.36, 0.05), (s * (L / 2 - 0.045), 0, H - 0.015), 0.014), loft('cush', [[(s * (L / 2 - 0.11), y, H - 0.045), (s * (L / 2 - 0.11), y, H + 0.004), (s * (L / 2 - 0.16), y * 0.945, H - 0.004), (s * (L / 2 - 0.155), y * 0.95, H - 0.028)] for y in (-Wd / 2 + 0.2, Wd / 2 - 0.2)], M['felt'], cap_start=True, cap_end=True, smooth=False)]
        for k in range(1, 8):
            if k != 4:
                P.append(at(rb(M, 'pearl', (0.012, 0.012, 0.002), (0, 0, 0), 0.0005), (-L / 2 + k * L / 8, s * (Wd / 2 - 0.045), H + 0.0105), RZ(45)))
        for k in (1, 2, 3):
            P.append(at(rb(M, 'pearl', (0.012, 0.012, 0.002), (0, 0, 0), 0.0005), (s * (L / 2 - 0.045), -Wd / 2 + k * Wd / 4, H + 0.0105), RZ(45)))
    for x, y in px:
        P += [turned(M, 'black', [(0, -0.12), (0.058, -0.12), (0.062, 0.006), (0, 0.004)], (x, y, H - 0.03), None, 30), turned(M, 'brassb', [(0.062, -0.02), (0.088, -0.02), (0.09, 0.034), (0.084, 0.042), (0.066, 0.038), (0.06, 0.02), (0.062, -0.02)], (x, y, H - 0.028), None, 34), turned(M, 'blackl', [(0.055, -0.16), (0.08, -0.13), (0.086, -0.03), (0.07, -0.03), (0.05, -0.16)], (x, y, H - 0.03), None, 24)]
    for s in (-1, 1):
        for q in (-1, 1):
            x, y = s * (L / 2 - 0.36), q * (Wd / 2 - 0.3)
            P += [loft('leg', [[(x + u * a, y + v * a, z) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, a in ((0.02, 0.045), (0.05, 0.06), (0.5, 0.10), (0.58, 0.11))], M['lacq'], cap_start=True, cap_end=True, smooth=False), rb(M, 'brassb', (0.11, 0.11, 0.03), (x, y, 0.015), 0.006)]
        P.append(rb(M, 'brassb', (L - 0.09, 0.006, 0.012), (0, s * (Wd / 2 - 0.047), H - 0.16), 0.002))
    r, z = 0.0286, H - 0.045 + 0.0286
    k = 0
    order = [0, 8, 1, 9, 7, 2, 10, 3, 11, 4, 5, 12, 6, 13, 14]
    for i in range(5):
        for j in range(i + 1):
            m, st = BALLS[order[k]]
            k += 1
            p = (0.62 + i * r * 1.735, (j - i / 2) * r * 2.004, z)
            if st:
                P += [ball(M, 'pearl', r, p, 22), at(turned(M, m, [(r * math.cos(a) + 0.0004, r * math.sin(a)) for a in [math.radians(q) for q in range(-28, 29, 8)]] + [(r * 0.8, r * 0.47), (r * 0.8, -r * 0.47)], (0, 0, 0), RX(40 + k * 31) @ RY(k * 47), 22), p)]
            else:
                P += [ball(M, m, r, p, 22), at(turned(M, 'pearl', [(0, r + 0.0003), (r * 0.42, r * 0.915), (0, r * 0.9)], (0, 0, 0), RX(20 + k * 23) @ RY(k * 31), 14), p)]
    P.append(ball(M, 'pearl', r, (-0.72, 0.05, z), 22))
    cue = [(0, 0), (0.0145, 0), (0.0145, 0.01), (0.0138, 0.3), (0.0125, 0.5), (0.012, 0.74), (0.0065, 1.44), (0, 1.445)]
    P += [at(turned(M, 'walnut', cue, (0, 0, 0), None, 16), (-1.62, -0.32, H + 0.03), RZ(-13) @ RY(90)), at(turned(M, 'beech', cue, (0, 0, 0), None, 16), (0.1, 0.66, H + 0.026), RZ(3) @ RY(90)), rb(M, 'blue', (0.022, 0.022, 0.02), (-0.5, -Wd / 2 + 0.045, H + 0.02), 0.002)]
    return P, 'pool table', {'origin': (0, 0, 0)}


def art_map(nm, fn, size=1024):
    return C.gen_map(nm, size, fn)


def b_rug():
    """a hand-tufted rug, 5.2 by 3.6: cream with charcoal strokes and gold lines carved into the pile, bound edge"""
    M, P = Lz(), []

    def art(u, v):
        rng = np.random.default_rng(7)
        x, y = u * 5.2, v * 3.6
        n = np.kron(rng.random((256, 256)), np.ones((4, 4))) * 0.5 + rng.random((1024, 1024)) * 0.5
        c = np.array((0.72, 0.67, 0.585), np.float32)[None, None] * (0.88 + 0.2 * n[..., None])
        def put(mask, col):
            nonlocal c
            c = c * (1 - mask[..., None]) + np.array(col, np.float32) * (0.85 + 0.3 * n[..., None]) * mask[..., None]
        w = 0.09 * np.sin(x * 2.1) + 0.05 * np.sin(x * 5.3 + 1)
        band = lambda d, k: np.clip((k - np.abs(d)) * 60, 0, 1)
        put(band(y - (0.6 + 0.42 * x + w * 1.6), 0.34 + 0.12 * np.sin(x * 1.7)) * (0.55 + 0.45 * np.clip(np.sin(y * 31 + w * 60) + 0.9, 0, 1)), (0.085, 0.085, 0.095))
        put(band(np.hypot(x - 3.95, y - 0.95) - 0.62 - w * 0.5, 0.10), (0.085, 0.085, 0.095))
        put(band(np.hypot(x - 1.1, y - 2.75) - 0.5 - w * 0.3, 0.5) * 0.45, (0.42, 0.37, 0.31))
        for a, b in ((0.35, 0.42), (1.15, 0.42), (2.9, -0.62)):
            put(band(y - (a + b * x + w), 0.016), (0.60, 0.40, 0.13))
        e = np.minimum(np.minimum(x, 5.2 - x), np.minimum(y, 3.6 - y))
        put(np.clip((0.045 - e) * 80, 0, 1), (0.085, 0.085, 0.095))
        return np.clip(c, 0, 1)
    o = C.rbox('rug', (5.2, 3.6, 0.018), (0, 0, 0.009), None, bev=0.007, segs=3, uv=None)
    me = o.data
    uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for l in me.loops:
        c = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = (c.x / 5.2 + 0.5, c.y / 3.6 + 0.5)
    me.materials.clear()
    me.materials.append(pbr('dn_rug', rough=0.98, maps={'Color': C.gen_map('dn_rug_v1', 1024, art)}))
    return [o], 'tufted rug', {'origin': (0, 0, 0)}


# =============================================================================== the music
def disc(M, m, r, loc):
    prof = [(0, 0), (0.0035, 0), (0.0035, 0.002), (r * 0.33, 0.002), (r * 0.335, 0.0035)]
    for k in range(18):
        q = r * (0.36 + 0.6 * k / 18)
        prof += [(q, 0.0035), (q + r * 0.012, 0.0046), (q + r * 0.024, 0.0035)]
    prof += [(r, 0.003), (r, 0)]
    return [at(turned(M, m, prof, (0, 0, 0), RX(90), 56), loc), at(turned(M, 'wine', [(0, 0), (r * 0.32, 0), (r * 0.32, 0.0045), (0, 0.0045)], (0, 0, 0), RX(90), 36), loc)]


def b_records():
    """his wall: eight framed records, platinum and gold, each with its plate, lit from above"""
    M, P = Lz(), []
    T = ('HILLTOP', 'LYMAN SEASON', 'WHOLE BLOCK', 'SECOND SUN', 'NO LOANS', 'FOUR LEVELS', 'DINO', 'TWO RINGS')
    for k in range(8):
        x, z = (k % 4 - 1.5) * 0.80, 0.46 + (1 - k // 4) * 0.86
        for s in (-1, 1):
            P += [rb(M, 'lacq', (0.032, 0.04, 0.78), (x + s * 0.344, 0, z), 0.004), rb(M, 'lacq', (0.72, 0.04, 0.032), (x, 0, z + s * 0.374), 0.004)]
        P += [rb(M, 'char', (0.66, 0.012, 0.72), (x, 0.008, z), 0.001)]
        P += disc(M, 'platin' if k % 3 != 1 else 'golddisc', 0.255, (x, -0.001, z + 0.08))
        P += [rb(M, 'platin' if k % 3 != 1 else 'golddisc', (0.3, 0.004, 0.105), (x, 0.0, z - 0.268), 0.002), at(letters(T[k], 0.03, M['black'], (0, 0, 0), font=S_SERIF, depth=0.0008, bevel=0), (x, -0.003, z - 0.248)), at(letters('DION LYMAN', 0.017, M['black'], (0, 0, 0), depth=0.0008, bevel=0), (x, -0.003, z - 0.279)),
              at(letters('1,000,000 SOLD' if k % 3 != 1 else '500,000 SOLD', 0.0135, M['black'], (0, 0, 0), depth=0.0008, bevel=0), (x, -0.003, z - 0.303))]
        if k < 4:
            P += [pipe(M, 'brassb', [(x, 0.015, z + 0.41), (x, -0.07, z + 0.46), (x, -0.13, z + 0.455)], 0.006), cylx(M, 'brassb', 0.016, 0.3, (x, -0.14, z + 0.452), 18), rb(M, 'warml', (0.27, 0.012, 0.006), (x, -0.138, z + 0.437), 0.002)]
    return P, 'wall of framed records', {'origin': (0, 0, 0)}


def b_jerseys():
    """three framed jerseys, hung in deep shadow boxes: the numbers stitched on, the cloth folding where it hangs"""
    M, P = Lz(), []
    out = [(0.10, 0.385), (0.155, 0.395), (0.205, 0.40), (0.225, 0.30), (0.262, 0.22), (0.275, 0.16), (0.27, -0.1), (0.272, -0.36)]
    for i, (x, m, tr, num, nm) in enumerate(((-0.98, 'velvet', 'silk3', '7', 'LYMAN'), (0, 'pearl2', 'wine', '7', 'EMPIRE CITY'), (0.98, 'wine', 'silk4', '1', 'LYMAN'))):
        for s in (-1, 1):
            P += [rb(M, 'lacq', (0.04, 0.09, 1.16), (x + s * 0.43, 0.03, 0.58), 0.005), rb(M, 'lacq', (0.9, 0.09, 0.04), (x, 0.03, 0.58 + s * 0.56), 0.005)]
        P += [rb(M, 'linen', (0.84, 0.01, 1.1), (x, 0.066, 0.58), 0.002), rb(M, 'warml', (0.8, 0.012, 0.006), (x, 0.0, 1.117), 0.002)]
        n = 26
        rg = []
        for k in range(n + 1):
            t = k / n
            z = 0.40 - t * 0.78
            zs = [p[1] for p in reversed(out)]
            w = float(np.interp(z, zs, [p[0] for p in reversed(out)]))
            neck = max(0.0, 0.135 * math.sqrt(max(0, 1 - ((0.40 - z) / 0.17) ** 2))) if z > 0.23 else 0
            fr = []
            for j in range(31):
                u = -1 + 2 * j / 30
                xx = u * w
                if neck and abs(xx) < neck:
                    xx = math.copysign(neck, xx if xx else 1)
                fr.append((xx, 0.028 - 0.018 * (1 - u * u) - 0.007 * math.sin(xx * 34 + z * 7) * min(1, t * 1.5), z))
            rg.append(fr)
        o = loft('jer', rg, M[m], closed=False)
        C.solidify(o, 0.004, 0)
        P.append(at(o, (x, 0, 0.60)))
        for s in (-1, 1):                                    # bound armholes and side stripes
            P += [tube('pi', [(x + s * a, 0.02, 0.60 + b) for a, b in ((0.205, 0.40), (0.225, 0.30), (0.262, 0.22), (0.275, 0.16))], radius=0.0055, mat=M[tr], res=4, bevel_res=2), tube('st', [(x + s * a, 0.022, 0.60 + b) for a, b in ((0.268, 0.14), (0.262, -0.1), (0.264, -0.36))], radius=0.007, mat=M[tr], res=3, bevel_res=2)]
        P.append(tube('nk', [(x + 0.135 * math.sin(a), 0.014, 0.60 + 0.40 - 0.17 * math.cos(a)) for a in np.linspace(-1.5, 1.5, 13)], radius=0.0055, mat=M[tr], res=3, bevel_res=2))
        P += [at(letters(num, 0.34, M[tr], (0, 0, 0), depth=0.002, bevel=0.0008), (x, 0.0005, 0.50)), at(letters(nm, 0.062 if len(nm) < 7 else 0.046, M[tr], (0, 0, 0), depth=0.002, bevel=0.0005), (x, 0.0005, 0.752)), rb(M, 'brassb', (0.2, 0.004, 0.035), (x, 0.055, 0.115), 0.001)]
    return P, 'framed jerseys', {'origin': (0, 0, 0)}


D.MAKE['pearl2'] = fab('jerseywhite', (0.80, 0.79, 0.76), 0.85, 0.5)


def speaker(M, x, y, z, w, h, d, rz=0, woof=0.075):
    P = [softbox('sp', (w, d, h), 0.012, 0.05, M['black'], loc=(0, 0, h / 2)), at(turned(M, 'gunm', [(woof, 0), (woof + 0.012, 0), (woof + 0.012, 0.006), (woof, 0.008), (woof, 0)], (0, 0, 0), RX(90), 40), (0, -d / 2, h * 0.36)), at(turned(M, 'silk3', [(0, -0.012), (woof * 0.3, -0.010), (woof * 0.32, -0.026), (woof * 0.86, -0.004), (woof * 0.93, 0.004), (woof, -0.002), (woof, -0.03), (0, -0.03)], (0, 0, 0), RX(90), 40), (0, -d / 2, h * 0.36)),
         at(turned(M, 'gunm', [(0, 0.008), (woof * 0.16, 0.006), (woof * 0.17, 0.0), (woof * 0.4, 0.003), (woof * 0.42, -0.004), (0, -0.004)], (0, 0, 0), RX(90), 30), (0, -d / 2, h * 0.76)), rb(M, 'led', (0.01, 0.002, 0.004), (0, -d / 2 - 0.0005, 0.02), 0.0005)]
    return [at(p, (x, y, z), RZ(rz)) for p in P]


def b_console():
    """the control room's desk: a 32-channel mixing console in walnut cheeks, two screens of session, near- and mid-field speakers, a keyboard"""
    M, P = Lz(), []
    W, H = 2.9, 0.72
    for s in (-1, 1):
        P.append(at(plate(M, 'walnut', [(-0.52, 0), (0.42, 0), (0.42, 1.0), (0.22, 1.02), (0.05, 0.86), (-0.52, 0.74)], (), 0.05, 0.008), (s * (W / 2 - 0.025), 0, 0), RZ(90)))
        P += speaker(M, s * 1.02, 0.2, 1.02, 0.27, 0.42, 0.3, -s * 16) + speaker(M, s * 0.62, 0.25, 1.02, 0.2, 0.31, 0.24, -s * 10, 0.055)
    P += [rb(M, 'gunm', (W - 0.1, 0.52, 0.05), (0, -0.24, H - 0.01), 0.008), rb(M, 'walnut', (W - 0.1, 0.32, 0.03), (0, 0.26, 1.005), 0.006), rb(M, 'blackl', (W - 0.1, 0.07, 0.05), (0, -0.52, H - 0.01), 0.02)]
    P.append(at(rb(M, 'gunm', (W - 0.1, 0.40, 0.02), (0, 0, 0), 0.003), (0, 0.08, 0.86), RX(38)))
    n = 32
    for k in range(n):                                       # the channel strips: fader, buttons, knobs, meter
        x = (k - (n - 1) / 2) * 0.083
        rnd = random.Random(k)
        P += [rb(M, 'black', (0.006, 0.16, 0.002), (x, -0.34, H + 0.0155), 0.0005), rb(M, 'pearl' if k % 8 else 'red', (0.018, 0.034, 0.014), (x, -0.39 + rnd.random() * 0.1, H + 0.022), 0.004), rb(M, 'pearl', (0.05, 0.02, 0.0012), (x, -0.45, H + 0.0155), 0.0004)]
        for j, c in enumerate(('red', 'amber', 'vu')):
            P.append(rb(M, c if rnd.random() < 0.55 else 'grey', (0.02, 0.012, 0.007), (x, -0.225 + j * 0.022, H + 0.018), 0.002))
        for j in range(5):
            P += [at(turned(M, ('blue', 'red', 'grey', 'forest', 'grey')[j], [(0, 0), (0.0105, 0), (0.0095, 0.014), (0.008, 0.016), (0, 0.016)], (0, 0, 0), None, 14), (x, -0.045 + j * 0.052 * 0.79 + 0.02, 0.762 + j * 0.052 * 0.615 + 0.02), RX(38))]
        lv = rnd.random()
        for j in range(8):
            P.append(at(rb(M, 'vu' if j < 5 else 'amber' if j < 7 else 'red', (0.03, 0.006, 0.0015), (0, 0, 0), 0.0004) if j / 8 < lv else rb(M, 'black', (0.03, 0.006, 0.0015), (0, 0, 0), 0.0004), (x, 0.17 + j * 0.0088 * 0.79, 0.94 + j * 0.0088 * 0.615), RX(38)))
    for s in (1,):                                           # the session on the wide screen: tracks of waveforms
        w, h = 0.92, 0.41
        S = [softbox('mon', (w, 0.03, h), 0.008, 0.05, M['black'], loc=(0, 0, 0.13 + h / 2)), rb(M, 'scr2', (w - 0.016, 0.002, h - 0.018), (0, -0.0155, 0.13 + h / 2), 0.0004), rb(M, 'gunm', (0.05, 0.03, 0.2), (0, 0.03, 0.1), 0.006), rb(M, 'gunm', (0.24, 0.16, 0.012), (0, 0.03, 0.006), 0.004)]
        for r in range(7):
            rnd = random.Random(r + 9 * s)
            cx = -w / 2 + 0.09
            while cx < w / 2 - 0.06:
                l = rnd.uniform(0.05, 0.2)
                l = min(l, w / 2 - 0.03 - cx)
                if rnd.random() < 0.75:
                    m = ('wave', 'vu', 'pinkn', 'screen')[(r + (s > 0)) % 4]
                    for q in range(int(l / 0.006)):
                        S.append(rb(M, m, (0.0036, 0.0008, 0.004 + 0.034 * abs(math.sin(q * 0.7 + r) * math.cos(q * 0.23)) * rnd.uniform(0.5, 1)), (cx + q * 0.006, -0.0172, 0.185 + r * 0.047), 0.0002))
                cx += l + 0.012
        P += [at(p, (0, 0.32, 1.02)) for p in S]
    P += [rb(M, 'black', (0.95, 0.16, 0.03), (0, -0.44, H + 0.03), 0.006)]
    for k in range(36):                                      # white keys, black keys
        P.append(rb(M, 'pearl', (0.0235, 0.11, 0.012), ((k - 17.5) * 0.0248, -0.455, H + 0.047), 0.002))
        if k % 7 in (0, 1, 3, 4, 5) and k < 35:
            P.append(rb(M, 'black', (0.013, 0.07, 0.012), ((k - 17) * 0.0248, -0.432, H + 0.056), 0.002))
    # the racks under the desk: preamps, compressors, their little windows
    for s in (-1, 1):
        P.append(rb(M, 'black', (0.56, 0.5, 0.64), (s * 0.95, 0.05, 0.32), 0.006))
        for k in range(6):
            z = 0.095 + k * 0.096
            P += [rb(M, ('gunm', 'pearl', 'black', 'silk3', 'grey', 'gunm')[k], (0.5, 0.012, 0.088), (s * 0.95, -0.204, z), 0.003), rb(M, 'warml' if k % 2 else 'scr2', (0.09, 0.003, 0.05), (s * 0.95 + 0.15, -0.211, z), 0.001)]
            P += [cyly(M, 'black' if k != 2 else 'pearl', 0.015, 0.02, (s * 0.95 - 0.19 + j * 0.055, -0.216, z), 18, 0.003) for j in range(5)]
    return P, 'mixing desk', {'origin': (0, 0, 0)}


def b_mic():
    """the booth: a large-diaphragm microphone in its shock mount on a boom, a pop filter, a music stand with lyrics, headphones on their hook"""
    M, P = Lz(), []
    for k in range(3):
        a = TAU * k / 3 + 0.3
        P += [pipe(M, 'gunm', [(0, 0, 0.16), (0.30 * math.cos(a), 0.30 * math.sin(a), 0.02)], 0.011), ball(M, 'rubber', 0.017, (0.31 * math.cos(a), 0.31 * math.sin(a), 0.017), 14)]
    P += [turned(M, 'gunm', [(0, 0.1), (0.016, 0.1), (0.016, 1.0), (0.021, 1.0), (0.021, 1.06), (0.011, 1.07), (0.011, 1.72), (0, 1.72)], (0, 0, 0), None, 22), pipe(M, 'gunm', [(0, 0.3, 1.64), (0, -0.44, 1.86)], 0.010), cylx(M, 'gunm', 0.026, 0.06, (0, 0, 1.728), 22), turned(M, 'gunm', [(0, -0.06), (0.03, -0.06), (0.032, 0.06), (0, 0.06)], (0, 0.31, 1.637), RX(74), 22)]
    x, y, z = 0, -0.45, 1.66
    P += [turned(M, 'brassb', [(0, -0.10), (0.026, -0.10), (0.029, -0.095), (0.029, 0.03), (0.027, 0.034), (0, 0.034)], (x, y, z - 0.02), None, 34), turned(M, 'platin', [(0.0275, 0.034), (0.029, 0.04), (0.029, 0.09), (0.024, 0.11), (0.012, 0.118), (0, 0.119)], (x, y, z - 0.02), None, 34)]
    for k in range(9):
        P.append(turned(M, 'gunm', [(0.0292, 0), (0.0302, 0.0015), (0.0292, 0.003)], (x, y, z + 0.018 + k * 0.006), None, 34))
    for h in (-0.09, 0.01):
        P.append(C.poly_tube('sm', [(x + 0.055 * math.cos(TAU * k / 32), y + 0.055 * math.sin(TAU * k / 32), z + h) for k in range(32)], 0.004, M['gunm']))
        for k in range(8):
            a, b = TAU * k / 8, TAU * (k + 0.5) / 8
            P.append(pipe(M, 'black', [(x + 0.055 * math.cos(a), y + 0.055 * math.sin(a), z + h), (x + 0.03 * math.cos(b), y + 0.03 * math.sin(b), z + h)], 0.0014))
    P += [pipe(M, 'gunm', [(x + 0.055, y, z - 0.09), (x + 0.06, y, z + 0.03), (x + 0.03, y + 0.01, z + 0.15), (0, -0.40, 1.848)], 0.005, True), C.poly_tube('pf', [(x + 0.075 * math.cos(TAU * k / 40), y - 0.13, z + 0.03 + 0.075 * math.sin(TAU * k / 40)) for k in range(40)], 0.0045, M['black']), at(turned(M, 'smoke', [(0, 0), (0.074, 0), (0.074, 0.001), (0, 0.001)], (0, 0, 0), RX(90), 40), (x, y - 0.13, z + 0.03)), pipe(M, 'black', [(x + 0.075, y - 0.13, z + 0.03), (x + 0.17, y - 0.05, z - 0.1), (0.13, 0, 1.3), (0.02, 0, 1.2)], 0.005, True)]
    sx, sy = -0.55, -0.42
    P += [turned(M, 'gunm', [(0, 0), (0.17, 0), (0.17, 0.008), (0.02, 0.022), (0.011, 0.03), (0.011, 1.12), (0, 1.12)], (sx, sy, 0), None, 32), at(rb(M, 'gunm', (0.5, 0.008, 0.34), (0, 0, 0.17), 0.003), (sx, sy - 0.02, 1.08), RX(-22) @ RZ(0)), at(rb(M, 'gunm', (0.5, 0.05, 0.008), (0, -0.024, 0), 0.002), (sx, sy - 0.02, 1.08), RX(-22))]
    for q in (-1, 1):
        P.append(at(rb(M, 'paper', (0.21, 0.001, 0.28), (q * 0.112, -0.006, 0.15), 0.0003), (sx, sy - 0.02, 1.08), RX(-22)))
        for k in range(13):
            P.append(at(rb(M, 'black', (0.05 + 0.1 * ((k * 7 + q * 3) % 5) / 5, 0.0006, 0.003), (q * 0.112 - 0.03, -0.0068, 0.262 - k * 0.0185), 0.0001), (sx, sy - 0.02, 1.08), RX(-22)))
    hx, hz = 0.0, 1.24                                       # headphones hung on the stand
    P.append(tube('hb', [(hx - 0.085, 0.03, hz - 0.13), (hx - 0.092, 0.03, hz - 0.05), (hx - 0.06, 0.03, hz + 0.02), (hx, 0.03, hz + 0.045), (hx + 0.06, 0.03, hz + 0.02), (hx + 0.092, 0.03, hz - 0.05), (hx + 0.085, 0.03, hz - 0.13)], radius=0.009, mat=M['blackl'], res=8, bevel_res=3))
    for s in (-1, 1):
        P += [cylx(M, 'blackl', 0.044, 0.026, (hx + s * 0.075, 0.03, hz - 0.145), 30, 0.01), cylx(M, 'gunm', 0.041, 0.02, (hx + s * 0.095, 0.03, hz - 0.145), 30, 0.006)]
    return P, 'vocal booth microphone', {'origin': (0, 0, 0)}


def b_acoustic():
    """a wall of sound treatment: walnut diffuser fins of every depth between fabric panels, light washing out from behind"""
    M, P = Lz(), []
    P += [rb(M, 'black', (3.0, 0.02, 2.2), (0, 0.09, 1.1), 0.002)]
    for s in (-1, 1):
        for j in range(2):
            P += [soft(M, 'char' if j else 'velvet', (0.82, 0.07, 1.04), (s * 1.07, 0.045, 0.55 + j * 1.09), 0.018, 0.07), rb(M, 'warml', (0.84, 0.008, 0.008), (s * 1.07, 0.085, 0.55 + j * 1.09 + 0.533), 0.002)]
    seq = [(k * k) % 13 for k in range(26)]
    for k, q in enumerate(seq):
        x = -0.61 + k * 0.0488
        P += [rb(M, 'walnut', (0.006, 0.13, 2.14), (x - 0.0244, 0.02, 1.1), 0.001), rb(M, 'walnut', (0.0428, 0.012, 2.12), (x, 0.078 - q * 0.0085, 1.1), 0.001)]
    P += [rb(M, 'walnut', (1.3, 0.14, 0.025), (0, 0.018, z), 0.003) for z in (0.02, 2.185)]
    return P, 'studio sound wall', {'origin': (0, 0, 0)}


# =============================================================================== the gym
def b_tread():
    M, P = Lz(), []
    P += [softbox('deck', (0.86, 1.9, 0.14), 0.03, 0.09, M['gunm'], loc=(0, 0, 0.13)), rb(M, 'rubber', (0.55, 1.72, 0.012), (0, -0.0, 0.205), 0.004)]
    for k in range(20):
        P.append(rb(M, 'black', (0.55, 0.006, 0.002), (0, -0.82 + k * 0.086, 0.2115), 0.0005))
    for s in (-1, 1):
        P += [softbox('rl', (0.12, 1.84, 0.025), 0.01, 0.06, M['black'], loc=(s * 0.35, 0, 0.21)), rb(M, 'orangeb', (0.012, 1.6, 0.012), (s * 0.435, 0, 0.15), 0.003), rod(M, 'gunm', [(s * 0.40, 0.74, 0.14), (s * 0.40, 0.70, 0.7), (s * 0.385, 0.62, 1.2), (s * 0.36, 0.58, 1.32)], [0.045, 0.038, 0.035, 0.03], 18), rod(M, 'rubber', [(s * 0.385, 0.62, 1.03), (s * 0.385, 0.3, 1.0), (s * 0.385, 0.12, 0.99)], [0.022, 0.02, 0.018], 16), cyly(M, 'rubber', 0.06, 0.04, (s * 0.3, -0.9, 0.065), 24)]
    P += [at(softbox('head', (0.86, 0.1, 0.52), 0.03, 0.05, M['black'], loc=(0, 0, 0.26)), (0, 0.62, 1.12), RX(-14)), at(rb(M, 'scr2', (0.6, 0.004, 0.32), (0, -0.051, 0.32), 0.001), (0, 0.62, 1.12), RX(-14)), at(rod(M, 'rubber', [(-0.3, -0.16, 0.0), (0, -0.2, 0), (0.3, -0.16, 0)], [0.018, 0.02, 0.018], 14), (0, 0.62, 1.12))]
    for k, m in enumerate(('vu', 'wave', 'pinkn')):
        P += [at(rb(M, m, (0.15, 0.001, 0.012 + 0.02 * k), (-0.19 + k * 0.19, -0.0535, 0.42), 0.0004), (0, 0.62, 1.12), RX(-14))]
    for k in range(26):
        P.append(at(rb(M, 'vu', (0.012, 0.001, 0.02 + 0.08 * abs(math.sin(k * 0.45))), (-0.25 + k * 0.02, -0.0535, 0.25), 0.0004), (0, 0.62, 1.12), RX(-14)))
    P += [at(cyly(M, 'red', 0.02, 0.02, (0, -0.056, 0.09), 20), (0, 0.62, 1.12), RX(-14)), at(softbox('hood', (0.84, 0.34, 0.2), 0.06, 0.05, M['black']), (0, 0.8, 0.24))]
    return P, 'treadmill', {'origin': (0, 0, 0)}


def plates(M, x, y, z, s, sizes):
    P, o = [], 0
    for r, t, m in sizes:
        P += [at(turned(M, m, [(0.026, 0), (r * 0.36, 0), (r * 0.42, t * 0.12), (r * 0.80, t * 0.12), (r * 0.86, 0), (r - 0.006, 0), (r, 0.006), (r, t - 0.006), (r - 0.006, t), (r * 0.86, t), (r * 0.80, t * 0.88), (r * 0.42, t * 0.88), (r * 0.36, t), (0.026, t)], (0, 0, 0), RY(90 * s), 44), (x + s * o, y, z))]
        o += t + 0.003
    return P


def b_rack():
    """a full power rack: laser-cut uprights, a loaded bar on the hooks, a flat bench, plates on their pegs, a pull-up bar"""
    M, P = Lz(), []
    W, H = 1.18, 2.35
    for s in (-1, 1):
        for y in (-0.55, 0.55):
            x = s * W / 2
            P += [rb(M, 'gunm', (0.076, 0.076, H), (x, y, H / 2), 0.008), rb(M, 'brassb', (0.02, 0.0785, 0.05), (x, y, H - 0.1), 0.002)]
            for k in range(24):
                P.append(cyly(M, 'black', 0.0095, 0.0775, (x, y, 0.3 + k * 0.08), 10, 0.001))
            P.append(rb(M, 'gunm', (0.14, 0.14, 0.01), (x, y, 0.005), 0.002))
        P += [rb(M, 'gunm', (0.076, 1.02, 0.076), (s * W / 2, 0, 0.1), 0.008), rb(M, 'gunm', (0.076, 1.02, 0.076), (s * W / 2, 0, H - 0.05), 0.008), cyly(M, 'platin', 0.022, 1.1, (s * W / 2, 0, 0.78), 18), rb(M, 'gunm', (0.05, 0.11, 0.07), (s * W / 2, -0.63, 1.16), 0.008), rb(M, 'rubber', (0.052, 0.07, 0.012), (s * W / 2, -0.64, 1.2), 0.004), rb(M, 'gunm', (0.05, 0.015, 0.14), (s * W / 2, -0.685, 1.2), 0.004)]
        for j, (z, r) in enumerate(((0.5, 0.225), (1.05, 0.19), (1.55, 0.14))):
            P += [cylx(M, 'platin', 0.024, 0.2, (s * (W / 2 + 0.13), 0.55, z), 18)] + plates(M, s * (W / 2 + 0.045), 0.55, z, s, [(r, 0.03, ('black', 'blue', 'forest')[j]), (r, 0.03, ('black', 'blue', 'forest')[j]), (r, 0.03, 'black')])
    P += [rb(M, 'gunm', (W, 0.076, 0.076), (0, 0.55, 0.1), 0.008), rb(M, 'gunm', (W, 0.076, 0.076), (0, 0.55, H - 0.05), 0.008), cylx(M, 'platin', 0.017, W + 0.02, (0, -0.55, H - 0.05), 20), at(letters('LYMAN', 0.11, M['brassb'], (0, 0, 0), depth=0.004, bevel=0.001), (0, 0.508, H - 0.09))]
    P += [cylx(M, 'platin', 0.0145, 1.36, (0, -0.645, 1.222), 22), cylx(M, 'platin', 0.0245, 0.42, (0.9, -0.645, 1.222), 24), cylx(M, 'platin', 0.0245, 0.42, (-0.9, -0.645, 1.222), 24)]
    for s in (-1, 1):
        P += plates(M, s * 0.70, -0.645, 1.222, s, [(0.225, 0.045, 'red'), (0.225, 0.045, 'red'), (0.19, 0.035, 'blue')]) + [cylx(M, 'black', 0.036, 0.035, (s * 0.875, -0.645, 1.222), 24)]
    P += [softbox('bp', (0.31, 1.24, 0.085), 0.03, 0.04, M['blackl'], loc=(0, -0.35, 0.42)), rb(M, 'gunm', (0.07, 1.1, 0.06), (0, -0.35, 0.345), 0.006)]
    for y in (-0.85, 0.15):
        P += [rb(M, 'gunm', (0.06, 0.06, 0.3), (0, y, 0.17), 0.005), rb(M, 'gunm', (0.5, 0.06, 0.04), (0, y, 0.025), 0.006)]
    P.append(rb(M, 'rubber', (2.5, 2.3, 0.012), (0, -0.2, -0.006), 0.004))
    return P, 'power rack', {'origin': (0, 0, 0)}


def b_bike():
    M, P = Lz(), []
    P += [rb(M, 'gunm', (0.55, 0.08, 0.05), (0, y, 0.03), 0.015) for y in (-0.5, 0.52)]
    P += [rod(M, 'gunm', [(0, -0.5, 0.06), (0, -0.1, 0.26), (0, 0.52, 0.06)], [0.03, 0.045, 0.03], 16), rod(M, 'gunm', [(0, -0.12, 0.25), (0, 0.16, 0.72), (0, 0.2, 0.88)], [0.04, 0.035, 0.03], 16), rod(M, 'gunm', [(0, -0.12, 0.25), (0, -0.40, 0.7), (0, -0.47, 0.86)], [0.04, 0.035, 0.03], 16)]
    P += [cylx(M, 'gunm', 0.25, 0.03, (0, -0.42, 0.33), 60, 0.006), cylx(M, 'platin', 0.215, 0.034, (0, -0.42, 0.33), 50, 0.004), cylx(M, 'black', 0.12, 0.05, (0, -0.06, 0.33), 36), cylx(M, 'orangeb', 0.05, 0.056, (0, -0.42, 0.33), 26), softbox('gd', (0.06, 0.56, 0.17), 0.03, 0.04, M['black'], loc=(0.05, -0.23, 0.33))]
    for s, a in ((-1, 0.7), (1, 0.7 + math.pi)):
        px, pz = -0.06 + 0.17 * math.cos(a), 0.33 + 0.17 * math.sin(a)
        P += [rod(M, 'platin', [(s * 0.06, -0.06, 0.33), (s * 0.075, px, pz)], [0.014, 0.011], 12), rb(M, 'gunm', (0.1, 0.1, 0.022), (s * 0.13, px, pz), 0.006), rb(M, 'orangeb', (0.09, 0.02, 0.05), (s * 0.13, px - 0.045, pz + 0.02), 0.006)]
    P += [turned(M, 'platin', [(0, 0), (0.016, 0), (0.016, 0.24), (0, 0.24)], (0, 0.2, 0.80), None, 18), rod(M, 'blackl', [(0, 0.08, 1.045), (0, 0.16, 1.04), (0, 0.26, 1.045), (0, 0.34, 1.055)], [0.022, 0.035, 0.075, 0.06], 24, 1.0), turned(M, 'platin', [(0, 0), (0.016, 0), (0.016, 0.24), (0, 0.24)], (0, -0.47, 0.78), None, 18)]
    P += [pipe(M, 'rubber', [(-0.21, -0.72, 1.06), (-0.22, -0.6, 1.02), (-0.18, -0.49, 1.0), (0.18, -0.49, 1.0), (0.22, -0.6, 1.02), (0.21, -0.72, 1.06)], 0.016, True), at(softbox('sc', (0.56, 0.025, 0.34), 0.01, 0.05, M['black']), (0, -0.62, 1.28), RX(-12)), at(rb(M, 'scr2', (0.53, 0.002, 0.31), (0, -0.0, 0), 0.0006), (0, -0.62 + 0.0135, 1.28), RX(-12)), pipe(M, 'gunm', [(0, -0.49, 1.0), (0, -0.58, 1.16)], 0.014)]
    for k in range(10):
        P.append(at(rb(M, 'wave', (0.03, 0.001, 0.03 + 0.014 * k), (-0.2 + k * 0.044, 0.0015, -0.1 + 0.007 * k), 0.0004), (0, -0.62 + 0.0135, 1.28), RX(-12)))
    return [at(p, (0, 0, 0), RZ(180)) for p in P], 'spin bike', {'origin': (0, 0, 0)}


# =============================================================================== the spa
def b_tub():
    """a sunken-look whirlpool for six in white marble and teak, steps up to it, water moving with bubbles"""
    M, P = Lz(), []
    A, H = 1.45, 0.92
    sq = lambda k, z: C.superellipse(A - k, A - k, 5, 80, 0, 0, z)
    P.append(loft('shell', [sq(0.02, 0.0), sq(0.02, H - 0.09)], M['walnut']))
    path = C.superellipse(A - 0.012, A - 0.012, 5, 720)
    d = [0.0]
    for p, q in zip(path, path[1:] + path[:1]):
        d.append(d[-1] + math.dist(p[:2], q[:2]))
    n = 112
    for k in range(n):
        i = int(np.searchsorted(d, (k + 0.5) * d[-1] / n)) % 720
        p, q0, q1 = path[i], path[i - 3], path[(i + 3) % 720]
        P.append(at(rb(M, 'cedar', (d[-1] / n - 0.006, 0.02, H - 0.13), (0, 0, 0), 0.004), (p[0], p[1], (H - 0.1) / 2 + 0.02), RZ(math.degrees(math.atan2(q1[1] - q0[1], q1[0] - q0[0])))))
    P.append(loft('rim', [sq(0.03, H - 0.09), sq(-0.03, H - 0.08), sq(-0.04, H - 0.04), sq(-0.03, H - 0.005), sq(-0.01, H), sq(0.24, H), sq(0.262, H - 0.008), sq(0.27, H - 0.03)], M['whitem']))
    P.append(loft('bowl', [sq(0.268, H - 0.03), sq(0.29, H - 0.42), sq(0.33, H - 0.45), sq(0.66, H - 0.47), sq(0.70, H - 0.5), sq(0.74, 0.12), sq(0.8, 0.09)], M['pearl'], cap_end=True))
    P.append(loft('water', [sq(0.27, H - 0.12), sq(0.6, H - 0.115), sq(1.0, H - 0.122)], M['tubw'], cap_end=True))
    rnd = random.Random(3)
    for k in range(190):
        a, r = rnd.random() * TAU, 0.95 * math.sqrt(rnd.random())
        q = rnd.uniform(0.008, 0.028)
        P.append(turned(M, 'foamw', [(q, 0), (q * 0.8, q * 0.45), (q * 0.35, q * 0.68), (0, q * 0.72)], (r * math.cos(a), r * math.sin(a), H - 0.119), None, 10))
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        p = np.array((math.cos(a), math.sin(a))) * 1.10
        P += [at(turned(M, 'platin', [(0, 0), (0.035, 0), (0.03, 0.012), (0.016, 0.008), (0, 0.004)], (0, 0, 0), RZ(math.degrees(a) - 90) @ RX(90), 20), (p[0], p[1], H - 0.24))]
        P.append(at(soft(M, 'char', (0.34, 0.07, 0.15), (0, 0, 0), 0.03, 0.03), (p[0] * 1.06, p[1] * 1.06, H + 0.055), RZ(math.degrees(a) - 90) @ RX(-10)) if k % 2 == 0 else turned(M, 'warml', [(0, 0), (0.03, 0), (0.028, 0.006), (0, 0.008)], (p[0], p[1], H - 0.5), None, 16))
    for i in range(3):
        P += [rb(M, 'cedar', (1.2, 0.28, 0.035), (0, -A - 0.17 - i * 0.27, 0.72 - i * 0.235), 0.007), rb(M, 'walnut', (1.16, 0.25, 0.7 - i * 0.235), (0, -A - 0.17 - i * 0.27, (0.7 - i * 0.235) / 2), 0.004), rb(M, 'warml', (1.1, 0.006, 0.008), (0, -A - 0.17 - i * 0.27 - 0.127, 0.69 - i * 0.235), 0.002)]
    P += [pipe(M, 'platin', [(0.68, -A - 0.72, 0), (0.68, -A - 0.72, 0.98), (0.68, -A - 0.6, 1.12), (0.68, -A + 0.1, 1.55), (0.68, -A + 0.2, 1.5), (0.68, -A + 0.2, H)], 0.02, True), at(soft(M, 'pearl2', (0.4, 0.26, 0.09), (0, 0, 0), 0.03, 0.03), (-1.2, 1.2, H + 0.045), RZ(45))]
    return P, 'whirlpool', {'origin': (0, 0, 0)}


def b_sauna():
    """a cedar sauna behind glass: two benches, a stove of hot stones, a bucket and ladle, light under the benches"""
    M, P = Lz(), []
    W, Dp, H = 2.6, 1.9, 2.3
    for k in range(17):
        z = 0.06 + k * 0.134
        P += [rb(M, 'cedar', (W, 0.022, 0.13), (0, Dp / 2 - 0.011, z + 0.06), 0.004)] + [rb(M, 'cedar', (0.022, Dp, 0.13), (s * (W / 2 - 0.011), 0, z + 0.06), 0.004) for s in (-1, 1)]
    P += [rb(M, 'walnut', (W + 0.04, Dp + 0.04, 0.05), (0, 0, 0.025), 0.006), rb(M, 'walnut', (W + 0.04, Dp + 0.04, 0.07), (0, 0, H + 0.035), 0.008)]
    for i, (y, z, d) in enumerate(((0.58, 0.92, 0.62), (0.02, 0.48, 0.5))):
        for k in range(6):
            P.append(rb(M, 'cedar', (W - 0.7 if i else W - 0.05, d / 6 - 0.012, 0.03), (0.32 if i else 0, y - d / 2 + (k + 0.5) * d / 6, z), 0.006))
        P += [rb(M, 'cedar', (W - 0.7 if i else W - 0.05, 0.024, 0.09), (0.32 if i else 0, y - d / 2 + 0.02, z - 0.06), 0.005), rb(M, 'warml', (W - 0.8, 0.012, 0.01), (0.32 if i else 0, y - d / 2 + 0.05, z - 0.03), 0.002)]
        for s in (-1, 1):
            P.append(rb(M, 'cedar', (0.05, d - 0.04, z - 0.07), (s * (W / 2 - 0.4) + (0.32 if i else 0), y, (z - 0.03) / 2 + 0.03), 0.004))
    sx, sy = -W / 2 + 0.34, -0.42                            # the stove and its stones
    P += [rb(M, 'gunm', (0.44, 0.38, 0.55), (sx, sy, 0.35), 0.012), rb(M, 'warml', (0.3, 0.004, 0.1), (sx, sy - 0.192, 0.22), 0.002)]
    rnd = random.Random(2)
    for k in range(46):
        r = rnd.uniform(0.035, 0.06)
        P.append(at(softbox('st', (r * 2, r * 1.6, r * 1.4), r * 0.6, 0.03, M['rock']), (sx + rnd.uniform(-0.17, 0.17), sy + rnd.uniform(-0.14, 0.14), 0.64 + rnd.uniform(0, 0.1)), RZ(rnd.uniform(0, 180)) @ RX(rnd.uniform(-30, 30))))
    for k in range(9):
        P.append(rb(M, 'cedar', (0.02, 0.02, 0.72), (sx + 0.27, sy - 0.2 + k * 0.05, 0.42), 0.004))
    P += [turned(M, 'cedar', [(0, 0), (0.10, 0), (0.125, 0.2), (0.115, 0.2), (0.095, 0.015), (0, 0.015)], (0.75, 0.02, 0.495), None, 24), turned(M, 'brassb', [(0.112, 0.06), (0.114, 0.06), (0.116, 0.085), (0.112, 0.085)], (0.75, 0.02, 0.495), None, 24), rod(M, 'cedar', [(0.72, 0.02, 0.6), (0.95, -0.02, 0.86)], [0.011, 0.012], 10), at(soft(M, 'pearl2', (0.5, 0.3, 0.07), (0, 0, 0), 0.025, 0.03), (-0.6, 0.6, 0.975), RZ(6))]
    yf = -Dp / 2 + 0.02                                      # the glass front and its door
    for x0, x1 in ((-W / 2 + 0.03, -0.42), (0.42, W / 2 - 0.03)):
        P.append(rb(M, 'clear', (x1 - x0, 0.01, H - 0.12), ((x0 + x1) / 2, yf, H / 2 + 0.03), 0.002))
    P += [rb(M, 'clear', (0.8, 0.01, H - 0.16), (0, yf - 0.012, H / 2 + 0.02), 0.002), pipe(M, 'cedar', [(0.32, yf - 0.07, 0.8), (0.32, yf - 0.07, 1.4)], 0.018), rb(M, 'platin', (0.05, 0.03, 0.09), (-0.4, yf - 0.012, 0.35), 0.004), rb(M, 'platin', (0.05, 0.03, 0.09), (-0.4, yf - 0.012, 1.95), 0.004)]
    return P, 'sauna', {'origin': (0, 0, 0)}


def b_massage():
    M, P = Lz(), []
    P += [softbox('top', (0.74, 1.95, 0.11), 0.045, 0.05, M['linen'], loc=(0, 0, 0.72)), softbox('base', (0.7, 1.86, 0.06), 0.02, 0.07, M['walnut'], loc=(0, 0, 0.64)), rb(M, 'walnut', (0.56, 1.5, 0.5), (0, 0, 0.35), 0.01), rb(M, 'gunm', (0.6, 1.56, 0.08), (0, 0, 0.05), 0.008), softbox('tw', (0.78, 1.05, 0.03), 0.012, 0.05, M['pearl2'], loc=(0, -0.36, 0.785)), softbox('fold', (0.8, 0.16, 0.05), 0.022, 0.04, M['velvet'], loc=(0, 0.14, 0.80))]
    for k in range(2):
        P += [at(turned(M, 'pearl2', [(0, -0.2), (0.05, -0.2), (0.056, -0.19), (0.056, 0.19), (0.05, 0.2), (0, 0.2)], (0, 0, 0), RY(90), 26), (0, -0.66 + k * 0.115, 0.855))]
    P.append(at(turned(M, 'pearl2', [(0, -0.2), (0.05, -0.2), (0.056, -0.19), (0.056, 0.19), (0.05, 0.2), (0, 0.2)], (0, 0, 0), RY(90), 26), (0, -0.6, 0.952)))
    ring = [(0.10 * math.cos(TAU * k / 30), 1.11 + 0.12 * math.sin(TAU * k / 30), 0.74) for k in range(30)]
    P += [C.poly_tube('face', ring, 0.045, M['linen'], sides=14), rod(M, 'platin', [(0, 0.9, 0.69), (0, 1.0, 0.68)], [0.018, 0.018], 12)]
    for k, r in enumerate((0.045, 0.036, 0.027)):
        P.append(at(softbox('hs', (r * 2, r * 1.7, r * 0.8), r * 0.36, 0.012, M['lacq']), (0.2, 0.45, 0.79 + (0, 0.036, 0.064)[k]), RZ(k * 25)))
    return P, 'massage table', {'origin': (0, 0, 0)}


# =============================================================================== Elisa's studio
def b_cut():
    """the cutting table: a cork-topped 2.8 m table over drawers, cloth laid out with its paper pattern, shears, tape, weights, chalk, sketches"""
    M, P = Lz(), []
    W, Dp, H = 2.8, 1.4, 0.92
    P += [rb(M, 'walnut', (W, Dp, 0.05), (0, 0, H - 0.03), 0.008), rb(M, 'cork', (W - 0.06, Dp - 0.06, 0.008), (0, 0, H - 0.003), 0.002)]
    for s in (-1, 1):
        P += [rb(M, 'pearl', (0.9, 1.1, 0.72), (s * 0.82, 0, 0.5), 0.008), rb(M, 'gunm', (0.82, 1.02, 0.12), (s * 0.82, 0, 0.07), 0.006)]
        for q in (-1, 1):
            for k in range(4):
                z = 0.24 + k * 0.175
                P += [rb(M, 'pearl', (0.86, 0.018, 0.165), (s * 0.82, q * 0.556, z), 0.004), rb(M, 'brassb', (0.22, 0.014, 0.012), (s * 0.82, q * 0.575, z + 0.045), 0.004)]
    # the cloth, falling over the front edge
    rg = []
    for k in range(40):
        t = k / 39
        y = 0.45 - t * 1.5
        z = H + 0.006
        if y < -Dp / 2:
            z, y = H + 0.004 - (-Dp / 2 - y), -Dp / 2 - 0.012
        rg.append([(-1.05 + 1.75 * j / 40, y - (0.018 * math.sin(j * 0.75 + t * 3) + 0.015 if z < H - 0.01 else 0), z + (0.004 * math.sin(j * 0.6) * math.sin(k * 0.5) + 0.004 if z > H else 0)) for j in range(41)])
    o = loft('cloth', rg, M['silk1'], closed=False)
    C.solidify(o, 0.002, 0)
    P.append(o)
    pat = lambda pts, x, y, r: at(plate(M, 'manila', pts, (), 0.002, 0.0004), (x, y, H + 0.0125), RZ(r) @ RX(90))
    P += [pat([(-0.2, -0.32), (0.2, -0.3), (0.17, 0.05, 1), (0.22, 0.16, 1), (0.12, 0.3), (0.05, 0.27, 1), (-0.05, 0.27, 1), (-0.14, 0.3), (-0.23, 0.14, 1), (-0.17, 0.02, 1)], -0.55, 0.05, 4), pat([(-0.1, -0.3), (0.12, -0.3), (0.19, 0.12), (0.09, 0.25, 1), (-0.02, 0.28, 1), (-0.16, 0.12)], 0.12, 0.02, -8)]
    for x, y in ((-0.6, 0.2), (-0.5, -0.15), (0.12, 0.14), (0.16, -0.18)):
        P.append(turned(M, 'brassb', [(0, 0), (0.028, 0), (0.03, 0.004), (0.03, 0.022), (0.022, 0.028), (0, 0.028)], (x, y, H + 0.013), None, 24))
    for s in (-1, 1):                                        # the shears
        P += [at(plate(M, 'platin', [(0, 0), (0.014, 0.02), (0.004, 0.17), (-0.004, 0.02)], (), 0.003, 0.0006), (0.62, -0.1, H + 0.014 + (s > 0) * 0.003), RZ(35) @ RY(0) @ RX(90) @ RY(s * 9)), at(C.poly_tube('hd', [(s * 0.02 + 0.018 * math.cos(TAU * k / 20), 0.0, -0.06 + 0.035 * math.sin(TAU * k / 20)) for k in range(20)], 0.006, M['black']), (0.62, -0.1, H + 0.016), RZ(35) @ RX(90))]
    P.append(tube('tape', [(0.9 + 0.18 * math.cos(a) * (1 - a * 0.06), 0.1 + 0.12 * math.sin(a * 1.3), H + 0.006 + 0.0012 * a) for a in np.linspace(0, 8, 40)], radius=0.006, mat=M['silk3'], res=3, bevel_res=1))
    P.append(rb(M, 'clear', (0.5, 0.06, 0.004), (0.95, -0.42, H + 0.005), 0.001))
    for k, (x, r) in enumerate(((1.05, 8), (0.78, -7), (1.18, -16))):
        P.append(at(rb(M, 'paper', (0.21, 0.297, 0.0012), (0, 0, 0), 0.0003), (x, 0.42 - k * 0.05, H + 0.004 + k * 0.002), RZ(r)))
        fg = [(0, 0.12, 0.013), (0, 0.095, 0.005), (-0.012, 0.085, 0.004), (-0.02, 0.05, 0.004), (0.012, 0.085, 0.004), (0.022, 0.045, 0.004)]
        P.append(at(plate(M, ('silk2', 'silk5', 'wine')[k], [(-0.016, 0.085), (0.016, 0.085), (0.012, 0.03), (0.05 + 0.01 * k, -0.115), (-0.045, -0.11), (-0.012, 0.03)], (), 0.0012, 0.0002), (x, 0.42 - k * 0.05, H + 0.0055 + k * 0.002), RZ(r) @ RX(90)))
        P.append(at(turned(M, 'tanl', [(0, 0), (0.0115, 0), (0, 0.0012)], (0, 0.104, 0), None, 14), (x, 0.42 - k * 0.05, H + 0.005 + k * 0.002), RZ(r)))
    P += [turned(M, 'pearl', [(0, 0), (0.04, 0), (0.043, 0.1), (0.039, 0.1), (0.037, 0.008), (0, 0.008)], (1.27, 0.12, H), None, 24)]
    for k in range(9):
        a = k * 0.7
        P.append(rod(M, ('red', 'blue', 'forest', 'silk3', 'black', 'silk5', 'orangeb', 'silk2', 'pearl')[k], [(1.27 + 0.015 * math.cos(a), 0.12 + 0.015 * math.sin(a), H + 0.01), (1.27 + 0.034 * math.cos(a), 0.12 + 0.034 * math.sin(a), H + 0.17), (1.27 + 0.036 * math.cos(a), 0.12 + 0.036 * math.sin(a), H + 0.182)], [0.0038, 0.0038, 0.0008], 7))
    return P, 'cutting table', {'origin': (0, 0, 0)}


def b_bolts():
    """a wall of cloth: rolls of silk, wool and lace on brass poles, trims and spools in the cubbies below"""
    M, P = Lz(), []
    W, H = 3.0, 2.5
    P += [rb(M, 'walnut', (W, 0.02, H), (0, 0.2, H / 2), 0.002)] + [rb(M, 'walnut', (0.04, 0.42, H), (x, 0, H / 2), 0.004) for x in (-W / 2 + 0.02, 0, W / 2 - 0.02)] + [rb(M, 'walnut', (W, 0.42, 0.04), (0, 0, z), 0.004) for z in (0.06, 0.72, H - 0.02)]
    cs = ['silk1', 'silk4', 'silk2', 'silk3', 'silk5', 'wine', 'velvet', 'linen', 'char', 'boucle', 'crimson', 'plaid']
    rnd = random.Random(11)
    for j in range(5):
        for s in (-1, 1):
            z, m = 0.92 + j * 0.335, cs[(j * 2 + (s > 0) * 5 + 1) % 12]
            r = rnd.uniform(0.09, 0.125)
            x = s * W / 4
            P += [cylx(M, m, r, 1.3, (x, -0.02, z), 40, 0.012), cylx(M, 'brassb', 0.016, 1.42, (x, -0.02, z), 14), cylx(M, 'card', 0.03, 1.33, (x, -0.02, z), 18)]
            w, l = 1.26, rnd.uniform(0.12, 0.22)              # the loose end hanging off the roll
            rg = [[(x - w / 2 + w * q / 24, -0.02 - r - 0.003 - 0.006 * math.sin(q * 0.9 + j) * (k / 5), z - l * k / 5) for q in range(25)] for k in range(6)]
            o = loft('fl', rg, M[m], closed=False)
            C.solidify(o, 0.002, 0)
            P.append(o)
    for i in range(12):
        x0 = -W / 2 + 0.05 + i * 0.244
        if i % 3 == 0 and 0 < i:
            P.append(rb(M, 'walnut', (0.02, 0.4, 0.62), (x0 - 0.01, 0, 0.39), 0.003))
        for q in range(2):
            for k in range(3):
                m = cs[(i * 5 + k * 3 + q) % 11]
                P += [turned(M, 'pearl', [(0, 0), (0.034, 0), (0.034, 0.006), (0.012, 0.012), (0.012, 0.12), (0.034, 0.126), (0.034, 0.132), (0, 0.132)], (x0 + 0.055 + q * 0.105, -0.1, 0.08 + k * 0.2), None, 20), turned(M, m, [(0.012, 0.012), (0.029, 0.016), (0.031, 0.066), (0.029, 0.116), (0.012, 0.12)], (x0 + 0.055 + q * 0.105, -0.1, 0.08 + k * 0.2), None, 22)]
    P += [rb(M, 'walnut', (W - 0.08, 0.36, 0.015), (0, 0, z), 0.002) for z in (0.272, 0.472)] + [rb(M, 'warml', (W - 0.12, 0.012, 0.01), (0, -0.18, H - 0.046), 0.002)]
    return P, 'wall of cloth', {'origin': (0, 0, 0)}


def b_sew():
    """the sewing station: a white table with a black and gold machine, a dress half made under its needle, a lamp on an arm"""
    M, P = Lz(), []
    H = 0.76
    P += [rb(M, 'pearl', (1.5, 0.7, 0.035), (0, 0, H - 0.018), 0.008)] + [rod(M, 'brassb', [(s * 0.68, q * 0.28, H - 0.03), (s * 0.70, q * 0.30, 0)], [0.017, 0.012], 14) for s in (-1, 1) for q in (-1, 1)] + [rb(M, 'pearl', (0.42, 0.5, 0.16), (0.48, 0, H - 0.115), 0.006), rb(M, 'brassb', (0.14, 0.012, 0.01), (0.48, -0.257, H - 0.11), 0.003)]
    x, y = -0.12, 0.05
    P += [softbox('bed', (0.42, 0.19, 0.075), 0.015, 0.03, M['lacq'], loc=(x, y, H + 0.037)), softbox('col', (0.10, 0.14, 0.25), 0.03, 0.025, M['lacq'], loc=(x + 0.155, y, H + 0.18)), softbox('arm', (0.40, 0.12, 0.10), 0.035, 0.025, M['lacq'], loc=(x + 0.005, y, H + 0.285)), softbox('hd', (0.09, 0.115, 0.17), 0.025, 0.025, M['lacq'], loc=(x - 0.145, y, H + 0.245)),
          cylx(M, 'platin', 0.062, 0.02, (x + 0.222, y, H + 0.275), 36, 0.005), cylx(M, 'lacq', 0.03, 0.026, (x + 0.226, y, H + 0.275), 26), at(letters('ELISA', 0.038, M['brassb'], (0, 0, 0), font=S_SERIF, depth=0.001, bevel=0.0003), (x + 0.02, y - 0.0615, H + 0.272)), pipe(M, 'platin', [(x - 0.145, y - 0.01, H + 0.165), (x - 0.145, y - 0.01, H + 0.08)], 0.004), rb(M, 'platin', (0.02, 0.03, 0.004), (x - 0.145, y - 0.012, H + 0.083), 0.001), rb(M, 'platin', (0.16, 0.12, 0.003), (x - 0.13, y, H + 0.0765), 0.001), cyly(M, 'brassb', 0.012, 0.014, (x - 0.145, y - 0.062, H + 0.265), 18, 0.002)]
    for k, m in enumerate(('silk1', 'silk3')):
        P += [turned(M, m, [(0, 0), (0.017, 0), (0.019, 0.02), (0.016, 0.05), (0, 0.05)], (x + 0.05 + k * 0.06, y + 0.02, H + 0.335), None, 18)]
    rg = []
    for k in range(34):
        t = k / 33
        yy = 0.17 - 0.62 * t
        z = H + 0.081 if abs(yy - y) < 0.1 else H + 0.006 + 0.075 * max(0, 1 - (abs(yy - y) - 0.1) / 0.07) ** 2
        if yy < -0.35:
            z, yy = H - (-0.35 - yy) * 4.2, -0.362
        rg.append([(-0.62 + 0.62 * j / 30, yy - (0.03 * math.sin(j * 0.8 + k * 0.1) * min(1, (H - z) * 6) if z < H else 0), z + (0.007 * math.sin(j * 0.9) * math.sin(k * 0.7) if z > H + 0.004 and abs(yy - y) > 0.12 else 0)) for j in range(31)])
    o = loft('dr', rg, M['silk2'], closed=False)
    C.solidify(o, 0.002, 0)
    P.append(o)
    P += [turned(M, 'brassb', [(0, 0), (0.07, 0), (0.07, 0.01), (0, 0.016)], (0.58, 0.2, H), None, 26), pipe(M, 'brassb', [(0.58, 0.2, H), (0.56, 0.22, H + 0.32), (0.34, 0.12, H + 0.52)], 0.008), at(turned(M, 'brassb', [(0.012, 0.05), (0.03, 0.045), (0.06, 0), (0.057, 0), (0.028, 0.04), (0, 0.045)], (0, 0, 0), None, 26), (0.33, 0.11, H + 0.47), RY(12)), turned(M, 'warml', [(0, 0), (0.022, 0.004), (0.02, 0.03), (0, 0.035)], (0.335, 0.11, H + 0.475), None, 16)]
    P += [ball(M, 'red', 0.034, (0.42, -0.12, H + 0.03), 24)] + [rod(M, 'platin', [(0.42 + 0.03 * math.cos(k * 2.4) * math.sin(0.2 + k * 0.05), -0.12 + 0.03 * math.sin(k * 2.4) * math.sin(0.2 + k * 0.05), H + 0.03 + 0.03 * math.cos(0.2 + k * 0.05)), (0.42 + 0.052 * math.cos(k * 2.4) * math.sin(0.2 + k * 0.05), -0.12 + 0.052 * math.sin(k * 2.4) * math.sin(0.2 + k * 0.05), H + 0.03 + 0.052 * math.cos(0.2 + k * 0.05))], [0.0007, 0.0007], 5) for k in range(18)]
    return P, 'sewing table', {'origin': (0, 0, 0)}


# =============================================================================== the roof bar, the laundry, the arcade
def bottle(M, m, x, y, z, k):
    h, r = 0.25 + 0.05 * ((k * 5) % 3) / 2, 0.034 + 0.005 * ((k * 3) % 3) / 2
    if k % 4 == 1:
        prof = [(0, 0), (r, 0), (r * 1.02, h * 0.45), (r * 0.75, h * 0.62), (0.014, h * 0.78), (0.013, h), (0, h)]
    elif k % 4 == 2:
        prof = [(0, 0), (r * 1.1, 0), (r * 1.15, h * 0.3), (r * 1.1, h * 0.55), (0.02, h * 0.62), (0.015, h * 0.9), (0, h * 0.9)]
    else:
        prof = [(0, 0), (r, 0), (r, h * 0.6), (r * 0.8, h * 0.68), (0.013, h * 0.76), (0.013, h), (0, h)]
    t = prof[-1][1]
    return [turned(M, m, prof, (x, y, z), None, 16), turned(M, ('brassb', 'black', 'wine')[k % 3], [(0, 0), (0.0155, 0), (0.0155, 0.028), (0, 0.028)], (x, y, z + t - 0.012), None, 12), turned(M, ('paper', 'black', 'silk3')[k % 3], [(r * 1.012, h * 0.14), (r * 1.02, h * 0.15), (r * 1.02, h * 0.42), (r * 1.012, h * 0.43)], (x, y, z), None, 16) if k % 4 != 2 else turned(M, 'brassb', [(r * 1.13, h * 0.2), (r * 1.17, h * 0.22), (r * 1.17, h * 0.4), (r * 1.13, h * 0.42)], (x, y, z), None, 16)]


def b_bar():
    """the roof bar: a black marble counter on fluted walnut with a brass rail, a lit back wall of bottles, taps, a sink, glasses hanging"""
    M, P = Lz(), []
    W = 4.4
    P += [rb(M, 'blackm', (W, 0.72, 0.05), (0, -0.62, 1.085), 0.008), rb(M, 'walnut', (W - 0.12, 0.46, 1.03), (0, -0.55, 0.545), 0.004), rb(M, 'warml', (W - 0.2, 0.012, 0.012), (0, -0.80, 1.045), 0.002), cylx(M, 'brassb', 0.021, W - 0.1, (0, -0.95, 0.19), 20)]
    for k in range(88):
        P.append(turned(M, 'walnut', [(0, 0.09), (0.0235, 0.09), (0.0235, 1.03), (0, 1.03)], (-W / 2 + 0.085 + k * (W - 0.17) / 87, -0.782, 0), None, 10))
    for k in range(5):
        P.append(pipe(M, 'brassb', [(-W / 2 + 0.2 + k * (W - 0.4) / 4, -0.95, 0.19), (-W / 2 + 0.2 + k * (W - 0.4) / 4, -0.79, 0.19)], 0.010))
    P += [rb(M, 'walnut', (W, 0.42, 0.88), (0, 0.72, 0.44), 0.006), rb(M, 'blackm', (W + 0.02, 0.46, 0.035), (0, 0.71, 0.897), 0.006), rb(M, 'smoke', (W, 0.012, 1.45), (0, 0.925, 1.66), 0.002), rb(M, 'walnut', (W, 0.02, 1.5), (0, 0.942, 1.66), 0.002)]
    for k in range(6):
        x = -W / 2 + (k + 0.5) * W / 6
        P += [rb(M, 'smoke' if k in (2, 3) else 'walnut', (W / 6 - 0.012, 0.02, 0.8), (x, 0.505, 0.45), 0.004), rb(M, 'brassb', (0.012, 0.016, 0.3), (x + W / 12 - 0.05, 0.488, 0.6), 0.004)]
    for x in (-W / 2 + 0.012, -W / 6, W / 6, W / 2 - 0.012):
        P.append(rb(M, 'brassb', (0.02, 0.3, 1.48), (x, 0.79, 1.655), 0.003))
    cs = ('amberg', 'clearb', 'greeng', 'blueg', 'amberg', 'clearb')
    for j in range(3):
        z = 1.13 + j * 0.42
        P += [rb(M, 'clear', (W - 0.04, 0.26, 0.012), (0, 0.79, z), 0.002), rb(M, 'warml', (W - 0.06, 0.008, 0.008), (0, 0.91, z - 0.012), 0.002)]
        for k in range(30):
            x = -W / 2 + 0.11 + k * (W - 0.22) / 29
            if min(abs(x - q) for q in (-W / 6, W / 6)) < 0.06:
                continue
            P += bottle(M, cs[(k * 7 + j * 3) % 6], x, 0.80 + 0.03 * ((k * 3) % 2), z + 0.006, k + j * 5)
    P += [turned(M, 'platin', [(0, 0), (0.05, 0), (0.05, 0.01), (0.03, 0.02), (0.03, 0.26), (0, 0.27)], (-1.1, -0.55, 1.11), None, 26), cylx(M, 'platin', 0.03, 0.4, (-1.1, -0.55, 1.36), 22)]
    for k in range(3):
        x = -1.23 + k * 0.13
        P += [pipe(M, 'platin', [(x, -0.57, 1.35), (x, -0.64, 1.34), (x, -0.645, 1.27)], 0.008), turned(M, ('wine', 'lacq', 'velvet')[k], [(0, 0), (0.012, 0), (0.02, 0.09), (0.016, 0.13), (0, 0.135)], (x, -0.55, 1.385), None, 16)]
    for k in range(12):                                      # tumblers stacked by the taps, coupes hanging from a brass rack
        P.append(turned(M, 'crys', [(0, 0), (0.034, 0), (0.038, 0.004), (0.04, 0.085), (0.0375, 0.085), (0.0355, 0.01), (0, 0.009)], (0.5 + (k % 6) * 0.095, -0.5 + (k // 6) * 0.1, 1.11), None, 20))
    P += [soft(M, 'char', (0.6, 0.12, 0.012), (-0.2, -0.88, 1.116), 0.004, 0.03), turned(M, 'platin', [(0, 0), (0.036, 0), (0.044, 0.13), (0.04, 0.15), (0.02, 0.19), (0.02, 0.215), (0, 0.22)], (-0.35, -0.6, 1.11), None, 26), turned(M, 'blackm', [(0, 0), (0.07, 0), (0.10, 0.06), (0.095, 0.06), (0.065, 0.01), (0, 0.01)], (0.1, -0.62, 1.11), None, 28)]
    for k in range(7):
        a = k * 2.4
        P.append(ball(M, 'lemon' if k % 2 else 'lime2', 0.027, (0.1 + 0.045 * math.cos(a) * (k < 6), -0.62 + 0.045 * math.sin(a) * (k < 6), 1.15 + (0.03 if k == 6 else 0)), 16))
    return P, 'roof bar', {'origin': (0, 0, 0)}


def b_laundry():
    """the laundry run: washer and dryer set into white cabinets under a stone top, a sink, folded towels, baskets, shirts on a rail"""
    M, P = Lz(), []
    W = 3.4
    P += [rb(M, 'whitem', (W, 0.66, 0.035), (0, 0, 0.917), 0.006), rb(M, 'pearl', (W, 0.6, 0.8), (0, 0.02, 0.5), 0.004), rb(M, 'gunm', (W - 0.04, 0.5, 0.1), (0, 0.04, 0.05), 0.004), rb(M, 'pearl', (W, 0.36, 0.72), (0, 0.14, 1.96), 0.006)]
    for i, x in enumerate((-1.36, -0.70)):
        P += [softbox('wm', (0.62, 0.05, 0.8), 0.02, 0.06, M['gunm'], loc=(x, -0.295, 0.5)), at(turned(M, 'platin', [(0.175, 0), (0.225, 0), (0.23, 0.012), (0.22, 0.028), (0.18, 0.03), (0.172, 0.018), (0.175, 0)], (0, 0, 0), RX(90), 56), (x, -0.318, 0.44)), at(turned(M, 'smoke', [(0, 0.012), (0.1, 0.02), (0.174, 0.02), (0.174, 0.012), (0, 0.004)], (0, 0, 0), RX(90), 48), (x, -0.318, 0.44)), rb(M, 'black', (0.56, 0.006, 0.09), (x, -0.322, 0.83), 0.003), rb(M, 'scr2', (0.14, 0.002, 0.045), (x + 0.12, -0.3262, 0.83), 0.0005), cyly(M, 'platin', 0.03, 0.022, (x - 0.06, -0.335, 0.83), 28)]
    for k in range(3):
        x = -0.36 + 0.02 + k * 0.68 + 0.33
        P += U.panel(M, 'pearl', 0.66, 0.78, x, -0.29, 0.11) + [rb(M, 'brassb', (0.18, 0.016, 0.012), (x, -0.32, 0.80), 0.004)]
    for k in range(5):
        x = -W / 2 + (k + 0.5) * W / 5
        P += U.panel(M, 'pearl', W / 5 - 0.012, 0.7, x, -0.05, 1.61) + [rb(M, 'brassb', (0.012, 0.016, 0.16), (x + 0.26, -0.075, 1.72), 0.004)]
    P += [rb(M, 'pearl', (0.62, 0.46, 0.01), (0.72, -0.02, 0.937), 0.004), rb(M, 'grey', (0.52, 0.36, 0.012), (0.72, -0.02, 0.9365), 0.004), pipe(M, 'brassb', [(0.72, 0.24, 0.93), (0.72, 0.24, 1.26), (0.72, 0.16, 1.32), (0.72, 0.06, 1.28), (0.72, 0.06, 1.2)], 0.013, True)]
    for i, (x, ms) in enumerate(((-1.1, ('pearl2', 'velvet', 'pearl2', 'silk3', 'pearl2')), (-0.62, ('char', 'pearl2', 'wine', 'pearl2')))):
        for k, m in enumerate(ms):
            P.append(at(soft(M, m, (0.38, 0.28, 0.05), (0, 0, 0), 0.022, 0.03), (x, 0.02, 0.96 + k * 0.05), RZ((k * 37) % 7 - 3)))
    P += [cylx(M, 'brassb', 0.012, 1.0, (1.18, 0.0, 1.56), 14)]
    for k, m in enumerate(('silk4', 'silk2', 'pearl2', 'silk5')):
        x = 0.85 + k * 0.19
        P += [pipe(M, 'brassb', [(x, 0, 1.575), (x, 0.0, 1.52)], 0.003), at(plate(M, m, [(0, 0.0), (0.2, -0.06), (0.21, -0.12), (0.17, -0.14), (0.165, -0.55), (-0.165, -0.55), (-0.17, -0.14), (-0.21, -0.12), (-0.2, -0.06)], (), 0.03, 0.012), (x, 0, 1.52), RZ(82))]
    for x in (1.28,):
        P += [turned(M, 'card', [(0, 0), (0.16, 0), (0.21, 0.3), (0.215, 0.31), (0.2, 0.31), (0.15, 0.015), (0, 0.015)], (x, -0.62, 0), None, 34), ball(M, 'plaid', 0.15, (x, -0.62, 0.23), 26), soft(M, 'silk1', (0.2, 0.16, 0.1), (x + 0.03, -0.66, 0.34), 0.045, 0.03)]
    return P, 'laundry', {'origin': (0, 0, 0)}


def b_arcade():
    """an upright arcade cabinet of his own: HILLTOP HOOPS on the marquee, two sticks, twelve buttons, a coin door"""
    M, P = Lz(), []
    side = [(0.36, 0), (0.36, 1.86), (-0.2, 1.86), (-0.32, 1.78), (-0.3, 1.62), (-0.14, 1.5), (-0.05, 1.12), (-0.40, 0.98), (-0.40, 0.88), (-0.26, 0.78), (-0.26, 0)]
    for s in (-1, 1):
        P += [at(plate(M, 'lacq', side, (), 0.022, 0.004), (s * 0.345, 0, 0), RZ(90)), tube('trim', [(s * 0.357, a, b) for a, b in side[1:]], radius=0.006, mat=M['pinkn'], res=1, bevel_res=2, smooth_path=False)]
        for k in range(3):
            P.append(at(plate(M, ('orangeb', 'silk5', 'silk3')[k], [(-0.2 + k * 0.05, 0.1 + k * 0.1), (0.3, 0.55 + k * 0.1), (0.3, 0.63 + k * 0.1), (-0.2 + k * 0.05, 0.18 + k * 0.1)], (), 0.004, 0.0006), (s * 0.358, 0, 0), RZ(90)))
    P += [rb(M, 'lacq', (0.67, 0.02, 0.78), (0, -0.25, 0.39), 0.003), rb(M, 'black', (0.67, 0.58, 0.02), (0, 0.07, 1.85), 0.003), rb(M, 'black', (0.67, 0.02, 1.85), (0, 0.35, 0.925), 0.003), at(rb(M, 'warml', (0.67, 0.012, 0.17), (0, 0, 0), 0.003), (0, -0.312, 1.70), RX(7)), at(letters('HILLTOP HOOPS', 0.072, M['wine'], (0, 0, 0), depth=0.002, bevel=0.0005), (0, -0.322, 1.675), RX(7)),
          at(rb(M, 'black', (0.67, 0.02, 0.42), (0, 0, 0), 0.004), (0, -0.09, 1.31), RX(-13)), at(rb(M, 'scr2', (0.52, 0.004, 0.37), (0, 0, 0), 0.002), (0, -0.103, 1.312), RX(-13)), at(rb(M, 'gunm', (0.67, 0.36, 0.02), (0, 0, 0), 0.004), (0, -0.215, 1.055), RX(21))]
    scr = lambda p: at(at(p, (0, 0, 0)), (0, -0.1065, 1.312), RX(-13))
    P += [scr(rb(M, 'wave', (0.52, 0.001, 0.09), (0, 0, -0.14), 0.0003)), scr(rb(M, 'pinkn', (0.003, 0.0012, 0.2), (0.2, 0, -0.0), 0.0003)), scr(rb(M, 'warml', (0.012, 0.0012, 0.09), (0.185, 0, 0.09), 0.0003)), scr(rb(M, 'pinkn', (0.05, 0.0012, 0.005), (0.155, 0, 0.06), 0.0003)), scr(at(letters('021  -  019', 0.036, M['vu'], (0, 0, 0), depth=0.0006, bevel=0), (0, 0, 0.14)))]
    P += [scr(at(turned(M, 'wave', [(0, 0), (0.009, 0), (0, 0.001)], (0, 0, 0), RX(90), 14), (-0.12 + k * 0.055, 0, 0.02 + 0.09 * math.sin(k * 0.62)))) for k in range(5)]
    for s in (-1, 1):
        o = lambda x, y: (s * 0.165 + x, -0.215 + y * math.cos(math.radians(21)), 1.068 + y * math.sin(math.radians(21)))
        P += [rod(M, 'platin', [o(-0.09, 0), tuple(np.array(o(-0.09, 0)) + np.array((0.005, -0.01, 0.06)))], [0.006, 0.006], 10), ball(M, 'red' if s < 0 else 'blue', 0.018, tuple(np.array(o(-0.09, 0)) + np.array((0.006, -0.012, 0.07))), 18)]
        for k in range(6):
            P.append(at(turned(M, ('red', 'silk3', 'forest', 'blue', 'pearl', 'orangeb')[k], [(0, 0), (0.0155, 0), (0.0155, 0.004), (0.012, 0.004), (0.011, 0.01), (0, 0.012)], (0, 0, 0), None, 18), o(-0.025 + (k % 3) * 0.042, -0.025 + (k // 3) * 0.045), RX(21)))
    P += [rb(M, 'gunm', (0.3, 0.012, 0.34), (0, -0.264, 0.36), 0.004)] + [rb(M, 'warml', (0.04, 0.006, 0.05), (s * 0.07, -0.272, 0.44), 0.002) for s in (-1, 1)] + [rb(M, 'black', (0.03, 0.006, 0.003), (s * 0.07, -0.276, 0.44), 0.0005) for s in (-1, 1)]
    return P, 'arcade cabinet', {'origin': (0, 0, 0)}


B = {'dn_bed3': b_bed3, 'dn_bed_dino': b_bed_dino, 'dn_butler': b_butler, 'dn_chand': b_chand, 'dn_dtable': b_dtable, 'dn_sofa': b_sofa, 'dn_ctable': b_ctable, 'dn_pool': b_pool, 'dn_rug': b_rug, 'dn_records': b_records, 'dn_jerseys': b_jerseys, 'dn_console': b_console, 'dn_mic': b_mic,
     'dn_acoustic': b_acoustic, 'dn_tread': b_tread, 'dn_rack': b_rack, 'dn_bike': b_bike, 'dn_tub': b_tub, 'dn_sauna': b_sauna, 'dn_massage': b_massage, 'dn_cut': b_cut, 'dn_bolts': b_bolts, 'dn_sew': b_sew, 'dn_bar': b_bar, 'dn_laundry': b_laundry, 'dn_arcade': b_arcade}
if __name__ == '__main__':
    V.main(B)

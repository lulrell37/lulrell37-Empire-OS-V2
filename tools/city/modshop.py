"""The mod shops (owner, 2026-12-23: "where are the mod shops to repair cars", "there should be multiple around the map"): drive-in garages,
a different building in each part of town, one real workshop inside them all: he drives in through the open bay and stops on the lift.
    .tools/blender.sh -b -t 2 --python tools/city/modshop.py -- ms_brick ms_neon
Buildings face -Y (the game's +Z), origin = the middle at ground level. The open bay is centred on BX, its lift at y = LY.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import works as K
from works import F, C, ST, box, at, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, Wall, acunit, bake, skin, soldier, sill, doors, MW, flag, quad, under, beam, sheet, print_, sash, roller, corners, BR

HW, HD, BX, BW, BH, LY, B2, OX = 10.0, 7.0, -3.2, 5.4, 4.0, 0.2, 3.0, 7.95

F.Lazy.MAKE.update({
    'liner': lambda: C.pbr('ms_liner', asset='Concrete034', tint=(0.78, 0.78, 0.75), mix=0.8, rough=0.7, normal=0.35),
    'linerd': lambda: C.pbr('ms_liner_dark', asset='Concrete034', tint=(0.16, 0.17, 0.19), mix=0.85, rough=0.7, normal=0.4),
    'epoxy': lambda: C.pbr('ms_epoxy', asset='Concrete034', tint=(0.3, 0.31, 0.33), mix=0.8, rough=0.22, normal=0.15),
    'epoxyb': lambda: C.pbr('ms_epoxy_dark', asset='Concrete034', tint=(0.07, 0.075, 0.085), mix=0.85, rough=0.22, normal=0.15),
    'tray': lambda: flat('ms_tool_red', (0.55, 0.02, 0.02), 0.22, coat=0.7), 'trayb': lambda: flat('ms_tool_blue', (0.02, 0.09, 0.4), 0.22, coat=0.7),
    'rimsil': lambda: flat('ms_rim_silver', (0.7, 0.71, 0.73), 0.2, metal=0.95), 'rimblk': lambda: flat('ms_rim_black', (0.02, 0.02, 0.022), 0.18, metal=0.4, coat=0.8),
    'rimgld': lambda: flat('ms_rim_gold', (0.72, 0.46, 0.14), 0.22, metal=0.95), 'pegb': lambda: C.pbr('ms_pegboard', asset='Wood051', tint=(0.45, 0.32, 0.2), mix=0.7, rough=0.8, normal=0.3),
    'bench': lambda: C.pbr('ms_bench_top', asset='Wood049', tint=(0.5, 0.34, 0.2), mix=0.55, rough=0.5, normal=0.7),
    'booth': lambda: glow('ms_booth_light', (0.95, 0.97, 1.0), (0.92, 0.96, 1.0), 1.1), 'striplt': lambda: glow('lit_cool_strip', (0.95, 0.97, 1.0), (0.93, 0.97, 1.0), 2.4),
    'greenneon': lambda: glow('neon_green', (0.3, 1.0, 0.55), (0.08, 1.0, 0.35), 3.0), 'cyanneon': lambda: glow('neon_cyan', (0.35, 0.95, 1.0), (0.05, 0.8, 1.0), 3.4),
    'redneon': lambda: glow('neon_red', (1.0, 0.25, 0.2), (1.0, 0.04, 0.03), 3.4), 'orneon': lambda: glow('neon_orange', (1.0, 0.6, 0.25), (1.0, 0.32, 0.04), 3.2),
    'pastel': lambda: C.pbr('ms_stucco_mint', asset='Concrete034', tint=(0.5, 0.76, 0.7), mix=0.88, rough=0.8, normal=0.3), 'pastelw': lambda: C.pbr('ms_stucco_white', asset='Concrete034', tint=(0.9, 0.88, 0.83), mix=0.85, rough=0.8, normal=0.3),
    'coralp': lambda: flat('ms_coral', (0.86, 0.26, 0.2), 0.4, coat=0.2), 'gstone': lambda: C.pbr('ms_goth_stone', asset='Concrete034', tint=(0.17, 0.17, 0.19), mix=0.8, rough=0.9, normal=1.2),
    'gbrick': lambda: C.pbr('ms_goth_brick', asset='Bricks101', tint=(0.16, 0.12, 0.12), mix=0.7, rough=0.9, normal=1.2), 'blkpan': lambda: C.pbr('ms_black_panel', asset='Metal032', tint=(0.035, 0.037, 0.045), mix=0.9, rough=0.3, metal=0.4, normal=0.25),
})


def tyre(M, P, T, rim='rimsil', r=0.335, w=0.225, style=0, tread=True):
    """a road wheel, axle along local X: a low-profile tyre with its shoulder, a dished rim, spokes, nuts"""
    h, R = w / 2, r * 0.68
    o = C.lathe('ty', [(R, -h * .86), (R + .02, -h), (r - .035, -h), (r - .008, -h * .8), (r, -h * .5), (r, h * .5), (r - .008, h * .8), (r - .035, h), (R + .02, h), (R, h * .86)], segs=34, mat=M['oldrub'])
    P.append(at(o, (0, 0, 0), T @ RY(90)))
    if not rim:
        return
    o = C.lathe('ri', [(R + .004, -h * .86), (R - .012, -h * .8), (R - .03, -h * .2), (R - .03, h * .6), (R - .01, h * .84), (R + .006, h * .9)], segs=34, mat=M[rim])
    C.solidify(o, .006)
    P.append(at(o, (0, 0, 0), T @ RY(90)))
    n = (5, 10, 7, 6)[style % 4]
    for k in range(n):
        for s in ((-1, 1) if style % 4 == 0 else (0,)):
            a = TAU * k / n + s * .13
            q = [(.035 * math.cos(a), .035 * math.sin(a)), ((R - .015) * math.cos(a + s * .1), (R - .015) * math.sin(a + s * .1))]
            wd = (.028, .022, .046, .06)[style % 4]
            nx, ny = -math.sin(a) * wd / 2, math.cos(a) * wd / 2
            rings = [[(x0, q[0][0] + e * nx, q[0][1] + e * ny) for x0, e in ((h * .5, -1), (h * .72, -.6), (h * .72, .6), (h * .5, 1))], [(x0, q[1][0] + e * nx, q[1][1] + e * ny) for x0, e in ((h * .55, -1), (h * .84, -.7), (h * .84, .7), (h * .55, 1))]]
            P.append(at(C.loft('sp', rings, M[rim], smooth=False), (0, 0, 0), T))
    P.append(at(C.lathe('hb', [(0, h * .78), (.03, h * .78), (.036, h * .7), (.05, h * .6), (.05, h * .3), (0, h * .3)], segs=18, mat=M['dark' if rim != 'rimblk' else 'rimsil']), (0, 0, 0), T @ RY(90)))


def chest(M, P, x, y, z, w, h, d, m, rz=0, top=True, castor=True):
    """a mechanic's roller cabinet: drawers with full-width pulls, a lock, a top tray, castors"""
    T = Matrix.Translation((x, y, z)) @ RZ(rz)
    q = lambda mt, s, l, b=.006: ST.add(mt, s, l, b, T, .6)
    z0 = .12 if castor else 0
    q(m, (w, d, h - z0), (0, 0, z0 + (h - z0) / 2), .012)
    rows, zz = [.09, .09, .09, .13, .13, .2, .2][: max(3, round((h - z0) / .14))], h - .05
    for c in ((-1, 1) if w > 1.0 else (0,)):
        cw, zz = (w / 2 - .04 if c else w - .05), h - .045
        for r in rows:
            if zz - r < z0 + .02:
                break
            q(m, (cw - .01, .02, r - .012), (c * w / 4, -d / 2 - .006, zz - r / 2), .005)
            q('steel', (cw - .06, .018, .014), (c * w / 4, -d / 2 - .022, zz - .02), .004)
            zz -= r
    if top:
        q('oldrub', (w - .03, d - .03, .012), (0, 0, h + .006), .003)
    if castor:
        for sx in (-1, 1):
            for sy in (-1, 1):
                P.append(at(C.lathe('ca', [(0, -.02), (.045, -.02), (.05, -.012), (.05, .012), (.045, .02), (0, .02)], segs=16, mat=M['oldrub']), (0, 0, 0), T @ Matrix.Translation((sx * (w / 2 - .09), sy * (d / 2 - .09), .05)) @ RY(90)))
                q('steel', (.05, .07, .05), (sx * (w / 2 - .09), sy * (d / 2 - .09), .1), .004)


def tools_on_wall(M, P, x0, y, z0, seed):
    """a pegboard of hand tools in size order: spanners, screwdrivers, sockets, a saw, hammers"""
    r = random.Random(seed)
    P.append(box(M, 'pegb', (2.6, .02, 1.05), (x0, y, z0 + .52), .004, uv=.8))
    for k in range(9):                                          # combination spanners
        x, L = x0 - 1.18 + k * .085, .15 + k * .024
        box(M, 'steel', (.014 + k * .0008, .008, L), (x, y - .018, z0 + .95 - L / 2), .003)
        for e in (0, 1):
            P.append(at(C.lathe('en', [(.008, -.005), (.014 + k * .001, -.005), (.014 + k * .001, .005), (.008, .005), (.008, -.005)], segs=12, mat=M['steel']), (x, y - .018, z0 + .95 - L * e), RX(90)))
    for k in range(8):                                          # screwdrivers
        x = x0 - .28 + k * .075
        P.append(turned(M, ('tray', 'hiv', 'trayb')[k % 3], [(0, 0), (.012, 0), (.016, .02), (.013, .07), (.015, .1), (0, .105)], (x, y - .03, z0 + .82), segs=10))
        P.append(pipe(M, 'steel', [(x, y - .03, z0 + .82), (x, y - .03, z0 + .66 - (k % 3) * .03)], .0035))
    for k in range(4):                                          # hammers
        x = x0 + .48 + k * .16
        P.append(pipe(M, 'bench', [(x, y - .03, z0 + .56), (x, y - .03, z0 + .88)], .012))
        box(M, 'cast' if k % 2 else 'steel', (.11, .035, .035), (x, y - .03, z0 + .9), .008)
    for j in range(2):                                          # sockets on their rails
        for k in range(16):
            P.append(turned(M, 'steel', [(0, 0), (.009 + k * .0009, 0), (.009 + k * .0009, .035), (0, .035)], (x0 - 1.15 + k * .062, y - .03, z0 + .28 - j * .16), segs=10))
        box(M, 'tray', (1.02, .03, .012), (x0 - .68, y - .03, z0 + .272 - j * .16), .003)
    for k in range(3):                                          # pliers and a coiled air line
        x = x0 + .1 + k * .13
        for s in (-1, 1):
            P.append(C.tube('pl', [(x + s * .006, y - .025, z0 + .4), (x + s * .022, y - .025, z0 + .32), (x + s * .026, y - .025, z0 + .2)], radius=.009, mat=M[('tray', 'trayb', 'hiv')[k]], res=5, bevel_res=2))
    P.append(C.tube('co', [(x0 + .88 + (.17 + .0012 * k) * math.cos(k * .5), y - .04 - (k % 13) * .003, z0 + .3 + (.17 + .0012 * k) * math.sin(k * .5)) for k in range(66)], radius=.011, mat=M['orange'], res=2, bevel_res=2))


def workshop(M, P, dark=False, acc='redneon', H=5.2, tool='tray', back=True):
    """everything inside: seen from the street through the open bay, and all round him once he has driven in"""
    lin, y1 = 'linerd' if dark else 'liner', HD - .42
    xw, xr = -HW + .42, 5.9
    # floor: tinted resin with a chequered panel under the lift, yellow lane lines, a drain
    P.append(box(M, 'epoxy', (2 * HW - .5, 2 * HD - .3, .1), (0, 0, -.03), 0.0, uv=.35))
    for i in range(8):
        for j in range(12):
            if (i + j) % 2:
                box(M, 'epoxyb' if not dark else 'white', (.6, .6, .012), (BX - 2.1 + i * .6, -3.4 + j * .6, .022), 0.0, uv=.8)
    for s in (-1, 1):
        box(M, 'hiv', (.1, 11.6, .013), (BX + s * 2.45, -.6, .024), 0.0)
    for k in range(20):
        box(M, 'grate', (.11, .2, .014), (BX - 2.3 + k * .242, -HD + .75, .024), .004)
    # lined walls and the steel of the roof
    P.append(box(M, lin, (2 * HW - .8, .06, H - .1), (0, y1, H / 2), 0.0, uv=.4))
    for x in (xw, HW - .42):
        P.append(box(M, lin, (.06, 2 * HD - .8, H - .1), (x, 0, H / 2), 0.0, uv=.4))
    P.append(box(M, lin, (.1, 2 * HD - .8, H - .1), (xr, 0, H / 2), 0.0, uv=.4))
    P.append(box(M, tool, (2 * HW - .9, .012, .14), (0, y1 - .036, 1.25), 0.0))
    P.append(box(M, tool, (.012, 2 * HD - .9, .14), (xw + .036, 0, 1.25), 0.0))
    P.append(box(M, 'linerd', (2 * HW - .7, 2 * HD - .7, .06), (0, 0, H - .02), 0.0, uv=.3))
    for k in range(5):
        y = -HD + 1.5 + k * 2.75
        for dz, w in ((0, .2), (-.36, .2)):
            box(M, 'dgrey', (2 * HW - .8, w, .035), (0, y, H - .14 + dz), .004)
        box(M, 'dgrey', (2 * HW - .8, .02, .36), (0, y, H - .32), .0)
    for x in (BX - 1.55, BX + 1.55, B2):                         # light strips hung under the beams
        for y in (-3.8, 0, 3.8):
            box(M, 'dgrey', (.2, 1.9, .06), (x, y, H - .62), .01)
            box(M, 'striplt', (.13, 1.8, .025), (x, y, H - .662), .004)
            for s in (-.7, .7):
                P.append(pipe(M, 'steel', [(x, y + s, H - .6), (x, y + s, H - .3)], .004))
    P.append(pipe(M, 'trayb', [(xw + .2, y1 - .2, 3.7), (xr - .3, y1 - .2, 3.7)], .028))   # compressed air, its drops
    for x in (-8, -5.2, -1.2, 1.6, 4.4):
        P.append(pipe(M, 'trayb', [(x, y1 - .2, 3.7), (x, y1 - .2, 1.7)], .016))
        P.append(turned(M, 'gold', [(0, 0), (.02, 0), (.02, .07), (0, .07)], (x, y1 - .2, 1.62), segs=10))
    # the two-post lift: columns with their carriages, motor, folded arms with rubber pads, a hydraulic line over the top
    for s in (-1, 1):
        x = BX + s * 1.72
        box(M, tool, (.3, .36, 3.7), (x + s * .06, LY, 1.87), .012)
        box(M, 'dark', (.02, .2, 3.4), (x - s * .1, LY, 1.85), .0)
        box(M, 'dgrey', (.56, .72, .03), (x + s * .1, LY, .035), .005)
        for bx_ in (-.2, .4):
            for by in (-.3, .3):
                P.append(turned(M, 'steel', [(0, 0), (.02, 0), (.02, .02), (.01, .024), (.01, .04), (0, .04)], (x + s * .1 + s * (bx_ - .1), LY + by, .05), segs=6))
        box(M, 'dgrey', (.24, .46, .62), (x - s * .06, LY, .42), .015)
        for a in (-1, 1):                                        # arms turned back along the lane, out of the way
            p, q = Vector((x - s * .12, LY + a * .16, .13)), Vector((x - s * .22, LY + a * 1.5, .13))
            beam('dgrey', p, p.lerp(q, .62), .13, .09, .01)
            beam('steel', p.lerp(q, .5), q, .09, .06, .008)
            P.append(turned(M, 'oldrub', [(0, 0), (.07, 0), (.075, .012), (.075, .035), (.06, .045), (0, .045)], (q.x, q.y, .16), segs=20))
    P.append(box(M, tool, (3.75, .22, .16), (BX, LY, 3.72), .012))
    box(M, 'dark', (.24, .26, .42), (BX + 2.06, LY, 1.75), .02)
    P.append(turned(M, 'dark', [(0, 0), (.11, 0), (.11, .3), (.09, .32), (0, .32)], (BX + 2.06, LY, 1.96), segs=20))
    P.append(pipe(M, 'oldrub', [(BX + 2.06, LY - .1, 1.6), (BX + 2.02, LY - .16, .9), (BX + 1.9, LY - .1, .5)], .012, True))
    # the back wall: a long bench, chests, a vice, pegboards, wheels on show above
    for x0, x1 in ((-9.3, -5.7), (-.9, 2.0)):
        c, L = (x0 + x1) / 2, x1 - x0
        P.append(box(M, 'bench', (L, .74, .07), (c, y1 - .42, .93), .008, uv=.9))
        for k in range(round(L / .9)):
            chest(M, P, x0 + (k + .5) * L / round(L / .9), y1 - .42, 0, L / round(L / .9) - .06, .89, .62, tool if k % 3 else 'trayb', top=False, castor=False)
        tools_on_wall(M, P, c + (.1 if x0 < -5 else 0), y1 - .05, 1.45, int(x0 * 10))
    vx = -8.9
    for z, r_ in ((.965, .07), (.98, .05)):
        P.append(turned(M, 'trayb', [(0, 0), (r_, 0), (r_, .02), (0, .02)], (vx, y1 - .66, z), segs=18))
    box(M, 'trayb', (.13, .2, .1), (vx, y1 - .66, 1.05), .02)
    for s in (-1, 1):
        box(M, 'steel', (.15, .02, .06), (vx, y1 - .72 - s * .03, 1.13), .004)
    P.append(pipe(M, 'steel', [(vx - .1, y1 - .86, 1.05), (vx + .1, y1 - .86, 1.05)], .008))
    for i in range(6):                                           # the wall of wheels
        for j in range(2):
            x, z = BX - 1.85 + i * .74, 2.35 + j * .76
            T = Matrix.Translation((x, y1 - .17, z)) @ RZ(-90)
            tyre(M, P, T, ('rimsil', 'rimblk', 'rimgld')[(i + j) % 3], style=i + j * 2)
    P.append(letters('WHEELS', .3, M[acc], (BX, y1 - .08, 1.72), depth=.015, bevel=.004, spacing=1.25))
    chest(M, P, BX - 1.5, y1 - .5, 0, 1.5, 1.05, .55, tool)
    chest(M, P, BX + .35, y1 - .5, 0, .72, .95, .5, 'trayb')
    # the side wall: tyre racking three high, drums, a compressor, a jack, an extinguisher
    for sy in (-4.4, -1.9, .6):
        for x in (xw + .1, xw + .75):
            box(M, 'crane', (.06, .06, 2.7), (x, sy, 1.36), .004)
    for z in (.35, 1.2, 2.05):
        for x in (xw + .1, xw + .75):
            box(M, 'yell', (.05, 5.06, .09), (x, -1.9, z), .006)
        for k in range(17):
            if (k * 7 + int(z * 10)) % 11 == 0:
                continue
            T = Matrix.Translation((xw + .43, -4.2 + k * .288, z + .37)) @ RZ(90)
            tyre(M, P, T, None if k % 4 else 'rimsil', r=.335, w=.235, style=k)
    P.append(at(turned(M, tool, [(0, -.75), (.2, -.72), (.29, -.6), (.3, -.5), (.3, .5), (.29, .6), (.2, .72), (0, .75)], (0, 0, 0), segs=30), (xw + .55, 2.7, .55), RX(90)))
    for s in (-1, 1):
        box(M, 'dark', (.4, .06, .26), (xw + .55, 2.7 + s * .45, .14), .01)
    box(M, 'dgrey', (.34, .6, .06), (xw + .55, 2.6, .88), .01)
    P.append(at(turned(M, 'cast', [(0, 0), (.13, 0), (.13, .04), (.1, .06), (.1, .26), (0, .3)], (0, 0, 0), segs=20), (xw + .55, 2.4, .9)))
    P.append(at(turned(M, 'dark', [(.05, -.03), (.2, -.03), (.21, 0), (.2, .03), (.05, .03)], (0, 0, 0), segs=26), (xw + .78, 2.45, 1.05), RY(90)))
    for i, (dx, dy, m) in enumerate(((.5, 4.0, 'trayb'), (.5, 4.72, 'tray'), (1.2, 4.3, 'dark'))):
        P.append(turned(M, m, [(0, 0), (.29, 0), (.3, .02), (.29, .05), (.29, .28), (.302, .3), (.29, .32), (.29, .58), (.302, .6), (.29, .62), (.29, .86), (.3, .88), (.27, .885), (.26, .86), (0, .86)], (xw + dx, dy, .02), segs=28))
        P.append(turned(M, 'steel', [(0, 0), (.035, 0), (.035, .018), (0, .018)], (xw + dx + .13, dy, .88), segs=10))
    box(M, tool, (.26, .75, .13), (BX - 1.9, -4.6, .12), .02)       # trolley jack
    P.append(turned(M, 'steel', [(0, 0), (.06, 0), (.06, .015), (.03, .02), (.03, .06), (0, .06)], (BX - 1.9, -4.85, .19), segs=14))
    P.append(pipe(M, 'steel', [(BX - 1.9, -4.25, .16), (BX - 1.95, -3.85, .95)], .016))
    P.append(turned(M, 'tray', [(0, 0), (.075, 0), (.08, .02), (.08, .42), (.05, .5), (.02, .52), (.02, .57), (0, .57)], (xr - .16, -5.6, .9), segs=20))
    # the paint booth in the second bay: a lit white cabin with a grated floor, extraction and a spray gun on its hook
    bx0, bx1, by0, by1 = .9, 5.3, -4.4, 3.3
    for x in (bx0, bx1):
        P.append(box(M, 'cranew', (.08, by1 - by0, 3.1), (x, (by0 + by1) / 2, 1.58), .006))
        for k in range(4):
            box(M, 'booth', (.02, 1.3, .22), (x + (.05 if x == bx0 else -.05), by0 + 1.1 + k * 1.85, 2.3), .004)
            box(M, 'booth', (.02, .22, 1.1), (x + (.05 if x == bx0 else -.05), by0 + .3 + k * 1.95, 1.2), .004)
    P.append(box(M, 'cranew', (bx1 - bx0, .08, 3.1), ((bx0 + bx1) / 2, by1, 1.58), .006))
    P.append(box(M, 'cranew', (bx1 - bx0 + .2, by1 - by0 + .1, .1), ((bx0 + bx1) / 2, (by0 + by1) / 2, 3.16), .01))
    for i in range(3):
        for j in range(4):
            box(M, 'booth', (1.15, 1.6, .02), (bx0 + .78 + i * 1.42, by0 + 1.0 + j * 1.88, 3.1), .004)
    for k in range(30):
        box(M, 'grate', (3.4, .06, .02), ((bx0 + bx1) / 2, by0 + .3 + k * .25, .03), 0.0)
    P.append(at(turned(M, 'zinc', [(0, 0), (.36, 0), (.36, 1.6), (0, 1.6)], (0, 0, 0), segs=24), ((bx0 + bx1) / 2, by1 - .9, 3.2)))
    cols = ('tray', 'trayb', 'hiv', 'green', 'orange', 'white', 'black', 'pinkpaint', 'teal')
    for j in range(3):                                           # tins of paint on their shelves, every lid a colour
        box(M, 'steel', (2.1, .3, .025), (4.45, y1 - .3, 1.2 + j * .42), .003)
        for k in range(8):
            P.append(turned(M, 'zinc', [(0, 0), (.09, 0), (.09, .19), (.095, .2), (0, .2)], (3.55 + k * .255, y1 - .3, 1.215 + j * .42), segs=16))
            P.append(turned(M, cols[(j * 8 + k) % 9], [(0, .2), (.08, .2), (.08, .207), (0, .21)], (3.55 + k * .255, y1 - .3, 1.215 + j * .42), segs=16))
            P.append(turned(M, cols[(j * 8 + k) % 9], [(.0915, .03), (.0915, .15)], (3.55 + k * .255, y1 - .3, 1.215 + j * .42), segs=16))
    # the office behind its glass: a counter, a screen, a chair, keys on hooks, trophies
    ox = OX + .1
    P.append(box(M, 'bench', (2.6, .6, .06), (ox, -3.2, 1.05), .01, uv=.9))
    P.append(box(M, 'linerd', (2.5, .5, 1.02), (ox, -3.16, .52), .01))
    box(M, 'jblack', (.62, .03, .38), (ox + .5, -3.1, 1.36), .01)
    box(M, 'cyanneon', (.56, .004, .32), (ox + .5, -3.118, 1.36), 0.0)
    P.append(pipe(M, 'dark', [(ox + .5, -3.08, 1.08), (ox + .5, -3.08, 1.25)], .015))
    P.append(box(M, 'lightbox', (1.2, .5, .03), (ox, -4.6, H - .7), .01))
    for k in range(4):
        P.append(turned(M, 'gold', [(0, 0), (.06, 0), (.05, .03), (.015, .05), (.015, .12), (.05, .17), (.075, .28), (.07, .28), (.045, .18), (0, .16)], (ox - .9 + k * .28, y1 - 7.4 + .2, 1.09) if False else (ox - 1.0 + k * .24, -3.1, 1.08), segs=18))
    P.append(letters('REPAIRS  PAINT  TINT', .26, M[acc], (B2 + .1, by1 + .02, 2.6) if False else (BX, HD - .5, 4.12), depth=.015, bevel=.004, spacing=1.15))


def outside(M, P, neon, y=-HD, sign=True, seed=1):
    """the forecourt: a scored apron with lane arrows, cones, a stack of tyres, bollards guarding the door jambs, an air point"""
    P.append(box(M, 'pad', (2 * HW, 5.4, .1), (0, y - 2.7, -.035), .01, uv=.3))
    for x in (BX, B2):
        for s in (-1, 1):
            box(M, 'hiv', (.1, 5.0, .012), (x + s * 2.45, y - 2.7, .02), 0.0)
    for k in range(2):
        a, b = BX, y - 3.6 + k * 1.7
        P.append(C.mesh_obj('ar', [(a - .12, b - .6, .022), (a + .12, b - .6, .022), (a + .12, b, .022), (a + .4, b, .022), (a, b + .6, .022), (a - .4, b, .022), (a - .12, b, .022)], [tuple(range(7))], M['hiv']))
    for x in (BX - 3.05, BX + 3.05, B2 + 2.85):
        P.append(turned(M, 'yell', [(0, 0), (.09, 0), (.09, .86), (.07, .93), (0, .96)], (x, y - .34, 0), segs=20))
        for z in (.45, .68):
            P.append(turned(M, 'black', [(.0915, z), (.0915, z + .09)], (x, y - .34, 0), segs=20))
    for k in range(5):
        tyre(M, P, Matrix.Translation((HW - .7, y - .7, .13 + k * .235)) @ RY(90), None, r=.33, w=.23)
    for k in range(3):
        tyre(M, P, Matrix.Translation((HW - 1.45, y - .75, .13 + k * .235)) @ RY(90), 'rimblk' if k == 2 else None, r=.33, w=.23)
    for x, yy in ((BX + 3.4, y - 2.0), (BX + 3.5, y - 3.6)):
        P.append(turned(M, 'orange', [(0, .7), (.03, .7), (.035, .66), (.13, .04), (.13, .03), (0, .03)], (x, yy, .02), segs=20))
        P.append(turned(M, 'white', [(.066, .46), (.09, .34)], (x, yy, .022), segs=20))
        box(M, 'orange', (.34, .34, .03), (x, yy, .035), .01)


def gooseneck(M, P, x, y, z, m='dgrey'):
    P.append(pipe(M, m, [(x, y, z), (x, y - .35, z + .42), (x, y - .85, z + .4), (x, y - .95, z + .12)], .022, True))
    P.append(turned(M, m, [(.03, .2), (.06, .17), (.24, 0), (.225, 0), (.05, .14)], (x, y - .95, z - .06), segs=22))
    P.append(turned(M, 'lightbox', [(0, 0), (.08, .02), (.06, .08), (0, .1)], (x, y - .95, z - .06), segs=12))


def car_outline(M, P, x, y, z, k, m):
    """a neon coupe: roofline, sill, two wheels"""
    top = [(-2.2, .32), (-2.15, .62), (-1.55, .78), (-.85, .86), (-.25, 1.24), (.55, 1.3), (1.15, 1.02), (1.75, .9), (2.15, .84), (2.2, .4)]
    T = lambda q: [(x + a * k, y, z + b * k) for a, b in q]
    P.append(C.tube('ne', T(top), radius=.028, mat=M[m], res=5, bevel_res=2))
    P.append(C.tube('ne', T([(-.75, .87), (-.2, 1.13), (.5, 1.17), (1.0, .98), (-.75, .87)]), radius=.02, mat=M['cyanneon'], res=3, bevel_res=2, smooth_path=False))
    for a in (-1.38, 1.42):
        for r_, mm in ((.34, m), (.2, 'cyanneon')):
            P.append(C.tube('ne', T([(a + r_ * math.cos(TAU * q / 18), .3 + r_ * math.sin(TAU * q / 18)) for q in range(19)]), radius=.022, mat=M[mm], res=2, bevel_res=2))
    for a, b in ((-1.0, 1.05), (-2.2, -1.75), (1.8, 2.2)):
        P.append(C.tube('ne', T([(a, .28), (b, .28)]), radius=.022, mat=M[m], res=1, bevel_res=2))


FRONT = lambda h=BH: [(BX, BW, 0, h), (B2, 5.0, 0, h), (OX, 3.0, 0, 3.3)]


def shell(M, P, wall, H, base='tiltd', faces='nwe', wins=True, uvb=None):
    """the four walls with their openings; the front's are the caller's to dress"""
    for face, (L, fr) in {'s': (2 * HW, ((0, -HD, 0), 0)), 'n': (2 * HW, ((0, HD, 0), 180)), 'w': (2 * HD, ((-HW, 0, 0), -90)), 'e': (2 * HD, ((HW, 0, 0), 90))}.items():
        w = Wall(M, P, L, fr, 300 + ord(face))
        ops = FRONT() if face == 's' else [(x, 2.2, 3.1, 4.3) for x in (-4.4, 0, 4.4)] if face in 'we' and wins else []
        w.courses(0, .6, 2, base, [o for o in ops if o[2] == 0], .5, .05, .02, 1.4, .01)
        skin(w, wall, .6, H, ops)
        if face != 's':
            for o in ops:
                sash(w, o, 4, 2, .7, vent=False)
                sill(w, o[0], o[1], o[2], base)
        yield face, w, ops


def bays(M, P, w, frame='dgrey', shut='roller', half=.5):
    """the open bay: its shutter rolled right up in the box, guides, a height bar; the second bay's shutter half down; the glazed office"""
    for u, s_ in ((BX, .06), (B2, half)):
        wd = BW if u == BX else 5.0
        n = round(BH * s_ / .16)
        for k in range(n):
            w.b(shut, (wd - .1, .05, .145), (u, .2, BH - (k + .5) * .16), .018)
        if n > 3:
            w.b('oldrub', (wd - .1, .06, .06), (u, .2, BH - n * .16 - .03), .01)
        for s in (-1, 1):
            w.b('yell', (.12, .2, BH), (u + s * (wd / 2 - .02), .16, BH / 2), .015)
            w.b(frame, (.2, .56, BH + .1), (u + s * (wd / 2 + .1), .2, BH / 2), .012)
        w.b(frame, (wd + .4, .56, .2), (u, .2, BH + .1), .012)
    w.b('hiv', (BW - .6, .09, .09), (BX, -.12, BH - .32), .02)
    for s in (-1, 1):
        P.append(pipe(M, 'steel', [(BX + s * 2.1, -HD - .12, BH - .3), (BX + s * 2.1, -HD - .05, BH + .1)], .008))
    y = -HD
    doors(M, P, OX - .55, y, .02, 1.7, 2.45, frame)
    P.append(box(M, 'clear', (1.05, .014, 2.4), (OX + .9, y + .2, 1.6), 0.0))
    P.append(box(M, frame, (1.15, .16, .5), (OX + .9, y + .2, .25), .01))
    for a, b, c, d in ((OX + .9, .08, 1.15, 2.95), ):
        P.append(box(M, frame, (c, .16, .08), (a, y + .2, d), .01))
    P.append(box(M, frame, (.08, .16, 3.0), (OX + 1.45, y + .2, 1.5), .01))


def out(M, P, desc):
    return bake([p for p in P if p] + ST.build(M)), desc, {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-.42, -1.0, .34), 'zoom': .95}


# ---------------------------------------------------------------- Riverside Heights: red brick, a stepped parapet, goosenecks
def ms_brick():
    ST.by.clear()
    M, P, H = F.Lazy(), [], 5.8
    for face, w, ops in shell(M, P, BR, H):
        if face == 's':
            bays(M, P, w)
            for o in ops:
                soldier(w, o[0], o[1] + (.4 if o[1] > 4 else 0), o[3] + (.2 if o[1] > 4 else 0), ('b1', 'b2'), key='tilt')
        L = w.L
        n = round(L / .42)
        for k in range(n):
            w.b('b2' if k % 2 else 'b1', (.2, .09, .2), (-L / 2 + (k + .5) * L / n, -.045, H - .3), .006)
        w.b('tilt', (L + .3, .66, .2), (0, .15, H + .06), .03)
    corners(M, P, HW, HD, ((0, .6, 'tiltd'), (.6, H, BR), (H - .035, H + .157, 'tilt')))
    for x0, x1, z in ((-6.2, 6.2, 6.7), (-4.4, 4.4, 7.5)):        # the parapet climbs in steps to the name
        P.append(box(M, BR, (x1 - x0, .42, z - H), (0, -HD + .22, (z + H) / 2), 0.0, uv=1.8))
        P.append(box(M, 'tilt', (x1 - x0 + .24, .6, .16), (0, -HD + .2, z + .06), .03))
    P.append(box(M, 'cream', (8.2, .1, 1.5), (0, -HD - .03, 6.42), .02))
    P.append(box(M, 'tray', (8.4, .07, 1.7), (0, -HD - .01, 6.42), .02))
    P.append(letters('KINGSWAY CUSTOMS', .66, M['tray'], (0, -HD - .1, 6.68), depth=.02, bevel=.004, spacing=1.04))
    P.append(print_(M, 'REPAIRS   PAINT   WHEELS   TINT', .3, (0, -HD - .09, 6.02), m='jnavy', spacing=1.12))
    for x in (-3.2, 0, 3.2):
        gooseneck(M, P, x, -HD, 7.5)
    for x in (BX - 3.35, B2 + 2.9):
        gooseneck(M, P, x, -HD, 4.4)
    P.append(box(M, 'roof', (2 * HW - .6, 2 * HD - .6, .2), (0, 0, H - .12), 0.0, uv=.2))
    acunit(M, P, 5, 2, H)
    P.append(turned(M, 'zinc', [(0, 1.5), (.42, 1.4), (.4, 1.1), (.28, 1.05), (.28, 0)], (-4, 3, H), segs=20))
    workshop(M, P, acc='redneon', H=5.2)
    outside(M, P, 'redneon')
    return out(M, P, 'Kingsway Customs, the brick garage')


# ---------------------------------------------------------------- Midtown: black panels, a lit frame, a neon coupe
def ms_neon():
    ST.by.clear()
    M, P, H = F.Lazy(), [], 6.6
    for face, w, ops in shell(M, P, 'blkpan', H, base='linerd'):
        if face == 's':
            bays(M, P, w, 'jblack', 'linerd', .45)
        for k in range(1, round(w.L / 2.5)):                    # shadow gaps between the panels
            u = -w.L / 2 + k * 2.5
            if not any(abs(u - o[0]) < o[1] / 2 + .2 for o in ops):
                w.b('black', (.03, .02, H - .7), (u, -.012, H / 2 + .3), 0.0)
        for z in (5.0,):
            w.b('black', (w.L, .02, .03), (0, -.012, z), 0.0)
        w.b('jblack', (w.L + .2, .6, .16), (0, .15, H + .06), .02)
        w.b('pinkneon', (w.L + .1, .03, .035), (0, -.17, H - .06), .006)
    corners(M, P, HW, HD, ((0, H - .03, 'blkpan'), (H - .012, H + .134, 'jblack')), out=.02)
    # a canted portal of light round the bays, standing proud of the wall
    x0, x1, yf = BX - 3.3, B2 + 3.1, -HD - 1.5
    for a, b in (((x0, -HD, 0), (x0 - .5, yf, 5.1)), ((x1, -HD, 0), (x1 + .5, yf, 5.1))):
        o = C.loft('po', [[(a[0], -HD + .1, 0), (a[0], -HD - .5, 0), (a[0] + .22 * (1 if a[0] < 0 else -1), -HD - .5, 0), (a[0] + .22 * (1 if a[0] < 0 else -1), -HD + .1, 0)], [(b[0], -HD + .1, 5.2), (b[0], yf, 5.2), (b[0] + .22 * (1 if a[0] < 0 else -1), yf, 5.2), (b[0] + .22 * (1 if a[0] < 0 else -1), -HD + .1, 5.2)]], M['jblack'], cap_start=True, cap_end=True, smooth=False)
        P.append(o)
        P.append(C.tube('ne', [(a[0], -HD - .52, .05), (b[0], yf - .02, 5.1)], radius=.03, mat=M['cyanneon'], res=1, bevel_res=2))
    P.append(box(M, 'jblack', (x1 - x0 + 1.2, 1.62, .3), ((x0 + x1) / 2, -HD - .72, 5.22), .02))
    box(M, 'cyanneon', (x1 - x0 + 1.1, .03, .05), ((x0 + x1) / 2, yf - .1, 5.22), .006)
    for k in range(6):
        box(M, 'striplt', (.9, .12, .02), (x0 + 1.1 + k * (x1 - x0 - 2.2) / 5, -HD - .8, 5.06), .004)
    P.append(letters('NEON DISTRICT', .62, M['pinkneon'], (-1.9, yf - .04, 5.72), depth=.04, bevel=.008, spacing=1.12))
    P.append(letters('AUTO LAB', .4, M['cyanneon'], (3.6, yf - .04, 5.66), depth=.03, bevel=.006, spacing=1.2))
    car_outline(M, P, 8.32, -HD - .1, 3.75, .5, 'pinkneon')
    for k in range(7):                                           # fins of light up the west side
        o = Matrix.Translation((-HW - .12, -5.4 + k * 1.8, 0))
        ST.add('jblack', (.26, .07, H - .8), (0, 0, H / 2), .01, o, .5)
        ST.add('cyanneon' if k % 2 else 'pinkneon', (.03, .075, H - 1.0), (-.14, 0, H / 2), .004, o, .5)
    P.append(box(M, 'roof', (2 * HW - .6, 2 * HD - .6, .2), (0, 0, H - .12), 0.0, uv=.2))
    acunit(M, P, 5, 2, H)
    acunit(M, P, 1.5, 3, H)
    workshop(M, P, dark=True, acc='pinkneon', H=5.6, tool='jblack')
    outside(M, P, 'pinkneon')
    return out(M, P, 'Neon District Auto Lab')


# ---------------------------------------------------------------- the port: a corrugated shed under a pitched roof, a hoist beam, a stencilled number
def ms_dock():
    ST.by.clear()
    M, P, H = F.Lazy(), [], 5.6
    for face, w, ops in shell(M, P, 'cladn', H):
        L = w.L
        cuts = sorted({-L / 2, L / 2, *[x for o in ops for x in (o[0] - o[1] / 2 - .2, o[0] + o[1] / 2 + .2)]})
        for a, b in zip(cuts, cuts[1:]):                         # ribbed sheet over the frame
            op = next((o for o in ops if abs((a + b) / 2 - o[0]) < o[1] / 2), None)
            for z0, z1 in ([(.6, op[2] - .1), (op[3] + .2, H)] if op else [(.6, H)]):
                if z1 - z0 > .1:
                    w.put(sheet(M, 'cladn', a, b, z0, z1, -.02))
        gaps = [(-L / 2 - .05, L / 2 + .05)] if face != 's' else [(-HW - .05, BX - BW / 2 - .1), (BX + BW / 2 + .1, B2 - 2.6), (B2 + 2.6, OX - 1.55)]
        for a, b in gaps:
            w.b('zinc', (b - a, .1, .12), ((a + b) / 2, -.05, .62), .01)
        if face == 's':
            bays(M, P, w, 'yell', 'roller', .5)
    corners(M, P, HW, HD, ((0, .6, 'tiltd'), (.6, H, 'zinc')), .3, .06)
    rz, ov = 8.3, .55                                            # the roof: two ribbed slopes, ridge along Y so the gable faces the street
    for s in (-1, 1):
        n = 72
        ring = lambda e, y: (s * (HW + ov) * (1 - e), y, H - .12 + (rz - H + .12) * e)
        pts = [[(lambda q: (q[0], q[1], q[2] + (.05 if k % 4 in (1, 2) else 0)))(ring(e, -HD - ov + (2 * HD + 2 * ov) * k / n)) for k in range(n + 1)] for e in (0, 1)]
        o = C.loft('rf', pts, M['clad'], closed=False, smooth=False, uv=.4)
        if sum(p.normal.z * p.area for p in o.data.polygons) < 0:
            o.data.flip_normals()
        C.solidify(o, .05)
        P.append(o)
        for y in (-HD - ov, HD + ov):
            beam('yell', (s * (HW + ov), y, H - .16), (0, y, rz - .04), .06, .3, .01)
        P.append(pipe(M, 'zinc', [(s * (HW + ov + .06), -HD - ov, H - .2), (s * (HW + ov + .06), HD + ov, H - .2)], .08))
    for y in (-HD, HD):                                          # the gables
        o = C.mesh_obj('ga', [(-HW, y, H), (HW, y, H), (0, y, rz - .1)], [(0, 1, 2)] if y < 0 else [(2, 1, 0)], M['cladn'])
        C.uv_box(o, .45)
        C.solidify(o, .1)
        P.append(o)
        for k in range(-34, 35):
            x = k * .278
            h = (rz - .1 - H) * (1 - abs(x) / HW)
            if h > .1:
                box(M, 'cladn', (.12, .05, h), (x, y + (-.03 if y < 0 else .03), H + h / 2), .0)
    P.append(box(M, 'zinc', (.9, 2 * HD, .5), (0, 0, rz + .2), .03))
    for s in (-1, 1):
        for k in range(26):
            box(M, 'dark', (.02, .42, .06), (s * .46, -HD + .4 + k * .53, rz + .22), 0.0)
    beam('yell', (B2 + 4.2, -HD + 1, 5.0), (B2 + 4.2, -HD - 2.6, 5.0), .2, .34, .01)   # the hoist, its trolley and hook
    box(M, 'dark', (.34, .5, .34), (B2 + 4.2, -HD - 2.0, 4.7), .02)
    P.append(pipe(M, 'steel', [(B2 + 4.2, -HD - 2.0, 4.6), (B2 + 4.2, -HD - 2.0, 3.6)], .012))
    P.append(C.tube('hk', [(B2 + 4.2, -HD - 2.0, 3.6), (B2 + 4.2, -HD - 2.0, 3.48), (B2 + 4.31, -HD - 2.0, 3.36), (B2 + 4.2, -HD - 2.0, 3.24), (B2 + 4.08, -HD - 2.0, 3.34)], radius=.026, mat=M['cast'], res=5, bevel_res=3))
    P.append(box(M, 'cprint', (8.6, .08, 1.1), (-.3, -HD - .16, 5.55), .015))
    P.append(letters('DOCKSIDE MOTORWORKS', .56, M['hull'], (-.3, -HD - .22, 5.55), depth=.02, bevel=.004, spacing=1.03))
    P.append(print_(M, '14', 1.5, (-7.9, -HD - .1, 3.2) if False else (0, -HD - .16, 6.9), m='cprint'))
    for x in (-3.6, 0, 3.6):
        gooseneck(M, P, x, -HD - .05, 6.1, 'yell')
    for sx in (-1, 1):
        P.append(pipe(M, 'zinc', [(sx * (HW + .14), -HD + .3, H - .3), (sx * (HW + .14), -HD + .3, .2), (sx * (HW + .3), -HD + .2, .08)], .055))
    workshop(M, P, acc='orneon', H=5.3, tool='yell')
    outside(M, P, 'orneon')
    return out(M, P, 'Dockside Motorworks')


# ---------------------------------------------------------------- Ocean Drive: streamline deco, eyebrows, a fin with its name
def ms_deco():
    ST.by.clear()
    M, P, H = F.Lazy(), [], 5.6
    for face, w, ops in shell(M, P, 'pastelw', H, base='pastel'):
        if face == 's':
            bays(M, P, w, 'cranew', 'cranew', .5)
        for z in (4.62, 4.86, 5.1):                              # three speed lines round the building
            w.b('coralp' if z != 4.86 else 'pastel', (w.L + .04, .05, .1), (0, -.02, z), .015)
        w.b('pastel', (w.L + .24, .62, .2), (0, .13, H + .06), .05)
    for sy_ in (1,):
        corners(M, P, HW, HD, ((0, .59, 'pastel'), (.6, H - .06, 'pastelw')), out=-.004)
    for s, x in ((-1, -HW), (1, HW)):                            # rounded front corners
        rr = 1.05
        for z0, z1, m, r_ in ((0, .6, 'pastel', rr + .02), (.6, H, 'pastelw', rr), (4.57, 4.67, 'coralp', rr + .05), (4.81, 4.91, 'pastel', rr + .05), (5.05, 5.15, 'coralp', rr + .05), (H - .036, H + .167, 'pastel', rr + .16)):
            P.append(turned(M, m, [(0, z0), (r_, z0), (r_, z1), (0, z1)], (x - s * .75, -HD + .75, 0), segs=48))
    x0, x1 = BX - 3.0, B2 + 2.8                                   # the eyebrow over the bays
    P.append(box(M, 'pastelw', (x1 - x0, 1.5, .22), ((x0 + x1) / 2, -HD - .55, 4.36), .06))
    for s, x in ((-1, x0), (1, x1)):
        P.append(turned(M, 'pastelw', [(0, 4.246), (.7, 4.246), (.744, 4.29), (.744, 4.43), (.7, 4.476), (0, 4.476)], (x, -HD - .56, 0), segs=40))
    box(M, 'pinkneon', (x1 - x0, .03, .04), ((x0 + x1) / 2, -HD - 1.32, 4.36), .006)
    # the fin
    fx = 5.72
    for k, (w_, h_, y_) in enumerate(((1.5, 9.6, 1.5), (1.0, 10.3, 1.9), (.5, 10.9, 2.3))):
        P.append(C.softbox('fin', (w_, y_, h_ - (4.4 if k == 0 else 4.4)), radius=.12, step=.2, mat=M[('pastel', 'pastelw', 'coralp')[k]], loc=(fx, -HD - .1, (h_ + 4.4) / 2)))
    for i, ch in enumerate('AUTO'):
        P.append(letters(ch, .8, M['pinkneon'], (fx, -HD - 1.3, 8.9 - i * .98), depth=.03, bevel=.008))
    for s in (-1, 1):
        P.append(C.tube('ne', [(fx + s * .56, -HD - 1.08, 4.8), (fx + s * .56, -HD - 1.08, 10.0)], radius=.028, mat=M['cyanneon'], res=1, bevel_res=2))
    P.append(C.softbox('bd', (7.9, .16, 1.12), radius=.07, step=.25, mat=M['coralp'], loc=(-2.4, -HD - .62, 5.12)))
    for z in (4.62, 5.62):
        P.append(C.tube('ne', [(-6.2, -HD - .72, z), (1.4, -HD - .72, z)], radius=.022, mat=M['cyanneon'], res=1, bevel_res=2))
    P.append(letters('OCEAN DRIVE', .78, M['lightbox'], (-2.4, -HD - .72, 5.12), depth=.05, bevel=.01, spacing=1.12))
    for x in (-8.0,):                                            # a porthole with its neon ring
        P.append(at(turned(M, 'cranew', [(.62, -.06), (.78, -.06), (.8, 0), (.78, .06), (.62, .06), (.62, -.06)], (0, 0, 0), segs=44), (x, -HD - .02, 2.7), RX(90)))
        P.append(at(turned(M, 'sashp', [(0, 0), (.63, 0)], (0, 0, 0), segs=44), (x, -HD - .03, 2.7), RX(90)))
        P.append(C.tube('ne', [(x + .88 * math.cos(TAU * k / 30), -HD - .08, 2.7 + .88 * math.sin(TAU * k / 30)) for k in range(31)], radius=.022, mat=M['cyanneon'], res=2, bevel_res=2))
    P.append(box(M, 'roof', (2 * HW - .6, 2 * HD - .6, .2), (0, 0, H - .12), 0.0, uv=.2))
    acunit(M, P, 2, 3, H)
    workshop(M, P, acc='pinkneon', H=5.2, tool='teal')
    outside(M, P, 'pinkneon')
    return out(M, P, 'Ocean Drive Auto')


# ---------------------------------------------------------------- Gotham: soot-black brick between buttresses, pointed heads, iron and red light
def ms_goth():
    ST.by.clear()
    M, P, H = F.Lazy(), [], 7.0
    for face, w, ops in shell(M, P, 'gbrick', H, base='gstone'):
        L = w.L
        us = {'s': (-HW + .35, BX + 3.1, B2 + 2.9, HW - .35)}.get(face, tuple(-L / 2 + .35 + k * (L - .7) / 3 for k in range(4)))
        for u in us:                                             # stepped buttresses with a pinnacle each
            for z0, z1, d in ((0, 2.6, .8), (2.6, 4.9, .6), (4.9, H + .3, .42)):
                w.b('gstone', (.62, d, z1 - z0), (u, -d / 2 + .1, (z0 + z1) / 2), .025, uv=.6)
                w.b('gstone', (.7, d + .08, .12), (u, -d / 2 + .1, z1), .03)
            o, rz_ = w.frame
            T = Matrix.Translation(Vector(o)) @ RZ(rz_) @ Matrix.Translation((u, -.1, H + .3))
            P.append(at(C.lathe('pi', [(.27, 0), (.2, .16), (.05, 1.2), (.09, 1.26), (.03, 1.36), (0, 1.5)], segs=4, mat=M['gstone'], smooth=False), (0, 0, 0), T @ RZ(45)))
        w.b('gstone', (L, .6, .24), (0, .1, H - .02), .03)
        n = round(L / 1.1)
        for k in range(n):                                       # battlements
            w.b('gstone', (.62, .5, .55), (-L / 2 + (k + .5) * L / n, .1, H + .36), .03)
        if face == 's':
            bays(M, P, w, 'cast', 'dark', .5)
            for o in ops:                                        # a pointed hood over each opening
                u, wd, z = o[0], o[1] + .3, o[3] + .22
                arc = [(wd * math.cos(math.radians(60 * k / 14)) - wd / 2, .43 * wd * math.sin(math.radians(60 * k / 14))) for k in range(15)]
                pts = [(u - a, z + b) for a, b in arc] + [(u + a, z + b) for a, b in reversed(arc[:-1])]
                P.append(C.tube('hd', [(x, -HD - .1, zz) for x, zz in pts], radius=.13, mat=M['gstone'], res=2, bevel_res=2, smooth_path=False))
                P.append(C.mesh_obj('ty', [(x, -HD - .015, zz) for x, zz in pts], [tuple(range(len(pts)))][::-1] if False else [tuple(reversed(range(len(pts))))], M['gstone']))
    corners(M, P, HW, HD, ((0, H, 'gstone'),), .5, .02)
    P.append(C.tube('br', [(-4.4, -HD - .5, 6.5), (4.4, -HD - .5, 6.5)], radius=.03, mat=M['cast'], res=1, bevel_res=2))
    P.append(letters('NIGHTSHADE GARAGE', .62, M['redneon'], (0, -HD - .5, 6.86), depth=.03, bevel=.008, spacing=1.06))
    for x in (-4.2, 4.2):
        P.append(pipe(M, 'cast', [(x, -HD, 6.5), (x, -HD - .5, 6.5)], .03))
    for x in (BX - 3.2 + .0, BX + 3.1, B2 + 2.9):                 # iron lanterns
        P.append(pipe(M, 'cast', [(x, -HD - .7, 3.3), (x, -HD - 1.05, 3.5), (x, -HD - 1.1, 3.25)], .022, True))
        P.append(turned(M, 'cast', [(0, .5), (.05, .44), (.17, .3), (.17, .27), (0, .27)], (x, -HD - 1.1, 2.75), segs=6))
        P.append(turned(M, 'tail', [(0, .02), (.09, .02), (.13, .27), (0, .27)], (x, -HD - 1.1, 2.75), segs=6))
    P.append(box(M, 'roof', (2 * HW - .6, 2 * HD - .6, .2), (0, 0, H - .3), 0.0, uv=.2))
    P.append(turned(M, 'cast', [(0, 2.6), (.4, 2.3), (.3, 2.2), (.3, 0)], (4, 3, H - .2), segs=18))
    acunit(M, P, -4, 2, H - .2)
    workshop(M, P, dark=True, acc='redneon', H=5.6, tool='tray')
    outside(M, P, 'redneon')
    return out(M, P, 'Nightshade Garage')


if __name__ == '__main__':
    C.run({'ms_brick': ms_brick, 'ms_neon': ms_neon, 'ms_dock': ms_dock, 'ms_deco': ms_deco, 'ms_goth': ms_goth})

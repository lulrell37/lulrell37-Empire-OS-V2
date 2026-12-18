"""Holiday decorations that go up on the real calendar (src/seasons.js; owner 2026-12-17: "seasons and holidays go with real
life"). Christmas first (it's December):
  xmas_tree    - a 2.6 m Fraser fir: layered whorls of needle cards on a trunk, warm fairy lights spiralling down, glass baubles
                 in gold / deep red / champagne, a gold star, a velvet tree skirt and a stand
  xmas_gifts   - a pile of wrapped presents (ribbons and bows) to sit under the tree
  xmas_wreath  - a door / wall wreath with berries, pine cones and a velvet bow
    blender -b -t 2 --python tools/interiors/holiday.py -- all
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa


def needles_mat():
    return pbr('fir_needles', color=(0.05, 0.16, 0.07), rough=0.7)


def branch(mat, root, d, length, droop, w, rnd):
    """One branch: a thin tapered limb with needle twigs off both sides every few cm, angled forward and a little down, so
    it reads as a fluffy fir bough. Returns (objects, tip position)."""
    x, y, z = root
    P = lambda t: (x + d[0] * length * t, y + d[1] * length * t, z - droop * t * t)
    o = [tube('limb', [P(t / 5) for t in range(6)], w * .18, mat, res=4, bevel_res=1, taper=[1.0, 0.3])]
    side = (-d[1], d[0])
    n = max(3, int(length / 0.08))   # 0.055 gave 306k tris / 11 MB: too heavy for the tablet
    for k in range(1, n + 1):
        t = k / (n + 1)
        bx, by, bz = P(t)
        tl = w * (1.6 - 0.9 * t) * rnd.uniform(.85, 1.15)
        for sgn in (-1, 1):
            ex = bx + (side[0] * sgn * .8 + d[0] * .6) * tl
            ey = by + (side[1] * sgn * .8 + d[1] * .6) * tl
            ez = bz - tl * .25 + rnd.uniform(-.02, .03)
            o.append(tube('twig', [(bx, by, bz), ((bx + ex) / 2, (by + ey) / 2, (bz + ez) / 2 + .015), (ex, ey, ez)], w * .32, mat,
                          res=3, bevel_res=1, taper=[1.0, 0.35]))
    return o, P(1.0)


def b_tree():
    rnd = random.Random(7)
    nd = needles_mat()
    bark = pbr('fir_bark', color=(0.18, 0.11, 0.07), rough=0.9)
    o = []
    H = 2.6
    o.append(lathe('trunk', [(0, 0.12), (0.06, 0.12), (0.035, H - 0.2), (0, H - 0.2)], 16, bark))
    whorls = 15
    tips = []
    for wi in range(whorls):
        t = wi / (whorls - 1)
        z = 0.38 + t * (H - 0.62)
        L = 0.85 * (1 - t) + 0.12
        n = int(12 - 6 * t)
        for k in range(n):
            a = k * math.tau / n + wi * 0.7 + rnd.uniform(-.15, .15)
            d = (math.cos(a), math.sin(a))
            ln = L * rnd.uniform(.85, 1.05)
            br, tip = branch(nd, (0, 0, z), d, ln, 0.08 + 0.12 * (1 - t), 0.085 + 0.05 * (1 - t), rnd)
            o += br
            tips.append((tip[0] * .9, tip[1] * .9, tip[2] - 0.01, t))
    o.append(lathe('top', [(0, H - 0.3), (0.05, H - 0.3), (0, H)], 12, nd))
    # baubles: gold, deep red, champagne; on branch tips
    cols = [pbr('bauble_gold', color=(0.85, 0.62, 0.25), metal=1, rough=0.15), pbr('bauble_red', color=(0.45, 0.02, 0.04), metal=.6, rough=0.12, coat=1),
            pbr('bauble_champ', color=(0.9, 0.82, 0.68), metal=1, rough=0.2)]
    hook = pbr('bauble_cap', color=(0.7, 0.6, 0.4), metal=1, rough=.3)
    rnd.shuffle(tips)
    for i, (x, y, z, t) in enumerate(tips[:70]):
        r = 0.04 if i % 3 else 0.055
        b = lathe('bauble', [(0, -r), (r * .6, -r * .8), (r, 0), (r * .6, r * .8), (0, r)], 16, cols[i % 3])
        b.location = (x, y, z - r)
        o.append(b)
        c = lathe('cap', [(0, 0), (.008, 0), (.008, .01), (0, .01)], 8, hook); c.location = (x, y, z - .002); o.append(c)
    # fairy lights: a warm spiral of small bulbs from the top down
    bulb = pbr('fairy_bulb', color=(1, .85, .55), emit=(1, .78, .45), emit_strength=6)
    wire = pbr('fairy_wire', color=(.05, .1, .05), rough=.6)
    pts, bulbs = [], []
    for i in range(240):
        t = i / 239
        z = H - 0.35 - t * (H - 0.6)
        r = 0.12 + 0.82 * t * 0.92
        a = t * math.tau * 7
        pts.append((r * math.cos(a), r * math.sin(a), z))
        if i % 3 == 0:
            bulbs.append(pts[-1])
    o.append(tube('lights_wire', pts, 0.003, wire, res=4, bevel_res=1))
    for p in bulbs:
        s = lathe('bulb', [(0, -.012), (.007, -.006), (.007, .006), (0, .012)], 8, bulb); s.location = p; o.append(s)
    # star
    star = pbr('star_gold', color=(0.95, 0.75, 0.3), metal=1, rough=.15, emit=(1, .8, .4), emit_strength=1.5)
    pts = []
    for k in range(10):
        a = k * math.tau / 10 + math.pi / 2
        r = 0.16 if k % 2 == 0 else 0.065
        pts.append((r * math.cos(a), 0, H + 0.12 + r * math.sin(a)))
    st = poly_tube('star', pts + [pts[0]], 0.012, star, sides=6)
    o.append(st)
    o.append(loft('star_face', [[(p[0], -0.012, p[2]) for p in pts], [(p[0], 0.012, p[2]) for p in pts]], star, True, True, smooth=False))
    # stand and velvet skirt
    o.append(lathe('stand', [(0, 0), (.22, 0), (.22, .1), (.16, .12), (0, .12)], 32, pbr('stand_black', color=(.03, .03, .03), metal=.5, rough=.4)))
    skirt = pbr('velvet_red', color=(0.32, 0.02, 0.04), rough=0.55, sheen=1.0)
    o.append(lathe('skirt', [(0, .005), (.25, .02), (.7, .012), (.72, .004), (.7, 0), (0, 0)], 64, skirt))
    return o, ('Christmas tree, 2.6 m Fraser fir: layered needle whorls, warm fairy lights spiralling down, gold / deep red / '
               'champagne baubles, a gold star, black stand and a red velvet skirt.'), {'use': (0, -1.1, 0)}


def b_gifts():
    rnd = random.Random(3)
    papers = [pbr('wrap_red', color=(0.5, 0.03, 0.05), rough=.35, coat=.4), pbr('wrap_gold', color=(.8, .6, .25), metal=.8, rough=.3),
              pbr('wrap_white', color=(.92, .9, .86), rough=.4), pbr('wrap_green', color=(.04, .2, .1), rough=.35, coat=.4),
              pbr('wrap_black', color=(.03, .03, .035), rough=.3, coat=.6)]
    ribbons = [pbr('ribbon_gold', color=(.85, .65, .3), metal=.9, rough=.25), pbr('ribbon_red', color=(.6, .03, .05), rough=.3, coat=.5),
               pbr('ribbon_white', color=(.95, .95, .95), rough=.3)]
    o = []
    spots = [(-.35, .1, .34, .26, .22), (.05, .25, .28, .28, .18), (.4, .05, .4, .3, .26), (-.1, -.25, .22, .22, .3), (.3, -.3, .3, .2, .14),
             (-.45, -.25, .26, .2, .16), (.0, .0, .18, .18, .12)]
    for i, (x, y, w, d, h) in enumerate(spots):
        z0 = .22 if i == 6 else 0
        pp, rb = papers[i % len(papers)], ribbons[(i + 1) % len(ribbons)]
        rot = rnd.uniform(-.4, .4)
        box = rbox('gift', (w, d, h), (x, y, z0 + h / 2), pp, bev=.004, segs=2, uv=None)
        bx = [box]
        bx.append(rbox('rib1', (w + .004, .025, h + .004), (x, y, z0 + h / 2), rb, bev=.001, uv=None))
        bx.append(rbox('rib2', (.025, d + .004, h + .004), (x, y, z0 + h / 2), rb, bev=.001, uv=None))
        for sx in (-1, 1):   # the bow: two loops and tails
            lp = tube('bow', [(x, y, z0 + h), (x + sx * .05, y + .02, z0 + h + .04), (x + sx * .08, y, z0 + h + .02), (x + sx * .04, y - .01, z0 + h + .005), (x, y, z0 + h)],
                      .008, rb, res=4, bevel_res=2)
            lp.scale.y = 1
            bx.append(lp)
        for b in bx:
            b.rotation_euler.z = rot
        o += bx
    return o, 'A pile of seven wrapped presents in red, gold, white, green and black paper with ribbons and bows.', {}


def b_wreath():
    nd = needles_mat()
    o = []
    rnd = random.Random(5)
    R = 0.28
    for k in range(60):
        a = k * math.tau / 60
        for j in range(3):
            r = R + (j - 1) * .045
            p0 = (r * math.cos(a), 0, r * math.sin(a))
            d = (math.cos(a + 1.2 + j), math.sin(a + 1.2 + j))
            o.append(tube('needle', [p0, (p0[0] + d[0] * .09, rnd.uniform(-.03, .03), p0[2] + d[1] * .09)], .02, nd, res=4, bevel_res=1, taper=[1, .2]))
    berry = pbr('holly_berry', color=(.6, .02, .03), rough=.2, coat=1)
    for k in range(18):
        a = k * math.tau / 18 + .1
        b = lathe('berry', [(0, -.013), (.013, 0), (0, .013)], 10, berry); b.location = (R * math.cos(a), -.04, R * math.sin(a)); o.append(b)
    cone = pbr('pine_cone', color=(.3, .18, .09), rough=.8)
    for k in range(6):
        a = k * math.tau / 6 + .5
        c = lathe('cone', [(0, 0), (.025, .015), (.02, .05), (0, .06)], 12, cone); c.rotation_euler = (math.pi / 2, 0, a); c.location = (R * math.cos(a), -.03, R * math.sin(a)); o.append(c)
    vel = pbr('velvet_red', color=(0.32, 0.02, 0.04), rough=0.55, sheen=1.0)
    for sx in (-1, 1):
        o.append(tube('bowloop', [(0, -.05, -R), (sx * .08, -.06, -R + .05), (sx * .12, -.05, -R), (sx * .06, -.05, -R - .02), (0, -.05, -R)], .02, vel, res=6, bevel_res=3))
        o.append(tube('bowtail', [(0, -.05, -R), (sx * .04, -.05, -R - .07), (sx * .07, -.05, -R - .12)], .016, vel, res=6, bevel_res=3))
    return o, 'Christmas wreath: fir needles, red holly berries, pine cones and a red velvet bow.', {}, {'_keep_z': True}


if __name__ == '__main__':
    run({'xmas_tree': b_tree, 'xmas_gifts': b_gifts, 'xmas_wreath': b_wreath})

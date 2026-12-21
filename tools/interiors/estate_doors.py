"""The front doors of the three estates he knocks at (scratch/office-look3/src/knock.js). Our own designs.

Each house gets two models: a fixed frame (jambs, head, transom light; 4.0 m wide opening) and ONE leaf, hinged on its left edge
(-x), meeting stile on the right; the game mirrors it for the other half. Both faces are finished: he sees them from inside too.
  mansion  modern villa: fluted walnut between bronze edges, a full-height bronze bar pull, a clear transom
  wayne    old manor: oak stiles and rails, raised and fielded panels in bolection moulding, brass ring knockers, leaded transom
  keep     castle: thick oak planks, forged strap hinges with spear ends, pyramid studs, ring handles, an iron grille over them
  blender.sh -b -t 2 --python tools/interiors/estate_doors.py -- all
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *

W = 4.0            # the opening
J = 0.14           # jamb width
LW = W / 2 - J - 0.004   # leaf width
LH = 3.12          # leaf height; the transom sits above


def moved(ob, loc, rot=None):
    ob.location = loc
    if rot:
        ob.rotation_euler = rot
    apply_xform(ob)
    return ob


def both(fn):
    """fn(s) for the front (-Y, s=-1) and the back (s=+1)."""
    out = []
    for s in (-1, 1):
        out += fn(s)
    return out


def frame(objs, mat, H, prof=((0, .16), (.05, .16), (.05, .19), (.10, .19), (.115, .175), (.14, .175))):
    """Jambs, head and transom bar, each a stepped moulding (x = across from the opening's edge, y = half depth)."""
    d = 0.32
    for sx in (-1, 1):
        objs.append(rbox('jamb', (J, d, H), (sx * (W / 2 - J / 2), 0, H / 2), mat, .008, 3, uv=.9, uv_rot=True))
        for i, (o, w, dd) in enumerate(((.02, .05, .37), (.075, .03, .35))):
            objs.append(rbox('jambstep', (w, dd, H), (sx * (W / 2 - o - w / 2), 0, H / 2), mat, .010, 3, uv=.9, uv_rot=True))
    for z, h in ((H - J / 2, J), (LH + .06, .11)):
        objs.append(rbox('head', (W - 2 * J, d, h), (0, 0, z), mat, .008, 3, uv=.9))
        objs.append(rbox('headstep', (W - 2 * J, .36, h * .4), (0, 0, z), mat, .010, 3, uv=.9))
    objs.append(rbox('sill', (W - 2 * J, .34, .014), (0, 0, .007), MATS.get('bronze') or MATS.get('brass') or MATS.get('iron'), .004, 2, uv=.4))


def ringpanel(name, w, h, loc, s, wood, bol):
    """Raised and fielded panel with a bolection moulding round it, on face s."""
    x, z = loc
    out = []
    # the field: a stepped, bevelled slab standing proud in the middle
    out.append(rbox(name + 'bed', (w, .012, h), (x, s * .034, z), wood, .002, 1, uv=.9, uv_rot=True))
    out.append(rbox(name + 'field', (w - .20, .030, h - .20), (x, s * .046, z), wood, .016, 4, angle=20, uv=.9, uv_rot=True))
    # the moulding: a swept ogee, mitred at the corners
    pr = [(0, 0), (.004, .020), (.016, .030), (.030, .032), (.042, .022), (.052, .020), (.060, .008), (.062, 0)]
    rings = []
    for (a, b) in pr:
        hw, hh = w / 2 + .022 - a, h / 2 + .022 - a
        y = s * (.040 + b)
        rings.append([(x - hw, y, z - hh), (x + hw, y, z - hh), (x + hw, y, z + hh), (x - hw, y, z + hh)])
    ob = loft(name + 'bol', rings, bol, smooth=False)
    uv_box(ob, .9)
    bpy.context.view_layer.objects.active = ob
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # an open strip: make sure it faces out of the door
    if sum(f.normal.y * f.calc_area() for f in bm.faces) * s < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()
    out.append(ob)
    return out


def knocker(x, z, s, mat, r=.085):
    """A ring in a cast boss: rosette, leaf-edged plate, the ring hanging from it and its strike plate."""
    o = []
    rot = (math.pi / 2 if s < 0 else -math.pi / 2, 0, 0)
    y = s * .062
    pl = [(0, .030), (.018, .030), (.026, .026), (.030, .018), (.044, .016), (.050, .010), (.062, .009), (.066, .004), (.068, 0)]
    o.append(moved(lathe('boss', pl, 40, mat), (x, y, z), rot))
    for i in range(10):
        a = TAU * i / 10
        o.append(moved(lathe('petal', [(0, .009), (.006, .008), (.010, .004), (.011, 0)], 12, mat),
                       (x + math.cos(a) * .056, y + s * .009, z + math.sin(a) * .056), rot))
    pts = [(x + math.sin(TAU * k / 28) * r, y + s * (.034 + .010 * (1 - math.cos(TAU * k / 28))), z - r + math.cos(TAU * k / 28) * r + .004)
           for k in range(28)]
    o.append(poly_tube('ring', pts, .0095, mat, True, 12))
    o.append(moved(lathe('strike', [(0, .026), (.012, .025), (.017, .018), (.018, .006), (.030, .005), (.032, 0)], 28, mat),
                   (x, y, z - 2 * r + .002), rot))
    return o


def lever(x, z, s, mat):
    """An entry set: a tall shaped plate, a keyhole, a lever."""
    o = [rbox('plate', (.062, .010, .30), (x, s * .066, z), mat, .012, 4, uv=.2)]
    rot = (math.pi / 2 if s < 0 else -math.pi / 2, 0, 0)
    o.append(moved(lathe('rose', [(0, .032), (.011, .032), (.012, .010), (.022, .008), (.024, 0)], 28, mat), (x, s * .070, z + .05), rot))
    o.append(tube('leverarm', [(x, s * .100, z + .05), (x - .03, s * .106, z + .05), (x - .08, s * .104, z + .047), (x - .125, s * .100, z + .052)],
                  .0085, mat, 10, 4, taper=[1.1, .75]))
    o.append(moved(lathe('keyhole', [(0, .003), (.009, .0045), (.015, .003), (.016, 0)], 20, mat), (x, s * .071, z - .07), rot))
    return o


def hinges(objs, mat, zs):
    for z in zs:
        for k in range(5):
            objs.append(moved(lathe('knuckle', [(0, .024), (.013, .024), (.0145, .021), (.0145, -.021), (.013, -.024), (0, -.024)], 16, mat),
                              (-LW / 2 - .002, .052, z + (k - 2) * .049)))
        for e in (-1, 1):
            objs.append(moved(lathe('finial', [(0, .026), (.006, .022), (.009, .012), (.006, .004), (.010, 0)] if e > 0 else
                                    [(.010, 0), (.006, -.004), (.009, -.012), (.006, -.022), (0, -.026)], 14, mat), (-LW / 2 - .002, .052, z + e * .122)))


# ------------------------------------------------------------------------------------------------ the mansion
def mats_mansion():
    pbr('walnut', asset='Wood060', size=1024, tint=(.20, .115, .070), mix=.62, rough_gain=.75, normal=.6, coat=.25)
    pbr('bronze', color=(.24, .175, .115), metal=1.0, rough=.30)
    pbr('glass', color=(.80, .88, .90), rough=.04, alpha=.22)


def b_mansion_leaf():
    mats_mansion()
    wal, br = MATS['walnut'], MATS['bronze']
    o = [rbox('core', (LW - .02, .060, LH), (0, 0, LH / 2 + .008), wal, .003, 2, uv=.9, uv_rot=True)]
    x0, x1 = -LW / 2 + .055, LW / 2 - .235

    def face(s):
        r = []
        # flutes: real half-round reeds side by side, stopped by a bronze band at the top and the bottom
        n = 34
        p = (x1 - x0) / n
        for i in range(n):
            cx = x0 + p * (i + .5)
            rings = []
            for zz in (.175, LH - .125):
                rings.append([(cx + p * .49 * math.cos(math.pi * k / 8), s * (.030 + .019 * math.sin(math.pi * k / 8)), zz) for k in range(9)])
            q = loft('reed', rings, wal, closed=False, smooth=True)
            bm = bmesh.new(); bm.from_mesh(q.data)
            if sum(f.normal.y for f in bm.faces) * s < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.to_mesh(q.data); bm.free()
            uv_box(q, .9, True, (i * .137, 0))
            r.append(q)
        for z, h in ((.095, .15), (LH - .055, .13)):
            r.append(rbox('band', (LW - .03, .024, h), (0, s * .036, z), br, .004, 3, uv=.4))
        r.append(rbox('edgeL', (.030, .026, LH - .24), (-LW / 2 + .032, s * .036, LH / 2 + .02), br, .004, 3, uv=.4))
        r.append(rbox('trim', (.014, .028, LH - .24), (x1 + .010, s * .036, LH / 2 + .02), br, .004, 3, uv=.4))
        r.append(rbox('stile', (.185, .016, LH - .24), (LW / 2 - .118, s * .036, LH / 2 + .02), wal, .003, 2, uv=.9, uv_rot=True))
        # the full-height pull on three posts, a flush lock below
        hx = LW / 2 - .10
        r.append(moved(lathe('pull', [(0, 1.02), (.013, 1.018), (.017, 1.008), (.017, -1.008), (.013, -1.018), (0, -1.02)], 28, br), (hx, s * .125, 1.42)))
        rot = (math.pi / 2 if s < 0 else -math.pi / 2, 0, 0)
        for z in (.56, 1.42, 2.28):
            r.append(moved(lathe('post', [(0, .082), (.011, .082), (.011, .012), (.020, .008), (.022, 0)], 20, br), (hx, s * .042, z), rot))
        r.append(moved(lathe('lock', [(0, .010), (.010, .010), (.012, .007), (.026, .006), (.028, 0)], 28, br), (hx, s * .044, 1.05 - .74), rot))
        return r
    o += both(face)
    o.append(rbox('astragal', (.026, .078, LH), (LW / 2 - .010, 0, LH / 2 + .008), br, .005, 3, uv=.4))
    hinges(o, br, (.35, 1.2, 2.05, 2.85))
    return o, 'One leaf of the mansion front door: fluted walnut, bronze bands and a full-height bar pull. Hinge edge -x.', {}, None, {'dir': (.35, -1, .12)}


def b_mansion_frame():
    mats_mansion()
    H = 4.6
    br, gl = MATS['bronze'], MATS['glass']
    o = []
    frame(o, br, H)
    z0, z1 = LH + .115, H - J
    for x in (-.93, 0, .93):
        o.append(rbox('mullion', (.040, .11, z1 - z0), (x, 0, (z0 + z1) / 2), br, .006, 3, uv=.4))
    o.append(rbox('pane', (W - 2 * J, .012, z1 - z0), (0, 0, (z0 + z1) / 2), gl, 0, uv=0))
    for x in (-1.395, -.465, .465, 1.395):   # glazing beads
        for s in (-1, 1):
            for z in (z0 + .010, z1 - .010):
                o.append(rbox('bead', (.88, .020, .020), (x, s * .018, z), br, .005, 2, uv=.4))
    return o, 'The mansion front door frame: bronze jambs and a clear transom in four lights.', {}, None, {'dir': (.3, -1, .1)}


# ------------------------------------------------------------------------------------------------ Wayne Manor
def mats_wayne():
    pbr('oak', asset='Wood051', size=1024, tint=(.155, .078, .042), mix=.66, rough_gain=.72, normal=.8, coat=.3)
    pbr('brass', color=(.62, .44, .19), metal=1.0, rough=.27)
    pbr('lead', color=(.10, .10, .11), metal=.8, rough=.5)
    pbr('glass', color=(.93, .80, .55), rough=.12, alpha=.42)


def b_wayne_leaf():
    mats_wayne()
    ok, br = MATS['oak'], MATS['brass']
    o = [rbox('core', (LW - .02, .058, LH), (0, 0, LH / 2 + .008), ok, .003, 2, uv=.9, uv_rot=True)]
    st = .165

    def face(s):
        r = []
        for sx in (-1, 1):
            r.append(rbox('stile', (st, .026, LH - .01), (sx * (LW / 2 - .010 - st / 2), s * .040, LH / 2 + .008), ok, .005, 3, uv=.9, uv_rot=True))
        rails = ((.150, .28), (1.07, .20), (2.18, .16), (LH - .085, .18))
        for z, h in rails:
            r.append(rbox('rail', (LW - .02 - 2 * st, .026, h), (0, s * .040, z), ok, .005, 3, uv=.9))
        pw = (LW - .02 - 2 * st - .13) / 2
        for a, b in zip(rails[:-1], rails[1:]):
            z0, z1 = a[0] + a[1] / 2, b[0] - b[1] / 2
            r.append(rbox('muntin', (.13, .026, z1 - z0), (0, s * .040, (z0 + z1) / 2), ok, .005, 3, uv=.9, uv_rot=True))   # between the rails
            for sx in (-1, 1):
                r += ringpanel('p', pw, z1 - z0, (sx * (pw / 2 + .065), (z0 + z1) / 2), s, ok, ok)
        # a kick plate with its screws, the knocker outside, the entry set both sides
        r.append(rbox('kick', (LW - .07, .006, .235), (0, s * .056, .150), br, .0025, 2, uv=.5))
        rot = (math.pi / 2 if s < 0 else -math.pi / 2, 0, 0)
        for i in range(9):
            for z in (.052, .248):
                r.append(moved(lathe('screw', [(0, .0026), (.004, .0022), (.0056, 0)], 12, br), ((i - 4) * (LW - .13) / 8, s * .059, z), rot))
        r += lever(LW / 2 - .085, 1.09, s, br)
        if s < 0:
            r += knocker(0, 1.72, s, br, .095)
        return r
    o += both(face)
    o.append(rbox('astragal', (.040, .096, LH), (LW / 2 - .012, 0, LH / 2 + .008), ok, .012, 4, uv=.9, uv_rot=True))
    hinges(o, br, (.35, 1.2, 2.05, 2.85))
    return o, 'One leaf of the manor front door: oak, six raised and fielded panels a side, brass knocker and kick plate. Hinge edge -x.', {}, None, {'dir': (.35, -1, .12)}


def b_wayne_frame():
    mats_wayne()
    H = 4.6
    ok, le, gl, br = MATS['oak'], MATS['lead'], MATS['glass'], MATS['brass']
    o = []
    frame(o, ok, H)
    z0, z1 = LH + .115, H - J
    zc, hh = (z0 + z1) / 2, (z1 - z0) / 2
    hw = W / 2 - J
    o.append(rbox('pane', (2 * hw, .010, 2 * hh), (0, 0, zc), gl, 0, uv=0))
    for x in (-hw / 3, hw / 3):
        o.append(rbox('mullion', (.075, .13, 2 * hh), (x, 0, zc), ok, .014, 4, uv=.9, uv_rot=True))
    # leaded diamonds: real cames, cut to each light
    lw = hw * 2 / 3 - .075
    step = .235
    for cx in (-hw * 2 / 3, 0, hw * 2 / 3):
        x0, x1 = cx - lw / 2, cx + lw / 2
        for sl in (-1, 1):
            c = -3.0
            while c < 3.0:
                # z - zc = sl*1.35*(x-cx) + c, clipped to the light
                m = sl * 1.35
                pts = []
                for x in (x0, x1):
                    z = m * (x - cx) + c
                    if -hh <= z <= hh:
                        pts.append((x, z))
                for z in (-hh, hh):
                    x = cx + (z - c) / m
                    if x0 < x < x1:
                        pts.append((x, z))
                if len(pts) >= 2:
                    a, b = min(pts), max(pts)
                    if math.hypot(a[0] - b[0], a[1] - b[1]) > .03:
                        o.append(poly_tube('came', [(a[0], 0, zc + a[1]), (b[0], 0, zc + b[1])], .0085, le, False, 8))
                c += step * 1.35
        for z in (z0 + .012, z1 - .012):
            for s in (-1, 1):
                o.append(rbox('bead', (lw, .022, .024), (cx, s * .020, z), ok, .006, 2, uv=.9))
    # a carved keystone rosette over the meeting line
    for s in (-1, 1):
        rot = (math.pi / 2 if s < 0 else -math.pi / 2, 0, 0)
        o.append(moved(lathe('rosette', [(0, .040), (.018, .038), (.026, .028), (.034, .026), (.050, .034), (.062, .026), (.068, .010), (.074, .008), (.076, 0)], 40, ok),
                       (0, s * .178, LH + .06), rot))
    return o, 'The manor front door frame: moulded oak and a leaded diamond transom in three lights.', {}, None, {'dir': (.3, -1, .1)}


# ------------------------------------------------------------------------------------------------ the keep
def mats_keep():
    pbr('plank', asset='Wood051', size=1024, tint=(.100, .078, .056), mix=.72, rough_gain=1.25, normal=1.2)
    pbr('iron', asset='Metal032', size=1024, tint=(.055, .057, .060), mix=.85, metal=.85, rough_gain=1.1, normal=.6)


def stud(x, y, z, s, mat, r=.030):
    rot = (math.pi / 2 if s < 0 else -math.pi / 2, 0, 0)
    ob = lathe('stud', [(0, r * .95), (r * .55, r * .50), (r, r * .14), (r * 1.02, 0)], 4, mat, smooth=False)
    ob.rotation_euler = (0, 0, math.pi / 4)
    apply_xform(ob)
    return moved(ob, (x, y, z), rot)


def strap(objs, z, s, mat, L):
    """A forged strap: a tapered bar from the hinge, swelling at each stud, ending in a spear."""
    x0 = -LW / 2 + .015
    n = 60
    top, bot = [], []
    for i in range(n + 1):
        t = i / n
        x = x0 + L * t
        h = .062 * (1 - .45 * t) + .012 * max(0, math.cos(t * TAU * 5)) ** 3
        if t > .86:   # the spear head
            q = (t - .86) / .14
            h = .036 + .058 * math.sin(math.pi * min(1, q * 1.15) ** .8) if q < .55 else max(.001, .088 * (1 - q) / .45)
        top.append((x, h)); bot.append((x, -h))
    rings = []
    for (x, h) in top:
        y0, y1 = s * .052, s * .070
        e = min(.007, h * .4)
        rings.append([(x, y0, z - h), (x, y1 - s * .005, z - h), (x, y1, z - h + e), (x, y1, z + h - e), (x, y1 - s * .005, z + h), (x, y0, z + h)])
    ob = loft('strap', rings, mat, cap_start=True, cap_end=True, smooth=False)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    uv_box(ob, .5)
    objs.append(ob)
    for k in range(5):
        objs.append(stud(x0 + L * k / 5 + .035, s * .069, z, s, mat, .026))


def b_keep_leaf():
    mats_keep()
    pk, ir = MATS['plank'], MATS['iron']
    o = []
    # seven planks, each its own width, thickness and grain
    ws = [.27, .24, .29, .25, .28, .23, .30]
    k = (LW - .02) / sum(ws)
    x = -LW / 2 + .010
    for i, w in enumerate(ws):
        w *= k
        t = .100 + (.006 if i % 2 else 0)
        p = rbox('plank', (w - .006, t, LH), (x + w / 2, 0, LH / 2 + .008), pk, .009, 3, uv=None)
        uv_box(p, .9, True, (i * .31, i * .17))
        o.append(p)
        x += w

    def face(s):
        r = []
        for z in (.42, 1.56, 2.70):
            strap(r, z, s, ir, LW * .90)
        # the rim and the studs in rows between the straps
        for z, h in ((.045, .075), (LH - .035, .075)):
            r.append(rbox('rim', (LW - .02, .014, h), (0, s * .058, z), ir, .004, 2, uv=.5))
        r.append(rbox('rimv', (.075, .014, LH - .16), (LW / 2 - .048, s * .058, LH / 2 + .008), ir, .004, 2, uv=.5))
        for z in (.72, .99, 1.26, 1.86, 2.13, 2.40):
            for i in range(6):
                sx = -LW / 2 + .15 + i * (LW - .36) / 5
                if abs(z - 1.26) < .01 and i == 5:
                    continue
                r.append(stud(sx, s * .050, z, s, ir, .030))
        for i in range(10):
            r.append(stud(LW / 2 - .048, s * .064, .20 + i * (LH - .40) / 9, s, ir, .020))
        # the ring handle on a square forged plate
        hx, hz = LW / 2 - .22, 1.22
        r.append(rbox('plate', (.20, .016, .20), (hx, s * .062, hz), ir, .006, 3, uv=.4))
        for a in (-1, 1):
            for b in (-1, 1):
                r.append(stud(hx + a * .078, s * .069, hz + b * .078, s, ir, .014))
        rot = (math.pi / 2 if s < 0 else -math.pi / 2, 0, 0)
        r.append(moved(lathe('boss', [(0, .050), (.020, .046), (.030, .032), (.034, .012), (.050, .008), (.054, 0)], 28, ir), (hx, s * .068, hz + .02), rot))
        R = .105
        pts = [(hx + math.sin(TAU * q / 32) * R, s * (.104 + .012 * (1 - math.cos(TAU * q / 32))), hz + .02 - R + math.cos(TAU * q / 32) * R) for q in range(32)]
        r.append(poly_tube('ring', pts, .0135, ir, True, 12))
        return r
    o += both(face)
    hinges(o, ir, (.42, 1.56, 2.70))
    return o, 'One leaf of the keep gate: seven oak planks, forged strap hinges, pyramid studs, a ring handle. Hinge edge -x.', {}, None, {'dir': (.35, -1, .12)}


def b_keep_frame():
    mats_keep()
    H = 5.0
    pk, ir = MATS['plank'], MATS['iron']
    o = []
    frame(o, pk, H)
    z0, z1 = LH + .115, H - J
    hw = W / 2 - J
    n = 13
    for i in range(n):   # upright bars with spear points toward the head, flats across, a collar at every crossing
        x = -hw + (i + .5) * 2 * hw / n
        o.append(poly_tube('bar', [(x, 0, z0 - .02), (x, 0, z1 - .20)], .017, ir, False, 10))
        o.append(moved(lathe('spear', [(.017, 0), (.026, .012), (.018, .026), (.034, .070), (.018, .130), (0, .185)], 12, ir), (x, 0, z1 - .20)))
    for z in (z0 + .22, (z0 + z1) / 2, z1 - .26):
        o.append(rbox('flat', (2 * hw, .046, .042), (0, 0, z), ir, .006, 3, uv=.5))
        for i in range(n):
            x = -hw + (i + .5) * 2 * hw / n
            for s in (-1, 1):
                o.append(stud(x, s * .023, z, s, ir, .018))
    for sx in (-1, 1):   # iron shoes on the jambs
        for z in (.16, 1.56, 2.70):
            for s in (-1, 1):
                o.append(rbox('shoe', (J - .01, .012, .20), (sx * (W / 2 - J / 2), s * .190, z), ir, .005, 2, uv=.5))
                for e in (-1, 1):
                    o.append(stud(sx * (W / 2 - J / 2), s * .196, z + e * .062, s, ir, .018))
    return o, 'The keep gate frame: heavy oak with iron shoes and a spear-topped grille over the doors.', {}, None, {'dir': (.3, -1, .1)}


run({'door_mansion_leaf': b_mansion_leaf, 'door_mansion_frame': b_mansion_frame, 'door_wayne_leaf': b_wayne_leaf,
     'door_wayne_frame': b_wayne_frame, 'door_keep_leaf': b_keep_leaf, 'door_keep_frame': b_keep_frame})

"""Bedroom pieces: king & queen beds, crib, nightstand, dresser."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa


def headboard_channels(n_ch, depth=0.012, width=0.014, top_frac=0.92):
    """Vertical channel stitching on the front (-Y) face of a softbox headboard."""
    def f(co, half, r):
        co = co.copy()
        hx, hy, hz = half
        x = co[:, 0]
        z = co[:, 2] / hz
        front = co[:, 1] < -hy * 0.5
        xs = np.linspace(-hx, hx, n_ch + 1)[1:-1]
        g = np.zeros_like(x)
        for xk in xs:
            g = np.maximum(g, np.exp(-((x - xk) / width) ** 2))
        mask = np.clip((top_frac - np.abs(z)) / 0.06, 0, 1)
        co[:, 1] += front * depth * g * mask
        # pillowed channels: each channel crowns slightly between seams
        bump = (1 - g) * 0.006 * mask
        co[:, 1] -= front * bump
        return co
    return f


def bed(name, W, L, fab_head, fab_duvet, fab_throw, desc, channels=14, head_h=1.30, throw_col=(0.55, 0.32, 0.2),
        n_pillows=2, seed=3):
    """Modern upholstered platform bed. Mattress W x L (m)."""
    objs = []
    up = pbr('fabric_upholstery', asset=fab_head[0], tint=fab_head[1], size=1024, rough_gain=1.0, rough_bias=0.15,
             normal=0.8, sheen=0.6)
    sheet = pbr('fabric_sheet', asset='Fabric062', tint=(0.92, 0.91, 0.89), size=1024, contrast=0.5, rough_bias=0.2,
                normal=0.5, sheen=0.4)
    duv = pbr('fabric_duvet', maps=quilted_maps(fab_duvet[0], fab_duvet[1], cells=3), normal=1.0, sheen=0.5)
    thr = pbr('fabric_throw', maps=knit_maps(throw_col), normal=1.0, sheen=0.8)
    mat_m = pbr('fabric_mattress', asset='Fabric048', tint=(0.86, 0.86, 0.85), size=512, contrast=0.6, normal=1.0,
                rough_bias=0.2)
    plinth = pbr('wood', asset='Wood051', size=1024, rough_bias=0.1, normal=0.7)

    fw, fl = W + 0.13, L + 0.17          # frame outer
    y0 = -0.04                             # mattress centre y (head side +Y)
    ftop = 0.33
    # ---- plinth (recessed dark wood base with eased corners)
    objs.append(rbox('plinth', (fw - 0.16, fl - 0.16, 0.075), (0, y0, 0.0375), plinth, bev=0.006, uv=0.8))
    # ---- upholstered rails: left, right, foot (wrap) + inner deck
    rail_t = 0.075
    rh = ftop - 0.07
    zc = 0.07 + rh / 2
    yfoot = y0 - fl / 2
    yhead = y0 + fl / 2
    for sx in (-1, 1):
        objs.append(softbox('rail', (rail_t, fl - rail_t, rh), 0.022, (0.03, 0.07, 0.04), up,
                            deform=cushion_deform(0.002, 0.003, 0.004), loc=(sx * (fw / 2 - rail_t / 2), y0 + rail_t / 2, zc),
                            uv=0.45))
    objs.append(softbox('rail_foot', (fw, rail_t, rh), 0.022, (0.07, 0.03, 0.04), up, deform=cushion_deform(0.002, 0.004, 0.003),
                        loc=(0, yfoot + rail_t / 2, zc), uv=0.45))
    objs.append(rbox('deck', (fw - 2 * rail_t + 0.004, fl - rail_t, 0.04), (0, y0 + rail_t / 2, 0.23), plinth,
                     bev=0.003, uv=0.8))
    # ---- mattress: quilted, rounded, piped top & bottom
    mz0, mh = 0.25, 0.28
    mt = mz0 + mh
    objs.append(softbox('mattress', (W, L, mh), 0.035, (0.14, 0.14, 0.05), mat_m, deform=cushion_deform(0.008, 0.004, 0.004),
                        loc=(0, y0, mz0 + mh / 2), uv=0.5))
    pip = pbr('fabric_piping', color=(0.5, 0.5, 0.52), rough=0.7)
    for z in (mz0 + 0.02, mt - 0.02):
        objs.append(poly_tube('piping', rrect_path(W + 0.004, L + 0.004, 0.04, z, 6, 0, y0), 0.0045, pip))
    # ---- fitted sheet: top + 12 cm down the sides, elastic hem
    sh = softbox('sheet', (W + 0.012, L + 0.012, mh + 0.012), 0.04, (0.085, 0.085, 0.035), sheet,
                 deform=cushion_deform(0.01, 0.004, 0.004), loc=(0, y0, mz0 + mh / 2), uv=0.6)
    bm = bmesh.new(); bm.from_mesh(sh.data)
    cut = mt - 0.13
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < cut], context='FACES')
    bm.to_mesh(sh.data); bm.free()
    solidify(sh, 0.003)
    objs.append(sh)
    hem_z = cut + 0.012
    objs.append(poly_tube('hem', rrect_path(W + 0.016, L + 0.016, 0.045, hem_z, 6, 0, y0), 0.0055, sheet))
    # ---- headboard: channel-stitched upholstered panel on a slim base
    hb_t = 0.11
    hb_y = yhead + hb_t / 2 - 0.005
    hb = softbox('headboard', (fw + 0.06, hb_t, head_h), 0.045, (0.014, 0.05, 0.085), up,
                 deform=headboard_channels(channels), loc=(0, hb_y, 0.07 + head_h / 2), uv=0.45, k=4)
    objs.append(hb)
    # welt piping around the headboard face perimeter
    hw, hh = fw + 0.06, head_h
    pts = rrect_path(hw - 0.012, hh - 0.012, 0.04, 0, 6)
    pts = [(p[0], hb_y - hb_t / 2 + 0.004, 0.07 + hh / 2 + p[1]) for p in pts]
    objs.append(poly_tube('hb_welt', pts, 0.005, up))

    # ---- cloth: duvet, turn-down, throw
    proxies = [rbox('pm', (W + 0.02, L + 0.02, mt - 0.0), (0, y0, mt / 2), None, bev=0.03, segs=3, uv=None),
               rbox('pf', (fw, fl, ftop), (0, y0, ftop / 2), None, bev=0.02, segs=2, uv=None),
               rbox('ph', (fw + 0.06, hb_t, head_h), (0, hb_y, 0.07 + head_h / 2), None, bev=0.04, uv=None)]
    proxies = [apply_mods(p) for p in proxies]
    hang = 0.30
    dw = W + 2 * hang + 0.06
    d_head = y0 + L / 2 - 0.58
    d_foot = yfoot - hang + 0.05
    dl = d_head - d_foot
    nx, ny = int(dw / 0.036), int(dl / 0.036)
    dv = grid('duvet', dw, dl, nx, ny, mt + 0.03, 0, (d_head + d_foot) / 2, duv)
    dv = drape(dv, proxies, frames=55, mass=0.12, stiffness=15, bending=3.0, friction=10, self_col=True)
    # turn-down fold at the head edge, dropped on the duvet
    tdl = 0.36
    td = grid('turndown', dw - 0.02, tdl, nx, int(tdl / 0.03), mt + 0.12, 0, d_head - tdl / 2 + 0.03, duv)
    dv_col = dup(dv, 'dvcol')
    td = drape(td, proxies + [dv_col], frames=45, mass=0.12, stiffness=15, bending=3.0, friction=10)
    # throw across the foot
    tw = W + 0.5
    th_l = 0.52
    tr = grid('throw', tw, th_l, int(tw / 0.03), int(th_l / 0.03), mt + 0.2, 0, yfoot + 0.48, thr)
    tr = drape(tr, proxies + [dv_col], frames=45, mass=0.1, stiffness=10, bending=1.5, friction=12)
    bpy.data.objects.remove(dv_col)
    for p in proxies:
        bpy.data.objects.remove(p)
    for ob, t, uvs in ((dv, 0.04, 0.75), (td, 0.035, 0.75), (tr, 0.03, 0.45)):
        uv_box(ob, uvs)
        solidify(ob, t)
        set_smooth(ob, True)
        objs.append(ob)
    # ---- pillows (sleeping) + decorative cushions
    pil = pbr('fabric_pillow', asset='Fabric062', tint=(0.94, 0.93, 0.91), size=512, contrast=0.4, rough_bias=0.2,
              normal=0.5, sheen=0.4)
    cush = pbr('fabric_cushion', asset=fab_throw, tint=tuple(min(1, c * 1.15) for c in throw_col), size=512,
               contrast=1.0, normal=1.0, sheen=0.7)
    pw = (W - 0.06) / n_pillows
    yh = y0 + L / 2
    for row, (ang, dy, dz) in enumerate(((math.radians(78), 0.11, 0.30), (math.radians(48), 0.31, 0.175))):
        for i in range(n_pillows):
            x = -W / 2 + 0.03 + pw * (i + 0.5)
            p = softbox('pillow', (pw - 0.04, 0.50, 0.17), 0.08, 0.035, pil,
                        deform=pillow_deform(1.0, 0.07, 3.0, 0.08, seed + i + 4 * row), uv=0.4)
            place(p, (x + (i - 0.5) * 0.01, yh - dy, mt + dz), (ang, (i - 0.5) * 0.03, (i - 0.5) * 0.04 * (row * 2 - 1)))
            objs.append(p)
    for i, x in enumerate((-0.33, 0.33)):
        c = softbox('cushion', (0.48, 0.48, 0.15), 0.07, 0.03, cush,
                    deform=pillow_deform(1.1, 0.09, 3.0, 0.1, seed + 11 + i), uv=0.3)
        place(c, (x, yh - 0.47, mt + 0.165), (math.radians(22), 0, (-1 if i else 1) * 0.08))
        objs.append(c)
    lum = softbox('lumbar', (0.62, 0.30, 0.13), 0.06, 0.03, cush, deform=pillow_deform(1.0, 0.08, 3.0, 0.08, seed + 20),
                  uv=0.3)
    place(lum, (0, yh - 0.62, mt + 0.135), (math.radians(20), 0, 0))
    objs.append(lum)
    anchors = {'use_left': (-(fw / 2 + 0.35), y0 + 0.2, 0.0), 'use_right': (fw / 2 + 0.35, y0 + 0.2, 0.0),
               'sleep_left': (-W / 4, y0 + 0.1, mt + 0.05), 'sleep_right': (W / 4, y0 + 0.1, mt + 0.05),
               'sit_foot': (0, yfoot + 0.25, mt)}
    return objs, desc, anchors


def b_king():
    return bed('bed_king_modern', 1.93, 2.03, ('Fabric030', (0.34, 0.36, 0.40)), ('Fabric045', (0.86, 0.84, 0.80)),
               'Fabric061', 'King platform bed: channel-stitched upholstered headboard, quilted mattress with piping, fitted '
               'sheet, draped duvet with turn-down, 4 pillows, 2 cushions + lumbar, knit throw at the foot.',
               throw_col=(0.58, 0.36, 0.24))


def b_queen():
    objs, _, anchors = bed('bed_queen_modern', 1.52, 2.03, ('Fabric045', (0.66, 0.60, 0.52)),
                           ('Fabric062', (0.66, 0.71, 0.66)), 'Fabric061', '', channels=0, head_h=1.12,
                           throw_col=(0.86, 0.83, 0.76), seed=9)
    return objs, ('Queen platform bed: plain upholstered linen headboard with welt, sage quilted duvet, 4 pillows, '
                  '2 cushions + lumbar, cream knit throw.'), anchors


# ------------------------------------------------------------------------------------------------------------ crib
def b_crib():
    objs = []
    paint = pbr('paint_white', color=(0.9, 0.89, 0.86), rough=0.38, coat=0.2)
    oak = pbr('wood', asset='Wood066', size=1024, tint=(0.70, 0.54, 0.37), mix=0.6, rough_bias=0.1, normal=0.6)
    L, D = 1.40, 0.76                       # outer
    post = 0.05
    H = 0.90
    for sx in (-1, 1):
        for sy in (-1, 1):
            objs.append(softbox('post', (post, post, H), 0.012, (0.05, 0.05, 0.3), paint,
                                loc=(sx * (L / 2 - post / 2), sy * (D / 2 - post / 2), H / 2), uv=0.5, k=3))
    # top rails: natural oak, rounded (teething-rail profile); bottom rails painted
    for sy in (-1, 1):
        objs.append(softbox('top_rail', (L - 2 * post + 0.01, 0.045, 0.035), 0.016, (0.3, 0.05, 0.05), oak,
                            loc=(0, sy * (D / 2 - post / 2), H - 0.0175), uv=0.6, k=4))
        objs.append(softbox('low_rail', (L - 2 * post + 0.01, 0.035, 0.05), 0.01, (0.3, 0.05, 0.05), paint,
                            loc=(0, sy * (D / 2 - post / 2), 0.25), uv=0.6, k=3))
    for sx in (-1, 1):
        objs.append(softbox('top_rail_end', (0.045, D - 2 * post + 0.01, 0.035), 0.016, (0.05, 0.3, 0.05), oak,
                            loc=(sx * (L / 2 - post / 2), 0, H - 0.0175), uv=0.6, k=4))
        objs.append(softbox('low_rail_end', (0.035, D - 2 * post + 0.01, 0.05), 0.01, (0.05, 0.3, 0.05), paint,
                            loc=(sx * (L / 2 - post / 2), 0, 0.25), uv=0.6, k=3))
    # slats (gaps under 6 cm, rounded)
    z0, z1 = 0.275, H - 0.035
    sh = z1 - z0

    def slats(n, span, fixed, along_x):
        for i in range(n):
            t = -span / 2 + span * (i + 0.5) / n
            loc = (t, fixed, z0 + sh / 2) if along_x else (fixed, t, z0 + sh / 2)
            size = (0.026, 0.02, sh) if along_x else (0.02, 0.026, sh)
            objs.append(softbox('slat', size, 0.008, (0.05, 0.05, 0.4), paint, loc=loc, uv=0.5, k=2))
    span_l = L - 2 * post
    span_d = D - 2 * post
    for sy in (-1, 1):
        slats(int(span_l / 0.075), span_l, sy * (D / 2 - post / 2), True)
    for sx in (-1, 1):
        slats(int(span_d / 0.075), span_d, sx * (L / 2 - post / 2), False)
    objs.append(rbox('support', (L - 2 * post, D - 2 * post, 0.02), (0, 0, 0.33), paint, bev=0.003))
    sheet = pbr('fabric_sheet', maps=quilted_maps('Fabric062', (0.93, 0.9, 0.86), cells=8, diamond=True, depth=3),
                normal=0.6, sheen=0.4)
    mz = 0.34
    mh = 0.14
    objs.append(softbox('mattress', (L - 2 * post - 0.01, D - 2 * post - 0.01, mh), 0.03, (0.08, 0.08, 0.035), sheet,
                        deform=cushion_deform(0.006, 0.003, 0.003), loc=(0, 0, mz + mh / 2), uv=0.4))
    # small blanket dropped in, draped over the mattress edge
    blank = pbr('fabric_blanket', maps=knit_maps((0.62, 0.72, 0.80), cols=30, rows=44), normal=1.0, sheen=0.8)
    prox = [apply_mods(rbox('pm', (L - 2 * post - 0.01, D - 2 * post - 0.01, mz + mh), (0, 0, (mz + mh) / 2), None,
                            bev=0.02, uv=None))]
    bl = grid('blanket', 0.58, 0.56, 30, 30, mz + mh + 0.08, 0.26, 0.0, blank)
    bl.rotation_euler = (0, 0, math.radians(12))
    apply_xform(bl)
    for v in bl.data.vertices:   # rumpled before it settles
        x, y = v.co.x - 0.26, v.co.y
        v.co.z += 0.035 * math.sin(x * 11 + 1.0) * math.sin(y * 8 + 0.4) + 0.05 * max(0, x) * 4 * (0.5 + 0.5 * math.sin(y * 5))
    bl = drape(bl, prox, frames=22, mass=0.05, stiffness=10, bending=4.0, friction=14)
    for p in prox:
        bpy.data.objects.remove(p)
    uv_box(bl, 0.3)
    solidify(bl, 0.012)
    set_smooth(bl, True)
    objs.append(bl)
    felt = pbr('felt', color=(0.25, 0.24, 0.23), rough=0.9)
    for sx in (-1, 1):
        for sy in (-1, 1):
            objs.append(rbox('glide', (post - 0.006, post - 0.006, 0.008),
                             (sx * (L / 2 - post / 2), sy * (D / 2 - post / 2), 0.004), felt, bev=0.002, uv=None))
    anchors = {'use': (0, -(D / 2 + 0.35), 0.0), 'baby': (0, 0, mz + mh + 0.05)}
    return objs, ('Modern crib: painted slatted sides (gaps under 6 cm), rounded oak top rails, quilted mattress sheet, '
                  'a knit baby blanket draped in.'), anchors


# ------------------------------------------------------------------------------------------------ case furniture
def case_piece(name, W, D, H, cols, rows, leg_h=0.12, top_t=0.028, pull_len=None, desc=''):
    """Walnut case on tapered legs with slab drawer fronts (2.5 mm reveals) and brass bar pulls."""
    objs = []
    walnut = pbr('wood', asset='Wood051', size=1024, color_gain=1.1, rough_bias=0.05, normal=0.6)
    dark = pbr('carcass_dark', color=(0.07, 0.055, 0.045), rough=0.8)
    brass = pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.28)
    side_t = 0.02
    cz0 = leg_h
    case_h = H - leg_h - top_t
    objs.append(rbox('top', (W, D, top_t), (0, 0, H - top_t / 2), walnut, bev=0.006, segs=4, uv=0.45))
    for sx in (-1, 1):
        objs.append(rbox('side', (side_t, D - 0.02, case_h), (sx * (W / 2 - 0.01 - side_t / 2), 0.0, cz0 + case_h / 2),
                         walnut, bev=0.002, uv=0.45, uv_rot=True))
    objs.append(rbox('bottom', (W - 0.02, D - 0.02, 0.02), (0, 0, cz0 + 0.01), walnut, bev=0.002, uv=0.45))
    objs.append(rbox('back', (W - 0.02, 0.012, case_h), (0, D / 2 - 0.016, cz0 + case_h / 2), walnut, bev=0.001, uv=0.45))
    inner_w = W - 0.02 - 2 * side_t
    objs.append(rbox('inner', (inner_w, 0.02, case_h - 0.02), (0, -D / 2 + 0.05, cz0 + 0.01 + (case_h - 0.02) / 2), dark,
                     bev=0.0, uv=None))
    gap = 0.0025
    fw = (inner_w - gap * (cols + 1)) / cols
    fh = (case_h - 0.02 - gap * (rows + 1)) / rows
    pl = pull_len or min(0.32, fw * 0.45)
    for c in range(cols):
        for r in range(rows):
            x = -inner_w / 2 + gap + fw / 2 + c * (fw + gap)
            z = cz0 + 0.02 + gap + fh / 2 + r * (fh + gap)
            objs.append(shaker('front', fw, fh, 0.019, (x, -D / 2 + 0.0195, z), mat=walnut, slab=True, bev=0.002,
                               uv=0.45, uv_rot=False))
            objs.append(bar_pull('pull', pl, (x, -D / 2 + 0.01, z + fh * 0.18), brass, dia=0.01, standoff=0.03))
    for sx in (-1, 1):
        for sy in (-1, 1):
            lx, ly = sx * (W / 2 - 0.06), sy * (D / 2 - 0.06)
            rings = []
            for k, z in enumerate(np.linspace(cz0 + 0.005, 0.0, 6)):
                t = 1 - k / 5
                s = 0.016 + 0.012 * t
                rings.append(superellipse(s, s, 6, 24, lx + sx * 0.012 * (1 - t), ly + sy * 0.012 * (1 - t), z))
            objs.append(loft('leg', rings, walnut, cap_start=True, cap_end=True, uv=0.3))
    anchors = {'use': (0, -(D / 2 + 0.45), 0.0), 'top': (0, 0, H)}
    return objs, desc, anchors


def b_nightstand():
    return case_piece('nightstand_modern', 0.55, 0.42, 0.58, 1, 2, leg_h=0.16, pull_len=0.18,
                      desc='Mid-century walnut nightstand: two slab drawers with brass bar pulls, eased top, tapered splayed '
                           'legs.')


def b_dresser():
    return case_piece('dresser_modern', 1.50, 0.50, 0.82, 2, 3, leg_h=0.14, pull_len=0.26,
                      desc='Walnut six-drawer dresser (2 x 3), slab fronts with fine reveals, brass bar pulls, tapered legs.')


if __name__ == '__main__':
    run({'bed_king_modern': b_king, 'bed_queen_modern': b_queen, 'crib_modern': b_crib,
         'nightstand_modern': b_nightstand, 'dresser_modern': b_dresser})

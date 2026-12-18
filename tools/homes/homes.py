"""Empire City suburb homes, one builder per design. Run:
  /home/runner/workspace/.tools/blender.sh -b -t 2 --python tools/homes/homes.py -- mediterranean [--preview-only]
Writes assets/models/homes/<id>.glb + <id>_lod.glb and a Cycles preview in scratch/office-look3/out/homes/<id>.png.
Front faces -Y (the street). Origin: ground, footprint centre. See homekit.py for the parts."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from homekit import *   # noqa
from mathutils import Matrix
import homekit as K


def front_window(M, P, side, box, along, z, w, h, **kw):
    parts = window_unit(M, w, h, **kw)
    P += K.place_side(parts, side, *box, along, z)


def mediterranean():
    """Spanish Revival villa: two-storey stucco main block with a barrel-tile hip roof, a one-storey garage wing,
    a deep round-arched entry in a cast-stone surround, arched ground-floor windows, an iron balconet over the door,
    iron window grilles, carved rafter tails, an outside chimney with an arched tile-roofed cap."""
    M = K.mats()
    P = []
    # --- main block
    mx0, mx1, my0, my1 = -5.0, 2.0, -4.2, 4.2
    top = 6.3
    F1 = 0.35          # ground floor level (one step up from the grade)
    F2 = 3.35
    box = (mx0, mx1, my0, my1)
    door_x, dw, dh = -0.6, 1.0, 2.2
    jb = 0.07
    door_r = dw / 2 + jb
    ops = [
        Opening('S', door_x - door_r, door_x + door_r, F1, F1 + dh + 0.04, 'round'),
        Opening('S', -4.05, -2.55, F1 + 0.6, F1 + 0.6 + 1.55, 'round'),
        Opening('S', 0.75, 1.55, F1 + 0.9, F1 + 0.9 + 1.2),
        Opening('S', -3.85, -2.75, F2 + 0.75, F2 + 0.75 + 1.45),
        Opening('S', door_x - 0.62, door_x + 0.62, F2, F2 + 2.15),
        Opening('S', 0.75, 1.55, F2 + 0.9, F2 + 0.9 + 1.2),
        Opening('W', -2.4, -1.2, F1 + 0.9, F1 + 0.9 + 1.3),
        Opening('W', 1.6, 2.8, F2 + 0.8, F2 + 0.8 + 1.3),
        Opening('W', -2.4, -1.2, F2 + 0.8, F2 + 0.8 + 1.3),
        Opening('N', -4.3, -2.9, F1 + 0.9, F1 + 0.9 + 1.4),
        Opening('N', -1.6, 0.4, F1, F1 + 2.2),
        Opening('N', -4.3, -2.9, F2 + 0.8, F2 + 0.8 + 1.3),
        Opening('N', -0.9, 0.3, F2 + 0.8, F2 + 0.8 + 1.3),
        Opening('E', -2.6, -1.4, F2 + 0.8, F2 + 0.8 + 1.3),
    ]
    P.append(shell('main', mx0, mx1, my0, my1, 0, top, M['stucco'], ops, t=0.3, uv=2.2, bev=0.03))
    # water table: a slightly proud painted band at the foot
    P.append(shell('plinth', mx0 - 0.035, mx1 + 0.035, my0 - 0.035, my1 + 0.035, 0, F1 + 0.08, M['accent'],
                   [o for o in ops if o.z0 < F1 + 0.1], t=0.33, uv=1.5, bev=0.02))
    # floors so open windows never show the void (dim interior planes are inside the window units too)
    P.append(rbox('floor1', (mx1 - mx0 - 0.6, my1 - my0 - 0.6, 0.1), ((mx0 + mx1) / 2, 0, F1 - 0.05), M['interior'], bev=0, uv=0))
    P.append(rbox('floor2', (mx1 - mx0 - 0.6, my1 - my0 - 0.6, 0.2), ((mx0 + mx1) / 2, 0, F2 - 0.1), M['interior'], bev=0, uv=0))
    # --- entry: arched door with fan light, cast-stone surround (pilasters + archivolt + keystone), steps, lanterns
    d = door_unit(M, dw, dh, style='plank', transom=0.5, arch=True, recess=0.2, hardware='knob', t=0.3)
    P += K.place_side(d, 'S', *box, door_x, F1)
    sur = []
    for s in (-1, 1):
        sur.append(rbox('pil', (0.22, 0.1, dh + 0.04), (s * (door_r + 0.11), -0.05, (dh + 0.04) / 2), M['accent'], bev=0.012, uv=0.6))
        sur.append(rbox('pilcap', (0.3, 0.14, 0.08), (s * (door_r + 0.11), -0.07, dh + 0.04), M['accent'], bev=0.01, uv=0.6))
        sur.append(rbox('pilbase', (0.28, 0.13, 0.12), (s * (door_r + 0.11), -0.065, 0.06), M['accent'], bev=0.01, uv=0.6))
    arc = K._arc_band('archivolt', door_r + 0.22, door_r, dh + 0.04, -0.1, 0.0, M['accent'], segs=28)
    sur.append(arc)
    sur.append(prism('key', [(-0.09, dh + 0.04 + door_r - 0.02), (0.09, dh + 0.04 + door_r - 0.02), (0.12, dh + 0.04 + door_r + 0.26),
                             (-0.12, dh + 0.04 + door_r + 0.26)], -0.14, 0.0, M['accent'], uv=0.5))
    P += K.place_side(sur, 'S', *box, door_x, F1)
    P += K.steps(M, door_x, my0 - 0.0, 2.2, F1, 2, depth=0.34, mat='accent', cheeks=False)
    tile_stoop = rbox('stoop', (2.6, 1.3, 0.06), (door_x, my0 - 0.65, F1 - 0.03 + 0.0), M['paver'], bev=0.01, uv=1.0)
    tile_stoop.location.z = 0
    P.append(tile_stoop)
    for s in (-1, 1):
        P += K.place_side(lantern(M, 0.0, style='coach'), 'S', *box, door_x + s * (door_r + 0.5), F1 + 1.9)
    P += K.place_side(house_numbers(M, 0, 0, 0, '1428'), 'S', *box, door_x + door_r + 0.5, F1 + 1.45)
    # --- windows (arched with fan lights on the ground floor, grilles on the small ones, a balconet over the door)
    front_window(M, P, 'S', box, -3.3, F1 + 0.6, 1.5, 1.55, style='casement', grid=(3, 4), arch='round', casing='stucco', t=0.3)
    front_window(M, P, 'S', box, 1.15, F1 + 0.9, 0.8, 1.2, style='casement', grid=(2, 3), casing='stucco', t=0.3)
    P += K.place_side(K.iron_grille(M, 0.86, 1.25), 'S', *box, 1.15, F1 + 0.88)
    front_window(M, P, 'S', box, -3.3, F2 + 0.75, 1.1, 1.45, style='casement', grid=(2, 4), casing='stucco', t=0.3)
    front_window(M, P, 'S', box, 1.15, F2 + 0.9, 0.8, 1.2, style='casement', grid=(2, 3), casing='stucco', t=0.3)
    P += K.place_side(K.iron_grille(M, 0.86, 1.25), 'S', *box, 1.15, F2 + 0.88)
    fd = window_unit(M, 1.24, 2.15, style='casement', grid=(2, 5), casing='stucco', sill=False, t=0.3)
    P += K.place_side(fd, 'S', *box, door_x, F2)
    P += K.place_side(K.balconet(M, 1.3, 0.55, 0.0), 'S', *box, door_x, F2)
    # sides and back
    for (side, al, z, w, h) in (('W', -1.8, F1 + 0.9, 1.2, 1.3), ('W', 2.2, F2 + 0.8, 1.2, 1.3), ('W', -1.8, F2 + 0.8, 1.2, 1.3),
                                ('N', -3.6, F1 + 0.9, 1.4, 1.4), ('N', -3.6, F2 + 0.8, 1.4, 1.3), ('N', -0.3, F2 + 0.8, 1.2, 1.3),
                                ('E', -2.0, F2 + 0.8, 1.2, 1.3)):
        front_window(M, P, side, box, al, z, w, h, style='casement', grid=(2, 3), casing='stucco', t=0.3)
    bd = door_unit(M, 1.6, 2.2, style='modern', recess=0.12, t=0.3)
    P += K.place_side(bd, 'N', *box, -0.6, F1)
    # --- roof
    P += K.clay_hip(M, mx0, mx1, my0, my1, top, 22, over=0.5)
    # --- outside chimney on the west wall with an arched, tile-roofed cap
    P += K.chimney(M, mx0 - 0.42, 1.0, 0, top + 1.6, w=1.05, d=0.8, mat='stucco', arch_cap=True)
    P.append(rbox('chimshoulder', (0.5, 0.95, 0.5), (mx0 - 0.3, 1.0, 2.6), M['stucco'], bev=0.05, uv=1.0))
    # --- garage wing
    gx0, gx1, gy0, gy1 = 1.9, 5.7, -3.4, 4.2
    gtop = 3.3
    gbox = (gx0, gx1, gy0, gy1)
    gw, gh = 2.6, 2.3
    gops = [Opening('S', 3.8 - gw / 2, 3.8 + gw / 2, 0.05, gh + 0.05, 'segment'), Opening('E', 0.4, 1.6, 1.1, 2.3)]
    P.append(shell('garage', gx0, gx1, gy0, gy1, 0, gtop, M['stucco'], gops, t=0.25, uv=2.2, bev=0.03))
    P.append(shell('gplinth', gx0 - 0.035, gx1 + 0.035, gy0 - 0.035, gy1 + 0.035, 0, 0.35, M['accent'], gops, t=0.28, uv=1.5, bev=0.02))
    P += K.place_side(garage_door(M, gw, gh, style='carriage', recess=0.14, color='wood'), 'S', *gbox, 3.8, 0.05)
    for s in (-1, 1):
        P += K.place_side(lantern(M, 0.0, style='coach'), 'S', *gbox, 3.8 + s * (gw / 2 + 0.42), 1.95)
    front_window(M, P, 'E', gbox, 1.0, 1.1, 1.2, 1.2, style='casement', grid=(2, 3), casing='stucco', t=0.25)
    P += K.clay_hip(M, gx0, gx1, gy0, gy1, gtop, 22, over=0.45)
    # garage apron
    P.append(rbox('apron', (3.4, 0.9, 0.05), (3.8, gy0 - 0.45, 0.025), M['concrete'], bev=0.01, uv=1.2))
    desc = 'Spanish Revival villa: stucco, barrel-tile hip roofs, arched entry, iron balconet and grilles, rafter tails'
    K.ANCH = {'door': (door_x, my0 - 1.0, 0), 'garage0': (3.8 - 1.3, -3.4, 0), 'garage1': (3.8 + 1.3, -3.4, 0)}
    return P, desc


def craftsman():
    """Craftsman bungalow: lap siding over a stone foundation, a side-gabled roof with deep eaves, exposed rafter tails
    and knee braces, a front-facing gable over a porch on tapered columns set on stone piers, shingle siding and a pair
    of attic windows in the front gable, three-over-one windows with wide flat casings, an outside stone chimney."""
    M = K.mats()
    P = []
    x0, x1, y0, y1 = -5.0, 5.0, -2.4, 4.6
    F1, top = 0.62, 3.55
    box = (x0, x1, y0, y1)
    win = dict(style='dh', grid=(3, 1), lower=None, casing='flat', head='craftsman', t=0.26)
    ops = [Opening('S', -0.55, 0.55, F1, F1 + 2.1),
           Opening('S', -0.95, -0.6, F1, F1 + 2.1), Opening('S', 0.6, 0.95, F1, F1 + 2.1),
           Opening('S', -3.0, -1.6, F1 + 0.75, F1 + 0.75 + 1.5), Opening('S', 1.6, 3.0, F1 + 0.75, F1 + 0.75 + 1.5),
           Opening('S', -4.6, -3.9, F1 + 0.9, F1 + 0.9 + 1.2), Opening('S', 3.9, 4.6, F1 + 0.9, F1 + 0.9 + 1.2),
           Opening('W', -1.0, 0.0, F1 + 0.8, F1 + 0.8 + 1.4), Opening('W', 2.4, 3.4, F1 + 0.8, F1 + 0.8 + 1.4),
           Opening('E', -1.2, -0.2, F1 + 0.8, F1 + 0.8 + 1.4), Opening('E', 3.2, 4.0, F1 + 1.1, F1 + 1.1 + 0.9),
           Opening('N', -3.6, -2.4, F1 + 0.8, F1 + 0.8 + 1.4), Opening('N', 0.6, 1.5, F1, F1 + 2.1), Opening('N', 2.6, 3.8, F1 + 0.8, F1 + 0.8 + 1.4)]
    P.append(shell('body', x0, x1, y0, y1, F1 - 0.05, top, M['siding'], [o for o in ops], t=0.26, uv=1.6, bev=0.0))
    P.append(shell('found', x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, 0, F1 - 0.0, M['stone'], [], t=0.3, uv=1.3, bev=0.015))
    # water table and frieze boards, corner boards
    P.append(shell('wtable', x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, F1 - 0.05, F1 + 0.17, M['trim'], [o for o in ops if o.z0 < F1 + 0.2], t=0.29, uv=0.8, bev=0.006))
    P.append(shell('frieze', x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, top - 0.28, top, M['trim'], [], t=0.29, uv=0.8, bev=0.006))
    for (cx, cy) in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)):
        for ax in (0, 1):
            sx = -1 if cx == x0 else 1
            sy = -1 if cy == y0 else 1
            if ax == 0:
                P.append(rbox('cb', (0.14, 0.035, top - F1), (cx - sx * 0.04, cy + sy * 0.017, (top + F1) / 2), M['trim'], bev=0.005, uv=0.8))
            else:
                P.append(rbox('cb', (0.035, 0.14, top - F1), (cx + sx * 0.017, cy - sy * 0.04, (top + F1) / 2), M['trim'], bev=0.005, uv=0.8))
    P.append(rbox('f1', (x1 - x0 - 0.5, y1 - y0 - 0.5, 0.1), (0, (y0 + y1) / 2, F1 - 0.05), M['interior'], bev=0, uv=0))
    # front door with sidelights, the porch windows (a wide one either side), the small ones outside the porch
    d = door_unit(M, 1.0, 2.1, style='craftsman', side_lites=0.35, recess=0.14, hardware='lever', t=0.26)
    P += K.place_side(d, 'S', *box, 0.0, F1)
    for xx in (-2.3, 2.3):
        front_window(M, P, 'S', box, xx, F1 + 0.75, 1.4, 1.5, **win)
    for xx in (-4.25, 4.25):
        front_window(M, P, 'S', box, xx, F1 + 0.9, 0.7, 1.2, **win)
    for (side, al, z, w, h) in (('W', -0.5, F1 + 0.8, 1.0, 1.4), ('W', 2.9, F1 + 0.8, 1.0, 1.4), ('E', -0.7, F1 + 0.8, 1.0, 1.4),
                                ('E', 3.6, F1 + 1.1, 0.8, 0.9), ('N', -3.0, F1 + 0.8, 1.2, 1.4), ('N', 3.2, F1 + 0.8, 1.2, 1.4)):
        front_window(M, P, side, box, al, z, w, h, **win)
    P += K.place_side(door_unit(M, 0.9, 2.1, style='panel4', glass='top', recess=0.12, t=0.26), 'N', *box, 1.05, F1)
    P += K.steps(M, 1.05, y1 + 0.95, 1.3, F1, 3, depth=0.3, mat='concrete', dir_=1, cheeks=False) if False else []
    for i in range(3):
        P.append(rbox('bstep', (1.3, 0.3, F1 - i * F1 / 3), (1.05, y1 + 0.15 + i * 0.3, (F1 - i * F1 / 3) / 2), M['concrete'], bev=0.012, uv=0.6))
    for xx in (-1.0, 1.0):
        P += K.place_side(lantern(M, 0.0, style='coach'), 'S', *box, xx, F1 + 1.85)
    P += K.place_side(house_numbers(M, 0, 0, 0, '512'), 'S', *box, -1.35, F1 + 1.4)
    # the porch: stone piers + tapered columns, beam, lattice skirt is wrong for craftsman: a stone skirt
    pd = 2.4
    P += K.porch(M, -3.6, 3.6, y0, pd, F1, top - 0.25, cols=4, col='tapered', pier='stone', rail=None, deck='deck', steps_at=0.0,
                 steps_w=1.8, skirt='stone')
    # front gable over the porch, attic windows in it; main side-gabled roof with tails and braces
    pitch = 30
    P += K.gable_roof(M, -3.75, 3.75, y0 - pd, y0 + 3.4, top - 0.25, pitch, over=0.45, rake=0.55, axis='Y', mat='shingle',
                      end_mat='board', gutters=False, vent=None, brackets=True, tails=False,
                      end_windows={-1: [(0.75, 0.9, top - 0.25 + 0.55, -0.55, dict(style='casement', grid=(1, 1), casing='flat', head='cap', curtain=False)),
                                        (0.75, 0.9, top - 0.25 + 0.55, 0.55, dict(style='casement', grid=(1, 1), casing='flat', head='cap', curtain=False))]})
    P += K.gable_roof(M, x0, x1, y0, y1, top, pitch, over=0.65, rake=0.55, axis='X', mat='shingle', end_mat='board', gutters=True,
                      vent='louver', brackets=True, tails=True)
    P += K.chimney(M, x1 + 0.4, 2.4, 0, top + 3.2, w=1.1, d=0.85, mat='stone', pots=1)
    desc = 'Craftsman bungalow: siding on a stone foundation, deep eaves with tails and braces, porch on tapered columns over stone piers'
    K.ANCH = {'door': (0.0, y0 - 2.4 - 1.0, 0)}
    return P, desc


def colonial():
    """Georgian colonial: symmetrical two-storey brick block, side-gabled roof with a box cornice and dentils, six-over-six
    windows with louvred shutters and flat arches, a pedimented portico on Tuscan columns, fanlit door, end chimneys."""
    M = K.mats()
    P = []
    x0, x1, y0, y1 = -5.4, 5.4, -3.7, 3.7
    F1, F2, top = 0.5, 3.5, 6.45
    box = (x0, x1, y0, y1)
    win = dict(style='dh', grid=(3, 2), casing='brick', shutters='louver', t=0.3)
    bays = (-4.1, -2.05, 2.05, 4.1)
    ops = [Opening('S', -0.85, 0.85, F1, F1 + 2.1 + 0.45 + 0.0, 'round' if False else None)]
    ops = [Opening('S', -0.62, 0.62, F1, F1 + 2.62)]
    for x in bays:
        ops.append(Opening('S', x - 0.5, x + 0.5, F1 + 0.75, F1 + 0.75 + 1.6))
    for x in bays + (0.0,):
        ops.append(Opening('S', x - 0.5, x + 0.5, F2 + 0.7, F2 + 0.7 + 1.45))
    for side in 'EW':
        for a in (-1.6, 1.6):
            ops.append(Opening(side, a - 0.5, a + 0.5, F1 + 0.75, F1 + 0.75 + 1.6))
            ops.append(Opening(side, a - 0.5, a + 0.5, F2 + 0.7, F2 + 0.7 + 1.45))
    for x in (-3.6, -1.2, 3.6):
        ops.append(Opening('N', x - 0.5, x + 0.5, F1 + 0.75, F1 + 0.75 + 1.6))
        ops.append(Opening('N', x - 0.5, x + 0.5, F2 + 0.7, F2 + 0.7 + 1.45))
    ops.append(Opening('N', 1.2 - 0.5, 1.2 + 0.5, F1, F1 + 2.1))
    P.append(shell('body', x0, x1, y0, y1, 0, top, M['brick'], ops, t=0.32, uv=1.1, bev=0.0))
    P.append(shell('plinthband', x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, F1 - 0.05, F1 + 0.12, M['concrete'], [o for o in ops if o.z0 < F1 + 0.2], t=0.35, uv=0.8, bev=0.01))
    P.append(shell('beltcourse', x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, F2 - 0.2, F2 - 0.02, M['concrete'], [], t=0.35, uv=0.8, bev=0.01))
    for z in (F1 - 0.05, F2 - 0.1):
        P.append(rbox('fl', (x1 - x0 - 0.7, y1 - y0 - 0.7, 0.1), (0, 0, z), M['interior'], bev=0, uv=0))
    P += K.cornice(M, box, top, depth=0.3)
    for (side, a, z, w, h) in ([('S', x, F1 + 0.75, 1.0, 1.6) for x in bays] + [('S', x, F2 + 0.7, 1.0, 1.45) for x in bays + (0.0,)]
                              + [(sd, a, F1 + 0.75, 1.0, 1.6) for sd in 'EW' for a in (-1.6, 1.6)]
                              + [(sd, a, F2 + 0.7, 1.0, 1.45) for sd in 'EW' for a in (-1.6, 1.6)]
                              + [('N', x, F1 + 0.75, 1.0, 1.6) for x in (-3.6, -1.2, 3.6)] + [('N', x, F2 + 0.7, 1.0, 1.45) for x in (-3.6, -1.2, 3.6)]):
        front_window(M, P, side, box, a, z, w, h, **win)
    # door: six-panel with a leaded fan transom; the portico
    P += K.place_side(door_unit(M, 0.98, 2.1, style='panel6', transom=0.45, recess=0.16, hardware='lever', t=0.32), 'S', *box, 0.0, F1)
    P += K.place_side(door_unit(M, 0.9, 2.1, style='panel4', glass='top', recess=0.12, t=0.32), 'N', *box, 1.2, F1)
    pd = 1.7
    P.append(rbox('pslab', (3.4, pd, F1), (0, y0 - pd / 2, F1 / 2), M['concrete'], bev=0.02, uv=0.8))
    P += K.steps(M, 0, y0 - pd, 2.4, F1, 3, depth=0.3, mat='concrete', cheeks=False)
    for x in (-1.45, 1.45):
        P += K.column(M, x, y0 - pd + 0.25, F1, F1 + 2.75, kind='tuscan', r=0.13)
        P += K.column(M, x, y0 - 0.15, F1, F1 + 2.75, kind='square', r=0.1)
    P.append(rbox('entab', (3.3, pd + 0.1, 0.32), (0, y0 - pd / 2, F1 + 2.75 + 0.16), M['trim'], bev=0.012, uv=0.8))
    P += K.gable_roof(M, -1.65, 1.65, y0 - pd - 0.05, y0 + 0.1, F1 + 3.07, 32, over=0.12, rake=0.12, axis='Y', mat='shingle', end_mat='trim',
                      gutters=False, vent=None)
    for s in (-1, 1):
        P += K.place_side(lantern(M, 0.0, style='coach'), 'S', *box, s * 0.95, F1 + 1.85)
    P += K.place_side(house_numbers(M, 0, 0, 0, '77'), 'S', *box, 0, F1 + 2.85 + 0.0)
    P += K.gable_roof(M, x0, x1, y0, y1, top + 0.21, 38, over=0.32, rake=0.18, axis='X', mat='shingle', end_mat='brick', end_uv=1.1,
                      gutters=True, vent=None, fascia=True)
    for xx in (x0 - 0.0, x1 + 0.0):
        P += K.chimney(M, xx - (0.0), 0.0, 0, top + 4.1, w=1.5, d=0.85, mat='brick', pots=2)
    desc = 'Georgian colonial: brick, symmetrical, six-over-six windows with shutters, pedimented portico, end chimneys, dentil cornice'
    K.ANCH = {'door': (0.0, y0 - 1.7 - 1.0, 0)}
    return P, desc


def ranch():
    """Mid-century ranch: one long storey under a low hip roof with deep eaves, brick wainscot below lap siding, a big
    picture window with shutters, a recessed entry with a sidelight, an attached two-car garage, a stoop."""
    M = K.mats()
    P = []
    x0, x1, y0, y1 = -5.8, 5.8, -3.9, 3.9
    F1, top = 0.3, 3.0
    box = (x0, x1, y0, y1)
    win = dict(style='dh', grid=(2, 2), casing='flat', head='cap', shutters='panel', t=0.26)
    gx = (1.4, 5.8)
    ops = [Opening('S', 1.75, 5.45, 0.05, 2.3), Opening('S', -0.4, 0.6, F1, F1 + 2.1), Opening('S', 0.65, 1.0, F1, F1 + 2.1),
           Opening('S', -4.4, -1.6, F1 + 0.6, F1 + 0.6 + 1.5), Opening('S', -5.3, -4.8, F1 + 0.9, F1 + 0.9 + 1.2),
           Opening('W', -2.0, -0.8, F1 + 0.9, F1 + 2.1), Opening('W', 1.0, 2.2, F1 + 0.9, F1 + 2.1),
           Opening('E', 0.5, 1.4, 1.2, 2.1),
           Opening('N', -4.5, -3.3, F1 + 0.9, F1 + 2.1), Opening('N', -1.8, -0.2, F1 + 0.9, F1 + 2.1), Opening('N', 0.6, 1.5, F1, F1 + 2.1),
           Opening('N', 3.0, 4.0, F1 + 1.2, F1 + 2.1)]
    P.append(shell('body', x0, x1, y0, y1, 1.0, top, M['siding'], ops, t=0.26, uv=1.6, bev=0.0))
    P.append(shell('brickwain', x0 - 0.05, x1 + 0.05, y0 - 0.05, y1 + 0.05, 0, 1.0, M['brick'], ops, t=0.31, uv=1.1, bev=0.0))
    P.append(shell('wainsill', x0 - 0.08, x1 + 0.08, y0 - 0.08, y1 + 0.08, 0.98, 1.05, M['concrete'], [o for o in ops if o.z0 < 1.05], t=0.34, uv=0.8, bev=0.01))
    P.append(rbox('fl', (x1 - x0 - 0.5, y1 - y0 - 0.5, 0.1), (0, 0, F1 - 0.05), M['interior'], bev=0, uv=0))
    for (cx, sgn) in ((x0, -1), (x1, 1)):
        for cy in (y0, y1):
            sy = -1 if cy == y0 else 1
            P.append(rbox('cb', (0.12, 0.035, top - 1.05), (cx - sgn * 0.03, cy + sy * 0.017, (top + 1.05) / 2), M['trim'], bev=0.005, uv=0.8))
    P += K.place_side(garage_door(M, 3.7, 2.25, style='raised', windows=True, recess=0.12, color='door'), 'S', *box, 3.6, 0.05)
    P.append(rbox('drive', (4.2, 1.0, 0.05), (3.6, y0 - 0.5, 0.025), M['concrete'], bev=0.01, uv=1.2))
    P += K.place_side(door_unit(M, 1.0, 2.1, style='panel4', glass='top', side_lites=0.0, recess=0.14, t=0.26), 'S', *box, 0.1, F1)
    sl = window_unit(M, 0.35, 2.1, style='fixed', grid=(1, 3), casing='thin', sill=False, t=0.26, curtain=False)
    P += K.place_side(sl, 'S', *box, 0.825, F1)
    front_window(M, P, 'S', box, -3.0, F1 + 0.6, 2.8, 1.5, style='fixed', grid=(3, 1), casing='flat', head='cap', shutters='panel', t=0.26)
    for (side, a, z, w, h) in (('S', -5.05, F1 + 0.9, 0.5, 1.2), ('W', -1.4, F1 + 0.9, 1.2, 1.2), ('W', 1.6, F1 + 0.9, 1.2, 1.2),
                               ('E', 0.95, 1.2, 0.9, 0.9), ('N', -3.9, F1 + 0.9, 1.2, 1.2), ('N', -1.0, F1 + 0.9, 1.6, 1.2),
                               ('N', 3.5, F1 + 1.2, 1.0, 0.9)):
        kw = dict(win)
        if w < 0.6:
            kw['shutters'] = None
        front_window(M, P, side, box, a, z, w, h, **kw)
    P += K.place_side(door_unit(M, 0.9, 2.1, style='modern', recess=0.12, t=0.26), 'N', *box, 1.05, F1)
    P.append(rbox('stoop', (2.6, 1.4, F1), (0.3, y0 - 0.7, F1 / 2), M['concrete'], bev=0.015, uv=0.8))
    for s in (-1, 1):
        P += K.place_side(lantern(M, 0.0, style='coach'), 'S', *box, 0.3 + s * 0.9, F1 + 1.8)
    P += K.place_side(house_numbers(M, 0, 0, 0, '2207'), 'S', *box, -0.95, F1 + 1.35)
    P += K.hip_roof(M, x0, x1, y0, y1, top, 20, over=0.65, mat='shingle', thick=0.14, gutters=True, caps='shingle')
    P += K.chimney(M, -2.6, 1.6, top - 0.2, top + 2.2, w=0.9, d=0.7, mat='brick', pots=1)
    desc = 'Ranch: long single storey, low hip roof, brick wainscot under siding, picture window, attached garage'
    K.ANCH = {'door': (0.1, y0 - 1.4, 0), 'garage0': (3.6 - 1.85, y0, 0), 'garage1': (3.6 + 1.85, y0, 0)}
    return P, desc


def farmhouse():
    """Modern farmhouse: white board-and-batten with modelled battens, black-framed windows, a steep side-gabled standing-seam
    metal roof with a front-facing gable wing, a shed-roofed porch on timber posts with knee braces, gooseneck barn lights."""
    M = K.mats()
    P = []
    x0, x1, y0, y1 = -5.4, 5.4, -2.6, 4.4
    F1, F2, top = 0.45, 3.35, 6.1
    box = (x0, x1, y0, y1)
    win = dict(style='casement', grid=(2, 2), frame='frame_dark', casing='flat', head='flat', t=0.26)
    ops = [Opening('S', -0.2, 0.9, F1, F1 + 2.2), Opening('S', 1.6, 2.8, F1 + 0.6, F1 + 2.2), Opening('S', 3.6, 4.8, F1 + 0.6, F1 + 2.2),
           Opening('S', 0.7, 1.7, F2 + 0.6, F2 + 2.0), Opening('S', 3.0, 4.0, F2 + 0.6, F2 + 2.0),
           Opening('W', -1.0, 0.2, F1 + 0.8, F1 + 2.2), Opening('W', 1.6, 2.8, F2 + 0.6, F2 + 2.0),
           Opening('E', -1.0, 0.2, F1 + 0.8, F1 + 2.2), Opening('E', 1.6, 2.8, F2 + 0.6, F2 + 2.0), Opening('E', -1.0, 0.2, F2 + 0.6, F2 + 2.0),
           Opening('N', -3.6, -2.2, F1, F1 + 2.2), Opening('N', 0.0, 1.4, F1 + 0.8, F1 + 2.2), Opening('N', -3.4, -2.4, F2 + 0.6, F2 + 2.0),
           Opening('N', 2.4, 3.4, F2 + 0.6, F2 + 2.0)]
    P.append(shell('body', x0, x1, y0, y1, 0.0, top, M['board'], ops, t=0.26, uv=2.4, bev=0.0))
    for z in (F1 - 0.05, F2 - 0.1):
        P.append(rbox('fl', (x1 - x0 - 0.5, y1 - y0 - 0.5, 0.1), (0, (y0 + y1) / 2, z), M['interior'], bev=0, uv=0))
    for side in 'SNEW':
        P += K.battens(M, side, box, 0.05, top - 0.05, ops, spacing=0.42)
    # front gable wing (forward, left)
    wx0, wx1, wy0, wy1 = -5.4, -1.0, -4.2, -2.6
    wbox = (wx0, wx1, wy0, wy1)
    wops = [Opening('S', -4.3, -2.1, F1 + 0.5, F1 + 2.4), Opening('S', -3.7, -2.7, F2 + 0.5, F2 + 2.1),
            Opening('W', -3.8, -2.9, F1 + 0.8, F1 + 2.2), Opening('E', -3.8, -2.9, F1 + 0.8, F1 + 2.2)]
    P.append(shell('wing', wx0, wx1, wy0, wy1 + 0.3, 0.0, top, M['board'], wops, t=0.26, uv=2.4, bev=0.0))
    for side in 'SEW':
        P += K.battens(M, side, (wx0, wx1, wy0, wy1 + 0.3), 0.05, top - 0.05, wops, spacing=0.42)
    front_window(M, P, 'S', wbox, -3.2, F1 + 0.5, 2.2, 1.9, style='casement', grid=(3, 2), frame='frame_dark', casing='flat', t=0.26)
    front_window(M, P, 'S', wbox, -3.2, F2 + 0.5, 1.0, 1.6, style='casement', grid=(1, 2), frame='frame_dark', casing='flat', t=0.26)
    for side in 'WE':
        front_window(M, P, side, (wx0, wx1, wy0, wy1 + 0.3), -3.35, F1 + 0.8, 0.9, 1.4, **win)
    for (side, a, z, w, h) in (('S', 2.2, F1 + 0.6, 1.2, 1.6), ('S', 4.2, F1 + 0.6, 1.2, 1.6), ('S', 1.2, F2 + 0.6, 1.0, 1.4), ('S', 3.5, F2 + 0.6, 1.0, 1.4),
                               ('W', -0.4, F1 + 0.8, 1.2, 1.4), ('W', 2.2, F2 + 0.6, 1.2, 1.4), ('E', -0.4, F1 + 0.8, 1.2, 1.4), ('E', 2.2, F2 + 0.6, 1.2, 1.4),
                               ('E', -0.4, F2 + 0.6, 1.2, 1.4), ('N', 0.7, F1 + 0.8, 1.4, 1.4), ('N', -2.9, F2 + 0.6, 1.0, 1.4), ('N', 2.9, F2 + 0.6, 1.0, 1.4)):
        front_window(M, P, side, box, a, z, w, h, **win)
    P += K.place_side(door_unit(M, 1.0, 2.2, style='modern', recess=0.14, t=0.26), 'S', *box, 0.35, F1)
    P += K.place_side(door_unit(M, 1.4, 2.2, style='modern', recess=0.12, t=0.26), 'N', *box, -2.9, F1)
    # porch: deck, posts, shed metal roof, barn lights
    P += K.porch(M, -1.0, 5.4, y0, 2.2, F1, F2 - 0.15, cols=4, col='post', rail=None, deck='deck', steps_at=0.35, steps_w=1.6, skirt='concrete')
    P += K.shed_roof(M, -1.0, 5.4, y0, y0 - 2.35, F2 + 0.35, F2 - 0.15, mat='metalroof', thick=0.08, rake=0.15)
    for xx in (-0.35, 1.05):
        P += K.place_side(lantern(M, 0.0, style='cyl'), 'S', *box, xx, F1 + 2.0)
    P += K.place_side(house_numbers(M, 0, 0, 0, '18'), 'S', *box, 1.35, F1 + 1.4)
    # roofs: steep main gable (axis X), the wing's front gable (axis Y), standing-seam metal
    P += K.gable_roof(M, x0, x1, y0, y1, top, 45, over=0.3, rake=0.25, axis='X', mat='metalroof', thick=0.08, end_mat='board', end_uv=2.4,
                      gutters=True, vent=None, caps='metal')
    P += K.gable_roof(M, wx0, wx1, wy0, wy1 + 1.8, top, 45, over=0.3, rake=0.25, axis='Y', mat='metalroof', thick=0.08, end_mat='board', end_uv=2.4,
                      gutters=False, vent=None, caps='metal')
    P += K.chimney(M, 3.2, 2.6, top, top + 3.4, w=0.9, d=0.7, mat='brick', pots=0)
    desc = 'Modern farmhouse: board and batten, black windows, steep metal gables, shed porch on posts, barn lights'
    K.ANCH = {'door': (0.35, y0 - 2.2 - 0.9, 0)}
    return P, desc


def conch():
    """Key West conch house: two storeys of lap siding raised on piers over a lattice skirt, two stacked full-width front
    verandas with turned balusters and square posts, two-over-two windows with louvred shutters, a metal roof."""
    M = K.mats()
    P = []
    x0, x1, y0, y1 = -4.8, 4.8, -2.0, 5.0
    F1, F2, top = 0.95, 3.95, 6.85
    box = (x0, x1, y0, y1)
    win = dict(style='dh', grid=(1, 1), casing='flat', head='cap', shutters='louver', t=0.24)
    ops = [Opening('S', -0.5, 0.5, F1, F1 + 2.2), Opening('S', -3.3, -2.3, F1 + 0.4, F1 + 2.2), Opening('S', 2.3, 3.3, F1 + 0.4, F1 + 2.2),
           Opening('S', -0.5, 0.5, F2, F2 + 2.1), Opening('S', -3.3, -2.3, F2 + 0.5, F2 + 2.1), Opening('S', 2.3, 3.3, F2 + 0.5, F2 + 2.1)]
    for sd in 'EW':
        for a in (0.4, 3.0):
            ops.append(Opening(sd, a - 0.45, a + 0.45, F1 + 0.6, F1 + 2.1))
            ops.append(Opening(sd, a - 0.45, a + 0.45, F2 + 0.6, F2 + 2.0))
    for a in (-2.6, 2.6):
        ops.append(Opening('N', a - 0.45, a + 0.45, F1 + 0.6, F1 + 2.1))
        ops.append(Opening('N', a - 0.45, a + 0.45, F2 + 0.6, F2 + 2.0))
    ops.append(Opening('N', -0.45, 0.45, F1, F1 + 2.1))
    P.append(shell('body', x0, x1, y0, y1, F1 - 0.1, top, M['siding'], ops, t=0.24, uv=1.5, bev=0.0))
    for z in (F1 - 0.05, F2 - 0.1):
        P.append(rbox('fl', (x1 - x0 - 0.5, y1 - y0 - 0.5, 0.1), (0, (y0 + y1) / 2, z), M['interior'], bev=0, uv=0))
    # piers under the house, lattice between them
    for x in (x0 + 0.2, -1.6, 1.6, x1 - 0.2):
        for y in (y0 + 0.2, (y0 + y1) / 2, y1 - 0.2):
            P.append(rbox('pier', (0.4, 0.4, F1 - 0.1), (x, y, (F1 - 0.1) / 2), M['concrete'], bev=0.02, uv=0.6))
    P.append(shell('sill', x0 - 0.02, x1 + 0.02, y0 - 0.02, y1 + 0.02, F1 - 0.3, F1 - 0.05, M['trim'], [], t=0.3, uv=0.8, bev=0.006))
    for (cx, cy) in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)):
        sx = -1 if cx == x0 else 1
        sy = -1 if cy == y0 else 1
        P.append(rbox('cb', (0.13, 0.035, top - F1), (cx - sx * 0.04, cy + sy * 0.017, (top + F1) / 2), M['trim'], bev=0.005, uv=0.8))
        P.append(rbox('cb', (0.035, 0.13, top - F1), (cx + sx * 0.017, cy - sy * 0.04, (top + F1) / 2), M['trim'], bev=0.005, uv=0.8))
    P += K.place_side(door_unit(M, 0.95, 2.2, style='panel4', glass='top', recess=0.12, t=0.24), 'S', *box, 0.0, F1)
    fd = window_unit(M, 1.0, 2.1, style='casement', grid=(1, 3), casing='flat', head='cap', shutters='louver', sill=False, t=0.24)
    P += K.place_side(fd, 'S', *box, 0.0, F2)
    for (side, a, z, w, h) in ([('S', x, F1 + 0.4, 1.0, 1.8) for x in (-2.8, 2.8)] + [('S', x, F2 + 0.5, 1.0, 1.6) for x in (-2.8, 2.8)]
                              + [(sd, a, F1 + 0.6, 0.9, 1.5) for sd in 'EW' for a in (0.4, 3.0)] + [(sd, a, F2 + 0.6, 0.9, 1.4) for sd in 'EW' for a in (0.4, 3.0)]
                              + [('N', a, F1 + 0.6, 0.9, 1.5) for a in (-2.6, 2.6)] + [('N', a, F2 + 0.6, 0.9, 1.4) for a in (-2.6, 2.6)]):
        front_window(M, P, side, box, a, z, w, h, **win)
    P += K.place_side(door_unit(M, 0.9, 2.1, style='panel4', glass='top', recess=0.12, t=0.24), 'N', *box, 0.0, F1)
    pd = 2.2
    P += K.porch(M, x0, x1, y0, pd, F1, F2 - 0.1, cols=5, col='square', rail='turned', skirt='lattice', steps_at=0.0, steps_w=1.6, deck='deck')
    P += K.porch(M, x0, x1, y0, pd, F2, top - 0.15, cols=5, col='square', rail='turned', skirt=None, steps_at=None, deck='deck', rim=False)
    P.append(rbox('pceil1', (x1 - x0, pd, 0.03), (0, y0 - pd / 2, F2 - 0.12), M['board'], bev=0, uv=1.0))
    P += K.shed_roof(M, x0, x1, y0, y0 - pd - 0.15, top + 0.2, top - 0.3, mat='metalroof', thick=0.08, rake=0.15)
    for s in (-1, 1):
        P += K.place_side(lantern(M, 0.0, style='coach'), 'S', *box, s * 0.85, F1 + 1.85)
    P += K.place_side(house_numbers(M, 0, 0, 0, '621'), 'S', *box, 1.25, F1 + 1.45)
    P += K.gable_roof(M, x0, x1, y0, y1, top, 34, over=0.4, rake=0.3, axis='X', mat='metalroof', thick=0.08, end_mat='siding', end_uv=1.5,
                      gutters=True, vent='louver', caps='metal')
    desc = 'Key West conch house: raised on piers, lattice skirt, double front verandas with turned balusters, louvred shutters, metal roof'
    K.ANCH = {'door': (0.0, y0 - 2.2 - 1.6, 0)}
    return P, desc


def modern():
    """Contemporary: a white stucco ground floor with a wall of glass, a cantilevered upper box clad in timber slats with
    ribbon windows, flat roofs with metal coping, a roof terrace with a glass rail over the garage, a flush garage door."""
    M = K.mats()
    P = []
    ax0, ax1, ay0, ay1 = -5.4, 5.4, -3.2, 4.4
    bx0, bx1, by0, by1 = -5.4, 1.6, -4.3, 3.6
    F1, A, B = 0.15, 3.3, 6.6
    abox, bbox = (ax0, ax1, ay0, ay1), (bx0, bx1, by0, by1)
    aops = [Opening('S', -4.95, -0.05, F1, A - 0.35), Opening('S', 0.3, 1.3, F1, F1 + 2.5), Opening('S', 1.9, 5.0, 0.03, 2.5),
            Opening('W', -2.0, 1.5, F1, A - 0.35), Opening('E', 0.5, 3.5, 1.2, 2.5), Opening('N', -4.8, -0.6, F1, A - 0.35)]
    P.append(shell('ground', ax0, ax1, ay0, ay1, 0, A, M['stucco'], aops, t=0.3, uv=2.4, bev=0.01))
    P.append(rbox('fl', (ax1 - ax0 - 0.6, ay1 - ay0 - 0.6, 0.1), (0, (ay0 + ay1) / 2, F1 - 0.05), M['interior'], bev=0, uv=0))
    gl = dict(style='fixed', frame='frame_dark', casing='thin', sill=False, t=0.3, curtain=False)
    P += K.place_side(window_unit(M, 4.9, A - 0.35 - F1, grid=(4, 1), **gl), 'S', *abox, -2.5, F1)
    P += K.place_side(window_unit(M, 3.5, A - 0.35 - F1, grid=(3, 1), **gl), 'W', *abox, -0.25, F1)
    P += K.place_side(window_unit(M, 4.2, A - 0.35 - F1, grid=(3, 1), **gl), 'N', *abox, -2.7, F1)
    P += K.place_side(window_unit(M, 3.0, 1.3, grid=(2, 1), **gl), 'E', *abox, 2.0, 1.2)
    P += K.place_side(door_unit(M, 1.0, 2.5, style='modern', recess=0.15, t=0.3), 'S', *abox, 0.8, F1)
    P += K.place_side(garage_door(M, 3.1, 2.47, style='flush', windows=False, recess=0.1, color='frame_dark'), 'S', *abox, 3.45, 0.03)
    P.append(rbox('drive', (3.8, 1.2, 0.05), (3.45, ay0 - 0.6, 0.025), M['concrete'], bev=0.01, uv=1.4))
    P.append(rbox('step', (2.0, 1.2, F1), (0.8, ay0 - 0.6, F1 / 2), M['concrete'], bev=0.01, uv=1.0))
    # upper box
    bops = [Opening('S', -1.4, 1.1, A + 0.75, B - 0.55), Opening('W', -1.0, 2.4, A + 1.0, B - 0.7), Opening('E', -3.6, 1.0, A + 1.0, B - 0.7),
            Opening('N', -4.6, -1.2, A + 1.0, B - 0.7)]
    P.append(shell('upper', bx0, bx1, by0, by1, A, B, M['stucco'], bops, t=0.3, uv=2.4, bev=0.01))
    P.append(rbox('soffitB', (bx1 - bx0, ay0 - by0, 0.03), ((bx0 + bx1) / 2, (by0 + ay0) / 2, A + 0.015), M['wood'], bev=0, uv=1.0))
    P.append(rbox('fl2', (bx1 - bx0 - 0.6, by1 - by0 - 0.6, 0.1), ((bx0 + bx1) / 2, (by0 + by1) / 2, A + 0.05), M['interior'], bev=0, uv=0))
    P += K.slats(M, 'S', bbox, bx0 + 0.02, -1.7, A + 0.02, B - 0.02)
    P += K.place_side(window_unit(M, 2.5, B - 0.55 - A - 0.75, grid=(2, 1), **gl), 'S', *bbox, -0.15, A + 0.75)
    P += K.place_side(window_unit(M, 3.4, B - 0.7 - A - 1.0, grid=(3, 1), **gl), 'W', *bbox, 0.7, A + 1.0)
    P += K.place_side(window_unit(M, 4.6, B - 0.7 - A - 1.0, grid=(3, 1), **gl), 'E', *bbox, -1.3, A + 1.0)
    P += K.place_side(window_unit(M, 3.4, B - 0.7 - A - 1.0, grid=(2, 1), **gl), 'N', *bbox, -2.9, A + 1.0)
    P += K.slats(M, 'E', bbox, 1.15, by1 - 0.02, A + 0.02, B - 0.02)
    # roofs: B flat with coping; A's exposed part a terrace with a glass rail
    P += K.flat_roof(M, bx0, bx1, by0, by1, B, parapet=0.25, mat='stucco')
    P.append(rbox('decka', (ax1 - bx1 - 0.3, ay1 - ay0 - 0.3, 0.06), ((bx1 + ax1) / 2, (ay0 + ay1) / 2, A + 0.03), M['deck'], bev=0, uv=1.2))
    P.append(rbox('copeA', (ax1 - ax0 + 0.08, 0.38, 0.06), (0, ay0 + 0.15, A + 0.03), M['frame_dark'], bev=0.006, uv=0.6))
    P += K.railing(M, (bx1 + 0.1, ay0 + 0.15), (ax1 - 0.15, ay0 + 0.15), A + 0.06, 1.05, 'glass')
    P += K.railing(M, (ax1 - 0.15, ay0 + 0.15), (ax1 - 0.15, ay1 - 0.15), A + 0.06, 1.05, 'glass')
    P += K.railing(M, (ax1 - 0.15, ay1 - 0.15), (bx1 + 0.1, ay1 - 0.15), A + 0.06, 1.05, 'glass')
    P.append(rbox('canopy', (2.4, 1.5, 0.12), (0.8, ay0 - 0.7, A - 0.1), M['stucco'], bev=0.01, uv=1.0))
    for xx in (0.2, 1.4):
        P += K.place_side(lantern(M, 0.0, style='cyl'), 'S', *abox, xx, F1 + 2.0)
    P += K.place_side(house_numbers(M, 0, 0, 0, '9'), 'S', *abox, 1.55, F1 + 1.55)
    desc = 'Contemporary: stucco and glass, cantilevered timber-slat upper box, flat roofs, glass-railed terrace, flush garage door'
    K.ANCH = {'door': (0.8, ay0 - 1.2, 0), 'garage0': (3.45 - 1.55, ay0, 0), 'garage1': (3.45 + 1.55, ay0, 0)}
    return P, desc


def deco():
    """Miami Art Deco: two pastel stucco storeys with a stepped central tower and vertical fin, eyebrow ledges over the
    windows, raised speed lines, porthole windows, a glass-block panel by the door, corner windows, flat roof with parapet."""
    M = K.mats()
    P = []
    x0, x1, y0, y1 = -4.9, 4.9, -3.6, 3.6
    F1, F2, top = 0.35, 3.35, 6.6
    box = (x0, x1, y0, y1)
    win = dict(style='casement', grid=(3, 2), frame='trim', casing='thin', sill=True, t=0.28)
    ops = [Opening('S', -0.6, 0.6, F1, F1 + 2.3), Opening('S', 0.9, 1.4, F1 + 0.25, F1 + 2.3),
           Opening('S', -4.2, -2.0, F1 + 0.8, F1 + 2.3), Opening('S', 2.2, 4.4, F1 + 0.8, F1 + 2.3),
           Opening('S', -4.2, -2.0, F2 + 0.7, F2 + 2.2), Opening('S', 2.2, 4.4, F2 + 0.7, F2 + 2.2), Opening('S', -0.45, 0.45, F2 + 0.9, F2 + 1.8, 'circle'),
           Opening('E', -3.2, -1.6, F1 + 0.8, F1 + 2.3), Opening('E', -3.2, -1.6, F2 + 0.7, F2 + 2.2), Opening('E', 1.2, 2.2, F2 + 0.9, F2 + 1.9, 'circle'),
           Opening('W', -2.4, -0.6, F1 + 0.8, F1 + 2.3), Opening('W', -2.4, -0.6, F2 + 0.7, F2 + 2.2),
           Opening('N', -3.6, -1.8, F1 + 0.8, F1 + 2.3), Opening('N', 1.2, 2.1, F1, F1 + 2.2), Opening('N', -3.6, -1.8, F2 + 0.7, F2 + 2.2), Opening('N', 1.4, 3.2, F2 + 0.7, F2 + 2.2)]
    P.append(shell('body', x0, x1, y0, y1, 0, top, M['stucco'], ops, t=0.28, uv=2.2, bev=0.03))
    P.append(shell('base', x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04, 0, F1 + 0.1, M['accent'], [o for o in ops if o.z0 < F1 + 0.15], t=0.32, uv=1.4, bev=0.01))
    for z in (F1 - 0.05, F2 - 0.1):
        P.append(rbox('fl', (x1 - x0 - 0.5, y1 - y0 - 0.5, 0.1), (0, 0, z), M['interior'], bev=0, uv=0))
    for (side, a, z, w, h) in (('S', -3.1, F1 + 0.8, 2.2, 1.5), ('S', 3.3, F1 + 0.8, 2.2, 1.5), ('S', -3.1, F2 + 0.7, 2.2, 1.5), ('S', 3.3, F2 + 0.7, 2.2, 1.5),
                               ('E', -2.4, F1 + 0.8, 1.6, 1.5), ('E', -2.4, F2 + 0.7, 1.6, 1.5), ('W', -1.5, F1 + 0.8, 1.8, 1.5), ('W', -1.5, F2 + 0.7, 1.8, 1.5),
                               ('N', -2.7, F1 + 0.8, 1.8, 1.5), ('N', -2.7, F2 + 0.7, 1.8, 1.5), ('N', 2.3, F2 + 0.7, 1.8, 1.5)):
        front_window(M, P, side, box, a, z, w, h, **win)
    P += K.place_side(K.porthole(M, 0.9, t=0.28), 'S', *box, 0.0, F2 + 0.9)
    P += K.place_side(K.porthole(M, 1.0, t=0.28), 'E', *box, 1.7, F2 + 0.9)
    P += K.place_side(K.glass_block(M, 0.5, 2.05), 'S', *box, 1.15, F1 + 0.25)
    P += K.place_side(door_unit(M, 1.2, 2.3, style='modern', recess=0.15, t=0.28), 'S', *box, 0.0, F1)
    P += K.place_side(door_unit(M, 0.9, 2.2, style='modern', recess=0.12, t=0.28), 'N', *box, 1.65, F1)
    # eyebrows over the window rows (front, and round the right corner), and a door canopy
    for z in (F1 + 2.45, F2 + 2.35):
        P += K.eyebrow(M, 'S', box, x0 - 0.05, -1.8, z)
        P += K.eyebrow(M, 'S', box, 2.0, x1 + 0.55, z)
        P += K.eyebrow(M, 'E', box, y0 - 0.55, -1.3, z)
    P += K.eyebrow(M, 'S', box, -1.0, 1.0, F1 + 2.5, depth=1.0, t=0.12)
    # the stepped tower with a fin and speed lines
    tx0, tx1 = -1.3, 1.3
    P.append(rbox('tower', (tx1 - tx0, 0.5, 2.0), (0, y0 + 0.15, top + 1.0), M['stucco'], bev=0.02, uv=2.2))
    P.append(rbox('tower2', (1.6, 0.6, 1.0), (0, y0 + 0.1, top + 2.5), M['stucco'], bev=0.02, uv=2.2))
    P.append(rbox('fin', (0.24, 0.9, 3.4), (0, y0 - 0.3, top + 1.4), M['accent'], bev=0.03, uv=1.2))
    for i in range(3):
        P.append(rbox('flute', (0.08, 0.06, 2.0), (-0.9 + i * 0.25 - 0.0, y0 - 0.12, top + 0.9), M['accent'], bev=0.02, uv=0.6))
        P.append(rbox('flute', (0.08, 0.06, 2.0), (0.4 + i * 0.25, y0 - 0.12, top + 0.9), M['accent'], bev=0.02, uv=0.6))
    for i, z in enumerate((top - 0.15, top - 0.45, top - 0.75)):
        P.append(shell('speed', x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04, z - 0.05, z + 0.05, M['accent'], [], t=0.32, uv=1.0, bev=0.02))
    P += K.flat_roof(M, x0, x1, y0, y1, top, parapet=0.5, mat='stucco', coping=True)
    for s in (-1, 1):
        P += K.place_side(lantern(M, 0.0, style='cyl'), 'S', *box, s * 0.95, F1 + 1.7)
    P += K.place_side(house_numbers(M, 0, 0, 0, '1100'), 'S', *box, -1.1, F1 + 2.2)
    P.append(rbox('stoop', (3.2, 1.2, F1), (0, y0 - 0.6, F1 / 2), M['accent'], bev=0.02, uv=0.8))
    desc = 'Miami Art Deco: pastel stucco, stepped tower with fin and flutes, eyebrows, speed lines, portholes, glass block'
    K.ANCH = {'door': (0.0, y0 - 1.2, 0)}
    return P, desc


def townhouse():
    """Brownstone townhouse: three narrow brick storeys over a raised parlour floor, a high stoop with iron rails, tall
    two-over-two windows with stone lintels and sills, a two-storey bay, and a bracketed cornice on the flat roof."""
    M = K.mats()
    P = []
    x0, x1, y0, y1 = -3.6, 3.6, -4.6, 5.0
    F1, F2, F3, top = 1.35, 4.55, 7.65, 10.6
    box = (x0, x1, y0, y1)
    win = dict(style='dh', grid=(1, 1), casing='stucco', t=0.34)
    ops = [Opening('S', -2.7, -1.5, F1, F1 + 2.6), Opening('S', -2.4, -1.4, F1 - 1.15, F1 - 0.35)]
    ops += [Opening('S', 0.4, 3.0, F1 + 0.6, F1 + 2.7)]
    for x in (-2.1, 0.9, 2.5):
        pass
    for z in (F2 + 0.6, F3 + 0.6):
        ops.append(Opening('S', -2.6, -1.6, z, z + 2.2))
    for sd in 'EW':
        ops.append(Opening(sd, 2.0, 3.0, F2 + 0.6, F2 + 2.4))
    for a in (-2.0, 1.5):
        for z in (F1 + 0.6, F2 + 0.6, F3 + 0.6):
            ops.append(Opening('N', a - 0.5, a + 0.5, z, z + 2.0))
    P.append(shell('body', x0, x1, y0, y1, 0, top, M['brick'], ops, t=0.34, uv=1.1, bev=0.0))
    P.append(shell('base', x0 - 0.05, x1 + 0.05, y0 - 0.05, y1 + 0.05, 0, F1 + 0.05, M['stone'], [o for o in ops if o.z0 < F1 + 0.1], t=0.39, uv=1.0, bev=0.01))
    for z in (F1 - 0.05, F2 - 0.1, F3 - 0.1):
        P.append(rbox('fl', (x1 - x0 - 0.6, y1 - y0 - 0.6, 0.1), (0, (y0 + y1) / 2, z), M['interior'], bev=0, uv=0))
    for z in (F2 - 0.15, F3 - 0.15):
        P.append(shell('band', x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, z - 0.08, z + 0.08, M['concrete'], [], t=0.37, uv=0.8, bev=0.01))
    P += K.place_side(door_unit(M, 1.1, 2.2, style='panel4', glass='top', transom=0.4, recess=0.22, hardware='knob', t=0.34), 'S', *box, -2.1, F1)
    P.append(rbox('doorhood', (1.8, 0.5, 0.2), (-2.1, y0 - 0.25, F1 + 2.75), M['concrete'], bev=0.02, uv=0.6))
    for s in (-1, 1):
        cb = rbox('hoodbr', (0.14, 0.45, 0.4), (-2.1 + s * 0.8, y0 - 0.22, F1 + 2.45), M['concrete'], bev=0.02, uv=0.5)
        P.append(cb)
    front_window(M, P, 'S', box, -1.9, F1 - 1.15, 1.0, 0.8, style='dh', grid=(1, 1), casing='stucco', t=0.34)
    P += K.place_side(K.iron_grille(M, 1.06, 0.84), 'S', *box, -1.9, F1 - 1.17)
    # stoop: stone steps up to the parlour floor, iron rails
    n = 7
    for i in range(n):
        P.append(rbox('stoop', (1.5, 0.32, F1 - i * F1 / n), (-2.1, y0 - 0.85 - i * 0.32, (F1 - i * F1 / n) / 2), M['stone'], bev=0.015, uv=0.8))
    P.append(rbox('landing', (1.7, 0.95, F1), (-2.1, y0 - 0.47, F1 / 2), M['stone'], bev=0.015, uv=0.8))
    for s in (-1, 1):
        xx = -2.1 + s * 0.8
        P += K.railing(M, (xx, y0 - 0.0), (xx, y0 - 0.9), F1, 0.95, 'iron', posts=False)
        P.append(K.beam('srail', (xx, y0 - 0.9, F1 + 0.95), (xx, y0 - 0.9 - n * 0.32, 0.95), 0.04, 0.03, M['iron'], uv=0.3))
        for i in range(n):
            zz = F1 - (i + 0.5) * F1 / n
            P.append(rbox('sbal', (0.018, 0.018, 0.95), (xx, y0 - 1.0 - i * 0.32, zz + 0.47), M['iron'], bev=0.003, segs=1, uv=0.2))
        P.append(lathe('newel', [(0, 0), (0.07, 0), (0.07, 0.05), (0.04, 0.1), (0.035, 0.9), (0.06, 0.95), (0.06, 1.0), (0, 1.05)], 16, M['iron']))
        P[-1].location = (xx, y0 - 0.9 - n * 0.32 + 0.05, 0)
        K.apply_xform(P[-1])
    # parlour windows: tall, in a wide opening with a mullion
    front_window(M, P, 'S', box, 1.7, F1 + 0.6, 2.6, 2.1, style='dh', grid=(2, 1), casing='stucco', t=0.34)
    # the bay: two storeys, three faces of windows, on brackets, with a small cornice
    bx0, bx1, by0 = 0.3, 3.1, y0 - 0.75
    bayb = (bx0, bx1, by0, y0 + 0.05)
    bops = [Opening('S', 0.9, 2.5, F2 + 0.6, F2 + 2.4), Opening('S', 0.9, 2.5, F3 + 0.6, F3 + 2.4),
            Opening('E', by0 + 0.15, y0 - 0.1, F2 + 0.6, F2 + 2.4), Opening('W', by0 + 0.15, y0 - 0.1, F2 + 0.6, F2 + 2.4),
            Opening('E', by0 + 0.15, y0 - 0.1, F3 + 0.6, F3 + 2.4), Opening('W', by0 + 0.15, y0 - 0.1, F3 + 0.6, F3 + 2.4)]
    P.append(shell('bay', bx0, bx1, by0, y0 + 0.2, F2 - 0.3, F3 + 2.9, M['brick'], bops, t=0.2, uv=1.1, bev=0.0))
    for z in (F2 + 0.6, F3 + 0.6):
        front_window(M, P, 'S', bayb, 1.7, z, 1.6, 1.8, style='dh', grid=(1, 1), casing='stucco', t=0.2)
        for sd in 'EW':
            front_window(M, P, sd, bayb, (by0 + 0.15 + y0 - 0.1) / 2, z, y0 - 0.1 - by0 - 0.15, 1.8, style='dh', grid=(1, 1), casing='stucco', t=0.2, curtain=False)
    P.append(rbox('baybase', (bx1 - bx0 + 0.1, 0.85, 0.18), ((bx0 + bx1) / 2, by0 + 0.4, F2 - 0.39), M['concrete'], bev=0.02, uv=0.8))
    for xx in (bx0 + 0.3, bx1 - 0.3):
        prof = [(0, 0), (-0.75, 0), (-0.7, -0.12), (-0.25, -0.3), (-0.12, -0.55), (0, -0.6)]
        br = K.prism('baybr', prof, -0.08, 0.08, M['concrete'], uv=0.5)
        br.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
        br.data.transform(Matrix.Translation((xx, y0, F2 - 0.48)))
        P.append(br)
    P.append(rbox('baycap', (bx1 - bx0 + 0.25, 0.95, 0.2), ((bx0 + bx1) / 2, by0 + 0.35, F3 + 2.95), M['trim'], bev=0.02, uv=0.8))
    # windows on the top floor (left) and the sides, back
    front_window(M, P, 'S', box, -2.1, F2 + 0.6, 1.0, 2.2, **win)
    front_window(M, P, 'S', box, -2.1, F3 + 0.6, 1.0, 2.2, **win)
    for sd in 'EW':
        front_window(M, P, sd, box, 2.5, F2 + 0.6, 1.0, 1.8, **win)
    for a in (-2.0, 1.5):
        for z in (F1 + 0.6, F2 + 0.6, F3 + 0.6):
            front_window(M, P, 'N', box, a, z, 1.0, 2.0, **win)
    P += K.place_side(door_unit(M, 0.95, 2.1, style='panel4', glass='top', recess=0.12, t=0.34), 'N', *box, -0.3, F1) if False else []
    # the bracketed cornice and the flat roof
    P += K.cornice(M, box, top - 0.35, depth=0.45, dentils=True)
    for i in range(9):
        xx = x0 + 0.25 + i * (x1 - x0 - 0.5) / 8
        prof = [(0, 0), (-0.42, 0), (-0.42, -0.1), (-0.2, -0.2), (-0.12, -0.45), (0, -0.5)]
        br = K.prism('cbr', prof, -0.07, 0.07, M['trim'], uv=0.5)
        br.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
        br.data.transform(Matrix.Translation((xx, y0, top - 0.3)))
        P.append(br)
    P += K.flat_roof(M, x0, x1, y0, y1, top - 0.05, parapet=0.35, mat='brick', coping=True)
    P += K.place_side(lantern(M, 0.0, style='coach'), 'S', *box, -2.95, F1 + 1.9)
    P += K.place_side(house_numbers(M, 0, 0, 0, '48'), 'S', *box, -1.25, F1 + 2.0)
    desc = 'Brownstone townhouse: brick, high stoop with iron rails, tall windows with stone lintels, two-storey bay, bracketed cornice'
    K.ANCH = {'door': (-2.1, y0 - 0.9 - 7 * 0.32, 0)}
    return P, desc


BUILDERS = {'mediterranean': mediterranean, 'craftsman': craftsman, 'colonial': colonial, 'ranch': ranch, 'farmhouse': farmhouse,
            'conch': conch, 'modern': modern, 'deco': deco, 'townhouse': townhouse}


PAL = {
    'mediterranean': {'paint_wall': (0.95, 0.9, 0.8), 'paint_trim': (0.25, 0.17, 0.11), 'paint_door': (0.3, 0.18, 0.1), 'paint_accent': (0.9, 0.84, 0.72),
                      'paint_shutter': (0.2, 0.3, 0.25)},
    'craftsman': {'paint_wall': (0.42, 0.5, 0.42), 'paint_trim': (0.93, 0.91, 0.86), 'paint_door': (0.45, 0.13, 0.08), 'paint_accent': (0.6, 0.5, 0.4),
                  'paint_shutter': (0.2, 0.25, 0.2), 'tint_roof': (0.24, 0.23, 0.22)},
}
PAL.update({
    'colonial': {'paint_trim': (0.95, 0.94, 0.9), 'paint_door': (0.08, 0.1, 0.12), 'paint_shutter': (0.06, 0.08, 0.07), 'tint_roof': (0.2, 0.2, 0.21)},
    'ranch': {'paint_wall': (0.78, 0.72, 0.6), 'paint_trim': (0.95, 0.94, 0.9), 'paint_door': (0.2, 0.32, 0.4), 'paint_shutter': (0.2, 0.32, 0.4), 'tint_roof': (0.3, 0.27, 0.24)},
    'farmhouse': {'paint_wall': (0.95, 0.95, 0.93), 'paint_trim': (0.95, 0.95, 0.93), 'paint_door': (0.06, 0.06, 0.06), 'tint_roof': (0.09, 0.09, 0.1)},
})
PAL.update({
    'conch': {'paint_wall': (0.55, 0.8, 0.78), 'paint_trim': (0.97, 0.97, 0.95), 'paint_door': (0.95, 0.55, 0.45), 'paint_shutter': (0.95, 0.95, 0.92), 'tint_roof': (0.75, 0.76, 0.78)},
    'modern': {'paint_wall': (0.93, 0.93, 0.91), 'paint_trim': (0.1, 0.1, 0.1)},
    'deco': {'paint_wall': (0.98, 0.84, 0.82), 'paint_accent': (0.45, 0.78, 0.76), 'paint_trim': (0.97, 0.97, 0.95), 'paint_door': (0.2, 0.2, 0.2)},
    'townhouse': {'paint_trim': (0.15, 0.13, 0.12), 'paint_door': (0.06, 0.08, 0.06), 'paint_accent': (0.72, 0.64, 0.52)},
})
VIEWS = {'front': (0.45, -1.0, 0.28), 'corner': (-0.9, -0.8, 0.42), 'low': (0.25, -1.0, 0.08)}


def main():
    a = K.args()
    prev_only = '--preview-only' in a
    views = [x[7:] for x in a if x.startswith('--view=')] or ['front', 'corner']
    zoom = float(next((x[7:] for x in a if x.startswith('--zoom=')), 1.2))
    tgt = next((tuple(float(v) for v in x[9:].split(',')) for x in a if x.startswith('--target=')), None)
    names = [x for x in a if not x.startswith('--')] or list(BUILDERS)
    for nm in names:
        K.reset()
        K.MATS.clear()
        K.ANCH = {}
        P, desc = BUILDERS[nm]()
        P = [p for p in P if p is not None]
        print(f'[{nm}] {len(P)} parts')
        if not prev_only:
            K.finish(nm, P, desc, anchors=dict(K.ANCH), render=False)
            for o in list(bpy.data.objects):
                if o.name.endswith('_lod'):
                    bpy.data.objects.remove(o)
            P = [o for o in bpy.data.objects if o.type == 'MESH']
        K.preview_tint(PAL.get(nm, {}))
        for v in views:
            K.preview(P, f'{nm}-{v}', size=(900, 560), samples=40, cam_dir=VIEWS.get(v, (0.45, -1.0, 0.28)), zoom=zoom, target=tgt)


main()
import os as _o
if _o.environ.get("DBG"): exec(open(_o.environ["DBG"]).read())

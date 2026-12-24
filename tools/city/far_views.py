"""The third and last detail of a building: what is drawn of it from a street away and further (fronts.js, `imp`). Its real model is wrapped
in a few hundred triangles and photographed square on from five sides; the pictures go on the wrap, its lit windows on a second set. So a
whole city can stand in view for the price of a handful of houses.

    .tools/blender.sh -b -t 4 --python tools/city/far_views.py -- lat_timber lat_baroque ...

Writes assets/models/fronts/<id>_imp.glb and notes it in catalog.json ("imp").
"""
import os
import sys
import json
import math

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fronts as F
from fronts import C
import bpy
import bmesh
import numpy as np
from mathutils import Vector

CELL = 320
WORK = os.environ.get('TMPDIR', '/tmp')
# where each view sits in the 3 x 2 atlas: (column, row from the bottom)
VIEWS = {'front': (0, 1), 'back': (1, 1), 'top': (2, 1), 'left': (0, 0), 'right': (1, 0)}


def flat_materials(glow):
    """Every material becomes its own colour, shaded only where surfaces crowd together; or (glow) only what shines at night."""
    for m in bpy.data.materials:
        if not m.use_nodes or not m.name.startswith(('lat_', 'canvas', 'brushed', 'gold')) and m.users == 0:
            continue
        nt = m.node_tree
        b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if not b or not out:
            continue
        old = nt.nodes.get('FLAT')
        em = old or nt.nodes.new('ShaderNodeEmission')
        em.name = 'FLAT'
        ec, es = b.inputs['Emission Color'], b.inputs['Emission Strength']
        lit = es.default_value > 0 and (ec.is_linked or max(ec.default_value[:3]) > 0.02)
        for l in list(em.inputs['Color'].links):
            nt.links.remove(l)
        if glow:
            em.inputs['Color'].default_value = tuple(ec.default_value) if lit else (0, 0, 0, 1)
            em.inputs['Strength'].default_value = 0.9 if lit else 0
        else:
            src = b.inputs['Base Color']
            ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
            ao.inputs['Distance'].default_value = 1.1
            ao.samples = 6
            if src.is_linked:
                nt.links.new(src.links[0].from_socket, ao.inputs['Color'])
            else:
                ao.inputs['Color'].default_value = src.default_value
            nt.links.new(ao.outputs['Color'], em.inputs['Color'])
            em.inputs['Strength'].default_value = 1.0
        nt.links.new(em.outputs[0], out.inputs['Surface'])


def shoot(view, mn, mx, path, samples):
    sc = bpy.context.scene
    ctr = (mn + mx) / 2
    sz = mx - mn
    ax = {'front': (0, -1, 0), 'back': (0, 1, 0), 'left': (-1, 0, 0), 'right': (1, 0, 0), 'top': (0, 0, 1)}[view]
    w, h = {'front': (sz.x, sz.z), 'back': (sz.x, sz.z), 'left': (sz.y, sz.z), 'right': (sz.y, sz.z), 'top': (sz.x, sz.y)}[view]
    cd = bpy.data.cameras.new('v')
    cd.type = 'ORTHO'
    cd.ortho_scale = max(w, h)
    cd.clip_end = 500
    co = C.link(bpy.data.objects.new('v', cd))
    co.location = ctr + Vector(ax) * (max(sz) + 5)
    co.rotation_euler = {'front': (math.pi / 2, 0, 0), 'back': (math.pi / 2, 0, math.pi), 'left': (math.pi / 2, 0, -math.pi / 2), 'right': (math.pi / 2, 0, math.pi / 2), 'top': (0, 0, 0)}[view]
    sc.camera = co
    sc.render.resolution_x = sc.render.resolution_y = CELL
    sc.cycles.samples = samples
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(co)
    return C._load_np(path), w, h


def bleed(rgb, a):
    """Paint the empty ground round the picture with its nearest colours, so no edge shows grey."""
    for _ in range(24):
        if a.min() > 0.5:
            break
        s, n = np.zeros_like(rgb), np.zeros_like(a)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            r, q = np.roll(rgb, (dy, dx), (0, 1)), np.roll(a, (dy, dx), (0, 1))
            s += r * q[..., None]
            n += q
        fill = (a < 0.5) & (n > 0.5)
        rgb = np.where(fill[..., None], s / np.maximum(n, 1e-3)[..., None], rgb)
        a = np.where(fill, 1.0, a)
    return rgb


def opened(m, k=4):
    """The outline without lanterns, hoists and other thin things."""
    m = np.pad(m, k * 2)
    for op in (np.minimum, np.maximum):
        for ax in (0, 1):
            q = m
            for d in range(-k, k + 1):
                q = op(q, np.roll(m, d, ax))
            m = q
    return m[2 * k:-2 * k, 2 * k:-2 * k]


def thin(P, tol):
    """Ramer-Douglas-Peucker on an open line."""
    if len(P) < 3:
        return P
    a, b = np.array(P[0]), np.array(P[-1])
    d = b - a
    L = math.hypot(*d)
    D = [abs(d[0] * (p[1] - a[1]) - d[1] * (p[0] - a[0])) / L if L > 1e-6 else math.hypot(p[0] - a[0], p[1] - a[1]) for p in P]
    i = int(np.argmax(D))
    return [P[0], P[-1]] if D[i] <= tol else thin(P[:i + 1], tol)[:-1] + thin(P[i:], tol)


def outlines(alpha, s, tol=0.16):
    """Two solid outlines of a picture, in metres from its middle: by rows (eaves, jetties) and by columns (gables, turrets, chimneys)."""
    m = opened((alpha > 0.5).astype(np.float32)) > 0.5
    at = lambda i: ((i / CELL) - 0.5) * s
    rows = [i for i in range(CELL) if m[i].any()]
    cols = [i for i in range(CELL) if m[:, i].any()]
    z0 = at(rows[0]) - 0.1
    ex = [(np.where(m[i])[0][0], np.where(m[i])[0][-1] + 1) for i in rows]
    R = [(at(ex[0][1]), z0)] + thin([(at(e[1]), at(i + 0.5)) for i, e in zip(rows, ex)], tol) + [(at(ex[-1][1]), at(rows[-1] + 1))]
    Lf = [(at(ex[0][0]), z0)] + thin([(at(e[0]), at(i + 0.5)) for i, e in zip(rows, ex)], tol) + [(at(ex[-1][0]), at(rows[-1] + 1))]
    top = [(at(i + 0.5), at(np.where(m[:, i])[0][-1] + 1)) for i in cols]
    T = [(at(cols[0]) - 0.02, z0)] + [(at(cols[0]) - 0.02, top[0][1])] + thin(top, tol) + [(at(cols[-1] + 1) + 0.02, top[-1][1])] + [(at(cols[-1] + 1) + 0.02, z0)]
    return R + Lf[::-1], T[::-1]


def prism(poly, along, half, ctr, nm):
    """An outline pushed through the whole house."""
    out = []
    for p in poly:
        if not out or math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) > 0.015:
            out.append(p)
    n, V = len(out), []
    for e in (-half, half):
        V += [((ctr.x + a, ctr.y + e, ctr.z + b) if along == 'y' else (ctr.x + e, ctr.y + a, ctr.z + b)) for a, b in out]
    me = bpy.data.meshes.new(nm)
    me.from_pydata(V, [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)])
    o = C.link(bpy.data.objects.new(nm, me))
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return o


def run(nm):
    C.reset()
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    bpy.ops.import_scene.gltf(filepath=os.path.join(C.OUT_DIR, nm + '.glb'))
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in obs:
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world.identity()
    P = np.array([v.co[:] for o in obs for v in o.data.vertices])
    mn, mx = Vector(P.min(0).tolist()), Vector(P.max(0).tolist())
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.use_denoising = False
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    atlas = np.zeros((2, CELL * 2, CELL * 3, 3), np.float32)
    dims, alpha = {}, {}
    for g in (0, 1):
        flat_materials(g)
        for v, (cx, cy) in VIEWS.items():
            im, w, h = shoot(v, mn, mx, os.path.join(WORK, f'far_{nm}_{v}_{g}.png'), 4 if g else 14)
            dims[v] = max(w, h)
            im = np.asarray(im, np.float32)
            a = im[..., 3]
            rgb = im[..., :3]
            if g == 0:
                alpha[v] = a
                rgb = bleed(rgb, (a > 0.5).astype(np.float32))
            atlas[g, cy * CELL:(cy + 1) * CELL, cx * CELL:(cx + 1) * CELL] = rgb
    # the wrap: where the outline from the front and the outline from the side meet. (It was a voxel wrap: walls one sheet thick came out hollow, with
    # their sides facing in, 2026-12-24)
    for o in obs:
        bpy.data.objects.remove(o)
    ctr = (mn + mx) / 2
    big = max(mx - mn) * 2
    parts = [prism(p, 'y', big, ctr, f'f{i}') for i, p in enumerate(outlines(alpha['front'], dims['front']))] + [prism(p, 'x', big, ctr, f's{i}') for i, p in enumerate(outlines(alpha['right'], dims['right']))]
    j = parts[0]
    for o in parts[1:]:
        b = j.modifiers.new('b', 'BOOLEAN')
        b.operation, b.solver, b.object = 'INTERSECT', 'EXACT', o
        j = C.apply_mods(j)
        bpy.data.objects.remove(o)
    bm = bmesh.new()
    bm.from_mesh(j.data)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.02, verts=bm.verts, edges=bm.edges)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.9 and f.calc_center_median().z < mn.z + 0.3], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(j.data)
    bm.free()
    me = j.data
    me.materials.clear()
    uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal
        if n.z > 0.45:
            v = 'top'
        elif abs(n.y) >= abs(n.x):
            v = 'front' if n.y < 0 else 'back'
        else:
            v = 'left' if n.x < 0 else 'right'
        cx, cy = VIEWS[v]
        for l in p.loop_indices:
            q = me.vertices[me.loops[l].vertex_index].co - ctr
            a, b = {'front': (q.x, q.z), 'back': (-q.x, q.z), 'left': (-q.y, q.z), 'right': (q.y, q.z), 'top': (q.x, q.y)}[v]
            s = dims[v]
            a, b = max(-0.494, min(0.494, a / s)), max(-0.494, min(0.494, b / s))
            uv.data[l].uv = ((cx + 0.5 + a) / 3, (cy + 0.5 + b) / 2)
    C.set_smooth(j, False)
    m = bpy.data.materials.new('lat_far_' + nm)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.9
    b.inputs['Metallic'].default_value = 0
    for g, sock in ((0, 'Base Color'), (1, 'Emission Color')):
        pth = os.path.join(WORK, f'far_{nm}_{g}.jpg')
        A = np.concatenate([np.clip(atlas[g], 0, 1), np.ones_like(atlas[g][..., :1])], -1)
        C._save_np(A, pth)
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(pth)
        m.node_tree.links.new(t.outputs['Color'], b.inputs[sock])
    b.inputs['Emission Strength'].default_value = 1.0
    me.materials.append(m)
    path = os.path.join(C.OUT_DIR, nm + '_imp.glb')
    size = C.export_glb(j, path, quality=84)
    cat = json.load(open(C.CATALOG))
    cat[nm]['imp'] = nm + '_imp.glb'
    json.dump(cat, open(C.CATALOG, 'w'), indent=1)
    print(f'[{nm}] far view: {C.tri_count(j)} tris, {size/1e3:.0f} KB')
    if os.environ.get('SEE'):
        w = C.link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')))
        w.rotation_euler = (0.8, 0.2, 0.6)
        w.data.energy = 3
        C.render_preview(j, nm + '_imp', {'dir': (0.75, -1.0, 0.3)})


for nm in C.args():
    run(nm)

"""Slim copies of the heaviest Poly Haven props (2026-12-21, the lag work).

Some photo-scanned props carry far more triangles than anyone can see: the soil in potted_plant_02 alone is 54,000, the wooden
candlestick 213,000. In the game they are drawn whole at any distance (a .gltf has no low-detail version), and Empire Tower's
office plants are drawn even from the street. This imports each original, reduces only the meshes over BUDGET (shape-keeping
collapse, UVs and materials kept), and writes assets/models/interior/ph_<name>.glb plus the usual _lod.glb through finish(), so
the props system can swap far copies to the low version. The originals are left untouched.

Run: blender.sh -b -t 2 --python tools/interiors/slim_ph.py -- [names]
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from common import run, apply_xform, apply_mods, tri_count, ROOT

PH = [os.path.join(ROOT, 'scratch', 'office-look3', 'assets', 'city', 'ph'), os.path.join(ROOT, 'scratch', 'office-look3', 'assets', 'ph')]
BUDGET = 9000          # triangles per mesh, at most
LEAF_BUDGET = 16000    # alpha-cut leaf cards keep more, so their outlines don't go blocky

NAMES = {
    'potted_plant_02': 'Potted plant (Poly Haven potted_plant_02), soil reduced from 54k triangles.',
    'potted_plant_01': 'Potted plant (Poly Haven potted_plant_01), leaves and pot reduced.',
    'wooden_candlestick': 'Wooden candlestick (Poly Haven), reduced from 213k triangles.',
    'treasure_chest': 'Treasure chest (Poly Haven), reduced from 103k triangles.',
    'brass_candleholders': 'Brass candleholders (Poly Haven), reduced.',
    'Lantern_01': 'Lantern (Poly Haven), reduced.',
    'lion_head': 'Lion head (Poly Haven), reduced.',
    'vintage_cabinet_01': 'Vintage cabinet (Poly Haven), reduced.',
}


def src(n):
    for d in PH:
        p = os.path.join(d, n, n + '.gltf')
        if os.path.exists(p):
            return p
    raise FileNotFoundError(n)


def leafy(ob):
    for s in ob.material_slots:
        m = s.material
        if m and (m.blend_method in ('CLIP', 'HASHED', 'BLEND') or 'leaf' in m.name.lower() or 'leaves' in m.name.lower()):
            return True
    return False


def builder(n, desc):
    def build():
        bpy.ops.import_scene.gltf(filepath=src(n))
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
        out = []
        for o in meshes:
            if o.data.users > 1:
                o.data = o.data.copy()
        bpy.context.view_layer.update()
        for o in meshes:
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
            apply_xform(o)
            t = tri_count(o)
            cap = LEAF_BUDGET if leafy(o) else BUDGET
            if t > cap:
                dm = o.modifiers.new('slim', 'DECIMATE')
                dm.ratio = cap / t
                dm.use_collapse_triangulate = True
                o = apply_mods(o)
                print(f'[{n}] {o.name}: {t} -> {tri_count(o)} tris')
            out.append(o)
        for o in list(bpy.context.scene.objects):
            if o.type != 'MESH':
                bpy.data.objects.remove(o)
        return out, desc, {}
    return build


if __name__ == '__main__':
    run({'ph_' + n: builder(n, d) for n, d in NAMES.items()})

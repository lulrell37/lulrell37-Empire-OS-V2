"""Bare Poly Haven plants put into proper planters (owner, 2026-12-17: "i see some floating plants"). The calathea, fern and
anthurium scans come without pots, so in the game they read as leaves lying on the floor. Each is imported, scaled, and set in
a planter with soil, then exported as one model:
  potted_calathea  - a wide matte stone bowl on a low foot
  potted_fern      - a tall fluted terracotta urn
  potted_anthurium - a small glazed ceramic pot (sits on tables)
    blender -b -t 2 --python tools/interiors/planters.py -- all
"""
import sys, os, math
import bpy
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa

PH = '/home/runner/workspace/scratch/office-look3/assets/city/ph'


def soil_mat():
    return pbr('potting_soil', color=(0.11, 0.08, 0.06), rough=0.95)


def import_plant(name, height, top, keep, spread=0.0):
    """Import the scan (it holds several plants side by side), keep the named ones, gather them into one clump round the pot's
    centre (`spread` = how far apart), scale so the tallest is `height`, base sunk 3 cm into the soil at z = top."""
    from mathutils import Vector
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{PH}/{name}/{name}.gltf')
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.parent:
            mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    objs = []
    for o in new:
        if o.type == 'MESH' and any(o.name.startswith(k) for k in keep):
            objs.append(o)
        else:
            bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    tall = 0
    for k, o in enumerate(objs):
        o.location = (0, 0, 0)
        bpy.context.view_layer.update()
        zs = [(o.matrix_world @ Vector(c)).z for c in o.bound_box]
        tall = max(tall, max(zs) - min(zs))
    sc = height / tall
    n = len(objs)
    for k, o in enumerate(objs):
        a = k * math.tau / n + 0.4
        r = spread if n > 1 else 0
        o.scale = tuple(v * sc for v in o.scale)
        o.rotation_euler.z += k * 2.1
        o.location = (r * math.cos(a), r * math.sin(a), 0)
        bpy.context.view_layer.update()
        z0 = min((o.matrix_world @ Vector(c)).z for c in o.bound_box)
        o.location.z = top - 0.03 - z0
    return objs


def pot(profile, mat, rim_in, soil_z, flutes=0):
    o = [lathe('pot', profile, 64, mat)]
    if flutes:   # vertical ribs round the urn's belly
        for i in range(flutes):
            a = i * math.tau / flutes
            r = 0.205
            rib = tube('flute', [(r * math.cos(a), r * math.sin(a), 0.12), (r * 1.06 * math.cos(a), r * 1.06 * math.sin(a), 0.3),
                                 (r * math.cos(a), r * math.sin(a), 0.48)], 0.012, mat, res=6, bevel_res=3)
            o.append(rib)
    s = lathe('soil', [(0, soil_z + 0.01), (rim_in * 0.6, soil_z + 0.015), (rim_in, soil_z)], 48, soil_mat())
    o.append(s)
    return o


def b_calathea():
    stone = pbr('planter_stone', asset='Concrete034', size=512, tint=(0.62, 0.6, 0.56), mix=0.5, rough_bias=0.1, normal=0.4)
    prof = [(0, 0), (0.15, 0), (0.15, 0.04), (0.12, 0.06), (0.2, 0.1), (0.29, 0.22), (0.31, 0.34), (0.3, 0.36), (0.27, 0.36),
            (0.28, 0.33), (0.26, 0.22), (0.18, 0.12), (0, 0.12)]
    o = pot(prof, stone, 0.27, 0.32)
    o += import_plant('calathea_orbifolia_01', 0.62, 0.33, ['calathea_orbifolia_01_a', 'calathea_orbifolia_01_b', 'calathea_orbifolia_01_c', 'calathea_orbifolia_01_d', 'calathea_orbifolia_01_e'], 0.1)
    return o, 'Calathea orbifolia in a wide matte stone bowl planter on a low foot, with soil.', {}


def b_fern():
    terra = pbr('terracotta', color=(0.62, 0.33, 0.2), rough=0.8)
    prof = [(0, 0), (0.13, 0), (0.14, 0.03), (0.11, 0.06), (0.2, 0.14), (0.22, 0.3), (0.2, 0.48), (0.17, 0.55), (0.2, 0.58),
            (0.2, 0.6), (0.17, 0.6), (0.16, 0.57), (0, 0.57)]
    o = pot(prof, terra, 0.16, 0.56, flutes=18)
    o += import_plant('fern_02', 0.6, 0.57, ['fern_02_b', 'fern_02_d'], 0.04)
    return o, 'Fern in a tall fluted terracotta urn, with soil.', {}


def b_anthurium():
    glaze = pbr('glaze_cream', color=(0.86, 0.83, 0.76), rough=0.25, coat=0.6)
    prof = [(0, 0), (0.07, 0), (0.08, 0.01), (0.095, 0.08), (0.1, 0.14), (0.09, 0.14), (0.085, 0.09), (0, 0.09)]
    o = pot(prof, glaze, 0.088, 0.13)
    o += import_plant('anthurium_botany_01', 0.42, 0.13, ['anthurium_botany_01_b', 'anthurium_botany_05_e'], 0.025)
    return o, 'Anthurium in a small cream glazed ceramic pot, for tables and counters.', {}


if __name__ == '__main__':
    run({'potted_calathea': b_calathea, 'potted_fern': b_fern, 'potted_anthurium': b_anthurium})

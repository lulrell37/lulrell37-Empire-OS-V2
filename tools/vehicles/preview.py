"""A quick look at the showroom cars' shapes, nothing baked or saved: blender -b --python tools/vehicles/preview.py -- <out dir> h_kaiser h_ion ..."""
import os, sys, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hero as H
A = sys.argv[sys.argv.index('--') + 1:]
for n in A[1:]:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    H.C.MATS.clear()
    T = H.BUILDERS[n]()[0]
    sc = bpy.context.scene
    H.C.PREVIEW_DIR = A[0]
    sc.render.resolution_percentage = 60
    H.shots(None, n)
    print('full: seen', n)

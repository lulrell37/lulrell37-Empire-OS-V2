# Electronics for the homes (owner, 2026-12-17: "i dont see a tv"): a big modern flat TV for the wall (over the penthouse
# fireplace and anywhere a living room needs one) and a matching soundbar. Same conventions as the other fixture scripts:
# metres, Z up, front facing -Y, bottom centred at the origin; GLB + LOD + catalog entry + preview via common.finish.
#   blender -b -t 2 --python tools/interiors/electronics.py -- all
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa


def b_tv_85():
    W, H, T = 1.892, 1.068, 0.026          # an 85-inch 16:9 panel, 26 mm thin at the edge
    bez, gap = 0.006, 0.0015
    alu = pbr('tv_aluminium', color=(0.20, 0.205, 0.21), rough=0.32, metal=1.0, rough_tex=False)
    back = pbr('tv_back', color=(0.045, 0.047, 0.05), rough=0.55, rough_tex=False)
    glass = pbr('tv_screen', color=(0.012, 0.013, 0.016), rough=0.06, metal=0.0, rough_tex=False, coat=1.0)
    vent = pbr('tv_vent', color=(0.02, 0.02, 0.022), rough=0.8, rough_tex=False)
    led = pbr('tv_led', color=(0.9, 0.95, 1.0), rough=0.4, emit=(0.55, 0.75, 1.0), emit_strength=2.0, rough_tex=False)
    o = []
    # the bezel: a thin rounded aluminium frame all round, and the screen glass set a hair behind its lip
    frame = rbox('bezel', (W, T, H), (0, 0, H / 2), alu, bev=0.003, segs=3, uv=None)
    cut = rbox('bezel_cut', (W - 2 * bez, T + 0.02, H - 2 * bez), (0, -0.012, H / 2), None, bev=0.0, uv=None)
    frame = boolean(frame, cut); o.append(frame)
    o.append(rbox('screen', (W - 2 * bez - gap, 0.004, H - 2 * bez - gap), (0, -T / 2 + 0.0035, H / 2), glass, bev=0.0006, segs=2, uv=None))
    o.append(rbox('panel_back', (W - 0.01, T - 0.006, H - 0.01), (0, 0.004, H / 2), back, bev=0.002, uv=None))
    # the electronics hump behind the lower two thirds, its vents and the ports recess
    hump = rbox('hump', (W * 0.72, 0.034, H * 0.62), (0, T / 2 + 0.017, H * 0.40), back, bev=0.012, segs=4, uv=None)
    o.append(hump)
    for i in range(14):
        x = -W * 0.30 + i * (W * 0.60 / 13)
        o.append(rbox(f'vent{i}', (0.032, 0.004, 0.006), (x, T / 2 + 0.034 + 0.0015, H * 0.66), vent, bev=0.0008, uv=None))
    o.append(rbox('ports', (0.22, 0.006, 0.09), (W * 0.26, T / 2 + 0.034 + 0.002, H * 0.22), vent, bev=0.002, uv=None))
    # the slim wall bracket the hump hangs on, and a tiny standby light under the bottom edge
    o.append(rbox('bracket_v1', (0.05, 0.02, H * 0.5), (-0.3, T / 2 + 0.044, H * 0.45), alu, bev=0.004, uv=None))
    o.append(rbox('bracket_v2', (0.05, 0.02, H * 0.5), (0.3, T / 2 + 0.044, H * 0.45), alu, bev=0.004, uv=None))
    o.append(rbox('bracket_wall', (0.86, 0.012, 0.32), (0, T / 2 + 0.058, H * 0.47), back, bev=0.003, uv=None))
    o.append(rbox('standby', (0.008, 0.003, 0.003), (W * 0.42, -T / 2 + 0.002, 0.0015), led, bev=0.0005, uv=None))
    return o, ('85-inch modern flat TV, wall-mounted: 6 mm brushed-aluminium bezel, black glass screen with a clear coat '
               '(reflects the room), electronics hump with vents and a ports recess, slim wall bracket, standby light. '
               'Bottom edge sits on its mounting height (place it at ~1.25 m over a fireplace).'), {'look': (0, -0.9, 0.0), 'watch': (0, -2.8, 0.0)}


def b_soundbar():
    W, H, D = 1.18, 0.064, 0.105
    fab = pbr('soundbar_fabric', asset='Fabric061', tint=(0.06, 0.06, 0.065), mix=0.95, size=512, rough=0.95)
    shell = pbr('soundbar_shell', color=(0.05, 0.05, 0.055), rough=0.45, rough_tex=False)
    o = [softbox('soundbar', (W, D, H), 0.022, (0.02, 0.02, 0.02), shell, loc=(0, 0, H / 2), uv=None, k=3)]
    o.append(softbox('grille', (W - 0.04, 0.004, H - 0.016), 0.006, (0.006, 0.002, 0.006), fab, loc=(0, -D / 2 + 0.001, H / 2), uv=0.2, k=2))
    o.append(rbox('logo', (0.05, 0.002, 0.006), (0, -D / 2 - 0.0015, 0.012), pbr('soundbar_logo', color=(0.5, 0.5, 0.52), metal=1.0, rough=0.3, rough_tex=False), bev=0.0006, uv=None))
    return o, '1.18 m soundbar: soft-rounded black shell, wrap-round acoustic fabric grille, small metal badge.', {}


if __name__ == '__main__':
    run({'tv_flat_85': b_tv_85, 'soundbar': b_soundbar})

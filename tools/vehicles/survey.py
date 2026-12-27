"""What a downloaded car model is made of, without Blender: each material in its own colour from three sides, with its name, triangles and own colour.
scratch/office-look3/out/py -I tools/vehicles/survey.py <id> [yaw degrees] [only,these,material,numbers]  -> out/survey/<id>.png (+ the list on screen)"""
import json, struct, sys, os, colorsys, subprocess
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'scratch', 'office-look3'))
CT = {5120: ('i1', 127), 5121: ('u1', 255), 5122: ('<i2', 32767), 5123: ('<u2', 65535), 5125: ('<u4', 1), 5126: ('<f4', 1)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def mat(n):
    if 'matrix' in n:
        return np.array(n['matrix'], float).reshape(4, 4).T
    M = np.eye(4)
    if 'rotation' in n:
        x, y, z, w = n['rotation']
        M[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    if 'scale' in n:
        M[:3, :3] = M[:3, :3] * np.array(n['scale'])
    if 'translation' in n:
        M[:3, 3] = n['translation']
    return M


def load(f):
    b = open(f, 'rb').read()
    L, = struct.unpack('<I', b[12:16])
    j = json.loads(b[20:20 + L])
    B = b[28 + L:]

    def acc(i):
        a = j['accessors'][i]
        v = j['bufferViews'][a['bufferView']]
        t, k = CT[a['componentType']]
        n = NC[a['type']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        st = v.get('byteStride') or np.dtype(t).itemsize * n
        if st == np.dtype(t).itemsize * n:
            r = np.frombuffer(B, t, a['count'] * n, o).reshape(-1, n)
        else:
            r = np.ndarray((a['count'], n), t, B, o, (st, np.dtype(t).itemsize))
        return r / k if a.get('normalized') else r
    T = {}

    def go(i, M):
        n = j['nodes'][i]
        M = M @ mat(n)
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                if p.get('mode', 4) != 4:
                    continue
                P = acc(p['attributes']['POSITION']) @ M[:3, :3].T + M[:3, 3]
                I = acc(p['indices']).reshape(-1) if 'indices' in p else np.arange(len(P))
                T.setdefault(p.get('material', -1), []).append((P[I.astype(int)].reshape(-1, 3, 3), n.get('name', '')))
        for c in n.get('children', []):
            go(c, M)
    for r in j['scenes'][j.get('scene', 0)]['nodes']:
        go(r, np.eye(4))
    return j, T


def splat(tri, col, view, W, H, s, ctr):
    f, up = np.array(view[0], float), np.array([0, 1., 0])
    f /= np.linalg.norm(f)
    r = np.cross(f, up)
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    a = np.linalg.norm(n, axis=1)
    n /= a[:, None] + 1e-12
    sh = .35 + .65 * np.abs(n @ (np.array([.3, .8, -.2]) - f * .5)) / 1.2
    k = np.clip((a * .5 * s * s * 1.6 + 1).astype(int), 1, 60000)
    if k.sum() > 9e6:
        k = np.clip((k * 9e6 / k.sum()).astype(int), 1, None)
    ix = np.repeat(np.arange(len(tri)), k)
    g = np.random.default_rng(1)
    q = g.random((len(ix), 2))
    o = q.sum(1) > 1
    q[o] = 1 - q[o]
    P = tri[ix, 0] + (tri[ix, 1] - tri[ix, 0]) * q[:, :1] + (tri[ix, 2] - tri[ix, 0]) * q[:, 1:] - ctr
    x, y, z = (P @ r * s + W / 2).astype(int), (H / 2 - P @ u * s).astype(int), P @ f
    ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
    x, y, z, ix = x[ok], y[ok], z[ok], ix[ok]
    od = np.argsort(-z, kind='stable')
    im = np.full((H, W, 3), 245, np.uint8)
    im[y[od], x[od]] = (col[ix[od]] * sh[ix[od]][:, None] * 255).clip(0, 255)
    return im


if __name__ == '__main__':
    w, yaw = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else None
    only = [int(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else None
    j, T = load(f'{ROOT}/out/carsrc/{w}.glb')
    ks = sorted(T, key=lambda k: -sum(len(t) for t, _ in T[k]))
    A = np.concatenate([np.concatenate([t for t, _ in T[k]]) for k in ks])
    lo, hi = A.reshape(-1, 3).min(0), A.reshape(-1, 3).max(0)
    if yaw is None:
        yaw = 90 if hi[0] - lo[0] > hi[2] - lo[2] else 0
    c, s = np.cos(np.radians(yaw)), np.sin(np.radians(yaw))
    R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    use = [k for k in ks if only is None or k in only]
    tri = np.concatenate([np.concatenate([t for t, _ in T[k]]) for k in use]) @ R.T
    col = np.concatenate([np.tile(colorsys.hsv_to_rgb((ks.index(k) * .381966) % 1, .45 + .5 * (ks.index(k) % 2), .95 - .3 * (ks.index(k) % 3 == 2)), (sum(len(t) for t, _ in T[k]), 1)) for k in use])
    A = A @ R.T
    lo, hi = A.reshape(-1, 3).min(0), A.reshape(-1, 3).max(0)
    print(w, 'size', np.round(hi - lo, 3), 'yaw', yaw, 'middle', np.round((lo + hi) / 2, 3))
    W, H, sc = 760, 420, 700 / np.linalg.norm((hi - lo)[[0, 2]])
    V = [((-.62, -.28, -.8), 0), ((.62, -.3, .8), 0), ((-1, -.03, 0), 0)]
    ims = [splat(tri, col, v, W, H, sc, (lo + hi) / 2) for v in V]
    os.makedirs(f'{ROOT}/out/survey', exist_ok=True)
    f = f'{ROOT}/out/survey/{w}.png'
    im = np.concatenate(ims, 1)
    open(f + '.ppm', 'wb').write(b'P6 %d %d 255\n' % (im.shape[1], im.shape[0]) + im.tobytes())
    M = j.get('materials', [])
    a = ['magick', f + '.ppm', '-gravity', 'south', '-splice', '0x150', '-gravity', 'northwest', '-font', '/nix/store/w356w7p0nfwg63zdz8i5m1vw4lsd7znl-dejavu-fonts-minimal-2.37/share/fonts/truetype/DejaVuSans.ttf', '-pointsize', '15']
    for i, k in enumerate(ks):
        m = M[k] if k >= 0 else {}
        p = m.get('pbrMetallicRoughness', {})
        bc = [round(v, 2) for v in p.get('baseColorFactor', [1, 1, 1, 1])]
        rgb = tuple(int(255 * v) for v in colorsys.hsv_to_rgb((i * .381966) % 1, .45 + .5 * (i % 2), .95 - .3 * (i % 3 == 2)))
        nm = m.get('name', 'none')
        if i < 32:
            a += ['-fill', 'rgb(%d,%d,%d)' % rgb, '-draw', f'rectangle {10 + 280 * (i // 4 % 8)},{430 + 32 * (i % 4)} {30 + 280 * (i // 4 % 8)},{450 + 32 * (i % 4)}', '-fill', 'black', '-annotate', f'+{34 + 280 * (i // 4 % 8)}+{430 + 32 * (i % 4)}', f'{k} {nm[:22]}'.replace('%', '')]
        B = np.concatenate([t for t, _ in T[k]]).reshape(-1, 3) @ R.T
        print(f"  {k:3d} {nm[:30]:30s} {sum(len(t) for t, _ in T[k]):7d} col {bc} met {p.get('metallicFactor', 1):.2g} rough {p.get('roughnessFactor', 1):.2g} {'TEX ' if 'baseColorTexture' in p else ''}{m.get('alphaMode', '')} parts {len(T[k])} box {np.round((B.min(0) - lo) / (hi - lo), 2)} {np.round((B.max(0) - lo) / (hi - lo), 2)}")
    r = subprocess.run(a + [f], capture_output=True, text=True, env={k: v for k, v in os.environ.items() if k != 'LD_LIBRARY_PATH'})
    r.returncode and print(r.stderr[-400:])
    os.remove(f + '.ppm')

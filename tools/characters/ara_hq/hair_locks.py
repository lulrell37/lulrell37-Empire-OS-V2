# Everyone's hair, as locks (owner, 2026-12-18: "she looks like she bald from her baby hairs to her real hair", "hair goes through her body").
#   CHAR=ara blender.sh -b --python hair_locks.py -- s3_wear s4_hair      spec "hair": {style: updo|long, hairline, part, length, wave, wavelen, baby, rgb}
# A lock is one path over the head with a width. Blender grows real strands round it; to_game.py lays the same locks as hair cards (hair_locks.npz),
# so the game has the hair that was looked at here. Roots start AT the hairline: a row of locks runs along it and along both sides of the part,
# and the skin above it is hair-dark. Runs after the clothes, so hair lies on top of them.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np, time
from mathutils.bvhtree import BVHTree
SRC = ARGV[0] if ARGV else "s3_wear"; DST = ARGV[1] if len(ARGV) > 1 else "s4_hair"
H = dict(style="long", length=.47, part=0.0, wave=.011, wavelen=.085, strands=46000, melanin=1.0, redness=.15, baby=0, hairline=.06, seed=11); H.update(SPEC.get("hair", {}))
load(SRC); T0 = time.time(); random.seed(H["seed"]); rng = np.random.default_rng(H["seed"]); NP = int(H.get("points", 32)); K = NP / 32          # curls need more points along each lock
def say(*a): print(f"HAIR [{time.time()-T0:5.1f}s]", *a)
body = obj("body"); rig = obj("rig")
for m in body.modifiers: m.show_viewport = m.type == 'ARMATURE'
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
P = np.array([(body.matrix_world @ v.co)[:] for v in body.evaluated_get(dg).data.vertices])
grp_ = lambda n: np.array([any(g.group == body.vertex_groups[n].index and g.weight > .5 for g in v.groups) for v in body.data.vertices]) if n in body.vertex_groups else np.zeros(len(P), bool)
scalp, skin, ears = grp_("scalp"), grp_("body"), grp_("ears")
sp = P[scalp]; top = sp[:, 2].max(); cy = sp[:, 1].mean(); low = top - .75
polys = [tuple(p.vertices) for p in body.data.polygons if all(skin[i] for i in p.vertices)]
HEAD = BVHTree.FromPolygons([V(p) for p in P], [f for f in polys if all(P[i, 2] > low for i in f)])
eyes_o = next(o for o in bpy.data.objects if o.name.startswith("eyes")); ez = np.array([(eyes_o.matrix_world @ v.co)[:] for v in eyes_o.evaluated_get(dg).data.vertices]); EYEZ = ez[:, 2].mean(); FRONT = ez[:, 1].min()
# skin and clothes together, for hair that hangs
vs, fs = [V(p) for p in P], [f for f in polys if all(P[i, 2] > low for i in f)]
for o in bpy.data.objects:
    if o.type == 'MESH' and o.name.startswith(("dress", "collar", "shirt", "top", "tee")):
        me = o.evaluated_get(dg).data; b0 = len(vs); vs += [o.matrix_world @ v.co for v in me.vertices]; fs += [tuple(i + b0 for i in p.vertices) for p in me.polygons]
ALL = BVHTree.FromPolygons(vs, fs)
HL0 = EYEZ + H["hairline"]; DROP = H.get("hairline_drop", 6.6); HL = lambda x: HL0 - DROP * np.minimum(np.abs(x), .078) ** 2     # the hairline: rounded, lower at the temples
say("eye", round(EYEZ, 3), "hairline", round(HL0, 3), "scalp group starts", round(sp[np.abs(sp[:, 0]) < .012][:, 2][sp[np.abs(sp[:, 0]) < .012][:, 1] < cy].min(), 3), "top", round(top, 3))
def push(p, off, tree=HEAD, reach=.08):
    loc, n, fi, d = tree.find_nearest(V(p), reach)
    return np.array(loc + n * off) if loc is not None and (V(p) - loc).dot(n) < off else p
front = lambda q: q[..., 1] < cy - .015
hairy = lambda q: np.where(front(q), q[..., 2] > HL(q[..., 0]), True)
# where hair grows: the model's scalp, and everything on the forehead above her hairline (the model's scalp starts too far back)
tri = []
for f in polys:
    inn = all(scalp[i] for i in f); ahead = all(P[i, 1] < cy and not ears[i] and abs(P[i, 0]) < .075 for i in f) and any(P[i, 2] > HL(P[i, 0]) for i in f)
    if inn or ahead: tri += [(f[0], f[k], f[k + 1]) for k in range(1, len(f) - 1)]
A = P[np.array(tri)]; ar = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1)
def roots(n):
    out, tot = [], 0
    while tot < n:
        f = rng.choice(len(A), n * 2, p=ar / ar.sum()); u, v = rng.random((2, n * 2)); k = u + v > 1; u[k] = 1 - u[k]; v[k] = 1 - v[k]
        q = A[f, 0] + (A[f, 1] - A[f, 0]) * u[:, None] + (A[f, 2] - A[f, 0]) * v[:, None]; q = q[hairy(q)]; out.append(q); tot += len(q)
    return np.concatenate(out)[:n]
def spread(n, cand=9000):                                    # evenly spaced: farthest point first
    C = roots(cand); out = [0]; d = ((C - C[0]) ** 2).sum(1)
    for _ in range(n - 1): i = int(d.argmax()); out.append(i); d = np.minimum(d, ((C - C[i]) ** 2).sum(1))
    return C[out]
def on_front(x, z):
    h = HEAD.ray_cast(V((x, cy - .3, z)), V((0, 1, 0)), .5); return np.array(h[0]) if h[0] is not None else None
edge = [p for p in (on_front(x, HL(x) + .0012) for x in np.arange(-.074, .0741, .0055)) if p is not None]
partl = []
for s in np.arange(0, H.get("part_len", .085), .0065):      # both sides of the part, from the hairline back over the top
    a = (s / .1); d = V((0, -math.cos(a * 1.2 + .72), math.sin(a * 1.2 + .72))); c = V((H["part"], cy + .01, top - .085)); h = HEAD.ray_cast(c, d, .3)
    if h[0] is not None and h[0].z > HL0 - .002: partl += [np.array(h[0]) + np.array([sx * .0022, 0, 0]) for sx in (1, -1)]
LOCK = []                                                    # dict(p=path NP x 3, w=width NP, n=strands per lock, kind)
def lock(p, w, kind="scalp", n=0, root=None): LOCK.append(dict(p=np.asarray(p, float), w=np.asarray(w, float) * np.ones(NP), kind=kind, n=n))
def spline(C, n=NP):
    C = np.asarray(C, float); C = np.vstack([2 * C[0] - C[1], C, 2 * C[-1] - C[-2]]); m = len(C) - 3; out = []
    for t in np.linspace(0, m - 1e-6, 200):
        i = int(t); u = t - i; a, b, c, d = C[i:i + 4]; out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    out = np.array(out); L = np.r_[0, np.linalg.norm(np.diff(out, axis=0), axis=1).cumsum()]; return np.stack([np.interp(np.linspace(0, L[-1], n), L, out[:, k]) for k in range(3)], 1)
T = np.linspace(0, 1, NP); smooth = lambda p, k: [p.__setitem__(slice(1, -1), p[1:-1] * .5 + (p[:-2] + p[2:]) * .25) for _ in range(k)] and p
SKC = np.array([0, cy + .01, top - .085])
if H["style"] == "updo":
    BUN = np.array([0, cy + H.get("bun_y", .0), top + H.get("bun_z", .036)]); BR = np.array(H.get("bun_r", (.066, .05, .042))); BASE = np.array([0, cy + .004, top + .004])
    BA = math.radians(H.get("bun_back", 0)); BD = np.array([0, math.sin(BA), math.cos(BA)])     # bun_back: degrees from the top of the head toward the back
    def skull(d):
        h = HEAD.ray_cast(V(SKC), V(d), .25); return np.array(h[0]) if h[0] is not None else SKC + d * .09
    if BA: BASE = skull(BD) + BD * .004; BUN = skull(BD) + BD * H.get("bun_out", .040)
    tilt = lambda p: BUN + (p - BUN) @ np.array([[1, 0, 0], [0, math.cos(BA), -math.sin(BA)], [0, math.sin(BA), math.cos(BA)]])     # the whole bun leans back with the head
    def off_head(p): return np.array([push(a, .004) for a in tilt(p)])
    def up_lock(r):
        sx = 1. if r[0] >= H["part"] else -1.; f = np.clip((cy - .01 - r[1]) / .06, 0, 1); d0 = r - SKC; d0 /= np.linalg.norm(d0)
        tg = BASE + np.array([np.clip(r[0] * .45, -.03, .03), np.clip((r[1] - cy) * .35, -.025, .025), 0]); d2 = tg - SKC; d2 /= np.linalg.norm(d2)
        near_c = math.exp(-(r[0] / .045) ** 2); d1 = d0 * .5 + d2 * .5 + np.array([sx * .42 * f * near_c, 0, 0]); d1 /= np.linalg.norm(d1)      # the front falls to each side of the part, then up and back
        puff = H.get("puff", 1.) * (.009 + .014 * rng.random()) * (.55 + .6 * f); layer = .0018 + .004 * rng.random(); p = []
        for t in T:
            d = d0 * (1 - t) ** 2 + d1 * 2 * t * (1 - t) + d2 * t * t; d /= np.linalg.norm(d); q = skull(d); q = q + d * (.0008 + layer * min(1, t * 6) + puff * math.sin(math.pi * min(1, t * 1.05)) ** .8)
            if t > .84: q = q + (tg + BD * .016 - q) * ((t - .84) / .16) ** 1.3
            p.append(q)
        return smooth(np.array(p), 2)
    for r in spread(330): lock(up_lock(r), .0105 * (1 - .25 * T))
    for r in edge + partl: lock(up_lock(r), .0085 * (1 - .15 * T))
    # the bun: loose coils in two lobes over a dark core, loops that stand off it, ends that stick out
    def coil(c, R, ax, a0, turns, sq=1.0):
        ax = ax / np.linalg.norm(ax); u = np.cross(ax, [0, 0, 1.]); u = u / (np.linalg.norm(u) + 1e-9) if np.linalg.norm(u) > .1 else np.array([1., 0, 0]); v = np.cross(ax, u); a = a0 + turns * 2 * np.pi * T
        return c + (u * np.cos(a)[:, None] * R + v * np.sin(a)[:, None] * R * sq) * (1 + .13 * np.sin(a * 1.7 + a0))[:, None] + ax * (T - .5)[:, None] * .012
    n_c = H.get("coils", 78)
    for i in range(n_c):
        lobe = (1 if i % 2 else -1); c = BUN + np.array([lobe * rng.uniform(.08, .52) * BR[0], rng.normal(0, .24) * BR[1], rng.normal(.05, .26) * BR[2]]); R = rng.uniform(.22, .46) * BR[0]
        p = coil(c, R, np.array([rng.normal(0, .55), rng.choice([-1, 1]) * 1., rng.normal(0, .5)]), rng.uniform(0, 6.28), rng.uniform(.7, 1.25), rng.uniform(.72, 1.0))
        q = (p - BUN) / BR; k = np.maximum(1, np.linalg.norm(q, axis=1))[:, None]; p = BUN + (p - BUN) / k ** .85; p[:, 2] = p[:, 2] if BA else np.maximum(p[:, 2], top - .004)
        lock(off_head(smooth(p, 2)), rng.uniform(.009, .015) * (1 - .45 * T ** 3), "bun", 190)
    for i in range(12):                                       # open loops you can see through at the edge
        an = rng.uniform(-.15, math.pi + .15); c = BUN + np.array([math.cos(an) * BR[0] * .8, rng.normal(-.006, .012), math.sin(an) * BR[2] * .85]); lock(off_head(coil(c, rng.uniform(.016, .034), np.array([rng.normal(0, .35), 1., rng.normal(0, .3)]), rng.uniform(0, 6.28), rng.uniform(.5, .85), rng.uniform(.6, 1))), rng.uniform(.0045, .0085) * (1 - .4 * T), "bun", 110)
    for i in range(24):                                      # short ends that leave the bun and curl round, never straight spikes
        an = rng.uniform(-.25, math.pi + .25); d = np.array([math.cos(an), rng.normal(-.1, .45), math.sin(an) * .9 + .1]); d /= np.linalg.norm(d); L = rng.uniform(.028, .056); s = BUN + d * BR * .6
        side = np.cross(d, [0, 1., 0]) * rng.choice([-1, 1]); C = [s - d * .012, s + d * L * .35 + side * L * .10, s + d * L * .62 + side * L * .42, s + d * L * .58 + side * L * .86, s + d * L * .26 + side * L * 1.1]
        lock(off_head(spline(C)), rng.uniform(.0035, .0075) * (1 - .85 * T ** 1.5), "bun", int(rng.integers(40, 100)))
    nd = H.get("bun_drop", 0)                                # loose pieces that slip out of the bun and hang down the back and sides of the head, waved like the ones at her face
    for i in range(nd):                                      # uneven on purpose: own length, own loose S-curve, most of them thin
        ax = ((i + .5) / nd * 2 - 1) * 1.45 + rng.normal(0, .12); ln = rng.choice([.10, .15, .20, .26]) * rng.uniform(.85, 1.1); wv = rng.uniform(.006, .016) * rng.choice([-1, 1]); ph = rng.uniform(0, 6.28); cyc = rng.uniform(.9, 1.5)
        s0 = BUN + np.array([math.sin(ax) * BR[0] * .35, math.cos(ax) * BR[1] * .25, -BR[2] * rng.uniform(.1, .4)]); e0 = BUN + np.array([math.sin(ax) * BR[0] * .80, math.cos(ax) * BR[1] * .62, -BR[2] * rng.uniform(.55, .8)]); xo = math.sin(ax) * rng.uniform(.058, .084); yb = cy + .028 + .052 * math.cos(ax); C = [s0, e0]
        for t in np.linspace(.16, 1, 7): C.append([e0[0] + (xo - e0[0]) * min(1, t * 1.3) + wv * math.sin(ph + t * cyc * 6.28) * (.35 + t), e0[1] + (yb - e0[1]) * min(1, t * 1.3) + wv * .6 * math.cos(ph + t * cyc * 6.28), e0[2] - ln * t])
        big = i % 3 == 0; p = spline(C); p = np.array([push(a, .003 if k < 16 else .006, ALL) for k, a in enumerate(p)])
        lock(smooth(p, 3), (rng.uniform(.0050, .0068) if big else rng.uniform(.0018, .0034)) * (1 - .55 * np.clip(T - .5, 0, 1) / .5), "hang", int(300 if big else 90))
    # strands framing the face: out of the front by the part, down past the temple in front of the ear, waving to the collar
    q = P[skin & ~ears & (np.abs(P[:, 2] - EYEZ) < .012) & (P[:, 1] < cy + .0)]; FW = np.abs(q[:, 0]).max(); say("face half width", round(FW, 3))
    for sx in (1, -1):
        for j, (x0, ln, w, out_, n_) in enumerate(((.030, .215, .0070, .005, 150), (.044, .20, .0062, .009, 120), (.052, .165, .0055, .006, 70), (.036, .225, .003, .019, 34), (.056, .12, .0028, .011, 26), (.048, .235, .002, .024, 20))):
            x0 += rng.normal(0, .002); r = on_front(sx * x0, HL(x0) + .004); r = r if r is not None else np.array([sx * x0, cy - .06, HL0]); wv = (1 if j % 2 else -1) * rng.uniform(.011, .017); y1 = FRONT + .030 + .006 * (j % 3)
            X = lambda o: sx * (FW + out_ + o)
            C = [r, r + np.array([sx * .012, -.004, .004]), [sx * (FW - .004 + out_ * .5), y1 - .006, HL0 - .034], [X(.0), y1, EYEZ - .02], [X(.006 + wv), y1 + .002, EYEZ - .02 - ln * .3], [X(-.004 - wv * .6), y1 - .004, EYEZ - .02 - ln * .6], [X(.004 + wv * .9), y1 + .002, EYEZ - .02 - ln * .85], [X(-.006), y1 - .002, EYEZ - .02 - ln]]
            p = spline(C); p = np.array([push(a, .0025 if k < 8 else .006, ALL) for k, a in enumerate(p)]); lock(smooth(p, 2), w * np.minimum(1, .6 + T * 2) * (1 - .8 * np.clip(T - .45, 0, 1) / .55), "hang", int(n_ * 3.6))       # dense enough to read as a lock, not as separate wires
        for j in range(3):                                   # a few short ones at the nape
            nb = sp[(sp[:, 1] > cy + .03) & (sp[:, 0] * sx > .012)]; r = nb[np.argsort(nb[:, 2])[rng.integers(0, 12)]]; L = rng.uniform(.03, .06); C = [r, r + [sx * .004, .006, -.3 * L], r + [sx * .010, .008, -.7 * L], r + [sx * .006, .004, -L]]
            lock(np.array([push(a, .002, ALL) for a in spline(C)]), .003 * (1 - .8 * T), "hang", 24)
else:
    STEP = H["length"] / (NP - 1); LIFT = H.get("lift", 1.0)
    def down_lock(r, ln=1.0, tight=0.0):
        p = np.array(r); sx = 1. if p[0] >= H["part"] else -1.; lift = (.0035 + .0075 * rng.random()) * LIFT * (1 - tight * .5); d = np.array([sx * 1., .25 + .5 * max(0, (p[1] - cy) / .08), .05]); back = p[1] > cy + .01 or rng.random() < H.get("behind", .3); bk = 2. if back and "behind" in H and p[1] < cy + .03 else 1.; pts = [p.copy()]; N = 60; st = H["length"] * ln / N; s = 0
        for k in range(N):
            s += st; g = min(1, s / .09); want = np.array([sx * .55 * (1 - g), (.3 * bk if back else .10) * (1 - g) + (.45 * bk if back else -.5) * (1 if .14 < s < .27 else 0), -1.]); want /= np.linalg.norm(want); d = d * .78 + want * .22; d /= np.linalg.norm(d)
            q = push(p + d * st, H.get("crown", 0) * math.sin(math.pi * min(1, s / .13)) ** .7 + lift * min(1, (k + 1) / 5) + (.008 if s > .2 else 0), HEAD if s < .1 else ALL)
            if H.get("crown") and s < .24:                      # lifted at the roots, never flying off the head
                loc, nn, fi, dd = HEAD.find_nearest(V(q), .3); cap = .022
                if loc is not None and dd > cap: q = np.array(loc) + (q - np.array(loc)) * (cap / dd)
            if q[2] < HL0 - .004 and q[2] > EYEZ - .13 and q[1] < cy - .005: q[0] = sx * max(abs(q[0]), .073 - .012 * max(0, (EYEZ - .06 - q[2]) / .07))      # the face stays clear
            if q[2] < EYEZ - .12:
                o_ = abs(q[0]) - (.112 + .02 * lift / .013)
                if o_ > 0: q[0] -= sx * o_ * .4
                if H.get("behind"): q[0] = sx * min(abs(q[0]), .150)      # down her back and front, never out along the shoulders
                q = push(q, lift + .009, ALL)                # over the clothes, never in them
            dd = q - p; d = dd / (np.linalg.norm(dd) + 1e-9); p = q; pts.append(p.copy())
        p = np.array(pts); L = np.r_[0, np.linalg.norm(np.diff(p, axis=0), axis=1).cumsum()]; u = np.linspace(0, 1, NP) ** 1.25 * L[-1]; p = np.stack([np.interp(u, L, p[:, k]) for k in range(3)], 1); p = smooth(p, 3)
        a = u / H["wavelen"] * 2 * np.pi + rng.normal(0, .5) + sx * .6; am = H["wave"] * np.clip((u - H.get("curl_from", .10)) / .12, 0, 1) * rng.uniform(.75, 1.2); p[:, 0] += np.sin(a) * am; p[:, 1] += np.cos(a) * am * .7
        return np.array([push(q, .004 if k < 10 * K else .011, HEAD if k < 10 * K else ALL) if k else q for k, q in enumerate(p)])
    for r in spread(430): lock(down_lock(r, rng.uniform(.86, 1)), .0105 * (1 - .55 * np.clip(T - .7, 0, 1) / .3))
    for r in edge + partl: lock(down_lock(r, rng.uniform(.8, .96), 1.), .0085 * (1 - .55 * np.clip(T - .7, 0, 1) / .3))
if H["style"] != "updo": LOCK = [l for l in LOCK if not ((np.abs(l["p"][:, 0]) < .058) & (l["p"][:, 1] < cy - .01) & (l["p"][:, 2] < EYEZ - .06) & (l["p"][:, 2] > EYEZ - .26)).any()]      # none across her face or throat
if H.get("crown"): LOCK = [l for l in LOCK if np.abs(l["p"][:, 0]).max() < .185 and l["p"][:, 2].max() < top + .024 and l["p"][-1, 2] < EYEZ - H["length"] * .45]      # and none caught on a shoulder or flying off the top
say("locks", len(LOCK), {k: sum(l["kind"] == k for l in LOCK) for k in ("scalp", "bun", "hang")})
# ---- strands
S_, CNT, RAD = [], [], []
def emit(X, r0=.00006, r1=.000022):
    for x in X: S_.append(x.reshape(-1)); CNT.append(len(x)); RAD.append(np.linspace(r0, r1, len(x)))
G = [l for l in LOCK if l["kind"] == "scalp"]; GP = np.stack([l["p"] for l in G]); N = int(H["strands"]); R = np.concatenate([roots(N - 6000), np.concatenate([np.array(edge + partl)[rng.integers(0, len(edge + partl), 6000)] + rng.normal(0, .0022, (6000, 3))])])
R = np.array([np.array(HEAD.find_nearest(V(q))[0]) for q in R]); R = R[hairy(R + [0, 0, .0006])]; N = len(R); D = np.empty(N, int); side = np.where(R[:, 0] >= H["part"], 1, -1); gs = np.where(GP[:, 0, 0] >= H["part"], 1, -1)
for i in range(0, N, 2000): D[i:i + 2000] = (((R[i:i + 2000, None] - GP[None, :, 0]) ** 2).sum(-1) + (side[i:i + 2000, None] != gs[None]) * 9.).argmin(1)
t = T[None, :, None]; pos = GP[D] + (R - GP[D, 0])[:, None] * (1 - H.get("clump", .55) * np.minimum(1, t * 1.4)); pos += rng.normal(0, .0026, (N, 1, 3)) * np.minimum(1, t * 3) + rng.normal(0, .0009, (N, NP, 3)) * t * .5
if H["style"] != "updo": pos[:, :, :2] += rng.normal(0, .006, (N, 1, 2)) * np.clip(t - .75, 0, 1) * 4
if H["style"] != "updo": ok = ~((np.abs(pos[:, :, 0]) < .055) & (pos[:, :, 1] < cy - .01) & (pos[:, :, 2] < EYEZ - .06) & (pos[:, :, 2] > EYEZ - .26)).any(1); pos = pos[ok]; N = len(pos)
for i in range(N):
    for k in range(1, NP, 2 if i % 2 else 3): pos[i, k] = push(pos[i, k], .0012, HEAD if k < 12 * K or H["style"] == "updo" else ALL)
pos[:, 1:-1] = pos[:, 1:-1] * .5 + (pos[:, :-2] + pos[:, 2:]) * .25; emit(pos)
for l in LOCK:                                               # bun and hanging locks: strands in a flat bundle that twists a little
    if not l["n"]: continue
    p = l["p"]; tan = np.gradient(p, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-9; rad = p - (BUN if l["kind"] == "bun" else np.array([0, cy, 0]) * [1, 1, 0] + p * [0, 0, 1]); sd = np.cross(tan, rad); sd /= np.linalg.norm(sd, axis=1, keepdims=True) + 1e-9; nr = np.cross(sd, tan)
    a, b = rng.normal(0, .45, l["n"]), rng.normal(0, .2, l["n"]); X = p[None] + (sd[None] * a[:, None, None] + nr[None] * b[:, None, None]) * l["w"][None, :, None] + rng.normal(0, .0005, (l["n"], NP, 3)).cumsum(1) * .35
    if l["kind"] == "hang":                                 # loose hair: every strand finds its own way and ends where it likes, so a lock is never a rope
        n_ = l["n"]; k_ = rng.uniform(1.5, 5, (n_, 1, 3)); f_ = rng.uniform(0, 6.28, (n_, 1, 3)); X += np.sin(T[None, :, None] * k_ + f_) * rng.normal(0, .0034, (n_, 1, 3)) * np.clip(T[None, :, None] - .12, 0, 1); e_ = rng.uniform(.62, 1, n_) ** .6
        X = np.stack([np.stack([np.interp(T * q, T, x[:, c]) for c in range(3)], 1) for x, q in zip(X, e_)])
    emit(X, .00006, .00002)
if H["baby"]:                                                # laid baby hairs: they grow out of the hairline itself
    for x0, L in ((.014, .028), (.034, .032), (.054, .026)):
        for sx in (1, -1):
            for n in range(130):
                ox, oz, k_ = rng.normal(0, .0045), rng.normal(0, .0016), rng.uniform(.82, 1.08); u = np.linspace(0, 1, 16); an = u * 2.75; x = sx * (x0 + ox * (1 - .8 * u) + L * k_ * .5 * (1 - np.cos(an))); z = HL(x0) + .004 + oz * (1 - .6 * u) - L * k_ * .62 * np.sin(an) * (1 - .1 * u) - .004 * u; p = []
                for a, b in zip(x, z): h = HEAD.ray_cast(V((a, cy - .3, b)), V((0, 1, 0)), .4); p.append(np.array(h[0] + h[1] * .0007) if h[0] is not None else np.array([a, cy - .08, b]))
                emit(np.array(p)[None], .000055, .000012)
fr = []                                                       # the hairline itself: fine short hairs, thinning out onto the forehead, lying back the way the hair goes
for n in range(H.get("fringe", 2600)):
    x = rng.uniform(-.076, .076); r = on_front(x, HL(x) - abs(rng.normal(0, .0016)) + .001)
    if r is None: continue
    g = GP[((GP[:, 0] - r) ** 2).sum(1).argmin()]; d = g[4] - g[0]; d /= np.linalg.norm(d) + 1e-9; L = rng.uniform(.006, .018); d = d + rng.normal(0, .18, 3); p = np.array([push(r + d * L * u, .0003 + .0012 * u) for u in np.linspace(0, 1, 8)]); emit(p[None], .00004, .000012); fr.append(p)
say("strands", len(S_))
hd = bpy.data.hair_curves.new("hair"); hd.add_curves(CNT); hd.attributes["position"].data.foreach_set("vector", np.concatenate(S_).astype(np.float32))
if "radius" not in hd.attributes: hd.attributes.new("radius", 'FLOAT', 'POINT')
hd.attributes["radius"].data.foreach_set("value", np.concatenate(RAD).astype(np.float32)); hair = bpy.data.objects.new("hair", hd); link(hair)
m = bpy.data.materials.new("hair"); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes["Principled BSDF"]); hb = nt.nodes.new("ShaderNodeBsdfHairPrincipled"); hb.parametrization = 'MELANIN'
for k, v in {"Melanin": H["melanin"], "Melanin Redness": H["redness"], "IOR": H.get("ior", 1.36), "Roughness": .26, "Radial Roughness": .4, "Random Roughness": .15, "Random Color": .06}.items(): hb.inputs[k].default_value = v
if H.get("color"):                                           # dyed: her own colour, darker for the first few centimetres
    hb.parametrization = 'COLOR'; hi = nt.nodes.new("ShaderNodeHairInfo"); rp = nt.nodes.new("ShaderNodeValToRGB"); rp.color_ramp.elements[0].color = (*H.get("root", H["color"]), 1); rp.color_ramp.elements[0].position = .02; rp.color_ramp.elements[1].color = (*H["color"], 1); rp.color_ramp.elements[1].position = H.get("root_to", .17); nt.links.new(hi.outputs["Intercept"], rp.inputs[0]); nt.links.new(rp.outputs[0], hb.inputs["Color"])
nt.links.new(hb.outputs[0], nt.nodes["Material Output"].inputs["Surface"]); hd.materials.append(m)
if H["style"] == "updo":                                     # the dark inside of the bun: nothing shows through it
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=tuple(BUN - [0, 0, .006])); c = bpy.context.object; c.name = "haircore"; c.scale = tuple(BR * [.46, .46, .5]); act(c); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); smooth_shade(c); c.data.materials.append(principled("haircore", (.006, .004, .003), rough=.95, **{"Specular IOR Level": .05}))
# the skin under the hair is hair-dark right down to the hairline, so no bare strip shows
at = body.data.attributes.get("scalp_dark") or body.data.attributes.new("scalp_dark", 'FLOAT', 'POINT'); grow = np.zeros(len(P))
for i in np.flatnonzero(skin & (P[:, 2] > EYEZ - .12)):
    p = P[i]
    if p[1] < cy - .015 and not ears[i] and abs(p[0]) < .08: grow[i] = np.clip((p[2] - HL(p[0])) / .008 + .25, 0, 1)
    elif scalp[i]: grow[i] = 1
at.data.foreach_set("value", grow.astype(np.float32)); done = set()
for mat in body.data.materials:
    for n in mat.node_tree.nodes:
        if n.type != 'GROUP' or n.node_tree.name in done: continue
        g = n.node_tree; done.add(g.name); pb = next((x for x in g.nodes if x.type == 'BSDF_PRINCIPLED'), None); l = next((l for l in g.links if pb and l.to_socket == pb.inputs["Base Color"]), None)
        if not l: continue
        an = g.nodes.new("ShaderNodeAttribute"); an.attribute_name = "scalp_dark"; mx = g.nodes.new("ShaderNodeMixRGB"); src = l.from_socket; mx.inputs["Color2"].default_value = (*[c * .8 for c in H.get("rgb", (.012, .0085, .007))], 1)
        g.links.new(an.outputs["Fac"], mx.inputs["Fac"]); g.links.new(src, mx.inputs["Color1"]); g.links.new(mx.outputs["Color"], pb.inputs["Base Color"])
cen = np.array(BUN if H["style"] == "updo" else [0, 0, 0]); baby = [np.array(s).reshape(-1, 3) for s, c in zip(S_, CNT) if c == 16]
np.savez_compressed(os.path.join(WORK, "hair_locks.npz"), p=np.stack([l["p"] for l in LOCK]), w=np.stack([l["w"] for l in LOCK]), kind=np.array([("scalp", "bun", "hang").index(l["kind"]) for l in LOCK]), bun=cen, cy=cy, top=top, eyez=EYEZ, hl0=HL0, drop=DROP, follow=H.get("follow", .3 if H["style"] == "updo" else .95),
                    baby=np.stack(baby) if baby else np.zeros((0, 16, 3)), fringe=np.stack(fr[::3]) if fr else np.zeros((0, 8, 3)))
for m in body.modifiers: m.show_viewport = True
save(DST); say("done")

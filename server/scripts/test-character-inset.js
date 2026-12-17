// Worker #475: the "skin under clothes" inset (tools/characters/fix_rig.py step 3) no longer cuts a notch into the body at a
// garment's open edge (Mr. Burrus's side view, 2026-12-17: a dent at Resident 2's shorts waistband). A flat 8 mm push stopped dead at
// the edge; now it fades to 0 there (inset_taper.py maths, skin_inset.py in Blender, retaper.js / retaper.py for built GLBs).
// Runs without Blender: the maths through python3, the GLB patcher in node, and the wiring by reading the sources.
// With BLENDER=<blender> and RETAPER_RAW=<dir of raw build_character.py output> it also proves a real body (see the end).
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..', '..'), T = path.join(root, 'tools', 'characters');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
const read = (f) => fs.readFileSync(path.join(T, f), 'utf8');

// 1) the maths, in plain python3 (no Blender)
const py = spawnSync('python3', ['-B', '-c', `
import sys, json; sys.path.insert(0, ${JSON.stringify(T)})
from inset_taper import *
out = {}
out["uncovered"] = inset_amount(False, 0.5)
out["middle"] = inset_amount(True, 0.5)
out["no_edges"] = [inset_amount(True, None), inset_amount(True, float("nan"))]
out["at_edge"] = inset_amount(True, 0.0); out["negative"] = inset_amount(True, -0.01)
out["near"] = inset_amount(True, 0.006)
xs = [i / 1000 for i in range(0, 60)]; a = [inset_amount(True, x) for x in xs]
out["step"] = max(abs(a[i + 1] - a[i]) for i in range(len(a) - 1))
out["mono"] = all(a[i] <= a[i + 1] for i in range(len(a) - 1))
ts = [i / 200 for i in range(201)]
out["dip"] = max(border_cap(t) * (1 - t) for t in ts)
out["cap_far"] = border_cap(0.0); out["cap_near_bare"] = border_cap(0.99); out["cap_max"] = max(border_cap(t) for t in ts)
out["cap_bad"] = [border_cap(None), border_cap(float("nan")), border_cap(-3), border_cap(7)]
out["cap_mono"] = all(border_cap(ts[i]) <= border_cap(ts[i + 1]) for i in range(len(ts) - 1))
print(json.dumps(out))`], { encoding: 'utf8' });
ok(py.status === 0, 'inset_taper.py runs in plain python3' + (py.status ? ': ' + py.stderr.slice(-300) : ''));
if (py.status === 0) {
  const r = JSON.parse(py.stdout.trim().split('\n').pop());
  ok(r.uncovered === 0, 'bare skin (no garment over it) is never moved');
  ok(Math.abs(r.middle - 0.008) < 1e-9, "a garment's middle still gets the full 8 mm (the knees / hips / elbows fix stays)");
  ok(r.no_edges.every((x) => Math.abs(x - 0.008) < 1e-9), 'a closed garment (no open edge, or a bad distance): full 8 mm');
  ok(r.at_edge === 0 && r.negative === 0, "at a garment's open edge: 0, and a bad negative distance is treated as 0");
  ok(r.near > 0 && r.near < 0.004, 'a few mm from an open edge: only part of the inset (' + (r.near * 1000).toFixed(2) + ' mm)');
  ok(r.step < 0.0007 && r.mono, 'the open-edge fade is smooth (' + (r.step * 1000).toFixed(2) + ' mm per mm) and only grows inward');
  ok(r.dip <= 0.0025 + 1e-9, 'skin where it goes under a garment: at most ' + (r.dip * 1000).toFixed(2) + ' mm deep, wherever the cover ends along the edge (was up to 8)');
  ok(Math.abs(r.cap_far - 0.0025) < 1e-9, 'cover ending right at the covered spot: that spot sinks only 2.5 mm');
  ok(Math.abs(r.cap_near_bare - 0.008) < 1e-9 && r.cap_max <= 0.008 + 1e-12, 'cover reaching almost to the bare spot: the full 8 mm, never more');
  ok(r.cap_bad.every((x) => x >= 0.0025 - 1e-9 && x <= 0.008 + 1e-9), 'a missing / NaN / out-of-range border position stays in 2.5-8 mm');
  ok(r.cap_mono, 'the further the cover reaches, the deeper the spot may sink');
}

// 2) the wiring
const fix = read('fix_rig.py'), si = read('skin_inset.py');
ok(!/nrm \* 0\.008/.test(fix), 'fix_rig.py no longer pushes a flat 8 mm');
ok(/import skin_inset/.test(fix) && /skin_inset\.sink_skin\(body, skin_inset\.garments\(bpy\.data\.objects, body\)\)/.test(fix), 'fix_rig.py step 3 uses skin_inset.sink_skin');
ok(/from inset_taper import inset_amount, border_cap/.test(si) && /inset_amount\(True, dist\[i\]\)/.test(si), 'skin_inset.py takes its amounts from inset_taper');
ok(/remove_doubles/.test(si) && /link_faces\) != 1/.test(si), "open edges found on the welded garment (UV seams aren't edges)");
ok(/def weld/.test(si) && /v\.co = mi @ \(world\[r\] - nrms\[r\] \* amt\[r\]\)/.test(si), 'every copy of a seam point moves with ONE normal and amount (seams stay closed)');
ok(/if not hit\(world\[v\]\.lerp\(world\[u\], j \/ k\)/.test(si), 'where the cover really ends along each edge to bare skin is measured with rays, not guessed');
ok(/min\(amt\[i\], /.test(si), 'smoothing passes only lower a spot, never sink deeper');
const drapedFix = (fix.match(/# 2b\)[\s\S]*?any\(k in o\.name\.lower\(\) for k in (\([^)]*\))/) || [])[1];
const drapedSi = (si.match(/DRAPED = (\([^)]*\))/) || [])[1];
ok(drapedFix && drapedFix === drapedSi, 'skirts / dresses / coats: the same list in fix_rig step 2b and skin_inset (' + drapedSi + ')');
ok(/if under_draped\[i\]: amt\.append\(INSET\)/.test(si), 'skin under a skirt / dress / coat hem keeps the full 8 mm (their hems do not follow the thighs)');
ok(/LEG_GROUPS = \('thigh', 'calf'\)/.test(si) && /draped\[h\[2\]\] and legw\[i\] >= 0\.5/.test(si),
  'only over the legs: a dress neckline or a coat cuff still fades (no notch there)');
ok(/if not leg: return \[1\.0\] \* S/.test(si), 'a rig with no thigh / calf bones keeps the full 8 mm under drapes (no skirt poke-through)');
ok(/a = min\(border_cap\(border\.get\(\(i, j\), 0\.5\)\) for j in adj\[i\] if not covered\[j\]\)/.test(si), 'a spot beside bare skin is capped by the measured border (visible dip <= 2.5 mm)');
ok(/SKIP = \('hair', 'eye', 'glass', 'optical', 'brow', 'lash'\)/.test(si), 'hair / eyes / glasses / brows / lashes still never count as cover');

// 3) the GLB patcher (pure part)
const { applyMap } = require(path.join(T, 'retaper.js'));
const map = { verts: [[0, 0, 0, 0, 0, -0.004, 0, 0, 1, 0, 0, 1], [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0]] };
let r = applyMap(new Float32Array([0, 0, 0, 1, 0, 0]), new Float32Array([0, 0, 1, 0, 1, 0]), map);
ok(Math.abs(r.pos[2] + 0.004) < 1e-7 && r.pos[3] === 1 && r.moved === 1, 'patcher moves exactly the mapped vertex');
r = applyMap(new Float32Array([0, 0, 0]), new Float32Array([1, 0, 0]), map);
ok(r.nrm[0] === 1 && r.nrm[2] === 0, "a split (hard-edge) normal that isn't the smooth one is left alone");
let threw = false; try { applyMap(new Float32Array([5, 5, 5]), null, map); } catch (e) { threw = /not in the map/.test(e.message); }
ok(threw, 'a body that is not the same build is refused (nothing written)');
r = applyMap(new Float32Array([0, 0, 0, 5, 5, 5]), null, map, 3e-5, new Set([0]));
ok(r.pos[3] === 5, 'an unused vertex (feet hidden by transplant_shoes.js) is left where it is');
threw = false; try { applyMap(new Float32Array([0, 0, 0, 5, 5, 5]), null, map, 3e-5, new Set([0, 1])); } catch (e) { threw = true; }
ok(threw, '...but a USED vertex with no match still refuses');
const rt = read('retaper.js'), rp = read('retaper.py');
ok(/skinInset: 'tapered-475'/.test(rt) && /already retapered/.test(rt), 'a GLB is never retapered twice (marked, and the run skips it)');
ok(/RETAPER REFUSED/.test(rp) && /abs\(d - INSET\) < 0\.0003/.test(rp), 'retaper.py only undoes the exact old 8 mm push');

// 4) optional: a real body (needs Blender + MPFB raw builds; the worker ran it on all ten)
if (process.env.BLENDER && process.env.RETAPER_RAW) {
  const raw = path.join(process.env.RETAPER_RAW, 'resident2.glb'), out = path.join(os.tmpdir(), 'inset-test-resident2.glb');
  const b = spawnSync(process.env.BLENDER, ['-b', '--python', path.join(T, 'fix_rig.py'), '--', raw, out], { encoding: 'utf8' });
  const m = (b.stdout || '').match(/goes under a garment ([\d.]+) mm \(flat 8 mm inset: ([\d.]+)\)/);
  ok(m && Number(m[1]) <= 2.5 && Number(m[2]) > 6, 'Resident 2 rebuilt: skin depth at the garment edges ' + (m ? m[1] + ' mm (flat: ' + m[2] + ')' : 'not reported'));
} else console.log('skip  real-body check (set BLENDER and RETAPER_RAW to run it)');

console.log(fail ? `\n${fail} FAILED` : '\nall passed');
process.exit(fail ? 1 : 0);

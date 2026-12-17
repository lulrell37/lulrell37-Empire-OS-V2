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
out["uncovered"] = inset_amount(False, 0.5, 0.01)
out["middle"] = inset_amount(True, 0.5, 0.01)
out["no_edges"] = inset_amount(True, None, 0.01)
out["at_edge"] = inset_amount(True, 0.0, 0.01)
out["negative"] = inset_amount(True, -0.01, 0.01)
out["near"] = inset_amount(True, 0.006, 0.006)
out["margin_fine"] = margin_for(0.003); out["margin_coarse"] = margin_for(0.02); out["margin_huge"] = margin_for(0.3)
out["margin_bad"] = [margin_for(None), margin_for(float("nan")), margin_for(-1)]
# no hard step: along a line into the garment, neighbouring samples 1 mm apart never differ by more than ~0.7 mm
for L in (0.003, 0.006, 0.02, 0.04, 0.08):
    xs = [i / 1000 for i in range(0, 120)]
    a = [inset_amount(True, x, L) for x in xs]
    out["step_%g" % L] = max(abs(a[i + 1] - a[i]) for i in range(len(a) - 1))
    # the skin where a body edge of length L goes under the hem (hem at fraction t of it): never deeper than ~2 mm
    out["dip_%g" % L] = max(inset_amount(True, t * L, L) * (1 - t) for t in [i / 100 for i in range(101)])
out["mono"] = all(inset_amount(True, i / 1000, 0.02) <= inset_amount(True, (i + 1) / 1000, 0.02) for i in range(100))
print(json.dumps(out))`], { encoding: 'utf8' });
ok(py.status === 0, 'inset_taper.py runs in plain python3' + (py.status ? ': ' + py.stderr.slice(-300) : ''));
if (py.status === 0) {
  const r = JSON.parse(py.stdout.trim().split('\n').pop());
  ok(r.uncovered === 0, 'bare skin (no garment over it) is never moved');
  ok(Math.abs(r.middle - 0.008) < 1e-9, "a garment's middle still gets the full 8 mm (the knees / hips / elbows fix stays)");
  ok(Math.abs(r.no_edges - 0.008) < 1e-9, 'a closed garment with no open edge: full 8 mm');
  ok(r.at_edge === 0 && r.negative === 0, 'right at an open edge: 0 (no notch), and a bad negative distance is treated as 0');
  ok(r.near > 0 && r.near < 0.004, 'a few mm inside the hem: only part of the inset (' + (r.near * 1000).toFixed(2) + ' mm)');
  ok(Math.abs(r.margin_fine - 0.018) < 1e-9, 'fade is 18 mm where the body mesh is fine');
  ok(Math.abs(r.margin_coarse - 0.04) < 1e-9, 'fade is two body edges long where the mesh is coarse (a 2 cm edge -> 4 cm)');
  ok(Math.abs(r.margin_huge - 0.05) < 1e-9, 'fade never longer than 5 cm');
  ok(r.margin_bad.every((m) => Math.abs(m - 0.018) < 1e-9), 'a missing / NaN / negative edge length falls back to 18 mm');
  for (const L of [0.003, 0.006, 0.02, 0.04, 0.08]) ok(r['step_' + L] < 0.0007, `fade has no hard step (edges ${L * 1000} mm: ${(r['step_' + L] * 1000).toFixed(2)} mm per mm)`);
  for (const L of [0.003, 0.006, 0.02, 0.04]) ok(r['dip_' + L] < 0.0022, `skin at a hem crossing a ${L * 1000} mm body edge: ${(r['dip_' + L] * 1000).toFixed(2)} mm deep (was up to 8)`);
  ok(r.mono, 'the sink only grows going further under the garment');
}

// 2) the wiring
const fix = read('fix_rig.py'), si = read('skin_inset.py');
ok(!/nrm \* 0\.008/.test(fix), 'fix_rig.py no longer pushes a flat 8 mm');
ok(/import skin_inset/.test(fix) && /skin_inset\.sink_skin\(body, skin_inset\.garments\(bpy\.data\.objects, body\)\)/.test(fix), 'fix_rig.py step 3 uses skin_inset.sink_skin');
ok(/from inset_taper import inset_amount/.test(si) && /inset_amount\(covered\[i\]/.test(si), 'skin_inset.py takes its amounts from inset_taper');
ok(/remove_doubles/.test(si) && /link_faces\) != 1/.test(si), "open edges found on the welded garment (UV seams aren't edges)");
ok(/def weld/.test(si) && /v\.co = mi @ \(world\[r\] - nrms\[r\] \* amt\[r\]\)/.test(si), 'every copy of a seam point moves with ONE normal and amount (seams stay closed)');
ok(/ring_distance\(S, edges, covered, MARGIN_MAX, seed\)/.test(si), 'fades out wherever a covered patch meets bare skin, not only at a garment edge');
ok(/min\(amt\[i\], /.test(si), 'smoothing passes only lower a spot, never sink deeper');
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
  ok(m && Number(m[1]) < 2.5 && Number(m[2]) > 6, 'Resident 2 rebuilt: skin depth at the garment edges ' + (m ? m[1] + ' mm (flat: ' + m[2] + ')' : 'not reported'));
} else console.log('skip  real-body check (set BLENDER and RETAPER_RAW to run it)');

console.log(fail ? `\n${fail} FAILED` : '\nall passed');
process.exit(fail ? 1 : 0);

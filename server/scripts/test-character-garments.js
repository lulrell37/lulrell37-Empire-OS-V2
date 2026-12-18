// Garment edits in tools/characters/build_character.py (worker #470 keep / bodyKeep / skinTop, worker #474 tuck / bodyHide) and
// A.R.A.'s spec. Blender isn't on the server, so this checks the spec's numbers and the builder's source for the mistakes that
// bit while building her (renders: worker #474's report).  node server/scripts/test-character-garments.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const SPEC = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/characters/characters.json'), 'utf8'));
const PY = fs.readFileSync(path.join(ROOT, 'tools/characters/build_character.py'), 'utf8');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const frac = (x) => typeof x === 'number' && x >= -1 && x <= 1.01;
const pair = (a) => Array.isArray(a) && a.length === 2 && frac(a[0]) && frac(a[1]) && a[0] < a[1];

// every character's garment edits are well formed (a reversed band silently keeps or hides nothing)
for (const [id, s] of Object.entries(SPEC)) {
  for (const c of s.clothes || []) {
    const n = `${id}/${c.name}`;
    if ('keep' in c) ok(pair(c.keep), `${n}: keep is [lo, hi] with lo < hi`);
    if ('bodyKeep' in c) ok(pair(c.bodyKeep), `${n}: bodyKeep is [lo, hi] with lo < hi`);
    if ('tuck' in c) ok(Array.isArray(c.tuck) && c.tuck.length === 3 && frac(c.tuck[0]) && frac(c.tuck[1]) && c.tuck[0] < c.tuck[1]
      && Math.abs(c.tuck[2]) <= 0.02, `${n}: tuck is [full, free, gap] with full < free and a gap under 2 cm`);
    if ('bodyHide' in c) {
      const b = c.bodyHide;
      ok(Array.isArray(b) && b.length >= 2 && b.length <= 4 && pair(b.slice(0, 2)), `${n}: bodyHide band [lo, hi] with lo < hi`);
      ok(b[2] === undefined || (b[2] >= 0.01 && b[2] <= 0.15), `${n}: bodyHide keeps 1-15 cm of skin above the hem`);
      ok(b[3] === undefined || (b[3] >= 0 && b[3] <= 0.03), `${n}: bodyHide sink is at most 3 cm`);
    }
  }
}

// A.R.A. matches his 2026-12-17 photo: collared button-up tucked into a black mini skirt, platform heels, glasses, dark updo
const a = SPEC.ara, names = a.clothes.map((c) => c.name);
ok(a.photo === 'photo-1797476363883-y7ev.jpg', 'ara: spec is from his 2026-12-17 reference photo');
ok(names.includes('elvs_male_shirt_untucked_bd1'), 'ara: collared button-up shirt');
const shirt = a.clothes.find((c) => c.name === 'elvs_male_shirt_untucked_bd1');
const skirt = a.clothes.find((c) => /skirt/.test(c.name));
ok(shirt && shirt.tuck && shirt.keep, 'ara: shirt cut and tucked (no frill over the skirt)');
ok(shirt && shirt.bodyKeepX, 'ara: arm skin kept under the sleeves (relaxed stand fits the arm joints on it)');
ok(skirt && skirt.bodyHide, 'ara: skin under the tight skirt hidden above the hem (no poke-through when posed)');
ok(shirt && skirt && shirt.tuck[0] >= 0.6, 'ara: shirt fully tucked from the skirt top down (skirt top ~0.60 of her height)');
ok(names.some((n) => /platform/.test(n)), 'ara: platform heels');
ok(names.some((n) => /glasses/.test(n)), 'ara: glasses');
ok(/bun|updo/.test(a.hair), 'ara: updo');
ok(a.clothes.every((c) => !c.skinTop), 'ara: no skin-coloured shoe upper (read as a tan boot at game distance)');
const t = a.targets;
ok(t['buttocks/buttocks-volume-incr'] > 0.5 && t['hip/hip-scale-depth-incr'] > 0, 'ara: rounded seat from volume and depth');
ok(t['hip/hip-scale-horiz-incr'] <= 0.6, 'ara: hips not a width-only stretch (the slim-thick lesson)');
ok(t['torso/measure-waist-circ-decr'] > 0, 'ara: small waist');

// builder source: the slow and wrong patterns found while building her
ok(!/for v in h\.data\.vertices if[^\n]*_in_group\(/.test(PY), 'builder: vertex group read once, not per vertex (was quadratic: minutes per build)');
const loop = PY.indexOf('for c in s.get("clothes", [])'), span = PY.lastIndexOf('body_span(h)', loop);
ok(span > 0 && span < loop && PY.slice(span, loop).split('\n').length <= 3, 'builder: body height measured before any garment hides skin (shoes hide the soles)');
ok(/def tuck_garment/.test(PY) && /if \(p - bp\)\.dot\(bn\) <= gap:\s*\n\s*continue/.test(PY), 'builder: tuck only ever pulls cloth in, never out');
ok(/def hide_under/.test(PY) && /hem \+ margin/.test(PY), 'builder: hidden skin follows the garment\'s own hem, not a flat height');
ok(/invert_vertex_group = True/.test(PY), 'builder: a garment with no delete group gets its own inverted mask');
ok(/raise RuntimeError\("tuck: free/.test(PY), 'builder: a reversed tuck band stops the build');

console.log(fails ? `${fails} FAILED` : 'all garment checks ok');
process.exit(fails ? 1 : 0);

// node server/scripts/test-blessed-picks.js — Blessed Visionary shop card (job #516, 2026-12-22): White with the Green back
// isn't made, and picking it left a dead button. Runs the real site.js on a tiny stand-in page and makes every pick.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const JS = fs.readFileSync(path.join(__dirname, '..', 'site-blessed', 'site.js'), 'utf8');
const items = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'preview', 'blessed-visionary', 'api', 'products'), 'utf8')).items;

function node(tag) {
  const cls = new Set(); const on = {};
  const n = { tag, children: [], attrs: {}, on, textContent: '', value: '', hidden: false,
    set className(c) { cls.clear(); String(c).split(/\s+/).forEach((x) => cls.add(x)); }, get className() { return [...cls].join(' '); },
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, v) => (v === undefined ? !cls.has(c) : v) ? (cls.add(c), true) : (cls.delete(c), false) },
    appendChild(c) { c.parentNode = n; n.children.push(c); if (tag === 'select' && n.children.length === 1) n.value = c.value; return c; },
    setAttribute(k, v) { n.attrs[k] = v; }, getAttribute: (k) => n.attrs[k],
    addEventListener(e, f) { (on[e] = on[e] || []).push(f); }, fire(e, o = {}) { (on[e] || []).forEach((f) => f({ preventDefault() {}, ...o })); },
    all(f) { return n.children.flatMap((c) => [...(f(c) ? [c] : []), ...c.all(f)]); }, querySelector: () => null, scrollIntoView() { n.scrolled = (n.scrolled || 0) + 1; } };
  return n;
}
async function page(answer) {
  const grid = node('div'), note = node('p'), sec = node('section'), drop = node('section');
  sec.hidden = true; sec.querySelector = (s) => (s === '.shop-grid' ? grid : note);
  const tile = node('a'), word = node('a'); word.className = 'soon tees'; tile.className = 'ph ph1 tees';
  tile.attrs.href = '#shop'; word.attrs.href = '#shop'; word.textContent = 'See the shirts';
  const document = { createElement: node, querySelector: () => null, getElementById: (id) => ({ shop: sec, drop }[id] || null), querySelectorAll: (s) => (s === 'a.tees' ? [tile, word] : []) };
  const calls = [];
  const fetch = async (u) => { calls.push(u); if (answer instanceof Error) throw answer; return { ok: true, json: async () => answer /* a never-ending promise = still loading */ }; };
  const window = { fetch };
  vm.runInNewContext(JS, { document, window, fetch, location: { search: '' }, setTimeout: () => 0, FormData: Map, Date, String, Number, Object });
  await new Promise((r) => setTimeout(r, 20));
  return { grid, sec, drop, tile, word, calls };
}

(async () => {
  const p = await page({ items, checkout: false });
  assert.strictEqual(p.grid.children.length, 4); assert.strictEqual(p.sec.hidden, false);
  assert.strictEqual(p.tile.attrs.href, '#shop', 'Tees goes to the shirts'); assert.strictEqual(p.word.textContent, 'See the shirts');
  let picks = 0, moved = 0;
  p.grid.children.forEach((c, i) => {
    const it = items[i];
    const sel = {}; c.all((x) => x.tag === 'select').forEach((s) => { sel[{ Color: 'color', 'Back print': 'back', Size: 'size' }[s.attrs['aria-label']]] = s; });
    const buy = c.all((x) => x.tag === 'button' && x.classList.contains('btn'))[0];
    const msg = c.children[c.children.length - 1];
    const made = () => it.variants.some((v) => Object.keys(sel).every((k) => v[k] === sel[k].value));
    // From every state, every single change of every picker.
    const names = Object.keys(sel);
    const states = names.reduce((all, k) => all.flatMap((s) => sel[k].children.map((o) => ({ ...s, [k]: o.value }))), [{}]).filter((s) => it.variants.some((v) => names.every((k) => v[k] === s[k])));
    for (const s of states) for (const k of names) for (const o of sel[k].children) {
      names.forEach((n) => { sel[n].value = s[n]; });
      const direct = it.variants.some((v) => names.every((n) => v[n] === (n === k ? o.value : s[n])));
      sel[k].value = o.value; sel[k].fire('change'); picks++;
      assert.strictEqual(sel[k].value, o.value, 'what he picked stays');
      assert.ok(made() && !buy.disabled, `${it.title}: ${k} ${o.value} from ${JSON.stringify(s)} leaves a live button`);
      if (direct) { assert.strictEqual(msg.textContent, '', 'a normal pick says nothing'); names.filter((n) => n !== k).forEach((n) => assert.strictEqual(sel[n].value, s[n], 'a normal pick moves nothing else')); }
      else { moved++; assert.match(msg.textContent, /^Switched to .*, the closest one we make\.$/); if (sel.size && k !== 'size') assert.strictEqual(sel.size.value, s.size, 'his size stays'); }
    }
    const before = p.drop.scrolled || 0; buy.fire('click');
    assert.strictEqual(p.drop.scrolled, before + 1, `${it.title}: the button goes to the list`); assert.match(msg.textContent, /Checkout isn't open yet/);
    // The big photo: a finger changes nothing, a mouse only ever shows another side of the same shirt, and leaving puts it back.
    const pic = c.all((x) => x.classList.contains('shot'))[0], im = pic.children[0], shirt = (u) => u.split('/').slice(0, 6).join('/');
    for (const b of [null, ...c.all((x) => x.classList.contains('look'))]) {
      if (b) b.fire('click'); const was = im.src;
      pic.fire('pointerenter', { pointerType: 'touch' }); assert.strictEqual(im.src, was, `${it.title}: a tap on the photo keeps the picked color`);
      pic.fire('pointerenter', { pointerType: 'mouse' }); assert.strictEqual(shirt(im.src), shirt(was), `${it.title}: never another color`);
      pic.fire('pointerleave'); assert.strictEqual(im.src, was);
    }
    // Every colorway picture.
    for (const b of c.all((x) => x.classList.contains('look'))) { b.fire('click'); assert.ok(made() && !buy.disabled); assert.ok(b.classList.contains('on'), 'the tapped picture is the one shown'); }
  });
  assert.ok(moved > 0, 'White + Green back was really tried'); assert.ok(!p.calls.includes('api/checkout'), 'no checkout call while it is closed');
  // No shirts, or the shop can't be read: Tees still goes somewhere real.
  const slow = await page(new Promise(() => {})); slow.word.fire('click');
  assert.strictEqual(slow.drop.scrolled, 1, 'shirts still loading: Tees goes to the list'); p.tile.fire('click');
  assert.strictEqual(p.sec.hidden, false, 'shirts showing: the link does its own job');
  for (const a of [{ items: [] }, new Error('down')]) {
    const q = await page(a);
    assert.strictEqual(q.sec.hidden, true); assert.strictEqual(q.tile.attrs.href, '#drop'); assert.strictEqual(q.word.attrs.href, '#drop'); assert.match(q.word.textContent, /Coming soon/);
  }
  console.log(`test-blessed-picks: ok (${picks} picks, ${moved} moved to one that is made)`);
})().catch((e) => { console.error(e); process.exit(1); });

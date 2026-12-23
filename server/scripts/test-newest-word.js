// node server/scripts/test-newest-word.js — his newest word wins, for every persona (owner, 2026-12-22).
const assert = require('assert'), fs = require('fs'), path = require('path'); process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const N = require('../newestWord'), P = require('../personaRuntime'), Q = require('../turnQueue'), { ROSTER } = require('../personas');
let verdict = 'CHANGES', asks = []; N._setChoose(async (s, sys, u, l, { fallback }) => { asks.push(u); return verdict || fallback; });
const sinkOf = (turn) => ({ turn, notes: [], warnings: [], confirms: [], media: [] });
(async () => {
  // every persona: an order still running, he takes it back, nothing of it runs (the real tag runner)
  for (const id of Object.keys(ROSTER)) {
    const t = N.open(id, 'have the shirts made in red'); N.hear(`actually forget that, not red (${id})`, id); asks = [];
    const out = await P.runInjections('[RELAY_TO: jarvis | make the shirts red]', id, { asked: 'have the shirts made in red', sink: sinkOf(t) });
    assert.match(out, /NOTHING IN THAT REPLY RAN[\s\S]*not red/, id); assert.strictEqual(asks.length, 1); assert.match(asks[0], /RELAY_TO: jarvis \| make the shirts red/);
    assert.strictEqual(await N.changed(t, id, 'x'), '', 'told once, never held forever'); N.close(t);
  }
  // the teammate it was handed to hears it too, on its own, even when he said it to someone else
  N._reset(); let t = N.open('ara', 'have Selene make the cover blue'); N.hear('make it gold instead', 'selene'); assert.match(await N.changed(t, 'ara', 'a'), /gold instead" \(said to S\.E\.L\.E\.N\.E\.\)/); assert.match(await N.changed(t, 'selene', 'b'), /gold instead/); assert.strictEqual(await N.changed(t, 'selene', 'b'), '');
  N.hear('and add a border', 'ara'); assert.match(await N.changed(t, 'selene', 'c'), /add a border/); N.close(t); assert.strictEqual(await N.changed(t, 'ara', 'z'), '', 'a finished turn is left alone');
  // a persona that takes messages one at a time: the second one arrives while the first runs, and a third while the second waits in line
  N._reset(); const seen = []; let go; const gate = new Promise((r) => { go = r; });
  const msg = (text, slow) => { N.hear(text, 'atlas'); return Q.serialize('atlas', async () => { const id = N.open('atlas', text); if (slow) await gate; seen.push([text, await N.changed(id, 'atlas', '[ADD_EXPENSE: x]')]); N.close(id); }); };
  const a = msg('log the 40 dollars', true), b = msg('no, it was 60', false), c = msg('and call it gas', false); await new Promise((r) => setTimeout(r, 10)); go(); await Promise.all([a, b, c]);
  assert.match(seen[0][1], /it was 60[\s\S]*call it gas/); assert.ok(/call it gas/.test(seen[1][1]) && !/it was 60/.test(seen[1][1])); assert.strictEqual(seen[2][1], '');
  // the saves and sends at the end: the old version is dropped, what already ran stays on the record, the new version is what is left
  N._reset(); t = N.open('ara', 'add milk to my tasks'); N.hear('make that bread', 'ara'); const sk = sinkOf(t); sk.ran = new Set(['[SEARCH_WEB: milk]']); const reps = ['Adding it. [SEARCH_WEB: milk] [ADD_TASK: milk]']; let note;
  const now = await P._newestBeforeWrites(sk, 'ara', reps, async (n) => { note = n; return ['Bread it is. [ADD_TASK: bread]']; });
  assert.match(now, /Bread it is/); assert.match(note, /make that bread/); const all = reps.join('\n'); assert.ok(/SEARCH_WEB: milk/.test(all) && /ADD_TASK: bread/.test(all) && !/ADD_TASK: milk/.test(all));
  N.hear('oat bread', 'ara'); const e = console.error; console.error = () => {}; const lost = ['[ADD_TASK: bread]']; assert.match(await P._newestBeforeWrites(sinkOf(t), 'ara', lost, async () => { throw new Error('down'); }), /saved and sent nothing/); assert.ok(!/ADD_TASK/.test(lost.join())); console.error = e;
  N.hear('one more thing', 'ara'); asks = []; sk.ran.add('[WORKER_START: code | x | y]'); assert.strictEqual(await P._newestBeforeWrites(sk, 'ara', ['[WORKER_START: code | x | y]'], async () => ['x']), null, 'a job that already started is never called not run');
  {const s2 = { ...sinkOf(0) }; await P.runInjections('[TOOLS: shops] [ADD_TASK: z]', 'ara', { asked: 'x', sink: s2 }).catch(() => ''); assert.ok(s2.ran && s2.ran.has('[TOOLS: shops]') && !s2.ran.has('[ADD_TASK: z]'), 'the runner keeps what really ran'); }
  assert.strictEqual(await P._newestBeforeWrites(sinkOf(t), 'ara', ['just words'], async () => ['x']), null, 'nothing to save = nothing asked'); assert.strictEqual(asks.length, 0);
  // something unrelated never holds it; nothing said = no call; no judge = held once; the same message reported twice counts once; the bots' own lines are not his
  const run = async (v, ...extra) => { N._reset(); verdict = v; asks = []; const id = N.open('haven', 'log my lunch'); extra.forEach((x) => N.hear(x, 'haven')); const h = await N.changed(id, 'haven', '[X]'); N.close(id); return h; };
  assert.strictEqual(await run('SAME', 'what is the weather'), ''); assert.strictEqual(await run('CHANGES'), ''); assert.strictEqual(asks.length, 0); assert.match(await run(null, 'wait, not that one'), /HOLD/); assert.strictEqual((await run('CHANGES', 'stop that', 'stop that')).match(/"stop that"/g).length, 1); assert.strictEqual(await run('CHANGES', '[SENT ON YOUR OWN, x] hi'), '');
  // every place he can talk from reports it, before the queue
  const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); const tg = src('routes/telegram.js'); assert.ok(tg.indexOf("newestWord').hear(text, personaId)") < tg.indexOf('const result = await araAwareTurn(')); assert.match(src('routes/game.js'), /newestWord'\)\.hear\(text, persona\)/); assert.strictEqual((src('routes/shared.js').match(/newestWord'\)\.hear\(asked, persona\)/g) || []).length, 2);
  console.log('his newest word wins, every persona: all pass'); process.exit(0);
})().catch((e) => { console.log(e); process.exit(1); });

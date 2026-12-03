// A.R.A. has no Confirm cards (server/araConfirm.js). Fake database; nothing real runs.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@localhost/x';
const assert = require('assert');
const fs = require('fs'); const path = require('path');
const AC = require('../araConfirm');

const rows = {}; const store = {}; const ran = [];
const deps0 = {
  query: async (sql, args) => {
    if (/^SELECT/i.test(sql)) return { rows: rows[args[0]] ? [rows[args[0]]] : [] };
    if (/UPDATE tg_pending SET resolved = 'cancelled' WHERE id/.test(sql)) { const r = rows[args[0]]; if (r && r.resolved == null) r.resolved = 'cancelled'; return { rows: [] }; }
    return { rows: [] };
  },
  getSetting: async (k) => (k in store ? store[k] : 'null'),
  setSetting: async (k, v) => { store[k] = v; },
  runPending: async (id) => { const r = rows[id]; if (!r || r.resolved) return { ok: false, text: 'Already handled.', row: null }; r.resolved = 'done'; ran.push(id); return { ok: true, text: `ran ${r.kind}`, row: r }; },
};
AC._setDeps(deps0);
let n = 0;
const card = (kind, persona = 'ara', label = `Do ${kind}`, extra = {}) => { const id = `c${++n}`; rows[id] = { id, persona, kind, label, resolved: null }; return { id, label, detail: 'd', ...extra }; };
const reset = () => { ran.length = 0; store.ara_confirm_pending = 'null'; };

(async () => {
  // 1. A clear direct ask runs at once, with its normal receipt, through the same call a tap makes.
  reset();
  let c = card('send_email');
  let st = await AC.settle([c], { persona: 'ara', userText: 'Send that email to Dana now' });
  assert.deepStrictEqual(ran, [c.id]); assert.strictEqual(st.notes[0], 'ran send_email'); assert.strictEqual(st.confirms.length, 0); assert.strictEqual(st.ask, '');
  for (const [kind, said] of [['delete_event', 'delete the 3pm meeting'], ['delete_file', 'trash that note'], ['etsy_edit', 'update the title on the case listing'], ['shopify_edit', 'change the price to 29'], ['printify_publish', 'publish the draft'], ['redeploy', 'redeploy the server'], ['build_request', 'build me a dashboard'], ['build_merge', 'merge it'], ['etsy_listing', 'update the tags'], ['lead_email', 'send the pitch to him']]) {
    reset(); c = card(kind);
    st = await AC.settle([c], { persona: 'ara', userText: said });
    assert.deepStrictEqual(ran, [c.id], kind); assert.strictEqual(st.ask, '', kind);
  }
  // A failing action keeps its ⚠️ and is not asked again.
  reset(); c = card('send_email'); AC._setDeps({ ...deps0, runPending: async () => ({ ok: false, text: 'Failed — boom', row: {} }) });
  st = await AC.settle([c], { persona: 'ara', userText: 'send it to Dana' });
  assert.match(st.warnings[0], /Failed — boom/); assert.strictEqual(st.ask, '');
  AC._setDeps(deps0);

  // 2. Unsure: a question, a hedge, a wrong-verb message => ONE short question, nothing runs, no card.
  for (const said of ['Should I send the email to Dana?', 'maybe send that to Dana later', 'what is on my calendar', 'draft an email to Dana', "don't send it yet", 'tell me about the case listing']) {
    reset(); c = card('send_email');
    st = await AC.settle([c], { persona: 'ara', userText: said });
    assert.strictEqual(ran.length, 0, said); assert.ok(st.ask && /yes/i.test(st.ask) && !/button|tap|card/i.test(st.ask), said); assert.strictEqual(st.confirms.length, 0);
    assert.ok(JSON.parse(store.ara_confirm_pending).ids.includes(c.id));
  }
  // ...then his plain yes on the next message runs it, once.
  reset(); c = card('delete_event');
  st = await AC.settle([c], { persona: 'ara', userText: 'is the dentist thing still on there?' });
  assert.ok(st.ask); assert.strictEqual(ran.length, 0);
  let y = await AC.takeYes('yes', { persona: 'ara', userText: 'yes' });
  assert.deepStrictEqual(ran, [c.id]); assert.strictEqual(y.notes[0], 'ran delete_event');
  y = await AC.takeYes('yes', { persona: 'ara' }); assert.strictEqual(ran.length, 1, 'a second yes never runs it twice');
  for (const yes of ['yes', 'Yeah, do it.', 'yep', 'go ahead', 'Yes please', "I'm serious", 'ok do it']) assert.ok(AC.isYes(yes), yes);
  for (const no of ['no', 'yes but change the subject line', 'yes, and also remind me about the gym', 'what time is it', '', 'not yet']) assert.ok(!AC.isYes(no), no);

  // 3. A no, a change of subject, or expiry runs nothing and cancels the waiting row.
  for (const reply of ['no', 'actually, what is the weather?']) {
    reset(); c = card('send_email'); await AC.settle([c], { persona: 'ara', userText: 'should I email Dana?' });
    y = await AC.takeYes(reply, { persona: 'ara' });
    assert.strictEqual(ran.length, 0); assert.strictEqual(rows[c.id].resolved, 'cancelled', reply);
    y = await AC.takeYes('yes', { persona: 'ara' }); assert.strictEqual(ran.length, 0, 'a yes after a no runs nothing');
  }
  reset(); c = card('send_email'); await AC.settle([c], { persona: 'ara', userText: 'should I email Dana?' });
  const p = JSON.parse(store.ara_confirm_pending); p.at = Date.now() - AC.PENDING_MS - 1000; store.ara_confirm_pending = JSON.stringify(p);
  await AC.takeYes('yes', { persona: 'ara' }); assert.strictEqual(ran.length, 0, 'expired'); assert.strictEqual(rows[c.id].resolved, 'cancelled');
  // The same words that raised the question don't clear it (a repeat call on a live call line).
  reset(); c = card('send_email'); await AC.settle([c], { persona: 'ara', userText: 'should I email Dana?' });
  await AC.takeYes('should I email Dana?', { persona: 'ara' }); assert.ok(JSON.parse(store.ara_confirm_pending));

  // 4. A relay, a bot-sent turn, a replay, a pasted document or the group never run directly: she asks instead.
  const cases = [
    ['relayed card', [{ ...card('talon_enter'), relayed: true }], { persona: 'ara', userText: 'tell Talon to buy gold now' }],
    ['bot-sent turn', [card('send_email')], { persona: 'ara', userText: '[SENT ON YOUR OWN, 3 PM ET — not a reply to him] send the email to Dana' }],
    ['relay prompt', [card('send_email')], { persona: 'ara', userText: 'send it', relayed: true }],
    ['queued/out of band', [card('send_email')], { persona: 'ara', userText: 'send it to Dana', queue: true }],
    ['pasted document', [card('send_email')], { persona: 'ara', userText: 'send ' + 'x'.repeat(2000) }],
    ['group chat', [card('send_email')], { persona: 'ara', userText: 'send it to Dana', group: true }],
    ['voice note, can\'t be undone', [card('send_email')], { persona: 'ara', userText: 'send the email to Dana', voice: true }],
    ['talon order by voice', [card('talon_close')], { persona: 'ara', userText: 'close the gold trade', voice: true }],
  ];
  for (const [name, list, ctx] of cases) {
    reset(); st = await AC.settle(list, ctx);
    assert.strictEqual(ran.length, 0, name); assert.ok(st.ask, name); assert.strictEqual(st.confirms.length, 0, name);
  }
  // A voice note about something reversible still acts; a bot-sent "yes" never runs a waiting action.
  reset(); c = card('etsy_edit'); st = await AC.settle([c], { persona: 'ara', userText: 'update the title on the case listing', voice: true }); assert.strictEqual(ran.length, 1);
  reset(); c = card('send_email'); await AC.settle([c], { persona: 'ara', userText: 'should I email Dana?' });
  await AC.takeYes('[SENT ON YOUR OWN, 3 PM] yes', { persona: 'ara' }); assert.strictEqual(ran.length, 0); assert.ok(JSON.parse(store.ara_confirm_pending), 'still waiting');
  await AC.takeYes('yes', { persona: 'ara', replay: true }); assert.strictEqual(ran.length, 0, 'replay never runs it');

  // 5. Other personas keep their cards exactly; so do worker cards, other personas' rows and choice cards.
  reset(); c = card('send_email', 'selene');
  st = await AC.settle([c], { persona: 'jarvis', userText: 'send the email to Dana' }); assert.deepStrictEqual(st.confirms, [c]); assert.strictEqual(ran.length, 0); assert.strictEqual(st.ask, '');
  st = await AC.settle([c], { persona: 'ara', userText: 'send the email to Dana' }); assert.deepStrictEqual(st.confirms, [c], "another persona's row stays a card even in her turn");
  const w = card('worker_tag', 'jarvis'); const ws = card('worker_start', 'jarvis'); const af = card('autofix_merge', 'jarvis');
  st = await AC.settle([w, ws, af], { persona: 'ara', userText: 'merge it' }); assert.strictEqual(st.confirms.length, 3); assert.strictEqual(ran.length, 0);
  const choice = card('talon_enter', 'ara', 'Bitcoin is switched off', { buttons: [{ text: 'a', data: 'x' }] });
  st = await AC.settle([choice], { persona: 'ara', userText: 'buy bitcoin' }); assert.strictEqual(st.confirms.length, 1);
  st = await AC.takeYes('yes', { persona: 'jarvis' }); assert.strictEqual(ran.length, 0);
  // Switch off puts her cards back.
  process.env.ARA_CONFIRM = 'off'; c = card('send_email'); st = await AC.settle([c], { persona: 'ara', userText: 'send it' }); assert.deepStrictEqual(st.confirms, [c]); delete process.env.ARA_CONFIRM;
  // A row already resolved (a double run) is never run again.
  reset(); c = card('send_email'); rows[c.id].resolved = 'done'; st = await AC.settle([c], { persona: 'ara', userText: 'send it' }); assert.strictEqual(ran.length, 0);
  // Two waiting actions in one question; a newer question replaces (and cancels) the older.
  reset(); const a = card('send_email'), b = card('delete_event');
  st = await AC.settle([a, b], { persona: 'ara', userText: 'could you do those?' }); assert.match(st.ask, /2 things/);
  const c2 = card('redeploy'); await AC.settle([c2], { persona: 'ara', userText: 'redeploy?' }); assert.strictEqual(rows[a.id].resolved, 'cancelled');

  // 6. Wiring: both paths use it, relays are marked, the prompt tells her.
  const rt = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.ok(/relayed: true/.test(rt) && /AC\.settle\(fx\.confirms/.test(rt) && /AC\.takeYes\(userText/.test(rt) && /ARA_NO_CARDS/.test(rt));
  assert.ok(/voice: !!voice/.test(fs.readFileSync(path.join(__dirname, '..', 'routes', 'telegram.js'), 'utf8')));
  const sh = fs.readFileSync(path.join(__dirname, '..', 'routes', 'shared.js'), 'utf8');
  assert.ok(/AC\.settle\(/.test(sh) && /AC\.takeYes\(/.test(sh));
  assert.ok(/NO CONFIRM CARDS/.test(AC.ARA_NO_CARDS));
  console.log('test-ara-no-confirm: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

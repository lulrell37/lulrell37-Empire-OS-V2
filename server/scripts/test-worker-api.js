// The whole server API for a running worker (server/workerApi.js, owner 2026-12-12: "his workers are him, no limits").
const assert = require('assert');
const express = require('express');
process.env.SYNC_TOKEN = 'owner-token';
const A = require('../workerApi');
A._setGrant(async (t, id) => (t === 'tok7' && id === '7' ? { worker: '7' } : null));
const auth = require('../auth');
const app = express();
A.mount(app);
app.get('/diag', auth, (req, res) => res.json({ lines: ['ok'], q: req.query.x || null }));
app.post('/sync/push', auth, express.json(), (req, res) => res.json({ applied: Object.values(req.body.changes).flat().length }));
app.post('/redeploy', auth, (req, res) => res.json({ redeployed: true }));
const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}`;
  const call = (m, p, body, tok = 'tok7') => fetch(base + p, { method: m, headers: { 'x-worker-token': tok, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async (r) => ({ s: r.status, j: await r.json() }));
  try {
    let r = await call('GET', '/worker-api/7/diag?x=1'); assert.strictEqual(r.s, 200); assert.deepStrictEqual(r.j, { lines: ['ok'], q: '1' }, 'reads with his access, query kept');
    r = await call('GET', '/worker-api/7/diag', null, 'wrong'); assert.strictEqual(r.s, 403, 'wrong token');
    r = await call('GET', '/worker-api/8/diag'); assert.strictEqual(r.s, 403, 'another worker\'s id');
    r = await call('POST', '/worker-api/7/sync/push', { changes: { tasks: [{ sync_id: 'a', data: { title: 'x' } }] } }); assert.strictEqual(r.s, 200); assert.strictEqual(r.j.applied, 1, 'writes data');
    r = await call('POST', '/worker-api/7/sync/push', { changes: { tasks: [{ sync_id: 'a', deleted: true }] } }); assert.strictEqual(r.s, 403, 'a delete needs his OK');
    r = await call('POST', '/worker-api/7/redeploy', {}); assert.strictEqual(r.s, 403); assert.ok(/Confirm card/.test(r.j.error), 'acting in the world goes through a card');
    r = await call('GET', '/worker-api/7/nope'); assert.strictEqual(r.s, 404);
    assert.strictEqual(A.blocked('GET', '/trade/positions'), null, 'reading trades is fine');
    assert.ok(A.blocked('POST', '/trade/order'), 'placing a trade is not');
    console.log('worker api: ok');
  } catch (e) { console.error(e); process.exitCode = 1; } finally { srv.close(); }
});

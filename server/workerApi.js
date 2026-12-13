// A worker is J.A.R.V.I.S. with no limits (owner, 2026-12-12: "his workers are him. They are one … the workers should not
// be limited in any way. His workers should have easily been able to do everything you did"). The whole server API,
// with the worker's own tools token (masked in its run, gone when the worker ends):
//
//   <METHOD> /worker-api/<worker id>/<any route>      header x-worker-token: $WORKER_TOOLS_TOKEN
//
// Reads everything the owner's own token reads: /diag (logs, AI errors, restart reason), /chat/<persona> (every persona's
// conversation), /memory/search, /sentinel, /sync/pull (every synced table), /workers, /jobs, /game/*, /google/status …
// Writes go through too, except what acts in the world without his OK (his standing order: sending, posting, buying,
// deleting, trading, redeploying): those must go through the tags (scripts/jarvis-tool.js), which make a Confirm card.
// Every call is logged with the worker id. `node server/scripts/test-worker-api.js`.
const express = require('express');

const NEEDS_HIS_OK = [
  [/^\/redeploy\b/, 'a redeploy'],
  [/^\/trade\b/, 'trading'],
  [/^\/telegram\b/, 'sending on Telegram'],
  [/^\/push\b/, 'push notifications'],
  [/^\/game\/tg\/(?:send|logout|login|code)\b/, 'his own Telegram account'],
  [/^\/game\/talk\b/, 'messaging him from a persona'],
  [/^\/game\/phone-notify\b/, 'his phone notifications'],
  [/^\/jarvis\/ask\b/, "J.A.R.V.I.S.'s engine (use ASK_JARVIS)"],
  [/^\/worker-api\b/, 'itself'],
];
const READ = new Set(['GET', 'HEAD', 'OPTIONS']);
// A sync push that deletes rows is a delete: needs his OK.
const deletes = (body) => Object.values((body && body.changes) || {}).some((rows) => Array.isArray(rows) && rows.some((r) => r && r.deleted));

function blocked(method, route, body) {
  if (READ.has(method)) return null;
  const b = NEEDS_HIS_OK.find(([re]) => re.test(route));
  if (b) return b[1];
  if (/^\/sync\/push\b/.test(route) && deletes(body)) return 'deleting synced rows';
  return null;
}

let grant = (token, id) => require('./workerTools').toolGrant(token, id);
const jsonBody = express.json({ limit: '25mb' });

function mount(app) {
  app.all('/worker-api/:id/*', (req, res, next) => (/json/i.test(req.get('content-type') || '') ? jsonBody(req, res, next) : next()), async (req, res) => {
    const id = String(req.params.id || '');
    const route = '/' + String(req.params[0] || '');
    try {
      if (!process.env.SYNC_TOKEN) return res.status(503).json({ error: 'SYNC_TOKEN not configured on server' });
      if (!(await grant(String(req.get('x-worker-token') || ''), id))) return res.status(403).json({ error: 'no access: this token is not that worker\'s, or the worker has ended' });
      const why = blocked(req.method, route, req.body);
      if (why) return res.status(403).json({ error: `${why} acts in the world and needs his OK: run the tag through scripts/jarvis-tool.js, which puts a Confirm card on his phone` });
      console.log(`worker-api: #${id} ${req.method} ${route}`);
      const q = req.originalUrl.indexOf('?');
      req.url = route + (q >= 0 ? req.originalUrl.slice(q) : '');
      req.headers.authorization = `Bearer ${process.env.SYNC_TOKEN}`;
      delete req.headers['x-worker-token'];
      app.handle(req, res, () => { if (!res.headersSent) res.status(404).json({ error: `no route ${req.method} ${route}` }); });
    } catch (e) {
      console.error(`workers failed: api #${id} ${req.method} ${route}: ${e.message}`);
      if (!res.headersSent) res.status(500).json({ error: e.message });
    }
  });
}

module.exports = { mount, blocked, NEEDS_HIS_OK, _setGrant: (f) => { grant = f || ((t, i) => require('./workerTools').toolGrant(t, i)); } };

// The app's screens in a browser (the web version of Empire OS, laid over /city/). A phone app may call any site and holds his Google sign-in; a web page may not and does not.
// GET /osapp/google -> a short-lived Google key made from the sign-in the server already has (never the lasting one).
// ANY /osapp/relay  -> passes one call on to a service the app itself uses (x-relay-url, x-relay-headers), only the hosts below, and hands the answer back as it came.
// Both behind the server key (server/index.js). Failures log `osapp failed: why`. node server/scripts/test-osapp.js
const express = require('express');
const { Readable } = require('stream');

const HOSTS = new Set(['demo.tradelocker.com', 'live.tradelocker.com', 'platform.higgsfield.ai', 'api.meshy.ai', 'api.mem0.ai', 'www.reddit.com', 'reddit.com', 'news.ycombinator.com', 'hn.algolia.com',
  'www.youtube.com', 'youtube.com', 'i.ytimg.com', 'www.tiktok.com', 'publish.twitter.com', 'public.api.bsky.app', 'api.stackexchange.com', 'generativelanguage.googleapis.com', 'oauth2.googleapis.com']);
const DROP = new Set(['host', 'cookie', 'content-length', 'connection', 'origin', 'referer', 'x-relay-url', 'x-relay-headers', 'transfer-encoding', 'accept-encoding']);
const KEEP = ['content-type', 'retry-after', 'x-ratelimit-remaining', 'x-ratelimit-reset'];
const MAX = 64 * 1024 * 1024;

function target(raw) {
  let u; try { u = new URL(String(raw || '')); } catch { throw new Error('no address to pass on to'); }
  if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.has(u.hostname)) throw new Error(`${u.hostname || 'that address'} is not a service the app uses`);
  return u;
}
function headersOf(raw) {
  let h = {}; try { h = JSON.parse(String(raw || '{}')); } catch { throw new Error('the headers could not be read'); }
  const out = {}; for (const [k, v] of Object.entries(h || {})) if (/^[\w-]+$/.test(k) && !DROP.has(k.toLowerCase()) && v != null) out[k] = String(v).replace(/[\r\n]/g, ' ');
  return out;
}
const bodyOf = (req) => new Promise((res, rej) => { const p = []; let n = 0; req.on('data', (d) => { n += d.length; if (n > MAX) { rej(new Error('too big to pass on')); req.destroy(); } else p.push(d); }); req.on('end', () => res(n ? Buffer.concat(p) : undefined)); req.on('error', rej); });

function router({ fetch: f = (...a) => fetch(...a), token = () => require('../google').accessToken() } = {}) {
  const r = express.Router();
  r.get('/google', async (req, res) => {
    try { const t = await token(); res.set('Cache-Control', 'no-store'); if (!t) return res.status(404).json({ error: 'Google is not linked to the server' }); res.json({ accessToken: t }); }
    catch (e) { console.error(`osapp failed: google: ${e.message}`); res.status(502).json({ error: e.message }); }
  });
  r.all('/relay', async (req, res) => {
    let u, h; try { u = target(req.get('x-relay-url')); h = headersOf(req.get('x-relay-headers')); } catch (e) { return res.status(400).json({ error: e.message }); }
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 60e3); res.on('close', () => ac.abort());
    try {
      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await bodyOf(req);
      // a redirect may lead anywhere, with his login on it: each step has to be one of the hosts too
      let a; for (let n = 0; ; n++) { a = await f(u, { method: req.method, headers: h, body, signal: ac.signal, redirect: 'manual' }); const to = a.status >= 300 && a.status < 400 && a.headers.get('location'); if (!to || n >= 4 || req.method !== 'GET') break; const next = target(new URL(to, u).href); if (next.hostname !== u.hostname) for (const k of Object.keys(h)) if (/^(authorization|x-api-key|x-goog-api-key|accnum)$/i.test(k)) delete h[k]; u = next; }
      clearTimeout(t); res.status(a.status); for (const k of KEEP) if (a.headers.get(k)) res.set(k, a.headers.get(k)); res.set('Cache-Control', 'no-store'); res.set('X-Content-Type-Options', 'nosniff'); res.set('Content-Security-Policy', 'sandbox');
      if (!a.body) return res.end(); Readable.fromWeb(a.body).on('error', () => res.destroy()).pipe(res);
    } catch (e) { clearTimeout(t); if (res.headersSent) return res.destroy(); if (!ac.signal.aborted || !res.destroyed) console.error(`osapp failed: ${u.hostname}: ${e.message}`); if (!res.destroyed) res.status(502).json({ error: `${u.hostname} did not answer: ${e.message}` }); }
  });
  return r;
}
module.exports = { router, target, headersOf, HOSTS };

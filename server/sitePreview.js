// Opens a website that is still on a branch, on his own server (owner, 2026-12-22: "Jarvis is still not giving me a clickable link to
// view my websites"): every outside preview service either 404'd or put its own warning page first. Public, like the sites themselves
// (the repo is public); nothing here is live, no form is saved or sent and nothing can be bought.
//   /preview/<empire|blessed>/<job number or branch>/   e.g. /preview/empire/517/
const express = require('express');
const path = require('path');

const SITES = { empire: 'server/site-empire', blessed: 'server/site-blessed' };
const NAMES = { empire: 'the Empire site', blessed: 'the Blessed Visionary site' };
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', ico: 'image/x-icon', txt: 'text/plain; charset=utf-8', mp4: 'video/mp4', woff2: 'font/woff2' };
const FILE = /^(?:[A-Za-z0-9_-]+\/){0,3}[A-Za-z0-9_.-]+$/;
const BRANCH = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}(?:\/[A-Za-z0-9][A-Za-z0-9._-]{0,120}){0,2}$/;
const REF_MS = 45e3, CACHE_MAX = 24 * 1024 * 1024;
let deps = null;
const D = () => deps || { gh: (p) => require('./buildAgent').gh(p), repo: () => require('./buildAgent').REPO, fetch: (...a) => fetch(...a), products: async () => {
  const shop = require('./blessedShop'); return shop.publicProducts(); } };
const base = () => (process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : '')).replace(/\/+$/, '');

const refs = new Map(), files = new Map(); let held = 0;
// job number or branch name -> { branch, sha }; null when there is no such branch
async function resolve(ref) {
  const hit = refs.get(ref); if (hit && Date.now() - hit.at < REF_MS) return hit.v;
  const { owner, repo } = D().repo(), b = `/repos/${owner}/${repo}`;
  let v = null;
  if (/^\d{1,6}$/.test(ref)) { const l = await D().gh(`${b}/git/matching-refs/heads/worker/${ref}-`); const r = Array.isArray(l) && l[l.length - 1]; if (r) v = { branch: r.ref.replace('refs/heads/', ''), sha: r.object.sha }; }
  else if (BRANCH.test(ref) && !ref.includes('..')) { const l = await D().gh(`${b}/git/matching-refs/heads/${ref}`); const r = (Array.isArray(l) ? l : []).find((x) => x.ref === `refs/heads/${ref}`); if (r) v = { branch: ref, sha: r.object.sha }; }
  if (refs.size > 200) refs.clear(); refs.set(ref, { v, at: Date.now() }); return v;
}
async function file(sha, p) {
  const k = `${sha}:${p}`; if (files.has(k)) return files.get(k);
  const { owner, repo } = D().repo(), r = await D().fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${sha}/${p}`, { signal: AbortSignal.timeout(20e3) });
  if (r.status === 404) return null; if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${p}`);
  const buf = Buffer.from(await r.arrayBuffer());
  while (files.size && held + buf.length > CACHE_MAX) { const [o, v] = files.entries().next().value; files.delete(o); held -= v.length; }
  files.set(k, buf); held += buf.length; return buf;
}

const router = express.Router();
const page = (res, code, t) => res.status(code).type('html').send(`<!doctype html><meta name="viewport" content="width=device-width"><title>Preview</title><body style="font:18px system-ui;margin:3em 1.4em;max-width:32em">${t}`);
router.use((req, res, next) => {
  // The page runs on its own, cut off from everything else on this server (the game keeps his key in this address's storage).
  res.set({ 'Content-Security-Policy': 'sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-top-navigation-by-user-activation', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-cache' });
  return req.method === 'OPTIONS' ? res.status(204).end() : next();
});
router.use('/:site/:ref', async (req, res) => {
  const { site } = req.params, ref = decodeURIComponent(req.params.ref).replace(/~/g, '/'), dir = Object.hasOwn(SITES, site) && SITES[site];
  if (!dir) return page(res, 404, 'There is no site by that name.');
  const p = req.path.replace(/^\/+/, '');
  if (req.method === 'POST') return p === 'api/checkout' ? res.status(409).json({ error: 'This is a preview, so nothing can be bought here yet.' }) : res.json({ ok: true, preview: true });
  if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();
  if (!p && !req.originalUrl.split('?')[0].endsWith('/')) return res.redirect(302, `${req.baseUrl}/`);
  try {
    const at = await resolve(ref); if (!at) return page(res, 404, `Nothing is built under "${ref.replace(/[^\w./-]/g, '')}" (it may already be live, or the number is wrong).`);
    if (site === 'empire' && /^media\/[A-Za-z0-9_-]+\.\w{2,4}$/.test(p)) return res.redirect(302, `/empire/${p}`);
    if (site === 'blessed' && p === 'api/products') { try { return res.json({ items: await D().products(), checkout: false }); } catch (e) { return res.status(502).json({ items: [], checkout: false, error: 'the shirts could not be read just now' }); } }
    const name = !p ? 'index.html' : /\.\w{2,5}$/.test(p) ? p : `${p.replace(/\/$/, '')}.html`, ext = path.extname(name).slice(1).toLowerCase();
    if (!FILE.test(name) || name.includes('..') || !TYPES[ext]) return page(res, 404, 'That page is not part of the site.');
    const buf = await file(at.sha, `${dir}/${name}`); if (!buf) return page(res, 404, 'That page is not part of the site.');
    res.type(TYPES[ext]); return res.send(ext === 'html' ? buf.toString('utf8').split('__SITE__').join(`${base()}${req.baseUrl}`) : buf);
  } catch (e) { console.error(`site preview failed: ${site} ${ref.slice(0, 60)}: ${e.message}`); return page(res, 502, 'The preview could not be fetched from GitHub just now. Try again in a minute.'); }
});

// The links for a finished job that changed one of his sites: only ones that were opened and really showed a page.
async function linksFor(w) {
  if (!w || w.kind !== 'code' || !w.branch || !base()) return [];
  try {
    const { owner, repo } = D().repo(), c = await D().gh(`/repos/${owner}/${repo}/compare/main...${encodeURIComponent(w.branch)}`), touched = (c.files || []).map((f) => f.filename), out = [];
    for (const [site, dir] of Object.entries(SITES)) {
      if (!touched.some((f) => f.startsWith(`${dir}/`) && !/README|\.md$/.test(f))) continue;
      const at = await resolve(w.branch), html = at && await file(at.sha, `${dir}/index.html`);
      if (html && html.length > 500) out.push({ site, name: NAMES[site], url: `${base()}/preview/${site}/${String(w.branch).startsWith(`worker/${w.id}-`) ? w.id : w.branch.replace(/\//g, '~')}/` });
    }
    return out;
  } catch (e) { console.error(`site preview failed: links for #${w.id}: ${e.message}`); return []; }
}
const HOW = () => `HIS WEBSITES BEFORE THEY ARE LIVE: a site still on a branch opens on his own server at ${base() || '<server>'}/preview/empire/<job number>/ (tarellbempire.com) and ${base() || '<server>'}/preview/blessed/<job number>/ (Blessed Visionary). That is the ONLY preview link to give him; write it whole, as a plain link he can tap. Never htmlpreview, githack, a github.com page or a link you put together from a branch name.`;
module.exports = { router, linksFor, resolve, HOW, SITES, _setDeps: (x) => { deps = x; refs.clear(); files.clear(); held = 0; } };

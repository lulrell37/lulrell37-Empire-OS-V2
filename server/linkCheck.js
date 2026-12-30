// No dead links reach him (owner, 2026-12-19: "There is no link. Once again, the link that you provided doesn't work").
// J.A.R.V.I.S. gave him https://htmlpreview.github.io/?…/worker/496-blessed-visionary-combined-branch-preview/preview.html: the
// real branch is "worker/496-blessed-visionary-combined-bra" (names are cut at 30 characters) and the file is
// preview/blessed-visionary/index.html, so the address was rebuilt from the job's title and returned 404. Nothing checked it.
// Now every link in a reply is opened before he gets it (code, no AI): a page that answers 404 / 410, or a host that doesn't
// exist, is dead. A page behind a login (401 / 403), a slow host or a network error is never called dead. htmlpreview.github.io
// always answers 200 with an empty shell, so the page inside it is what gets checked. LINK_CHECK=off. node scripts/test-link-check.js
const enabled = () => process.env.LINK_CHECK !== 'off';
const TIMEOUT_MS = () => Number(process.env.LINK_CHECK_TIMEOUT_MS || 6000);
const URL_RE = /https?:\/\/[^\s<>"'`)\]]+/g;
const cache = new Map(); // url -> { dead, why, at }
const TTL = 5 * 60 * 1000;

function linksIn(text) {
  return [...new Set((String(text || '').match(URL_RE) || []).map((u) => u.replace(/[.,;:!?…]+$/, '')))].slice(0, 8);
}

// The address that really has to load for the link to work.
function target(u) {
  try {
    const x = new URL(u);
    if (x.hostname === 'htmlpreview.github.io' && x.search.length > 1) return decodeURIComponent(x.search.slice(1));
  } catch { /* not a URL */ }
  return u;
}

async function probe(u, fetchImpl = fetch) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), TIMEOUT_MS());
  try {
    const r = await fetchImpl(u, { method: 'GET', redirect: 'follow', signal: ac.signal, headers: { 'user-agent': 'Mozilla/5.0 (link check)' } });
    try { r.body && r.body.cancel && r.body.cancel(); } catch { /* ignore */ }
    if ((r.status === 404 || r.status === 410) && /^https:\/\/github\.com\//.test(u) && await require('./ownRepo').gone(u, fetchImpl) === false) return { dead: false }; // ours, on a private project: it opens for him
    if (r.status === 404 || r.status === 410) return { dead: true, why: `it returns ${r.status} (page not found)` };
    return { dead: false };
  } catch (e) {
    const code = (e && (e.cause && e.cause.code)) || (e && e.code) || '';
    if (code === 'ENOTFOUND') return { dead: true, why: 'that web address does not exist' };
    return { dead: false }; // slow or unreachable from here: not proof it's dead
  } finally { clearTimeout(t); }
}

// -> [{ url, why }] for every link in the text that doesn't open.
async function deadLinks(text, { fetchImpl } = {}) {
  if (!enabled()) return [];
  const out = [];
  await Promise.all(linksIn(text).map(async (url) => {
    const real = target(url);
    const hit = cache.get(real);
    let res = hit && Date.now() - hit.at < TTL ? hit : null;
    if (!res) {
      try { res = await probe(real, fetchImpl); } catch (e) { console.error(`link check failed: ${e.message}`); res = { dead: false }; }
      cache.set(real, { ...res, at: Date.now() });
    }
    if (res.dead) out.push({ url, why: res.why });
  }));
  return out;
}

// Takes dead links out of the words he'll see (the last line of defence after the rewrite).
function removeDead(text, dead) {
  let s = String(text || '');
  for (const d of dead || []) s = s.split(d.url).join('(that link doesn\'t open, so I left it out)');
  return s;
}

module.exports = { enabled, linksIn, target, deadLinks, removeDead, probe, _cache: cache };

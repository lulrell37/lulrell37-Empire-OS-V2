// Reading the Empire's own GitHub project whether it is public or private (owner, 2026-12-30: "Can we make that private?"). A public
// download address answers 404 on a private project, so everything of ours goes through GitHub's API with GITHUB_TOKEN. The token is only
// ever sent to api.github.com; the storage address it forwards to is another host, so fetch drops it there.
// node server/scripts/test-private-repo.js
const REPO = 'lulrell37/lulrell37-Empire-OS-V2';
const API = `https://api.github.com/repos/${REPO}`;
const token = () => process.env.GITHUB_TOKEN || '';
const headers = (accept = 'application/vnd.github+json') => ({ Accept: accept, 'User-Agent': 'empire-os-server', ...(token() ? { Authorization: `Bearer ${token()}` } : {}) });
// Where to download one release file from, as given to fetch.
const asset = (a) => (token() && /^https:\/\/api\.github\.com\//.test(a.url || '') ? { url: a.url, headers: headers('application/octet-stream') } : { url: a.browser_download_url, headers: {} });

// A page of ours on github.com that a stranger gets a 404 for: is it really gone? true / false, or null when that can't be asked.
async function gone(u, f = fetch) {
  let x; try { x = new URL(u); } catch { return null; }
  const m = /^\/([^/]+\/[^/]+)(?:\/(.*))?$/.exec(x.pathname);
  if (x.hostname !== 'github.com' || !m || m[1].toLowerCase() !== REPO.toLowerCase() || !token()) return null;
  const rest = (m[2] || '').replace(/\/$/, ''), k = /^(?:(issues|pull)\/(\d+)|actions\/runs\/(\d+)|commit\/([0-9a-f]{7,40}))/.exec(rest);
  const ask = async (p) => { const r = await f(`${API}${p}`, { headers: headers(), signal: AbortSignal.timeout(6000) }); return r.status === 404 || r.status === 410 || r.status === 422 ? { gone: true } : r.ok ? { gone: false, r } : null; };
  try {
    if (k) { const a = await ask(k[2] ? `/issues/${k[2]}` : k[3] ? `/actions/runs/${k[3]}` : `/commits/${k[4]}`); return a ? a.gone : null; }
    const a = await ask(''); if (!a || a.gone) return null;
    return (await a.r.json()).private ? false : true; // private: it opens for him; still public: the 404 he would get is a real one
  } catch { return null; }
}
module.exports = { REPO, API, token, headers, asset, gone };

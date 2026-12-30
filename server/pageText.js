// The words on a public web page, so a number is checked where it came from (owner, 2026-12-30: S.A.G.E.'s USDJPY strategy was named
// wrong and its page said so; nobody had opened it). No AI. Only http(s) addresses that resolve to the public internet.
const dns = require('dns').promises, net = require('net');
const MAX_BYTES = 1.5e6;
const inside = (ip) => { const v = net.isIP(ip); if (!v) return true;
  if (v === 6) { const x = ip.toLowerCase(), m = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x); return m ? inside(m[1]) : !/^[23]/.test(x); }
  const [a, b] = ip.split('.').map(Number); return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)); };
async function allowed(u, lookup) {
  const x = new URL(u); if (!/^https?:$/.test(x.protocol) || x.username || (x.port && !['80', '443'].includes(x.port))) throw new Error('not a public web address');
  const h = x.hostname.replace(/^\[|\]$/g, ''), ips = net.isIP(h) ? [h] : (await lookup(h, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(inside)) throw new Error('not a public web address');
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'", apos: "'" };
const plain = (h) => String(h).replace(/<(script|style|noscript|svg|head|nav|footer)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<\/(?:p|div|li|tr|h\d|section)>|<br\s*\/?>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<[^>]+>/g, ' ')
  .replace(/&(#?\w+);/g, (m, k) => ENT[k] ?? (/^#\d+$/.test(k) && Number(k.slice(1)) < 0x110000 ? String.fromCodePoint(Number(k.slice(1))) : m)).replace(/[ \t]+/g, ' ').replace(/ ?\n[\s]*/g, '\n').trim();
async function pageText(url, { fetchImpl = fetch, lookup = dns.lookup, timeoutMs = 12000 } = {}) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    let u = url;
    for (let i = 0; i < 5; i++) {
      await allowed(u, lookup);
      const r = await fetchImpl(u, { redirect: 'manual', signal: ac.signal, headers: { 'user-agent': 'Mozilla/5.0 (page check)', accept: 'text/html,text/plain' } });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u).href; continue; }
      if (!r.ok) throw new Error(`it answered ${r.status}`);
      const type = String(r.headers.get('content-type') || ''); if (!/html|text\/plain|json/.test(type)) throw new Error('not a page of text');
      let n = 0; const parts = []; for await (const c of r.body) { parts.push(Buffer.from(c)); if ((n += c.length) > MAX_BYTES) break; }
      const out = plain(Buffer.concat(parts).toString('utf8')); if (out.length < 200) throw new Error('the page came back without its text');
      return out;
    }
    throw new Error('too many redirects');
  } finally { clearTimeout(t); }
}
module.exports = { pageText, plain, inside };

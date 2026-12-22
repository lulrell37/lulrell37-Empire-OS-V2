// [DOMAIN_LOOKUP: name]: who a domain is registered with, who runs its DNS, what each record says right now and whether its certificate
// works (owner, 2026-12-22: A.R.A. told him "the registrar isn't confirmed" and asked him to paste a record, when all of it is public).
// Reads public records only; changes nothing. node server/scripts/test-domain-lookup.js
const dns = require('dns').promises, tls = require('tls');
let deps = null;
const D = () => deps || { dns, fetch: (...a) => fetch(...a), cert };
const DNS_HOST = [[/domaincontrol\.com$/i, 'GoDaddy'], [/cloudflare\.com$/i, 'Cloudflare'], [/registrar-servers\.com$/i, 'Namecheap'], [/googledomains\.com$/i, 'Squarespace (was Google Domains)'], [/squarespacedns\.com$/i, 'Squarespace'], [/wixdns\.net$/i, 'Wix'], [/awsdns/i, 'Amazon Route 53'], [/nsone\.net$/i, 'NS1'], [/name-services\.com$/i, 'Enom'], [/hostinger\.com$|dns-parking\.com$/i, 'Hostinger'], [/bluehost\.com$/i, 'Bluehost'], [/vercel-dns\.com$/i, 'Vercel']];

function cert(host) {
  return new Promise((ok) => {
    const s = tls.connect({ host, port: 443, servername: host, timeout: 8000 }, () => { const c = s.getPeerCertificate(); s.destroy(); ok(`works (from ${(c.issuer && c.issuer.O) || 'unknown'}, good until ${c.valid_to || '?'})`); });
    s.on('timeout', () => { s.destroy(); ok('no answer'); });
    s.on('error', (e) => ok(`DOES NOT WORK (${e.code || e.message})`));
  });
}
// a name may ask about www too; the registered name is what the registry knows
function clean(raw) {
  const h = String(raw || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#:\s|]/)[0].replace(/\.$/, '');
  return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(h) && !/\.(local|localhost|internal|lan|home)$/.test(h) ? h : '';
}
const rec = async (p) => { try { const v = await p; return Array.isArray(v) ? v : [v]; } catch (e) { return ['ENODATA', 'ENOTFOUND'].includes(e.code) ? [] : null; } };
const say = (v, f = String) => (v === null ? '(could not be read just now)' : v.length ? v.map(f).join(', ') : 'none');

async function rdap(name) {
  const p = name.split('.');
  for (let i = 0; i < p.length - 1 && i < 3; i++) { // sub.example.com -> example.com
    const n = p.slice(i).join('.');
    let r; try { r = await D().fetch(/\.(com|net)$/.test(n) ? `https://rdap.verisign.com/${n.split('.').pop()}/v1/domain/${n}` : `https://rdap.org/domain/${n}`, { signal: AbortSignal.timeout(9000), headers: { accept: 'application/rdap+json', 'user-agent': 'domain-lookup/1.0' } }); } catch { return null; }
    if (r.status === 404) continue;
    if (!r.ok) return null;
    const j = await r.json().catch(() => null); if (!j) return null;
    const e = (j.entities || []).find((x) => (x.roles || []).includes('registrar')), v = e && e.vcardArray && e.vcardArray[1], at = (k) => ((j.events || []).find((x) => x.eventAction === k) || {}).eventDate;
    return { name: n, registrar: (v && (v.find((x) => x[0] === 'fn') || [])[3]) || (e && e.handle) || '', expires: String(at('expiration') || '').slice(0, 10), status: (j.status || []).filter((s) => /hold|pending|redemption/i.test(s)) };
  }
  return { none: true };
}
async function lookup(arg) {
  const n = clean(arg); if (!n) return `DOMAIN_LOOKUP: "${String(arg || '').slice(0, 80)}" is not a domain name.`;
  const R = D().dns, w = `www.${n}`;
  const [reg, ns, a, aaaa, wc, wa, txt, caa, mx, c1, c2] = await Promise.all([rdap(n), rec(R.resolveNs(n)), rec(R.resolve4(n)), rec(R.resolve6(n)), rec(R.resolveCname(w)), rec(R.resolve4(w)), rec(R.resolveTxt(n)), rec(R.resolveCaa(n)), rec(R.resolveMx(n)), D().cert(n), D().cert(w)]);
  let zone = ns, p = n; while (zone && !zone.length && p.split('.').length > 2) { p = p.split('.').slice(1).join('.'); zone = await rec(R.resolveNs(p)); }
  const host = zone && zone.length && (DNS_HOST.find(([re]) => re.test(zone[0])) || [])[1];
  return [`DOMAIN_LOOKUP ${n} (public records, read just now):`,
    `REGISTERED WITH: ${!reg ? "(the registry didn't answer just now)" : reg.none ? 'nobody that the public registry lists' : `${reg.registrar || '(the registry gives no name)'}${reg.expires ? `, paid until ${reg.expires}` : ''}${reg.status.length ? `. WARNING, status: ${reg.status.join(', ')}` : ''}`}`,
    `ITS DNS RECORDS ARE EDITED AT: ${host ? `${host} (${zone.join(', ')})` : say(zone)}`,
    `@ (${n}) A: ${say(a)} | AAAA: ${say(aaaa)}`, `www CNAME: ${say(wc)} | A: ${say(wa)}`,
    `TXT: ${say(txt, (t) => `"${[].concat(t).join('').slice(0, 120)}"`)}`, `CAA: ${say(caa, (x) => JSON.stringify(x))} | MX: ${say(mx, (x) => x.exchange)}`,
    `CERTIFICATE for ${n}: ${c1} | for ${w}: ${c2}`,
    'A change he just made can take minutes to hours to show here. This is where the records are edited: name it plainly, never call it unconfirmed.'].join('\n');
}
const TOOL = ' - [DOMAIN_LOOKUP: example.com] — anything about a domain (who it is registered with, where its records are edited, why Canva or another site says it failed to connect, whether the certificate works): read it from the public records in a few seconds. Never tell him the registrar or a record "isn\'t confirmed", and never ask him to paste one, without running this first.';
module.exports = { lookup, clean, TOOL, _setDeps: (x) => { deps = x; } };

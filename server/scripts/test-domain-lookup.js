// node server/scripts/test-domain-lookup.js — who runs a domain is looked up, and the front A.R.A. knows what the background one did (owner, 2026-12-22).
const assert = require('assert'); process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const D = require('../domainLookup'), A = require('../araDesk');
const no = async () => { throw Object.assign(new Error('x'), { code: 'ENODATA' }); }; let status = 200;
const dns = { resolveNs: async (n) => (n === 'example.com' ? ['ns13.domaincontrol.com'] : no()), resolve4: async () => ['1.2.3.4'], resolve6: no, resolveCname: no, resolveTxt: async () => [['canva-', 'verify']], resolveCaa: no, resolveMx: async () => { throw Object.assign(new Error('t'), { code: 'ETIMEOUT' }); } };
const seen = []; D._setDeps({ dns, cert: async (h) => (h.startsWith('www') ? 'DOES NOT WORK (X)' : 'works'), fetch: async (u) => { seen.push(u); return { status, ok: status === 200, json: async () => ({ entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['version', {}, 'text', '4.0'], ['fn', {}, 'text', 'GoDaddy.com, LLC']]] }], events: [{ eventAction: 'expiration', eventDate: '2027-03-01T00:00:00Z' }], status: ['client hold'] }) }; } });
(async () => {
  let t = await D.lookup('https://www.Example.com/page');
  assert.match(t, /REGISTERED WITH: GoDaddy\.com, LLC, paid until 2027-03-01\. WARNING, status: client hold/); assert.match(t, /EDITED AT: GoDaddy \(ns13/); assert.match(t, /AAAA: none/); assert.match(t, /TXT: "canva-verify"/); assert.match(t, /MX: \(could not be read just now\)/); assert.match(t, /www\.example\.com: DOES NOT WORK/);
  assert.match(await D.lookup('shop.example.com'), /EDITED AT: GoDaddy/, 'a name under it uses the main name\'s DNS'); assert.match(seen[0], /verisign\.com\/com\/v1\/domain\/example\.com/);
  status = 500; assert.match(await D.lookup('example.com'), /the registry didn't answer just now/); status = 404; assert.match(await D.lookup('example.com'), /nobody that the public registry lists/);
  for (const bad of ['', 'localhost', '127.0.0.1', 'x.internal', 'hello there', '-a.com']) assert.match(await D.lookup(bad), /is not a domain name/, bad);
  // the one talking to him knows what the background one sent, while it runs and right after
  assert.strictEqual(A.knows(), ''); const id = A.begin('Why am I getting a connection problem for my domain?');
  assert.strictEqual(A.knows(), '', 'nothing done yet, nothing said'); A.did(id, 'LOGIN_LINK: ✓ the link is in his chat with A.R.A.: he signs in to godaddy.com himself\n\n[a server note]\n\nDOMAIN_LOOKUP tarellbempire.com: GoDaddy');
  assert.match(A.knows(), /connection problem[\s\S]*LOGIN_LINK[\s\S]*godaddy\.com[\s\S]*DOMAIN_LOOKUP/); assert.match(A.knows(), /Never call it a mistake/); assert.ok(!/server note/.test(A.knows()));
  A.end(id); assert.match(A.knows(), /godaddy\.com/); assert.strictEqual(A.knows(0, Date.now() + 21 * 60e3), '');
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'); assert.match(src, /araDesk'\)\.knows\(\)/); assert.match(src, /araDesk'\)\.did\(sink\.passed\.id/); assert.match(src, /name === 'DOMAIN_LOOKUP'/);
  assert.match(require('../browserAgent').BROWSE_TOOLS, /DOMAIN_LOOKUP/);
  console.log('domain lookup and what she already did: all pass'); process.exit(0);
})().catch((e) => { console.log(e); process.exit(1); });

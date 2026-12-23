// node server/scripts/test-empire-site.js — his website (server/site-empire): every link
// between pages lands on a page, every media file a page uses is in the release list
// (server/site-empire/media.json), and the form endpoint takes good input and refuses bad.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ROOT = path.join(__dirname, '..', 'site-empire');
const media = JSON.parse(fs.readFileSync(path.join(ROOT, 'media.json'), 'utf8'));
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
assert.ok(pages.length >= 30, 'the pages are there');
for (const f of pages) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [, href] of html.matchAll(/href="([^"#]+)"/g)) {
    if (/^(https?:|tel:|mailto:|\/\/)/.test(href) || /fonts\.g/.test(href) || /^media\/|\.css$/.test(href)) continue;
    const target = href === './' ? 'index.html' : href;
    assert.ok(fs.existsSync(path.join(ROOT, target)), `${f} links to ${href}, which isn't a page`);
  }
  for (const [, m] of html.matchAll(/media\/([A-Za-z0-9_.-]+)/g)) assert.ok(media[m], `${f} uses media/${m}, which isn't in media.json (upload it to the release)`);
  assert.ok(html.includes('id="formdlg"') && html.includes('app.js'), `${f} has the form`);
}
// Batch 1 fixes (worker #486): every page has its own description and share tags,
// the site icon is real, the charity "t" is the cross figure, the gym typos are gone,
// the old let-s-do-business address is gone from the pages.
const descs = new Map();
for (const f of pages) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const desc = (html.match(/<meta name="description" content="([^"]+)">/) || [])[1];
  assert.ok(desc && desc.length >= 30 && desc.length <= 170, `${f} has a description of a sensible length`);
  assert.ok(!descs.has(desc), `${f} shares its description with ${descs.get(desc)}`);
  descs.set(desc, f);
  for (const prop of ['og:title', 'og:description', 'og:image', 'og:url']) assert.ok(html.includes(`property="${prop}"`), `${f} has ${prop}`);
  assert.ok(html.includes('content="__SITE__/og.jpg"'), `${f}'s og:image is filled in with the site address`);
  assert.ok(html.includes('rel="icon" href="favicon.ico"') && html.includes('rel="apple-touch-icon"'), `${f} has the site icon`);
  assert.ok(!html.includes('let-s-do-business'), `${f} still links to the old address`);
}
assert.strictEqual(descs.size, pages.length);
for (const f of ['favicon.ico', 'icon-192.png', 'apple-touch-icon.png', 'og.jpg', 'cross-t.svg']) assert.ok(fs.statSync(path.join(ROOT, f)).size > 500, `${f} is there`);
const charity = fs.readFileSync(path.join(ROOT, 'charity.html'), 'utf8');
assert.match(charity, /Resurrec<img class="cross-t" src="cross-t.svg" alt="t">ion<\/h2>/, 'the cross figure is the t in Resurrection');
assert.ok(!/Resurrec\s+ion/.test(charity), 'no gap left in Resurrection');
const gym = fs.readFileSync(path.join(ROOT, 'gym.html'), 'utf8');
assert.ok(!/ppush|aLWAYS/.test(gym) && gym.includes('100 push-ups') && gym.includes('Always stretch before'), 'gym typos fixed');
assert.ok(!fs.existsSync(path.join(ROOT, 'let-s-do-business.html')));
const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
assert.match(css, /\.brand img \{ height: (?:[7-9]\d|\d{3})px/, 'his logo is big in the header (it was 42px)');
assert.match(css, /img\.cross-t \{[^}]*height: \.92em/, 'the cross figure is sized off the font');
// No video tile on the three pages that overflowed sits outside its box.
for (const f of ['charity.html', 'life-insurance-opportunity.html', 'motivation.html']) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [, st] of html.matchAll(/<div class="el md vd" style="([^"]*)"/g)) {
    const g = (k) => parseFloat(st.match(new RegExp(`(?<![-\\w])${k}:(-?[\\d.]+)%`))[1]);
    assert.ok(g('left') >= 0 && g('top') >= 0 && g('left') + g('width') <= 100.001 && g('top') + g('height') <= 100.001, `${f}: a video box sticks out (${st.slice(0, 60)})`);
  }
}
const pj = JSON.parse(fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8'));
assert.ok(pj.every((p) => fs.existsSync(path.join(ROOT, `${p.slug}.html`)) && p.description), 'pages.json matches the files');

// Job #489 (owner, 2026-12-19): contact email, no phone, socials, nav.
const EMAIL = 'tarellburrus@gmail.com';
const IG = 'https://www.instagram.com/tarellb01';
for (const f of pages) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  assert.ok(html.includes(`href="mailto:${EMAIL}"`), `${f} shows the business email`);
  assert.ok(html.includes(`href="${IG}"`), `${f} links his Instagram`);
  const xs = [...html.matchAll(/href="(https?:\/\/(?:www\.)?(?:x|twitter)\.com[^"]*)"/g)].map((m) => m[1]);
  assert.ok(xs.length && xs.every((u) => u === 'https://x.com/TarellB01'), `${f}: X goes to the account in his own Canva design, nowhere else`);
  assert.ok(!/threads/i.test(html) && !html.includes('MAGzZ4to_34'), `${f}: Threads is gone (owner, 2026-12-22)`);
  assert.ok(!/name="phone"|tel:|\(\d{3}\)\s*\d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b/.test(html), `${f} has no phone number or phone field`);
  // Job #519 (owner, 2026-12-22): the header is his TB crown logo and three lines that open Home and Map. Nothing else.
  const head = html.match(/<header class="top">[\s\S]*?<\/header>/)[0];
  assert.deepStrictEqual([...head.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], m[2].replace(/<[^>]+>/g, '')]), [['./', ''], ['./', 'Home'], ['./#tour', 'Map']], `${f}: logo, Home and Map are all the header has`);
  assert.ok(head.includes('src="tb-logo-small.webp"') && head.includes('class="burger"') && (head.match(/<button/g) || []).length === 1, `${f}: his logo and one menu button`);
  // One sign-up, daily, in the footer; "Empire Map" there opens the real map.
  assert.strictEqual((html.match(/data-kind="newsletter"/g) || []).length, 1, `${f} has one newsletter sign-up`);
  assert.ok(/<footer>[\s\S]*News &amp; updates[\s\S]*daily newsletter[\s\S]*<\/footer>/.test(html) && !/weekly news/i.test(html) && !/typeform/i.test(html), `${f}: the footer sign-up is daily, and the broken Typeform is gone`);
  assert.ok(html.includes('<a href="./#tour" data-tour>Empire Map</a>') && !html.includes('href="empire-map.html"'), `${f}: Empire Map opens the map`);
  assert.ok(!/join the empire/i.test(html), `${f}: no Join the Empire button was built`);
}
// Job #517 (owner, 2026-12-22): Marketplace is switched off for now. The file stays, but nothing
// links to it or lists it: no menu, footer, card, button, map place or script.
// marketTraces(html): anything a visitor could click to reach it (any attribute, any way of writing
// the address), and any link, button, heading, list or menu entry named for it. Plain text about other
// people's marketplaces ("sell on Amazon's marketplace") and links to other sites are fine.
const PAGE_REF = /^(?:\.{0,2}\/)*(?:empire\/)?marketplace(?:\.html)?\/?(?:[?#].*)?$/i;
const JS_REF = /['"`](?:\.{0,2}\/)*(?:empire\/)?marketplace(?:\.html)?\/?(?:[?#][^'"`]*)?['"`]|['"`](?:the |empire )?market\s?place['"`]/i;
function marketTraces(html) {
  const out = [];
  for (const [, tag, body] of html.matchAll(/<([a-z][a-z0-9]*)\b([^>]*)>/gi)) {
    for (const m of body.matchAll(/([a-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
      const v = String(m[2] ?? m[3] ?? m[4]).replace(/&#x27;|&#39;/g, "'").trim();
      if (/^(?:https?:)?\/\//i.test(v) && !/^(?:https?:)?\/\/[^/]*(?:tarellbempire|replit\.app)/i.test(v)) continue;
      if (PAGE_REF.test(v.replace(/^(?:https?:)?\/\/[^/]+/i, '')) || (/^on/i.test(m[1]) && JS_REF.test(v))) out.push(`<${tag} ${m[1]}="${v}">`);
    }
  }
  for (const [, tag, inner] of html.matchAll(/<(a|button|h[1-6]|li|option|summary|label)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const text = inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(?:the |our |empire |visit |shop |go to |open |browse )*market\s?place\W*$/i.test(text)) out.push(`<${tag}>${text}`);
  }
  return out;
}
for (const f of pages.filter((x) => x !== 'marketplace.html')) {
  assert.deepStrictEqual(marketTraces(fs.readFileSync(path.join(ROOT, f), 'utf8')), [], `${f} still leads to the Marketplace page or lists it`);
}
{
  const own = fs.readFileSync(path.join(ROOT, 'marketplace.html'), 'utf8');
  assert.ok(own.includes('<meta name="robots" content="noindex">'), 'search engines are told not to list the switched-off page');
  assert.ok(!/<(nav|footer)[\s\S]*?marketplace[\s\S]*?<\/\1>/i.test(own), 'its own menu and footer do not name it either');
  for (const f of pages.filter((x) => x !== 'marketplace.html')) assert.ok(!/name="robots"/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), `${f} can still be found by search engines`);
  for (const f of fs.readdirSync(ROOT).filter((x) => x.endsWith('.js'))) assert.ok(!JS_REF.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), `${f} leads to the Marketplace page`);
  const menu = fs.readFileSync(path.join(ROOT, 'menu.html'), 'utf8');
  const shop = (menu.match(/<h3>Shop<\/h3>([\s\S]*?)<\/div>/) || [])[1] || '';
  assert.ok(shop.includes('href="empire-merch.html"'), 'the Shop group keeps the store');
  // Every other page is still listed on "All pages": only Marketplace is missing.
  const listed = new Set([...menu.matchAll(/href="([^"]+)"/g)].map((m) => (m[1] === './' ? 'index.html' : m[1])));
  assert.deepStrictEqual(pages.filter((f) => !listed.has(f)), ['empire-map.html', 'marketplace.html'], 'All pages lists everything except Marketplace (and the old map address, which now opens the real map)');
  assert.ok(menu.includes('<a href="./#tour" data-tour>Empire Map</a>'), 'All pages has the map');
  // The check itself: what it must catch …
  for (const bad of ['<a href="marketplace.html">x</a>', "<a href='marketplace'>x</a>", '<a href=./marketplace.html#top>x</a>', '<a href="/empire/marketplace/">x</a>',
    '<a href="https://tarellbempire.com/marketplace">x</a>', '<button onclick="location.href=\'marketplace.html\'">x</button>', '<div data-href="marketplace.html">x</div>',
    '<h3>Marketplace</h3>', '<a class="card" href="deals.html"><span>Empire Marketplace</span></a>', '<button>Visit the Market place →</button>']) assert.ok(marketTraces(bad).length, `caught: ${bad}`);
  assert.ok(JS_REF.test("{ id: 'market', href: 'marketplace.html' }") && JS_REF.test("name: 'Marketplace'"), 'a map place for it is caught');
  // … and what it must leave alone.
  for (const ok of ['<p>Sell on Amazon\'s marketplace.</p>', '<a href="https://www.facebook.com/marketplace/">Facebook</a>', '<h2>Demystify the stock market</h2>',
    '<li>List it on a marketplace like Etsy or eBay</li>', '<a href="deals.html">Deals</a>', '<a href="empire-merch.html">Empire Store</a>']) assert.deepStrictEqual(marketTraces(ok), [], `left alone: ${ok}`);
}
{
  // The script that rebuilds the pages from Canva must not bring it back: run it on a tiny design
  // whose Home and Map both say "Marketplace".
  const { spawnSync } = require('child_process');
  const os = require('os');
  if (spawnSync('python3', ['--version']).status !== 0) console.log('NOT CHECKED HERE: the Canva rebuild script (no python3 on this machine)');
  else {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canva-'));
    const src = path.join(__dirname, '..', '..', 'scripts', 'canva-site');
    const el = (text, y) => ({ type: 'text', text, x: 100, y, w: 300, h: 50, size: 30, font: 'Inter', color: '#fff', align: 'left', bold: false, italic: false });
    const page = (idx, title, els = []) => ({ idx, title, pid: `P${idx}`, canva_page: idx + 1, sections: [{ h: 768, els }] });
    const names = ['Marketplace', 'marketplace', 'Deals', 'Consulting', 'Testimonials', 'Lets do business'];
    fs.writeFileSync(path.join(dir, 'pages.json'), JSON.stringify([page(0, 'The Empire', names.map((n, i) => el(n, 150 + i * 90))), page(1, 'Menu'), page(2, 'Empire Map', names.map((n, i) => el(n, 150 + i * 90))), page(3, 'deals'), page(4, 'marketplace', [el('Empire Marketplace', 200)]), page(5, 'Something new'), page(6, 'Lets Do Business'), page(7, 'consulting'), page(8, 'Application assistance'), page(9, 'testimonials')]));
    fs.writeFileSync(path.join(dir, 'media_plan.json'), '{}');
    for (const d of ['web', 'vid']) fs.mkdirSync(path.join(dir, d));
    for (const f of ['style.css', 'app.js']) fs.copyFileSync(path.join(src, f), path.join(dir, f));
    const r = spawnSync('python3', [path.join(src, 'gen.py')], { cwd: dir, encoding: 'utf8', env: { ...process.env, OUT: path.join(dir, 'site') } });
    assert.strictEqual(r.status, 0, `the rebuild script runs: ${r.stderr}`);
    const read = (f) => fs.readFileSync(path.join(dir, 'site', f), 'utf8');
    for (const f of ['index.html', 'menu.html', 'empire-map.html', 'something-new.html']) {
      assert.deepStrictEqual(marketTraces(read(f)), [], `a rebuild puts Marketplace back on ${f}`);
      assert.ok(!read(f).includes('name="robots"'), `a rebuild hides ${f} from search`);
    }
    assert.ok(read('marketplace.html').includes('<meta name="robots" content="noindex">'), 'a rebuild keeps the page, unlisted');
    for (const f of ['index.html', 'menu.html', 'empire-map.html']) assert.ok(!/deals\.html|>\s*deals\s*</i.test(read(f)), `a rebuild puts Deals back on ${f}`);
    for (const f of ['consulting', 'testimonials', 'application-assistance', 'lets-do-business', 'deals']) assert.ok(!fs.existsSync(path.join(dir, 'site', `${f}.html`)), `a rebuild never writes ${f}`);
    for (const f of ['index.html', 'menu.html', 'empire-map.html']) { assert.ok(!/(consulting|testimonials|application-assistance|lets-do-business)\.html/.test(read(f)), `a rebuild links no page he took off (${f})`); assert.ok(read(f).includes('empire-hq.html') && read(f).includes('empire-digital.html'), `a rebuild keeps the new pages (${f})`); }
    assert.ok(read('empire-map.html').includes('<span>Empire Digital</span>') && !/<span>(Consulting|Lets do business)<\/span>/.test(read('empire-map.html')), 'a rebuild uses the new names on the map');
    assert.ok(read('menu.html').includes('href="miscellaneous.html"'), 'a rebuild still lists Miscellaneous');
    assert.ok(read('menu.html').includes('href="something-new.html"'), 'a rebuild still lists other new pages under More');
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
{
  // Job #517: the Charity page's Donate button takes its address from one setting; none set = a marked, unclickable placeholder.
  const PENDING = 'DONATION LINK PENDING — Mr. Burrus to provide';
  const vm = require('vm');
  const html = fs.readFileSync(path.join(ROOT, 'charity.html'), 'utf8');
  const btns = [...html.matchAll(/<a\b[^>]*id="donate-btn"[^>]*>([^<]*)<\/a>/g)];
  assert.strictEqual(btns.length, 1, 'one Donate button');
  assert.ok(!/href=/.test(btns[0][0]) && /\bhidden\b/.test(btns[0][0]) && btns[0][1] === 'Donate', 'the page holds no address, and the button stays hidden until its setting is read (no "pending" flash)');
  assert.ok(!html.includes('DONATION LINK PENDING'), 'the pending line is only ever written by app.js');
  assert.ok(html.indexOf('src="settings.js"') > 0 && html.indexOf('src="settings.js"') < html.indexOf('src="app.js"'), 'the settings load before app.js');
  const settings = fs.readFileSync(path.join(ROOT, 'settings.js'), 'utf8');
  const box = { window: {} }; vm.runInNewContext(settings, box);
  const live = box.window.EMPIRE_SETTINGS.donationUrl;
  assert.strictEqual(typeof live, 'string');
  assert.ok(live === '' || (/^https:\/\/[^\s/]+\.[^\s/]+/.test(live) && !/example|placeholder|test-only|your-?link/i.test(live)), 'donationUrl is empty or a real https address, never a made-up one');
  const holders = fs.readdirSync(ROOT).filter((f) => /\.(html|js)$/.test(f) && /donationUrl\s*:/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  assert.deepStrictEqual(holders, ['settings.js'], 'the address is set in one place');
  // The Charity page has no giving address typed into it (other pages may link PayPal and the like for other things).
  const TYPED = /href="https?:\/\/[^"]*(gofundme|gofund\.me|paypal|cash\.app|givebutter|donorbox|donate)/i;
  assert.ok(!TYPED.test(html), 'charity.html has a donation address typed into it: it belongs in settings.js');
  assert.ok(TYPED.test('<a href="https://gofund.me/x">') && !TYPED.test('<a href="charity.html#donate-btn">'), 'a link to the button itself is fine');
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const button = (value, onPage = true) => { // run the real app.js against a stand-in page
    const a = { textContent: 'Donate', attrs: { hidden: '' }, cls: new Set() };
    const el = { setAttribute: (k, v) => { a.attrs[k] = v; }, removeAttribute: (k) => { delete a.attrs[k]; }, classList: { add: (c) => a.cls.add(c) }, set textContent(t) { a.textContent = t; } };
    const window = { addEventListener() {}, console: { warn: () => { a.warned = true; } } }; if (value !== undefined) window.EMPIRE_SETTINGS = { donationUrl: value };
    const document = { getElementById: (id) => (id === 'donate-btn' && onPage ? el : null), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };
    vm.runInNewContext(appSrc, { window, document, location: { hash: '' }, URL, console: window.console });
    return a;
  };
  for (const none of [undefined, '', '   ', null]) { const a = button(none); assert.ok(a.textContent === PENDING && !a.attrs.href && a.attrs['aria-disabled'] === 'true' && !('hidden' in a.attrs) && a.cls.has('pending') && !a.warned, `no address (${none}) = pending`); }
  for (const bad of ['javascript:alert(1)', 'http://gofund.me/x', 'gofundme', 'DONATION LINK PENDING', 'data:text/html,x', 'https://user@evil.co/x']) { const a = button(bad); assert.ok(a.textContent === PENDING && !a.attrs.href && a.warned, `refused: ${bad}`); }
  const good = button(' https://www.gofundme.com/f/test-only?a=1&b=2 ');
  assert.strictEqual(good.attrs.href, 'https://www.gofundme.com/f/test-only?a=1&b=2');
  assert.ok(good.textContent === 'Donate' && good.attrs.target === '_blank' && good.attrs.rel === 'noopener noreferrer' && !('hidden' in good.attrs) && !good.cls.has('pending') && !('aria-disabled' in good.attrs), 'a real address makes it a working Donate button');
  assert.strictEqual(button(live).attrs.href, 'https://gofund.me/dd910adbf', 'people\'s money goes to the exact address he gave (2026-12-22); when he gives a new one, change settings.js and this line');
  button('https://a.co', false); // the other 38 pages have no button: app.js must still run
}
{
  // Job #518 (owner, 2026-12-22): under the Donate button the Charity page asks for physical items, shipped to
  // the address it always had; the "Money donations" / "Resurrection GoFundme" lines are gone.
  const html = fs.readFileSync(path.join(ROOT, 'charity.html'), 'utf8');
  const main = html.match(/<main>([\s\S]*?)<\/main>/)[1];
  const text = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const OLD = /go\s?fund\s?me|\b(?:money|cash|monetary)\b|item donations/i;
  const under = main.slice(main.indexOf('id="donate-btn"'));
  assert.ok(under.length > 100 && !OLD.test(text(`<a ${under}`)), 'nothing under the Donate button is about money or the GoFundMe');
  for (const bad of ['Resurrection GoFundme', 'Money donations', 'Donations of money', 'Give cash here']) assert.ok(OLD.test(bad), `caught: ${bad}`);
  for (const ok of ['Donate Items We take physical items too. Ship them', 'We gladly accept clothes, food and toys. Mail them to this address']) assert.ok(!OLD.test(ok), `left alone: ${ok}`);
  const give = main.match(/<section\b[^>]*class="give"[\s\S]*?<\/section>/);
  assert.ok(give && main.indexOf(give[0]) > main.indexOf('id="donate-btn"') && main.indexOf(give[0]) < main.indexOf('youtu.be/'), 'the items section sits between the Donate button and the Christmas video');
  assert.ok(/\bitems?\b/i.test(text(give[0])) && /\b(?:ship|send|mail)\b/i.test(text(give[0])) && give[0].includes('<address>'), 'it asks for items, sent to the address in it');
  const addr = [...html.matchAll(/<address>([\s\S]*?)<\/address>/g)].map((m) => m[1]);
  assert.deepStrictEqual(addr, ['45035 Worth Ave #1001<br>California, MD 20619<br>United States'], 'his address, once, exactly as it was on the page');
  assert.strictEqual((html.match(/Worth Ave/g) || []).length, 1, 'the old copy of the address is gone');
  for (const rule of ['.givecard {', '.givelabel {']) assert.ok(css.includes(rule), `style.css has ${rule}`);
  assert.ok(/@media \(max-width: \d+px\) \{ \.givecard \{ grid-template-columns: 1fr/.test(css), 'on a phone the two halves stack');
}
{
  // Job #519: the texts that were links on his own Canva site are links here (the first rebuild had dropped them).
  const want = { 'index.html': ['https://youtube.com/@realliferell', 'charity.html', 'https://x.com/TarellB01'], 'motivation.html': ['https://www.instagram.com/tarelltalks'], 'networking.html': ['1FAIpQLSeX4JwhHoPGFYGRRPpUbjpbTIynoS8DFIsZEveudhC2HXsgHA'],
    'money.html': ['entrepreneurship.html', 'opportunity.html'], 'opportunity.html': ['remote-jobs.html', 'money.html'],
    'discipline.html': ['blueprint.html', 'empire-merch.html'], 'entrepreneurship.html': ['blueprint.html', 'invest.html', '1FAIpQLSdtgNq69m1gey2RVSrF'], 'time-to-get-rich.html': ['blueprint.html', 'invest.html', 'entrepreneurship.html'],
    'remote-jobs.html': ['R1109244', 'R1132810', 'R1114969', 'R1128373', 'R1055334'], 'charity.html': ['https://youtu.be/g44Wt2OkgfU'] };
  for (const [f, list] of Object.entries(want)) {
    const main = fs.readFileSync(path.join(ROOT, f), 'utf8').match(/<main>[\s\S]*<\/main>/)[0], hrefs = [...main.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    for (const w of list) assert.ok(hrefs.some((h) => h.includes(w)), `${f} still links to ${w}`);
  }
  assert.ok(!/8x2dR88d00hc7U72Rp2ZO00/.test(fs.readFileSync(path.join(ROOT, 'blueprint.html'), 'utf8')), 'the Stripe link that was switched off is not on the Blueprint page');
  for (const [id, f] of [['agenda', 'financial-literacy.html'], ['services', 'empire-digital.html']]) { const h = fs.readFileSync(path.join(ROOT, f), 'utf8'); assert.ok(h.includes(`id="${id}"`) && h.includes(`href="#${id}"`), `${f}: #${id} is there`); }
}
{
  // Job #522 (owner, 2026-12-22): Empire Tower is Empire HQ, one business page (Empire Digital) plus Miscellaneous, nothing else on it.
  const { strict } = assert, read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), say = (h) => h.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim();
  const GONE = /empire tower|consulting(?! services\b)|r[eé]sum[eé] ?writing|rewrite your resume|application-assistance|application\s+assistance|testimonials\.html|>testimonials<|lets-do-business|let(&#x27;|'|’)?s do business/i;
  for (const f of fs.readdirSync(ROOT).filter((x) => /\.(html|js|json|css)$/.test(x))) assert.ok(!GONE.test(read(f)), `${f} still says "${(read(f).match(GONE) || [])[0]}"`);
  for (const bad of ['<a href="consulting.html">Services</a>', 'Empire Tower', "Let&#x27;s Do Business", 'Resume Writing', 'Empire Consulting can elevate']) assert.ok(GONE.test(bad), `caught: ${bad}`);
  for (const ok of ['You are encouraged to consult with a licensed professional', 'Empire HQ', 'the Tower to the arch', 'business idea', 'We provide results-driven consulting services designed', 'Schedule a consultation.']) assert.ok(!GONE.test(ok), `left alone: ${ok}`);
  for (const f of ['lets-do-business', 'consulting', 'application-assistance', 'testimonials']) assert.ok(!fs.existsSync(path.join(ROOT, `${f}.html`)), `${f} is off the site`);
  const hq = read('empire-hq.html').match(/<main[\s\S]*<\/main>/)[0], dig = read('empire-digital.html').match(/<main[\s\S]*<\/main>/)[0], misc = read('miscellaneous.html').match(/<main[\s\S]*<\/main>/)[0];
  strict.deepEqual([...hq.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]), ['Empire Digital', 'Miscellaneous'], 'Empire HQ lists two services');
  strict.deepEqual([...hq.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['empire-digital.html', 'miscellaneous.html']);
  assert.ok(!/<video|<iframe|\.mp4|youtu/.test(hq), 'no video on Empire HQ');
  for (const [f, n] of [['empire-hq.html', 'Empire HQ'], ['empire-digital.html', 'Empire Digital'], ['miscellaneous.html', 'Miscellaneous']]) assert.ok(read(f).includes(`<title>${n} — The Empire</title>`) && read(f).includes(`og:title" content="${n} — The Empire"`), `${f}: its title`);
  // Job #525 (owner, 2026-12-22): the blocks on Empire HQ are the buttons, with none inside them and no red; Empire Digital says his old
  // Consulting page's own words again (branch worker/519, consulting.html and the Consulting card of lets-do-business.html).
  const doors = [...hq.matchAll(/<a class="door" href="([^"]+)">([\s\S]*?)<\/a>/g)];
  strict.deepEqual(doors.map((d) => d[1]), ['empire-digital.html', 'miscellaneous.html']);
  for (const [, to, inside] of doors) assert.ok(!/class="[^"]*cta|<button|<a\b|data-form/.test(inside), `no button inside the ${to} block`);
  assert.ok(!/class="cta"/.test(hq) && !/bring me your idea|see how it works/i.test(hq), 'no red button on Empire HQ');
  strict.equal(say(doors[0][2]), 'Empire DigitalArchitects of Corporate Dominance.We provide results-driven consulting services designed to help businesses grow, operate more efficiently, and solve real problems. Our approach is straightforward—identify what’s holding you back, implement proven strategies, and deliver measurable results. Whether it’s improving operations, increasing revenue, or optimizing your systems, we focus on solutions that actually move your business forward.');
  strict.deepEqual([...dig.matchAll(/<(h1|h2|h3|p|button|a)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => say(m[2])), ['Empire Digital',
    'Architects of Corporate Dominance.',
    'We partner with visionary leaders to navigate complexity, accelerate growth, and build enduring market leadership. Precision strategy for the modern enterprise.',
    'Schedule Consultation', 'Explore Services', 'The Empire Methodology', 'Data-driven insight meets executive intuition.',
    'Rigorous Diagnostics', 'We begin by dissecting your current state with uncompromising clarity, utilizing proprietary analytical frameworks to unearth hidden inefficiencies and opportunities.',
    'Bespoke Strategy Design', 'Off-the-shelf solutions fail in complex environments. We engineer custom strategic roadmaps tailored to your unique market position and organizational DNA.',
    'Flawless Execution', 'A strategy is only as good as its implementation. We partner with your leadership teams to ensure seamless execution, driving change management and measurable results.',
    'Initiate the transformation.', "Connect with our senior partners to discuss how Empire Digital can elevate your enterprise's trajectory. All inquiries are treated with strict confidentiality",
    'Contact Us'], 'the old words, all of them, and nothing else');
  for (const f of fs.readdirSync(ROOT).filter((x) => /\.(html|js|json)$/.test(x))) assert.ok(!/find the leaks|finds the leaks|AI fixes them|find my leaks|same leak/i.test(read(f)), `${f}: the wording he turned down`);
  for (const [f, n] of [['empire-hq.html', 'Empire HQ'], ['empire-digital.html', 'Empire Digital']]) assert.ok(say(read(f).match(/name="description" content="([^"]+)"/)[1]) === JSON.parse(read('pages.json')).find((p) => p.name === n).description, `${f}: pages.json has the same description`);
  assert.ok(/<section class="bizend" id="idea">\s*<h2>Bring me your idea<\/h2>[\s\S]*?<form class="lead idea" data-kind="contact">[\s\S]*?name="name"[^>]*required[\s\S]*?name="email"[^>]*required[\s\S]*?name="message"[^>]*required[\s\S]*?name="topic" value="Bring me your idea[^"]*"[\s\S]*?class="hp" name="website"[\s\S]*?<button>[\s\S]*?class="msg"/.test(misc), '"Bring me your idea" sits right on its form');
  strict.equal(say(misc.match(/<p class="creed">[\s\S]*?<\/p>/)[0]), 'Bring ambition to life. Go from concept to conquest. Make the impossible happen. Build what others imagine. Manipulate potential into power. Turn gold into results. Create things history remembers.', 'his card, word for word');
  assert.ok(/<p class="creed">[\s\S]*?<\/p>\s*<p class="mine">/.test(misc), 'the yellow line comes directly below');
  strict.equal(say(misc.match(/<p class="mine">[\s\S]*?<\/p>/)[0]), "Your dreams, my reality. Let's make it happen.");
}
{
  // Job #527 (owner, 2026-12-22): Deals is off the site; one look on every page (the same red glow, a white bar between sections);
  // nothing placed by hand, so nothing can overlap; his own gym picture with every workout on its spot.
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), main = (f) => read(f).match(/<main[\s\S]*?<\/main>/)[0], own = pages.filter((f) => f !== 'empire-map.html');
  const DEALS = /\bdeals?\b/i;
  for (const f of fs.readdirSync(ROOT).filter((x) => /\.(html|js|json|css)$/.test(x))) assert.ok(!DEALS.test(read(f)), `${f} still says "${(read(f).match(DEALS) || [])[0]}"`);
  assert.ok(!fs.existsSync(path.join(ROOT, 'deals.html')), 'the Deals page is gone');
  for (const bad of ['<a href="deals.html">x</a>', "{ id: 'deals' }", 'Empire Deals']) assert.ok(DEALS.test(bad), `caught: ${bad}`);
  for (const ok of ['an ideal place', 'Ideals', 'he dealt with it']) assert.ok(!DEALS.test(ok), `left alone: ${ok}`);
  // one glow, one bar, set once for every section there is
  assert.strictEqual((css.match(/--glow:/g) || []).length, 1, 'one red glow, in one place');
  assert.ok(/\nmain > section \{[^}]*background: var\(--glow\)/.test(css) && /\nmain > section \+ section \{ border-top: 4px solid #fff; \}/.test(css), 'every section has the glow, and a white bar between it and the next');
  assert.ok(/main\.hero-map \{ background: var\(--glow\)/.test(css) && fs.readFileSync(path.join(__dirname, '..', 'routes', 'empireSite.js'), 'utf8').includes('<main class="hero-map">'), 'the newsletter leave page has the same glow');
  assert.ok(!/#2a0d0b|#000317/.test(css + own.map(main).join('')), 'no page keeps a colour of its own');
  for (const f of own) {
    const m = main(f), body = m.replace(/^<main[^>]*>|<\/main>$/g, '').trim();
    assert.ok(/^<section\b[\s\S]*<\/section>$/.test(body), `${f}: everything on it is in a section, so it has the glow and the bars`);
    assert.ok(!/class="(?:el|cv)\b|\sstyle="(?:[^"]*;)?\s*(?:position|left|top|width|height|background)[a-z-]*\s*:/.test(m), `${f}: something on it is placed or coloured by hand`);
  }
  assert.ok(!/\.cv\b|\.el\b/.test(css), 'the placed-by-percent rules are gone');
  // the gym: the picture is there, small enough, and all seven workouts sit inside it on a real page
  const gymMain = main('gym.html'), spots = [...gymMain.matchAll(/<a class="gymspot" href="([a-z-]+\.html)" style="--x:([\d.]+);--y:([\d.]+)">([^<]+)<\/a>/g)].map((x) => [x[4], x[1], +x[2], +x[3]]);
  assert.deepStrictEqual(spots.map((x) => x[0]).sort(), ['Arms', 'Back', 'Boxing', 'Chest', 'Core', 'Full Body', 'Legs']);
  for (const [n, to, x, y] of spots) assert.ok(fs.existsSync(path.join(ROOT, to)) && x > .05 && x < .92 && y > .1 && y < .97, `${n} is on the picture and goes to a page`);
  const at = Object.fromEntries(spots.map(([n, , x, y]) => [n, [x, y]]));
  assert.ok(Math.abs(at.Boxing[0] - .127) < .02 && Math.abs(at.Boxing[1] - .54) < .05, 'Boxing is on the punching bag');
  assert.ok(at.Arms[0] > .74 && at.Legs[0] > .56 && at.Legs[0] < .7, 'Arms is by the weights, Legs in the squat rack');
  for (const f of ['workouts', 'hall', 'dumbbells']) { const s = fs.statSync(path.join(ROOT, 'pics', `${f}.webp`)).size; assert.ok(s > 5000 && s < 250000 && gymMain.includes(`pics/${f}.webp`), `pics/${f}.webp is there, small and used`); }
  // plain misspellings from the Canva pages stay fixed
  const all = own.map(main).join(' ');
  for (const w of [/\bwherer\b/i, /\bestae\b/i, /\bcotrol\b/i, /\badavantage\b/i, /your ife\b/i, /\bTarel\b/]) assert.ok(!w.test(all), `${w} is back`);
  assert.ok(!/<h2[^>]*>\s*<\/h2>/.test(all) && !/href="#"/.test(all), 'no empty title and no link to nowhere');
}
// The mishearing must not exist anywhere in the repo.
{
  const { execSync } = require('child_process');
  const repo = path.join(__dirname, '..', '..');
  const bad = ['tarot', 'bursts@'].join('');
  let hits = '';
  try { hits = execSync(`git grep -il "${bad}" -- . ':!**/node_modules/**'`, { cwd: repo, encoding: 'utf8' }); } catch { hits = ''; }
  assert.strictEqual(hits.trim(), '', `the misheard email shows up in: ${hits}`);
}
{
  // Job #490 (owner, 2026-12-19): the Church page's QR code is gone (he never gave one); the link stays.
  const church = fs.readFileSync(path.join(ROOT, 'church.html'), 'utf8');
  assert.ok(!/bible study[^<]*<br>\s*coming soon/i.test(church), 'the Bible study is no longer "coming soon"');
  assert.ok(!/bible study coming soon/i.test(church + JSON.stringify(pj)), 'nor does its search description say so');
  assert.strictEqual((church.match(/https:\/\/t\.me\/placeholder-empire-bible-study/g) || []).length, 1, 'the placeholder link is in one place (one edit swaps it)');
  assert.ok(/<!-- BIBLE STUDY TELEGRAM LINK: PLACEHOLDER/.test(church), 'the placeholder is labelled');
  assert.ok(church.includes('id="bible-study-link"'), 'the Bible study link stays');
  assert.ok(!fs.existsSync(path.join(ROOT, 'qrcode.js')), 'the QR library is gone');
  for (const f of fs.readdirSync(ROOT).filter((x) => /\.(html|js|css)$/.test(x))) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(!/qrcode|data-qr|class="qr"|\.qr\b|scan the code|QR code/i.test(t), `${f} has no QR code left`);
  }
}
{
  // Job #490: no "Empire OS" anywhere in the site he shows the public (every page, script, style and list).
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(ROOT).filter((x) => !/README\.md$|THREE-LICENSE/.test(x))) {
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(!/empire[\s_-]*os\b/i.test(t), `${path.relative(ROOT, f)} still mentions Empire OS`);
  }
}
{
  // Job #490: Tour the Empire is a real 3D city (Three.js, served from the site itself), with a plain list of the same places.
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(/<button[^>]*data-tour[^>]*>Tour the Empire<\/button>/.test(home), 'home has the Tour the Empire button');
  const tour = home.match(/<dialog id="tourdlg"[\s\S]*?<\/dialog>/);
  assert.ok(tour, 'the tour is on the home page');
  assert.ok(/<canvas class="tour3d"/.test(tour[0]) && tour[0].includes('class="tourlabels"'), 'the tour has its 3D canvas and labels');
  assert.ok(!/<svg class="tourmap"/.test(tour[0]), 'the old flat SVG map is gone');
  const chips = [...tour[0].matchAll(/<a href="([^"]+)" class="bld" data-b="([a-z]+)">([^<]+)<\/a>/g)].map((m) => ({ href: m[1], id: m[2], name: m[3] }));
  assert.ok(chips.length >= 8, 'every place is in the list under the map');
  for (const p of ['charity.html', 'church.html', 'invest.html', 'empire-merch.html']) assert.ok(chips.some((c) => c.href === p), `the map has ${p}`);
  const src = fs.readFileSync(path.join(ROOT, 'tour3d.js'), 'utf8');
  const places = [...src.matchAll(/\{ id: '(\w+)', name: '([^']+)', href: '([^']+)'/g)].map((m) => ({ id: m[1], name: m[2], href: m[3] }));
  assert.deepStrictEqual(places, chips, 'the 3D buildings and the list are the same places');
  // Job #519 (owner, 2026-12-22): nobody waits for the map and one tap goes to the page. The picture of the city and
  // its links are in the page itself; no "Building the city", no fly-in card, no "Go inside".
  const still = [...tour[0].matchAll(/<a class="tlabel st[^"]*" href="([^"]+)" style="--wx:-?[\d.]+;--wy:-?[\d.]+;--tx:-?[\d.]+;--ty:-?[\d.]+">([^<]+)<\/a>/g)].map((m) => ({ href: m[1], name: m[2] }));
  assert.deepStrictEqual(still, places.map(({ href, name }) => ({ href, name })), 'every building is a link in the picture that shows while the 3D city gets ready');
  for (const f of ['tour-wide.webp', 'tour-tall.webp', 'tb-logo.webp', 'tb-logo-small.webp']) { const s = fs.statSync(path.join(ROOT, f)).size; assert.ok(s > 5000 && s < 200000, `${f} is there and small`); }
  const mapCode = home + src + fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  for (const gone of [/building (the city|map)/i, /go inside(?! *"? *\()/i, /tourload/, /tourpanel/, /focusOn/]) assert.ok(!gone.test(mapCode.replace(/\/\/[^\n]*/g, '')), `${gone} is out of the map`);
  assert.ok(/if \(id\) go\(PLACES\.find/.test(src) && /location\.href = href/.test(src), 'a tap on a building goes to its page');
  assert.ok(/location\.replace\("\.\/#tour"\)/.test(fs.readFileSync(path.join(ROOT, 'empire-map.html'), 'utf8')), 'the old Empire Map address opens the same map');
  for (const p of places) assert.ok(fs.existsSync(path.join(ROOT, p.href)), `${p.name} goes to a real page`);
  for (const p of places) assert.ok(new RegExp(`case '${p.id}':`).test(src), `${p.name} has its own 3D building`);
  assert.ok(src.includes("from './vendor/three.module.min.js'") && fs.existsSync(path.join(ROOT, 'vendor', 'three.module.min.js')), 'Three.js is served from the site itself');
  assert.ok(fs.readFileSync(path.join(ROOT, 'vendor', 'RoomEnvironment.js'), 'utf8').includes("from './three.module.min.js'"), 'the vendored helper imports the local Three.js (no bare "three")');
  assert.ok(!/from 'three'|https?:\/\//.test(src.replace(/\/\/[^\n]*/g, '')), 'tour3d.js loads nothing from outside the site');
  // Job #491: the city is modelled, never built from stock shapes (no boxes, cylinders, circles, rings, spheres…).
  assert.ok(/export const PRIMITIVES = \[[^\]]*'BoxGeometry'[^\]]*'CylinderGeometry'[^\]]*'CircleGeometry'/.test(src) && src.includes('audit()'), 'the tour lists the banned stock shapes and can audit its own scene');
  const BANNED = /THREE\.(Box|Cylinder|Circle|Ring|Sphere|Cone|Torus|TorusKnot|Plane|Capsule|Icosahedron|Octahedron|Dodecahedron|Tetrahedron|Polyhedron|Tube)(Buffer)?Geometry\b/;
  for (const f of ['tour3d.js', 'tourkit.js', 'tourcity.js']) {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const hit = code.match(BANNED);
    assert.ok(!hit, `${f} builds a stock primitive shape (${hit && hit[0]})`);
    for (const m of code.matchAll(/from\s+'([^']+)'/g)) assert.ok(/^\.\/[\w./-]+\.js$/.test(m[1]), `${f} imports ${m[1]} from outside the site`);
    assert.ok(!/https?:\/\//.test(code), `${f} loads nothing from outside the site`);
  }
  // the check itself: a banned shape is caught, the names in the PRIMITIVES list are not
  assert.ok(BANNED.test('new THREE.CylinderGeometry(1, 1, 2)') && BANNED.test('new THREE.CircleGeometry(4)') && !BANNED.test("['BoxGeometry', 'CylinderGeometry']") && !BANNED.test('new THREE.ExtrudeGeometry(s)'), 'the primitive check catches stock shapes only');
  // Job #497 (owner, 2026-12-19): he approved the SECOND city (#491, commit 49bff67, built in
  // tourkit.js / tourcity.js) and rejected the third (#492's Poly Haven kit loaded as a .glb). The
  // approved one stays until he says otherwise: merging #492 or its kit loader back fails here.
  assert.ok(fs.existsSync(path.join(ROOT, 'tourkit.js')) && src.includes("from './tourkit.js'"), 'the approved city (#491) is built from tourkit.js');
  assert.ok(!/KIT_FILE|GLTFLoader|\.glb\b/.test(src.replace(/\/\/[^\n]*/g, '')), 'the rejected third city (#492, .glb kit) is not back in tour3d.js');
  assert.ok(!fs.existsSync(path.join(ROOT, 'vendor', 'GLTFLoader.js')), 'the rejected third city\'s GLTF loader is not back');
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(app.includes('data-tour') && app.includes('tour3d.js') && app.includes("classList.add('flat')"), 'app.js opens the 3D tour and falls back to the list');
  assert.ok(!/(^|[^.\w])import\s*\(/.test(app.replace("'return import(u)'", '')), 'app.js has no bare import() an old browser would choke on (forms must keep working)');
}
const sent = [], list = new Set(), gotIt = new Set(); let listDown = false, mailDown = false;
delete process.env.EMPIRE_SITE_URL; delete process.env.PUBLIC_URL; delete process.env.REPLIT_DOMAINS;
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === '../syncStore') return { upsertSyncRow: async (t, id, d) => { sent.push({ t, d }); }, newId: () => 'x' };
  if (req === '../newsletter') return { ...load.call(this, req, parent, ...rest), subscribe: async (email) => { if (listDown) throw new Error('db down'); const isNew = !list.has(email); list.add(email); return { email: email.toLowerCase(), token: 'a'.repeat(40), isNew, owed: isNew || !gotIt.has(email) }; }, emailed: async (e) => { gotIt.add(e); } };
  if (req === '../google') return { gmailSend: async (m) => { if (mailDown) throw new Error('google is out'); sent.push({ mail: m }); } };
  if (req === '../telegram') return { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendMessage: async (c, t) => { sent.push({ t }); } }) };
  return load.call(this, req, parent, ...rest);
};
const { router, SAFE, sendConfirmation, confirmationFor, resetLimit } = require('../routes/empireSite');
assert.ok(SAFE.test('MAG_nndPcYQ.webp') && !SAFE.test('../x.webp') && !SAFE.test('a.html'));
const express = require('express');
const app = express();
app.use('/empire', router);
const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}/empire`;
  const post = (b) => fetch(`${base}/api/form`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  try {
    let r = await fetch(`${base}/motivation`); assert.strictEqual(r.status, 200);
    let html = await r.text();
    assert.ok(!html.includes('__SITE__'), 'the site address is filled in');
    assert.ok(html.includes(`content="http://127.0.0.1:${srv.address().port}/empire/og.jpg"`), 'og:image is a full address');
    assert.ok(html.includes(`property="og:url" content="http://127.0.0.1:${srv.address().port}/empire/motivation"`));
    r = await fetch(`${base}/`); html = await r.text();
    assert.ok(html.includes(`og:url" content="http://127.0.0.1:${srv.address().port}/empire/"`), 'home page og:url');
    r = await fetch(`${base}/charity.html`); assert.strictEqual(r.status, 200); assert.ok((await r.text()).includes('cross-t.svg'));
    r = await fetch(`${base}/cross-t.svg`); assert.strictEqual(r.status, 200); assert.match(r.headers.get('content-type'), /svg/);
    r = await fetch(`${base}/favicon.ico`); assert.strictEqual(r.status, 200);
    r = await fetch(`${base}/style.css`); assert.strictEqual(r.status, 200); assert.match(r.headers.get('content-type'), /css/);
    r = await fetch(`${base}/no-such-page`); assert.strictEqual(r.status, 404);
    // Walk the served site from Home the way a visitor (or a search engine) would: every page is reached, Marketplace never.
    {
      const seen = new Set(); let html = 0; const queue = [`${base}/`];
      while (queue.length) {
        const url = queue.shift(); if (seen.has(url)) continue; seen.add(url);
        const res = await fetch(url); assert.strictEqual(res.status, 200, url);
        if (!/html/.test(res.headers.get('content-type'))) continue;
        html++;
        for (const [, h] of (await res.text()).replace(/<link\b[^>]*>/g, '').matchAll(/href=["']([^"'#]+)/g)) {
          const u = new URL(h, url); u.hash = '';
          if (u.href.startsWith(`${base}/`)) queue.push(u.href);
        }
      }
      assert.ok(![...seen].some((u) => /marketplace/i.test(u)), 'no path of clicks from Home reaches Marketplace');
      assert.strictEqual(html, pages.length - 2, 'every other page is still reachable from Home (the old map address only forwards)');
      r = await fetch(`${base}/marketplace`); assert.strictEqual(r.status, 200, 'the page file still opens by its own address');
    }
    r = await fetch(`${base}/../package.json`); assert.notStrictEqual(r.status, 200);
    for (const [old, now] of [['let-s-do-business', 'empire-hq'], ['lets-do-business', 'empire-hq'], ['consulting', 'empire-digital'], ['application-assistance', 'empire-digital'], ['testimonials', 'empire-digital'], ['deals', '']]) for (const end of ['', '.html', '/']) {
      r = await fetch(`${base}/${old}${end}`, { redirect: 'manual' });
      assert.strictEqual(r.status, 301, old + end); assert.strictEqual(r.headers.get('location'), `/empire/${now}`);
    }
    for (const p of ['empire-hq', 'empire-digital', 'miscellaneous']) { r = await fetch(`${base}/${p}`); assert.strictEqual(r.status, 200, p); }
    for (const p of ['constructor', '__proto__', 'nope']) { r = await fetch(`${base}/${p}`, { redirect: 'manual' }); assert.strictEqual(r.status, 404, p); }
    // A forged Host can't put markup into the page.
    const { siteUrl } = require('../routes/empireSite');
    const fake = (h, p) => ({ baseUrl: '/empire', protocol: 'http', get: (k) => ({ host: h, 'x-forwarded-proto': p })[k.toLowerCase()] });
    assert.strictEqual(siteUrl(fake('evil"><script>', 'https')), '/empire');
    assert.strictEqual(siteUrl(fake('lulrell.replit.app', 'https')), 'https://lulrell.replit.app/empire');
    assert.strictEqual(siteUrl(fake('a.b', 'javascript')), 'https://a.b/empire');
    process.env.EMPIRE_SITE_URL = 'https://x.example/empire/';
    assert.strictEqual(siteUrl(fake('a.b', 'https')), 'https://x.example/empire');
    delete process.env.EMPIRE_SITE_URL;
    r = await fetch(base, { redirect: 'manual' }); assert.strictEqual(r.status, 301);
    r = await post({ kind: 'contact', topic: 'RSVP — Financial Literacy', name: 'Jay', phone: '240-555-0100', message: 'Two seats' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(sent[0].t, 'site_leads');
    assert.match(sent[1].t, /RSVP — Financial Literacy[\s\S]*Jay[\s\S]*240-555-0100[\s\S]*Two seats/);
    // A form with an email gets the fixed confirmation; the visitor's own words never go in it.
    r = await post({ kind: 'contact', topic: 'Apply Here — Opportunity', name: 'Buy cheap pills at spam.example', email: 'Visitor@Example.com', message: 'click http://spam.example' });
    assert.strictEqual(r.status, 200);
    await new Promise((ok) => setTimeout(ok, 50));
    let mails = sent.filter((x) => x.mail);
    assert.strictEqual(mails.length, 1, 'one confirmation email');
    assert.strictEqual(mails[0].mail.to, 'visitor@example.com');
    assert.ok(!/spam|pills|Opportunity/i.test(mails[0].mail.subject + mails[0].mail.body), 'nothing the visitor typed is in the email');
    assert.ok(!sent.some((x) => x.mail && x.mail.to === 'b@x.co'), 'phone-only and bot forms get no email');
    r = await post({ kind: 'contact', name: 'Again', email: 'visitor@example.com' });
    await new Promise((ok) => setTimeout(ok, 50));
    assert.strictEqual(sent.filter((x) => x.mail).length, 1, 'one contact confirmation per address a day');
    // The daily newsletter: saved on its own list, he is told, and the visitor gets one real email with a way off.
    process.env.PUBLIC_URL = 'https://srv.example';
    r = await post({ kind: 'newsletter', email: 'visitor@example.com' }); delete process.env.PUBLIC_URL; assert.deepStrictEqual(await r.json(), { ok: true, emailed: true });
    const nl = sent.filter((x) => x.mail)[1].mail;
    assert.ok(nl.to === 'visitor@example.com' && /daily newsletter/.test(nl.body) && nl.body.includes(`https://srv.example/empire/unsubscribe?t=${'a'.repeat(40)}`), 'the newsletter email goes out even after a contact form, with the unsubscribe link on the server\'s own address');
    assert.ok(!sent.some((x) => x.t === 'site_leads' && x.d.kind === 'newsletter') && sent.some((x) => /daily newsletter sign-up.*visitor@example\.com/.test(x.t || '')), 'on the list, and he hears about it');
    const before = sent.length; r = await post({ kind: 'newsletter', email: 'visitor@example.com' });
    assert.deepStrictEqual([await r.json(), sent.length], [{ ok: true }, before], 'signing up twice: no second email, no second message to him');
    listDown = true; { const quiet = console.error; const said = []; console.error = (...a) => said.push(a.join(' ')); r = await post({ kind: 'newsletter', email: 'new@example.com' }); console.error = quiet;
      assert.ok(r.status === 503 && !(await r.json()).ok && sent.length === before && said.some((x) => /empire site failed: saving a newsletter sign-up/.test(x)), 'not saved = the visitor is told, no email claims otherwise, and it is logged'); } listDown = false;
    { // the email couldn't go: the page says so, and the next try sends it, without a second message to him
      const quiet = console.error; console.error = () => {}; mailDown = true; resetLimit();
      r = await post({ kind: 'newsletter', email: 'later@example.com' }); assert.deepStrictEqual(await r.json(), { ok: true, emailed: false }); mailDown = false; console.error = quiet;
      const n0 = sent.length; r = await post({ kind: 'newsletter', email: 'later@example.com' }); assert.deepStrictEqual(await r.json(), { ok: true, emailed: true });
      assert.ok(sent.length === n0 + 1 && sent[n0].mail.to === 'later@example.com', 'the owed email went out, once');
    }
    assert.ok(/daily newsletter/.test(confirmationFor({ kind: 'newsletter' }).body) && /Reply/.test(confirmationFor({ kind: 'newsletter' }).body), 'no address known: the email says to reply');
    r = await fetch(`${base}/unsubscribe?t=${'a'.repeat(40)}`); html = await r.text(); assert.ok(r.status === 200 && /<form method="post"/.test(html), 'opening the link asks first (mail scanners open every link)');
    r = await fetch(`${base}/unsubscribe?t="><script>`); assert.ok(r.status === 400 && !(await r.text()).includes('<script>'), 'a made-up link shows nothing of itself');
    // A failed send is logged for the sentinel and the address can try again.
    const errs = []; const ce = console.error; console.error = (...a) => errs.push(a.join(' '));
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'fail@x.co' }, { gmailSend: async () => { throw new Error('google not linked'); } }), 'failed');
    console.error = ce;
    assert.ok(errs.some((e) => /empire site failed: confirmation email: google not linked/.test(e)));
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'fail@x.co' }, { gmailSend: async () => {} }), 'sent', 'retry after a failure works');
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: 'a@b.co, victim@x.co' }), 'skipped', 'never two recipients');
    assert.strictEqual(await sendConfirmation({ kind: 'contact', email: '' }), 'skipped');
    resetLimit();
    assert.strictEqual((await post({ kind: 'contact', name: 'No way to reach' })).status, 400);
    assert.strictEqual((await post({ kind: 'newsletter', email: 'bad' })).status, 400);
    const n = sent.length;
    assert.strictEqual((await post({ kind: 'contact', name: 'bot', email: 'b@x.co', website: 'spam' })).status, 200);
    assert.strictEqual(sent.length, n, 'the hidden field drops bots quietly');
    resetLimit();
    for (let i = 0; i < 6; i++) await post({ kind: 'newsletter', email: `a${i}@x.co` });
    assert.strictEqual((await post({ kind: 'newsletter', email: 'z@x.co' })).status, 429, 'rate limited');
    console.log('empire site: all checks passed');
    srv.close(); process.exit(0);
  } catch (e) { console.error(e); srv.close(); process.exit(1); }
});

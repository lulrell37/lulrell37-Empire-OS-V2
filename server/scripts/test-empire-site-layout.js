// node server/scripts/test-empire-site-layout.js — every page of his website at sixteen widths, phone to wide screen, in a real Chrome
// (job #527, owner 2026-12-22: "nothing should be overlapping"). No text, picture or button on another, nothing cut off or off the
// screen, the same red glow and white bars on every section, no word too dark to read; the gym picture with its seven workouts, each a
// tap that opens its page; Deals opens Home. ~2 min. NOT RUN (exit 77) with no Chrome or no way to fetch the site's media.
// RUNNER LIMIT: 600 s
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@127.0.0.1:1/x';
const chrome = process.env.CHROME_PATH || ['/repl/tools/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
if (!chrome) { console.log('no Chrome on this machine'); process.exit(77); }
const WebSocket = require('ws'), express = require('express'), site = require('../routes/empireSite'), { CLASHES, LOOK } = require('./empire-site-look');
const ROOT = path.join(__dirname, '..', 'site-empire'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms, what) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`waited ${ms} ms for: ${what}`); await wait(40); } };
(async () => {
  const media = new Set(fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).flatMap((f) => [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/media\/([\w-]+\.(?:webp|svg|mp4))/g)].map((m) => m[1])));
  try { await site.ensureMedia('MAGzNoLRsV4.webp'); } catch (e) { console.log(`the site's media can't be fetched here (${e.message})`); process.exit(77); }
  for (const m of media) if (!/\.mp4$/.test(m)) await site.ensureMedia(m);
  const app = express(); app.use('/empire', site.router);
  const srv = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); }), base = `http://127.0.0.1:${srv.address().port}/empire/`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-look-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  const done = (code) => { proc.kill('SIGKILL'); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(code); }, 200); };
  process.on('uncaughtException', (e) => { console.error('FAIL', e.stack); done(1); });
  try {
    const port = await until(() => { try { return fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { return null; } }, 15000, 'Chrome');
    const open = async (phone) => {
      const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl), waiting = new Map(); let id = 0;
      const errors = []; await new Promise((r) => ws.on('open', r));
      ws.on('message', (m) => { const d = JSON.parse(m); if (d.id) { const p = waiting.get(d.id); waiting.delete(d.id); if (d.error) p[1](new Error(d.error.message)); else p[0](d.result); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); });
      const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
      await send('Page.enable'); await send('Runtime.enable'); if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
      const size = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: phone });
      const run = async (expr) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
      const go = async (p) => { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: base + p }); await until(() => run(`return document.readyState!=='loading' && location.href.startsWith(${JSON.stringify(base)})`).catch(() => false), 20000, p);
        await run(`document.querySelectorAll('video').forEach(v=>{v.removeAttribute('autoplay');v.pause()}); for(const i of document.images) i.loading='eager'; await document.fonts.ready; await Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})))`); };
      const tap = async (x, y) => { if (phone) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); };
      return { size, run, go, tap, errors };
    };
    const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && f !== 'empire-map.html'), jobs = [true, false].flatMap((phone) => pages.map((f) => [phone, f])), bad = []; let looked = 0;
    await Promise.all([true, true, false, false].map(async (phone) => {
      const g = await open(phone);
      for (let i; (i = jobs.findIndex((j) => j[0] === phone)) >= 0;) {
        const [[, f]] = jobs.splice(i, 1), widths = phone ? [320, 360, 375, 390, 414, 430, 600, 699] : [701, 768, 861, 1024, 1366, 1440, 1920, 2560], h = phone ? 812 : 900;
        await g.size(widths[2], h); await g.go(f);
        for (const w of widths) {
          await g.size(w, h); await wait(90); looked++;
          const [n, clash] = await g.run(CLASHES), look = await g.run(LOOK), end = await g.run(`scrollTo({top:1e6,behavior:'instant'}); const q=document.querySelector('footer').getBoundingClientRect(), m=document.querySelector('main').getBoundingClientRect(); return [Math.round(q.bottom-innerHeight),Math.round(q.top-m.bottom),[...document.images].filter(i=>!i.naturalWidth).map(i=>i.getAttribute('src'))]`);
          if (!n) bad.push(`${f} at ${w}: nothing on it`); for (const x of [...clash, ...look]) bad.push(`${f} at ${w}: ${x}`);
          if (Math.abs(end[0]) > 1 || Math.abs(end[1]) > 1) bad.push(`${f} at ${w}: a gap at the footer (${end})`); if (end[2].length) bad.push(`${f}: a picture that doesn't load: ${end[2]}`);
        }
        if (g.errors.length) bad.push(`${f}: script error ${g.errors.splice(0)}`);
      }
    }));
    assert.deepStrictEqual(bad, [], `${bad.length} things to fix`); assert.strictEqual(looked, pages.length * 16);
    console.log(`PASS ${pages.length} pages at 16 widths: nothing overlaps, one glow, white bars, readable`);
    // the check itself really catches what it is for
    const g = await open(false); await g.size(1440, 900);
    const broke = async (f, js, probe, what) => { await g.go(f); assert.deepStrictEqual(probe === LOOK ? await g.run(LOOK) : (await g.run(CLASHES))[1], []); const r = await g.run(`${js}; ${probe}`); assert.ok((probe === LOOK ? r : r[1]).length, `caught: ${what}`); };
    await broke('financial-literacy.html', `{const t=document.querySelector('.agenda time'), h=document.querySelector('.agenda h3'); t.style.cssText='position:relative;left:'+(h.getBoundingClientRect().left-t.getBoundingClientRect().left+20)+'px'}`, CLASHES, 'a time on a title');
    await broke('gym.html', `document.querySelector('.gymspot[href="core.html"]').style.setProperty('--x', .4); document.querySelector('.gymspot[href="core.html"]').style.setProperty('--y', .52)`, CLASHES, 'one workout on another');
    await broke('invest.html', `document.querySelectorAll('main > section')[1].style.marginTop='-300px'`, CLASHES, 'a section pulled over the one above');
    await broke('discipline.html', `document.querySelectorAll('main > section')[1].style.borderTop='0'`, LOOK, 'a missing bar'); await broke('discipline.html', `document.querySelector('main > section').style.background='#111'`, LOOK, 'a grey section'); await broke('time-to-get-rich.html', `document.querySelector('main p').style.color='#000'`, LOOK, 'black words'); await broke('time-to-get-rich.html', `document.querySelector('.two h2').style.fontSize='90px'`, LOOK, 'a word broken in half');
    // the gym picture: seven workouts inside it, big enough for a finger, each opens its page (phone and computer)
    for (const phone of [true, false]) {
      const m = await open(phone);
      for (const W of phone ? [320, 375, 600] : [701, 1024, 1440, 2560]) {
        await m.size(W, 850); await m.go('gym.html');
        const s = await m.run(`const p=document.querySelector('.gympic').getBoundingClientRect(), i=document.querySelector('.gympic img'); return [i.naturalWidth, [...document.querySelectorAll('.gymspot')].map(e=>{ const r=e.getBoundingClientRect(); return [e.textContent, r.left>=p.left&&r.right<=p.right&&r.top>=p.top&&r.bottom<=p.bottom, r.height>=20&&r.width>=36]; })]`);
        assert.ok(s[0] > 1000 && s[1].length === 7 && s[1].every((x) => x[1] && x[2]), `gym at ${W}: ${JSON.stringify(s)}`);
      }
      await m.size(phone ? 375 : 1366, phone ? 812 : 768);
      for (const name of ['boxing', 'chest', 'core', 'legs', 'arms', 'full-body', 'back']) {
        await m.go('gym.html'); await m.tap(...await m.run(`const e=document.querySelector('.gymspot[href="${name}.html"]'); e.scrollIntoView({block:'center',behavior:'instant'}); const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]`));
        await until(() => m.run(`return location.pathname.endsWith('/${name}.html')`).catch(() => false), 8000, `a tap on ${name}`);
      }
    }
    for (const p of ['deals', 'deals.html', 'deals/']) { await g.go(p); assert.ok(/\/empire\/$/.test(await g.run('return location.href')), 'the old Deals address opens Home'); }
    console.log('PASS the gym picture, the taps, the old Deals address'); console.log('empire site layout: all checks passed'); done(0);
  } catch (e) { console.error('FAIL', e.stack.slice(0, 6000)); done(1); }
})();

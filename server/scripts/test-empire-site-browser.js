// node server/scripts/test-empire-site-browser.js — his website the way a visitor uses it, in a real Chrome (job #519, owner
// 2026-12-22): real taps and clicks on a phone and a computer. The header and its menu on every page, the map (there at once, one
// tap to a page, from everywhere), nothing overlapping in the store, every letter of "Use The Blueprint", every video on the wall,
// the sign-up's own words. ~5 min. NOT RUN (exit 77) with no Chrome or no way to fetch the site's media.
// RUNNER LIMIT: 900 s
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@127.0.0.1:1/x';
const chrome = process.env.CHROME_PATH || ['/repl/tools/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x));
if (!chrome) { console.log('no Chrome on this machine'); process.exit(77); }
const WebSocket = require('ws'), express = require('express'), N = require('../newsletter'), site = require('../routes/empireSite');
let answer = null; N.subscribe = async (e) => { if (answer === 'down') throw new Error('test: down'); return { email: e, token: 'a'.repeat(40), isNew: false }; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Every line of text and every picture in the page's own part: which ones sit on each other, leave the screen or get cut off (job #522).
const CLASHES = `const out=[], B=[]; scrollTo(0,0); const w=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT);
  for(let n;(n=w.nextNode());){ if(!n.data.trim()||!n.parentElement.getClientRects().length) continue; const r=document.createRange(); r.selectNodeContents(n); const lines=[]; for(const q of r.getClientRects()){ const l=lines[lines.length-1]; if(l&&Math.abs(l.top-q.top)<2) l.right=Math.max(l.right,q.right); else if(q.width>1) lines.push({left:q.left,right:q.right,top:q.top,h:q.height}); }
    for(const l of lines){ const b={what:n.data.trim().slice(0,30),l:l.left,r:l.right,t:l.top+l.h*.2,b:l.top+l.h*.8,n}; B.push(b); if(b.l<-1||b.r>document.documentElement.clientWidth+1) out.push(b.what+' leaves the screen');
      for(let p=n.parentElement;p&&p.tagName!=='BODY';p=p.parentElement){ const c=getComputedStyle(p), q=p.getBoundingClientRect(), box=c.overflow!=='visible'||c.borderTopWidth!=='0px'||p.matches('.cta,.door,.dream,.idea'); if(box&&(b.l<q.left-1||b.r>q.right+1||b.t<q.top-1||b.b>q.bottom+1)) out.push(b.what+' is outside its box'); } } }
  for(const i of document.querySelectorAll('main img')){ const q=i.getBoundingClientRect(); if(q.width) B.push({what:'picture '+i.getAttribute('src'),l:q.left,r:q.right,t:q.top,b:q.bottom}); }
  for(const e of document.querySelectorAll('main .cta, main .idea input:not(.hp):not([type=hidden]), main .idea textarea, main .idea button')){ const q=e.getBoundingClientRect(); B.push({what:'button '+e.textContent,l:q.left,r:q.right,t:q.top,b:q.bottom,e}); }
  for(let i=0;i<B.length;i++) for(let j=i+1;j<B.length;j++){ const a=B[i],b=B[j]; if((b.e&&a.n&&b.e.contains(a.n))||(a.e&&b.n&&a.e.contains(b.n))) continue; if(Math.min(a.r,b.r)-Math.max(a.l,b.l)>1&&Math.min(a.b,b.b)-Math.max(a.t,b.t)>1) out.push(a.what+' x '+b.what); }
  if(document.documentElement.scrollWidth>document.documentElement.clientWidth+1) out.push('the page scrolls sideways'); return [B.length,out]`;
const until = async (fn, ms, what) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`waited ${ms} ms for: ${what}`); await wait(60); } };
(async () => {
  try { await site.ensureMedia('VAHEPYT6tjw.mp4'); } catch (e) { console.log(`the site's media can't be fetched here (${e.message})`); process.exit(77); }
  for (const m of fs.readFileSync(path.join(__dirname, '..', 'site-empire', 'motivation.html'), 'utf8').matchAll(/media\/([\w-]+\.mp4)/g)) await site.ensureMedia(m[1]);
  const app = express(); app.set('trust proxy', true); app.use('/empire', site.router);
  const srv = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); }), base = `http://127.0.0.1:${srv.address().port}/empire/`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-web-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  const done = (code) => { proc.kill('SIGKILL'); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(code); }, 200); };
  process.on('uncaughtException', (e) => { console.error('FAIL', e.stack); done(1); });
  try {
    const port = await until(() => { try { return fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { return null; } }, 15000, 'Chrome');
    const open = async (w, h) => { // one tab with a finger (phone) or a mouse
      const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl), waiting = new Map(); let id = 0;
      const errors = []; await new Promise((r) => ws.on('open', r));
      ws.on('message', (m) => { const d = JSON.parse(m); if (d.id) { const p = waiting.get(d.id); waiting.delete(d.id); if (d.error) p[1](new Error(d.error.message)); else p[0](d.result); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); });
      const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
      await send('Page.enable'); await send('Runtime.enable'); const phone = w < 700;
      const size = (W, H) => send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: phone }); await size(w, h);
      if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
      const run = async (expr) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
      const go = async (p) => { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: base + p }); await until(() => run(`return document.readyState==='complete' && location.href.startsWith(${JSON.stringify(base)})`).catch(() => false), 20000, p); await run('await document.fonts.ready'); };
      const tap = async (x, y) => {
        if (phone) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); return; }
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
      };
      const at = (sel) => run(`const e=document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({block:'center',behavior:'instant'}); const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]`);
      return { send, run, go, tap, size, errors, tapOn: async (sel) => tap(...await at(sel)), url: () => run('return location.href'), landed: (p) => until(() => run(`return location.pathname.endsWith(${JSON.stringify(p)}) && document.readyState!=='loading'`).catch(() => false), 15000, `the page ${p}`) };
    };
    const pages = fs.readdirSync(path.join(__dirname, '..', 'site-empire')).filter((f) => f.endsWith('.html') && f !== 'empire-map.html');
    for (const [w, h] of [[1366, 768], [390, 844]]) {
      const where = w < 700 ? 'phone' : 'computer', g = await open(w, h);
      // the header, everywhere
      for (const f of pages) {
        await g.go(f);
        const s = await g.run(`const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'}; const H=document.querySelector('header.top'); const logo=H.querySelector('.brand img').getBoundingClientRect(), b=H.querySelector('.burger').getBoundingClientRect();
          return {shown:[...H.querySelectorAll('a,button')].filter(vis).length, logo:[logo.left,logo.height], b:[b.right,b.width,b.height], wide:document.documentElement.scrollWidth-document.documentElement.clientWidth, loaded:H.querySelector('.brand img').naturalWidth}`);
        assert.ok(s.shown === 2 && s.logo[0] < 80 && s.logo[1] >= 70 && s.loaded > 0 && s.b[0] > w - 80 && s.b[1] >= 44 && s.b[2] >= 44 && s.wide <= 1, `${where} ${f}: only the logo (big, left) and the three lines (right): ${JSON.stringify(s)}`);
      }
      // every link and button on every page can really be tapped: some point of it is on top, not under something else
      for (const f of pages) {
        await g.go(f);
        const dead = await g.run(`const out=[]; for(const e of document.querySelectorAll('main a, main button, main [data-form]')){ if(e.hidden) continue; e.scrollIntoView({block:'center',behavior:'instant'}); let hit=false; for(const r of [...e.getClientRects(),...[...e.children].flatMap(c=>[...c.getClientRects()])]){ for(let y=.1;y<1&&!hit;y+=.2) for(let x=.05;x<1&&!hit;x+=.05){ const q=document.elementFromPoint(r.left+r.width*x,r.top+r.height*y); if(q&&(e===q||e.contains(q))) hit=true; } if(hit) break; } if(!hit) out.push((e.textContent.trim()||e.getAttribute('aria-label')||e.outerHTML).slice(0,60)); } return out`);
        assert.deepStrictEqual(dead, [], `${where} ${f}: links nobody can tap`);
      }
      await g.go('church.html'); await g.tapOn('.burger');
      assert.deepStrictEqual(await g.run(`return [...document.querySelectorAll('#topmenu > *')].filter(e=>e.getBoundingClientRect().height>0).map(e=>e.textContent)`), ['Home', 'Map'], `${where}: the menu is Home and Map`);
      await g.tap(w / 2, h - 60); assert.ok(!await g.run(`return document.body.classList.contains('open')`), `${where}: a tap elsewhere closes it`);
      // Map in the menu, from another page: the map is open, picture and links there before any 3D
      const mapUp = () => g.run(`const d=document.getElementById('tourdlg'); if(!d||!d.open) return false; const L=[...d.querySelectorAll('.tlabel')].filter(e=>e.getBoundingClientRect().width>0); return L.length===13 && !/building the|loading|please wait/i.test(d.innerText)`).catch(() => false);
      await g.tapOn('.burger'); await g.tapOn('#topmenu a[href="./#tour"]'); await until(mapUp, 6000, 'the map from the menu');
      // a tap on the building itself, in the picture, goes there at once: no waiting for the 3D
      if (await g.run(`return !document.getElementById('tourdlg').classList.contains('ready')`)) {
        const gym = await g.run(`const a=[...document.querySelectorAll('.tlabel')].find(x=>x.textContent==='Gym').getBoundingClientRect(); return [a.left+a.width/2,a.bottom+16]`);
        await g.tap(...gym); await until(() => g.run(`return location.pathname.endsWith('/gym.html')`).catch(() => false), 8000, `${where}: the gym from the picture`); await g.run('history.back()'); await until(mapUp, 8000, 'the map after Back');
      }
      // one tap on a place = its page (the picture's own link, straight away); Back = the map again
      const label = (name) => g.run(`const e=[...document.querySelectorAll('.tlabel')].find(a=>a.textContent===${JSON.stringify(name)}), r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]`);
      // no label is under another: a tap on the middle of each is that place (Church used to open Networking on a phone)
      const mine = () => g.run(`return [...document.querySelectorAll('.tlabel')].filter(e=>{const r=e.getBoundingClientRect(), q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return q!==e}).map(e=>e.textContent)`);
      assert.deepStrictEqual(await mine(), [], `${where}: labels covered in the picture`);
      await g.tap(...await label('Motivation')); await g.landed('/motivation.html');
      await g.run('history.back()'); await until(mapUp, 8000, 'the map after Back');
      // the live city: tap a building itself, not its label
      await until(() => g.run(`return document.getElementById('tourdlg').classList.contains('ready')`), 60000, 'the live 3D city');
      await until(async () => !(await mine()).length, 4000, `${where}: every label of the live city clear of the others`);
      const spot = await until(() => g.run(`const c=document.querySelector('.tour3d'), r=c.getBoundingClientRect(), a=[...document.querySelectorAll('.tlabel')].find(x=>x.textContent==='Gym').getBoundingClientRect(); const x=a.left+a.width/2; for(let y=a.bottom+6;y<a.bottom+60;y+=4) if(document.elementFromPoint(x,y)===c) return [x,y+8]; return null`), 8000, 'the gym building on screen');
      await g.tap(...spot); await g.landed('/gym.html');
      // the footer's Empire Map, from another page, and the old address
      await g.tapOn('footer a[data-tour]'); await until(mapUp, 8000, 'the map from the footer');
      await g.go('empire-map.html'); await until(mapUp, 8000, 'the map from its old address');
      // Home: Tour the Empire opens it at once, and closing it leaves you on Home
      await g.go(''); await wait(300); await g.tapOn('.tourbtn'); await until(mapUp, 700, 'the map right after the tap'); await g.tapOn('.tourhead .close');
      await until(() => g.run(`return !document.getElementById('tourdlg').open && !location.hash`), 8000, 'the map closed, Home underneath');
      // Home: the Donate button by the video goes to the Charity page; X and Instagram are links
      await g.tapOn('.donatebig'); await g.landed('/charity.html');
      // the store: no box touches another, no title is covered, at any width
      await g.go('empire-merch.html');
      for (const W of w < 700 ? [320, 360, 390, 430, 600] : [768, 1024, 1366, 1920]) {
        await g.size(W, h); await wait(120);
        const hit = await g.run(`const E=[...document.querySelectorAll('.store h1,.store h2,.prod img,.prod span')].map(e=>{const q=document.createRange(); if(e.tagName==='IMG') q.selectNode(e); else q.selectNodeContents(e); return [e.tagName+' '+(e.textContent||e.getAttribute('src')),q.getBoundingClientRect()]}); const out=[]; for(let i=0;i<E.length;i++){const a=E[i][1]; if(a.left<-1||a.right>innerWidth+1) out.push(E[i][0]+' off the screen'); for(let j=i+1;j<E.length;j++){const b=E[j][1]; if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1) out.push(E[i][0]+' x '+E[j][0])}} return [E.length,out]`);
        assert.deepStrictEqual(hit, [13, []], `store at ${W}: nothing overlaps`);
      }
      await g.size(w, h);
      // Empire HQ, Empire Digital, Miscellaneous: nothing on anything else at any width, no video, every button works, the yellow is readable
      for (const f of ['empire-hq.html', 'empire-digital.html', 'miscellaneous.html', 'opportunity.html']) {
        await g.go(f); await g.run(`for(const i of document.images) i.loading='eager'; await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))`);
        for (const W of w < 700 ? [320, 360, 375, 390, 414, 430, 600, 699] : [701, 768, 861, 1024, 1366, 1440, 1920, 2560]) {
          await g.size(W, h); await wait(120); const [n, bad] = await g.run(CLASHES);
          assert.ok(n >= 4, `${f} has text`); assert.deepStrictEqual(bad, [], `${f} at ${W}: nothing overlaps or is cut off`);
          assert.strictEqual(await g.run(`return document.querySelectorAll('main video, main iframe').length`), 0, `${f}: no video`);
          const end = await g.run(`scrollTo({top:1e6,behavior:'instant'}); const q=document.querySelector('footer').getBoundingClientRect(), m=document.querySelector('main').getBoundingClientRect(); return [Math.round(q.bottom-innerHeight),Math.round(q.top-m.bottom)]`);
          assert.ok(Math.abs(end[0]) <= 1 && Math.abs(end[1]) <= 1, `${f} at ${W}: scrolls down to the footer with no gap (${end})`);
        }
        await g.size(w, h);
      }
      await g.go('empire-hq.html'); assert.ok((await g.run(`document.querySelector('.bizend').style.marginTop='-300px'; ${CLASHES}`))[1].length > 0, 'the overlap check does catch an overlap');
      // the whole block is the button (job #525): a tap on its corners, its empty edge, its title, its words, all open the page; nothing red
      const RED = `const out=[]; for(const e of document.querySelectorAll('main *')) for(const p of ['', '::before', '::after']){ const c=getComputedStyle(e,p||null), v=(c.backgroundColor.match(/[\\d.]+/g)||[]).map(Number); if(e.getClientRects().length && v.length>=3 && (v[3]===undefined||v[3]>.2) && v[0]>110 && v[0]>v[1]*1.8 && v[0]>v[2]*1.8) out.push(e.tagName+p+' '+e.textContent.trim().slice(0,30)); } return out`;
      await g.go('empire-digital.html'); assert.ok((await g.run(RED)).length, 'the red check does catch a red button');
      await g.go('empire-hq.html'); assert.deepStrictEqual(await g.run(RED), [], `${where}: nothing red on Empire HQ`);
      for (const W of w < 700 ? [320, 375, 600] : [768, 1440]) { await g.size(W, h); await wait(120); // every point of each block is that block's link, edge to edge
        assert.deepStrictEqual(await g.run(`const out=[]; for(const d of document.querySelectorAll('.door')){ for(let fy=.02;fy<1;fy+=.08) for(let fx=.03;fx<1;fx+=.0855){ const r0=d.getBoundingClientRect(); scrollTo({top:scrollY+r0.top+r0.height*fy-innerHeight/2,behavior:'instant'}); const r=d.getBoundingClientRect(), q=document.elementFromPoint(r.left+r.width*fx,r.top+r.height*fy); if(!q||q.closest('a')!==d) out.push([d.getAttribute('href'),fx,fy]); } } return out`), [], `at ${W}: the whole block`); }
      await g.size(w, h);
      for (const page of ['empire-digital.html', 'miscellaneous.html']) for (const [fx, fy] of [[.5, .5], [.06, .05], [.94, .95], [.5, .97], [.04, .5]]) {
        await g.go('empire-hq.html');
        const p = await g.run(`const d=document.querySelector('.door[href="${page}"]'), r0=d.getBoundingClientRect(); scrollTo({top:scrollY+r0.top+r0.height*${fy}-innerHeight/2,behavior:'instant'}); const r=d.getBoundingClientRect(); return [r.left+r.width*${fx},r.top+r.height*${fy}]`);
        await g.tap(...p); await g.landed('/' + page);
      }
      await g.go('empire-hq.html'); await g.run(`document.querySelector('.door[href="miscellaneous.html"]').focus()`); for (const type of ['rawKeyDown', 'char', 'keyUp']) await g.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: type === 'char' ? '\r' : undefined }); await g.landed('/miscellaneous.html');
      await g.go('empire-digital.html');
      const formOpens = async (sel, title) => { await g.tapOn(sel); assert.strictEqual(await until(() => g.run(`const d=document.getElementById('formdlg'); return d.open&&d.querySelector('.ftitle').textContent`), 3000, `${sel} opens the form`), title); await g.run(`document.getElementById('formdlg').close()`); };
      await formOpens('.bizhero .cta', 'Schedule Consultation'); await formOpens('.bizend .cta', 'Contact me');
      await g.tapOn('.cta.plain'); await until(() => g.run(`const t=document.querySelector('#services').getBoundingClientRect().top; return t>document.querySelector('header.top').getBoundingClientRect().bottom && t<innerHeight*.6`), 4000, 'Explore Services, clear of the header');
      // Miscellaneous: "Bring me your idea" is the form right there; what is typed is what goes out, once, and an empty one goes nowhere
      await g.go('miscellaneous.html');
      await g.run(`window.sent=[]; window.fetch=(u,o)=>{ sent.push([u,JSON.parse(o.body)]); return new Promise(r=>setTimeout(()=>r(new Response('{"ok":true}',{status:200})),150)); }`);
      await g.tapOn('.idea button'); await wait(200); assert.strictEqual(await g.run('return sent.length'), 0, 'an empty idea is not sent');
      for (const [sel, words] of [['[name=name]', 'Test Visitor'], ['[name=email]', 'visitor@example.com'], ['textarea', 'A treehouse.']]) { await g.tapOn(`.idea ${sel}`); await g.send('Input.insertText', { text: words }); }
      await g.tapOn('.idea button'); await g.tapOn('.idea button');
      assert.ok(/we'll be in touch/.test(await until(() => g.run(`const t=document.querySelector('.idea .msg').textContent; return /touch|Couldn/.test(t)&&t`), 4000, 'the idea is sent')));
      const sent = await g.run('return sent'); assert.strictEqual(sent.length, 1, 'sent once'); assert.strictEqual(sent[0][0], 'api/form');
      assert.deepStrictEqual({ ...sent[0][1], page: '' }, { name: 'Test Visitor', email: 'visitor@example.com', message: 'A treehouse.', topic: 'Bring me your idea — Miscellaneous — The Empire', website: '', kind: 'contact', page: '' });
      assert.strictEqual(await g.run(`return document.querySelector('.idea [name=topic]').value`), 'Bring me your idea — Miscellaneous — The Empire', 'ready for the next one');
      const contrast = await g.run(`const lum=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]}; const a=lum(getComputedStyle(document.querySelector('.dream .mine')).color), b=lum(getComputedStyle(document.querySelector('.dream')).backgroundColor); return (a+.05)/(b+.05)`);
      assert.ok(contrast >= 7, `the yellow line is easy to read (${contrast})`);
      await g.go('empire-hq.html'); await formOpens('.bizend .cta', 'Contact me');
      // the Blueprint: all four, whole on the screen, and a tap on any letter (the N and the T too) is the link
      await g.go('blueprint.html');
      const letters = await g.run(`const out=[]; for(const e of document.querySelectorAll('.bpuse')){ const link=e.closest('a'), t=e.firstChild; link.scrollIntoView({block:'center',behavior:'instant'}); const sec=link.closest('section').getBoundingClientRect(); let ok=0,n=0; for(let i=0;i<t.length;i++){ if(t.data[i]===' ') continue; n++; const r=document.createRange(); r.setStart(t,i); r.setEnd(t,i+1); const q=r.getBoundingClientRect(); const top=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2); if(top&&link.contains(top)&&q.left>=Math.max(0,sec.left)&&q.right<=Math.min(innerWidth,sec.right)&&q.bottom<=sec.bottom) ok++; } out.push([t.data,ok,n,link.protocol,link.target]); } return out`);
      assert.deepStrictEqual(letters, Array(4).fill(['Use The Blueprint', 15, 15, 'https:', '_blank']), `${where}: every letter shows and works`);
      // the Motivation Wall: every video plays on a real tap, with sound, alone
      await g.go('motivation.html'); const tiles = await g.run(`return document.querySelectorAll('.tile').length`); assert.strictEqual(tiles, 20);
      for (let i = 0; i < tiles; i++) {
        const p = await g.run(`const t=document.querySelectorAll('.tile')[${i}]; t.scrollIntoView({block:'center',behavior:'instant'}); const r=t.getBoundingClientRect(), b=t.querySelector('.play'); let best=null; for(let y=.06;y<1;y+=.08) for(let x=.06;x<1;x+=.08){const X=r.left+r.width*x,Y=r.top+r.height*y,e=document.elementFromPoint(X,Y),d=Math.hypot(x-.5,y-.5); if(e&&b.contains(e)&&(!best||d<best[2])) best=[X,Y,d]} return best`);
        assert.ok(p, `${where}: tile ${i + 1} is covered by something`); await g.tap(p[0], p[1]);
        await until(() => g.run(`const V=[...document.querySelectorAll('.tile video')], v=V[${i}]; return v.currentTime>.2&&!v.paused&&!v.muted&&V.every((x,j)=>j===${i}||x.paused)`), 10000, `${where}: video ${i + 1} playing with sound, the others stopped`);
      }
      const last = '.tile.on .play'; await g.tapOn(last); assert.ok(await g.run(`return document.querySelectorAll('.tile.on').length===0 && [...document.querySelectorAll('.tile video')].every(v=>v.paused)`), `${where}: a second tap pauses it`);
      // the sign-up says what happened, and only that
      const say = async (reply) => { site.resetLimit(); answer = reply; await g.run(`const f=document.querySelector('form.news'); f.querySelector('input[type=email]').value='jay@example.com'; f.requestSubmit(); await new Promise(r=>setTimeout(r,60));`); return until(() => g.run(`const m=document.querySelector('form.news .msg').textContent; return /Sending/.test(m)?'':m`), 5000, 'the sign-up answer'); };
      assert.match(await say(null), /^You're on the list for the daily newsletter\.$/); assert.match(await say('down'), /Couldn't send that \(the list couldn't be reached just now\)/);
      assert.deepStrictEqual(g.errors, [], `${where}: no script error on any page`);
      console.log(`PASS ${where}: header on ${pages.length} pages, map, store, blueprint, ${tiles} videos, sign-up`);
    }
    // the map on every shape of screen: all 13 names inside it, none covered, in the picture and in the live city; a drag isn't a tap
    for (const [w, h] of [[844, 390], [320, 568], [568, 320], [768, 1024], [1920, 1080]]) {
      const g = await open(w, h); await g.go('#tour');
      const bad = () => g.run(`const s=document.querySelector('.tourstage').getBoundingClientRect(); return [...document.querySelectorAll('.tlabel')].filter(e=>{const r=e.getBoundingClientRect(), q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return q!==e||r.top<s.top-1||r.bottom>s.bottom+1||r.left<s.left-1||r.right>s.right+1}).map(e=>e.textContent)`);
      await until(() => g.run(`return document.querySelectorAll('.tlabel').length===13&&document.getElementById('tourdlg').open`), 5000, 'the map'); assert.deepStrictEqual(await bad(), [], `${w}x${h}: names in the picture`);
      if (w === 1920 && await g.run(`return !document.getElementById('tourdlg').classList.contains('ready')`)) {
        const [x, y] = await g.run(`const a=[...document.querySelectorAll('.tlabel')].find(x=>x.textContent==='Gym').getBoundingClientRect(); return [a.left+a.width/2,a.bottom+24]`);
        for (const [type, X] of [['mouseMoved', x - 200], ['mousePressed', x - 200], ['mouseMoved', x], ['mouseReleased', x], ['mousePressed', x], ['mouseMoved', x + 120], ['mouseMoved', x + 1], ['mouseReleased', x + 1]]) await g.send('Input.dispatchMouseEvent', { type, x: X, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
        await wait(700); assert.ok(/#tour$/.test(await g.url()), 'dragging the picture opens nothing');
      }
      await until(() => g.run(`return document.getElementById('tourdlg').classList.contains('ready')`), 90000, 'the live city'); await wait(300); await until(async () => !(await bad()).length, 5000, `${w}x${h}: names in the live city`);
      if (w === 1920) { // the other mouse buttons open nothing in the live city
        const [x, y] = await g.run(`const a=[...document.querySelectorAll('.tlabel')].find(x=>x.textContent==='Gym').getBoundingClientRect(); return [a.left+a.width/2,a.bottom+24]`);
        for (const button of ['right', 'middle']) for (const type of ['mousePressed', 'mouseReleased']) await g.send('Input.dispatchMouseEvent', { type, x, y, button, clickCount: 1 });
        await wait(700); assert.ok(/#tour$/.test(await g.url()), 'a right or middle click on a building opens nothing');
      }
      assert.deepStrictEqual(g.errors, []);
    }
    // a finger on a building right beside another place's name opens the building, not the name (phones move a tap onto the nearest link)
    for (const live of [false, true]) for (const [x, y, page] of [[251, 430, 'networking'], [205, 390, 'empire-hq'], [165, 430, 'financial-literacy']]) {
      const g = await open(390, 844); await g.go('#tour'); await until(() => g.run(`return document.querySelectorAll('.tlabel').length===13`), 5000, 'the map');
      if (live) { await until(() => g.run(`return document.getElementById('tourdlg').classList.contains('ready')`), 90000, 'the live city'); await wait(250); }
      const under = await g.run(`return !!document.elementFromPoint(${x},${y}).closest('a')`); if (under) { console.log(`(a name is on ${x},${y} here)`); continue; }
      await g.tap(x, y); await g.landed(`/${page}.html`).catch(async () => { throw new Error(`${live ? 'live' : 'picture'} ${x},${y}: wanted ${page}, got ${await g.url()}`); });
    }
    console.log('PASS the map on five more screen shapes');
    console.log('empire site in a browser: all checks passed'); done(0);
  } catch (e) { console.error('FAIL', e.stack); done(1); }
})();

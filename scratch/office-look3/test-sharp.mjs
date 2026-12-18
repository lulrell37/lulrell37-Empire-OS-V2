// node test-sharp.mjs : smart sharpness, shadows and the starting spot in the real page (q=low with the full picture passes on).
// PART=picture | spot1 | spot2 | spot3 runs one part (about half a minute each); none = picture.
import {launch,pageUrl} from './lib.mjs';let bad=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n,x);if(!c)bad++;};
const b=await launch({w:320,h:180,port:9473});const at='?q=low&t=11&post=1&smooth=1'+(process.env.PART==='picture'||!process.env.PART?'&shadows=1':'');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;${js}})().then(x=>JSON.stringify(x??null))`));
let r;
const SPOTS={spot1:{mode:'home',x:4,z:163,yaw:0,home:'tarell'},spot2:{map:2,mode:'city',x:1900,z:1900,yaw:0,home:'tarell'},spot3:{map:2,mode:'city',x:30,z:-11,yaw:0,home:'tarell'}},S=SPOTS[process.env.PART];
// one page load per run: the saved spot is there before the game starts
if(S)await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('empire-city-life',JSON.stringify({v:1,player:'tarell',savedAt:1,chars:{tarell:{pos:${JSON.stringify(S)}}}}))`});
if(!await b.open(pageUrl()+at))throw new Error(b.errors.join('|'));
const at0=await J(`const p=g.P;return {x:p.x,z:p.z,mode:p.mode}`);
if(!S){r=await J(`const p=g.P;return {x:p.x,z:p.z,mode:p.mode,post:g.post(),sharp:!!g.sharp()}`);
ok('a first visit starts downtown',r.mode==='city'&&Math.hypot(r.x-25,r.z+9)<3,JSON.stringify(r));ok('picture passes on, smart sharpness on',r.post.on&&!r.post.failed&&r.sharp);
r=await J(`g.pause&&g.pause(true);const R=g.renderer,c=g.postFx().composer,out=[];for(const k of [1,.7,.5]){g.postFx().scale(k);g.render(.016);out.push([k,c.renderTarget2.width,c.renderTarget2.depthTexture.image.width,g.postFx().ao.gtaoRenderTarget.width,c.renderTarget1.samples,c.renderTarget2.samples,R.domElement.width,R.getContext().getError()]);}return {out,s:g.post()}`);
ok('drawn smaller, the screen stays full size, contact shade at half',r.out.every(([k,w,d,a,s1,s2,cw,e])=>w===Math.round(cw*k)&&d===w&&Math.abs(a-w/2)<=1&&s1===0&&s2>0&&!e)&&!r.s.failed,JSON.stringify(r.out));
r=await J(`let n=0;const s=g.renderer.shadowMap,o=s.render;s.render=function(...a){if((s.autoUpdate||s.needsUpdate)&&a[0].length)n++;return o.apply(this,a);};for(let i=0;i<12;i++)g.render(.016);const every=n;n=0;for(let i=0;i<3;i++)g.render(.016,true);s.render=o;return [every,n]`);
ok('shadows redrawn every other or third picture',r[0]>=3&&r[0]<=7&&r[1]>=3,JSON.stringify(r));
}else if(process.env.PART==='spot3')ok('a good spot is kept',Math.hypot(at0.x-30,at0.z+11)<3,JSON.stringify(at0));
else ok(process.env.PART==='spot1'?'a spot saved on the old map: downtown':'a spot in the middle of nowhere: downtown',at0.mode==='city'&&Math.hypot(at0.x-25,at0.z+9)<3,JSON.stringify(at0));
ok('no page errors',!b.errors.length,b.errors.slice(0,3).join(' | '));b.close();console.log(bad?`FAILED ${bad}`:'ALL PASS');process.exit(bad?1:0);

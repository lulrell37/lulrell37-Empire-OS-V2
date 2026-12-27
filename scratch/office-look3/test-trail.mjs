// Backbone Ridge, in numbers (trailPlan.js): the loop is one drivable way round, everything on it is where it says, nothing stands in it. node test-trail.mjs
import * as T from './src/trailPlan.js';import {riverDist} from './src/river.js';import {AREAS} from './src/areas.js';import {trackBad,done,ok} from './test-trail-kit.mjs';
const {LOOP,PARTS,TR}=T;let max=0,at=0;
for(let s=2;s<LOOP.len-2;s+=.5){const a=T.atS(s-2),b=T.atS(s+2),g=Math.abs(T.trailY(b.x,b.z)-T.trailY(a.x,a.z))/4;if(g>max){max=g;at=s;}}
ok('the steepest four metres can be climbed (under 33 degrees)',max<.65,`${(Math.atan(max)*57.3).toFixed(0)} deg at ${at.toFixed(0)} m of ${LOOP.len.toFixed(0)}`);
ok('the climb is a real one (over 17 degrees)',(()=>{let m=0;for(let s=PARTS.climb.s0;s<PARTS.climb.s1;s+=1){const a=T.atS(s-3),b=T.atS(s+3);m=Math.max(m,(b.h-a.h)/6);}return m;})()>.3);
let near=1e9;for(let i=0;i<LOOP.length;i+=4)for(let j=i+60;j<LOOP.length;j+=4){if(LOOP[j].s-LOOP[i].s<26||i<40&&j>LOOP.length-60)continue;near=Math.min(near,Math.hypot(LOOP[i].x-LOOP[j].x,LOOP[i].z-LOOP[j].z));}
ok('no two stretches run into each other',near>9,near.toFixed(1)+' m');
const L=Object.entries(PARTS).sort((a,b)=>a[1].s0-b[1].s0);ok('the obstacles come one after another',L.every(([,p],i)=>!i||p.s0>L[i-1][1].s1-1),L.map(([k,p])=>`${k} ${p.s0.toFixed(0)}-${p.s1.toFixed(0)}`).join(', '));
ok('every obstacle is in the park',LOOP.every(p=>p.x>TR.box[0]+8&&p.x<TR.box[2]-8&&p.z>TR.box[1]+8&&p.z<TR.box[3]-8));
let e=0;const [a,b,c,d]=TR.box;for(let x=a;x<=c;x+=2)for(const z of [b,d])e=Math.max(e,Math.abs(T.trailY(x,z)));for(let z=b;z<=d;z+=2)for(const x of [a,c])e=Math.max(e,Math.abs(T.trailY(x,z)));ok('its edge meets the plain',e<.25,e.toFixed(2));
let lo=1e9;for(let x=a+2;x<c;x+=1)for(let z=b+2;z<d;z+=1)lo=Math.min(lo,T.trailY(x,z));ok('nothing dips under the plain it lies on',lo>-.12,lo.toFixed(2));
ok('no area or river under it',!Object.entries(AREAS).some(([k,q])=>k!=='trail'&&a<q.box[2]&&c>q.box[0]&&b<q.box[3]&&d>q.box[1])&&[[a,b],[c,b],[a,d],[c,d],[(a+c)/2,b],[c,(b+d)/2]].every(([x,z])=>riverDist(x,z)>3));
const I=T.trailItems(),bad=trackBad(I,T);ok('nothing solid stands on the way',!bad.length,bad.slice(0,6).join('; '));ok('the bog holds water, the ford too',T.under(...T.off((PARTS.mud.s0+PARTS.mud.s1)/2,.86)).deep>.4&&T.under(...T.CREEK.p[2]).deep>.15,`${T.under(...T.off((PARTS.mud.s0+PARTS.mud.s1)/2,.86)).deep.toFixed(2)} ${T.under(...T.CREEK.p[2]).deep.toFixed(2)}`);
{const P=PARTS.rocks;let n=0,m=0,w=0;for(let s=P.s0;s<P.s1;s+=.25){const g=[[s+1.6,-.8],[s+1.6,.8],[s-1.6,-.8],[s-1.6,.8]].map(([u,v])=>T.trailY(...T.off(u,v))),t=Math.abs((g[0]-g[1])-(g[2]-g[3]));m=Math.max(m,t);n++;if(t>.2)w++;}ok('the staircase twists a truck',m>.35&&w/n>.2,`most ${m.toFixed(2)} m, over 20 cm ${(w/n*100).toFixed(0)}%`);}
console.log(I.length,'pieces;',T.ROCKS.length,'rocks');done();

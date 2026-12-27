// The people inside a full room: dancing, sat round a table, stood with a drink (owner, 2026-12-25: "insidesa and outsides need to be al out"; the
// clubs had four performers and two staff in them). The light bodies of the street crowd (crowdFar.js) baked once in the poses of a night out: one
// draw a body, no skeletons, so sixty guests cost less than two of the full people. Nobody here is anybody he knows; staff and performers are full people.
import * as THREE from 'three';
import {bake} from './crowdFar.js';import {person,join,part} from './clubFolk.js';
const CLIPS=()=>[{k:'dance',n:28,pose:{moving:false,emote:'dance'}},{k:'cheer',n:16,pose:{moving:false,act:'cheer',actN:1},pre:1},{k:'talk',n:14,pose:{moving:false,talk:true},max:7},{k:'drink',n:14,pose:{moving:false,act:'drink',actN:2},pre:8},
  {k:'look',n:16,pose:{moving:false,act:'lookaround',actN:5},max:7},{k:'sit',n:6,pose:{moving:false,sit:true},pre:90,max:4},{k:'sittalk',n:14,pose:{moving:false,sit:true,sitAct:'sittalk',actN:3},max:7},{k:'drinksit',n:14,pose:{moving:false,sit:true,sitAct:'drinksit',actN:4}}];
const MIX={look:['look','look','look','talk'],chat:['talk','look'],dance:['dance','dance','dance','cheer'],stand:['talk','drink','talk'],sit:['sittalk','drinksit','sit','sittalk'],watch:['sit','drinksit','sit']};
export const W=['deandre','wm_dick','wm_bruce'];export const G=['dina','elisa','resident1','resident2','resident4','wm_kate','wm_helena'];
const TOP=['#0f0f13','#8d1230','#b9b4ac','#16324d','#5b1f6b','#c99a3a','#0c3b34','#e8e2d6','#3a0f1c','#23252c','#a8421c','#6c7078'],LOW=['#101116','#1a1c24','#23242a','#2b2430','#0d1420'];
const rnd=s=>()=>{s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0;return ((s^s>>>13)>>>0)/4294967296;};
const baked=new Map();export const guestShader=k=>s=>{s.uniforms.uPos={value:k.tex};s.uniforms.uTH={value:k.TH};
    s.vertexShader=HEAD+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=mix(cl(aB),cl(aA),aA.w);vTint=aTint>1.5?aLow:aTint>.5?aTop:vec3(1.);vHas=aTint>.5?1.:0.;');
    s.fragmentShader='varying vec3 vTint;varying float vHas;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(vHas>.5){float g=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=vTint*(.55+.9*g);}');};   // kept once made: the second visit is there at once
const HEAD=`attribute float aV;attribute float aTint;attribute vec4 aA;attribute vec4 aB;attribute vec3 aTop;attribute vec3 aLow;uniform sampler2D uPos;uniform float uTH;varying vec3 vTint;varying float vHas;
vec3 cp(float r){float y=floor(aV/1024.);return texelFetch(uPos,ivec2(int(aV-y*1024.),int(r*uTH+y)),0).xyz;}
vec3 cl(vec4 a){float w=a.z*a.y,i=floor(w);return mix(cp(a.x+mod(i,a.y)),cp(a.x+mod(i+1.,a.y)),w-i);}
`;
export const kind=(id,anims)=>{if(!baked.has(id))baked.set(id,(async()=>{const C=CLIPS(),k=await bake(id,anims,C);k.of=Object.fromEntries(C.map((c,i)=>[c.k,k.clips[i]]));
  const m=k.mat=new THREE.MeshStandardMaterial({map:k.map,roughness:.78,alphaTest:.42});m.name='guest-'+id;m.onBeforeCompile=s=>{s.uniforms.uPos={value:k.tex};s.uniforms.uTH={value:k.TH};
    s.vertexShader=HEAD+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=mix(cl(aB),cl(aA),aA.w);vTint=aTint>1.5?aLow:aTint>.5?aTop:vec3(1.);vHas=aTint>.5?1.:0.;');
    s.fragmentShader='varying vec3 vTint;varying float vHas;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(vHas>.5){float g=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=vTint*(.55+.9*g);}');};m.customProgramCacheKey=()=>'guests';return k;})());return baked.get(id);};
export class Guests{
  // list: [{x,y,z,yaw,do:'dance'|'stand'|'sit'|'watch',g:'f'|'m'?}]; places already in the world's metres
  constructor(parent,anims,list,seed=7,place=null){const R=rnd(seed);this.R=R;this.t=0;this.parts=[];this.n=list.length;this.up=true;this.group=new THREE.Group();this.group.name='guests';this.group.userData.noMerge=true;parent.add(this.group);
    const by={};list.forEach((p,i)=>{const f=p.g?p.g==='f':R()<.52,L=f?G:W,id=L[Math.floor(R()*L.length)];(by[id]||(by[id]=[])).push({...p,k:i,s:.96+R()*.07,a:0,left:R()*6,ph:R(),rate:p.do==='dance'?.92+R()*.18:.8+R()*.4,top:new THREE.Color(TOP[Math.floor(R()*TOP.length)]),low:new THREE.Color(LOW[Math.floor(R()*LOW.length)])});});
    // place: they are people he can talk to (clubFolk.js)
    this.folk=[];if(place){this.mode=/In$|Up$/.test(place)?'home':'city';for(const id in by)for(const p of by[id]){p.id=id;p.man=W.includes(id);}Object.values(by).flat().sort((a,b)=>a.k-b.k).forEach(p=>{if(p.skate==null)this.folk.push(p.who=person(p,place,p.k));});join(this);}
    this.ready=!anims?Promise.resolve(this):Promise.all(Object.entries(by).map(async([id,L])=>{try{const k=await kind(id,anims);if(!this.dead)this.stand(k,L);}catch(e){console.warn('guests failed',id,e&&e.message);}})).then(()=>this);}
  stand(k,L){const n=L.length,g=k.geo.clone(),A=(s)=>new THREE.InstancedBufferAttribute(new Float32Array(n*s),s),aA=A(4),aB=A(4),aT=A(3),aL=A(3);g.setAttribute('aA',aA);g.setAttribute('aB',aB);g.setAttribute('aTop',aT);g.setAttribute('aLow',aL);
    const m=new THREE.InstancedMesh(g,k.mat,n);m.frustumCulled=false;m.receiveShadow=true;m.userData.noMerge=true;const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0);
    L.forEach((p,i)=>{M.compose(new THREE.Vector3(p.x,p.y,p.z),Q.setFromAxisAngle(Y,p.yaw),new THREE.Vector3(p.s,p.s,p.s));m.setMatrixAt(i,M);if(p.who){p.who.put=()=>{const n=p.who.hidden?0:p.s;M.compose(new THREE.Vector3(p.x,p.y,p.z),Q.setFromAxisAngle(Y,p.who.yaw),new THREE.Vector3(n,n,n));m.setMatrixAt(i,M);m.instanceMatrix.needsUpdate=true;};}aT.setXYZ(i,p.top.r,p.top.g,p.top.b);aL.setXYZ(i,p.low.r,p.low.g,p.low.b);p.clip=p.old=k.of[this.pick(p)];p.w=1;});
    this.group.add(m);this.parts.push({k,L,m,aA,aB});this.tick(0);}
  pick(p){const S=MIX[p.do]||MIX.stand;return S[Math.floor(this.R()*S.length)];}
  tick(dt){dt=Math.min(dt,.1);if(this.group.visible!==this.up)this.group.visible=this.up;if(!this.up)return;for(const w of this.folk){if(w.talking>0)w.talking-=dt;else if(w.yaw!==w.yaw0&&!w.hidden){w.yaw=w.yaw0;w.hp=100;w.ko=false;w.downT=0;}}for(const {k,L,aA,aB} of this.parts){L.forEach((p,i)=>{p.left-=dt;if(p.left<0){p.left=5+this.R()*11;const c=k.of[this.pick(p)];if(c!==p.clip){p.old=p.clip;p.op=p.ph;p.clip=c;p.w=0;if(c===k.of.cheer)p.left=c.dur/p.rate;}}
      p.w=Math.min(1,p.w+dt*3);p.ph=(p.ph+dt*p.rate/p.clip.dur)%1;p.op=((p.op??p.ph)+dt*p.rate/p.old.dur)%1;aA.setXYZW(i,p.clip.row,p.clip.n,p.ph,p.w*p.w*(3-2*p.w));aB.setXYZW(i,p.old.row,p.old.n,p.op,0);});aA.needsUpdate=aB.needsUpdate=true;}}
  close(){this.dead=true;part(this);this.group.removeFromParent();for(const p of this.parts){p.m.geometry.dispose();p.m.dispose();}this.parts=[];}
}
// where people sit on each piece of furniture, in its own metres (its front is +z): [x, z, height of the seat's floor, yaw]
const nest=[8,52,90,128,172].map(d=>{const a=d*Math.PI/180;return [1.02*Math.cos(a),-1.02*Math.sin(a),.32,Math.atan2(-Math.cos(a),Math.sin(a))];});
export const SEATS={nsU:[[-.9,-.44,0,0],[0,-.44,0,0],[.9,-.44,0,0],[-1.16,.06,0,1.57],[1.16,.06,0,-1.57]],pwBooth:[[-.5,-.1,0,.5],[.5,-.1,0,-.5]],agNest:nest,agLong:[-1.6,-.8,.05,.85,1.65].map(x=>[x,-.36,0,0]),agStool:[[0,0,.30,0]],nlChair:[[0,.02,0,0]],nlStool:[[0,0,.30,0]],nlBooth:[[-.95,-.1,0,.9],[0,-.62,0,0],[.95,-.1,0,-.9]]};
// some of the seats of a room, taken: fill = how full; not = seats kept free for him
export function seated(items,X,Z,y,{fill=.7,seed=3,act='sit',keep=()=>false}={}){const R=rnd(seed),out=[];for(const t of items){const S=SEATS[t.key];if(!S)continue;const c=Math.cos(t.yaw),s=Math.sin(t.yaw);for(const [a,b,h,w] of S){if(R()>fill)continue;const x=t.x+a*c+b*s,z=t.z-a*s+b*c;if(keep(x,z,t))continue;out.push({x:X(x),y:y+h,z:Z(z),yaw:t.yaw+w,do:act});}}return out;}

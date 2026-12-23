// node bake-shop.mjs : a picture of every piece in the build catalogue (src/homeShop.js), all on one sheet: assets/city/shop/home-shop.webp, 15 across in the
// catalogue's order (houseBuild.js SHEET). Run it again when the catalogue changes, then node add-models.mjs shop. A few pieces a page, so memory stays low.
import {launch,pageUrl,availMB} from './lib.mjs';import {SHOP} from './src/homeShop.js';import fs from 'fs';import {execFileSync} from 'child_process';
const COLS=15,PX=160,keys=SHOP.flatMap(c=>c.items.map(i=>i.key)),N=+(process.env.N||45),dir='out/shop';fs.mkdirSync(dir,{recursive:true});fs.mkdirSync('assets/city/shop',{recursive:true});
const file=k=>`${dir}/${k}.png`,only=process.env.ONLY?process.env.ONLY.split(','):null;let missing=[];
const todo=keys.map((k,i)=>[k,i]).filter(([k,i])=>only?only.includes(k):!fs.existsSync(file(k))||process.env.ALL);
for(let s=0;s<todo.length;s+=N){for(let t=0;t<30&&availMB()<3200;t++)await new Promise(r=>setTimeout(r,1000));const b=await launch({w:400,h:300,port:9551});if(!await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&capture=1&stream=1'))throw new Error('no page '+b.errors);
  await b.ev(`(()=>{const g=window.__game,T=g.THREE;g.pause(true);const c=document.createElement('canvas'),r=new T.WebGLRenderer({canvas:c,antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(320,320,false);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
    const e=new T.Scene();e.background=new T.Color(0x8d9299);const box=(x,y,z,w,h,d,i)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(i,i,i)}));m.position.set(x,y,z);e.add(m);};box(0,9,2,9,.2,9,5);box(-9,3,3,.2,6,6,4);box(8,3,6,.2,5,5,2);
    const s=new T.Scene();s.environment=new T.PMREMGenerator(r).fromScene(e,.04).texture;const k=new T.DirectionalLight(0xfff4e6,2.2);k.position.set(-3,6,5);s.add(k,new T.HemisphereLight(0xffffff,0x9a948c,.9));const cam=new T.PerspectiveCamera(24,1,.01,200);
    window.__shot=async key=>{const o=await g.propInstance(key);if(!o)return null;await new Promise(f=>setTimeout(f,60));s.add(o);const B=new T.Box3().setFromObject(o),c0=B.getCenter(new T.Vector3()),z=B.getSize(new T.Vector3()),flat=z.y<.12*Math.max(z.x,z.z),d=new T.Vector3(.62,flat?1.5:.5,1).normalize();
      const up=new T.Vector3(0,1,0),rt=up.clone().cross(d).normalize(),u2=d.clone().cross(rt);let R=0,far=0;for(let i=0;i<8;i++){const p=new T.Vector3(i&1?B.max.x:B.min.x,i&2?B.max.y:B.min.y,i&4?B.max.z:B.min.z).sub(c0);R=Math.max(R,Math.abs(p.dot(rt)),Math.abs(p.dot(u2)));far=Math.max(far,p.dot(d));}
      const D=R*1.08/Math.tan(12*Math.PI/180)+far;cam.position.copy(c0).addScaledVector(d,D);cam.near=D/50;cam.far=D*4;cam.updateProjectionMatrix();cam.lookAt(c0);r.render(s,cam);const u=c.toDataURL('image/png');s.remove(o);return u;};})();1`);
  for(const [k,i] of todo.slice(s,s+N)){let u=null;try{u=await b.ev(`window.__shot(${JSON.stringify(k)})`);}catch(e){console.log(k,String(e).slice(0,100));}if(!u){missing.push(k);continue;}fs.writeFileSync(file(k),Buffer.from(u.split(',')[1],'base64'));}
  await b.close();console.log(Math.min(s+N,todo.length)+'/'+todo.length);}
const list=keys.map(k=>fs.existsSync(file(k))?file(k):'xc:none');
execFileSync('montage',[...list,'-background','none','-resize',`${PX}x${PX}`,'-geometry',`${PX}x${PX}+0+0`,'-tile',COLS+'x','-define','webp:alpha-quality=90','-quality','86','assets/city/shop/home-shop.webp']);
console.log('sheet '+(fs.statSync('assets/city/shop/home-shop.webp').size>>10)+' KB, missing: '+(missing.join(' ')||'none'));process.exit(0);

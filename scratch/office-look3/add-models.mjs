// node add-models.mjs <folder…>  ->  puts assets/models/<folder>/*.glb (e.g. fronts) into the existing streamed build dist/city without
// the 4-minute full build: same file names and manifest entries build.mjs would write. Then node js-build.mjs dist/city for the code.
// PRE=bc_ takes only the models whose names start so (quick); HAS=_tiny only those with that in the name.
// For checking only: what gets published is always a full node build.mjs.
import fs from 'fs';import crypto from 'crypto';import {splitGlbs} from './split-glb.mjs';
const dir='dist/city',page=fs.readFileSync(dir+'/index.html','utf8'),hash=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);
const m=/<script>window\.__PACK=(\{[^]*?\});window\.__PACKINFO=(\{[^]*?\});<\/script>/.exec(page);if(!m){console.error('no manifest');process.exit(1);}
const pack=JSON.parse(m[1]),info=JSON.parse(m[2]),files={};
// characters/<id>: that person's full and far body (assets/models/characters in the repo, named as rigged.js charPath does)
for(const f of process.argv.slice(2).filter(f=>f.startsWith('characters/')))for(const e of ['','_lod']){const p=`../../assets/models/${f}${e}.glb`;files[p]={buf:fs.readFileSync(p),mime:'model/gltf-binary',ext:'.glb'};}
for(const f of process.argv.slice(2).filter(f=>!f.startsWith('characters/')&&f!=='photos'&&f!=='trees'&&f!=='shop'&&f!=='kitpics'&&f!=='crowd'&&f!=='walkBack'&&!f.startsWith('surf/')&&!/Anims$/.test(f)))for(const n of fs.readdirSync('assets/models/'+f))if(/\.glb$/.test(n)&&n.startsWith(process.env.PRE||'')&&n.includes(process.env.HAS||''))files[`assets/models/${f}/${n}`]={buf:fs.readFileSync(`assets/models/${f}/${n}`),mime:'model/gltf-binary',ext:'.glb'};
// socialAnims: the animation pack (pack-social-anims.mjs)
if(process.argv.includes('socialAnims')){const p='../../assets/models/socialAnims.glb';files[p]={buf:fs.readFileSync(p),mime:'model/gltf-binary',ext:'.glb'};}
if(process.argv.includes('walkBack')){const p='../../assets/models/walkBack.glb';files[p]={buf:fs.readFileSync(p),mime:'model/gltf-binary',ext:'.glb'};}
if(process.argv.includes('combatAnims')){const p='../../assets/models/combatAnims.glb';files[p]={buf:fs.readFileSync(p),mime:'model/gltf-binary',ext:'.glb'};}
// photos: the furniture photos again, at the size each piece needs (sizes.mjs photoCaps)
if(process.argv.includes('photos')){const {photoCaps}=await import('./sizes.mjs'),{execFile}=await import('child_process');const L=Object.entries(photoCaps()).filter(([f,px])=>px<1024&&pack[f]&&fs.existsSync(f));
  await Promise.all([0,1,2].map(async()=>{for(let q;q=L.pop();){const [f,px]=q;files[f]={ext:/png$/.test(f)?'.png':'.jpg',mime:'image/jpeg',buf:await new Promise((r,x)=>execFile('magick',[f,'-resize',`${px}x${px}>`,'-quality','88',/png$/.test(f)?'png:-':'jpg:-'],{encoding:'buffer',maxBuffer:3e7},(e,o)=>e?x(e):r(o)))};}}));}
// trees: the baked tree atlases (bake-trees.mjs) that aren't in the build yet, or changed
if(process.argv.includes('trees'))for(const n of fs.readdirSync('assets/city/impostor'))if(/\.(webp|json)$/.test(n))files['assets/city/impostor/'+n]={buf:fs.readFileSync('assets/city/impostor/'+n),mime:/webp$/.test(n)?'image/webp':'application/json',ext:/webp$/.test(n)?'.webp':'.json'};
// surf/<name>: one photo material (fetch-city-assets.mjs) that isn't in the build yet; <key>@lo is the small one ?q=low uses
for(const f of process.argv.slice(2).filter(f=>f.startsWith('surf/')))for(const k of ['color','normal','rough']){const p=`assets/city/${f}/${k}.jpg`,{execFileSync}=await import('child_process');const at=(px,q)=>execFileSync('magick',[p,'-resize',`${px}x${px}>`,'-quality',String(q),'jpg:-'],{maxBuffer:3e7});files[p]={buf:at(2048,88),mime:'image/jpeg',ext:'.jpg',avg:'#'+execFileSync('magick',[p,'-resize','1x1!','-depth','8','rgb:-']).toString('hex')};files[p+'@lo']={buf:at(k==='color'?1024:512,82),mime:'image/jpeg',ext:'.jpg'};}
// shop: the build catalogue's pictures (bake-shop.mjs)
if(process.argv.includes('shop'))files['assets/city/shop/home-shop.webp']={buf:fs.readFileSync('assets/city/shop/home-shop.webp'),mime:'image/webp',ext:'.webp'};
// kitpics: the rooms behind the glass and the photographed bays (tools/city/kit_pack.sh)
if(process.argv.includes('kitpics'))files['assets/models/city/facade_kit2.glb']={buf:fs.readFileSync('assets/models/city/facade_kit2.glb'),mime:'model/gltf-binary',ext:'.glb'};
if(process.argv.includes('kitpics'))for(const k of ['rooms','shops','bay_col','bay_nrm','bay_rwp']){const p=`assets/city/kit/${k}.jpg`;files[p]={buf:fs.readFileSync(p),mime:'image/jpeg',ext:'.jpg'};}
if(process.argv.includes('crowd'))for(const n of fs.readdirSync('../../assets/models/crowd'))files['../../assets/models/crowd/'+n]={buf:fs.readFileSync('../../assets/models/crowd/'+n),mime:'model/gltf-binary',ext:'.glb'};
const want=Object.keys(files);splitGlbs(files);
for(const [k,f] of Object.entries(files)){const name=hash(f.buf)+f.ext;if(!fs.existsSync(`${dir}/a/${name}`))fs.writeFileSync(`${dir}/a/${name}`,f.buf);if(pack[k]!=='a/'+name){delete pack[k+'@ktx'];delete info[k+'@ktx'];}   // its compressed copy is of the old picture: ktx-pack.mjs makes the new one
  pack[k]='a/'+name;info[k]=f.avg?[f.buf.length,f.avg]:[f.buf.length];}
fs.writeFileSync(dir+'/index.html',page.replace(m[0],()=>'<script>window.__PACK='+JSON.stringify(pack)+';window.__PACKINFO='+JSON.stringify(info)+';</script>'));
console.log(want.length+' models and '+(Object.keys(files).length-want.length)+' shared pictures added to '+dir);

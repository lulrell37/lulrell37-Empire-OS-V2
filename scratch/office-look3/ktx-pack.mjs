// Compressed GPU pictures (2026-12-19: the city crashed on his device; at full quality downtown's photos alone took 1.5 GB of graphics
// memory, plus 0.6-0.8 GB of decoded copies). Every big photo in the streamed build also gets a .ktx2 (UASTC, with its smaller levels),
// which the game turns into the form his graphics chip reads directly (ASTC / BC7 / ETC2): a quarter of the memory, and no decoded copy.
// 51 dB against the original on the asphalt colour, i.e. no visible change. src/ktx.js loads them.
//   node ktx-pack.mjs [dist/city]   adds pack entries '<path>@ktx' -> a/<hash>.ktx2 to the build's manifest; run by build.mjs
// Each compressed picture is kept in .tools/ktx-cache by content, so only new ones cost time (about 6 s per 2048 photo).
import fs from 'fs';import path from 'path';import crypto from 'crypto';import {execFile} from 'child_process';import {createRequire} from 'module';
const ROOT=path.resolve(import.meta.dirname,'../..').replace(/\/\.wt\/[^/]+$/,''),CACHE=process.env.KTX_CACHE||ROOT+'/.tools/ktx-cache',TOOL='assets/tools/ktx/bin/toktx';
const ONLY=process.env.ONLY||'';   // ONLY=impostor/palm: just those pictures again, the rest keep theirs (for checking; a full build does them all)
const SIM=/^assets\/sim\/(skin_|own_\w+_outfit|wear\/)/;   // people's skin and clothes (src/simTex.js); see-through ones stay plain
const MIN=512,JOBS=+(process.env.KTX_JOBS||4);
const jsonOf=b=>b.readUInt32LE(0)===0x46546c67?JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8')):JSON.parse(b.toString('utf8'));
// the build before this one (build.mjs keeps it as dist/city.was): the same picture is linked from it, not written again
const same=(name,b)=>{const o='dist/city.was/a/'+name;try{if(fs.statSync(o).size!==b.length||!fs.readFileSync(o).equals(b))return false;fs.linkSync(o,'dist/city/a/'+name);return true;}catch{return false;}};
export async function ktxPack(dir='dist/city'){
  if(!fs.existsSync(TOOL))throw new Error('ktx-pack: no compressor at '+TOOL+' (Khronos KTX-Software 4.4.2); publishing without it brings back the out-of-memory crash');
  const sharp=createRequire(import.meta.url)(ROOT+'/.tools/gltf/node_modules/sharp');sharp.concurrency(1);
  fs.mkdirSync(CACHE,{recursive:true});const page=fs.readFileSync(dir+'/index.html','utf8'),m=/window\.__PACK=(.*?);window\.__PACKINFO=(.*?);<\/script>/s.exec(page);
  const pack=JSON.parse(m[1]),info=JSON.parse(m[2]);for(const k of Object.keys(pack))if(/@(ktx|small)$/.test(k)&&(!ONLY||k.includes(ONLY))){delete pack[k];delete info[k];}
  // which pictures are colour (stored sRGB, so their smaller levels are averaged as light), and which belong to a person: those are read
  // back pixel by pixel to tint skin, hair and eyes (simBody.js), so a person's colour pictures stay ordinary
  const colour=new Set(),person=new Set();
  for(const [k,v] of Object.entries(pack)){if(!/\.(glb|gltf)$/.test(v))continue;const j=jsonOf(fs.readFileSync(dir+'/'+v)),at=i=>{const s=(j.textures||[])[i]&&(j.images||[])[j.textures[i].source];if(!s||!s.uri)return null;
      return /^assets\//.test(s.uri)?s.uri:path.posix.join(path.posix.dirname(k),decodeURI(s.uri));};
    for(const mt of j.materials||[])for(const t of [(mt.pbrMetallicRoughness||{}).baseColorTexture,mt.emissiveTexture]){const p=t&&at(t.index);if(p){colour.add(p);if((j.skins||[]).length)person.add(p);}}}
  const todo=[];for(const [k,v] of Object.entries(pack)){if(!/\.(jpe?g|png|webp)$/.test(v)||k.includes('@')||(ONLY&&!k.includes(ONLY))||person.has(k)||!(/^assets\/(tex|ph|city)\//.test(k)||SIM.test(k)))continue;
    const tree=/^assets\/city\/impostor\//.test(k),sim=SIM.test(k),flip=tree||sim&&!/\/own_/.test(k)||/^assets\/city\/(surf|facade)\//.test(k);   // pbr.js photos are drawn bottom-up, glTF ones top-down
    if(flip&&!tree&&!sim&&!/(color|normal|rough|metal|emission)\.(jpg|png|webp)$/.test(k))continue;
    const srgb=tree||(sim?!/_[nor]\.\w+$/.test(k):flip?/(color|emission)\./.test(k):colour.has(k));todo.push({k,src:dir+'/'+v,id:path.basename(v).replace(/\..*/,'')+(flip?'f':'')+(srgb?'s':'l'),flip,srgb,sim});}
  let made=0,small=0,bytes=0,fail=[];const by=new Map();for(const t of todo)(by.get(t.id)||by.set(t.id,[]).get(t.id)).push(t);
  const q=[...by.values()];await Promise.all(Array.from({length:JOBS},async()=>{let g;while((g=q.shift())){const t=g[0],out=CACHE+'/'+t.id+'.ktx2';try{
    if(!fs.existsSync(out)&&!fs.existsSync(out+'.small')){const im=sharp(t.src),md=await im.metadata();
      if(Math.max(md.width,md.height)<MIN||t.sim&&md.hasAlpha&&!(await sharp(t.src).stats()).isOpaque){fs.writeFileSync(out+'.small','');}
      else{const w=Math.max(4,Math.round(md.width/4)*4),h=Math.max(4,Math.round(md.height/4)*4),png=CACHE+'/'+t.id+'.png',tmp=CACHE+'/'+t.id+'.part.ktx2';
        let p=im.toColourspace('srgb');if(w!==md.width||h!==md.height)p=p.resize(w,h,{fit:'fill'});if(t.flip)p=p.flip();await p.png({compressionLevel:1}).toFile(png);
        await new Promise((r,j)=>execFile(TOOL,['--t2','--threads','1','--genmipmap','--filter','box','--assign_oetf',t.srgb?'srgb':'linear','--assign_primaries','bt709','--encode','uastc','--uastc_quality','1','--zcmp','10',tmp,png],(e,o,s)=>e?j(new Error(s||e.message)):r()));
        fs.unlinkSync(png);fs.renameSync(tmp,out);made++;if(made%50===0)console.log(`  ${made} pictures compressed, ${q.length} to go`);}}
    if(!fs.existsSync(out)){small++;continue;}
    const b=fs.readFileSync(out),name=crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+'.ktx2';if(!fs.existsSync(dir+'/a/'+name)&&!same(name,b))fs.copyFileSync(out,dir+'/a/'+name,fs.constants.COPYFILE_FICLONE);bytes+=b.length;
    for(const x of g){pack[x.k+'@ktx']='a/'+name;info[x.k+'@ktx']=[b.length];}
    if(t.sim&&t.srgb){const s=await sharp(t.src).resize(512,512,{fit:'fill'}).png().toBuffer(),sn='a/'+crypto.createHash('sha256').update(s).digest('hex').slice(0,16)+'.png';fs.writeFileSync(dir+'/'+sn,s);for(const x of g){pack[x.k+'@small']=sn;info[x.k+'@small']=[s.length];}}}catch(e){fail.push(t.k+': '+e.message.slice(0,160));}}}));
  // the transcoder (three.js's copy of Basis Universal)
  const B='node_modules/three/examples/jsm/libs/basis/';for(const f of ['basis_transcoder.js','basis_transcoder.wasm']){const b=fs.readFileSync(B+f),n=crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+path.extname(f);
    fs.writeFileSync(dir+'/a/'+n,b);pack['assets/basis/'+f]='a/'+n;info['assets/basis/'+f]=[b.length];}
  {const now=fs.readFileSync(dir+'/index.html','utf8'),n=/window\.__PACK=(.*?);window\.__PACKINFO=(.*?);<\/script>/s.exec(now);   // the code may have been rebuilt while the pictures were packed
  fs.writeFileSync(dir+'/index.html',now.replace(n[0],()=>'window.__PACK='+JSON.stringify(pack)+';window.__PACKINFO='+JSON.stringify(info)+';</script>'));}
  console.log(`compressed pictures: ${by.size-small-fail.length} (${made} new), ${small} small ones left alone, ${(bytes/1048576).toFixed(0)} MB`);if(fail.length){console.log('FAILED',fail.length,fail.slice(0,5).join('\n'));throw new Error('ktx-pack: '+fail.length+' pictures failed');}}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename))await ktxPack(process.argv[2]);

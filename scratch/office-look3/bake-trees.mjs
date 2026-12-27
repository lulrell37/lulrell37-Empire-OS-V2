// node bake-trees.mjs [name…] -> assets/city/impostor/<name>.webp + <name>.json
// The real trees (Poly Haven photo scans, CC0: 1-17 million triangles each) are far too heavy to draw, so each is rendered once, here,
// in headless Chrome: lit like a bright overcast day, photographed from FRAMES angles around it (slightly from below eye level, the way
// you see a tree from the street) into one atlas with a clear background. trees.js draws each tree as a camera-facing card that shows
// the frame for the angle he's looking from, so walking round a tree turns it the way the real one would.
// sv_*: the Savage Land's own trees (tools/city/savage.py), read from assets/models/fronts.
// Run `node fetch-city-assets.mjs` first. pack-city.mjs packs the results.
import fs from 'fs';import os from 'os';import path from 'path';import * as esbuild from 'esbuild';import {launch,serveDir} from './lib.mjs';
export const TREES=['street_pear','tree_small_02','jacaranda_tree','island_tree_02','fir_tree_01','shrub_01','shrub_02','shrub_04','palm_coconut','palm_coconut_b','palm_royal','oak_live','cypress_italian','pine_stone','spruce_alpine','spruce_alpine_b','bush_box','bush_bloom','bush_lav','street_gum','street_fig'];   // the last eight: tools/city/trees.py
// the palms are our own Blender models (tools/city/palms.py writes them into assets/city/ph first), not Poly Haven downloads
// pine_tree_01 dropped 2026-12-13: its 948 MB mesh runs this 8 GB machine out of memory and took the whole container down; fir_tree_01 covers conifers.
export const FRAMES=16,CELL=512,COLS=4;
const want=process.argv.slice(2).length?process.argv.slice(2):TREES;
const HERE=path.dirname(new URL(import.meta.url).pathname),OUT=path.join(HERE,'assets/city/impostor');fs.mkdirSync(OUT,{recursive:true});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bake-trees-'));fs.symlinkSync(path.join(HERE,'assets'),path.join(tmp,'assets'));
fs.writeFileSync(path.join(tmp,'entry.js'),`
import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const FR=${FRAMES},CELL=${CELL},COLS=${COLS},ROWS=Math.ceil(FR/COLS);
const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(CELL,CELL);
r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;r.setClearColor(0x000000,0);document.body.appendChild(r.domElement);
window.bake=async(name)=>{const g=await new GLTFLoader().loadAsync(/^sv_/.test(name)?'assets/models/fronts/'+name+'.glb':/^palm_/.test(name)?'assets/models/fronts/nt_'+name+'.glb':'assets/city/ph/'+name+'/'+name+'.gltf');const s=new THREE.Scene();s.add(g.scene);
  g.scene.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material)){m.side=THREE.DoubleSide;if(m.map)m.map.anisotropy=8;if(m.transparent||m.alphaTest){m.transparent=false;m.alphaTest=.45;}
    // as in the game (trees.js NearTrees): a leaf is lit by which side of the crown it is on, not by which face shows; the backs came out black
    if(/^(street|palm)_/.test(name)&&/leaf|leaves/i.test(m.name||''))m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin> normal=normalize(vNormal);');};}});
  s.add(new THREE.HemisphereLight(0xe8f0ff,0x6b5d48,1.6));const sun=new THREE.DirectionalLight(0xfff2e0,2.2);sun.position.set(.4,1,.5);s.add(sun);const fill=new THREE.DirectionalLight(0xdfe8ff,.6);fill.position.set(-.6,.3,-.4);s.add(fill);
  const b=new THREE.Box3().setFromObject(g.scene),c=b.getCenter(new THREE.Vector3()),sz=b.getSize(new THREE.Vector3());
  // the trunk: the middle of everything in the bottom 3% of the tree. Every frame is centred on it, so the tree stands on one spot from every side.
  const v=new THREE.Vector3(),lo=b.min.y+sz.y*.03;let tx=0,tz=0,tn=0;g.scene.updateMatrixWorld(true);
  g.scene.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);if(v.y<lo){tx+=v.x;tz+=v.z;tn++;}}});
  if(tn){c.x=tx/tn;c.z=tz/tn;}
  let rad=0;g.scene.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i+=7){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);rad=Math.max(rad,Math.hypot(v.x-c.x,v.z-c.z));}});
  const half=Math.max(sz.y/2,rad)*1.03;const cam=new THREE.OrthographicCamera(-half,half,half,-half,.01,1000);
  const atlas=document.createElement('canvas');atlas.width=CELL*COLS;atlas.height=CELL*ROWS;const ag=atlas.getContext('2d');
  for(let i=0;i<FR;i++){const a=i/FR*Math.PI*2,d=Math.max(sz.x,sz.y,sz.z)*3;
    // level camera: the foot of the trunk on the middle of the cell's bottom edge, the angle a round it
    cam.position.set(c.x+Math.sin(a)*d,b.min.y+half,c.z+Math.cos(a)*d);cam.lookAt(c.x,b.min.y+half,c.z);cam.updateProjectionMatrix();
    r.render(s,cam);ag.drawImage(r.domElement,(i%COLS)*CELL,Math.floor(i/COLS)*CELL);}
  s.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of [].concat(o.material))for(const k in m)if(m[k]&&m[k].isTexture)m[k].dispose();}});
  return JSON.stringify({png:atlas.toDataURL('image/png'),size:half*2,height:sz.y,width:rad*2,frames:FR,cols:COLS,rows:ROWS});};
window.ready=true;`);
await esbuild.build({entryPoints:[path.join(tmp,'entry.js')],bundle:true,format:'esm',outfile:path.join(tmp,'bake.js'),nodePaths:[path.join(HERE,'node_modules')],logLevel:'error'});
fs.writeFileSync(path.join(tmp,'index.html'),'<!doctype html><body style="margin:0;background:transparent"><script type="module" src="bake.js"></script>');
const url=await serveDir(tmp);const b=await launch({w:CELL,h:CELL,port:9491});
await b.send('Page.navigate',{url:url+'index.html'});for(let i=0;i<60&&!(await b.ev('!!window.ready'));i++)await new Promise(r=>setTimeout(r,500));
for(const n of want){const t=Date.now();if(!fs.existsSync(/^sv_/.test(n)?path.join(HERE,'assets/models/fronts',n+'.glb'):path.join(HERE,'assets/city/ph',n,n+'.gltf'))){console.log('skip (not fetched)',n);continue;}
  try{const j=JSON.parse(await b.ev(`window.bake(${JSON.stringify(n)})`));const png=path.join(tmp,n+'.png');fs.writeFileSync(png,Buffer.from(j.png.split(',')[1],'base64'));
    const {execFileSync}=await import('child_process');execFileSync('magick',[png,'-define','webp:alpha-quality=90','-quality','88',path.join(OUT,n+'.webp')]);
    delete j.png;fs.writeFileSync(path.join(OUT,n+'.json'),JSON.stringify(j));console.log(n,`${Math.round(fs.statSync(path.join(OUT,n+'.webp')).size/1024)} KB, ${j.height.toFixed(1)} m tall,`,((Date.now()-t)/1000).toFixed(0)+' s');}
  catch(e){console.log('FAILED',n,e.message.slice(0,200));}}
b.close();fs.rmSync(tmp,{recursive:true,force:true});process.exit(0);

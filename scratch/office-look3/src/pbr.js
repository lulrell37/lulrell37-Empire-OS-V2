// Photo materials for the city and the estates (ambientCG, CC0; packed by pack-city.mjs, listed in window.__PACK).
// Real building facades (day photo + its lit windows at night), asphalt, paving, grass, siding, shingles, and the estates'
// stone, slate and rock. Every texture repeats in metres: geometry gives world-scale UVs (u,v = metres / tile).
// Streamed build (stream.js): each map starts as a tiny swatch of its photo's mean colour and the photo itself loads when he
// first comes within STREAM_R of a mesh that uses it (the same texture object, so materials never recompile); the city's own
// materials span the spawn, so they are in the start set. The one-file build loads every photo at once, as before.
import * as THREE from 'three';
import {cutaway} from './textures.js';
import {url,avg,STREAMED,manager,lazy,track as strack,ready as sready} from './stream.js';
import {hasKtx,loadKtx,wear,unwear,photo as ktxPhoto} from './ktx.js';
import {turf} from './turf.js';
const loader=new THREE.TextureLoader(manager);
if(typeof window!=='undefined')window.__pbrReady=()=>sready();
const cache={},entryOf=new Map();
const PLAIN={format:THREE.RGBAFormat,type:THREE.UnsignedByteType,generateMipmaps:true,flipY:true};   // an ordinary picture's settings, put back with the swatch
function swatch(hex){const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');g.fillStyle=hex||'#808080';g.fillRect(0,0,4,4);return c;}
// ?q=low (weak devices, and the checks on the 8 GB build machine) keeps the photos at their old sizes: colour 1024, relief / roughness
// 512 (owner, 2026-12-18: the build now carries 2048 for full quality, "make everything look 4k").
const LOW=typeof location!=='undefined'&&new URLSearchParams(location.search).get('q')==='low'&&new URLSearchParams(location.search).get('hitex')!=='1';   // ?hitex=1: full textures even on q=low (one-model comparison pictures); ?hitex=color: full colour photos, small relief maps (city pictures)
const HICOLOR=typeof location!=='undefined'&&new URLSearchParams(location.search).get('hitex')==='color';
const HIRS=typeof location!=='undefined'&&new URLSearchParams(location.search).get('hitex')==='rs';   // ?hitex=rs: only the real-look street's photos in full (its pictures on this small machine)
const PIC=LOW&&+new URLSearchParams(location.search).get('pic')||0;   // matCache.js
function fit(img,srgb,rs){const cap=PIC||(rs?(srgb?2048:1024):srgb?(HICOLOR?2048:1024):512);if(!LOW||!img||!(img.width>cap))return img;const k=cap/Math.max(img.width,img.height);
  const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;}
function tex(path,srgb){if(cache[path])return cache[path];const rs=HIRS&&path.includes('/rs_'),u=(LOW&&!rs&&!(srgb&&HICOLOR)&&url(path+'@lo'))||url(path);if(!u)return null;let t;
  if(!STREAMED){let done;strack(new Promise(r=>{done=r;setTimeout(r,15000);}));   // the timeout keeps a still from hanging on a bad image
    t=loader.load(u,()=>{if(LOW){t.image=fit(t.image,srgb,rs);t.needsUpdate=true;}done();},undefined,()=>done());}
  else{t=new THREE.Texture(swatch(avg(path)));t.needsUpdate=true;
    // reference-counted over the zones that need it (stream.js lazy/register): the photo goes on at the first acquire and comes off
    // (texture disposed, the swatch put back) at the last release; a load that finishes after its release is dropped.
    let n=0,p=null,gen=0;
    const e={acquire(){if(++n>1)return p;const my=++gen;return p=strack(new Promise(res=>{const to=setTimeout(res,15000);
        const photo=()=>new THREE.ImageLoader(manager).load(u,img=>{clearTimeout(to);if(my===gen&&n>0){t.dispose();t.image=fit(img,srgb);t.needsUpdate=true;}res();},undefined,()=>{clearTimeout(to);console.warn('photo material failed',path);res();});
        if(hasKtx(path))loadKtx(path).then(d=>{if(!d)return photo();clearTimeout(to);if(my===gen&&n>0){t.dispose();t.image=ktxPhoto(d);wear(t,d);t.needsUpdate=true;}res();});else photo();}));},
      release(){if(n<=0||--n>0)return;gen++;p=null;t.dispose();unwear(t,PLAIN);t.image=swatch(avg(path));t.needsUpdate=true;}};
    entryOf.set(t,lazy(e));}
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=THREE.Texture.DEFAULT_ANISOTROPY;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return cache[path]=t;}
// the streamed maps of a material, for stream.register()
function streamed(m){if(!STREAMED)return m;const fns=[];for(const k of['map','normalMap','roughnessMap','metalnessMap','emissiveMap']){const e=m[k]&&entryOf.get(m[k]);if(e)fns.push(e);}if(fns.length)m.userData.stream=fns;for(const e of fns)e.mats=(e.mats||0)+1;return m;}
// a room's own photos: whoever draws the room registers them (homeLive.js, aptHome.js, venues.js), so photos no drawn room uses are
// not wanted: they were kept for good with the other left-overs (stream.js loadOrphans).
export function whenDrawn(m){for(const e of m.userData.stream||[])e.late=(e.late||0)+1;return m;}
// photos a material blends in by hand (its own shader, not .map / .normalMap): the loader has to know it uses them, or they stay swatches of one flat
// colour. That was the Savage Land's mustard ground and the Marches' (found 2026-12-25).
export function blends(m,...tx){const L=m.userData.stream||[];for(const t of tx){const e=t&&entryOf.get(t);if(e&&!L.includes(e))L.push(e);}if(L.length)m.userData.stream=L;return m;}
export const has=p=>!!url(p);
// a surface material: name = assets/city/surf/<name>; o = extra MeshStandardMaterial params
// the grass photo's roughness map averages .26, which made every lawn and hillside shine like wet plastic: white glare on the ridges and a pale
// sheen on the ground looked at low (found 2026-12-22). Grass is matt.
const MATTE=new Set(['grass']);
const TURF=new Set(['grass','lawn']);   // `raw`: the caller paints this ground itself (the Marches, the Savage Land)
export function surface(name,{raw=false,...o}={}){const d=`assets/city/surf/${name}`;const map=tex(`${d}/color.jpg`,true);
  const m=new THREE.MeshStandardMaterial({map,normalMap:tex(`${d}/normal.jpg`),roughnessMap:MATTE.has(name)?null:tex(`${d}/rough.jpg`),roughness:1,vertexColors:true,color:map?0xffffff:0x999999,...o});
  m.userData.surf=name;if(o.normalScale!=null)m.normalScale=new THREE.Vector2(o.normalScale,o.normalScale);const c=cutaway(streamed(m));if(!map||!TURF.has(name)||raw)return c;c.userData.turfC=avg(`${d}/color.jpg`)||null;return turf(c);}
// a facade material: the day photo, and its own lit windows as the emission map (night strength set by main.js through winMats)
// tile = metres one texture repeat covers (square); floors = storeys in one repeat (3.6 m each)
export const FACADE={'018':{floors:6,look:'mid'},'019':{floors:6,look:'mid'},'020':{floors:6,look:'mid'},'024':{floors:6,look:'mid'},
  '021':{floors:12,look:'tall'},'022':{floors:12,look:'tall'},'025':{floors:12,look:'tall'},'023':{floors:8,look:'tall'}};
for(const k in FACADE)FACADE[k].tile=FACADE[k].floors*3.6;
const FM={};
export function facade(id){if(id in FM)return FM[id];const d=`assets/city/facade/${id}`;const map=tex(`${d}/color.jpg`,true);if(!map)return FM[id]=null;
  const metal=tex(`${d}/metal.jpg`);
  const m=new THREE.MeshStandardMaterial({map,normalMap:tex(`${d}/normal.jpg`),roughnessMap:tex(`${d}/rough.jpg`),roughness:1,metalnessMap:metal,metalness:metal?1:0,
    emissiveMap:tex(`${d}/emission.jpg`,true),emissive:0xffffff,emissiveIntensity:.05,vertexColors:true,envMapIntensity:1});
  return FM[id]=cutaway(streamed(m));}
export const ready=sready;
// let a still wait on other async loads too (the road's asphalt paint)
export const track=strack;

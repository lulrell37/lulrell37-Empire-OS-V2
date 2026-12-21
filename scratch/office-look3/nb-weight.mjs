// node nb-weight.mjs [design] : no browser. What a neighbour's furniture weighs: distinct models, triangles, picture memory
import fs from 'fs';import {neighborPlan} from './src/neighborPlans.js';import {ECAT} from './src/estateCatalog.js';
const read=f=>{const b=fs.readFileSync(f),n=b.readUInt32LE(12);return{j:JSON.parse(b.slice(20,20+n)),bin:b.slice(28+n)};};
import {photoCaps} from './sizes.mjs';const CAP=photoCaps();
const px=(b)=>{if(b[0]===0x89)return[b.readUInt32BE(16),b.readUInt32BE(20)];if(b.slice(0,4)+''==='RIFF'){const t=b.slice(12,16)+'';if(t==='VP8X')return[1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];if(t==='VP8 ')return[b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];const v=b.readUInt32LE(21);return[(v&16383)+1,((v>>14)&16383)+1];}
 for(let i=2;i<b.length;){if(b[i]!==255){i++;continue;}const m=b[i+1];if(m>=0xc0&&m<=0xc3)return[b.readUInt16BE(i+7),b.readUInt16BE(i+5)];i+=2+b.readUInt16BE(i+2);}return[0,0];};
const pl=neighborPlan(process.argv[2]||'colonial',5),N={};for(const f of pl.floors)for(const t of f.items)N[t.key]=(N[t.key]||0)+1;let T=0,M=0;const rows=[];
const W=(url)=>{if(!url||!fs.existsSync(url))return null;let j,imgs=[];if(url.endsWith('.glb')){const r=read(url);j=r.j;imgs=(j.images||[]).map(im=>{const v=j.bufferViews[im.bufferView];return px(r.bin.slice(v.byteOffset||0,(v.byteOffset||0)+v.byteLength));});}
 else{j=JSON.parse(fs.readFileSync(url));imgs=(j.images||[]).map(im=>{const f=url.replace(/[^/]+$/,'')+decodeURI(im.uri);const c=CAP[f]||1024;return fs.existsSync(f)?px(fs.readFileSync(f)).map(v=>Math.min(v,c)):[0,0];});}
 let tri=0;for(const m of j.meshes||[])for(const p of m.primitives)tri+=(p.indices!=null?j.accessors[p.indices].count:j.accessors[p.attributes.POSITION].count)/3;return{tri:Math.round(tri),mb:imgs.reduce((s,[w,h])=>s+w*h*4*1.33/1e6,0),w:imgs.map(i=>i[0]).join('/')};};
let L=0,LM=0;for(const k in N){const e=ECAT[k],a=W(e.url)||{tri:0,mb:0,w:'?'},l=W(e.lod);rows.push([a.tri*N[k],k,'x'+N[k],a.tri+' tri',a.mb.toFixed(0)+' MB',a.w,l?'| light '+l.tri+' tri '+l.mb.toFixed(0)+' MB '+l.w:'']);T+=a.tri*N[k];M+=a.mb;L+=(l||a).tri*N[k];LM+=(l||a).mb;}
rows.sort((a,b)=>b[0]-a[0]);for(const r of rows)console.log(r.slice(1).join('  '));console.log('models',rows.length,'| full: tris',T,'pictures',M.toFixed(0),'MB | light: tris',L,'pictures',LM.toFixed(0),'MB');

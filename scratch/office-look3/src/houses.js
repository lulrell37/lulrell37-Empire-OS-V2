// The suburb homes (owner, 2026-12-18): "all houses should not look the same inside and out" and "a gallery for homes I have you
// build but we don't place yet, then in build mode I can place or bulldoze lots".
//   DESIGNS  the gallery: each home design is fully modelled here (walls, roofs, framed windows, doors, porches, garages, balconies,
//            shutters, chimneys) in its own architectural style, sized to the lot it is placed on.
//   variety  every placed home draws its colours, materials, mirror image, garage side, fence, driveway and garden from its own seed,
//            so two lots with the same design still look different.
//   Neighborhood  owns the suburb lots (world.js lots along the residential streets): which design (or nothing) stands on each,
//            saved in the sim (sim.s.lots), rebuilt in place when he places or bulldozes one in build mode.
// Local frame of a design: x across the front, z toward the street (+z = the front), y up, the house footprint centred on 0.
import * as THREE from 'three';
import {Batch,col} from './util.js';
import {block,face,top,gable,hip,window_,balustrade,q} from './arch.js';
import {surface} from './pbr.js';
import {HomeInstances,HOME_GLB} from './homeModels.js';
import {yardPlan} from './yards.js';

// ---------------------------------------------------------------- small helpers
export function rngOf(seed){let s=(seed>>>0)||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
export function hashKey(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const pick=(R,a)=>a[Math.floor(R()*a.length)%a.length];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const C=c=>c&&c.isColor?c:col(c);
// materials: key -> [surface name or null (plain vertex colour), metres per texture repeat]
const MAT={stucco:['render',2.5],siding:['siding',2.4],brick:['bricks',1.6],stone:['ashlar',1.8],shingle:['shingles',2.5],clay:['clay',1.6],metal:['metalroof',1.4],
  deck:['deck',2],paving:['paving',2],concrete:['concrete',3],trim:[null,1],glass:[null,1],dark:[null,1],hedge:['lawn',1.5]};
export const MAT_KEYS=Object.keys(MAT);
const tile=k=>MAT[k][1];

// a context the design functions draw into: K.B[key] batches, K.R the seeded random, K.p the palette
function ctx(R,p){const B={};for(const k of MAT_KEYS)B[k]=new Batch();return {B,R,p,doors:[],garage:null,nav:[]};}

// walls of a box (no top), wall material + colour
function walls(K,m,x0,z0,x1,z1,y0,y1,c){block(K.B[m],x0,z0,x1,z1,y0,y1,tile(m),C(c),{noTop:true,shade:.88});}
// a slab with a top and edges (roof slabs, eaves, ledges, steps, sills): plain trim colour unless a material is given
function slab(K,x0,z0,x1,z1,y0,y1,c,m='trim'){block(K.B[m],x0,z0,x1,z1,y0,y1,tile(m),C(c),{shade:.82});}
// window on a wall face; side n/s/e/w, c = that wall's outer coordinate
function win(K,side,c,a0,a1,y0,y1,o={}){window_(K.B.glass,K.B.trim,side,c,a0,a1,y0,y1,{tile:1,frame:o.frame||K.p.frame,fw:o.fw??.09,depth:o.depth??.07,mull:o.mull??0,trans:o.trans??0,sill:o.sill??true});}
// a row of n windows evenly along a wall from a0 to a1 (skipping any whose middle falls in a gap [g0,g1])
function winRow(K,side,c,a0,a1,n,w,y0,y1,o={},gaps=[]){for(let i=0;i<n;i++){const m=a0+(a1-a0)*(i+.5)/n;if(gaps.some(([g0,g1])=>m>g0&&m<g1))continue;win(K,side,c,m-w/2,m+w/2,y0,y1,o);if(o.shutters)shutters(K,side,c,m-w/2,m+w/2,y0,y1,o.shutters);}}
// louvred shutters either side of a window on a front (s) or back (n) face, or e/w
function shutters(K,side,c,a0,a1,y0,y1,color){const w=Math.min(.55,(a1-a0)*.5),sg=side==='s'||side==='e'?1:-1,along=side==='s'||side==='n';
  for(const [p0,p1] of [[a0-.12-w,a0-.12],[a1+.12,a1+.12+w]]){
    const box=(u0,u1,v0,v1,d0,d1)=>{if(along)slab(K,u0,Math.min(c+sg*d0,c+sg*d1),u1,Math.max(c+sg*d0,c+sg*d1),v0,v1,color);else slab(K,Math.min(c+sg*d0,c+sg*d1),u0,Math.max(c+sg*d0,c+sg*d1),u1,v0,v1,color);};
    box(p0,p1,y0-.05,y0+.04,0,.06);box(p0,p1,y1-.04,y1+.05,0,.06);box(p0,p0+.06,y0,y1,0,.06);box(p1-.06,p1,y0,y1,0,.06);
    for(let y=y0+.1;y<y1-.08;y+=.13)box(p0+.06,p1-.06,y,y+.05,.01,.05);}}
// front door on the +z face at x (w wide, h tall), with frame, raised panels or glass, handle, step and wall lanterns either side
function door(K,x,zf,w,h,color,{glassDoor=false,frame=null,lanterns=true,step=true,arch=false}={}){const fr=frame||K.p.trim,d=C(color);
  const x0=x-w/2,x1=x+w/2;
  // surround
  slab(K,x0-.16,zf,x0,zf+.12,0,h,fr);slab(K,x1,zf,x1+.16,zf+.12,0,h,fr);if(!arch)slab(K,x0-.22,zf,x1+.22,zf+.16,h,h+.2,fr);
  if(glassDoor){q(K.B.glass,[x0,0,zf+.03],[x1,0,zf+.03],[x1,h,zf+.03],[x0,h,zf+.03],[[0,0],[1,0],[1,1],[0,1]],'#ffffff');
    slab(K,x0,zf+.02,x1,zf+.07,0,.08,fr);slab(K,x+(w>1.4?0:w*.3)-.03,zf+.02,x+(w>1.4?0:w*.3)+.03,zf+.07,0,h,fr);}
  else{q(K.B.dark,[x0,0,zf+.03],[x1,0,zf+.03],[x1,h,zf+.03],[x0,h,zf+.03],[[0,0],[1,0],[1,1],[0,1]],d);
    const pc=d.clone().multiplyScalar(.82);const cols=w>1.3?2:1;for(let r=0;r<2;r++)for(let k=0;k<cols;k++){const a=x0+.15+k*(w-.3)/cols,b=a+(w-.3)/cols-.12,y0=r?h*.5:.18,y1=r?h-.15:h*.45;
      for(const [u0,u1,v0,v1] of [[a,b,y0,y0+.04],[a,b,y1-.04,y1],[a,a+.04,y0,y1],[b-.04,b,y0,y1]])slab(K,u0,zf+.03,u1,zf+.055,v0,v1,pc,'dark');}
    slab(K,x1-.2,zf+.03,x1-.14,zf+.11,h*.45,h*.52,'#c9a54a');}
  if(step)slab(K,x0-.5,zf,x1+.5,zf+1,0,.16,'#bdb8ae','concrete');
  if(lanterns)for(const lx of [x0-.45,x1+.45]){slab(K,lx-.06,zf,lx+.06,zf+.1,h*.72,h*.72+.06,'#222');slab(K,lx-.1,zf+.1,lx+.1,zf+.3,h*.62,h*.62+.34,'#ffffff','glass');slab(K,lx-.13,zf+.08,lx+.13,zf+.33,h*.62+.34,h*.62+.4,'#222');}
  K.doors.push({x,z:zf});}
// sectional garage door on the +z face: frame, panels with grooves
function garageDoor(K,x0,x1,zf,h,color,{style='panel'}={}){const c=C(color),g=c.clone().multiplyScalar(.78),fr=K.p.trim;
  slab(K,x0-.15,zf,x0,zf+.1,0,h+.15,fr);slab(K,x1,zf,x1+.15,zf+.1,0,h+.15,fr);slab(K,x0-.15,zf,x1+.15,zf+.12,h,h+.18,fr);
  if(style==='glass'){q(K.B.glass,[x0,0,zf+.02],[x1,0,zf+.02],[x1,h,zf+.02],[x0,h,zf+.02],[[0,0],[1,0],[1,1],[0,1]],'#ffffff');
    for(let y=h/4;y<h-.1;y+=h/4)slab(K,x0,zf+.02,x1,zf+.06,y-.03,y+.03,color);for(let x=x0+(x1-x0)/4;x<x1-.1;x+=(x1-x0)/4)slab(K,x-.03,zf+.02,x+.03,zf+.06,0,h,color);}
  else{q(K.B.dark,[x0,0,zf+.02],[x1,0,zf+.02],[x1,h,zf+.02],[x0,h,zf+.02],[[0,0],[1,0],[1,1],[0,1]],c);
    for(let y=h/4;y<h-.1;y+=h/4)slab(K,x0,zf+.02,x1,zf+.045,y-.025,y+.025,g,'dark');
    if(style==='carriage'){for(const xx of [x0+.15,(x0+x1)/2+.08])for(let k=0;k<3;k++){const a=xx+k*((x1-x0)/2-.25)/3;slab(K,a+.05,zf+.02,a+((x1-x0)/2-.25)/3-.05,zf+.05,h*.72,h*.92,'#ffffff','glass');}
      slab(K,(x0+x1)/2-.03,zf+.02,(x0+x1)/2+.03,zf+.05,0,h,g,'dark');}}
  K.garage={x0,x1,z:zf};}
// a post: square with a base and a cap (tapered for craftsman); on a pier when pier>0
function post(K,x,z,y0,y1,s,color,{taper=0,pier=0,pierM='stone',pierC='#b9ab95'}={}){let y=y0;
  if(pier>0){slab(K,x-s*1.2,z-s*1.2,x+s*1.2,z+s*1.2,y0,y0+pier,pierC,pierM);slab(K,x-s*1.35,z-s*1.35,x+s*1.35,z+s*1.35,y0+pier,y0+pier+.08,'#cfc6b6','concrete');y=y0+pier+.08;}
  else slab(K,x-s*.75,z-s*.75,x+s*.75,z+s*.75,y0,y0+.18,color);
  if(taper>0){const b=s/2*(1+taper),t=s/2;q(K.B.trim,[x-b,y,z+b],[x+b,y,z+b],[x+t,y1-.2,z+t],[x-t,y1-.2,z+t],[[0,0],[1,0],[1,1],[0,1]],C(color));q(K.B.trim,[x+b,y,z-b],[x-b,y,z-b],[x-t,y1-.2,z-t],[x+t,y1-.2,z-t],[[0,0],[1,0],[1,1],[0,1]],C(color));
    q(K.B.trim,[x+b,y,z+b],[x+b,y,z-b],[x+t,y1-.2,z-t],[x+t,y1-.2,z+t],[[0,0],[1,0],[1,1],[0,1]],C(color));q(K.B.trim,[x-b,y,z-b],[x-b,y,z+b],[x-t,y1-.2,z+t],[x-t,y1-.2,z-t],[[0,0],[1,0],[1,1],[0,1]],C(color));}
  else slab(K,x-s/2,z-s/2,x+s/2,z+s/2,y,y1-.2,color);
  slab(K,x-s*.7,z-s*.7,x+s*.7,z+s*.7,y1-.2,y1,color);}
// flat roof with a parapet and coping, the roof deck membrane inside
function parapet(K,x0,z0,x1,z1,y,h,m,c,cap){const t=.22;walls(K,m,x0,z0,x1,z1,y,y+h,c);walls(K,m,x0+t,z0+t,x1-t,z1-t,y+.2,y+h,c);
  top(K.B.trim,x0+t,z0+t,x1-t,z1-t,y+.2,1,C('#8b8a86'));for(const [a,b,c2,d] of [[x0-.04,z0-.04,x1+.04,z0+t],[x0-.04,z1-t,x1+.04,z1+.04],[x0-.04,z0,x0+t,z1],[x1-t,z0,x1+.04,z1]])slab(K,a,b,c2,d,y+h,y+h+.08,cap||'#e9e5dc');}
// thin roof slab with an overhang (modern), white fascia
function roofSlab(K,x0,z0,x1,z1,y,o,c='#f2f0ea'){slab(K,x0-o,z0-o,x1+o,z1+o,y,y+.28,c);top(K.B.trim,x0-o+.1,z0-o+.1,x1+o-.1,z1+o-.1,y+.285,1,C('#8f8e8a'));}
// glass balustrade along a line at height y
function glassRail(K,ax,az,bx,bz,y,h=1.05){q(K.B.glass,[ax,y,az],[bx,y,bz],[bx,y+h,bz],[ax,y+h,az],[[0,0],[1,0],[1,1],[0,1]],'#ffffff');q(K.B.glass,[bx,y,bz],[ax,y,az],[ax,y+h,az],[bx,y+h,bz],[[0,0],[1,0],[1,1],[0,1]],'#ffffff');
  const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L;slab(K,Math.min(ax,bx)-.03-Math.abs(uz)*.03,Math.min(az,bz)-.03-Math.abs(ux)*.03,Math.max(ax,bx)+.03+Math.abs(uz)*.03,Math.max(az,bz)+.03+Math.abs(ux)*.03,y+h,y+h+.05,'#2b2b2b');}
// wrought-iron railing (balconettes, fences): top and bottom rails and thin bars
function ironRail(K,ax,az,bx,bz,y,h,c='#1e1e1e'){const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,P=s=>[ax+ux*s,az+uz*s];
  const bar=(s0,s1,y0,y1,w)=>{const a=P(s0),b=P(s1);slab(K,Math.min(a[0],b[0])-w,Math.min(a[1],b[1])-w,Math.max(a[0],b[0])+w,Math.max(a[1],b[1])+w,y0,y1,c,'dark');};
  bar(0,L,y,y+.04,.02);bar(0,L,y+h-.05,y+h,.025);for(let s=.06;s<L;s+=.13)bar(s,s,y,y+h,.012);}
// chimney: brick stack with a stone cap
function chimney(K,x,z,y0,y1,w=1,d=.7,m='brick',c='#9a5a44'){walls(K,m,x-w/2,z-d/2,x+w/2,z+d/2,y0,y1,c);slab(K,x-w/2-.08,z-d/2-.08,x+w/2+.08,z+d/2+.08,y1,y1+.14,'#bcb7ad','concrete');
  top(K.B.dark,x-w/2+.12,z-d/2+.12,x+w/2-.12,z+d/2-.12,y1+.15,1,C('#1a1a1a'));}
// eave fascia band along a wall top (gutter line)
function fascia(K,x0,z0,x1,z1,y,o,c){for(const [a,b,c2,d] of [[x0-o,z1+o-.18,x1+o,z1+o],[x0-o,z0-o,x1+o,z0-o+.18],[x0-o,z0-o,x0-o+.18,z1+o],[x1+o-.18,z0-o,x1+o,z1+o]])slab(K,a,b,c2,d,y-.22,y,c);}
// arched opening head (semicircle of the surround and the glass above a rectangular window or door) on the +z face
function archHead(K,x0,x1,y,zf,{glass=true,frame=K.p.trim,depth=.12,fill=null}={}){const r=(x1-x0)/2,xm=(x0+x1)/2,n=10;
  for(let i=0;i<n;i++){const a0=Math.PI*i/n,a1=Math.PI*(i+1)/n,p0=[xm+Math.cos(a0)*r,y+Math.sin(a0)*r],p1=[xm+Math.cos(a1)*r,y+Math.sin(a1)*r];
    if(glass||fill)q(fill?K.B.dark:K.B.glass,[xm,y,zf+.03],[p0[0],p0[1],zf+.03],[p1[0],p1[1],zf+.03],[xm,y,zf+.03],[[0,0],[1,0],[1,1],[0,1]],fill?C(fill):'#ffffff');
    const o0=[xm+Math.cos(a0)*(r+.16),y+Math.sin(a0)*(r+.16)],o1=[xm+Math.cos(a1)*(r+.16),y+Math.sin(a1)*(r+.16)];
    q(K.B.trim,[p0[0],p0[1],zf+depth],[o0[0],o0[1],zf+depth],[o1[0],o1[1],zf+depth],[p1[0],p1[1],zf+depth],[[0,0],[1,0],[1,1],[0,1]],C(frame));}}

// ---------------------------------------------------------------- the designs (the gallery)
// size(lot) -> {W,D}; build(K,W,D) draws the house in its local frame. Each design picks its own palette from K.p.
const PAL={
  modern:[{wall:'#f4f2ee',acc:'#8a6a4a',frame:'#1d1d1f',trim:'#f4f2ee',door:'#6b4a32'},{wall:'#e9e7e2',acc:'#5d6064',frame:'#232325',trim:'#f0eee9',door:'#2b2b2d'},{wall:'#ffffff',acc:'#a47b52',frame:'#2a2a2a',trim:'#ffffff',door:'#8a6240'},{wall:'#d9d4cb',acc:'#3c3f43',frame:'#1b1b1b',trim:'#ece8e1',door:'#3a2a20'}],
  med:[{wall:'#f1d9b5',trim:'#f6ead6',roof:'#ffffff',frame:'#4a3a2c',door:'#5a3420'},{wall:'#f3c9a6',trim:'#f7e7d3',roof:'#f0e0d0',frame:'#3b2f25',door:'#4b2b1a'},{wall:'#efe3c8',trim:'#ffffff',roof:'#e6c8b0',frame:'#3a3a3a',door:'#2f4a3a'},{wall:'#f5e6a8',trim:'#fbf4e2',roof:'#ffffff',frame:'#4a3628',door:'#6b2a22'},{wall:'#eac2b0',trim:'#f8eee6',roof:'#f2d8c4',frame:'#3c3c3c',door:'#2c3e57'}],
  deco:[{wall:'#a9dcc7',acc:'#f6f1e6',band:'#4f9c86',trim:'#f6f1e6',frame:'#f6f1e6',door:'#e07a5f'},{wall:'#f5c6c8',acc:'#fff7ee',band:'#d66b7a',trim:'#fff7ee',frame:'#fff7ee',door:'#3d8b9b'},{wall:'#f6e8a6',acc:'#ffffff',band:'#e0a53a',trim:'#ffffff',frame:'#ffffff',door:'#2e6f8e'},
    {wall:'#bfdcf1',acc:'#ffffff',band:'#4f8bc0',trim:'#ffffff',frame:'#ffffff',door:'#e8a33d'},{wall:'#ddcdf0',acc:'#fffaf2',band:'#8e6cc0',trim:'#fffaf2',frame:'#fffaf2',door:'#2f8a7a'},{wall:'#fbfaf6',acc:'#fbfaf6',band:'#2fa39a',trim:'#fbfaf6',frame:'#fbfaf6',door:'#f07f6a'}],
  craft:[{wall:'#7f9177',trim:'#efe8d6',roof:'#6a6a66',frame:'#efe8d6',door:'#7a4e2c',stone:'#b5a690'},{wall:'#5f7488',trim:'#f1ece1',roof:'#4e4e4c',frame:'#f1ece1',door:'#a3452c',stone:'#a69a88'},{wall:'#c49a46',trim:'#f3eddc',roof:'#5b4a3d',frame:'#3f3a33',door:'#3f5a45',stone:'#b2a38c'},{wall:'#8c3f33',trim:'#efe6d2',roof:'#4a4644',frame:'#efe6d2',door:'#2f3a46',stone:'#a99b86'},{wall:'#6e7253',trim:'#e9e1cb',roof:'#5c584e',frame:'#e9e1cb',door:'#8a5a2b',stone:'#c0b39d'}],
  ranch:[{wall:'#9e5a45',upper:'#e8e1d2',trim:'#f4f1ea',roof:'#5d5a57',frame:'#f4f1ea',door:'#2d4a63',shut:'#2d4a63'},{wall:'#c2a682',upper:'#ece4d3',trim:'#ffffff',roof:'#6b625a',frame:'#ffffff',door:'#7a2c2c',shut:'#3b3b3b'},{wall:'#b9b8b3',upper:'#d9d7d0',trim:'#ffffff',roof:'#3f4246',frame:'#ffffff',door:'#c7932f',shut:'#2e3b30'},{wall:'#a1735a',upper:'#c8d3d6',trim:'#ffffff',roof:'#4f4c49',frame:'#ffffff',door:'#3a3a3a',shut:'#5b6f7a'}],
  colonial:[{wall:'#f6f4ee',trim:'#ffffff',roof:'#3c3d40',frame:'#ffffff',door:'#1f3a5f',shut:'#1d2733'},{wall:'#efe3b8',trim:'#ffffff',roof:'#4a4442',frame:'#ffffff',door:'#2f4a35',shut:'#2a3a2e'},{wall:'#c9d6de',trim:'#ffffff',roof:'#3b3d42',frame:'#ffffff',door:'#8b1e2b',shut:'#25364a'},{wall:'#9b4d3b',brick:true,trim:'#ffffff',roof:'#353535',frame:'#ffffff',door:'#111111',shut:'#111111'}],
  farm:[{wall:'#f7f6f2',trim:'#f7f6f2',roof:'#2b2c2e',frame:'#151515',door:'#8a5a34',post:'#1b1b1b'},{wall:'#eceae4',trim:'#eceae4',roof:'#3a3d40',frame:'#1b1b1b',door:'#1b1b1b',post:'#8a6440'},{wall:'#3a3d40',trim:'#3a3d40',roof:'#1f2022',frame:'#111111',door:'#b07a45',post:'#b07a45'},{wall:'#dfe3dd',trim:'#f4f4f0',roof:'#2b2c2e',frame:'#1e1e1e',door:'#2f4f45',post:'#1e1e1e'}],
  conch:[{wall:'#7fd1c8',trim:'#ffffff',roof:'#e6e8ea',frame:'#ffffff',door:'#f0806a',shut:'#f0806a'},{wall:'#f7b79a',trim:'#ffffff',roof:'#dfe2e5',frame:'#ffffff',door:'#2f8f9d',shut:'#2f8f9d'},{wall:'#f8e17c',trim:'#ffffff',roof:'#e2e5e8',frame:'#ffffff',door:'#5fa6c9',shut:'#5fa6c9'},
    {wall:'#c9b2e6',trim:'#ffffff',roof:'#e4e6e9',frame:'#ffffff',door:'#68b39a',shut:'#68b39a'},{wall:'#a7d7f0',trim:'#ffffff',roof:'#e0e3e6',frame:'#ffffff',door:'#f3b24f',shut:'#f3b24f'}],
  town:[{wall:'#8c4b3a',upper:'#ece9e2',trim:'#ececec',frame:'#202020',door:'#202020'},{wall:'#5a5d61',upper:'#f4f2ed',trim:'#f4f2ed',frame:'#1c1c1c',door:'#9b6b43'},{wall:'#b67a5a',upper:'#2f3236',trim:'#e8e5df',frame:'#e8e5df',door:'#e8e5df'},{wall:'#d8cfc1',upper:'#ffffff',trim:'#ffffff',frame:'#2a2a2a',door:'#2f6d6a'}]};

export const DESIGNS=[
 {id:'modern',name:'Coral Gables Modern',style:'Miami modern',blurb:'White stucco boxes, floor-to-ceiling glass, a cantilevered upper floor with a wood-slat screen and a glass-railed terrace.',beds:4,baths:3.5,stories:2,price:1450000,pal:'modern',
  size:L=>({W:clamp(L.w-2.4,10.5,15.5),D:clamp(L.d-4,8,11)}),build:buildModern},
 {id:'mediterranean',name:'Spanish Revival Villa',style:'Mediterranean',blurb:'Warm stucco, a clay barrel-tile hip roof, an arched front door, arched windows and wrought-iron balconettes.',beds:4,baths:3,stories:2,price:1180000,pal:'med',
  size:L=>({W:clamp(L.w-2.4,10,15),D:clamp(L.d-4,8,11)}),build:buildMed},
 {id:'deco',name:'South Beach Deco Cottage',style:'Art Deco',blurb:'A pastel one-storey cottage: stepped parapet over the door, speed lines round the corner, eyebrow ledges and a porthole window.',beds:2,baths:2,stories:1,price:690000,pal:'deco',
  size:L=>({W:clamp(L.w-3,9,13),D:clamp(L.d-4.5,7.5,10)}),build:buildDeco},
 {id:'craftsman',name:'Craftsman Bungalow',style:'Craftsman',blurb:'Lap siding, a low front gable with deep eaves, a full-width porch on tapered columns over stone piers, and a stone chimney.',beds:3,baths:2,stories:1.5,price:760000,pal:'craft',
  size:L=>({W:clamp(L.w-2.6,9,13.5),D:clamp(L.d-4,8,11)}),build:buildCraft},
 {id:'ranch',name:'Mid-Century Ranch',style:'Ranch',blurb:'Long and low: brick base, a shallow hip roof, a picture window with shutters and an attached garage.',beds:3,baths:2,stories:1,price:640000,pal:'ranch',
  size:L=>({W:clamp(L.w-2,11,17),D:clamp(L.d-4.5,7.5,10)}),build:buildRanch},
 {id:'colonial',name:'Georgian Colonial',style:'Colonial',blurb:'Two storeys, symmetrical, shuttered windows, a columned portico with a pediment, chimneys at both ends.',beds:4,baths:2.5,stories:2,price:980000,pal:'colonial',
  size:L=>({W:clamp(L.w-2.4,10.5,15),D:clamp(L.d-4.2,7.5,10)}),build:buildColonial},
 {id:'farmhouse',name:'Modern Farmhouse',style:'Modern farmhouse',blurb:'Board and batten, black-framed windows, steep metal-roofed gables and a covered front porch with barn lights.',beds:4,baths:3,stories:2,price:1050000,pal:'farm',
  size:L=>({W:clamp(L.w-2.4,10.5,15),D:clamp(L.d-4,8,11)}),build:buildFarm},
 {id:'conch',name:'Key West Conch House',style:'Tropical',blurb:'Raised on piers with a lattice skirt, two storeys of front porches with white balustrades, Bahama shutters and a metal roof.',beds:3,baths:2.5,stories:2,price:890000,pal:'conch',
  size:L=>({W:clamp(L.w-3,9,13),D:clamp(L.d-4.5,8,10.5)}),build:buildConch},
 {id:'townhouse',name:'Brickell Townhouse',style:'Urban townhouse',blurb:'Narrow and tall: three storeys of brick and stucco, a garage below, a balcony and a roof deck under a pergola.',beds:3,baths:3.5,stories:3,price:1120000,pal:'town',
  size:L=>({W:clamp(L.w*.6,7,9),D:clamp(L.d-4,8.5,11)}),build:buildTown}];
export const designById=id=>DESIGNS.find(d=>d.id===id);
// does a design fit a lot: a modelled one by its real footprint (a metre to spare each side, its depth inside the lot plus a
// metre into the front setback for steps), the procedural ones by their size rule
export function fitsLot(d,l){const g=HOME_GLB[d.id];if(g)return g.size[0]<=l.w-1.6&&g.size[2]<=l.d+1;return d.size(l).W<=l.w+.01;}

function buildModern(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,z1=D/2,H1=3.3,H2=3.1;
  const gar=W>=12&&R()<.8,gw=3.4;const gx0=x1-gw;
  // ground floor: the living wing glass front, garage at the right
  walls(K,'stucco',x0,z0,x1,z1,0,H1,p.wall);
  slab(K,x0-.02,z0-.02,x1+.02,z1+.02,0,.14,'#3b3b3b');
  const gl1=gar?gx0-2.4:x1-2.6;
  win(K,'s',z1,x0+.8,gl1,.25,H1-.35,{mull:Math.max(1,Math.round((gl1-x0-.8)/1.6)-1),fw:.06,depth:.05,sill:false});
  door(K,(gl1+(gar?gx0:x1))/2,z1,1.15,2.6,p.door,{frame:p.frame,lanterns:false});
  // a vertical wood-slat panel beside the door
  for(let x=gl1+.1;x<gl1+.6;x+=.12)slab(K,x,z1,x+.07,z1+.08,0,H1-.1,p.acc,'deck');
  if(gar)garageDoor(K,gx0+.3,x1-.3,z1,2.4,'#b7b9bb',{style:R()<.5?'glass':'panel'});
  winRow(K,'w',x0,z0+1,z1-1,2,1.6,.9,2.6,{fw:.06,sill:false});winRow(K,'e',x1,z0+1,z1-1,2,1.4,.9,2.6,{fw:.06,sill:false});
  win(K,'n',z0,x0+1,x1-1,.25,H1-.35,{mull:4,fw:.06,sill:false});
  // upper floor: cantilevered forward over the glass, set back from one side for the terrace
  const ux0=x0+(R()<.5?0:1.2),ux1=x1-2.6,uz1=z1+1.2;
  walls(K,'stucco',ux0,z0,ux1,uz1,H1,H1+H2,p.wall);top(K.B.stucco,ux0,z0,ux1,uz1,H1,2.5,C(p.wall));
  q(K.B.stucco,[ux0,H1,uz1],[ux1,H1,uz1],[ux1,H1,z1],[ux0,H1,z1],[[0,0],[1,0],[1,1],[0,1]],C(p.wall).clone().multiplyScalar(.7));
  const rib=ux0+(ux1-ux0)*.55;win(K,'s',uz1,ux0+.6,rib,H1+.7,H1+H2-.4,{mull:2,fw:.06,sill:false});
  for(let x=rib+.25;x<ux1-.3;x+=.14)slab(K,x,uz1,x+.08,uz1+.1,H1+.25,H1+H2-.25,p.acc,'deck');
  winRow(K,'e',ux1,z0+.8,uz1-.8,2,1.2,H1+.8,H1+H2-.5,{fw:.06,sill:false});win(K,'n',z0,ux0+.8,ux1-.8,H1+.7,H1+H2-.4,{mull:2,fw:.06,sill:false});
  roofSlab(K,x0,z0,x1,z1,H1,.35);roofSlab(K,ux0,z0,ux1,uz1,H1+H2,.7);
  // the terrace on the lower roof with a glass rail
  glassRail(K,ux1+.1,z1+.3,x1+.3,z1+.3,H1+.28);glassRail(K,x1+.3,z0-.3,x1+.3,z1+.3,H1+.28);
  K.nav.push([x0,z0,x1,uz1]);}

function buildMed(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,z1=D/2,two=R()<.65,H=3.1;
  // main block (two storeys on one side when two) and a one-storey wing with its own hip
  const split=x0+W*(two?.58:1);
  walls(K,'stucco',x0,z0,split,z1,0,two?H*2:H,p.wall);slab(K,x0-.05,z0-.05,split+.05,z1+.05,0,.4,p.trim,'stucco');
  hip(K.B.clay,x0,z0,split,z1,two?H*2:H,1.6,tile('clay'),C(p.roof),.55);fascia(K,x0,z0,split,z1,two?H*2:H,.55,p.trim);
  if(two){walls(K,'stucco',split,z0+.8,x1,z1,0,H,p.wall);slab(K,split,z0+.8-.05,x1+.05,z1+.05,0,.4,p.trim,'stucco');hip(K.B.clay,split,z0+.8,x1,z1,H,1.2,tile('clay'),C(p.roof),.5);}
  // arched door with a deep wood door and an arched surround
  const dx=two?x0+(split-x0)*.5:0;door(K,dx,z1,1.2,2.3,p.door,{frame:p.trim,arch:true,lanterns:true});archHead(K,dx-.6,dx+.6,2.3,z1,{glass:false,frame:p.trim,fill:p.door});
  // arched windows on the ground floor
  const aw=1.15;for(const xm of two?[x0+1.3,split-1.3,(split+x1)/2]:[x0+1.6,x1-1.6,x0+W*.25+.3,x1-W*.25-.3].filter(x=>Math.abs(x-dx)>1.6)){win(K,'s',z1,xm-aw/2,xm+aw/2,.7,2.2,{mull:1,trans:1});archHead(K,xm-aw/2,xm+aw/2,2.2,z1);}
  if(two){// upper windows with wrought-iron balconettes
    for(const xm of [x0+1.3,dx,split-1.3]){win(K,'s',z1,xm-.55,xm+.55,H+.4,H+2.1,{mull:1,trans:1});slab(K,xm-.8,z1,xm+.8,z1+.45,H+.2,H+.32,p.trim);ironRail(K,xm-.75,z1+.42,xm+.75,z1+.42,H+.32,.85);}
    chimney(K,x0+1.2,z0+1,H*2-1,H*2+2.2,.9,.7,'stucco',p.wall);}
  winRow(K,'w',x0,z0+1,z1-1,2,1,.8,2.2,{mull:1});winRow(K,'e',x1,z0+1.8,z1-1,2,1,.8,2.2,{mull:1});winRow(K,'n',z0,x0+1,split-1,3,1,.8,2.2,{mull:1});
  // garage as its own little wing behind the porch line when the lot allows: a carriage door
  if(!two&&W>12){garageDoor(K,x1-3.4,x1-.4,z1,2.3,p.door,{style:'carriage'});}
  if(two&&x1-split>3.2)garageDoor(K,split+.35,x1-.35,z1,2.3,p.door,{style:'carriage'});
  K.nav.push([x0,z0,x1,z1]);}

function buildDeco(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,z1=D/2,H=3.4;
  walls(K,'stucco',x0,z0,x1,z1,0,H,p.wall);slab(K,x0-.04,z0-.04,x1+.04,z1+.04,0,.35,p.band,'stucco');
  parapet(K,x0,z0,x1,z1,H,.7,'stucco',p.wall,p.acc);
  // speed lines: three thin bands round the front and one side
  for(let k=0;k<3;k++){const y=H-.35-k*.22;slab(K,x0-.03,z1,x1+.03,z1+.06,y,y+.07,p.band,'stucco');slab(K,R()<.5?x1:x0-.06,z0,R()<.5?x1+.06:x0,z1+.06,y,y+.07,p.band,'stucco');}
  // the stepped pylon over the door
  const dx=(R()<.5?-1:1)*W*.18;for(let k=0;k<3;k++){const w=2.2-k*.55,y=H+.7+k*.45;walls(K,'stucco',dx-w/2,z1-.6,dx+w/2,z1+.15,H,y+.45,p.wall);slab(K,dx-w/2-.05,z1-.65,dx+w/2+.05,z1+.2,y+.45,y+.53,p.acc);}
  for(const s of [-1,1])slab(K,dx+s*.35-.05,z1+.15,dx+s*.35+.05,z1+.22,H+.2,H+1.9,p.band,'stucco');
  door(K,dx,z1,1.1,2.3,p.door,{frame:p.acc});slab(K,dx-1.1,z1,dx+1.1,z1+.9,2.6,2.72,p.acc);// eyebrow canopy over the door
  // porthole beside the door
  {const px=dx+(dx>0?-1.5:1.5),py=1.6,r=.36;for(let i=0;i<16;i++){const a0=i/16*Math.PI*2,a1=(i+1)/16*Math.PI*2,P=(a,rr,zz)=>[px+Math.cos(a)*rr,py+Math.sin(a)*rr,zz];
    q(K.B.glass,P(a0,0,z1+.03),P(a0,r,z1+.03),P(a1,r,z1+.03),P(a1,0,z1+.03),[[0,0],[1,0],[1,1],[0,1]],'#ffffff');q(K.B.trim,P(a0,r,z1+.1),P(a0,r+.14,z1+.1),P(a1,r+.14,z1+.1),P(a1,r,z1+.1),[[0,0],[1,0],[1,1],[0,1]],C(p.acc));}}
  // windows with eyebrow ledges; a corner window wrapping the far corner
  const wx=dx>0?x0+1.3:x1-1.3;win(K,'s',z1,wx-.9,wx+.9,.9,2.4,{mull:2,trans:1});slab(K,wx-1.15,z1,wx+1.15,z1+.5,2.6,2.68,p.acc);
  const cx=dx>0?x0:x1,sg=dx>0?1:-1;win(K,'s',z1,Math.min(cx,cx+sg*1.6),Math.max(cx,cx+sg*1.6),.9,2.4,{mull:1,fw:.06});win(K,dx>0?'w':'e',cx,z1-1.6,z1,.9,2.4,{mull:1,fw:.06});
  winRow(K,dx>0?'e':'w',dx>0?x1:x0,z0+1,z1-1,2,1.1,.9,2.3,{mull:1});winRow(K,'n',z0,x0+1,x1-1,3,1,.9,2.3,{mull:1});
  K.nav.push([x0,z0,x1,z1]);}

function buildCraft(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,porch=2.4,z1=D/2-porch,H=3;
  slab(K,x0-.1,z0-.1,x1+.1,z1+.1,0,.6,p.stone,'stone');walls(K,'siding',x0,z0,x1,z1,.6,H+.6,p.wall);
  const o=.8;gable(K.B.shingle,x0,z0,x1,z1+porch,H+.6,2.4,tile('shingle'),C(p.roof),{axis:'z',o,endB:K.B.siding,endTile:tile('siding'),endColor:C(p.wall)});
  // the porch: deck, stone piers with tapered columns, a beam, steps, and the front gable over it with its vent
  slab(K,x0,z1,x1,z1+porch,0,.6,'#8c7b66','deck');top(K.B.deck,x0,z1,x1,z1+porch,.601,2,C('#b39a7a'));
  for(const x of [x0+.35,0,x1-.35])post(K,x,z1+porch-.35,.6,H+.6,.34,p.trim,{taper:.6,pier:1.05,pierC:p.stone});
  slab(K,x0,z1+porch-.6,x1,z1+porch-.1,H+.25,H+.6,p.trim);for(let s=0;s<3;s++)slab(K,-1,z1+porch+s*.32,1,z1+porch+(s+1)*.32,0,.6-s*.2,'#a99a86','deck');
  q(K.B.trim,[-.8,H+1.3,z1+porch+o-.02],[.8,H+1.3,z1+porch+o-.02],[0,H+2.2,z1+porch+o-.02],[0,H+2.2,z1+porch+o-.02],[[0,0],[1,0],[.5,1],[.5,1]],C(p.trim));
  door(K,x0+W*.3,z1,1,2.1,p.door,{frame:p.trim,step:false});
  for(const xm of [x1-W*.28])win(K,'s',z1,xm-1.1,xm+1.1,1.3,2.6,{mull:2,trans:1});
  winRow(K,'w',x0,z0+.8,z1-.8,2,1,1.4,2.6,{mull:1,trans:1});winRow(K,'e',x1,z0+.8,z1-.8,2,1,1.4,2.6,{mull:1,trans:1});winRow(K,'n',z0,x0+1,x1-1,3,1,1.4,2.6,{mull:1,trans:1});
  // gable-end window in the attic (front) and the stone chimney on one side
  win(K,'s',z1+.01,-.6,.6,H+1,H+1.9,{mull:1});chimney(K,(R()<.5?x0-.45:x1+.45),z0+D*.3,0,H+3.4,.9,1.1,'stone',p.stone);
  K.nav.push([x0,z0,x1,z1]);}

function buildRanch(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,z1=D/2,H=2.8,gar=W>=13,gw=gar?5.8:0;const gx0=x1-gw;
  walls(K,'brick',x0,z0,x1,z1,0,1.1,p.wall);walls(K,R()<.5?'siding':'brick',x0,z0,x1,z1,1.1,H,R()<.5?p.upper:p.wall);slab(K,x0-.04,z0-.04,x1+.04,z1+.04,1.08,1.16,p.trim);
  hip(K.B.shingle,x0,z0,x1,z1,H,1.5,tile('shingle'),C(p.roof),.7);fascia(K,x0,z0,x1,z1,H,.7,p.trim);
  if(gar)garageDoor(K,gx0+.3,x1-.3,z1,2.2,'#f3f1ec',{style:R()<.5?'carriage':'panel'});
  const dx=gar?gx0-1.6:x0+W*.62;door(K,dx,z1,1,2.1,p.door,{frame:p.trim});
  // stoop posts and a small gable over the door
  for(const x of [dx-1.1,dx+1.1])post(K,x,z1+1.2,.16,H,.16,p.trim);slab(K,dx-1.3,z1,dx+1.3,z1+1.4,H-.15,H,p.trim);
  const pw=Math.min(3.4,dx-x0-1.8);if(pw>1.6){const xm=x0+.9+pw/2;win(K,'s',z1,xm-pw/2,xm+pw/2,.9,2.3,{mull:2});shutters(K,'s',z1,xm-pw/2,xm+pw/2,.9,2.3,p.shut);}
  winRow(K,'w',x0,z0+1,z1-1,2,1,1,2.2,{mull:1});winRow(K,'n',z0,x0+1,x1-1,4,1.1,1,2.2,{mull:1});if(!gar)winRow(K,'e',x1,z0+1,z1-1,2,1,1,2.2,{mull:1});
  if(R()<.6)chimney(K,x0+W*.3,z0+D*.35,H,H+2.2,1,.7,'brick',p.wall);
  K.nav.push([x0,z0,x1,z1]);}

function buildColonial(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,z1=D/2,H=2.9,m=p.brick?'brick':'siding';
  walls(K,m,x0,z0,x1,z1,0,H*2,p.wall);slab(K,x0-.06,z0-.06,x1+.06,z1+.06,0,.45,'#bdb6aa','stone');
  gable(K.B.shingle,x0,z0,x1,z1,H*2,2.6,tile('shingle'),C(p.roof),{axis:'x',o:.4,endB:K.B[m],endTile:tile(m),endColor:C(p.wall)});
  slab(K,x0-.1,z1,x1+.1,z1+.3,H*2-.3,H*2,p.trim);slab(K,x0-.1,z0-.3,x1+.1,z0,H*2-.3,H*2,p.trim);   // the cornice
  for(const x of [x0,x1]){slab(K,x-.12,z1-.12,x+.12,z1+.12,0,H*2,p.trim);slab(K,x-.12,z0-.12,x+.12,z0+.12,0,H*2,p.trim);}   // corner boards
  // five bays: windows up, four windows and the door down
  const bays=5,bw=1.05;for(let i=0;i<bays;i++){const xm=x0+W*(i+.5)/bays;win(K,'s',z1,xm-bw/2,xm+bw/2,H+.6,H+2.1,{mull:1,trans:1});shutters(K,'s',z1,xm-bw/2,xm+bw/2,H+.6,H+2.1,p.shut);
    if(i!==2){win(K,'s',z1,xm-bw/2,xm+bw/2,.9,2.4,{mull:1,trans:1});shutters(K,'s',z1,xm-bw/2,xm+bw/2,.9,2.4,p.shut);}}
  door(K,0,z1,1.1,2.4,p.door,{frame:p.trim,lanterns:true});
  // the portico: two columns, an entablature and a pediment
  const pd=1.6;for(const x of [-1.3,1.3])post(K,x,z1+pd-.25,.16,H+.2,.32,p.trim);slab(K,-1.6,z1,1.6,z1+pd,H,H+.45,p.trim);
  gable(K.B.shingle,-1.6,z1,1.6,z1+pd,H+.45,.9,tile('shingle'),C(p.roof),{axis:'z',o:.15,endB:K.B.trim,endTile:1,endColor:C(p.trim)});slab(K,-1.6,z1,1.6,z1+pd,.16,.3,'#d2ccbf','stone');
  winRow(K,'w',x0,z0+1,z1-1,2,1,H+.6,H+2.1,{mull:1,trans:1});winRow(K,'e',x1,z0+1,z1-1,2,1,H+.6,H+2.1,{mull:1,trans:1});
  winRow(K,'w',x0,z0+1,z1-1,2,1,.9,2.4,{mull:1,trans:1});winRow(K,'e',x1,z0+1,z1-1,2,1,.9,2.4,{mull:1,trans:1});winRow(K,'n',z0,x0+1,x1-1,5,1,.9,2.4,{mull:1,trans:1});winRow(K,'n',z0,x0+1,x1-1,5,1,H+.6,H+2.1,{mull:1,trans:1});
  for(const x of [x0+.7,x1-.7])chimney(K,x,0,H*2,H*2+3.2,1.1,.8,'brick',p.brick?p.wall:'#8f4a38');
  K.nav.push([x0,z0,x1,z1]);}

function buildFarm(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,z1=D/2-1.8,H=2.9,wing=W*.38,side=R()<.5?-1:1;
  const wx0=side<0?x0:x1-wing,wx1=wx0+wing;
  // main side-gabled two-storey body, a front-gabled wing forward on one side, board and batten everywhere
  walls(K,'siding',x0,z0,x1,z1,0,H*2,p.wall);walls(K,'siding',wx0,z1,wx1,z1+1.8,0,H*1.6,p.wall);
  for(let x=x0+.3;x<x1;x+=.6)if(x<wx0||x>wx1)slab(K,x-.03,z1,x+.03,z1+.05,.1,H*2,p.trim);
  for(let x=wx0+.3;x<wx1;x+=.6)slab(K,x-.03,z1+1.8,x+.03,z1+1.85,.1,H*1.6,p.trim);
  gable(K.B.metal,x0,z0,x1,z1,H*2,3,tile('metal'),C(p.roof),{axis:'x',o:.35,endB:K.B.siding,endTile:tile('siding'),endColor:C(p.wall)});
  gable(K.B.metal,wx0,z0+1,wx1,z1+1.8,H*1.6,3,tile('metal'),C(p.roof),{axis:'z',o:.35,endB:K.B.siding,endTile:tile('siding'),endColor:C(p.wall)});
  // tall black windows in the wing's gable, the porch across the rest of the front
  win(K,'s',z1+1.8,(wx0+wx1)/2-.9,(wx0+wx1)/2+.9,.6,2.8,{mull:2,trans:1,fw:.07});win(K,'s',z1+1.8,(wx0+wx1)/2-.5,(wx0+wx1)/2+.5,H+.6,H*1.6+.9,{mull:1,fw:.07});
  const px0=side<0?wx1:x0,px1=side<0?x1:wx0;slab(K,px0,z1,px1,z1+1.8,0,.3,'#b9b2a6','concrete');
  for(let k=0;k<=2;k++){const x=px0+.2+(px1-px0-.4)*k/2;post(K,x,z1+1.6,.3,H,.18,p.post);}
  q(K.B.metal,[px0-.2,H+.15,z1],[px1+.2,H+.15,z1],[px1+.2,H-.35,z1+2.1],[px0-.2,H-.35,z1+2.1],[[0,0],[(px1-px0)/1.4,0],[(px1-px0)/1.4,1.6],[0,1.6]],C(p.roof));
  q(K.B.metal,[px1+.2,H-.37,z1+2.1],[px0-.2,H-.37,z1+2.1],[px0-.2,H+.13,z1],[px1+.2,H+.13,z1],[[0,0],[1,0],[1,1],[0,1]],C('#2a2a2a'));
  const dx=(px0+px1)/2;door(K,dx,z1,1.1,2.3,p.door,{frame:p.frame,step:false});
  for(const x of [px0+.9,px1-.9])if(Math.abs(x-dx)>1.5)win(K,'s',z1,x-.6,x+.6,.6,2.5,{mull:1,trans:1,fw:.07});
  winRow(K,'s',z1,x0+.8,x1-.8,3,1,H+.7,H+2.1,{mull:1,fw:.07},[[wx0-.2,wx1+.2]]);
  winRow(K,'w',x0,z0+1,z1-1,2,1,.8,2.4,{mull:1,fw:.07});winRow(K,'e',x1,z0+1,z1-1,2,1,.8,2.4,{mull:1,fw:.07});winRow(K,'n',z0,x0+1,x1-1,4,1,.8,2.4,{mull:1,fw:.07});
  K.nav.push([x0,z0,x1,z1+1.8]);}

function buildConch(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,por=2.2,z1=D/2-por,F=.9,H=2.9;
  // piers and a white lattice skirt, the house raised on them
  for(const x of [x0+.2,0,x1-.2])for(const z of [z0+.2,z1-.2])slab(K,x-.18,z-.18,x+.18,z+.18,0,F,'#e8e6e0','concrete');
  for(const [ax,az,bx,bz] of [[x0,z1+por,x1,z1+por],[x0,z0,x0,z1+por],[x1,z0,x1,z1+por]]){const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L;for(let s=.15;s<L;s+=.3)slab(K,ax+ux*s-.03-Math.abs(uz)*.02,az+uz*s-.03-Math.abs(ux)*.02,ax+ux*s+.03+Math.abs(uz)*.02,az+uz*s+.03+Math.abs(ux)*.02,.05,F-.05,'#f4f3ef');}
  walls(K,'siding',x0,z0,x1,z1,F,F+H*2,p.wall);
  gable(K.B.metal,x0,z0,x1,z1,F+H*2,2.4,tile('metal'),C(p.roof),{axis:'x',o:.6,endB:K.B.siding,endTile:tile('siding'),endColor:C(p.wall)});
  // two porches, posts, white balustrades, a shed roof over the top one
  for(const y of [F,F+H]){slab(K,x0,z1,x1,z1+por,y-.15,y,'#cfc8bb','deck');top(K.B.deck,x0+.02,z1,x1-.02,z1+por-.02,y+.001,2,C('#d9cdb8'));
    for(const x of [x0+.15,x0+W/3,x1-W/3,x1-.15])post(K,x,z1+por-.15,y,y+H,.18,p.trim);
    balustrade(K.B.trim,x0+.3,z1+por-.15,x1-.3,z1+por-.15,y,1,C(p.trim),.95);}
  slab(K,x0-.1,z1,x1+.1,z1+por+.1,F+H-.15,F+H,p.trim);
  q(K.B.metal,[x0-.4,F+H*2,z1],[x1+.4,F+H*2,z1],[x1+.4,F+H*2-.6,z1+por+.4],[x0-.4,F+H*2-.6,z1+por+.4],[[0,0],[W/1.4,0],[W/1.4,2],[0,2]],C(p.roof));
  q(K.B.metal,[x1+.4,F+H*2-.62,z1+por+.4],[x0-.4,F+H*2-.62,z1+por+.4],[x0-.4,F+H*2-.02,z1],[x1+.4,F+H*2-.02,z1],[[0,0],[1,0],[1,1],[0,1]],C('#cfd3d6'));
  // stairs up to the porch
  const sx=R()<.5?x0+1.2:x1-1.2;for(let s=0;s<5;s++)slab(K,sx-.7,z1+por+(4-s)*.3,sx+.7,z1+por+(5-s)*.3,0,(s+1)*F/5,'#d8d1c2','deck');
  // doors, tall windows with Bahama shutters on both floors
  for(const y of [F,F+H]){const dx=y===F?0:R()<.5?-W/4:W/4;const save=K.doors.length;door(K,dx,z1,1,2.2,p.door,{frame:p.trim,step:false,lanterns:y===F});if(y!==F)K.doors.length=save;
    for(const xm of [x0+1.1,x1-1.1])if(Math.abs(xm-dx)>1.2){win(K,'s',z1,xm-.5,xm+.5,y+.4,y+2.3,{mull:1,trans:2,sill:false});
      slab(K,xm-.6,z1+.05,xm+.6,z1+.35,y+1.7,y+2.45,p.shut);}}   // the Bahama shutter, propped out over the top of the window
  winRow(K,'w',x0,z0+.8,z1-.8,2,.9,F+.7,F+2.3,{mull:1,trans:1,shutters:p.shut});winRow(K,'e',x1,z0+.8,z1-.8,2,.9,F+H+.6,F+H+2.2,{mull:1,trans:1,shutters:p.shut});
  winRow(K,'n',z0,x0+1,x1-1,3,.9,F+.7,F+2.3,{mull:1,trans:1});
  K.nav.push([x0,z0,x1,z1+por]);}

function buildTown(K,W,D){const p=K.p,R=K.R,x0=-W/2,x1=W/2,z0=-D/2,z1=D/2,H=3;
  walls(K,'brick',x0,z0,x1,z1,0,H,p.wall);walls(K,'stucco',x0,z0,x1,z1,H,H*3,p.upper);slab(K,x0-.05,z0-.05,x1+.05,z1+.05,H-.08,H+.08,p.trim);
  parapet(K,x0,z0,x1,z1,H*3,.5,'stucco',p.upper,p.trim);
  garageDoor(K,x0+.4,x0+3.4,z1,2.3,'#2f3134',{style:'panel'});door(K,x1-1.2,z1,1,2.4,p.door,{frame:p.frame});
  // second floor: tall glass with a balcony; third floor: a vertical strip window
  win(K,'s',z1,x0+.5,x1-.5,H+.2,H*2-.3,{mull:2,fw:.06,sill:false});slab(K,x0+.3,z1,x1-.3,z1+1.1,H,H+.15,p.trim);glassRail(K,x0+.3,z1+1.05,x1-.3,z1+1.05,H+.15);
  win(K,'s',z1,x0+.6,x0+1.4,H*2+.3,H*3-.3,{fw:.06,sill:false});win(K,'s',z1,x0+2,x1-.6,H*2+.6,H*3-.4,{mull:1,fw:.06});
  for(let x=x0+.25;x<x1-.2;x+=.5)slab(K,x,z1,x+.06,z1+.06,H*2+.1,H*2+.2,p.trim);
  winRow(K,'n',z0,x0+.8,x1-.8,2,1.2,H+.6,H*2-.4,{fw:.06});winRow(K,'n',z0,x0+.8,x1-.8,2,1.2,H*2+.6,H*3-.4,{fw:.06});
  // the roof deck: a pergola of slats on four posts
  const rz=z0+1;for(const [x,z] of [[x0+.5,rz],[x1-.5,rz],[x0+.5,rz+3],[x1-.5,rz+3]])post(K,x,z,H*3+.2,H*3+2.6,.14,'#2a2a2a');
  for(let z=rz;z<=rz+3;z+=.35)slab(K,x0+.35,z-.04,x1-.35,z+.04,H*3+2.5,H*3+2.62,'#8a6a4a','deck');
  K.nav.push([x0,z0,x1,z1]);}

// ---------------------------------------------------------------- one placed home on a lot: house + yard, in the lot's local frame
// lot: {cx,cz,yaw,w,d} (lots.js), front edge at +d/2, the street `front` metres further on. entry: {design, seed}
export function buildHome(lot,entry,front=5){const d=designById(entry.design);if(!d)return null;const R=rngOf(entry.seed||1);
  const pal=pick(R,PAL[d.pal]);const K=ctx(R,pal);const {W,D}=d.size(lot);
  // the house sits toward the back of the lot so the front yard faces the street
  const back=Math.max(0,(lot.d-D)/2-1.2)*(.6+.4*R());
  d.build(K,W,D);
  const out={K,W,D,flip:R()<.5,dz:-back,design:d.id};
  yard(K,lot,W,D,-back,front,R,d);
  return out;}
// a home whose design has a Blender model (homeModels.js): the yard and nav are built here, the house itself is an instance.
// The model's frame: centred on 0, sitting on y 0, front toward +z, so W x D is its footprint (porch and steps included).
export function buildGlbHome(lot,entry,front=5,deep=0){const d=designById(entry.design),g=d&&HOME_GLB[d.id];if(!g)return null;const R=rngOf(entry.seed||1);
  const pal=Object.assign({},pick(R,PAL[d.pal]),entry.pal);const K=ctx(R,pal);const W=g.size[0],D=g.size[2];const a=g.anchors||{};
  const back0=Math.max(0,(lot.d-D)/2-1.2)*(.6+.4*R()),back=entry.back??back0;
  const door=a.door?{x:a.door[0],z:a.door[2]}:{x:0,z:D/2};K.doors.push({x:door.x,z:door.z-.6});
  if(a.garage0&&a.garage1)K.garage={x0:Math.min(a.garage0[0],a.garage1[0]),x1:Math.max(a.garage0[0],a.garage1[0])};
  K.nav.push([-W/2+.25,-D/2+.25,W/2-.25,Math.min(D/2-.3,door.z-1.2)]);
  const drive=yard(K,lot,W,D,-back,front,R,d,true),fz=lot.d/2+back;
  const plan=yardPlan({design:d.id,W,D,x0:-lot.w/2,x1:lot.w/2,back:-lot.d/2+back-deep,kerb:fz+front-.15,front:fz,door,garage:K.garage,drive,R:rngOf((entry.seed||1)*7+3),own:!!lot.own});
  const cols={};for(const [k,v] of Object.entries({wall:pal.wall,trim:pal.trim,door:pal.door,shut:pal.shut||pal.door,acc:pal.acc||pal.band||pal.stone||pal.trim,roof:pal.roof}))if(v)cols[k]=new THREE.Color(v);
  return {K,W,D,flip:false,dz:-back,design:d.id,glb:true,pal:cols,plan};}

// the yard: a driveway to the garage (or beside the house), a path from the door to the sidewalk, a fence, hedge or wall along the
// front, a mailbox. Drawn in the house's frame; the house was drawn centred on 0 and is shifted by dz when placed.
function yard(K,lot,W,D,dz,front,R,d,post=false){const fz=lot.d/2-dz,kerb=fz+front-.15;   // lot front line and the kerb, in house coordinates
  const g=K.garage;let drive=g?[g.x0-.2,g.x1+.2]:null;
  if(!drive&&lot.w-W>3.4&&R()<.7){const s=R()<.5?1:-1;const a=s>0?W/2+.4:-W/2-3.2;drive=[a,a+2.8];}
  if(drive){const pv=R()<.5?'concrete':'paving';slab(K,drive[0],D/2+(g?0:-D*.6),drive[1],kerb,0,.05,pv==='paving'?'#d8cfc0':'#c9c5bc',pv);}
  for(const dr of K.doors.slice(0,1)){const x=dr.x,z=dr.z+1;if(!drive||x+.7<drive[0]||x-.7>drive[1])slab(K,x-.6,z,x+.6,fz+front-1.9,0,.05,'#cbbfa8','paving');}
  const kind=pick(R,d.pal==='med'||d.pal==='deco'?['wall','wall','iron','hedge','none']:d.pal==='colonial'||d.pal==='craft'?['picket','picket','hedge','none']:d.pal==='modern'||d.pal==='town'?['wall','hedge','none','none']:['picket','hedge','none','iron']);
  const gaps=[];if(drive)gaps.push(drive);for(const dr of K.doors.slice(0,1))gaps.push([dr.x-.9,dr.x+.9]);
  const segs=[];let a=-lot.w/2+.2;for(const [g0,g1] of gaps.sort((p,q2)=>p[0]-q2[0])){if(g0>a)segs.push([a,g0]);a=Math.max(a,g1);}if(a<lot.w/2-.2)segs.push([a,lot.w/2-.2]);
  for(const [s0,s1] of segs){if(s1-s0<.5)continue;
    if(kind==='wall'){walls(K,'stucco',s0,fz-.12,s1,fz+.12,0,.9,K.p.wall);slab(K,s0-.04,fz-.16,s1+.04,fz+.16,.9,.98,K.p.trim||'#efe8dc');}
    else if(kind==='picket'){slab(K,s0,fz-.03,s1,fz+.03,.3,.38,'#f7f7f2');slab(K,s0,fz-.03,s1,fz+.03,.75,.83,'#f7f7f2');for(let x=s0+.05;x<s1;x+=.16){slab(K,x,fz+.03,x+.08,fz+.07,.05,.95,'#fbfbf7');q(K.B.trim,[x,.95,fz+.07],[x+.08,.95,fz+.07],[x+.04,1.03,fz+.07],[x+.04,1.03,fz+.07],[[0,0],[1,0],[.5,1],[.5,1]],C('#fbfbf7'));}}
    else if(kind==='iron'){slab(K,s0,fz-.12,s1,fz+.12,0,.35,'#c9c2b4','stone');ironRail(K,s0,fz,s1,fz,.35,1);}
    else if(kind==='hedge'){walls(K,'hedge',s0,fz-.45,s1,fz+.45,0,1.05,'#9fd07e');top(K.B.hedge,s0,fz-.45,s1,fz+.45,1.05,1.5,C('#b4e08e'));}}
  if(post)return drive;   // its mailbox is a model (yards.js)
  // mailbox at the kerb by the path or driveway
  const mx=(K.doors[0]?K.doors[0].x:0)+1.3;slab(K,mx-.04,fz+front-1.2,mx+.04,fz+front-1.12,0,1,'#3a3a3a');slab(K,mx-.12,fz+front-1.4,mx+.12,fz+front-.92,1,1.22,pick(R,['#2b2b2b','#f2f2ee','#28466b']));}

// copy a batch into another through the lot transform (translate, rotate by yaw, optional mirror in x, shift in z)
function append(dst,src,T){const base=dst.p.length/3,c=T.c,s=T.s;
  for(let i=0;i<src.p.length;i+=3){let x=src.p[i],y=src.p[i+1],z=src.p[i+2]+T.dz,nx=src.n[i],ny=src.n[i+1],nz=src.n[i+2];if(T.flip){x=-x;nx=-nx;}
    dst.p.push(T.cx+x*c+z*s,y+T.y,T.cz-x*s+z*c);dst.n.push(nx*c+nz*s,ny,-nx*s+nz*c);}
  for(let i=0;i<src.u.length;i++)dst.u.push(src.u[i]);for(let i=0;i<src.c.length;i++)dst.c.push(src.c[i]);
  for(let i=0;i<src.i.length;i+=3){if(T.flip)dst.i.push(base+src.i[i],base+src.i[i+2],base+src.i[i+1]);else dst.i.push(base+src.i[i],base+src.i[i+1],base+src.i[i+2]);}}
export const lotKey=l=>`${Math.round(l.cx)}_${Math.round(l.cz)}`;

// shared materials (made once, the photo textures streamed like the rest of the city)
let MATS=null;
export function homeMaterials(){if(MATS)return MATS;MATS={};
  for(const k of MAT_KEYS){const s=MAT[k][0];MATS[k]=s?surface(s,{envMapIntensity:.35}):k==='glass'?new THREE.MeshStandardMaterial({color:0x2a3642,roughness:.06,metalness:.6,emissive:0xffcf8a,emissiveIntensity:0,envMapIntensity:1.4,vertexColors:true}):
    new THREE.MeshStandardMaterial({vertexColors:true,roughness:k==='dark'?.55:.7});}
  for(const k in MATS)MATS[k].side=THREE.DoubleSide;   // hand-built faces (posts, pediments, porch roofs) never vanish from behind
  return MATS;}

// ---------------------------------------------------------------- the neighbourhood: lots, what stands on each, rebuilt on change
export class Neighborhood{
  // lots: world.js houseLots; nav: the city nav grid; front: metres from a lot's front line to the street kerb; defaults(lot)->entry
  constructor(scene,{lots,nav,front=5,shadows=true,area='suburbs',designs=null,fixed=[],own=[],land=null}){this.own=own;   // own: lots with a house of his own family's on them, {…lot, own:{design,seed,back,pal}}: never sold, bulldozed or lived in by neighbours
    this.scene=scene;this.lots=lots;this.nav=nav;this.front=front;this.shadows=shadows;this.area=area;
    this.meshes=[];this.state={};this.version=0;this.glb=new HomeInstances(scene,{shadows,area});this.yards=new HomeInstances(scene,{shadows,area,near:15,cull:78,thin:true,name:'yards-glb'});this.land=land;this.fixed=fixed;   // designs: which of them this street has; fixed: homes placed by hand [{id,x,z,yaw,pal,door [x,z] and size [w,d] in the house's own frame}] (Lakeside's lakefront)
    // the default street: a mix where no two neighbours share a design, seeded by the lot
    let prev=null;this.defaults={};for(const l of lots){const k=lotKey(l),h=hashKey(k);let i=h%DESIGNS.length;const fits=DESIGNS.filter(d=>fitsLot(d,l)&&(!designs||designs.includes(d.id)));
      let d=fits[i%fits.length];if(prev&&d.id===prev)d=fits[(i+1)%fits.length];prev=d.id;this.defaults[k]={design:d.id,seed:h};}}
  entry(l){const k=lotKey(l),s=this.state[k];if(s===undefined)return this.defaults[k];return s;}   // s null = bulldozed (empty)
  // state: sim.s.lots ({key:{design,seed}|null})
  load(state){this.state=state||{};this.rebuild();}
  set(l,entry){this.state[lotKey(l)]=entry;this.rebuild();}
  lotAt(x,z){for(const l of this.lots){const dx=x-l.cx,dz=z-l.cz,c=Math.cos(l.yaw),s=Math.sin(l.yaw),a=dx*c-dz*s,b=dx*s+dz*c;if(Math.abs(a)<=l.w/2&&Math.abs(b)<=l.d/2+this.front)return l;}return null;}
  // how far back the ground behind a lot is really free (not a road, water, another lot or anything built), up to 10 m
  deep(l){if(!this.land)return 0;const c=Math.cos(l.yaw),s=Math.sin(l.yaw),max=l.own?14:10,all=[...this.lots,...this.own];
    for(let q=.5;q<=max;q+=.5)for(let a=-l.w/2;a<=l.w/2+.01;a+=l.w/8){const b=-l.d/2-q,x=l.cx+a*c+b*s,z=l.cz-a*s+b*c;if(!this.land(x,z)||all.some(o=>{if(o===l)return false;const dx=x-o.cx,dz=z-o.cz,co=Math.cos(o.yaw),so=Math.sin(o.yaw);return Math.abs(dx*co-dz*so)<o.w/2+.4&&Math.abs(dx*so+dz*co)<o.d/2+(o.used||0)+.4;}))return l.used=Math.max(0,q-.8);}return l.used=max;}
  rebuild(){const M=homeMaterials(),dst={},glbs=[],bits=[];for(const l of [...this.lots,...this.own]){l.used=0;for(const k of l.shut||[]){this.nav.walk[k]=1;this.nav.shape.delete(k);}l.shut=[];}for(const k of MAT_KEYS)dst[k]=new Batch();this.placed=[];
    for(const l of [...this.lots,...this.own]){// free the lot's ground on the nav grid, then block what is built
      this.navLot(l,1);const e=l.own||this.entry(l);if(!e)continue;const h=buildGlbHome(l,e,this.front,HOME_GLB[e.design]?this.deep(l):0)||buildHome(l,e,this.front);if(!h)continue;
      const T={cx:l.cx,cz:l.cz,c:Math.cos(l.yaw),s:Math.sin(l.yaw),flip:h.flip,dz:h.dz,y:0};for(const k of MAT_KEYS)append(dst[k],h.K.B[k],T);
      for(const r of h.K.nav)this.navRect(l,T,r,.3);
      const dr=h.K.doors[0];// the walls' real outlines in the world (trees.js fitTrees: no crown through a house)
      const rects=h.K.nav.map(([x0,z0,x1,z1])=>{const [cx,cz]=this.toWorld(T,(x0+x1)/2,(z0+z1)/2);return {cx,cz,w:Math.abs(x1-x0),d:Math.abs(z1-z0),yaw:l.yaw};});
      this.placed.push({lot:l,own:!!l.own,design:h.design,rects,door:dr&&!l.own?this.toWorld(T,dr.x,dr.z):null});
      if(h.plan){for(const r of h.plan.solid)this.fence(l,T,r);for(const b of h.plan.items){if(!HOME_GLB[b.id])continue;const [x,z]=this.toWorld(T,b.x,b.z);bits.push({id:b.id,x,z,cull:/fence|shed|swing|hoop/.test(b.id)?170:78,pal:h.pal,m:new THREE.Matrix4().compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),l.yaw+b.yaw),new THREE.Vector3(b.sx,1,1))});}}
      if(h.glb){const [x,z]=this.toWorld(T,0,0),m=new THREE.Matrix4().compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),l.yaw),new THREE.Vector3(1,1,1));glbs.push({id:h.design,m,pal:h.pal,x,z});}}
    this.fixed.forEach((f,i)=>{const T={cx:f.x,cz:f.z,c:Math.cos(f.yaw),s:Math.sin(f.yaw),flip:false,dz:0},lot=f.lot||(f.lot={cx:f.x,cz:f.z,w:f.size[0],d:f.size[1],yaw:f.yaw,fixed:true,no:this.lots.length+i}),[w,d]=f.size;this.navRect(lot,T,[-w/2+.2,-d/2+.2,w/2-.2,d/2-.2],.3);
      this.placed.push({lot,design:f.id,rects:[{cx:f.x,cz:f.z,w,d,yaw:f.yaw}],door:this.toWorld(T,...f.door)});
      glbs.push({id:f.id,m:new THREE.Matrix4().compose(new THREE.Vector3(f.x,0,f.z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),f.yaw),new THREE.Vector3(1,1,1)),pal:f.cols||(f.cols=Object.fromEntries(Object.entries(f.pal).map(([k,v])=>[k,new THREE.Color(v)]))),x:f.x,z:f.z});});
    if(this.glb.group.parent!==this.scene&&!(this.glb.group.parent&&this.glb.group.parent.userData.isAreaSub))this.scene.add(this.glb.group);this.glb.set(glbs);if(this.yards.group.parent!==this.glb.group.parent)this.glb.group.parent.add(this.yards.group);this.yards.set(bits);if(this.cam){this.glb.update(...this.cam);this.yards.update(...this.cam);}
    for(const m of this.meshes){m.removeFromParent();m.geometry.dispose();}this.meshes=[];
    for(const k of MAT_KEYS){if(dst[k].empty)continue;const me=new THREE.Mesh(dst[k].geo(),M[k]);me.castShadow=this.shadows&&k!=='paving'&&k!=='concrete'&&k!=='glass';me.receiveShadow=true;
      me.name='homes-'+k;me.userData.areaFixed=this.area;this.scene.add(me);this.meshes.push(me);}
    this.version++;if(this.onChange)this.onChange();}
  // camera position each quarter second (main.js): near / far model per home
  update(cx,cz){this.cam=[cx,cz];this.glb.update(cx,cz);this.yards.update(cx,cz);}
  toWorld(T,x,z){z+=T.dz;if(T.flip)x=-x;return [T.cx+x*T.c+z*T.s,T.cz-x*T.s+z*T.c];}
  navLot(l,v){const c=Math.cos(l.yaw),s=Math.sin(l.yaw),r=Math.hypot(l.w,l.d)/2+.5,cell=this.nav.cell;
    for(let z=l.cz-r;z<=l.cz+r;z+=cell/2)for(let x=l.cx-r;x<=l.cx+r;x+=cell/2){const dx=x-l.cx,dz=z-l.cz,a=dx*c-dz*s,b=dx*s+dz*c;if(Math.abs(a)<=l.w/2&&Math.abs(b)<=l.d/2)this.nav.block(x-.01,z-.01,x+.01,z+.01,v);}}
  // a fence, a shed: its true shape, and only the squares that were open before are opened again when the lot changes
  fence(l,T,[x0,z0,x1,z1]){const N=this.nav,[cx,cz]=this.toWorld(T,(x0+x1)/2,(z0+z1)/2),r=Math.hypot(x1-x0,z1-z0)/2+.1;
    for(let j=Math.max(0,N.iz(cz-r));j<=Math.min(N.h-1,N.iz(cz+r));j++)for(let i=Math.max(0,N.ix(cx-r));i<=Math.min(N.w-1,N.ix(cx+r));i++){const k=j*N.w+i;if(N.walk[k]===1&&!N.shape.has(k))l.shut.push(k);}
    N.turned(cx,cz,(x1-x0)/2,(z1-z0)/2,l.yaw);}
  navRect(l,T,[x0,z0,x1,z1],pad){const P=[[x0-pad,z0-pad],[x1+pad,z0-pad],[x1+pad,z1+pad],[x0-pad,z1+pad]].map(([x,z])=>this.toWorld(T,x,z));
    const xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),cell=this.nav.cell;
    for(let z=Math.min(...zs);z<=Math.max(...zs);z+=cell/2)for(let x=Math.min(...xs);x<=Math.max(...xs);x+=cell/2)if(inside2(P,x,z))this.nav.block(x-.01,z-.01,x+.01,z+.01,0);}}
function inside2(P,x,z){let s=0;for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4];const cr=(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]);s+=cr>0?1:-1;}return Math.abs(s)===4;}

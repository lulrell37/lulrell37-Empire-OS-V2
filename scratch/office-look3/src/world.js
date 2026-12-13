import * as THREE from 'three';
import {Batch,sideBox,gable,cyl,Nav,rng,clamp,smooth,col,cv,CT} from './util.js';
import {wallMaterials,TILE_W,TILE_H,grassTex,asphaltTex} from './textures.js';
import {towerFacade} from './tower.js';
import {facade,surface,FACADE,track} from './pbr.js';
import {url as assetURL,itemStart,itemEnd} from './stream.js';
import {block,top as topQ,gable as gableW,window_} from './arch.js';
import {plantOne,hash,LEAFY,CONIFER,SHRUBS} from './trees.js';

export const XR=[-150,-100,-50,0,50,100,150],ZR=[-150,-100,-50,0,50],RW=12;
// The tower is exactly the office's footprint (office.js: OC (25,-26) +/- FX 14, FZ 9) so the office is its top floor, and its
// walls carry the office's curtain wall all the way down (tower.js; owner 2026-12-12). Was 6..44 x -38..-14, which left the office inset on a roof.
export const TOWER={x0:11,x1:39,z0:-35,z1:-17,h:70,door:[25,-17]};
export const ESTATE={chapelX:266,wayneX:355,mansX:426,latX:540};
export const HOUSE={x:64,z:133,door:[64,140.2]};
export const DION_HOUSE={x:64,z:168,door:[64,161.8]}; // Dion's house, across the street from his (owner 2026-12-12: Dion playable)
export const RIVER={z0:78,z1:94},BRIDGES=[{x:0,hw:7},{x:-57,hw:3.4}];
export function groundY(x,z){for(const b of BRIDGES){if(Math.abs(x-b.x)<b.hw&&z>72&&z<100){return .8*clamp(Math.min(z-72,100-z)/5,0,1);}}return 0;}
const v=(a,b,c)=>[a,b,c];

// beam between two points (square section) into a batch
export function beam(b,p,q,t,color){const d=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]),L=d.length();d.normalize();
  const up=Math.abs(d.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);const s=new THREE.Vector3().crossVectors(d,up).normalize().multiplyScalar(t/2),u=new THREE.Vector3().crossVectors(s,d).normalize().multiplyScalar(t/2);
  const P=new THREE.Vector3(...p),Q=new THREE.Vector3(...q);const c=[];for(const [a,bb] of [[-1,-1],[1,-1],[1,1],[-1,1]])c.push(P.clone().addScaledVector(s,a).addScaledVector(u,bb),Q.clone().addScaledVector(s,a).addScaledVector(u,bb));
  const f=(i,j,k,l)=>{const n=new THREE.Vector3().subVectors(c[j],c[i]).cross(new THREE.Vector3().subVectors(c[l],c[i])).normalize();b.quad(c[i].toArray(),c[j].toArray(),c[k].toArray(),c[l].toArray(),n.x,n.y,n.z,0,0,1,1,color);};
  // faces: corners 0..3 at P (idx 0,2,4,6) and Q (1,3,5,7)
  f(0,1,3,2);f(2,3,5,4);f(4,5,7,6);f(6,7,1,0);f(1,7,5,3);f(0,2,4,6);}
function box(b,x0,y0,z0,x1,y1,z1,color,top=true){sideBox(b,top?b:null,x0,z0,x1,z1,y0,y1,color,color,1e9,1e9);}
function cone(b,cx,cz,r,y0,y1,seg,color){for(let k=0;k<seg;k++){const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2,am=(a0+a1)/2;
  b.quad([cx+Math.cos(a1)*r,y0,cz+Math.sin(a1)*r],[cx+Math.cos(a0)*r,y0,cz+Math.sin(a0)*r],[cx,y1,cz],[cx,y1,cz],Math.cos(am)*.8,.6,Math.sin(am)*.8,0,0,1,1,color);}}
function tree(b,x,z,s,leaf,r){const tr=col('#5b4030');const h=2.2*s;cyl(b,x,z,.22*s,0,h,5,tr,1,1,1);
  cone(b,x,z,1.9*s,h*.55,h+2.2*s,7,leaf);cone(b,x,z,1.4*s,h+1.2*s,h+4*s,7,leaf.clone().multiplyScalar(1.12));}
function roundTree(b,x,z,s,leaf){cyl(b,x,z,.25*s,0,2.4*s,5,col('#5b4030'),1,1,1);for(const [dx,dy,dz,rr] of [[0,3.6,0,1.9],[.9,3.2,.4,1.4],[-.8,3.3,-.5,1.5]])cone(b,x+dx*s,z+dz*s,rr*s,dy*s-1.1*s,dy*s+1.5*s,7,leaf);}

// the real trees (trees.js) where the bake is in the build, the old cone trees where it isn't. Street trees leave out the wide,
// low island tree (it would cover the road); parks and lawns get every species and a shrub at the foot of some.
const STREET=['tree_small_02','jacaranda_tree'];
const street=(b,x,z,s,leaf)=>plantOne(STREET,x,z,7.5*s)||roundTree(b,x,z,s,leaf);
const shrubAt=(x,z)=>{if(hash(x,z,5)<.45)plantOne(SHRUBS,x+1.4+hash(x,z,6),z+.6,1.6+hash(x,z,7));};
const leafy=(b,x,z,s,leaf)=>{if(plantOne(LEAFY,x,z,7.5*s))shrubAt(x,z);else roundTree(b,x,z,s,leaf);};
const conifer=(b,x,z,s,leaf)=>{if(plantOne(CONIFER,x,z,9.5*s))shrubAt(x,z);else tree(b,x,z,s,leaf);};

export function buildWorld(scene,mobile,quality=1){
  const R=rng(2026),mats=wallMaterials(),B={glass:new Batch(),brick:new Batch(),concrete:new Batch(),roof:new Batch()};
  const FAR={glass:new Batch(),brick:new Batch(),concrete:new Batch(),roof:new Batch()};
  const shop=new Batch(),flat=new Batch(),roadB=new Batch(),waterB=new Batch(),lamps=new Batch(),lampHeads=new Batch();
  // photo materials (2026-12-12, owner: "I hate the block and cylinder concept, need more realism"): real building facades, paving, grass,
  // siding and shingles, all at life size (arch.js world UVs). The procedural window textures stay only as a fallback when a pack is missing.
  const FAC=Object.keys(FACADE).filter(id=>facade(id)),MID=FAC.filter(id=>FACADE[id].look==='mid'),TALL=FAC.filter(id=>FACADE[id].look==='tall');
  const FB={},FBF={};for(const id of FAC){FB[id]=new Batch();FBF[id]=new Batch();}
  const S={paving:new Batch(),lawn:new Batch(),gravel:new Batch(),siding:new Batch(),shingles:new Batch(),concrete:new Batch(),trim:new Batch(),glass:new Batch()};
  const nav=new Nav(-172,-172,406,236,2);const out={nav,mats,doors:{},interact:[],lampMat:null,lots:[]};
  const tints={glass:['#ffffff','#e4f2ff','#cfe6fb','#fff1d6','#d9ecf2','#e9e4ff'],brick:['#ffe9dc','#f6cdb4','#e9b896','#f2d2a8','#d9a58c'],concrete:['#fbf6ea','#efe6d2','#e2e6ea','#f1dfc6','#dfe9e0']};
  const trim=['#f4efe4','#e9e2d2','#d8d4cc'],stone=['#6c6760','#5d6168','#74685c'];
  const roofCols=['#6b6b68','#7d7a74','#58585a'];
  const pick=a=>a[Math.floor(R()*a.length)];
  const awn=['#5a2a26','#2f4a3a','#2a3646','#4a3a2a','#3a3a3e','#6a4a32'];   // canvas awnings, weathered dark tones

  // ---------- roads, pavement ----------
  // road quads need uv (u across, v along): rewrite quad uvs per orientation
  const roadQuad=(x0,z0,x1,z1,horiz,y)=>{const L=horiz?x1-x0:z1-z0,base=roadB.p.length/3;roadB.p.push(x0,y,z1,x1,y,z1,x1,y,z0,x0,y,z0);for(let k=0;k<4;k++){roadB.n.push(0,1,0);roadB.c.push(1,1,1);}
    // vertices: 0=(x0,z1) 1=(x1,z1) 2=(x1,z0) 3=(x0,z0)
    if(horiz)roadB.u.push(0,0,0,L/16,1,L/16,1,0);else roadB.u.push(0,0,1,0,1,L/16,0,L/16);
    roadB.i.push(base,base+1,base+2,base,base+2,base+3);};
  for(const z of ZR)roadQuad(-172,z-RW/2,172,z+RW/2,true,.03);
  for(const x of XR)roadQuad(x-RW/2,-172,x+RW/2,50,false,.04);
  // the main road south and the road east to the estates are cut where one area ends and the next begins (areas.js): each piece is
  // drawn only with its own area, so the road never runs on into a hidden place
  roadQuad(-RW/2,50,RW/2,100,false,.045);roadQuad(-RW/2,100,RW/2,300,false,.045);
  for(const [a,b] of [[172,200],[200,300],[300,475],[475,640]])roadQuad(a,-RW/2,b,RW/2,true,.03);
  for(const z of [150,220,285])roadQuad(-172,z-RW/2,172,z+RW/2,true,.035);
  // suburb side streets
  for(const x of [-100,100])roadQuad(x-5,100,x+5,300,false,.04);
  const paveCol=col('#c9c5bb');
  const blocks=[];for(let i=0;i<XR.length-1;i++)for(let j=0;j<ZR.length-1;j++)blocks.push({x0:XR[i]+RW/2,x1:XR[i+1]-RW/2,z0:ZR[j]+RW/2,z1:ZR[j+1]-RW/2,i,j});
  for(const k of blocks){block(S.paving,k.x0,k.z0,k.x1,k.z1,0,.16,3,'#ffffff',{shade:.9});}
  // waterfront promenade and park-ish lawn south of z=56
  topQ(S.lawn,-172,56,172,78,.02,4,'#ffffff');
  block(S.paving,-172,56,172,62,0,.14,3,'#ffffff',{shade:.9});
  topQ(S.lawn,-172,94,172,300,.02,4,'#ffffff'); // suburb lawns
  block(S.paving,-172,94,172,98,0,.14,3,'#ffffff',{shade:.9});

  // ---------- downtown buildings ----------
  const lots=[];// {x0,z0,x1,z1,y,style,mat}
  const snap=(a,m)=>Math.max(m,Math.round(a/m)*m);
  const dc=(x,z)=>Math.hypot(x-5,z+70);
  const supers=[[-50,-75],[75,-75],[-25,-125],[25,-125],[-100,-75],[100,-125],[0,-75]];
  const antenna=(b,cx,cz,y,h)=>{box(b,cx-.2,y,cz-.2,cx+.2,y+h,cz+.2,col('#444'));box(b,cx-.6,y+h*.4,cz-.1,cx+.6,y+h*.4+.15,cz+.1,col('#555'));};
  function building(x0,z0,x1,z1,H,mat,style,near,faceDirs){const Bt=near?B:FAR;const tint=col(pick(tints[mat])),rc=col(pick(roofCols));
    const wb=Bt[mat],rb=Bt.roof,off=()=>[Math.floor(R()*8)/8,Math.floor(R()*8)/8];
    const w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2;
    if(near){nav.block(x0-.4,z0-.4,x1+.4,z1+.4,0);out.lots.push({x0,z0,x1,z1,h:snap(H,3.6)});}
    if(style==='round')style='box';if(false){const r=Math.min(w,d)/2;cyl(wb,cx,cz,r,0,H,14,tint,1,TILE_H,TILE_W*1.3);const c=rc;
      for(let k=0;k<14;k++){}// roof disc
      const seg=14;for(let k=0;k<seg;k++){const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2;rb.quad([cx,H,cz],[cx+Math.cos(a1)*r,H,cz+Math.sin(a1)*r],[cx+Math.cos(a0)*r,H,cz+Math.sin(a0)*r],[cx,H,cz],0,1,0,0,0,1,1,c);}
      cyl(rb,cx,cz,r*.4,H,H+3.6,10,col('#9a9a96'),1,1,1);if(H>60)antenna(rb,cx,cz,H+3.6,12+R()*10);return;}
    const dress=(a0,b0,a1,b1,hh,base)=>{ // finished look: plinth, glazed shopfront, corner pilasters, cornice
      const tc=col(pick(trim)),sc=col(pick(stone));
      if(base){box(rb,a0-.15,0,b0-.15,a1+.15,.9,b1+.15,sc);
        const gc=col('#3a4450'),f=(xa,za,xb,zb,nx,nz)=>shop.quad([xa,.9,za],[xb,.9,zb],[xb,3.5,zb],[xa,3.5,za],nx,0,nz,0,0,1,1,gc);
        if(a1-a0>6){f(a0+1,b1+.06,a1-1,b1+.06,0,1);f(a1-1,b0-.06,a0+1,b0-.06,0,-1);}
        if(b1-b0>6){f(a1+.06,b1-1,a1+.06,b0+1,1,0);f(a0-.06,b0+1,a0-.06,b1-1,-1,0);}
        for(const [zz,sd] of [[b1+.06,1],[b0-.06,-1]])for(let px=a0+1;px<a1-1;px+=4.5)box(rb,px-.12,.9,zz-.06,px+.12,3.5,zz+.06,tc);
        for(const [x,z] of [[a0,b0],[a1-.55,b0],[a0,b1-.55],[a1-.55,b1-.55]])box(rb,x-.0,0,z,x+.55,hh,z+.55,tc);}
      if(mat!=='glass')for(let y=7.2;y<hh-1;y+=7.2){box(rb,a0-.12,y,b0-.12,a1+.12,y+.28,b1+.12,tc);}
      box(rb,a0-.45,hh-.7,b0-.45,a1+.45,hh,b1+.45,tc);box(rb,a0-.2,hh-1.1,b0-.2,a1+.2,hh-.7,b1+.2,sc);};
    let tiers=[[x0,z0,x1,z1,H]];
    if(style==='stepped'){const s=Math.min(w,d)*.16;tiers=[[x0,z0,x1,z1,H*.55],[x0+s,z0+s,x1-s,z1-s,H*.82],[x0+s*2,z0+s*2,x1-s*2,z1-s*2,H]];}
    else if(style==='lshape'){const mx=x0+snap(w*.55,3),mz=z0+snap(d*.55,3);tiers=[[x0,z0,mx,z1,H],[mx,mz,x1,z1,H*.62]];}
    else if(style==='podium'){const s=2;tiers=[[x0,z0,x1,z1,Math.min(H*.3,16)],[x0+s*2,z0+s*2,x1-s*2,z1-s*2,H]];}
    const pool=(mat==='glass'||H>40)?TALL:MID,fid=pool.length?pool[Math.floor(R()*pool.length)]:null,ft=fid&&FACADE[fid].tile,ftint=col('#ffffff').multiplyScalar(.9+R()*.12);
    for(const [a0,b0,a1,b1,h] of tiers){const hh=snap(h,3.6);
      if(fid){block((near?FB:FBF)[fid],a0,b0,a1,b1,0,hh,ft,ftint,{noTop:true,shade:.86});topQ(near?S.gravel:rb,a0,b0,a1,b1,hh,5,near?'#8f8c86':rc);}
      else sideBox(wb,rb,a0,b0,a1,b1,0,hh,tint,rc,TILE_W,TILE_H,off());
      if(near){dress(a0,b0,a1,b1,hh,a0===tiers[0][0]&&b0===tiers[0][1]);// rooftop gear
        const rw=a1-a0,rd2=b1-b0;const gear=1+Math.floor(R()*3);for(let g=0;g<gear;g++){const gx=a0+1.5+R()*(rw-5),gz=b0+1.5+R()*(rd2-5),gs=1.2+R()*2.2;box(rb,gx,hh,gz,gx+gs,hh+1.4+R()*1.6,gz+gs*.8,col(pick(['#8a8a86','#6d7076','#9b9588'])));}
        if(mat==='brick'&&R()<.6&&rw>8){const tx=a0+rw*.6,tz=b0+rd2*.5;cyl(rb,tx,tz,1.5,hh+2.4,hh+5.6,8,col('#7a5a3a'),1,1,1);for(const [lx,lz] of [[-1,-1],[1,-1],[1,1],[-1,1]])box(rb,tx+lx*1.1-.1,hh,tz+lz*1.1-.1,tx+lx*1.1+.1,hh+2.4,tz+lz*1.1+.1,col('#555'));}
        // parapet
        const pc=col('#6d6d6a');box(rb,a0,hh,b0,a1,hh+.5,b0+.25,pc);box(rb,a0,hh,b1-.25,a1,hh+.5,b1,pc);box(rb,a0,hh,b0,a0+.25,hh+.5,b1,pc);box(rb,a1-.25,hh,b0,a1,hh+.5,b1,pc);}}
    const top=tiers[tiers.length-1];if(near&&H>50&&R()<.8)antenna(rb,(top[0]+top[2])/2,(top[1]+top[3])/2,snap(top[4],3.6),10+R()*18);
    if(near&&mat==='glass'&&R()<.5){const hh=snap(top[4],3.6);box(rb,top[0]+1,hh+.5,top[1]+1,top[2]-1,hh+4,top[3]-1,col('#7a8a99'));}
    if(near){// awnings on sides facing road
      const ac=col(pick(awn));const y=3.3;if(w>8)box(rb,x0+1,y,z1,x1-1,y+.35,z1+1.1,ac);if(w>8&&R()<.6)box(rb,x0+1,y,z0-1.1,x1-1,y+.35,z0,col(pick(awn)));
      box(rb,cx-1.1,0,z1-.05,cx+1.1,2.6,z1+.02,col('#1b2a38'));}
  }
  for(const k of blocks){const tw=k.x0===6&&k.z0===-44;
    if(tw){// the tower
      const T=TOWER,H=T.h;out.towerMeshes=towerFacade(scene,T,mobile);   // the office's curtain wall, solid, all the way down
      box(B.roof,T.x0-.3,H-.01,T.z0-.3,T.x1+.3,H+.3,T.z1+.3,col('#2a2f36'));
      box(B.roof,20,0,T.z1-.05,30,4.4,T.z1+.6,col('#1b2a38'));box(B.roof,21,0,T.z1+.5,29,.3,T.z1+1.2,col('#d4a017'));
      box(B.roof,16,4.2,T.z1,34,4.8,T.z1+3,col('#d4a017'));
      nav.block(T.x0-.3,T.z0-.3,T.x1+.3,T.z1+.3,0);out.lots.push({x0:T.x0,z0:T.z0,x1:T.x1,z1:T.z1,h:H});
      // plaza trees and benches
      for(const x of [10,16,34,40])street(B.roof,x,-9,1,col('#4f8a42'));
      out.doors.tower={x:25,z:T.z1+1.8,face:[25,T.z1+3.6]};
      continue;}
    if(k.x0===-44&&k.z0===-44){// THE STUDIO (owner, 2026-12-13: "the studio is its own building"): content's home, opens the app's
      // Content screen. A glass podium tower like its neighbours, with a pink marquee over a wide glass entrance facing the tower plaza.
      building(-40,-38,-10,-12,46.8,'glass','podium',true);
      const pink=col('#ff4fa3'),dark=col('#1b1420'),gold=col('#d4a017');
      box(B.roof,-34,0,-12.05,-16,4.6,-11.4,dark);                       // entrance frame
      box(B.roof,-32.5,0,-11.45,-17.5,3.9,-11.35,col('#5a6a7a'));          // glass doors
      box(B.roof,-36,4.6,-12,-14,6.4,-8.6,pink);                           // marquee
      box(B.roof,-35.6,6.4,-11.8,-14.4,6.7,-8.8,gold);
      box(B.roof,-33,0,-8.6,-17,.12,-4.4,col('#2a2230'));                  // red-carpet walk to the sidewalk
      for(const x of [-35,-15])box(B.roof,x-.35,0,-8.9,x+.35,4.6,-8.2,gold);
      for(const x of [-38,-28,-22,-12])street(B.roof,x,-9,1,col('#4f8a42'));
      out.doors.studio={x:-25,z:-10.6,face:[-25,-7.4]};
      continue;}
    const cx=(k.x0+k.x1)/2,cz=(k.z0+k.z1)/2;const dd=dc(cx,cz);let hbase=14+78*Math.exp(-((dd/105)**2));
    const sup=supers.some(s=>Math.hypot(s[0]-cx,s[1]-cz)<30);
    const pat=R();const inset=2.5,ax=k.x0+inset,ay=k.z0+inset,bx=k.x1-inset,by=k.z1-inset;
    const mk=(a0,b0,a1,b1,hm)=>{a0=Math.round(a0/3)*3;b0=Math.round(b0/3)*3;a1=Math.round(a1/3)*3;b1=Math.round(b1/3)*3;if(a1-a0<9||b1-b0<9)return;
      let H=snap(hbase*hm*(.55+R()*.9)*(sup?1.45:1),3.6);H=clamp(H,10.8,130);
      const roll=R();const mat=H>70||sup?'glass':(roll<.38?'glass':roll<.7?'brick':'concrete');
      const st=H>55&&R()<.5?'stepped':R()<.14?'round':R()<.2?'lshape':R()<.18&&H>30?'podium':'box';
      const rr=Math.min(a1-a0,b1-b0);building(a0,b0,a1,b1,H,mat,st==='round'&&rr<15?'box':st,true);};
    if(pat<.3)mk(ax,ay,bx,by,1);
    else if(pat<.58){const m=Math.round((ax+bx)/2/3)*3;mk(ax,ay,m-1.5,by,1);mk(m+1.5,ay,bx,by,.8+R()*.5);}
    else if(pat<.8){const m=Math.round((ay+by)/2/3)*3;mk(ax,ay,bx,m-1.5,1.1);mk(ax,m+1.5,bx,by,.7);}
    else{const mx=Math.round((ax+bx)/2/3)*3,mz=Math.round((ay+by)/2/3)*3;mk(ax,ay,mx-1.5,mz-1.5,1.2);mk(mx+1.5,ay,bx,mz-1.5,.7);mk(ax,mz+1.5,mx-1.5,by,.85);mk(mx+1.5,mz+1.5,bx,by,1.05);}
    // sidewalk trees
    for(let x=k.x0+6;x<k.x1-4;x+=12)street(B.roof,x,k.z0+1,.8,col(pick(['#4f8a42','#5b9b4a','#3f7a3a'])));
  }
  // ---------- street lamps ----------
  const lamp=(x,z,dir)=>{box(lamps,x-.1,0,z-.1,x+.1,6,z+.1,col('#3a3d42'));box(lamps,x-.1+dir[0]*.0,6,z-.1,x+.1+dir[0]*1.2,6.15,z+.1+dir[1]*1.2,col('#3a3d42'));box(lampHeads,x+dir[0]*1.1-.35,5.8,z+dir[1]*1.1-.35,x+dir[0]*1.1+.35,6,z+dir[1]*1.1+.35,col('#ffe6a8'));};
  for(const z of ZR)for(let x=-168;x<168;x+=26){lamp(x,z-RW/2-.4,[0,1]);lamp(x+13,z+RW/2+.4,[0,-1]);}
  for(const x of XR)for(let z=-168;z<48;z+=26){lamp(x-RW/2-.4,z,[1,0]);lamp(x+RW/2+.4,z+13,[-1,0]);}
  for(let z=100;z<296;z+=26){lamp(-RW/2-.4,z,[1,0]);lamp(RW/2+.4,z+13,[-1,0]);}

  // ---------- river, banks, bridges ----------
  const wcv=cv(256,256),wg=wcv[1],wr=rng(3);wg.fillStyle='#2f6f93';wg.fillRect(0,0,256,256);for(let i=0;i<260;i++){wg.strokeStyle=`rgba(190,230,255,${.1+wr()*.25})`;wg.lineWidth=1+wr()*2;const x=wr()*256,y=wr()*256;wg.beginPath();wg.moveTo(x,y);wg.lineTo(x+14+wr()*30,y+(wr()-.5)*4);wg.stroke();}
  const wt=CT(wcv[0],8);wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.repeat.set(220,5);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(4000,RIVER.z1-RIVER.z0),new THREE.MeshStandardMaterial({map:wt,color:0xbfe0f4,roughness:.12,metalness:.55,envMapIntensity:1.4}));
  water.rotation.x=-Math.PI/2;water.position.set(0,-.02,(RIVER.z0+RIVER.z1)/2);scene.add(water);out.water=wt;
  for(const z of [RIVER.z0-.6,RIVER.z1]){sideBox(flat,flat,-2000,z,2000,z+.6,-.5,.35,col('#8d8a84'),col('#8d8a84'),1e9,1e9);}
  flat.quad([-2000,-.4,RIVER.z1],[2000,-.4,RIVER.z1],[2000,-.4,RIVER.z0],[-2000,-.4,RIVER.z0],0,1,0,0,0,1,1,col('#1a3a50'));
  nav.block(-172,RIVER.z0-.6,172,RIVER.z1+.6,0);
  const steel=col('#c7ccd2'),deck=col('#6d6d6a'),paint=col('#d9a441');
  for(const br of BRIDGES){const hw=br.hw,x0=br.x-hw,x1=br.x+hw;nav.block(x0,RIVER.z0-.6,x1,RIVER.z1+.6,1);
    // deck with ramps (sloped quads)
    flat.quad([x0,0,72],[x1,0,72],[x1,.8,77],[x0,.8,77],0,.98,-.2,0,0,1,1,deck);flat.quad([x0,.8,95],[x1,.8,95],[x1,0,100],[x0,0,100],0,.98,.2,0,0,1,1,deck);
    sideBox(flat,flat,x0,77,x1,95,.2,.9,deck,deck,1e9,1e9);
    for(const sx of [x0,x1]){for(let z=72;z<=100;z+=2){const gy=groundY(sx,z);box(roofB(),sx-.08,gy,z-.08,sx+.08,gy+1.1,z+.08,steel);}
      beam(roofB(),[sx,groundY(sx,72)+1.1,72],[sx,.8+1.1,77],.12,steel);beam(roofB(),[sx,2,77],[sx,2,95],.12,steel);beam(roofB(),[sx,.8+1.1,95],[sx,groundY(sx,100)+1.1,100],.12,steel);}
    if(hw>5){// arch over the bridge
      for(const sx of [x0-.1,x1+.1]){let prev=null;for(let k=0;k<=14;k++){const t=k/14,z=77+t*18,y=1+Math.sin(t*Math.PI)*13;const p=[sx,y,z];if(prev)beam(roofB(),prev,p,.5,paint);if(k%2===0&&k>0&&k<14)beam(roofB(),[sx,.9,z],p,.1,steel);prev=p;}}
      for(const z of [77,95])beam(roofB(),[x0-.1,.8,z],[x0-.1,1,z],.5,paint);}
  }
  function roofB(){return B.roof;}
  // ---------- park + playground (west of main road, south bank) ----------
  const P={x0:-92,x1:-14,z0:104,z1:146};flat.quad([P.x0,.03,P.z1],[P.x1,.03,P.z1],[P.x1,.03,P.z0],[P.x0,.03,P.z0],0,1,0,0,0,1,1,col('#88b866'));
  const path=col('#d9cdb0');flat.quad([-60,.05,P.z1],[-54,.05,P.z1],[-54,.05,P.z0-6],[-60,.05,P.z0-6],0,1,0,0,0,1,1,path);flat.quad([P.x0,.05,125],[P.x1,.05,125],[P.x1,.05,121],[P.x0,.05,121],0,1,0,0,0,1,1,path);
  for(let i=0;i<34;i++){const x=P.x0+3+R()*(P.x1-P.x0-6),z=P.z0+3+R()*(P.z1-P.z0-6);if(Math.abs(x+57)<5||Math.abs(z-123)<4||(x>-50&&x<-24&&z>108&&z<138))continue;if(Math.hypot(x+75.3,z-109.6)<6||Math.hypot(x+66.3,z-127.6)<5)continue;/* park restroom + food truck (amenities.js) */(R()<.5?leafy:conifer)(B.roof,x,z,.9+R()*.5,col(pick(['#4f8a42','#5b9b4a','#3f7a3a','#6aa650'])));nav.block(x-.5,z-.5,x+.5,z+.5,0);}
  // playground at (-37,123)
  const PX=-37,PZ=123;flat.quad([PX-13,.06,PZ+13],[PX+13,.06,PZ+13],[PX+13,.06,PZ-13],[PX-13,.06,PZ-13],0,1,0,0,0,1,1,col('#c9a25a'));
  const red=col('#d9473a'),blue=col('#3a7bd9'),yel=col('#f2c230'),grn=col('#3aa655'),pg=B.roof;
  // slide
  box(pg,PX-9,0,PZ-8,PX-7.4,3.4,PZ-6.4,yel);box(pg,PX-9.1,3.4,PZ-8.1,PX-7.3,3.6,PZ-6.3,red);beam(pg,[PX-8.2,3.5,PZ-6.4],[PX-8.2,.2,PZ-1.4],1.1,blue);
  for(let k=0;k<5;k++)box(pg,PX-9.4,k*.7,PZ-8,PX-9.2,k*.7+.12,PZ-6.4,col('#555'));
  nav.block(PX-10,PZ-9,PX-7,PZ-.5,0);
  // swing set
  for(const sx of [PX+1,PX+8]){beam(pg,[sx,0,PZ-6],[sx+.8,3.6,PZ-4.6],.22,red);beam(pg,[sx,0,PZ-3.2],[sx+.8,3.6,PZ-4.6],.22,red);}
  beam(pg,[PX+1.8,3.6,PZ-4.6],[PX+8.8,3.6,PZ-4.6],.26,red);for(const sx of [PX+3.4,PX+6.2]){beam(pg,[sx,3.6,PZ-4.6],[sx,.7,PZ-4.4],.04,col('#555'));box(pg,sx-.35,.6,PZ-4.8,sx+.35,.72,PZ-4,blue);}
  nav.block(PX+.5,PZ-6.5,PX+9.5,PZ-2.8,0);
  // seesaw + roundabout + sandbox + benches
  beam(pg,[PX-5,.5,PZ+6],[PX+1,1.4,PZ+6],.3,grn);box(pg,PX-2.3,0,PZ+5.7,PX-1.7,.7,PZ+6.3,col('#555'));
  cyl(pg,PX+6,PZ+7,2,0,.35,12,blue,1,1,1);for(let k=0;k<12;k++){}cyl(pg,PX+6,PZ+7,.2,.35,1.6,6,col('#888'),1,1,1);
  sideBox(pg,pg,PX-12,PZ+2,PX-7,PZ+7,0,.4,col('#e3cd96'),col('#e3cd96'),1e9,1e9);
  for(const [bx,bz] of [[PX-12,PZ-11],[PX,PZ+11],[-58,128],[-58,112]]){box(pg,bx-1.2,.4,bz,bx+1.2,.55,bz+.6,col('#8a5a35'));box(pg,bx-1.2,.4,bz+.5,bx+1.2,1.1,bz+.6,col('#8a5a35'));box(pg,bx-1.1,0,bz+.1,bx-.9,.4,bz+.5,col('#444'));box(pg,bx+.9,0,bz+.1,bx+1.1,.4,bz+.5,col('#444'));}
  nav.block(PX-12,PZ+2,PX-7,PZ+7,0);
  // ---------- suburb houses ----------
  const houses=[];const wallC=['#f2ead8','#e6d3b3','#c9d8e6','#d7c2b0','#b8c9a8','#efe0c8','#e4b9a8','#cfd6dd'],roofC=['#5a3a30','#3d4249','#6b3a2a','#4a4f58'];
  function house(x,z,facingSouth,big,doorHere){const w=big?15:9+Math.floor(R()*4)*1,d=big?11:7+Math.floor(R()*2),h=big?6.4:3.2+R()*1.6;const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;const wc=col(pick(wallC)),rc=col(pick(roofC));
    const sc=wc.clone().lerp(col('#ffffff'),.35),shc=rc.clone().lerp(col('#ffffff'),.45);block(S.siding,x0,z0,x1,z1,0,h,2.4,sc,{noTop:true,shade:.85});gableW(S.shingles,x0,z0,x1,z1,h,big?3.8:2.6,2.5,shc,{o:.45,endB:S.siding,endTile:2.4,endColor:sc});
    {const fz=facingSouth?z1:z0,sd=facingSouth?'s':'n',flo=big?2:1;for(let f=0;f<flo;f++){const y=1+f*3.1;for(const a of[x0+1.2,x+1.8,x1-2.6]){if(f===0&&a===x+1.8)continue;window_(S.glass,S.trim,sd,fz,a,a+1.4,y,y+1.5,{frame:'#f4f2ec',fw:.12,depth:.08,mull:1,trans:0,tile:1});}
      if(f===0)window_(S.glass,S.trim,sd,fz,x-2.9,x-1.5,y,y+1.5,{frame:'#f4f2ec',fw:.12,depth:.08,mull:1,tile:1});window_(S.glass,S.trim,sd==='s'?'n':'s',sd==='s'?z0:z1,x-1,x+1,y,y+1.4,{frame:'#f4f2ec',fw:.12,depth:.08,mull:1,tile:1});
      window_(S.glass,S.trim,'e',x1,z-.7,z+.7,y,y+1.4,{frame:'#f4f2ec',fw:.12,depth:.08,tile:1});window_(S.glass,S.trim,'w',x0,z-.7,z+.7,y,y+1.4,{frame:'#f4f2ec',fw:.12,depth:.08,tile:1});}
     box(S.trim,x0-.08,0,z0-.08,x1+.08,.45,z1+.08,col('#8a8580'));for(const [cx2,cz2] of[[x0,z0],[x1,z0],[x0,z1],[x1,z1]])box(S.trim,cx2-.12,0,cz2-.12,cx2+.12,h,cz2+.12,col('#f4f2ec'));}
    const gz=facingSouth?z1:z0,s=facingSouth?1:-1;box(B.roof,x-1,0,gz-(facingSouth?.05:.05),x+1,2.3,gz+s*.07,col(doorHere?'#e0b02a':pick(['#7a2e2e','#2e4a7a','#3a5a3a','#5a4030'])));
    box(B.roof,x-2.2,2.6,gz+(facingSouth?0:-2),x+2.2,2.75,gz+(facingSouth?2:0),col('#5a4a3a'));box(B.roof,x-2.2,0,gz+(facingSouth?.6:-2.6),x+2.2,.2,gz+(facingSouth?2.6:-.6),col('#bdb7ab'));
    box(B.roof,x1-3.2,h+.5,z0+1,x1-2.4,h+3.8,z0+1.8,col('#6b4a3a'));
    let gar=0;if(R()<.55){gar=3.4;const gx=x1,gw=3.4;block(S.siding,gx,z0+1,gx+gw,z1-.5,0,2.6,2.4,wc.clone().lerp(col('#ffffff'),.35),{noTop:true,shade:.85});topQ(S.gravel,gx,z0+1,gx+gw,z1-.5,2.6,4,'#8a8a8a');box(B.roof,gx+.4,0,facingSouth?z1-.55:z0+.95,gx+gw-.4,2.1,(facingSouth?z1-.5:z0+1.0)+(facingSouth?.06:.06),col('#d8d8d4'));}
    // fence + lawn trees
    const fz=facingSouth?z1+5.5:z0-5.5;for(let fx=x0-3;fx<x1+3.5;fx+=1.2)box(B.roof,fx,0,fz-.04,fx+.1,.9,fz+.04,col('#f3f3ee'));
    if(R()<.7)(R()<.5?leafy:conifer)(B.roof,x+(R()<.5?-1:1)*(w/2+2.2),facingSouth?z1+3:z0-3,.8,col(pick(['#4f8a42','#5b9b4a'])));
    nav.block(x0-.3,z0-.3,x1+gar,z1+.3,0);if(facingSouth&&doorHere){nav.block(x-1.5,z1,x+1.5,z1+2.5,1);}
    return{x,z,w,d};}
  for(const [rz,south] of [[140,true],[160,false],[210,true],[230,false],[270,true],[298,false]]){}
  const rowsH=[[132,true,150],[168,false,150],[203,true,220],[238,false,220],[266,true,285]];
  for(const [zz,south,roadZ] of rowsH){for(let x=-150;x<=150;x+=17){if(Math.abs(x)<10)continue;if(zz===132&&x>-96&&x<-8)continue;if(Math.abs(x+100)<9||Math.abs(x-100)<9)continue;if(zz===132&&Math.abs(x-64)<8){continue;}if(zz===168&&Math.abs(x-64)<12){continue;}
      house(x+(R()-.5)*3,zz,south,false,false);}}
  // Dion's house: big, gold door, facing his across the street
  {const D=DION_HOUSE;house(D.x,D.z,false,true,true);const z0=D.z-5.5;nav.block(D.x-1.5,z0-2.6,D.x+1.5,z0,1);
   sideBox(flat,flat,D.x+3,D.z-18,D.x+8,D.z-6,.01,.04,col('#8d8d88'),col('#8d8d88'),1e9,1e9);out.doors.dion={x:D.door[0],z:D.door[1],face:[D.door[0],D.door[1]-2.4]};}
  // his house
  house(HOUSE.x,HOUSE.z,true,true,true);box(B.roof,HOUSE.x+2,0,HOUSE.z+8,HOUSE.x+3,1.1,HOUSE.z+9,col('#444'));// mailbox
  sideBox(flat,flat,HOUSE.x-8,HOUSE.z+6,HOUSE.x-3,HOUSE.z+18,.01,.04,col('#8d8d88'),col('#8d8d88'),1e9,1e9);
  out.doors.house={x:HOUSE.door[0],z:HOUSE.door[1],face:[HOUSE.door[0],HOUSE.door[1]+2.4]};
  // distant mixed houses along the main road further south
  // ---------- far skyline & far suburbs ----------
  const clusters=[[-650,-520,160],[540,-760,190],[-1000,200,120],[900,-200,150],[100,-1200,200]];
  const farN=quality<1?.7:1;
  for(let gx=-1500;gx<=1500;gx+=(mobile?58:46)){for(let gz=-1500;gz<=1500;gz+=(mobile?58:46)){const x=gx+(R()-.5)*38,z=gz+(R()-.5)*38;const r=Math.hypot(x,z);
      if(Math.abs(x)<200&&z>-200&&z<320)continue;if(x>=200&&x<760&&z>-430&&z<330)continue;if(R()>.92*farN)continue;
      const south=z>60&&z<1400;let H=10+R()*14;let near=0;for(const c of clusters){const d=Math.hypot(x-c[0],z-c[1]);if(d<c[2]*2)near=Math.max(near,Math.exp(-((d/c[2])**2)));}
      H+=near*(70+R()*100)+Math.max(0,1-r/700)*(R()*45);
      if(z>90&&near<.1)H=Math.min(H,16);// south = low rise
      if(z>90&&near<.1&&R()<.6){const w=9+R()*5,d=7+R()*3,wc=col(pick(wallC)).lerp(col('#ffffff'),.35),rc=col(pick(roofC)).lerp(col('#ffffff'),.45);block(S.siding,x-w/2,z-d/2,x+w/2,z+d/2,0,3.4,2.4,wc,{noTop:true});gableW(S.shingles,x-w/2,z-d/2,x+w/2,z+d/2,3.4,2.6,2.5,rc,{endB:S.siding,endTile:2.4,endColor:wc});continue;}
      if(x>-80&&x<80&&z>60&&z<110)continue;
      const w=12+Math.floor(R()*4)*3,d=12+Math.floor(R()*4)*3;const roll=R();const mat=H>50?'glass':roll<.4?'concrete':roll<.7?'brick':'glass';
      building(x-w/2,z-d/2,x+w/2,z+d/2,snap(H,3.6),mat,R()<.2&&H>40?'stepped':'box',false);}}
  // ---------- ground ----------
  const gGeo=new THREE.PlaneGeometry(8000,8000);{const u=gGeo.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*2000,u.getY(i)*2000);}
  const gm=surface('grass',{vertexColors:false,color:0xd8e4c8});const ground=new THREE.Mesh(gGeo,gm.map?gm:new THREE.MeshStandardMaterial({map:(()=>{const t=grassTex();t.repeat.set(1600,1600);return t;})(),color:0xb7c99e,roughness:1}));ground.material.polygonOffset=true;ground.material.polygonOffsetFactor=4;ground.material.polygonOffsetUnits=8; /* floors laid on the grass win the depth tie at any distance */ ground.rotation.x=-Math.PI/2;ground.position.y=-.06;ground.receiveShadow=true;scene.add(ground);
  const at=asphaltTex(),rcv=cv(64,256),rg=rcv[1];rg.fillStyle='#5b5e63';rg.fillRect(0,0,64,256);rg.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<500;i++)rg.fillRect(Math.random()*64,Math.random()*256,2,2);
  rg.fillStyle='#e8c34a';rg.fillRect(30,0,2,256);rg.fillRect(34,0,2,256);rg.fillStyle='#d8d8d8';for(let y=0;y<256;y+=48)rg.fillRect(15,y,2,24),rg.fillRect(47,y,2,24);rg.fillStyle='#bdbdbd';rg.fillRect(0,0,3,256);rg.fillRect(61,0,3,256);
  const rt=CT(rcv[0],8);rt.wrapS=rt.wrapT=THREE.RepeatWrapping;
  // the road's lane paint over a photo of asphalt (owner 2026-12-12, realism): one repeat = 12 m across x 16 m along
  {const src=assetURL('assets/city/surf/asphalt/color.jpg');if(src){rcv[0].width=384;rcv[0].height=512;const img=new Image();itemStart(src);
    track(new Promise(res=>{img.onerror=()=>{itemEnd(src);res();};img.onload=()=>{itemEnd(src);const W=384,H=512,t=128;for(let y=0;y<H;y+=t)for(let x=0;x<W;x+=t)rg.drawImage(img,x,y,t,t);rg.fillStyle='rgba(0,0,0,.12)';rg.fillRect(0,0,W,H);
      rg.fillStyle='rgba(232,195,74,.92)';rg.fillRect(W/2-7,0,5,H);rg.fillRect(W/2+2,0,5,H);rg.fillStyle='rgba(236,236,232,.9)';for(let y=0;y<H;y+=96)rg.fillRect(W/4-3,y,5,48),rg.fillRect(3*W/4-2,y,5,48);
      rg.fillStyle='#a9a69e';rg.fillRect(0,0,6,H);rg.fillRect(W-6,0,6,H);rt.needsUpdate=true;res();};img.src=src;}));}}
  const mk=(b,m,shadow=false,name)=>{if(b.empty)return;const me=new THREE.Mesh(b.geo(),m);me.castShadow=shadow;me.receiveShadow=true;me.name=name||'';scene.add(me);return me;};
  mk(roadB,new THREE.MeshStandardMaterial({map:rt,roughness:1,envMapIntensity:.25}));
  for(const id of FAC){const m=facade(id);mk(FB[id],m,!mobile,'facade-'+id);mk(FBF[id],m,false,'far-facade-'+id);}
  const SM={paving:surface('paving',{envMapIntensity:.4}),lawn:surface('lawn',{color:0xe2ecd2}),gravel:surface('gravel'),siding:surface('siding'),shingles:surface('shingles')};
  for(const k in SM)mk(S[k],SM[k],!mobile&&k!=='paving'&&k!=='lawn','s-'+k);
  mk(S.trim,mats.roof,!mobile,'s-trim');
  const winGlass=new THREE.MeshStandardMaterial({color:0x2a3642,roughness:.08,metalness:.6,emissive:0xffcf8a,emissiveIntensity:0,envMapIntensity:1.3});mk(S.glass,winGlass,false,'s-glass');
  mk(flat,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}),false,'flat');
  for(const k of ['glass','brick','concrete'])mk(B[k],mats[k],!mobile,'near-'+k);mk(B.roof,mats.roof,!mobile,'near-roof');
  for(const k of ['glass','brick','concrete'])mk(FAR[k],mats[k],false,'far-'+k);mk(FAR.roof,mats.roof,false,'far-roof');
  const sm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.08,metalness:.7,emissive:0xd89a50,emissiveIntensity:0,envMapIntensity:1.4});mk(shop,sm,false,'shop');out.shopMat=sm;out.ground=ground;
  mk(lamps,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6}));
  const lm=new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xffd98a,emissiveIntensity:0,roughness:.4});mk(lampHeads,lm);out.lampMat=lm;
  out.winMats=[mats.glass,mats.brick,mats.concrete,...FAC.map(id=>facade(id)),winGlass];
  out.edges=buildEdges(scene);
  return out;}

// ---------- the edges of each area (areas.js) ----------
// Wooded hills where an area ends, so he never looks out at the empty plain where a hidden area stands: the river's far bank seen from
// downtown, the city's bank seen from the suburbs, the gaps between the estates. Each set belongs to one area (userData.areaFixed) and
// is drawn only there; where it physically stands doesn't matter, nobody can walk to it.
export const EDGES={
  city:[[-260,104,260,175,'x'],[206,-230,262,100,'z']],
  suburbs:[[-260,26,260,76,'x'],[206,100,262,340,'z']],
  chapel:[[146,-240,194,330,'z'],[306,-240,352,330,'z'],[150,-250,350,-170,'x']],
  empirewood:[[246,-240,294,330,'z'],[481,-240,528,330,'z'],[250,-260,525,-185,'x']],
  latveria:[[421,-260,469,330,'z'],[640,-260,700,330,'z'],[425,-280,700,-215,'x']],
};
function buildEdges(scene){const out={},mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,envMapIntensity:.3});
  const lo=col('#5d7a3e'),mid=col('#3f6a34'),hi=col('#2c5229'),tmp=new THREE.Color();
  for(const [area,list] of Object.entries(EDGES)){const geos=[];let seed=area.length*7.3;
    for(const [x0,z0,x1,z1,along] of list){const nx=Math.max(2,Math.ceil((x1-x0)/6)),nz=Math.max(2,Math.ceil((z1-z0)/6));
      const g=new THREE.PlaneGeometry(x1-x0,z1-z0,nx,nz).rotateX(-Math.PI/2).translate((x0+x1)/2,0,(z0+z1)/2);
      const p=g.attributes.position,cols=new Float32Array(p.count*3);
      for(let k=0;k<p.count;k++){const u=(p.getX(k)-x0)/(x1-x0),v=(p.getZ(k)-z0)/(z1-z0),a=along==='x'?u:v,c=along==='x'?v:u;   // a along the ridge, c across it
        const prof=Math.pow(Math.max(0,Math.sin(Math.PI*c)),.8),wav=.62+.22*Math.sin(a*19+seed)+.16*Math.sin(a*47+seed*2.1),y=Math.max(-.2,prof*wav*34-.2);
        p.setY(k,y);tmp.copy(lo).lerp(y>14?hi:mid,Math.min(1,Math.max(0,y)/20));cols.set([tmp.r,tmp.g,tmp.b],k*3);}
      g.setAttribute('color',new THREE.BufferAttribute(cols,3));g.computeVertexNormals();geos.push(g);seed+=3.1;}
    const m=new THREE.Mesh(merge(geos),mat);m.name='edge-'+area;m.receiveShadow=true;m.userData.areaFixed=area;scene.add(m);out[area]=m;}
  return out;}
// several indexed geometries with the same attributes -> one
function merge(gs){const names=['position','normal','uv','color'],out=new THREE.BufferGeometry(),idx=[];let off=0;const arrs={};for(const n of names)arrs[n]=[];
  for(const g of gs){for(const n of names)arrs[n].push(...g.attributes[n].array);for(const i of g.index.array)idx.push(i+off);off+=g.attributes.position.count;}
  for(const n of names)out.setAttribute(n,new THREE.Float32BufferAttribute(arrs[n],n==='uv'?2:3));out.setIndex(idx);out.computeBoundingSphere();return out;}

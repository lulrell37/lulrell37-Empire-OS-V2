// The map of the area he is in, read off the world itself (owner, 2026-12-23: "i dont see a mini map"): the real asphalt and pavements by their
// triangles, the buildings by their true footprints, the water off the world plan. Nothing here is drawn by hand, so the mini map can't disagree
// with the street in front of him. miniMap.js shows it; wayfind.js finds the way on its grid.
import {curveOn} from './planArt.js';import {WAYS} from './highways.js';import {costRow} from './wayfind.js';
const ROAD=new Set(['asphalt','setts','cobbles','rs_road']),WALK=new Set(['paving','rs_walk','brickway','concrete','flags','deck','gravel','sand']);
const C={land:'#2b352d',walk:'#454d58',road:'#8f99a8',house:'#1a2028',edge:'#5b6675',water:'#21506f'};
const boxOf=(L,pad)=>{const b=[1e9,1e9,-1e9,-1e9];for(const p of L){b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1]);}return [b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad];};
export class AreaMap{
  constructor({areas,nav,plan}){Object.assign(this,{areas,nav,plan});this.tris={};this.cur=null;}
  // every flat piece of road and pavement, kept as plain x,z triangles by area. Once, at the start, before anything is merged or let go
  collect(roots){const buf={},put=(a,k)=>{const o=buf[a]||(buf[a]={road:[],walk:[]});return o[k];};
    const go=(o,area)=>{area=o.userData.area||area;if(o.isMesh&&!o.isInstancedMesh&&area&&o.geometry&&o.geometry.attributes.position){const m=[].concat(o.material)[0],s=m&&m.userData&&m.userData.surf,k=ROAD.has(s)?'road':WALK.has(s)?'walk':null;
        if(k){o.updateWorldMatrix(true,false);const e=o.matrixWorld.elements,P=o.geometry.attributes.position,I=o.geometry.index,n=I?I.count:P.count,L=put(area,k);
          for(let t=0;t<n;t+=3){const q=[];for(let c=0;c<3;c++){const i=I?I.getX(t+c):t+c,x=P.getX(i),y=P.getY(i),z=P.getZ(i);q.push(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]);}
            const ax=q[3]-q[0],ay=q[4]-q[1],az=q[5]-q[2],bx=q[6]-q[0],by=q[7]-q[1],bz=q[8]-q[2],ny=az*bx-ax*bz,l=Math.hypot(ay*bz-az*by,ny,ax*by-ay*bx);if(l>1e-5&&ny/l>.75)L.push(q[0],q[2],q[3],q[5],q[6],q[8]);}}}
      for(const c of o.children)go(c,area);};
    for(const r of roots)go(r,null);for(const a in buf)this.tris[a]={road:new Float32Array(buf[a].road),walk:new Float32Array(buf[a].walk)};}
  // the picture and the grid of one area: {id, cv, x0, z0, s, grid}
  of(id){if(this.cur&&this.cur.id===id)return this.cur;const A=this.areas[id];if(!A)return null;const pad=24,x0=A.box[0]-pad,z0=A.box[1]-pad,W=A.box[2]-A.box[0]+2*pad,H=A.box[3]-A.box[1]+2*pad,s=Math.min(2.4,1500/Math.max(W,H)),T=this.tris[id]||{road:[],walk:[]};
    const cv=document.createElement('canvas');cv.width=Math.ceil(W*s);cv.height=Math.ceil(H*s);const c=cv.getContext('2d'),X=x=>(x-x0)*s,Z=z=>(z-z0)*s;c.fillStyle=C.land;c.fillRect(0,0,cv.width,cv.height);
    this.water(c,X,Z,s,cv.width,cv.height);this.fill(c,T.walk,X,Z,C.walk);
    // the buildings, by the shapes that stop him walking through them
    const N=this.nav,seen=new Set();c.lineWidth=1;c.strokeStyle=C.edge;c.fillStyle=C.house;for(let j=Math.max(0,N.iz(z0));j<=Math.min(N.h-1,N.iz(z0+H));j++)for(let i=Math.max(0,N.ix(x0));i<=Math.min(N.w-1,N.ix(x0+W));i++){const L=N.shape.get(j*N.w+i);if(!L)continue;for(const r of L){if(seen.has(r))continue;seen.add(r);if(r[2]*r[3]*4<16||r[2]>90||r[3]>90||Math.min(r[2],r[3])<1)continue;
      c.save();c.translate(X(r[0]),Z(r[1]));c.rotate(-Math.atan2(r[5],r[4]));c.fillRect(-r[2]*s,-r[3]*s,r[2]*2*s,r[3]*2*s);c.strokeRect(-r[2]*s,-r[3]*s,r[2]*2*s,r[3]*2*s);c.restore();}}
    this.fill(c,T.road,X,Z,C.road);
    return this.cur={id,cv,x0,z0,s,W,H,grid:this.grid(T,x0,z0,W,H)};}
  // the whole country in 8 m squares, for a way from one place to another by the roads that are really there (owner, 2026-12-24: "gotham waypoint not
  // showing on mini map, it says to go somewhere else"). Read off the same roads and the same walking map as the rest; a few rows each frame. true = done
  country(ms){if(this.all)return true;const c=8,N=this.nav,k=c/N.cell,w=Math.floor(N.w/k),h=Math.floor(N.h/k);let B=this.build;
    if(!B){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});B=this.build={g,j:0,D:null,ids:Object.keys(this.tris),road:new Uint8Array(w*h),walk:new Uint8Array(w*h)};this.ways(g,x=>(x-N.x0)/c,z=>(z-N.z0)/c,1/c,'#fff',1.7);return false;}
    const end=performance.now()+ms;while(B.ids.length){this.fill(B.g,this.tris[B.ids.pop()].road,x=>(x-N.x0)/c,z=>(z-N.z0)/c,'#fff');if(performance.now()>end)return false;}
    if(!B.D){B.D=B.g.getImageData(0,0,w,h).data;return false;}
    for(;B.j<h;B.j++){if(performance.now()>end)return false;for(let i=0;i<w;i++){let n=0;for(let b=0;b<k;b++){const r=(B.j*k+b)*N.w+i*k;for(let a=0;a<k;a++)if(N.walk[r+a]===1)n++;}const q=B.j*w+i,on=B.D[q*4+3]>90;B.road[q]=on&&n>k?1:0;B.walk[q]=B.road[q]||n>k*k*.7?1:0;}}
    const G=B.all||(B.all={x0:N.x0,z0:N.z0,c,w,h,road:B.road,walk:B.walk}),K=B.K||(B.K=new Float32Array(w*h));B.r=B.r||0;for(;B.r<h;B.r++){if(performance.now()>end)return false;costRow(G,K,B.r);}
    G.cost=K;this.all=G;this.build=null;return true;}
  // the roads between the places
  // see = [x0,z0,x1,z1], what can be seen of it: a road that is nowhere near isn't drawn (the mini map, twenty times a second)
  ways(c,X,Z,s,col=C.road,min=0,see=null){c.strokeStyle=col;c.lineCap=c.lineJoin='round';for(const w of WAYS){if(w.area||w.kind==='path')continue;if(see){const b=w.mbb||(w.mbb=boxOf(w.pts.map(p=>[p.x,p.z]),w.k.hw+4));if(b[0]>see[2]||b[2]<see[0]||b[1]>see[3]||b[3]<see[1])continue;}c.lineWidth=Math.max(min,w.k.hw*2*s);c.beginPath();w.pts.forEach((p,i)=>i?c.lineTo(X(p.x),Z(p.z)):c.moveTo(X(p.x),Z(p.z)));c.stroke();}}
  fill(c,t,X,Z,col){if(!t.length)return;c.fillStyle=c.strokeStyle=col;c.lineWidth=.8;for(let i=0;i<t.length;){c.beginPath();for(let k=0;k<400&&i<t.length;k++,i+=6){c.moveTo(X(t[i]),Z(t[i+1]));c.lineTo(X(t[i+2]),Z(t[i+3]));c.lineTo(X(t[i+4]),Z(t[i+5]));c.closePath();}c.fill();c.stroke();}}
  water(c,X,Z,s,W,H,see=null){const P=this.plan&&this.plan.WATER;if(!P)return;
    if(see){const B=P.mbb||(P.mbb=[(b=>[b[0],b[1],b[2],9e3])(boxOf(P.coast,80)),boxOf(P.bay,150),boxOf(P.lake,150),boxOf(P.river,150)]);if(!B.some(b=>b[0]<=see[2]&&b[2]>=see[0]&&b[1]<=see[3]&&b[3]>=see[1]))return;}const curve=curveOn(c,X,Z);c.fillStyle=c.strokeStyle=C.water;const co=P.coast;c.beginPath();c.moveTo(X(co[0][0]),Z(co[0][1]));for(const q of co)c.lineTo(X(q[0]),Z(q[1]));c.lineTo(X(co[co.length-1][0]),Z(9000));c.lineTo(X(co[0][0]),Z(9000));c.closePath();c.fill();
    curve(P.bay,true);c.fill();curve(P.lake,true);c.fill();c.lineCap=c.lineJoin='round';const R=P.river,w=P.riverW;for(let i=0;i<R.length-1;i++){c.lineWidth=Math.max(2,w[i]*s);c.beginPath();c.moveTo(X(R[i][0]),Z(R[i][1]));c.lineTo(X(R[i+1][0]),Z(R[i+1][1]));c.stroke();}}
  // 2 m squares for the way there: is it asphalt, can he stand on it
  grid(T,x0,z0,W,H){const c=2,w=Math.ceil(W/c),h=Math.ceil(H/c),cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});this.fill(g,T.road,x=>(x-x0)/c,z=>(z-z0)/c,'#fff');const D=g.getImageData(0,0,w,h).data,road=new Uint8Array(w*h),walk=new Uint8Array(w*h),N=this.nav;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=j*w+i,ok=N.at(x0+(i+.5)*c,z0+(j+.5)*c);walk[q]=ok?1:0;road[q]=ok&&D[q*4+3]>140?1:0;}return{x0,z0,c,w,h,road,walk};}
}

import * as THREE from 'three';
export const rng=seed=>{let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};};
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const dist2=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
export const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')];};
export const CT=(c,aniso=THREE.Texture.DEFAULT_ANISOTROPY)=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;return t;};
export const col=h=>new THREE.Color(h);

// ---- grid navigation: A* with 8 neighbours, no corner cutting, line-of-sight smoothing
export class Nav{
  constructor(x0,z0,w,h,cell){this.x0=x0;this.z0=z0;this.w=w;this.h=h;this.cell=cell;this.walk=new Uint8Array(w*h).fill(1);
    // what really stands in a square (2026-12-23: "hit boxes are too big"): paths are found on the squares, but the wheel, the keys and
    // the stick move by free(), which looks at the true shape. walk: 1 open, 0 shut, 2 = shut to paths, shape decides
    this.shape=new Map();
    // a search touches at most a few hundred thousand squares, so its working numbers sit in one hashed table for every map
    // (2026-12-22: the map reaches Latveria now; an entry per square would be 35 MB, mostly never used)
    this.run=0;}
  static slot(id,run,make){const T=Nav.T||(Nav.T={n:1<<19,key:new Int32Array(1<<19),g:new Float32Array(1<<19),from:new Int32Array(1<<19),mark:new Uint32Array(1<<19)}),m=T.n-1;
    let k=(Math.imul(id,0x9E3779B1)>>>13)&m;while(T.mark[k]===run){if(T.key[k]===id)return k;k=(k+1)&m;}
    if(!make)return -1;T.mark[k]=run;T.key[k]=id;T.g[k]=Infinity;T.from[k]=-1;return k;}
  ix(x){return Math.floor((x-this.x0)/this.cell);} iz(z){return Math.floor((z-this.z0)/this.cell);}
  cx(i){return this.x0+(i+.5)*this.cell;} cz(j){return this.z0+(j+.5)*this.cell;}
  ok(i,j){return i>=0&&j>=0&&i<this.w&&j<this.h&&this.walk[j*this.w+i]===1;}
  at(x,z){return this.ok(this.ix(x),this.iz(z));}
  block(xa,za,xb,zb,val=0){const i0=Math.max(0,this.ix(Math.min(xa,xb))),i1=Math.min(this.w-1,this.ix(Math.max(xa,xb)-1e-6));
    const j0=Math.max(0,this.jz(Math.min(za,zb))),j1=Math.min(this.h-1,this.jz(Math.max(za,zb)-1e-6));
    if(i1<i0||j1<j0)return;const w=Math.abs(xb-xa),d=Math.abs(zb-za);
    if(val){for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*this.w+i;this.walk[k]=val;if(this.shape.size)this.shape.delete(k);}return;}
    if((w<.45&&d<.45)||(i1-i0+1)*(j1-j0+1)>3000){for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)this.walk[j*this.w+i]=0;return;}   // a square shut by its middle, or a whole district
    const r=[(xa+xb)/2,(za+zb)/2,w/2,d/2,1,0];for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*this.w+i;if(this.walk[k]===1)this.walk[k]=2;this.put(k,r);}}
  put(k,r){const L=this.shape.get(k);if(L)L.push(r);else this.shape.set(k,[r]);}
  // a turned box (hw, hd half sizes; yaw as the game's): the same squares shut as before, its true shape kept
  turned(cx,cz,hw,hd,yaw){const c=Math.cos(yaw),s=Math.sin(yaw),r=[cx,cz,hw,hd,c,s],q=this.cell/2,ex=hw*Math.abs(c)+hd*Math.abs(s),ez=hw*Math.abs(s)+hd*Math.abs(c);
    for(let a=-hw;;a=Math.min(hw,a+q)){for(let b=-hd;;b=Math.min(hd,b+q)){const i=this.ix(cx+a*c+b*s),j=this.iz(cz-a*s+b*c);if(i>=0&&j>=0&&i<this.w&&j<this.h){const k=j*this.w+i;if(this.walk[k]===1)this.walk[k]=2;}if(b>=hd)break;}if(a>=hw)break;}
    for(let j=Math.max(0,this.iz(cz-ez));j<=Math.min(this.h-1,this.iz(cz+ez));j++)for(let i=Math.max(0,this.ix(cx-ex));i<=Math.min(this.w-1,this.ix(cx+ex));i++)this.put(j*this.w+i,r);}
  // something thin that stands on open ground (a lamp post, a bus shelter): paths still run past it, nobody walks or drives through it
  solid(cx,cz,hw,hd,yaw=0){const c=Math.cos(yaw),s=Math.sin(yaw),r=[cx,cz,hw,hd,c,s],ex=hw*Math.abs(c)+hd*Math.abs(s)+.5,ez=hw*Math.abs(s)+hd*Math.abs(c)+.5,S=this.posts||(this.posts=new Map());
    for(let j=Math.max(0,this.iz(cz-ez));j<=Math.min(this.h-1,this.iz(cz+ez));j++)for(let i=Math.max(0,this.ix(cx-ex));i<=Math.min(this.w-1,this.ix(cx+ex));i++){const k=j*this.w+i,L=S.get(k);this.put(k,r);if(L)L.push(r);else S.set(k,[r]);}}
  postsAt(x,z){return this.posts&&this.posts.get(this.iz(z)*this.w+this.ix(x))||null;}
  // is this very point free (m = metres of body round it)
  free(x,z,m=0){const i=this.ix(x),j=this.iz(z);if(i<0||j<0||i>=this.w||j>=this.h)return false;const k=j*this.w+i;if(!this.walk[k]||this.wall&&this.wall(x,z))return false;const L=this.shape.get(k);
    if(L)for(const r of L){const dx=x-r[0],dz=z-r[1];if(Math.abs(dx*r[4]-dz*r[5])<r[2]+m&&Math.abs(dx*r[5]+dz*r[4])<r[3]+m)return false;}return true;}
  // someone r metres wide standing here
  room(x,z,r=.28){return this.free(x,z,r)&&this.free(x+r,z)&&this.free(x-r,z)&&this.free(x,z+r)&&this.free(x,z-r);}
  jz(z){return Math.floor((z-this.z0)/this.cell);}
  nearest(x,z,maxR=40){const i=this.ix(x),j=this.iz(z);if(this.ok(i,j))return[x,z];
    for(let r=1;r<maxR;r++){let best=null,bd=1e9;for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;
      if(this.ok(i+di,j+dj)){const cx=this.cx(i+di),cz=this.cz(j+dj),d=(cx-x)**2+(cz-z)**2;if(d<bd){bd=d;best=[cx,cz];}}} if(best)return best;} return null;}
  los(ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/(this.cell*.4));for(let k=1;k<n;k++){const t=k/n;
      const x=ax+(bx-ax)*t,z=az+(bz-az)*t;if(!this.at(x,z))return false;
      // thicken the ray a little so we don't graze walls
      const nx=-(bz-az)/d*.28,nz=(bx-ax)/d*.28;if(!this.at(x+nx,z+nz)||!this.at(x-nx,z-nz))return false;}return true;}
  path(ax,az,bx,bz){const s=this.nearest(ax,az,6),e=this.nearest(bx,bz,60);if(!s||!e)return null;
    const si=this.ix(s[0]),sj=this.iz(s[1]),ei=this.ix(e[0]),ej=this.iz(e[1]);
    if(si===ei&&sj===ej)return[[e[0],e[1]]];
    if(this.los(s[0],s[1],e[0],e[1]))return[[e[0],e[1]]];
    const W=this.w,run=Nav.runs=(Nav.runs||0)+1,heap=[],push=(f,id)=>{heap.push([f,id]);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
    const pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){let a=2*i+1,b=a+1,m=i;if(a<heap.length&&heap[a][0]<heap[m][0])m=a;if(b<heap.length&&heap[b][0]<heap[m][0])m=b;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return t;};
    const sid=sj*W+si,eid=ej*W+ei;const s0=Nav.slot(sid,run,true),T=Nav.T;T.g[s0]=0;push(0,sid);const done=new Set();
    const hf=(i,j)=>{const dx=Math.abs(i-ei),dz=Math.abs(j-ej);return(dx+dz)+(1.414-2)*Math.min(dx,dz);};
    let found=false,guard=0;
    while(heap.length&&guard++<60000){const[,id]=pop();if(done.has(id))continue;done.add(id);if(id===eid){found=true;break;}
      const i=id%W,j=(id/W)|0,gid=T.g[Nav.slot(id,run)];
      for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const ni=i+di,nj=j+dj;if(!this.ok(ni,nj))continue;
        if(di&&dj&&(!this.ok(i+di,j)||!this.ok(i,j+dj)))continue;
        const nid=nj*W+ni,ng=gid+(di&&dj?1.414:1),ns=Nav.slot(nid,run,true);
        if(ng<T.g[ns]){T.g[ns]=ng;T.from[ns]=id;push(ng+hf(ni,nj),nid);}}}
    if(!found)return null;
    const pts=[];for(let id=eid;id!==-1;id=T.from[Nav.slot(id,run)])pts.push([this.cx(id%W),this.cz((id/W)|0)]);pts.reverse();
    pts[0]=[s[0],s[1]];pts[pts.length-1]=[e[0],e[1]];
    const out=[];let a=pts[0],k=0;while(k<pts.length-1){let far=k+1;for(let m=pts.length-1;m>k;m--){if(this.los(a[0],a[1],pts[m][0],pts[m][1])){far=m;break;}}out.push(pts[far]);a=pts[far];k=far;}
    return out;}
}

// ---- merged-geometry batches: addQuad/addBox write straight into arrays, then build one BufferGeometry per batch
// once the city stands, the lists its batches were written in go (2026-12-25: every road and wall was kept twice, the second time as plain lists, about 60 MB)
let loose=[];export function dropLists(){let n=0;for(const b of loose||[])if(b.made){n+=b.p.length+b.n.length+b.u.length+b.c.length+b.i.length;b.p=[];b.n=[];b.u=[];b.c=[];b.i=[];}loose=null;return n;}
export class Batch{
  constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[];if(loose)loose.push(this);}
  quad(a,b,c,d,nx,ny,nz,u0,v0,u1,v1,color,top){const base=this.p.length/3;this.p.push(...a,...b,...c,...d);const t=top||color;for(let k=0;k<4;k++){this.n.push(nx,ny,nz);const cc=k<2?color:t;this.c.push(cc.r,cc.g,cc.b);}
    this.u.push(u0,v0,u1,v0,u1,v1,u0,v1);this.i.push(base,base+1,base+2,base,base+2,base+3);}
  geo(){this.made=true;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeBoundingSphere();return g;}
  get empty(){return !this.p.length;}
}
// a box whose 4 sides tile a window texture (winW x winH metres per texture repeat), roof into roofBatch
export function sideBox(wall,roof,x0,z0,x1,z1,y0,y1,color,roofColor,winW,winH,off=[0,0],roofUp=true){
  const w=x1-x0,d=z1-z0,h=y1-y0,[ou,ov]=off,vv=h/winH;const T=winW<1e8?color.clone().multiplyScalar(1.06):color,color0=winW<1e8?color.clone().multiplyScalar(.7):color;
  // +z face
  wall.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],0,0,1,ou,ov,ou+w/winW,ov+vv,color0,T);
  // -z
  wall.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],0,0,-1,ou,ov,ou+w/winW,ov+vv,color0,T);
  // +x
  wall.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],1,0,0,ou,ov,ou+d/winW,ov+vv,color0,T);
  // -x
  wall.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],-1,0,0,ou,ov,ou+d/winW,ov+vv,color0,T);
  if(roofUp&&roof)roof.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],0,1,0,0,0,1,1,roofColor);
}
// prism (gable roof) over a rectangle: ridge along x
export function gable(b,x0,z0,x1,z1,y,rh,color1,color2){const xm=(x0+x1)/2,zm=(z0+z1)/2,o=.35;
  // two slopes along z (ridge along x)
  const nz=Math.hypot(rh,(z1-z0)/2),ny=((z1-z0)/2)/nz,nzz=rh/nz;
  b.quad([x0-o,y,z1+o],[x1+o,y,z1+o],[x1+o,y+rh,zm],[x0-o,y+rh,zm],0,ny,nzz,0,0,1,1,color1);
  b.quad([x1+o,y,z0-o],[x0-o,y,z0-o],[x0-o,y+rh,zm],[x1+o,y+rh,zm],0,ny,-nzz,0,0,1,1,color2);
  // gable ends (triangles as degenerate quads)
  b.quad([x1,y,z1],[x1,y,z0],[x1,y+rh,zm],[x1,y+rh,zm],1,0,0,0,0,1,1,color1);
  b.quad([x0,y,z0],[x0,y,z1],[x0,y+rh,zm],[x0,y+rh,zm],-1,0,0,0,0,1,1,color1);}
export function cyl(b,cx,cz,r,y0,y1,seg,color,tile=1,winH=3.6,perim=6){
  for(let k=0;k<seg;k++){const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2,am=(a0+a1)/2;
    const p0=[cx+Math.cos(a0)*r,0,cz+Math.sin(a0)*r],p1=[cx+Math.cos(a1)*r,0,cz+Math.sin(a1)*r];
    const wlen=Math.hypot(p1[0]-p0[0],p1[2]-p0[2]);
    b.quad([p1[0],y0,p1[2]],[p0[0],y0,p0[2]],[p0[0],y1,p0[2]],[p1[0],y1,p1[2]],Math.cos(am),0,Math.sin(am),0,0,wlen/perim*tile,(y1-y0)/winH,color);}}

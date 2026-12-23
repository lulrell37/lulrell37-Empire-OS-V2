// Cutaway the way The Sims does it (owner, 2026-12-23: "all the walls do not drop… i know its not like this", in the middle walls mode; walls
// all down was already right). It used to cut along a line through him: rooms on his far side stayed boxed in and a wall crossing the line
// was sliced. Now each wall drops WHOLE when there is a room behind it from where the camera is, so every room on the floor can be seen
// into, and only the walls at the far side of the house stand. It doesn't matter where he is.
// How: a small map of the floor says, near every wall, which way that wall faces and on which of its sides there is a room; the walls' shader
// (textures.js WALLCUT) looks itself up in it. Pure maths, no three.js (test-wall-cut.mjs).
export const NEAR=1;                      // how far off a wall its trim, pictures, curtains and doors belong to it, metres
const seg=(x,z,w)=>{const dx=w.b[0]-w.a[0],dz=w.b[1]-w.a[1],L2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-w.a[0])*dx+(z-w.a[1])*dz)/L2));return [w.a[0]+dx*t,w.a[1]+dz*t];};
// rooms: [{x0,z0,x1,z1,deck?}] (a deck is outdoors), walls: [{a,b,rail?}] in the same metres. -> {data (RGBA per cell), w, h, x0, z0, cell}
// R,G = the wall's normal (-1..1 as 0..255), B = 1 room on the normal's side + 2 room on the other, A = 255 where a wall is near
export function wallMap(rooms,walls,cell=.125){const pts=[...rooms.flatMap(r=>[[r.x0,r.z0],[r.x1,r.z1]]),...walls.flatMap(w=>[w.a,w.b])];if(!walls.length)return null;
  let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const [x,z] of pts){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}x0-=1.5;z0-=1.5;x1+=1.5;z1+=1.5;
  while((x1-x0)/cell>1400||(z1-z0)/cell>1400)cell*=2;const w=Math.ceil((x1-x0)/cell),h=Math.ceil((z1-z0)/cell),data=new Uint8Array(w*h*4),best=new Float32Array(w*h).fill(NEAR);
  const In=rooms.filter(r=>!r.deck),room=(x,z)=>In.some(r=>x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1);
  for(const W of walls){const dx=W.b[0]-W.a[0],dz=W.b[1]-W.a[1],L=Math.hypot(dx,dz);if(L<.01)continue;const nx=-dz/L,nz=dx/L,memo=new Map();
    const sides=(px,pz)=>{const k=Math.round(px/cell)+','+Math.round(pz/cell);let v=memo.get(k);if(v==null){v=(room(px+nx*.35,pz+nz*.35)?1:0)|(room(px-nx*.35,pz-nz*.35)?2:0);memo.set(k,v);}return v;};
    const i0=Math.max(0,Math.floor((Math.min(W.a[0],W.b[0])-NEAR-x0)/cell)),i1=Math.min(w-1,Math.ceil((Math.max(W.a[0],W.b[0])+NEAR-x0)/cell)),j0=Math.max(0,Math.floor((Math.min(W.a[1],W.b[1])-NEAR-z0)/cell)),j1=Math.min(h-1,Math.ceil((Math.max(W.a[1],W.b[1])+NEAR-z0)/cell));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=x0+(i+.5)*cell,z=z0+(j+.5)*cell,[px,pz]=seg(x,z,W),d=Math.hypot(x-px,z-pz);if(d>NEAR)continue;
      // where two walls meet, the outside wall has the corner; a rail or a bench-high wall never drops
      let s=W.rail?0:sides(px,pz);const k=d-(s===1||s===2?.09:0),n=j*w+i;if(k>=best[n])continue;best[n]=k;data[n*4]=Math.round((nx+1)*127.5);data[n*4+1]=Math.round((nz+1)*127.5);data[n*4+2]=s;data[n*4+3]=255;}}
  return {data,w,h,x0,z0,cell};}
// is the wall at (x,z) down, with the camera standing (dx,dz) from what it looks at? The way he looks decides, not where the camera is: a wall seen
// edge-on beside the view drops with the others that face that way, as in The Sims. The shader's sum, for the tests
export function isDown(m,x,z,dx,dz){const i=Math.floor((x-m.x0)/m.cell),j=Math.floor((z-m.z0)/m.cell);if(i<0||j<0||i>=m.w||j>=m.h)return false;const n=(j*m.w+i)*4;if(!m.data[n+3])return false;
  const s=(m.data[n]/127.5-1)*dx+(m.data[n+1]/127.5-1)*dz,b=m.data[n+2];return s>0?b>=2:(b&1)===1;}

// Walking the city streets (Mr. Burrus, 2026-12-11: "walks the streets"). The city's roads are full-length lines at
// ROADS on both axes (EmpireCityScreen), so a walk is: step onto the nearest road, go along it to a cross road, across to
// the destination's road, then off the road to the door. Outside the road grid (|x| or |z| beyond EXTENT) he walks free.
// Pure maths, no three.js.
export const ROADS=[-27,-18,-9,0,9,18,27];
export const EXTENT=32;
export const nearestRoad=v=>ROADS.reduce((b,r)=>Math.abs(r-v)<Math.abs(b-v)?r:b,ROADS[0]);
export const onRoad=(x,z,tol=1.2)=>Math.abs(x-nearestRoad(x))<tol||Math.abs(z-nearestRoad(z))<tol;
const inGrid=(x,z)=>Math.abs(x)<=EXTENT&&Math.abs(z)<=EXTENT;
// step onto the nearest road line from a point inside the grid
function toRoad(x,z){
  const rx=nearestRoad(x),rz=nearestRoad(z);
  return Math.abs(x-rx)<=Math.abs(z-rz)?{x:rx,z,axis:'v'}:{x,z:rz,axis:'h'};
}
export function path(from,to){
  const out=[];
  const A=inGrid(from.x,from.z)?toRoad(from.x,from.z):null,B=inGrid(to.x,to.z)?toRoad(to.x,to.z):null;
  if(!A&&!B)return[{x:to.x,z:to.z}];               // both out in the open
  if(!A){ // from outside: walk to the grid edge point nearest the destination's road, then in
    const e=edgeToward(from,B);out.push(e);
    return out.concat(inside(e,B)).concat([{x:to.x,z:to.z}]);
  }
  out.push({x:A.x,z:A.z});
  if(!B){const e=edgeToward(to,A);out.push(...inside(A,e),e,{x:to.x,z:to.z});return dedupe(out);}
  out.push(...inside(A,B));
  out.push({x:B.x,z:B.z},{x:to.x,z:to.z});
  return dedupe(out);
}
// from a road point P to road point Q (both on the road lines): along a road, across a cross road, along the other
function inside(P,Q){
  const pts=[];
  const pv=Math.abs(P.x-nearestRoad(P.x))<1e-6&&!(Math.abs(P.x)===EXTENT),qv=Math.abs(Q.x-nearestRoad(Q.x))<1e-6&&!(Math.abs(Q.x)===EXTENT);
  const cross=nearestRoad((P.z+Q.z)/2);
  if(pv&&qv){if(P.x===Q.x){pts.push({x:Q.x,z:Q.z});}else{pts.push({x:P.x,z:cross},{x:Q.x,z:cross},{x:Q.x,z:Q.z});}}
  else if(!pv&&!qv){const cx=nearestRoad((P.x+Q.x)/2);if(P.z===Q.z)pts.push({x:Q.x,z:Q.z});else pts.push({x:cx,z:P.z},{x:cx,z:Q.z},{x:Q.x,z:Q.z});}
  else if(pv&&!qv)pts.push({x:P.x,z:Q.z},{x:Q.x,z:Q.z});
  else pts.push({x:Q.x,z:P.z},{x:Q.x,z:Q.z});
  return pts;
}
function edgeToward(p){ // where a walk from the open ground meets the road ring, always ON a road line
  const cl=v=>Math.max(-EXTENT,Math.min(EXTENT,v));
  if(Math.abs(p.x)>EXTENT)return{x:Math.sign(p.x)*EXTENT,z:nearestRoad(cl(p.z))};
  return{x:nearestRoad(cl(p.x)),z:Math.sign(p.z||1)*EXTENT};
}
function dedupe(a){const o=[];for(const p of a){const l=o[o.length-1];if(!l||Math.hypot(l.x-p.x,l.z-p.z)>0.05)o.push(p);}return o;}
export const length=(from,pts)=>{let d=0,p=from;for(const q of pts){d+=Math.hypot(q.x-p.x,q.z-p.z);p=q;}return d;};

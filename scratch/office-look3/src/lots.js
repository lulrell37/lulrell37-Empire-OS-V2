// Building lots along the roads (2026-12-18): with curved roads there are no grid blocks to fill, so buildings are placed the way a
// real city grows, by frontage: walk each road's kerb, and every 12-36 m put a lot whose front faces the road (turned to it on a
// curve), as deep as the land allows. A 1 m occupancy raster keeps lots off the asphalt (with the sidewalk and a setback), off each
// other and off reserved ground (the landmark blocks, plazas, the waterfront). Pure maths: world.js builds what's on each lot.
import {RAST,onRoad} from './roads.js';

export function makeOcc(){return new Uint8Array(RAST.w*RAST.h);}
export function reserve(occ,x0,z0,x1,z1){for(let z=Math.floor(z0);z<Math.ceil(z1);z++)for(let x=Math.floor(x0);x<Math.ceil(x1);x++){const i=x-RAST.x0,j=z-RAST.z0;if(i>=0&&j>=0&&i<RAST.w&&j<RAST.h)occ[j*RAST.w+i]=1;}}
// an oriented box: centre, yaw (the front faces +local z, i.e. world (sin yaw, cos yaw)), width along x, depth along z
export function obbCorners(o){const c=Math.cos(o.yaw),s=Math.sin(o.yaw),hw=o.w/2,hd=o.d/2;return [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([a,b])=>[o.cx+a*c+b*s,o.cz-a*s+b*c]);}
function eachCell(o,f){const c=Math.cos(o.yaw),s=Math.sin(o.yaw);for(let a=-o.w/2;a<=o.w/2+1e-6;a+=Math.min(1,o.w/2))for(let b=-o.d/2;b<=o.d/2+1e-6;b+=Math.min(1,o.d/2)){if(f(o.cx+a*c+b*s,o.cz-a*s+b*c)===false)return false;}return true;}
// free = not road (with `clear` metres of margin), not taken, inside the box
function fits(net,occ,o,clear,box){return eachCell(o,(x,z)=>{if(x<box[0]||x>box[2]||z<box[1]||z>box[3])return false;
    for(const [dx,dz] of [[0,0],[clear,0],[-clear,0],[0,clear],[0,-clear],[clear*.7,clear*.7],[-clear*.7,clear*.7],[clear*.7,-clear*.7],[-clear*.7,-clear*.7]])if(onRoad(net,x+dx,z+dz))return false;
    const i=Math.floor(x)-RAST.x0,j=Math.floor(z)-RAST.z0;if(occ[j*RAST.w+i])return false;});}
export function take(occ,o,pad=0){eachCell({...o,w:o.w+pad*2,d:o.d+pad*2},(x,z)=>{const i=Math.floor(x)-RAST.x0,j=Math.floor(z)-RAST.z0;if(i>=0&&j>=0&&i<RAST.w&&j<RAST.h)occ[j*RAST.w+i]=1;});}

// lots along the given edges. opts: box (area), widths [min,max], depths [min,max], setback (from the kerb), gap (between lots),
// rand (0..1 source), order: edges to do first (main roads get the corners and the big lots)
export function frontage(net,occ,edges,o){const out=[],R=o.rand;
  for(const e of edges){for(const side of [1,-1]){if(o.skip&&o.skip(e,side))continue;const off=e.hw+o.setback,S0=e.s0*.3+o.endGap,S1=e.line.len-(e.line.len-e.s1)*.3-o.endGap;let s=S0;
      while(s<S1){const W=o.widths[0]+R()*(o.widths[1]-o.widths[0]);let placed=false;
        for(const D0 of [o.depths[1],o.depths[0]+(o.depths[1]-o.depths[0])*.5,o.depths[0]]){const D=D0*(.85+R()*.3);
          const sm=s+W/2;if(sm+W/2>S1+W*.25)break;const p=e.line.at(sm),t=e.line.tan(sm),n=[-t[1],t[0]];
          // the lot's front edge sits `off` from the centreline on this side; its centre is half a depth further out
          const cx=p[0]+n[0]*side*(off+D/2),cz=p[1]+n[1]*side*(off+D/2);
          // the front faces the road: local +z points back at the centreline
          const fx=-n[0]*side,fz=-n[1]*side,yaw=Math.atan2(fx,fz);const lot={cx,cz,yaw,w:W,d:D,edge:e,side,s:sm,front:[p[0]+n[0]*side*off,p[1]+n[1]*side*off]};
          if(fits(net,occ,lot,o.clear,o.box)){take(occ,lot,o.gap/2);out.push(lot);placed=true;s+=W+o.gap;break;}}
        if(!placed)s+=3;}}}
  return out;}

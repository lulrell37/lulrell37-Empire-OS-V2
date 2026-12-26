// The outline of the lower face, our own (owner, 2026-12-26: "her fac is supposed to go straigt down then angle toward the chin"): the library only puffs the cheek or narrows the whole jaw.
// low = the hollow under the cheekbone comes out (+) or sinks (-), so the side of the face falls straight; corner = where it turns in to the chin sits wide (+) or slim (-). Each side its own.
const sm=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
// B: the woman's own points, metres, x across, y up, z forward
export function jawShapes(B){let top=-9,zf=-9;for(const p of B)top=Math.max(top,p[1]);for(const p of B)if(p[1]>top-.2)zf=Math.max(zf,p[2]);
  const o=[];for(const [e,s] of [['l',1],['r',-1]])for(const [name,y0,up,dn,far] of [['low',.166,.034,.042,.009],['corner',.186,.030,.026,.009]]){const P=new Map(),N=new Map();
    B.forEach((p,v)=>{const x=p[0]*s,d=top-p[1],z=p[2]-zf;if(v>=13380||x<.02||x>.1||d<.12||d>.23||z<-.135)return;
      const h=d<y0?1-sm(0,up,y0-d):1-sm(0,dn,d-y0),w=h*sm(name==='low'?.030:.026,.052,x)*sm(-.132,-.100,z)*(1-sm(-.045,-.022,z));if(w<.004)return;
      P.set(v,[s*far*w,0,far*.12*w]);N.set(v,[-s*far*w,0,-far*.12*w]);});o.push([`cheek/${e}-cheek-${name}+`,P],[`cheek/${e}-cheek-${name}-`,N]);}
  // a flat chin: the bottom edge runs level from the middle out to under the corners of the lips and turns up there; - brings it to a point
  const F=new Map(),Q=new Map();B.forEach((p,v)=>{const x=Math.abs(p[0]),d=top-p[1],z=p[2]-zf;if(v>=13380||x>.046||d<.186||d>.245||z<-.070)return;const low=sm(.186,.212,d)*sm(-.070,-.050,z),edge=sm(.007,.030,x)*(1-sm(.032,.043,x)),dy=-.0064*edge*low,dx=Math.sign(p[0])*.0022*edge*low;if(Math.abs(dy)+Math.abs(dx)<3e-5)return;F.set(v,[dx,dy,.0010*edge*low]);Q.set(v,[-dx*.6,-dy*.6,0]);});
  o.push(['chin/chin-flat+',F],['chin/chin-flat-',Q]);return o;}

// The ocean at Empire Beach, numbers only: where the shore is, how the bottom falls away, how high the water stands at a point at a moment.
// ocean.js draws the same waves on the graphics card (the GLSL below is these formulas), so a swimmer, a board and a jet ski ride what he sees.
// u = metres seaward of the still waterline (minus = up the sand). Swells come in from the south, stand up over the bar, break and wash up the beach.
import {WATER} from './worldPlan.js';
export const SEA=-1.0,TAU=Math.PI*2;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=(a,b,x)=>{const t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);};
// the coast as z by x: a smooth curve through worldPlan's points
const C=WATER.coast,SL=C.map((p,i)=>{const a=C[Math.max(0,i-1)],b=C[Math.min(C.length-1,i+1)];return (b[1]-a[1])/(b[0]-a[0]);});
export function shoreZ(x){if(x<=C[0][0])return C[0][1];const n=C.length-1;if(x>=C[n][0])return C[n][1];let i=0;while(x>C[i+1][0])i++;const a=C[i],b=C[i+1],h=b[0]-a[0],t=(x-a[0])/h,t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*h*SL[i]+(-2*t3+3*t2)*b[1]+(t3-t2)*h*SL[i+1];}
export const seaU=(x,z)=>z-shoreZ(x);
export const bedAt=u=>u<=0?SEA-.078*u:SEA-Math.min(5.5,.07*u);
export const depthAt=(x,z)=>SEA-bedAt(seaU(x,z));
// ---- the swell
export const SW={L:25,c:4.3,surfW:3.4,surfX:46};
export const shoal=u=>(.17+.40*Math.exp(-(((u-46)/24)**2)))*sm(3,24,u)+.02;
export const phase=(u,x,t)=>(u+SW.c*t)/SW.L*TAU+.55*Math.sin(x*.021+.11*t)+.3*Math.sin(x*.053-.07*t);
export const sets=(u,t)=>.68+.32*Math.sin((u+SW.c*t)/173*TAU);
export function waveY(u,x,t,wave=null){const a=shoal(u)*sets(u,t),crest=Math.exp(1.7*(Math.sin(phase(u,x,t))-1));
  let y=a*(2.1*crest-.62)+.085*Math.sin((u*.8+x*.31+4.4*t)/9.3*TAU)*sm(22,70,u)+.24*(.5+.5*Math.sin(phase(8,x,t)))*(1-sm(-2,17,u));
  if(wave&&wave.H>0){const e=(u-wave.u)/SW.surfW,q=(x-wave.x)/SW.surfX;y+=wave.H*Math.exp(-(q**4))/Math.cosh(e*(e>0?.8:1.25))**2;}
  return y;}
export const oceanY=(x,z,t,wave)=>SEA+waveY(seaU(x,z),x,t,wave);
export const GLSL=`uniform float uT;uniform vec4 uWave;
float sm(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float shoal(float u){float q=(u-46.)/24.;return (.17+.40*exp(-q*q))*sm(3.,24.,u)+.02;}
float phaseO(float u,float x){return (u+${SW.c}*uT)/${SW.L}.*6.2831853+.55*sin(x*.021+.11*uT)+.3*sin(x*.053-.07*uT);}
float setsO(float u){return .68+.32*sin((u+${SW.c}*uT)/173.*6.2831853);}
float surfO(float u,float x){if(uWave.y<=0.)return 0.;float e=(u-uWave.x)/${SW.surfW},q=(x-uWave.z)/${SW.surfX}.;float c=cosh(clamp(e*(e>0.?.8:1.25),-9.,9.));return uWave.y*exp(-q*q*q*q)/(c*c);}
float waveO(float u,float x){float a=shoal(u)*setsO(u),c=exp(1.7*(sin(phaseO(u,x))-1.));
 return a*(2.1*c-.62)+.085*sin((u*.8+x*.31+4.4*uT)/9.3*6.2831853)*sm(22.,70.,u)+.24*(.5+.5*sin(phaseO(8.,x)))*(1.-sm(-2.,17.,u))+surfO(u,x);}
`;

// The thighs for Create-A-Sim (owner, 2026-12-26: "think ill have to play with the thighs too in order for it to look real").
// From 1,986 measured women (ANSUR II): the thigh is .60 of the hips round (.57 to .64 for nine in ten). From the smallest tenth to the biggest hundredth it goes
// 53 to 78 cm at the top, 35 to 50 just above the knee and 34 to 44 at the calf, so it fills the whole way down and only eases off towards the knee.
const ss=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);},line=(K,y)=>{if(y>=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(y>=K[i][0]){const [a,p]=K[i-1],[b,q]=K[i];return p+(q-p)*(a-y)/(a-b);}return K.at(-1)[1];};
// the middle of the leg, down from the hip, measured off the body itself
const AX=[[0,.095],[-.06,.095],[-.2,.111],[-.35,.124],[-.45,.145],[-.55,.165],[-.65,.18]],AZ=[[0,.03],[-.06,.036],[-.15,.055],[-.3,.056],[-.38,.052],[-.45,.025],[-.55,.015],[-.65,.0]];
// how much of a push a point of the leg gets: [outward x, outward z, how much, inner, outer, front, back]
export function legAt(x,y,z){if(x>.25||y>.15||y<-.66)return null;const dx=x-line(AX,y),dz=z-line(AZ,y),l=Math.hypot(dx,dz)||1,cx=dx/l,cz=dz/l,inn=Math.max(0,-cx),out=Math.max(0,cx),fr=Math.max(0,cz),bk=Math.max(0,-cz);
  // the outer side carries on up into the hip; the front stops at the groin, the back at the fold, the inner side at the crotch
  const top=(out*out*ss(.15,-.13,y)+inn*inn*ss(-.085,-.17,y)+fr*fr*ss(-.01,-.17,y)+bk*bk*ss(-.04,-.14,y));return [cx,cz,top,inn,out,fr,bk];}
export const full=y=>y>-.2?1:y>-.42?1-.38*ss(-.2,-.42,y):.62*(1-ss(-.42,-.64,y));
export function legShapes(body,n=13380){const all=[];for(const [e,s] of [['l',1],['r',-1]]){
  const make=(name,f)=>{for(const [q,k] of [['+',1],['-',-1]]){const o=new Map();for(let i=0;i<n;i++){const x=body[i][0]*s,y=body[i][1],z=body[i][2];if(x<=0)continue;const L=legAt(x,y,z);if(!L)continue;const g=k*L[2]*f(y,L),d=[L[0]*g*s,0,L[1]*g];if(Math.hypot(...d)>2e-5)o.set(i,d);}all.push([`thigh/${e}-${name}${q}`,o]);}};
  const bell=(y,c,h)=>{const r=Math.abs(y-c)/h;return r>=1?0:(1-r*r)**2;};
  make('size',(y,L)=>.013*full(y)*(1-.25*L[3]));                 // thicker all round, the whole way down
  all.push([`thigh/${e}-natural+`,new Map([...all.find(a=>a[0]===`thigh/${e}-size+`)[1]].map(([i,d])=>[i,d.map(v=>v*1.35)]))]);   // the free body's thighs are .51 of its hips; a real woman's are .60
  make('inner',(y,L)=>.013*L[3]**1.3*bell(y,-.2,.25));           // + they meet, - a gap between them
  make('outer',(y,L)=>.015*L[4]**1.3*bell(y,-.13,.24));          // the outside, just under the hip
  make('front',(y,L)=>.013*L[5]**1.2*bell(y,-.24,.26));          // the front of the leg
  make('back',(y,L)=>.013*L[6]**1.2*bell(y,-.25,.24));           // hamstrings
  make('high',(y)=>.013*bell(y,-.13,.17));                       // the top third, under the ass
  make('low',(y)=>.010*bell(y,-.36,.17));                        // above the knee
 }return all;}

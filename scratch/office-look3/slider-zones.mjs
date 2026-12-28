// Each slider moves only what its name says (owner, 2026-12-27: "The name of the slider should only affect what it says"). The library's shapes spill over: a waist that takes the chest with it, an
// ass that fattens the thighs, a chest that swells the arms. Here every one is kept to its own part, with a soft edge, when shapes.bin is packed (pack-shapes.mjs). test-slider-zones.mjs measures it.
// Heights and widths are parts of the body's own height (the woman's base); z is front (+) and back (-).
const s=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v);},band=(a,b,c,d)=>p=>s(a,b,p.y)*(1-s(c,d,p.y));
const G={arm:/^(upperarm|lowerarm|wrist|metacarpal|finger)/,upper:/^upperarm/,fore:/^lowerarm/,hand:/^(wrist|metacarpal|finger)/,shoulder:/^(shoulder|clavicle)/,neck:/^neck/,lips:/^oris/,nose:/^levator06/,jaw:/^(jaw|special04)/,leg:/^(upperleg|lowerleg|foot|toe)/,foot:/^(foot|toe)/};
export function fields(P,wi,ww,names){const n=13380;let lo=9,hi=-9;for(let i=0;i<n;i++){lo=Math.min(lo,P[i][1]);hi=Math.max(hi,P[i][1]);}const H=hi-lo,o=[];const g=Object.entries(G).map(([k,r])=>[k,names.map(q=>r.test(q)?1:0)]);
  for(let i=0;i<n;i++){const p={x:Math.abs(P[i][0])/H,y:(P[i][1]-lo)/H,z:P[i][2]/H};for(const [k,on] of g){let w=0;for(let q=0;q<8;q++)w+=ww[i*8+q]*on[wi[i*8+q]];p[k]=w/(p._t||(p._t=[...ww.subarray(i*8,i*8+8)].reduce((a,b)=>a+b,0)||1));}o.push(p);}return o;}
const trunk=p=>1-s(.35,.9,p.arm),front=p=>s(-.005,.02,p.z),back=p=>1-s(-.002,.026,p.z);
const HIPS=p=>band(.395,.50,.53,.62)(p)*(1-p.hand),ASS=p=>band(.44,.462,.572,.61)(p)*back(p),THIGH=p=>band(.245,.335,.415-.012*back(p),.49-.02*back(p))(p)*(1-p.hand),BREAST=p=>(1-s(.15,.6,p.arm))*front(p)*band(.615,.655,.765,.795)(p),CHESTRING=p=>(1-s(.15,.7,p.arm))*band(.665,.70,.80,.825)(p);
const LEGS=p=>1-s(.45,.475,p.y),noNeck=p=>1-s(.05,.4,p.neck)*s(.80,.83,p.y);
// [which shapes, how much of each point may move, what the rest does]: 'keep' = what is past the part is only carried along (a longer thigh carries the shin)
export const ZONES=[
  [/^hip\/hip-waist/,p=>band(.42,.50,.63,.692)(p)*trunk(p)],
  [/^torso\/torso-vshape/,p=>Math.max(s(.2,.8,p.arm),s(.58,.65,p.y))*noNeck(p)],
  [/^torso\/torso-width/,p=>band(.46,.50,.70,.775)(p)*trunk(p)],
  [/^stomach\/belly-width/,p=>band(.545,.585,.62,.665)(p)*trunk(p)],
  [/^neck\/(measure-neck-circ|neck-scale-horiz|neck-scale-depth|neck-back-scale-depth|neck-trans-z)/,p=>band(.775,.835,.842,.898)(p)*(1-s(.05,.12,p.x))*(1-s(.3,.8,p.jaw))],
  [/^neck\/neck-double/,p=>s(.835,.85,p.y)],
  [/^neck\/neck-scale-vert/,p=>Math.max(s(.825,.85,p.y)*(1-s(.045,.075,p.x)),s(.86,.87,p.y))],
  [/^torso\/(torso-scale-vert|measure-napetowaist)/,p=>Math.max(s(.2,.8,p.arm),s(.548,.585,p.y))],
  [/^torso\/measure-shoulder-dist/,p=>Math.max(s(.1,.7,p.arm),s(.70,.765,p.y)*s(.02,.075,p.x))*noNeck(p)],
  [/^arms\/.-upperarm-shoulder-muscle/,p=>s(.70,.73,p.y)],
  [/^torso\/torso-muscle-dorsi/,p=>back(p)*band(.63,.665,.80,.84)(p)*(1-s(.4,.9,p.arm))],
  [/^torso\/torso-scale-horiz/,p=>Math.max(s(.2,.8,p.arm),s(.625,.68,p.y))*noNeck(p)],
  [/^torso\/torso-scale-depth/,p=>band(.625,.68,.80,.835)(p)*trunk(p)],
  [/^breast\//,BREAST],
  [/^torso\/torso-muscle-pectoral/,p=>front(p)*band(.68,.70,.79,.815)(p)*(1-s(.2,.65,p.arm))],
  [/^torso\/measure-(bust-circ|frontchest-dist)/,CHESTRING],
  [/^torso\/measure-underbust-circ/,p=>band(.622,.668,.69,.742)(p)*trunk(p)],
  [/^torso\/measure-waist-circ/,p=>band(.545,.60,.645,.692)(p)*trunk(p)],
  [/^stomach\/stomach-(tone|navel)/,p=>front(p)*band(.50,.54,.65,.682)(p)*trunk(p)],
  [/^stomach\/stomach-pregnant/,p=>front(p)*band(.485,.525,.655,.69)(p)*trunk(p)],
  [/^torso\/measure-waisttohip-dist/,p=>Math.max(s(.2,.8,p.arm),s(.545,.58,p.y))],
  [/^hip\/hip-scale-(horiz|depth)|^torso\/measure-hips-circ/,HIPS],
  [/^hip\/hip-scale-vert/,p=>band(.45,.485,.565,.605)(p)*(1-p.hand)*(1-back(p)*(1-s(.088,.11,p.x)))],
  [/^pelvis\/pelvis-tone/,p=>front(p)*band(.465,.49,.57,.60)(p)*(1-s(.07,.088,p.x))*(1-p.hand)],
  [/^buttocks\/.-(hip|dip)/,p=>band(.45,.475,.58,.62)(p)*s(.086,.106,p.x)*(1-p.hand)],
  [/^buttocks\//,ASS],
  [/^thigh\/|^legs\/.-upperleg-(muscle|fat)/,THIGH],
  [/^legs\/measure-knee-circ/,p=>band(.222,.278,.286,.314)(p)],
  [/^legs\/(measure-calf-circ|.-lowerleg-(muscle|fat))/,p=>band(.062,.125,.205,.258)(p)],
  [/^legs\/.-leg-valgus|^legs\/(measure-)?upperlegs?-height/,p=>LEGS(p)],
  [/^arms\/(measure-upperarm-circ|.-upperarm-(muscle|fat))/,p=>s(.15,1,p.upper)*s(.085,.15,p.x)],
  [/^arms\/.-lowerarm-(muscle|fat)/,p=>s(.35,.75,p.fore)],
  [/^hands\/.-hand-/,p=>s(.25,.7,p.hand)],
  [/^feet\/.-foot/,p=>1-s(.045,.075,p.y)],
  [/^feet\/measure-ankle/,p=>band(.036,.05,.065,.11)(p)],
  [/^chin\/chin-(width|height|prominent|bones|jaw-drop|flat|triangle|cleft)/,p=>(1-s(.15,.6,p.lips))*(1-s(.036,.043,p.x)*s(.89,.9,p.y))*(1-s(.2,.7,p.neck)*(1-s(.872,.886,p.y)))*s(.868,.884,p.y)],
  [/^nose\//,p=>1-s(.2,.7,p.lips)],
  [/^mouth\/mouth-(?!laugh|dimple)/,p=>1-s(.2,.7,p.nose)],
  [/^cheek\//,p=>(1-s(.036,.043,p.x)*s(.89,.9,p.y))*(1-s(.2,.7,p.nose))*(1-s(.2,.7,p.lips))*(1-s(.2,.7,p.neck))],
  [/^eyes\/.-eye-bag/,p=>1-s(.2,.7,p.nose)],
  [/^head\/head-triangular/,p=>1-s(.925,.95,p.y)],
  [/^head\/head-invertedtriangular/,p=>s(.90,.93,p.y)],
  [/^ears\//,p=>s(.045,.05,p.x)],
];
// all = [[key, Map(point -> [x,y,z])]…] changed in place. A point of the dress form or a joint goes with the skin nearest to it.
// these ended in a step at their far end (a ring for a neck, a ball for an arm, a shelf for hips): each part flows into the next like flesh does (owner, 2026-12-28: "each body part should flow into the next like a real
// body but my sliders stay the same if i want to go extreme"). What the shape does is spread along the skin so many rounds, and is as big at its biggest as it was.
const FLOW=[[/^neck\/(measure-neck-circ|neck-scale-horiz|neck-scale-depth|neck-back-scale-depth)/,44,p=>band(.765,.83,.85,.898)(p)],[/^arms\/(measure-upperarm-circ|.-upperarm-(muscle|fat))/,24,p=>s(.25,.85,p.upper)*(1-s(.1,.6,p.fore))*s(.092,.125,p.x)],[/^arms\/.-lowerarm-(muscle|fat)/,20,p=>s(.25,.85,p.fore)*(1-s(.1,.6,p.hand))],
  [/^hip\/hip-scale-(horiz|depth)|^torso\/measure-hips-circ/,50,p=>band(.425,.505,.54,.612)(p),p=>p.y>.56?1:s(.03,.095,p.x)+(1-s(.03,.095,p.x))*s(.49,.56,p.y)],[/^buttocks\/.-hip/,34,p=>band(.425,.50,.54,.608)(p)*s(.076,.11,p.x)],[/^thigh\//,16,p=>band(.22,.33,.44,.492)(p)],[/^torso\/measure-waist-circ/,16,p=>band(.545,.605,.64,.692)(p)]];
function flow(o,nb,R,skin,keep,side){const n=nb.length;let A=new Float64Array(n*3),top=0;for(const [i,d] of o){top=Math.max(top,Math.hypot(...d));if(i<n)A.set(d,i*3);}for(let r=0;r<R;r++){const B=A.slice();for(let i=0;i<n;i++){const N=nb[i];if(!N.size)continue;let x=0,y=0,z=0;for(const j of N){x+=A[j*3];y+=A[j*3+1];z+=A[j*3+2];}const k=N.size;B[i*3]=(A[i*3]+x/k)/2;B[i*3+1]=(A[i*3+1]+y/k)/2;B[i*3+2]=(A[i*3+2]+z/k)/2;}A=B;}
  if(keep)for(let i=0;i<n;i++){const k=keep[i];A[i*3]*=k;A[i*3+1]*=k;A[i*3+2]*=k;}
  if(side)for(let i=0;i<n;i++)A[i*3]*=side[i];   // hips grow outward: the insides of the thighs stay together
  let t=0;for(let i=0;i<n;i++)t=Math.max(t,Math.hypot(A[i*3],A[i*3+1],A[i*3+2]));const g=top/(t||1),q=new Map();for(let i=0;i<n;i++){const d=[A[i*3]*g,A[i*3+1]*g,A[i*3+2]*g];if(Math.hypot(...d)>top*.004)q.set(i,d);}for(const i of o.keys())if(i>=n){const v=skin(i);q.set(i,v>=0&&q.has(v)?q.get(v):o.get(i));}return q;}
export function keepZones(all,P,wi,ww,names,quads){const n=13380,F=fields(P,wi,ww,names),nb=Array.from({length:n},()=>new Set());for(const q of quads)for(let k=0;k<q.length;k++){const a=q[k],b=q[(k+1)%q.length];nb[a].add(b);nb[b].add(a);}
  const cell=new Map(),kk=v=>Math.floor(v/.04),near=new Map(),key=(a,b,c)=>a+','+b+','+c;for(let i=0;i<n;i++){const k=key(...P[i].map(kk));(cell.get(k)||cell.set(k,[]).get(k)).push(i);}
  const skin=i=>{if(i<n)return i;if(near.has(i))return near.get(i);const p=P[i],[a,b,c]=p.map(kk);let m=1e9,v=-1;for(let r=1;r<9&&v<0;r+=2)for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)for(let z=-r;z<=r;z++)for(const j of cell.get(key(a+x,b+y,c+z))||[]){const d=(P[j][0]-p[0])**2+(P[j][1]-p[1])**2+(P[j][2]-p[2])**2;if(d<m){m=d;v=j;}}near.set(i,v);return v;};
  const cache=new Map();let cut=0;for(const e of all){const z=ZONES.find(q=>q[0].test(e[0]));if(!z)continue;let M=cache.get(z);if(!M){M=Float32Array.from(F,p=>z[1](p));for(let r=0;r<3;r++){const q=M.slice();for(let i=0;i<n;i++){let t=0;for(const j of nb[i])t+=q[j];M[i]=Math.min(q[i],(q[i]+t/(nb[i].size||1))/2);}}cache.set(z,M);}
    const o=new Map();for(const [i,d] of e[1]){const v=skin(i),m=v<0?1:M[v];if(m<.004){cut++;continue;}o.set(i,m>.996?d:d.map(q=>q*m));}const fl=FLOW.find(q=>q[0].test(e[0]));e[1]=fl?flow(o,nb,fl[1],skin,fl[2]&&F.map(fl[2]),fl[3]&&F.map(fl[3])):o;}return cut;}

// Fills a home or a business the way people really fill one (owner, 2026-12-25: "all out, inside AND outside"; "how full it is" is part of the grade). The rooms downtown
// were tennis courts with four chairs and painted walls: 5 to 15 % of the floor in use. The plans keep what they put by hand; this goes over the plan afterwards and gives
//  - every room without one the wall finish its kind of room has (moulded panels, tiling, timber, panels),
//  - every free stretch of wall something that belongs in that kind of room, pictures with wall lights between,
//  - big open floors a rug with seats round a table.
// It never touches a doorway, a window, the elevator, a place somebody stands to use a thing, or the way past. Same plan in, same room out (no chance in it).
// Data only, so test-apts.mjs / test-venues.mjs prove every room can still be walked.
const E=Math.PI/2,YAW={n:Math.PI,s:0,e:E,w:-E};
const rgb=h=>{h=typeof h==='number'?h:parseInt(h.slice(1),16);return [h>>16&255,h>>8&255,h&255];},hx=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join(''),mul=(h,k,a=0)=>hx(rgb(h).map(v=>v*k+a)),lum=h=>{const c=rgb(h);return (c[0]*.3+c[1]*.59+c[2]*.11)/255;};
// what kind of room it is, by its name
const KINDS=[['skip',/sealed|shaft|stock|counting|backstage|tunnel|over the floor|booth|drum room|pantry|service|plant room|corridor|\bstairs|mirror room|landing/i],['bath',/bath|wc|restroom|powder|gents|ladies|washroom/i],['gym',/gym/i],['kitchen',/kitchen/i],['laundry',/laundry/i],
  ['closet',/closet|dressing|wardrobe/i],['kids',/nursery|playroom|isaiah/i],['bed',/bedroom|liz/i],['mail',/mail|coat|parcels|security|porter/i],['game',/game|stream|green room|studio|live room|control|listening/i],['library',/library|office|reading|meeting|manager/i],
  ['dining',/dining/i],['lobby',/lobby|garden|lyman records|coffee bar|bar$/i],['hall',/hall|entrance|gallery|way in|records/i],['living',/living|lounge|loft|skybox|quiet|cigar/i]];
export const kindOf=r=>r.void||r.under||r.floor==='sealed'?'skip':(KINDS.find(([,re])=>re.test(r.name))||['living'])[0];
// ---- the wall behind it all
function finishFor(kind,r){const w=r.wall||'#e8e4dc',dark=lum(w)<.35,rail=dark?mul(w,1.25,16):mul(w,.98,6),fill=dark?mul(w,.86):mul(w,.93);
  if(kind==='bath')return {style:'tile',mat:'subway',tint:dark?mul(w,1.1,14):'#f1f0ec',y1:dark?2.6:2.2};
  if(kind==='laundry'||kind==='kitchen'||kind==='works')return {style:'tile',mat:'subway',tint:dark?mul(w,1.1,10):'#f0eee9',y1:1.5};
  if(kind==='gym')return {style:'flush',fill:mul(w,dark?1.12:.98),low:mul(w,.8),step:1.8};
  if(kind==='game')return {style:'slats',mat:'walnut',y1:2.2,back:'#0f0e0f'};
  if(kind==='mail')return {style:'flush',fill:mul(w,dark?1.1:.97),low:mul(w,dark?.85:.82),step:1.4};
  return {style:'frames',fill,rail,step:kind==='lobby'?1.8:1.5};}
// ---- sets against a wall: [width, depth, the most of a run it wants, build(s, n)]. s.p(piece, along, out, turn, height)
const ART=['jkArt1','hframe3','unPaint2','jkArt3','hframe1','unPaint4','jkArt2','hframe2','unPaint1','hframe3','unPaint3','hframe1'],pic=(s,n,y=1.38)=>{const k=ART[n%ART.length];s.p(k,0,/^unPaint/.test(k)?.09:.05,0,y);},small=(s,n,x=0,y=1.4)=>s.p(['hframe1','hframe3'][n%2],x,.04,0,y);
const SETS={
  console:[1.5,.56,(s,n)=>{s.p('console',0,.3);s.p(['cvase4','cvase'][n%2],-.46,.28,0,.85);s.p('ebooks',.2,.26,0,.85);s.p('sframe2',.56,.3,E+.25,.85);pic(s,n);}],
  cabinet:[2.45,.56,(s,n)=>{s.p('mcab',0,.28);s.p('cvase4',-.95,.28,0,.67);s.p('bowl',.1,.28,0,.67);s.p('candles',.85,.28,0,.67);pic(s,n+1);}],
  bench:[1.85,.66,(s,n)=>{s.p('mlBench',0,.34);s.p('pillows',-.35,.30,0,.46,{w:.8});pic(s,n+2);},'Bench'],
  books:[2.5,.46,s=>{s.p('xBooks',-.625,.22);s.p('xBooks',.625,.22);}],
  shelf:[2.45,.4,s=>s.p('jkShelf',0,.19)],
  chair:[2.1,1.05,(s,n)=>{s.p('unWing',-.3,.58,n%2?.18:-.12);s.p('stable',.52,.42);s.p('ebooks',.52,.42,.4,.7,{w:.3});s.p('pplant2',.8,.5,n);small(s,n,-.3);},'Armchair',-.3],
  arm:[2.3,1.1,(s,n)=>{s.p('jkArm',-.35,.6,n%2?.12:-.1);s.p('side',.62,.4);s.p('cvase1',.62,.4,0,.55);small(s,n+1,-.35);},'Armchair',-.35],
  green:[1.7,.95,(s,n)=>{s.p('grFig',-.36,.5,n);s.p('pplant2',.42,.5,n*2);}],
  trough:[2.1,.94,s=>s.p('grTrough',0,.48)],
  fern:[1.0,1.12,(s,n)=>s.p(n%2?'calathea':'pplant1',0,.62,n)],
  dresser:[1.6,.62,(s,n)=>{s.p('dresser',0,.3);s.p('cvase3',-.55,.3,0,.82);s.p('candles',.4,.3,0,.82,{h:.32});pic(s,n,1.42);}],
  globe:[1.1,1.1,s=>s.p('unGlobe',0,.56)],
  specimens:[1.9,.56,s=>s.p('unSpecimens',0,.28)],
  weights:[2.0,.56,s=>s.p('mlWeights',0,.27)],glass:[1.0,.3,s=>s.p('mlMirror',0,.14)],bike:[.8,1.4,s=>s.p('dnBike',0,.7)],cooler:[.5,.5,s=>s.p('pdCooler',0,.22)],
  arcade:[1.6,.84,s=>{s.p('dnArcade',-.4,.42);s.p('dnArcade',.4,.42);}],guitars:[2.25,.5,s=>s.p('lbGuitars',0,.24)],records:[3.2,.2,s=>s.p('dnRecords',0,.1,0,1.0)],
  toys:[1.25,.46,s=>s.p('xBooks',0,.22)],basket:[1.2,.95,(s,n)=>{s.p('basket',0,.48);small(s,n);}],
  bathside:[.9,.5,(s,n)=>{s.p('stable',-.12,.24);s.p('candles',-.12,.24,0,.7,{h:.28});s.p('hframe2',0,.03,0,1.3);}],bathgreen:[.8,1.0,(s,n)=>s.p('calathea',0,.56,n,0,{h:.8})],
  art:[2.4,0,(s,n)=>pic(s,n)],lights:[3.4,0,(s,n)=>{pic(s,n);for(const q of [-1.5,1.5])s.p('mlSconce',q,.07,0,1.55);}],little:[1.2,0,(s,n)=>small(s,n)]};
const LIST={living:['books','chair','cabinet','green','lights','console','arm','shelf','bench'],lobby:['bench','green','console','chair','lights','trough','cabinet','arm'],hall:['console','lights','green','bench','fern'],bed:['dresser','chair','green','bench','lights','books'],
  dining:['cabinet','green','lights','console','fern'],library:['books','globe','chair','specimens','green','cabinet','lights'],kitchen:['fern','little'],works:[],bath:['bathside','bathgreen','little'],gym:['glass','weights','cooler','bike','glass','bench','fern'],
  game:['arcade','guitars','green','books','chair'],kids:['toys','basket','fern','little','arm'],mail:['bench','fern','little','shelf'],laundry:['basket','fern'],closet:['fern','little']};
const GAP={living:.55,library:.4,lobby:1.1,hall:1.2,gym:.5};   // how much bare wall is left between two
// only the walls (homes furnished by hand)
export function finishes(plan,{kinds={},own={},leave=[]}={}){for(const f of plan.floors)for(const r of f.rooms){if(leave.includes(r.id)||r.finish)continue;const k=kinds[r.id]||kindOf(r),F=own[r.id]||(k!=='skip'&&finishFor(k,r));if(F)r.finish=F;}return plan;}
export function dress(plan,o={}){let n=o.seed||0;for(const [fi,f] of plan.floors.entries())for(const r of f.rooms){const kind=(o.kinds&&o.kinds[r.id])||kindOf(r);if(kind==='skip'||o.leave&&o.leave.includes(r.id))continue;
    if(!r.finish&&!r.plain){const F=finishFor(kind,r);if(F)r.finish=F;}n+=7;
    const inside=(x,z,m=0)=>x>r.x0-m&&x<r.x1+m&&z>r.z0-m&&z<r.z1+m;
    // what has to stay clear: in front of every opening, where people stand to use things, the way in and the beds' sides
    const keep=[];for(const w of f.walls){const [ax,az]=w.a,L=Math.hypot(w.b[0]-ax,w.b[1]-az)||1,ux=(w.b[0]-ax)/L,uz=(w.b[1]-az)/L;for(const q of w.open||[]){if(q.kind==='window')continue;const x=ax+ux*q.at,z=az+uz*q.at,h=(q.w||.9)/2+.3,d=q.kind==='elevator'?1.8:1.35;keep.push([x-Math.abs(ux)*h-Math.abs(uz)*d,z-Math.abs(uz)*h-Math.abs(ux)*d,x+Math.abs(ux)*h+Math.abs(uz)*d,z+Math.abs(uz)*h+Math.abs(ux)*d]);}}
    for(const u of f.uses){const [x,z]=u.go;keep.push([x-.5,z-.5,x+.5,z+.5]);const b=u.box;if(b)keep.push([b[0]-.1,b[2]-.1,b[3]+.1,b[5]+.1]);}
    for(const g of [f,plan.floors[fi-1]])for(const q of (g&&g.stairs)||[]){const l=q.steps*q.run+1.5,v=q.dir==='n'||q.dir==='s',a=q.dir==='s'||q.dir==='e'?[-1.5,l]:[-l,1.5],h=q.w/2+.5;keep.push(v?[q.x-h,q.z+a[0],q.x+h,q.z+a[1]]:[q.x+a[0],q.z-h,q.x+a[1],q.z+h]);}
    if(!fi)keep.push([plan.spawn[0]-1.2,plan.spawn[1]-1.2,plan.spawn[0]+1.2,plan.spawn[1]+1.2]);for(const k of o.keep||[])if(k[0]===fi)keep.push(k.slice(1));
    const hit=(L,a,m=0)=>L.some(b=>a[0]<b[2]+m&&a[2]>b[0]-m&&a[1]<b[3]+m&&a[3]>b[1]-m),near=f.items.filter(i=>inside(i.x,i.z,.2)),hung=near.filter(i=>i.y>.5||/Art|Paint|frame|TV|mirror|Curtain|Mir|Card|clock|Award|Records|Sconce|Crest|Screen/i.test(i.key)),flat=/rug|pend|chand|lamp$/i,solid=near.filter(i=>!(i.y>.4)&&!flat.test(i.key)).map(i=>[i.x-.3,i.z-.3,i.x+.3,i.z+.3]);
    // ---- the big floor first: a rug, a table, seats round it
    const area=(r.x1-r.x0)*(r.z1-r.z0),W=4.7,D=4.3;let groups=kind==='lobby'||kind==='living'?Math.min(3,Math.floor(area/(kind==='lobby'?70:62))):kind==='library'&&area>80||kind==='bed'&&area>70||kind==='game'&&area>90?1:0;
    for(let tries=0;groups>0&&tries<2;tries++){let best=null;const w=tries?3.2:W,d=tries?3.0:D;for(let x=r.x0+w/2+.7;x<=r.x1-w/2-.7;x+=.4)for(let z=r.z0+d/2+.7;z<=r.z1-d/2-.7;z+=.4){const a=[x-w/2,z-d/2,x+w/2,z+d/2];if(hit(f.blocks,a,.95)||hit(keep,a,.25)||hit(solid,a,.6))continue;const e=Math.min(x-r.x0-w/2,r.x1-x-w/2,z-r.z0-d/2,r.z1-z-d/2);if(!best||Math.abs(e-1.5)<best[2]-.01)best=[x,z,Math.abs(e-1.5)];}
      if(!best)continue;const [x,z]=best,F=o.floors[fi],blk=(a,b,c,e)=>F.block(x+a-c/2,z+b-e/2,x+a+c/2,z+b+e/2);groups--;tries--;n++;
      if(w===W){F.put(n%2?'dnRug':'jkRug',x,z);const t=n%2?'dnCtable':'jkTable';F.put(t,x,z);F.put('bowl',x+.3,z,0,t==='jkTable'?.46:.42);blk(0,0,1.7,1.0);const s=n%3?'jkSofa':'unChester';F.put(s,x,z+1.62,Math.PI);blk(0,1.62,2.7,.95);F.put('pillows',x-.7,z+1.55,Math.PI,.42,{w:.8});
        for(const q of [-1,1]){F.put(n%2?'unWing':'jkArm',x+q*.95,z-1.6,-q*.14);blk(q*.95,-1.6,1.15,1.0);}F.put('stable',x+1.75,z+1.6);F.put('ebooks',x+1.75,z+1.6,.5,.7,{w:.28});blk(1.75,1.6,.4,.4);
        F.uses.push({use:'mlread',label:'Sofa',x,z:z+1.62,go:[x,z+.82],box:[x-1.3,0,z+1.15,x+1.3,.9,z+2.1]});}
      else{F.put('xRugO',x,z,0,0,{w:3});F.put('rtable1',x,z);F.put('cvase1',x,z,0,.76);blk(0,0,1.1,1.1);for(const [a,b,y] of [[0,-1,0],[0,1,Math.PI],[-1,0,E],[1,0,-E]]){F.put('xDChair',x+a,z+b,y);blk(a,b,.55,.55);}}}
    // ---- then the walls, one after another
    const L0=LIST[kind]||LIST.living;let turn=n%L0.length;const used=new Map();let room=area*(kind==='hall'?.09:.2);   // the most floor the walls' pieces may take: a hall is for walking through
    for(const face of ['s','n','e','w']){const v=face==='e'||face==='w',c=face==='s'?r.z0:face==='n'?r.z1:face==='e'?r.x0:r.x1,t0=v?r.z0:r.x0,t1=v?r.z1:r.x1,N=Math.floor((t1-t0)/.1),free=new Uint8Array(N);
      for(const w of f.walls){if(w.rail||w.glass)continue;const wv=Math.abs(w.a[0]-w.b[0])<.01;if(wv!==v||Math.abs((v?w.a[0]:w.a[1])-c)>.03)continue;const s0=v?w.a[1]:w.a[0],s1=v?w.b[1]:w.b[0],lo=Math.min(s0,s1),hi=Math.max(s0,s1);for(let i=0;i<N;i++){const t=t0+(i+.5)*.1;if(t>lo&&t<hi)free[i]=1;}
        for(const q of w.open||[]){const at=s0<s1?s0+q.at:s0-q.at,h=(q.w||.9)/2+(q.kind==='window'?.2:.3);for(let i=0;i<N;i++){const t=t0+(i+.5)*.1;if(t>at-h&&t<at+h)free[i]=0;}}}
      for(const i of hung){const d=v?Math.abs(i.x-c):Math.abs(i.z-c);if(d>.5)continue;const t=v?i.z:i.x,h=/hframe|clock/.test(i.key)?.8:1.35;for(let k=0;k<N;k++)if(Math.abs(t0+(k+.5)*.1-t)<h)free[k]=0;}
      const at=(t,w,d)=>{const o=c+(face==='s'||face==='e'?.05:-.05),e=c+(face==='s'||face==='e'?d:-d);return v?[Math.min(o,e),t-w/2,Math.max(o,e),t+w/2]:[t-w/2,Math.min(o,e),t+w/2,Math.max(o,e)];};
      let t=t0+.3;const gap=GAP[kind]||.7;
      while(t<t1-.8){let put=false;for(let q=0;q<L0.length&&!put;q++){const k=L0[(turn+q)%L0.length],S=SETS[k],[w,d]=S;if((used.get(k)||0)>=(/green|lights|console|chair|glass|books/.test(k)?3:2))continue;const m=t+w/2;if(m+w/2>t1-.15)continue;if(w*d>room)continue;let ok=true;for(let i=Math.floor((t-t0)/.1);i<=Math.ceil((t+w-t0)/.1)&&ok;i++)if(!free[Math.min(N-1,Math.max(0,i))])ok=false;if(!ok)continue;
          if(d){const a=at(m,w,d);if(hit(f.blocks,a,.12)||hit(keep,a,.02)||hit(solid,a,.05)||hit(f.blocks,at(m,w-.1,d+.85),0))continue;}
          const F=o.floors[fi],s=F.set(v?c:m,v?m:c,face);S[2](s,n++);if(d)s.b(-w/2,0,w/2,d);if(S[3])s.use('mlread',S[3],S[4]||0,d/2,S[4]||0,d+.5,[(S[4]||0)-.5,0,(S[4]||0)+.5,d],0,1);
          used.set(k,(used.get(k)||0)+1);room-=w*d;turn=(turn+q+1)%L0.length;t=m+w/2+gap;put=true;}
        if(!put)t+=.2;}}}
  return plan;}

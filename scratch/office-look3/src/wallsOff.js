// The walls button in every place (owner, 2026-12-19: "drop walls should work everywhere. I'm at stephanie house and its not here. i dont
// want none of my functions to leave based on where i am"). Homes mark their own wall materials (interior.js); everywhere else walls share
// their materials with floors and furniture, so there a wall is WHERE it stands: boxes (turned footprints) in which everything above a
// height is cut away (textures.js LOTCUT). Pure maths, no three.js (test-walls.mjs).
//   box: {cx,cz,hx,hz,c,s,h}; h = the height it is cut at. `roof` boxes go as soon as the walls aren't fully up, whichever side the camera is
const LOW=.35;
const rect=(x0,z0,x1,z1,h,roof)=>({cx:(x0+x1)/2,cz:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2,c:1,s:0,h,roof:!!roof});
// the walk-in estates: footprint, the height their roof starts at, how far their walls' dressing stands out and in, the suffix of the
// meshes (upper storeys, roof) that lift off whole, and parts that stand clear of the house (the chapel's tower and porch)
export const ESTATES={
  chapel:{x0:255-826,z0:15-460,x1:277-826,z1:45-460,eave:7.5,out:3.4,in:.7,hi:'_hc',more:[[246.6-826,7-460,255.6-826,16-460],[262-826,8-460,270-826,12-460]]},   // on its own lot (places_a.js CHAPEL_SHIFT)
  wayne:{x0:331+1904,z0:-89-96,x1:381+1904,z1:-59-96,eave:12.6,   /* above Gotham since 2026-12-22 (places_a.js WAYNE_SHIFT) */out:4.6,in:.7,hi:'_hi'},
  mansion:{x0:401-1417,z0:19-760,x1:453-1417,z1:55-760,   /* Empire Hills moved north-west (hills.js HILLS_SHIFT) */eave:7.6,out:3.4,in:.5,hi:'_hv'},
  keep:{x0:521+400,z0:-151-2500,x1:559+400,z1:-121-2500,eave:18,out:4.6,in:.7,hi:''}};
// the castle's curtain wall, and underground: the cave's rock ring, the lab's outer and inner walls
const CURTAIN={x0:489+400,z0:-163-2500,x1:591+400,z1:-95-2500,out:8.5,in:5};
const CAVE={x0:320+1904,z0:-110-96,x1:392+1904,z1:-46-96},   /* under Wayne Manor, moved with it */LAB={x0:381-1417,z0:5-760,x1:479-1417,z1:75-760};   /* under the mansion, moved with it */
export function ring(e,h){const {x0,z0,x1,z1}=e,o=e.out,i=e.in;
  return [rect(x0-o,z0-o,x1+o,z0+i,h),rect(x0-o,z1-i,x1+o,z1+o,h),rect(x0-o,z0+i,x0+i,z1-i,h),rect(x1-i,z0+i,x1+o,z1-i,h)];}
const estate=e=>[...ring(e,LOW),...(e.more||[]).map(r=>rect(...r,LOW)),rect(e.x0-e.out,e.z0-e.out,e.x1+e.out,e.z1+e.out,e.eave,true)];
const gap=(l,x,z)=>Math.hypot(Math.max(l.x0-x,0,x-l.x1),Math.max(l.z0-z,0,z-l.z1));
export const MAX=20,REACH=42;
// what drops where he stands. mode 0 up / 1 cutaway / 2 down. -> {boxes, strips: how many of them are estate walls (furniture standing
// against those stays whole), lift: the suffix that lifts off, dropped: the lots the camera no longer has to keep clear of}
export function wallsFor({place,zone,x,z,mode,y=0,lots=[],extra=[]}){const none={boxes:[],strips:0,lift:'',dropped:[]};
  if(place==='cave'||place==='lab'){if(!mode)return none;const b=place==='cave'?ring({...CAVE,out:6,in:8.8},y+LOW)
      :[...ring({...LAB,out:1,in:.8},y+LOW),...[[408.2,5,409.8,75],[450.2,5,451.8,75],[409,18.2,451,19.8],[409,60.2,451,61.8]].map(([a,b,c,d])=>rect(a-1417,b-760,c-1417,d-760,y+LOW))];
    return {boxes:b,strips:b.length,lift:'',dropped:[]};}
  if(place!=='city')return none;
  const E=ESTATES[zone];if(E){const b=mode?estate(E):[];return {boxes:b,strips:b.length,lift:E.hi,dropped:[]};}   // inside: its roof is always off
  if(mode<2)return none;   // out on the street: buildings stay solid until he drops them (owner, 2026-12-12)
  const boxes=[],dropped=[];let lift='';
  for(const k in ESTATES)if(gap(ESTATES[k],x,z)<REACH){boxes.push(...estate(ESTATES[k]));lift=lift||ESTATES[k].hi;dropped.push(ESTATES[k]);}
  if(gap(CURTAIN,x,z)<REACH)boxes.push(...ring(CURTAIN,LOW));
  const strips=boxes.length,near=[];for(const l of [...lots,...extra]){const d=gap(l,x,z);if(d<REACH)near.push([d,l]);}
  near.sort((a,b)=>a[0]-b[0]);
  for(const [,l] of near.slice(0,MAX-strips)){const o=l.obb,P=1.3;dropped.push(l);
    boxes.push(o?{cx:o.cx,cz:o.cz,hx:o.w/2+P,hz:o.d/2+P,c:Math.cos(o.yaw),s:Math.sin(o.yaw),h:LOW+.2}:rect(l.x0-P,l.z0-P,l.x1+P,l.z1+P,LOW+.2));}
  return {boxes,strips,lift,dropped};}
export const inBox=(b,x,z)=>{const dx=x-b.cx,dz=z-b.cz;return Math.abs(dx*b.c-dz*b.s)<b.hx&&Math.abs(dx*b.s+dz*b.c)<b.hz;};

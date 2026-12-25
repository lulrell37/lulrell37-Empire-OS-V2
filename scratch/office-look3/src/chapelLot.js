// Abraham's Chapel on its hill (owner, 2026-12-25: "all out, entire game", outside and inside): where each modelled piece stands
// (tools/city/chapel.py ch_…, drawn by fronts.js) and what blocks walking. Its lot keeps the numbers the old block-built church had
// (places_a.js CHAPEL, CHAPEL_SHIFT): the nave x 255-277, z 15-45, the door at x 266 in its north wall.
const PI=Math.PI,E=PI/2,DX=-826,DZ=-460;
export const EAVE=7.5,RIDGE=18.8,PEWS=8,PEW_Z=21.2,PEW_STEP=1.62;
export function chapelItems(){const o=[],put=(id,x,z,yaw=0,y=0,k={})=>o.push({id,x:x+DX,y,z:z+DZ,yaw,...k});
  put('ch_body',266,15,PI);put('ch_roof',266,15,PI);
  for(let i=0;i<PEWS;i++)for(const x of [260.95,271.05])put('ch_pew',x,PEW_Z+i*PEW_STEP,0,.05);
  put('ch_altar',266,43.05,PI,.4);put('ch_pulpit',260.4,36.7,PI,.05);put('ch_lectern',271.6,37.4,PI,.05);put('ch_font',271.7,17.3,0,.05);
  put('ch_organ',275.6,42.3,-E,.2);put('ch_candlestand',256.2,42.2,E,.2);put('ch_candlestand',259.4,16.1,0,.05);
  for(const x of [259.2,261.2,263.2,268.8,270.8,272.8])put('ch_rail',x,39.42,PI,.05);
  for(const z of [22.5,27.5,32.5])put('ch_corona',266,z,.4,4.75);
  put('ch_lychgate',266,3,PI);put('ch_board',260.6,.9,PI);
  for(const a of [244,269.4])for(let i=0;i<6;i++)put('ch_wall',a+1.55+i*3.1,2.1,i%2?PI:0,0,{sx:3.1/3});
  const G='abcd';[[281.5,22,.05],[284,22.6,-.04],[281.8,27,.02],[284.2,27.4,.06],[282,32,-.03],[284.5,32.3,0],[281.6,37,.04],[284.1,37.6,-.05],[247.6,29,.03],[247.2,32.4,-.05],[247.8,40.6,.04]].forEach(([x,z,r],i)=>put('ch_grave_'+G[(i*3+(i>>2))%4],x,z,PI+r));
  put('ch_bench',259,7.3,PI);put('ch_bench',273,7.3,PI);return o;}
// nav: in the lot's own numbers (the walls of the nave are places_a.js's shell)
export function layChapel(nav){const b=(x0,z0,x1,z1)=>nav.block(x0,z0,x1,z1,0);
  for(const z of [17.4,22.5,27.5,32.5,37.5,42.6])for(const [a,s] of [[254.7,-1],[277.3,1]])b(Math.min(a,a+s*1.2),z-.5,Math.max(a,a+s*1.2),z+.5);
  for(const x of [262.6,268.6])b(x,10.1,x+.8,14.7);for(const s of [-1,1])b(s<0?263.4:267.9,10.8,s<0?264.1:268.6,14.5);   // the porch and its benches
  b(246.7,7.1,255.5,15.9);b(272.9,13.6,274.3,14.7);   // the tower, the buttress on the front
  for(const x of [262.9,269.1])b(x-.42,1,x+.42,5);for(const [x0,x1] of [[244,262.6],[269.4,288]])b(x0,1.8,x1,2.4);b(259.7,.7,261.5,1.1);
  for(const {id,x,z} of chapelItems()){if(id.startsWith('ch_grave'))b(x-DX-.5,z-DZ-.3,x-DX+.5,z-DZ+.3);if(id==='ch_bench')b(x-DX-1.1,z-DZ-.4,x-DX+1.1,z-DZ+.4);
    if(id==='ch_pew')b(x-DX-2.85,z-DZ-.5,x-DX+2.85,z-DZ-.24);}   // a pew stops him at its back; he can stand in front of the seat and sit
  b(257.5,40.2,274.5,44.7);for(const [a,c] of [[258.1,264.3],[267.7,273.9]])b(a,39.25,c,39.8);b(259.4,35.8,261.4,39.3);b(271.1,36.9,272.1,37.9);b(270.9,16.5,272.5,18.1);b(258.8,15.7,260,16.6);}
// the camera is under the roof with him: then the roof and its timbers stay on
export const underRoof=c=>c.x>255+DX&&c.x<277+DX&&c.z>15+DZ&&c.z<45+DZ&&c.y<EAVE+(11.3-Math.abs(c.x-(266+DX)))-.6;

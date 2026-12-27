// Driving, in plain numbers (owner, 2026-12-13: "Have a car, drive."). No three.js here, so node can test it (test-drive-side.mjs).
// A car is {x, z, yaw, v}: yaw uses the game's convention (forward = (sin yaw, cos yaw), like P.yaw = atan2(dx, dz)), v is
// metres a second along forward (negative = reversing). free(x, z) says whether a ground point can be driven on (the walk grid
// of the area he is in: roads, pavements and plazas, never a building, the river or another area).
export const CAR={len:4.2,wid:1.8,maxF:20,maxR:6,acc:8,brake:16,drag:.9,roll:1.4,steer:1.7,hitLen:4,hitWid:1.7};
// his car's bodywork as a crash sees it (half length, half width, how much the corners are cut): measured off the model, mirrors left out
export const CAR_BOX={hl:2.05,hw:.96,cut:.36};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const wrap=a=>{a=(a+Math.PI)%(Math.PI*2);if(a<0)a+=Math.PI*2;return a-Math.PI;};
export const fwd=yaw=>[Math.sin(yaw),Math.cos(yaw)];
// screen-right of a camera looking along forward (three.js: forward x up)
export const right=yaw=>[-Math.cos(yaw),Math.sin(yaw)];
// the four corners and the nose of the car's footprint (a little inside the body, so a kerb-side lamp post doesn't stop it)
export function footprint(x,z,yaw,c=CAR){const [fx,fz]=fwd(yaw),[rx,rz]=right(yaw),h=c.hitLen/2,w=c.hitWid/2;
  // the corners first (rounded off like a real bumper), then every ~70 cm round the sides: a lamp post can't slip in between
  const o=[],at=(a,b)=>o.push([x+fx*a+rx*b,z+fz*a+rz*b]),k=.22;at(h-k,w);at(h-k,-w);at(k-h,w);at(k-h,-w);at(h,0);at(0,0);at(-h,0);at(h,w-k);at(h,k-w);at(-h,w-k);at(-h,k-w);
  for(const a of [-.55,-.2,.2,.55])for(const s of [-1,1])at(h*a,s*w);return o;}
export const blockedAt=(x,z,yaw,free,c=CAR)=>{let n=0;for(const [a,b] of footprint(x,z,yaw,c))if(!free(a,b))n++;return n;};
export const fits=(x,z,yaw,free,c=CAR)=>footprint(x,z,yaw,c).every(([a,b])=>free(a,b));
const STRIDE=2.5;   // metres: well under a car's own length
// One step. inp = {throttle: -1..1 (gas / brake-then-reverse), steer: -1..1 (+1 = right), hand: hand brake}. Returns what happened this step.
export function stepCar(car,inp,dt,free,c=CAR){dt=Math.min(dt,.1);
  // real top speeds (249 mph is 11 m in a tenth of a second): a long stride is taken in short ones, so nothing is ever jumped over
  {const n=Math.ceil(Math.abs(car.v)*dt/STRIDE);if(n>1){let r;for(let i=0;i<n;i++){r=stepCar(car,inp,dt/n,free,c);if(r.hit)break;}return r;}}
  const th=clamp(+inp.throttle||0,-1,1),st=clamp(+inp.steer||0,-1,1);
  if(th>0)car.v+=(car.v<0?c.brake:c.acc)*th*dt;
  else if(th<0)car.v+=(car.v>0?-c.brake:-c.acc*.7)*-th*dt;
  else{const d=(c.roll+Math.abs(car.v)*c.drag*.05)*dt;car.v=Math.abs(car.v)<=d?0:car.v-Math.sign(car.v)*d;}
  // the hand brake: the back wheels lock, it stops hard and the tail comes round
  if(inp.hand){const d=11*dt;car.v=Math.abs(car.v)<=d?0:car.v-Math.sign(car.v)*d;}
  car.v=clamp(car.v,-c.maxR,c.maxF);
  // steering bites with speed (a parked car can't spin on the spot) and reverses when backing up, like a real one
  // (turnF: past that speed the wheel gives as much sideways pull as at turnF, no more, so a very fast car runs wide instead of snapping round)
  const f=Math.abs(car.v)/(c.turnF||c.maxF),bite=clamp(car.v/5,-1,1)*(f<=1?1-f*.45:.55/f);
  const yaw=wrap(car.yaw-st*c.steer*(inp.hand?1.5:1)*bite*dt);
  const [fx,fz]=fwd(yaw),nx=car.x+fx*car.v*dt,nz=car.z+fz*car.v*dt;
  if(fits(nx,nz,yaw,free,c)){car.x=nx;car.z=nz;car.yaw=yaw;return {hit:false};}
  // already touching something (parked tight, pushed against a wall): any way that doesn't dig in deeper is open, so it is never stuck
  {const now=blockedAt(car.x,car.z,car.yaw,free,c);if(now&&blockedAt(nx,nz,yaw,free,c)<=now){car.x=nx;car.z=nz;car.yaw=yaw;car.v=clamp(car.v,-3,3);return {hit:false};}}
  // blocked: try turning on the spot of the step (scraping along a wall), else stop with a small bounce
  if(fits(car.x,car.z,yaw,free,c))car.yaw=yaw;
  const speed=Math.abs(car.v),hard=speed>8,back=car.v<0;car.v=-car.v*.2;return {hit:true,hard,speed,back};}
// Autopilot (a tap on the ground while driving): follow a walk-grid path by steering at a point a few metres ahead.
export function pursue(car,path,c=CAR){
  while(path.length>1&&Math.hypot(path[0][0]-car.x,path[0][1]-car.z)<4)path.shift();
  if(!path.length)return {throttle:0,steer:0,done:true};
  const last=path[path.length-1],left=Math.hypot(last[0]-car.x,last[1]-car.z);
  if(path.length===1&&left<3)return {throttle:car.v>.5?-1:0,steer:0,done:Math.abs(car.v)<.6};
  // look ahead along the path ~7 m
  let ax=path[0][0],az=path[0][1];{let acc=Math.hypot(ax-car.x,az-car.z);for(let i=1;i<path.length&&acc<7;i++){acc+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);ax=path[i][0];az=path[i][1];}}
  const want=Math.atan2(ax-car.x,az-car.z),err=wrap(want-car.yaw);
  // a target behind: back up and swing round
  if(Math.abs(err)>2.2)return {throttle:-.6,steer:err>0?1:-1,done:false};
  const steer=clamp(-err*2.2,-1,1),slow=Math.abs(err)>.6?6:left<15?5:14;
  return {throttle:car.v<slow?1:car.v>slow+2?-.6:0,steer,done:false};}
// Where he steps out: beside the driver's door if it is free, else the nearest free point around the car.
export function exitSpot(car,free){const [fx,fz]=fwd(car.yaw),[rx,rz]=right(car.yaw);
  for(const [a,b] of [[-1.9,0],[1.9,0],[-1.9,1.5],[1.9,1.5],[0,3.2],[0,-3.2],[-3,0],[3,0]]){const x=car.x+rx*a+fx*b,z=car.z+rz*a+fz*b;if(free(x,z))return [x,z];}
  return [car.x,car.z];}
// A place to put the car down next to him: in the walk grid, its whole footprint free, facing along the road if it can.
// ok(x, z): an extra test the spot must pass (drive.js: never a driving lane)
export function parkSpot(x,z,yaw,free,c=CAR,ok=null){for(let r=2;r<=24;r+=1.5)for(let k=0;k<16;k++){const a=k/16*Math.PI*2,px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;
    if(ok&&!ok(px,pz))continue;for(const y of [yaw,yaw+Math.PI/2,yaw-Math.PI/2,yaw+Math.PI])if(fits(px,pz,y,free,c))return {x:px,z:pz,yaw:wrap(y)};}
  return null;}

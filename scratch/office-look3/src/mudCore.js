// What the ground does to a car (owner, 2026-12-27, car plan part 5), numbers only: how fast it may go there, how it pulls, when it bogs down, how much mud it picks up and
// loses. drive.js asks every frame; test-mud.mjs checks it. grade: 0 a street car, 1 an SUV or a trail bike, 2 the lifted truck.
const cl=(v,a,b)=>v<a?a:v>b?b:v;
export const GRADE={h_crawler:2,h_quad:2,h_homestead:1,h_homestead66:1,h_bastion:1,h_nomad:1,h_ridgeline:1,h_moto:1.6,h_tundra:1.4,h_granite:1};
export const gradeOf=id=>GRADE[id]||0;
// top: metres a second there; pull: of its own power; drag: metres a second lost each second
export function hold(u,grade){if(!u)return null;const g=grade/2;switch(u.k){
  case 'mud':return {top:cl(2.4+3.4*g-u.deep*2*(1-g),1.3,6),pull:.45+.5*g,drag:(.8+u.deep*2)*(1.1-.8*g),slip:.55-.35*g};
  case 'water':return {top:u.deep>.12?3.6+2*g:9,pull:.7+.25*g,drag:1.4,slip:.2};
  case 'rock':return {top:1.4+1.9*g,pull:.6+.4*g,drag:.8,slip:.1};
  case 'log':return {top:2+1.8*g,pull:.7+.3*g,drag:.6,slip:.1};
  case 'dirt':return {top:8.5+3.5*g,pull:.9,drag:.3,slip:.14-.08*g};
  case 'grass':return {top:9+5*g,pull:.8,drag:.6,slip:.18-.1*g};
  default:return {top:16,pull:1,drag:.1,slip:.05};}}
// a street car that stops in the deep part sinks: bog 0..1, at 1 it is stuck. Rocking it (drive then reverse) or a push works it free; the truck never sinks
export function bogStep(b,u,grade,v,th,dt){b=b||{k:0,dir:0,rock:0};const deep=u&&u.k==='mud'&&u.deep>.3&&grade<1.3;if(!deep){b.k=Math.max(0,b.k-dt*1.5);b.rock=0;b.out=false;return b;}
  if(b.out)return b;   // rocked loose: it keeps its ruts till it is out of the deep of it
  if(th&&Math.abs(v)<1.6)b.k=Math.min(1,b.k+dt*.34*(1.3-grade));else if(Math.abs(v)>2.4)b.k=Math.max(0,b.k-dt*.4);const d=Math.sign(th);if(d&&d!==b.dir){b.dir=d;if(b.k>.5){b.rock++;b.k=Math.max(0,b.k-.17);if(b.rock>=5){b.k=0;b.rock=0;b.out=true;}}}return b;}
// mud on the paint, 0..1
export function coat(m,u,v,dt,wash=false){m=m||0;const s=Math.min(1,Math.abs(v)/5);if(wash)return Math.max(0,m-dt*.22);if(!u)return m;if(u.k==='mud')return Math.min(1,m+dt*(.05+.30*s)*(.5+u.deep));if(u.k==='water'&&u.deep>.1)return m>.45?Math.max(.45,m-dt*.1*s):m;if(u.k==='dirt')return m<.3?Math.min(.3,m+dt*.012*s):m;return m;}
// the hill: what gravity takes along the way it points (slope = rise over run)
export const pullBack=slope=>-9.81*slope/Math.hypot(1,slope)*.42;

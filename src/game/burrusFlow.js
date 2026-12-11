// Mr. Burrus as a character (Mr. Burrus, 2026-12-11): he walks the city, talks to people he passes, takes the elevator up to
// the office, talks to the team, leaves and goes home. "For passing the time while he waits on something." This is the
// state machine for that loop; the screens (Empire City, the office) only draw it and call `go`.
export const STATES=['home','street','elevatorUp','office','elevatorDown'];
const NEXT={
  home:['street'],                       // leave the box
  street:['home','elevatorUp','street'], // walk back home, or into the tower and up
  elevatorUp:['office'],
  office:['elevatorDown','office'],      // talk to the team, then leave
  elevatorDown:['street'],
};
export const create=(at='home')=>({at,from:null,talked:[],walks:0,rides:0});
export function can(state,to){return!!(NEXT[state.at]&&NEXT[state.at].includes(to));}
export function go(state,to){
  if(!can(state,to))return{...state,error:`cannot go from ${state.at} to ${to}`};
  const s={...state,from:state.at,at:to,error:undefined};
  if(to==='elevatorUp'||to==='elevatorDown')s.rides=state.rides+1;
  if(to==='street'&&state.at==='home')s.walks=state.walks+1;
  return s;
}
// the one-line route for the whole loop, used by the walkthrough and the test
export const LOOP=['street','elevatorUp','office','elevatorDown','street','home'];
export function run(path,start=create('home')){let s=start;for(const to of path){s=go(s,to);if(s.error)return s;}return s;}
// passers-by: within `r` of him they can be talked to. Returns the nearest, or null.
export function nearestTalker(me,people,r=3){
  let best=null,bd=r;for(const p of people||[]){const d=Math.hypot(p.x-me.x,p.z-me.z);if(d<bd){bd=d;best=p;}}return best;
}
export function talk(state,personId){return{...state,talked:state.talked.includes(personId)?state.talked:[...state.talked,personId]};}

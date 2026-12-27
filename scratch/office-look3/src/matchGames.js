// The rules of what he can try on the field himself, in numbers (tested by test-match.mjs): how a kick flies and whether it is good, whether a pass is caught, how fast tapping feet go.
const YD=.9144,G=9.81;
const UP=.72,BAR=3.05+.2,vmin=D=>Math.sqrt(G*D*D/(2*Math.cos(UP)**2*(D*Math.tan(UP)-BAR)));   // the slowest kick that still clears the bar from D metres
export const KICK={max:62,aim:y=>.21-y*.0019,speed:y=>1.9+y/34,need:y=>Math.min(.96,Math.max(.08,(vmin(y*YD)-13)/15.5)),
  // aim and leg are where he stopped the two lines, 0..1; the ball starts flat on the ground, y yards out (ten of them the end zone)
  kick(aim,leg,y){const side=Math.atan((aim-.5)/KICK.aim(y)*2.6/(y*YD)),v=13+leg*15.5,vx=v*Math.cos(UP),vy=v*Math.sin(UP);return {vx,vy,side,T:Math.min(4.2,2*vy/G+.02)};}};
export const flight=(f,t)=>{const d=f.vx*t,y=f.vy*t-G*t*t/2;return [d,y,d*Math.tan(f.side)];};
// the posts stand at the back of the end zone; `y` is counted to them. Between them (5.64 m) and over the bar (3.05 m)
export function through(f,y){const D=y*YD,t=D/f.vx;if(t>f.T+.05)return false;const [,h,s]=flight(f,t);return h>3.05+.12&&Math.abs(s)<2.82-.1;}
export const passHit=(f,[x,z])=>Math.hypot(f.x-x,f.z-z)<2.1;
// each good step pushes him on; a slow one or the same foot twice does not. 9.6 m/s is a very fast man
export const DASH={push:(v,gap)=>Math.min(9.6,v+(gap<.09?.25:gap<.34?1.15*(1-v/10.4)+.12:.5)),drag:(v,dt)=>Math.max(0,v-(.55+v*.16)*dt)};
export const dashTime=t=>Math.max(4.2,t);

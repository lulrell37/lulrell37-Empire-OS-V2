// What citySound.js and carRadio.js need to know each frame, read off the game: where he stands, what is under his feet, who and what is near. main.js calls tick() once a frame; it looks
// round four times a second and only counts his steps in between.
import {CitySound,SOUND_OPEN} from './citySound.js';import {CarRadio,RADIO_OPEN} from './carRadio.js';import {shoreZ} from './oceanSim.js';import {EB} from './beachPlan.js';import {onRoad} from './roads.js';import {inTrail,under} from './trailPlan.js';
const GREEN={suburbs:1,empirewood:1,chapel:1,lakeside:1,fort:1,gotham:1,marches:1,savage:1};
export class SoundHere{
  // h: {P, area(), sky, cars(), folk(), drive(), riding(), cam, net, month(), quiet(), floorY(), toast, talking()}
  constructor(h){this.h=h;this.city=new CitySound();this.radio=RADIO_OPEN?new CarRadio({toast:h.toast}):null;this.t=0;this.x=h.P.x;this.z=h.P.z;this.s=null;}
  ground(){const {P,net}=this.h,a=this.h.area();if(P.mode!=='city')return 'indoor';if(a==='beach'&&P.z>EB.walk.z1)return P.z>shoreZ(P.x)-4?'wet':'sand';if(a==='trail'&&inTrail(P.x,P.z)){const u=under(P.x,P.z);return u&&/mud|water|ford/.test(u.k||'')?'wet':'gravel';}if(onRoad(net,P.x,P.z))return 'stone';return GREEN[a]?'grass':'stone';}
  look(){const h=this.h,{P,sky}=h,w=sky.wxNow,near=[];for(const c of h.cars()||[]){const d=Math.hypot(c.x-P.x,c.z-P.z);if(d<45)near.push([d,c.v||0]);}let folk=0;for(const p of h.folk()||[])if(Math.abs(p.x-P.x)<25&&Math.abs(p.z-P.z)<25)folk++;
    const a=h.area();this.s={area:a,hour:sky.hour,night:sky.s?sky.s.night:0,rain:w.rain||0,snow:w.snow||0,wind:w.wind??(6+(w.storm||0)*22),cars:near,folk,sea:a==='beach'?Math.max(0,shoreZ(P.x)-P.z):null,inside:P.mode!=='city',below:P.mode==='cave'||P.mode==='lab',month:h.month(),high:Math.max(0,h.cam.position.y-h.floorY()),ground:this.ground()};}
  tick(dt){const h=this.h,{P}=h,d=h.drive();if(SOUND_OPEN){this.t-=dt;if(this.t<=0||!this.s){this.t=.25;this.look();}const st=Math.hypot(P.x-this.x,P.z-this.z),foot=P.moving&&!d.driving&&!h.riding()&&P.swimY==null&&!P.fly;this.city.tick(dt,{...this.s,step:foot?st:0,fast:st/Math.max(dt,.001)>5.2,flash:h.sky.flash||0,quiet:h.quiet()});}
    this.x=P.x;this.z=P.z;
    // the radio: in the car all of it; the first metres outside, its bass through the doors
    if(this.radio){const c=d.car,on=d.driving&&d.ctl&&d.ctl.engine;let k=0,open=1;if(on)k=1;else if(c&&d.ctl&&d.ctl.engine&&P.mode==='city'){k=Math.max(0,1-Math.hypot(c.x-P.x,c.z-P.z)/16)*.7;open=d.ctl.doors?.8:0;}this.radio.tick(k,open,h.talking());}}
}

// The line outside the clubs after dark (owner, 2026-12-25: "insidesa and outsides need to be al out"): people waiting behind the rope, a few talking on the
// pavement, somebody big on the door. Only up while he is out on the street near one that is open; the same light bodies as the crowd inside (guests.js).
import {Guests} from './guests.js';import {venue,venueAt} from './venueSites.js';
const PI=Math.PI,E=PI/2;
// in the building's own metres: [x, z, yaw, what they do, which body]
const LINE={glow:{from:19.5,to:4,up:.105,at:[[3.3,14.05,-E,'stand'],[4.0,14.2,-E+.3,'stand'],[4.75,13.95,E-.4,'stand'],[5.6,14.1,-E,'stand'],[6.3,14.2,-E-.2,'stand'],[7.1,13.95,-E+.5,'stand'],[7.7,14.25,E,'stand'],[8.6,14.05,-E,'stand'],[-1.0,15.0,.25,'stand','m','door'],[-5.4,15.6,.9,'stand'],[-4.7,16.2,-2.3,'stand'],[-5.6,16.5,2.2,'stand'],[-10.3,15.2,.2,'stand'],[-9.6,15.5,-1.2,'stand'],[11.0,15.7,-.8,'stand']]},
  crown:{from:18.5,to:4,up:.105,at:[[-2.5,14.0,E,'stand'],[-3.3,14.2,E-.2,'stand'],[-4.0,13.95,E+.3,'stand'],[-4.9,14.15,E,'stand'],[-5.6,13.95,-E+.4,'stand'],[-6.5,14.2,E,'stand'],[1.0,15.2,-.2,'stand','m','door'],[6.6,15.3,-.7,'stand'],[7.4,15.9,-2.4,'stand'],[11.6,15.0,.3,'stand'],[-10.6,15.6,1.0,'stand'],[-9.8,16.1,-2.0,'stand']]}};
export class DoorLine{
  constructor(scene,anims,hour,shut=()=>false){this.shut=shut;this.scene=scene;this.anims=anims;this.hour=hour;this.up={};}
  update(dt,x,z,out){if(!this.anims)return;const h=this.hour();for(const [id,l] of Object.entries(LINE)){const v=venue(id),near=out&&(h>=l.from||h<l.to)&&!this.shut(id)&&Math.hypot(x-v.x,z-v.z)<(this.up[id]?95:80),q=this.up[id];
    if(near&&!q){this.up[id]=new Guests(this.scene,this.anims,l.at.map(([a,b,w,d,g,job])=>{const [X,Z]=venueAt(v,a,b);return {x:X,y:v.y+l.up,z:Z,yaw:w+v.yaw,do:d,g,job};}),id.length*7,id+'Line');}
    else if(!near&&q){q.close();delete this.up[id];}else if(q)q.tick(dt);}}
}

// Sparring with Batman on the mats in the cave (owner, 2026-12-24: "let me be able to spar batman too"). The bout is sparPlay.js's: a clean blow is a touch,
// nobody is hurt, first to the number has it. What differs: the cave, hands and boots with nothing in them, and a man who never says well done twice.
import * as THREE from 'three';
import {SparPlay} from './sparPlay.js';import {FOES,ALLIES} from './combatSim.js';import {W} from './gothamPlay.js';import {ownWear} from './ownFit.js';
FOES.batman={...ALLIES.batman,look:'bat',xp:0,crowns:[0,0]};
export const BAT_BOUTS={
  hands:{name:'🥊 On the mats, first to three',to:3,F:{speed:3.0,rest:[1,2],keep:null,see:60,moves:[['p1',4,0,1.9],['p2',4,0,1.9],['k1',2,.4,2.1]]},xp:60,like:3},
  all:{name:'🦇 Tell him not to hold back, first to five',to:5,wins:1,F:{speed:3.9,rest:[.35,1],keep:null,see:60,moves:[['p1',3,0,1.9],['p2',4,0,1.9],['p3',4,0,1.9],['k1',4,.4,2.1],['pdash',3,2.2,4.2]]},xp:160,like:6}};
const HIS=['“You looked at where you were going to hit me.”','“Hands up. Again.”','“You planned one move. Plan three.”','“You breathe in before you swing. Stop doing that.”','“That was slow, and I was being polite.”'],YOURS=['“Good.”','“Better. Who taught you that?”','“I left that open. You were supposed to miss it.”','“Again. The same way, if you can.”'];
export class BatSpar extends SparPlay{
  // h, as sparPlay.js, and: cave() (places.places.cave), actor() (him, standing at the computer), group (gCave), LY
  get ring(){const m=this.h.cave().mats;return {x:m.x,z:m.z,r:3.1};}
  get bouts(){return BAT_BOUTS;}
  get foe(){return {id:'batman',name:'Batman',his:HIS,yours:YOURS,salute:['The mats','Hands and boots. The first clean blow is a touch'],enough:'“We are done when you say so. Out there it will not work like that.”',stop:'Step off the mats',hp:90};}
  get gap(){return 1.7;}
  get shoulder(){return .62;}   // bare hands are close work: look past him, not through him
  get area(){return 'cave';}
  get wardrobe(){return W;}
  gy(){return this.h.LY;}
  hard(x,z){return !this.h.cave().nav.at(x,z);}
  put(){super.put();this.h.P.mode='cave';}
  hands(){return 'brawl';}
  dress(){const r=this.h.rec();return r.own?ownWear(r,{bare:1}):{look:'suit',parts:['glove']};}
  // his body hangs with the cave's own people, so the cave's lamps fall on it
  body(k){const a=super.body(k);if(!this.cage){this.cage=new THREE.Group();this.cage.position.y=-this.h.LY;this.cage.name='spar-cave';this.h.group.add(this.cage);}if(a.fig.parent!==this.cage)this.cage.add(a.fig);return a;}
  async begin(kind){const a=this.h.actor(),c=this.h.cam;if(!this.on)this.far=c.dist;await super.begin(kind);c.dist=10.5;c.zd=null;if(a)a.fig.visible=false;}
  update(dt){const a=this.h.actor();if(this.on&&a)a.fig.visible=false;return super.update(dt);}
  end(){super.end();if(this.far){this.h.cam.dist=this.far;this.far=0;}const a=this.h.actor();if(a)a.fig.visible=true;}
}

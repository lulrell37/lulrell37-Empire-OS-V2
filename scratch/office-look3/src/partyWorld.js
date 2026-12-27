// A party in his own house (occasions.js has the rules): the people he asked, in the rooms, while it is on; tap one and he is the host.
// The bodies are the clubs' light guests (guests.js). Nobody who works for him is drawn here: they have bodies of their own.
import {Guests} from './guests.js';import {PARTY} from './occasions.js';
export const HOST={dance:['💃 Get them dancing','dance',4.5,{fun:16,social:8},'The whole room is moving.'],drink:['🥂 Pour a round','offer',1.6,{fun:7,social:9},'Glasses up.'],music:['🎵 Change the music','use',1.6,{fun:9},'Better. Somebody turns it up.'],talk:['💬 Work the room','offer',2,{social:14},'You get round everybody.'],joke:['😂 Tell a story','cheer',2.4,{fun:9,social:9},'They are holding on to each other laughing.'],eat:['🍽 Bring out more food','use',1.8,{hunger:18,fun:4},'It does not last long.'],grill:['🔥 Man the grill','use',4,{fun:10,hunger:20},'Ribs off, corn on.'],cards:['🃏 Deal a hand','sitground',4,{fun:15,social:8},'You lose that one. Next hand.'],cake:['🎂 Bring in the cake','offer',3,{fun:22,social:12,hunger:12},'The lights go down, everybody sings.'],gift:['🎁 Open a present','use',2,{fun:12},'You did not expect that.'],cook:['👨‍🍳 Serve the main','use',3,{hunger:30,fun:8},'Nobody says a word for five minutes.'],toast:['🥂 Make a toast','cheer',3,{social:18,fun:8},'“To this house, and everybody in it.”'],swim:['🏊 Everybody in','cheer',2.4,{fun:20,energy:-4},'The floor will never be dry again.']};
const DOES={house:['dance','dance','stand'],cookout:['stand','stand','dance'],birthday:['stand','dance'],dinner:['stand'],pool:['stand','dance','stand'],game:['stand']};
// standing places in the rooms round the door, over an arm's length apart, never in a doorway he needs: [x, z, yaw, group]
export function spotsFor(nav,at,n,R=Math.random){const out=[],[X,Z]=at,far=(x,z,d)=>out.every(q=>Math.hypot(q[0]-x,q[1]-z)>d);let tries=0;
  while(out.length<n&&tries++<900){const r=1.8+Math.sqrt(R())*(5+tries/130),a=R()*Math.PI*2,x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r;if(!nav.at(x,z)||!nav.at(x+.35,z)||!nav.at(x-.35,z)||!nav.at(x,z+.35)||!nav.at(x,z-.35)||!far(x,z,2.6))continue;const p=nav.path&&nav.path(X,Z,x,z);if(nav.path&&(!p||p.length>14))continue;
    const k=2+Math.floor(R()*3);for(let i=0;i<k&&out.length<n;i++){const b=i/k*Math.PI*2+a,px=x+Math.cos(b)*.62,pz=z+Math.sin(b)*.62;if(nav.at(px,pz)&&far(px,pz,.62))out.push([px,pz,Math.atan2(x-px,z-pz),tries]);}}return out;}
export class PartyWorld{
  // h: {anims, homes, P, sim, status, act, fill, names(id), sound}
  constructor(h){this.h=h;this.g=null;this.n=-1;this.wait=0;}
  get occ(){return this.h.sim.occ;}
  get party(){const p=this.occ&&this.occ.s.party;return p&&p.state==='on'?p:null;}
  get here(){const p=this.party,P=this.h.P;return !!p&&P.mode==='home'&&P.home===p.home;}
  close(){if(this.g){this.g.close();this.g=null;}this.list=[];this.n=-1;}
  tick(dt){if(!this.here){if(this.g)this.close();return;}const H=this.h.homes[this.h.P.home],F=H&&H.floors&&H.floors[0];if(!F||!F.nav)return;
    if((this.wait-=dt)<=0){this.wait=2;const ids=this.occ.present();if(ids.length!==this.n)this.fill(H,F,ids);}
    if(this.g){this.g.up=(H.viewFloor??H.floor??0)===0;this.g.tick(dt);}}
  fill(H,F,ids){const p=this.party;if(!this.at||this.of!==p.start){this.of=p.start;const s=H.spawn||{x:this.h.P.x,z:this.h.P.z};this.at=spotsFor(F.nav,[s.x,s.z],PARTY[p.kind].max);}
    if(this.g)this.g.close();this.n=ids.length;const D=DOES[p.kind]||['stand'];this.list=ids.slice(0,this.at.length).map((id,i)=>{const [x,z,yaw,k]=this.at[p.yes.indexOf(id)%this.at.length],w=this.h.names(id);return{id,name:w.name,x,y:F.y,z,yaw,g:w.gender==='female'||w.gender==='f'?'f':'m',do:D[k%D.length]};});
    this.g=this.list.length?new Guests(H.group||this.h.scene,this.h.anims,this.list,Math.floor(p.start/1000)%9973):null;}
  pickables(){return this.here&&this.g&&this.g.up?this.list.map(q=>({k:'guest',p:q,x:q.x,z:q.z,y:q.y,r:.42,h:1.8})):[];}
  menu(){const L=this.occ.todo().map(t=>({key:t.k,label:(HOST[t.k]||['✨ '+t.k])[0],hint:t.done?'done':'',dim:t.done}));return [...L,{key:'end',label:'👋 Call it a night'}];}
  tell(k,who){if(k==='end'){const r=this.occ.end();this.close();return this.h.status(r.text,3600);}const A=HOST[k];if(!A||!this.party)return;const v=this.occ.did(k);this.h.act(A[1],A[2]);this.h.fill(v?A[3]:{fun:3},v?'laugh':null);this.h.status(v?A[4]:'They have had enough of that one.',2600);return v;}
}

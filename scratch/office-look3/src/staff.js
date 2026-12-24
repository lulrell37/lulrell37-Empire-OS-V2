// The people who work inside the public buildings (venuePlans.js), behind their desks and bars. x, z are the plan's own metres; use = the thing they answer for,
// so tapping them is the same as tapping it. Only the building he is in has them, and only when the clock says they are at work (h: [from, to]).
import * as THREE from 'three';import {reachTo} from './contact.js';import {play,current} from './anim.js';
const PI=Math.PI,H=PI/2,wrap=a=>((a+PI)%(2*PI)+2*PI)%(2*PI)-PI,V=(x,y,z)=>new THREE.Vector3(x,y,z);
const OD='#565f3f';
export const STAFF={
  flamingo:[{id:'desk',name:'Mr. Alvaro, the front desk',g:'m',skin:'#c98f62',hair:'#1a120d',top:'#f3e9d8',low:'#2a2326',x:1.6,z:-2.35,yaw:0,use:'fldesk',top_y:1.09,lean:.62},{id:'bar',name:'Simone, the Pink Room',g:'f',skin:'#5a3a26',hair:'#0f0a08',top:'#1c1a20',low:'#1c1a20',x:12.75,z:1.4,yaw:-H,use:'flbar',top_y:1.11,lean:.6},{id:'maid',name:'Teresa, the breakfast room',g:'f',skin:'#d9a273',hair:'#4a2a18',top:'#cfe3d8',low:'#4a5a55',x:-9.5,z:-2.4,yaw:0,use:'flbuffet',h:[6,16]},
    {id:'g1',name:'A guest',g:'f',skin:'#f1c8a0',hair:'#b9854a',top:'#ff9a76',low:'#f3efe4',x:4.9,z:6.4,yaw:-2.1},{id:'g2',name:'A guest',g:'m',skin:'#8a5a3a',hair:'#17110c',top:'#7fc6bd',low:'#e9dfc9',x:3.9,z:6.9,yaw:2.2},{id:'g3',name:'A regular',g:'m',skin:'#e0ac7d',hair:'#8d8a84',top:'#e8e2d2',low:'#3a3f4a',x:10.95,z:3.4,yaw:H,h:[15,3]}],
  forthq:[{id:'duty',name:'The duty sergeant',g:'m',skin:'#8a5a3a',hair:'#0f0b09',top:OD,low:OD,use:'ftdesk'},{id:'radio',name:'The radio operator',g:'f',skin:'#e0ac7d',hair:'#3a2616',top:OD,low:OD,use:'ftradio',side:1}],
  fortmess:[{id:'cook',name:'The mess cook',g:'m',skin:'#5a3a26',hair:'#0d0a08',top:'#e8e8e4',low:OD,use:'ftmess',h:[5,20]}],fortarmoury:[{id:'arm',name:'The armorer',g:'f',skin:'#b57a52',hair:'#1c120c',top:OD,low:OD,use:'ftissue'}]};
export class Staff{
  constructor(h){this.h=h;this.of={};this.t=0;this.id=null;}
  // where someone with a desk but no spot of their own stands: across it from where he stands to be served
  place(p,u){if(p.x!=null||!u)return p;const dx=u.x-u.go[0],dz=u.z-u.go[1],n=Math.hypot(dx,dz)||1,b=u.box,d=(Math.abs(dx)>Math.abs(dz)?(b[3]-b[0])/2:(b[5]-b[2])/2)+.42,sd=(p.side||0)*.8;return {...p,x:u.x+dx/n*d-dz/n*sd,z:u.z+dz/n*d+dx/n*sd,yaw:Math.atan2(-dx,-dz)};}
  raise(id){if(this.of[id])return this.of[id];const L=[],h=this.h,v=h.open();for(const t of STAFF[id]||[]){const u=v.plan.floors.flatMap(f=>f.uses).find(q=>q.use===t.use),p=this.place(t,u);if(p.x==null)continue;const fig=h.makeFigure({shirt:p.top,pants:p.low,skin:p.skin,hair:p.hair,label:p.name});fig.userData.noMerge=true;h.scene.add(fig);if(fig.userData.label)fig.userData.label.visible=false;
      const m=p.g==='m';h.rig(fig,`staff-${id}-${p.id}`,{gender:p.g,skin:p.skin,hair:p.hair,body:{height:m?1.01:.97},clothes:m?{clothes_elvs_male_logo_tshirt1:{color:p.top},clothes_punkduck_male_classic_jeans:{color:p.low},clothes_punkduck_tennis_shoes:{color:'#1b1816'}}:{clothes_punkduck_lace_up_blouse:{color:p.top},clothes_punkduck_female_tight_jeans:{color:p.low},clothes_toigo_flats:{color:'#1b1816'}}});L.push({...p,fig,u,yaw0:p.yaw||0});}return this.of[id]=L;}
  on(p){if(!p.h)return true;const t=this.h.hour(),[a,b]=p.h;return a<b?t>=a&&t<b:t>=a||t<b;}
  spots(){const v=this.h.open();if(!v||!this.of[v.id])return [];return this.of[v.id].filter(p=>p.u&&p.fig.visible).map(p=>{const u=v.uses.find(q=>q.use===p.u.use),x=v.home.ox+p.x,z=v.home.oz+p.z;return {...u,name:p.name,box:[x-.35,.2,z-.35,x+.35,1.85,z+.35]};});}
  after(dt){this.t+=dt;const v=this.h.open(),id=v&&STAFF[v.id]?v.id:null;if(this.id&&this.id!==id)for(const p of this.of[this.id]||[])p.fig.visible=false;this.id=id;if(!id)return;const P=this.h.P,home=v.home;for(const p of this.raise(id)){const f=p.fig;f.visible=this.on(p)&&(P.floor||0)===0;if(!f.visible)continue;const x=home.ox+p.x,z=home.oz+p.z,y=home.floors[0].y||0,d=Math.hypot(P.x-x,P.z-z),near=d<3.4,want=near?Math.atan2(P.x-x,P.z-z):p.yaw0+Math.sin(this.t*.21+p.x)*.22;
      f.rotation.y+=wrap((Math.abs(wrap(want-p.yaw0))>1.5?p.yaw0:want)-f.rotation.y)*(1-Math.exp(-dt*3));f.position.set(x,y,z);f.userData.setPose({moving:false},dt);
      if(p.top_y&&!current(f)&&!near){const q=f.rotation.y;for(const e of ['l','r']){const s=e==='l'?1:-1;reachTo(f,V(x+Math.sin(q)*p.lean*.62+Math.cos(q)*s*(.17+.05*Math.sin(this.t*.7+s)),y+p.top_y+.03,z+Math.cos(q)*p.lean*.62-Math.sin(q)*s*.17),1,e);}}
      if(near&&!p.met){p.met=true;play(f,'nod',1.2);}if(d>7)p.met=false;}}
}

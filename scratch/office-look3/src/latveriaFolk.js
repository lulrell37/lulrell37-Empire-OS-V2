// The people of Latveria (owner, 2026-12-24: "villages of latveria is fine. just add them nothing extra"): townsfolk in the bodies the rest of the game wears, keeping
// the stalls, standing about, walking the streets from place to place. When Doom goes by they stop, turn to him and bow; to nobody else. test-latveria-folk.mjs.
import {LATV_SHIFT} from './latvShift.js';import {bodyTurn} from './contact.js';import {play,current} from './anim.js';import {MARKET,WELLSQ,SQUARE} from './latveriaLand.js';
const PI=Math.PI,W=PI/2,E=-PI/2,hyp=Math.hypot,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),cl=(v,a,b)=>v<a?a:v>b?b:v,ease=t=>t*t*(3-2*t);
const L=(x,z)=>[x+LATV_SHIFT.dx,z+LATV_SHIFT.dz],behind=(x,z,yaw)=>[x-Math.sin(yaw)*1.25,z-Math.cos(yaw)*1.25,yaw];
const SEE=9,CLEAR=15,BOW=2.9;   // how near Doom must come, how far he must go before they bow again, how long a bow lasts
const MEN={deandre:['clothes_elvs_male_logo_tshirt1','clothes_punkduck_male_classic_jeans','clothes_punkduck_tennis_shoes'],dino:['clothes_elvs_crude_t-shirt_male','clothes_punkduck_male_classic_jeans','clothes_punkduck_running_shoes_01']};
const WOMEN={resident4:['clothes_janexx_old_female_sweater','clothes_toigo_wool_pants'],resident1:['clothes_elvs_simple_fashion_dress_1','clothes_toigo_flats'],elisa:['clothes_punkduck_lace_up_blouse','clothes_punkduck_female_tight_jeans','clothes_toigo_flats']};
// at: he stands there (x, z, the way he faces). go: he walks from one to the next, and rests a little at each. Local numbers of latveriaLand.js. hi: what he says if spoken to
export const FOLK=[
  {id:'ilse',g:'f',base:'resident4',skin:'#e8bf9a',hair:'#8c8c8c',wear:['#5b3a34','#3a332c'],at:behind(523,-57,W+.12),h:.95,hi:'“Fresh this morning, Mr. Burrus.”'},
  {id:'bram',g:'m',base:'deandre',skin:'#e2b48c',hair:'#4a2c18',wear:['#c9bda2','#3b3328','#2b2118'],at:behind(551.5,-55.4,E+.3),h:1.03,hi:'“Good day to you, sir.”'},
  {id:'mirela',g:'f',base:'elisa',skin:'#d9a57c',hair:'#2b1b10',wear:['#d8cdb6','#33402f','#2b2118'],at:behind(MARKET.x-4.6,MARKET.z-4.4,W-.04),h:.97,hi:'“Apples? They are from the east farm.”'},
  {id:'dorin',g:'m',base:'dino',skin:'#c68a62',hair:'#17110c',wear:['#5d6a4c','#2f2a24','#231b14'],at:behind(MARKET.x+4.6,MARKET.z+3.4,E),h:1,hi:'“Take your time, Mr. Burrus.”'},
  {id:'radu',g:'m',base:'deandre',skin:'#d9a57c',hair:'#6b4426',wear:['#8a7a5c','#33312e','#231b14'],at:behind(MARKET.x-4.6,MARKET.z+2.2,W),h:1.01,hi:'“Bread, cheese, sausage. All ours.”'},
  {id:'oana',g:'f',base:'resident4',skin:'#d9a57c',hair:'#4a2c18',wear:['#3f5a55','#3a332c'],at:behind(MARKET.x+4.6,MARKET.z-3.2,E),h:.96,hi:'“Good day, Mr. Burrus.”'},
  {id:'emil',g:'m',base:'dino',skin:'#c98f68',hair:'#2b1b10',wear:['#7c3f30','#2f2a24','#231b14'],at:behind(SQUARE.x+30,SQUARE.z-27,.1),h:.99,hi:'“Picked before sunrise, sir.”'},
  {id:'vera',g:'f',base:'resident1',skin:'#cf9d78',hair:'#7a2f1c',wear:['#4a5b45','#2b2118'],at:[553.2,59.2,1.1],talk:1,h:.98,hi:'“Good day.”'},
  {id:'jost',g:'m',base:'deandre',skin:'#d9a57c',hair:'#8c5a2b',wear:['#6a4a34','#2f3138','#231b14'],at:[554.5,59.8,1.1+PI],talk:1,h:1.02,hi:'“Good day, sir.”'},
  {id:'tomas',g:'m',base:'dino',skin:'#e6c0a0',hair:'#8c8c8c',wear:['#4b4a44','#3a332c','#1f1812'],at:[WELLSQ.x+2.6,WELLSQ.z+1.2,E-.4],h:.98,hi:'“The well is good water. Help yourself.”'},
  {id:'katya',g:'f',base:'elisa',skin:'#dfae86',hair:'#6b4426',wear:['#8a4b3a','#3a332c','#2b2118'],go:[[538,-52],[540,-14],[540,30],[526,58],[540,30],[540,-14]],v:1.3,h:.96,hi:'“Good morning, Mr. Burrus.”'},
  {id:'stefan',g:'m',base:'deandre',skin:'#c98f68',hair:'#2b1b10',wear:['#3f4f5a','#3b3328','#231b14'],go:[[548,-74],[528,-79],[529,-52],[548,-52]],v:1.35,h:1.01,hi:'“Sir.”'},
  {id:'ana',g:'f',base:'resident4',skin:'#d9a57c',hair:'#4a2c18',wear:['#c2a24d','#4a3a2a'],go:[[SQUARE.x-34,SQUARE.z-16],[SQUARE.x+34,SQUARE.z-14],[SQUARE.x+30,SQUARE.z+24],[SQUARE.x-32,SQUARE.z+22]],v:1.25,h:.97,hi:'“A fine day for it.”'},
  {id:'luka',g:'m',base:'dino',skin:'#b97f57',hair:'#17110c',wear:['#b7a98a','#4a3f30','#231b14'],go:[[540,128],[540,176],[568,179],[540,150]],v:1.4,h:1.04,hi:'“Mind the carts by the gate.”'},
  {id:'irina',g:'f',base:'resident1',skin:'#cf9d78',hair:'#b98a48',wear:['#6a3b45','#2b2118'],go:[[600,84],[660,84],[674,34],[632,40],[632,82]],v:1.25,h:.99,hi:'“Good day, sir.”'},
  {id:'pavel',g:'m',base:'deandre',skin:'#dfae86',hair:'#6b4426',wear:['#7a6a4c','#33312e','#231b14'],go:[[480,84],[448,84],[412,34],[448,20],[449,70]],v:1.3,h:.99,hi:'“Good health to you.”'},
];
export class LatveriaFolk{
  // h: {scene,P,makeFigure,rig(f,key,o),nav,ground(x,z),here(),doom() -> [{x,z}] every Doom that is out of doors now,status}
  constructor(h){this.h=h;this.list=[];this.t=0;}
  raise(){if(this.list.length)return;const h=this.h;FOLK.forEach((t,i)=>{const m=t.g==='m',names=(m?MEN:WOMEN)[t.base],clothes={};names.forEach((n,k)=>clothes[n]={color:t.wear[k]});
    const fig=h.makeFigure({shirt:t.wear[0],pants:t.wear[1]||t.wear[0],skin:t.skin,hair:t.hair});fig.userData.areaFixed='latveria';fig.userData.noMerge=true;fig.visible=false;h.scene.add(fig);if(fig.userData.label)fig.userData.label.visible=false;
    h.rig(fig,'lat-'+t.id,{gender:t.g,base:t.base,skin:t.skin,hair:t.hair,body:{height:t.h},clothes});
    const [x,z]=L(...(t.at||t.go[0])),q=t.go&&h.nav.nearest(x,z,6)||[x,z];fig.position.set(q[0],h.ground(...q),q[1]);fig.rotation.y=t.at?t.at[2]:0;
    this.list.push({...t,fig,x:q[0],z:q[1],yaw:t.at?t.at[2]:0,i:0,wait:1+i%4*1.7,path:null,bow:0,done:false,near:null,nod:0});});}
  // the Doom he can see, if any
  lord(p,D){let b=null,bd=p.done?CLEAR:SEE;for(const d of D){const r=hyp(d.x-p.x,d.z-p.z);if(r<bd){bd=r;b=d;}}return b;}
  walk(p,dt){const h=this.h;if(p.wait>0){p.wait-=dt;return false;}
    if(!p.path){p.i=(p.i+1)%p.go.length;const [x,z]=L(...p.go[p.i]);p.path=h.nav.path(p.x,p.z,x,z);if(!p.path||!p.path.length){p.path=null;p.wait=3;return false;}}
    while(p.path.length&&hyp(p.path[0][0]-p.x,p.path[0][1]-p.z)<.25)p.path.shift();if(!p.path.length){p.path=null;p.wait=2.5+(p.i*1.9+p.v*7)%5;return false;}
    const [x,z]=p.path[0],d=hyp(x-p.x,z-p.z),s=Math.min(d,p.v*dt);p.x+=(x-p.x)/d*s;p.z+=(z-p.z)/d*s;p.yaw=Math.atan2(x-p.x||1e-6,z-p.z);return true;}
  after(dt){const h=this.h,P=h.P;if(!h.here()){for(const p of this.list)p.fig.visible=false;return;}this.raise();this.t+=dt;const D=h.doom();
    for(const p of this.list){const f=p.fig,d=hyp(P.x-p.x,P.z-p.z),lord=this.lord(p,D);let mv=false,want=p.yaw;
      if(lord){if(!p.done){p.done=true;p.bow=BOW;}want=Math.atan2(lord.x-p.x,lord.z-p.z);}   // he stands until Doom has gone by, and watches him go
      else{if(p.bow<=0)p.done=false;
        if(p.nod>0){p.nod-=dt;want=Math.atan2(P.x-p.x,P.z-p.z);}else if(p.go&&p.bow<=0){mv=this.walk(p,dt);want=p.yaw;}}
      if(p.bow>0)p.bow-=dt;f.visible=d<120;if(!f.visible)continue;
      f.rotation.y+=wrap(want-f.rotation.y)*(1-Math.exp(-dt*7));f.position.set(p.x,h.ground(p.x,p.z),p.z);
      const near=d<45;if(!near&&(p.sk=(p.sk||0)+1)%3)continue;
      f.userData.setPose({moving:mv,speed:p.v||1.3,talk:!!p.talk&&!lord&&p.nod<=0&&Math.sin(this.t*.45+(p.g==='m'?PI:0))>0},near?dt:dt*3);
      if(p.bow>0){const k=ease(cl(Math.min((BOW-p.bow-.35)/.7,p.bow/.8),0,1));if(k>0)bodyTurn(f,.62*k,0,.30*k);}else if(p.nod>2.2)bodyTurn(f,0,0,.22*Math.sin((p.nod-2.2)/.8*PI));}}
  spots(){const P=this.h.P,out=[];for(const p of this.list){if(!p.fig.visible)continue;const a=p.at&&p.id!=='vera'&&p.id!=='jost'&&p.id!=='tomas'?p.yaw:Math.atan2(P.x-p.x,P.z-p.z),r=p.at&&a===p.yaw?2.7:1.4,q=[p.x+Math.sin(a)*r,p.z+Math.cos(a)*r];
    out.push({k:'latfolk',id:p.id,man:p,name:'Speak',x:p.x,z:p.z,r:3,go:this.h.nav.nearest(q[0],q[1],3)||q,box:[p.x-.4,p.fig.position.y,p.z-.4,p.x+.4,p.fig.position.y+1.9,p.z+.4]});}return out;}
  hello(it){const p=it.man,P=this.h.P;P.yaw=Math.atan2(p.x-P.x,p.z-P.z);p.nod=3;this.h.status(p.hi,2600);}
}

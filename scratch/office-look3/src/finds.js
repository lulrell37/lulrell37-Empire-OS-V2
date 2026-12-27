// Weapons to find (owner, 2026-12-26: "you should be able to find weapons around the map in random locations"). Every game day each part of the
// map hides a few, somewhere new: against a wall, behind a building, off the walked line, never on a road and always where he can walk to.
// What it can be depends on the part of town. None at the schools, the university, the chapel or the hospital's streets. Adults only.
import * as THREE from 'three';import {ITEMS,AMMO} from './bag.js';import {ARMS_GLB} from './armsCatalog.js';
const PI=Math.PI;
// how many a day, and what (the more often it is named, the more often it turns up)
// Two finds in three are guns, all seven kinds, and a part of town never hides the same one twice in a day until every kind is out (owner: "different guns should be able to be found")
const GUNS={street:['g_vesper','g_stagg','g_sheriff','g_porter','g_wasp','g_ranger'],rough:['g_wasp','g_vesper','g_ranger','g_porter','g_stagg','g_sheriff','g_longview'],quiet:['g_vesper','g_sheriff','g_porter'],wild:['g_longview','g_porter','g_sheriff','g_ranger'],base:['g_ranger','g_longview','g_wasp']},
  REST={street:['m_bat','m_crowbar','m_torch'],rough:['m_crowbar','m_bat','t_smoke','t_flash'],quiet:['m_bat','m_torch','m_crowbar'],wild:['m_torch','m_crowbar'],base:['t_flash','t_smoke','m_torch']};
export const WHERE={city:[6,'street'],trail:[2,'wild'],suburbs:[2,'quiet'],eastside:[7,'rough'],courts:[5,'rough'],alder:[3,'quiet'],press:[4,'street'],stadium:[4,'street'],port:[5,'rough'],gothcity:[6,'rough'],beach:[3,'quiet'],lakeside:[3,'wild'],fort:[2,'base'],westgate:[2,'street'],airport:[1,'street'],latveria:[2,'wild'],empirewood:[2,'quiet'],gotham:[2,'wild']};
export const rnd=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
// a spot: open ground with a wall close on one side and room to stand; far from the last ones
export function spotIn(nav,box,R,{taken=[],bad=()=>false,tries=900}={}){const [x0,z0,x1,z1]=box;for(let n=0;n<tries;n++){const x=x0+4+R()*(x1-x0-8),z=z0+4+R()*(z1-z0-8);if(!nav.at(x,z)||!nav.room(x,z,.45)||bad(x,z)||taken.some(t=>Math.hypot(t.x-x,t.z-z)<38))continue;
    let wall=null,open=0;for(let i=0;i<8;i++){const a=i*PI/4,c=Math.cos(a),s=Math.sin(a);if(!nav.free(x+c*1.5,z+s*1.5)&&!nav.free(x+c*2.6,z+s*2.6))wall=wall===null?a:wall;else open++;}
    if(wall===null||open<3)continue;
    // up to the wall
    let d=.3;while(d<1.5&&nav.free(x+Math.cos(wall)*(d+.35),z+Math.sin(wall)*(d+.35)))d+=.1;return {x:x+Math.cos(wall)*(d-.1),z:z+Math.sin(wall)*(d-.1),wall,go:[x,z]};}return null;}
export function dayOf(nav,id,box,day,opt={}){const w=WHERE[id];if(!w)return [];const R=rnd(hash(id+':'+day)),L=[],bag={},draw=T=>{const b=bag[T[0]+T.length]=bag[T[0]+T.length]||[];if(!b.length)b.push(...T);return b.splice(Math.floor(R()*b.length),1)[0];};for(let i=0;i<w[0];i++){const s=spotIn(nav,box,R,{...opt,taken:L}),it=draw(i%3===2?REST[w[1]]:GUNS[w[1]]),turn=R();if(s)L.push({...s,id:it,turn,key:id+':'+day+':'+i,rounds:R()});}return L;}
export class Finds{
  // h: {scene, P, nav, ground(x,z), area(), box(id), day(), state(), save(), bag(), who(), adult(), load(url), bad(x,z), status, toast, act(k,s), seen()}
  constructor(h){this.h=h;this.L=[];this.on='';this.t=0;this.g=new THREE.Group();this.g.name='finds';this.g.userData.areaShared=true;h.scene.add(this.g);}
  st(){const s=this.h.state();if(!s)return null;if(!s.finds||typeof s.finds!=='object')s.finds={day:0,got:[]};return s.finds;}
  clear(){for(const f of this.L)if(f.m)this.g.remove(f.m);this.L=[];}
  items(){return this.h.P.mode==='city'?this.L.filter(f=>f.m).map(f=>({k:'find',f,name:ITEMS[f.id].name,x:f.x,z:f.z,r:1.6,go:f.go,box:[f.x-.55,f.y-.05,f.z-.55,f.x+.55,f.y+.5,f.z+.55]})):[];}
  update(dt){this.t-=dt;if(this.t>0)return;this.t=.8;const h=this.h,s=this.st(),P=h.P;if(!s)return;if(P.mode!=='city'){this.g.visible=false;return;}this.g.visible=true;const day=h.day(),a=h.area(),on=a+':'+day;
    if(s.day!==day){s.day=day;s.got=[];}
    if(on!==this.on){this.clear();this.on=on;const b=h.box(a);if(b)this.L=dayOf(h.nav,a,b,day,{bad:h.bad}).filter(f=>!s.got.includes(f.key));}
    for(const f of this.L){const d=Math.hypot(f.x-P.x,f.z-P.z);if(d<70&&!f.m&&!f.wait)this.lay(f);else if(d>90&&f.m){this.g.remove(f.m);f.m=null;}}}
  // it lies there the way it was dropped: flat on its side
  lay(f){const C=ARMS_GLB[f.id];if(!C)return;f.wait=true;
    // walled in after all: drop it quietly
    if(f.ok===undefined){const p=this.h.nav.path(this.h.P.x,this.h.P.z,f.go[0],f.go[1]);f.ok=!!p;}if(!f.ok){this.L=this.L.filter(q=>q!==f);return;}
    this.h.load(C.url).then(g=>{f.wait=false;if(!this.L.includes(f))return;const m=(g.scene||g).clone(true),o=new THREE.Group();m.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;}});o.add(m);f.y=this.h.ground(f.x,f.z);
      if(/^[gm]_/.test(f.id))m.rotation.z=PI/2;
      m.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(m),c=b.getCenter(new THREE.Vector3());m.position.x-=c.x;m.position.z-=c.z;m.position.y-=b.min.y;
      o.position.set(f.x,f.y+.006,f.z);o.rotation.y=f.turn*PI*2;f.m=o;this.g.add(o);}).catch(e=>{f.wait=false;f.ok=false;console.warn('find failed',f.id,e&&e.message);});}
  // he bends down and has it: the thing itself, part of a magazine and a few loose rounds
  take(it){const h=this.h,f=it.f||it,d=ITEMS[f.id],B=h.bag(),me=h.who(),s=this.st();if(!this.L.includes(f))return false;if(!h.adult()){h.status('Leave that alone. Tell a grown-up.');return false;}
    const e={id:f.id};if(d.mag)e.clip=Math.max(1,Math.round(d.mag*(.25+.75*f.rounds)));const why=B.cant(me,e);if(why){h.status(why,3200);return false;}
    h.act('kneel',1.3);const r=B.give(me,e);if(!r.ok){h.status(r.text,3200);return false;}const n=d.ammo?B.addAmmo(me,d.ammo,Math.round(d.mag*(.3+f.rounds))):0;s.got.push(f.key);h.save();if(f.m)this.g.remove(f.m);this.L=this.L.filter(q=>q!==f);
    h.toast(d.mag?`${e.clip} in it${n?`, ${n} ${AMMO[d.ammo].name.toLowerCase()} beside it`:''}.`:'Somebody left it here.',4200,{title:'You found: '+d.name});if(d.mag&&h.seen)h.seen();return true;}
}

// Afterglow when it is open (plan glowIn.js): the sun wall behind the DJ, the ring's beams, the crowd, and what he can do there. Eighteen and over.
// h: what main.js owns (the same hook the Velvet Crown's nightAct.js uses).
import * as THREE from 'three';
import {GLOWIN} from './glowIn.js';import {Guests,seated} from './guests.js';
export const glowIsOpen=h=>h>=20||h<4;
const usd=n=>'$'+Math.round(n).toLocaleString('en-US'),SUN=[0xff9a2e,0xff4a26,0xff2b78,0x8a35ff,0x3a3cff];
const DRINKS=[['The Last Light, amber and orange peel',19],['Rose on the rocks',17],['Ginger and lime, no alcohol',9],['Water, tall',0]],BOTTLES=[['Champagne, with sparklers',420],['Tequila, the tall bottle',650],['The whole sunset, five bottles',2600]];
const SETS=['Something faster','Something slower','Harbor Lights Out','East Avenue'];
export class GlowAct{
  constructor(h){this.h=h;this.t=0;this.kick=0;this.bpm=122;}
  say(who,text,label='Step back'){this.h.dialog({who,text,options:[{label,end:true}]},()=>({text:''}));}
  open(home,X,Z,plan){if(this.on)this.close();const y=home.floors[0].y,g=new THREE.Group();g.name='glow-show';g.userData.noMerge=true;home.root.add(g);const [fx,fz,fa,fb]=GLOWIN.floor,[px,pz,ph,pr]=GLOWIN.portal;
    // the sun wall: a picture drawn by the graphics card, a sun going down behind bars, the bars moving with the beat
    const sun=new THREE.Mesh(new THREE.CircleGeometry(pr,96,0,Math.PI),new THREE.ShaderMaterial({uniforms:{t:{value:0},b:{value:0},on:{value:1}},vertexShader:'varying vec2 v;void main(){v=position.xy/'+pr.toFixed(2)+';gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float t,b,on;
float n(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
vec3 ramp(float x){vec3 a=vec3(1.,.62,.16),c=vec3(1.,.20,.10),d=vec3(1.,.10,.38),e=vec3(.42,.10,1.),f=vec3(.06,.07,.5);x=clamp(x,0.,1.)*4.;return x<1.?mix(a,c,x):x<2.?mix(c,d,x-1.):x<3.?mix(d,e,x-2.):mix(e,f,x-3.);}
void main(){vec2 p=v;float r=length(p),dx=.0085;vec2 cell=fract(p/dx)-.5;float led=smoothstep(.5,.28,max(abs(cell.x),abs(cell.y)));p=(floor(p/dx)+.5)*dx;
float y=p.y,h=.16+.05*sin(t*.21),d=length(vec2(p.x,y-h));vec3 c=ramp(.35+y*.85+.05*sin(p.x*5.+t*.7))*.34;
float s=smoothstep(.505,.49,d),bar=step(.42*clamp(1.-(y-h+.5)*1.15,0.,1.),fract((y+t*.05)*9.));c=mix(c,ramp((h+.5-y)*.62)*1.35,s*bar);c+=ramp(.1)*.42*exp(-6.*abs(d-.5));
float sea=step(y,h*.55);float w=sin(p.x*26.+sin(y*70.-t*3.)*2.2+t*1.6)*.5+.5;c=mix(c,ramp(.25+abs(p.x)*.7)*(.10+.95*pow(w,5.)*exp(-abs(p.x)*2.2)),sea);
float ring=exp(-60.*abs(r-fract(t*.24)));c+=ramp(.9-r)*ring*.55;float eq=step(y,.10+.30*b*n(vec2(floor(p.x*24.),floor(t*7.)))*(1.-abs(p.x)));c+=ramp(.2+y*2.2)*eq*sea*.5;
c*=(.72+.38*b);c*=.42+.58*led;gl_FragColor=vec4(c*on*1.5+.004,1.);
#include <colorspace_fragment>
}`}));sun.position.set(X(px),y+ph+.012,Z(-8.70));g.add(sun);
    // the beams of the ring: soft cones, drawn and not lit
    const cone=new THREE.CylinderGeometry(.07,.95,5.6,24,1,true).translate(0,-2.8,0),cones=[];for(let i=0;i<16;i++){const a=Math.PI*2*i/16,m=new THREE.Mesh(cone,beamMat(SUN[[0,2,3,4][i%4]]));m.position.set(X(fx+4.1*Math.cos(a)),y+GLOWIN.halo+1.05,Z(fz-4.1*Math.sin(a)));m.userData.a=a;m.userData.i=i;g.add(m);cones.push(m);}
    const pool=SUN.map((c,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(4.4,4.4).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:c,map:dot(),transparent:true,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:false}));m.position.y=y+.035;m.renderOrder=2;g.add(m);return m;});
    // the crowd: thirty-odd on the floor facing the DJ or each other, the booths and stools part full, some stood at the tables, some along the rail
    const L=[],R=(i,k)=>{let q=Math.imul(i+11,2654435761)^Math.imul(k+5,1597334677);q=Math.imul(q^q>>>15,2246822519);return ((q^q>>>16)>>>0)/4294967296;};
    const put=[];for(let i=0;i<400&&put.length<34;i++){const a=R(i,1)*6.283,r=Math.sqrt(R(i,2))*.92,x=fx+fa*r*Math.cos(a),z=fz+fb*r*Math.sin(a);if(Math.hypot(x-.2,z-1.5)<1.25||put.some(q=>Math.hypot(q[0]-x,q[1]-z)<.78))continue;put.push([x,z]);}
    put.forEach(([x,z],i)=>{const n=put.reduce((a,q)=>{const d=q[0]===x&&q[1]===z?9:Math.hypot(q[0]-x,q[1]-z);return d<a[1]?[q,d]:a;},[null,9])[0],dj=R(i,4)<.45;L.push({x:X(x),y:y+.018,z:Z(z),yaw:(dj||!n?Math.PI:Math.atan2(n[0]-x,n[1]-z))+(R(i,5)-.5)*.6,do:'dance'});});
    const f0=plan.floors[0],f1=plan.floors[1],y1=home.floors[1].y,keep=(x,z,t)=>(t.key==='agNest'&&Math.abs(t.z-.2)<.1&&t.x<0)||(t.key==='agStool'&&Math.abs(z+3.2)<.8);
    const U=[];L.push(...seated(f0.items,X,Z,y,{fill:.62,seed:11,keep}));U.push(...seated(f1.items,X,Z,y1,{fill:.5,seed:23}));
    const round=(items,yy,k,L)=>items.filter(t=>t.key==='agPost').forEach((t,i)=>{for(let q=0;q<3;q++){if(R(i+k,q+20)<.34||(k===0&&t.x>10&&t.z>4&&q===0))continue;const a=q*2.09+R(i+k,30+q)*.7+(k?1.2:0),x=t.x+.62*Math.sin(a),z=t.z+.62*Math.cos(a);L.push({x:X(x),y:yy,z:Z(z),yaw:a+Math.PI,do:'stand'});}});round(f0.items,y,0,L);round(f1.items,y1,50,U);
    for(const x of [-8.8,-5.6,-4.9,3.8,9.1])U.push({x:X(x),y:y1,z:Z(3.75),yaw:Math.PI,do:R(Math.round(x*7),3)<.4?'dance':'stand'});
    this.crowd=new Guests(g,this.h.anims,L,5,'glowIn');this.above=new Guests(g,this.h.anims,U,31,'glowUp');this.on={home,X,Z,y,g,sun,cones,pool};this.show(0);return dt=>this.show(dt);}
  close(){for(const c of [this.crowd,this.above])if(c)c.close();this.crowd=this.above=null;const o=this.on;this.on=null;if(o){o.g.removeFromParent();o.sun.material.dispose();}}
  show(dt){const o=this.on;if(!o)return;if(!o.g.parent)return this.close();this.t+=Math.min(dt,.1);CLOCK.value=this.t;const t=this.t,up=glowIsOpen(this.h.hour()),beat=(t*this.bpm/60)%1,b=Math.pow(1-beat,2.2),[fx,fz]=GLOWIN.floor;
    const u=o.sun.material.uniforms;u.t.value=t;u.b.value=up?b:0;u.on.value=up?1:.10;
    const sw=Math.floor(t/7.8)%3;for(const m of o.cones){const {a,i}=m.userData;m.visible=up;const lean=sw===0?.42*Math.sin(t*.9+i*.8):sw===1?.30+.22*Math.sin(t*1.7):.5*Math.sin(t*.6)*(i%2?1:-1);m.rotation.set(0,a,0);m.rotateZ(-lean-.1);m.rotateX(.34*Math.sin(t*.7+i*1.3));m.material.uniforms.k.value=.16+.34*(((i+Math.floor(t*this.bpm/60))%4)===0?b:.3);}
    o.pool.forEach((m,i)=>{const a=t*(.3+i*.06)+i*1.26;m.visible=up;m.position.x=o.X(fx+3*Math.sin(a));m.position.z=o.Z(fz+2.2*Math.cos(a*.9));m.material.opacity=.10+.14*b;});
    if(this.crowd){this.crowd.up=up;this.above.up=up&&o.home.viewFloor>0;this.crowd.tick(dt);this.above.tick(dt);}}
  // ---- taps
  use(it,key){const h=this.h,s=h.sim(),me=s.me,up=glowIsOpen(h.hour()),pay=(c,fill,mood)=>{if(c&&!s.spend(me,c))return false;h.life.fill(fill,mood);h.life.save();return true;};h.face(it);
    if(key==='agdance'){h.life.fill({fun:20,energy:-6,social:9});h.life.save();h.act('dance',8);return h.status(up?'🕺 The bass finds you before the light does.':'🕺 Empty floor, house lights, no witnesses.',2800);}
    if(key==='agbar')return this.order(it.name,'What can I get you?',DRINKS,()=>({fun:10,social:6,bladder:-10}));
    if(key==='agbooth'||key==='agbottle')return this.order('Your host','The table is yours for the night. What should we bring?',BOTTLES,()=>({fun:32,social:24,bladder:-12}),'cheer');
    if(key==='agdj')return h.dialog({who:'DJ Solstice',text:up?'She lifts one side of the headphones. “One. Make it a good one.”':'The decks are under a cloth. The room opens at eight.',options:up?[...SETS.map(n=>({label:'🎵 '+n,k:n})),{label:'Leave it',end:true}]:[{label:'Step back',end:true}]},op=>{if(op.k===SETS[0])this.bpm=Math.min(140,this.bpm+8);if(op.k===SETS[1])this.bpm=Math.max(104,this.bpm-8);h.life.fill({fun:9});h.close();h.act('dance',5);h.status('🎵 '+op.k,2600);return {text:'',opts:[]};});
    if(key==='agdesk')return this.say('The way-in desk',up?'“You’re on the list. You’re always on the list.” A gold band for your wrist.':'We open at eight. The cleaners have the floor until then.');
    if(key==='agcoat')return this.say('Coat check','Ticket two hundred and six. The rack is already bending in the middle.');
    if(key==='agmirror'){h.life.fill({fun:7,social:3});h.life.save();h.act('phone',4);return h.status('🤳 Four hundred small mirrors, and you in every one of them.',2800);}
    if(key==='agpost')return this.say('A standing table','Two drinks nobody has come back for. The column hums with the bass.');
    if(key==='agview'){h.life.fill({fun:8});h.life.save();return this.say('The rail','The whole floor below, moving like one thing. The ring of light hangs level with your eyes.','Step back');}
    if(key==='aglux')return this.say('The light desk','Three hundred and twelve faders and one big red button. The button says NOT THIS ONE.');
    if(key==='agbooks')return this.say('The office','A seating plan, a box of wristbands, and a letter from the neighbours about the bass.');
    return this.say(it.name,'It looks better at midnight.');}
  order(who,text,list,fill,act='drink'){const h=this.h,s=h.sim();if(!glowIsOpen(h.hour()))return this.say(who,'We open at eight. Water I can do.');const opts=()=>[...list.map(([n,c],i)=>({label:c?`${n} · ${usd(c)}`:n,k:i})),{label:'Nothing, thanks',end:true}];
    h.dialog({who,text,options:opts()},op=>{const [n,c]=list[op.k];if(c&&!s.spend(s.me,c))return {text:`That is ${usd(c)} and you have ${usd(s.cash(s.me))}.`,opts:opts()};h.life.fill(fill(c),'laugh');h.life.save();h.act(act,3);return {text:c>=400?`${n}. The sparklers come round the floor and every phone turns to follow them.`:`${n}. Cold glass, bronze straw.`,opts:opts()};});}
}
// a beam of light in smoke: bright along its middle, thin at its edges, dying away before the floor, dust drifting through it
export function beamMat(c,len=5.6){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{c:{value:new THREE.Color(c)},k:{value:.3},t:CLOCK},vertexShader:'varying vec3 n,e;varying float h;varying vec3 w;void main(){h=clamp(-position.y/'+len.toFixed(2)+',0.,1.);vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-q.xyz;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*q;}',
  fragmentShader:'varying vec3 n,e;varying float h;varying vec3 w;uniform vec3 c;uniform float k,t;void main(){float f=abs(dot(normalize(n),normalize(e)));float s=.75+.25*sin(w.x*2.1+t*.5+sin(w.y*2.7-t*.3)*1.4+w.z*1.7);float a=pow(f,2.4)*pow(1.-h,1.5)*(.25+1.1*exp(-h*7.))*s*k;gl_FragColor=vec4(c*a,1.);\n#include <colorspace_fragment>\n}'});}
export const CLOCK={value:0};
let _d;function dot(){if(_d)return _d;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,2,64,64,63);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.4)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return _d=new THREE.CanvasTexture(c);}

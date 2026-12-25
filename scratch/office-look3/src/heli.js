// The police helicopter (REQUESTS.md, "4 helicopter and tactical"): at four stars it comes in over the roofs, circles where he was last seen, holds its light on
// him at night and calls him out to the officers on the ground (law.js takes it as one more pair of eyes, `air`). Roofs and doorways hide him from it: it
// can't see into a building, nor straight through one. Five stars and it has a marksman aboard. It leaves when the police do.
import * as THREE from 'three';
import {copHit} from './law.js';import {heliSound,armsSound} from './horns.js';
const HUB=[0,2.98,0],TAIL=[-.17,2.12,-6.62],ROOM=9;   // game axes: Blender (x,y,z) -> (x,z,-y); the nose looks to +z
export const AIR={from:4,height:34,ring:30,speed:26,see:78};
export class Heli{
  // h: {scene, load(id) -> Promise<Object3D>, blocks() [[x0,x1,z0,z1,top]], ground, night() 0..1, hurtMe, camera, say}
  constructor(h){Object.assign(this,{h,on:false,g:null,a:0,x:0,y:60,z:0,vx:0,vz:0,yaw:0,bank:0,pitch:0,spot:null,shotT:4,said:0,leaving:false});}
  // the highest roof near a spot, so it never flies through a tower
  over(x,z){let t=0;for(const [x0,x1,z0,z1,top] of this.h.blocks())if(x>x0-ROOM&&x<x1+ROOM&&z>z0-ROOM&&z<z1+ROOM)t=Math.max(t,top);return t;}
  start(L){if(this.on)return;const a=Math.random()*Math.PI*2;Object.assign(this,{on:true,leaving:false,a,x:L.x+Math.sin(a)*190,z:L.z+Math.cos(a)*190,y:70,vx:0,vz:0,shotT:5,said:0});this.yaw=a+Math.PI;this.build();}
  build(){if(this.g||this.wait)return;this.wait=Promise.all(['po_heli','po_rotor','po_tail'].map(this.h.load)).then(([b,r,t])=>{const g=new THREE.Group();g.name='police-heli';g.userData.areaShared=true;g.add(b);this.rot=new THREE.Group();this.rot.position.set(...HUB);this.rot.add(r);this.tail=new THREE.Group();this.tail.position.set(...TAIL);this.tail.add(t);g.add(this.rot,this.tail);
      // turning blades read as a faint disc with the blades' ghosts in it
      const D=new THREE.Mesh(new THREE.CircleGeometry(5.1,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x15181c,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));D.position.set(...HUB);g.add(D);
      const beam=new THREE.Mesh(new THREE.CylinderGeometry(.16,1,1,28,1,true).translate(0,-.5,0),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{k:{value:0}},vertexShader:'varying float v;varying vec3 n,e;void main(){v=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform float k;varying float v;varying vec3 n,e;void main(){float a=pow(abs(dot(normalize(n),normalize(e))),2.);gl_FragColor=vec4(vec3(.86,.93,1.)*a*k*(.05+.2*v*v)*(1.-.75*smoothstep(.9,1.,v)),1.);}'}));beam.frustumCulled=false;beam.visible=false;this.beam=beam;
      const pool=new THREE.Mesh(new THREE.CircleGeometry(1,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:poolMap(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4}));pool.visible=false;this.pool=pool;pool.userData.areaShared=beam.userData.areaShared=true;
      const blink=new THREE.Sprite(new THREE.SpriteMaterial({map:poolMap(),color:0xff3020,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));blink.position.set(0,2.95,-7);blink.scale.setScalar(1.6);g.add(blink);this.blink=blink;
      this.h.scene.add(g,beam,pool);this.g=g;g.visible=this.on;this.wait=null;}).catch(e=>{console.warn('helicopter',e&&e.message);this.wait=null;});}
  // what law.js needs of it; null while it is still on its way in
  eye(){return this.on&&!this.leaving?{x:this.x,z:this.z,yaw:this.yaw,air:true,down:false,h:this}:null;}
  // can it see him: near enough, nothing taller than the line between them in the way
  sees(me){const d=Math.hypot(me.x-this.x,me.z-this.z);if(d>AIR.see||me.inside)return false;const y0=this.y,y1=this.h.ground(me.x,me.z)+1.4;
    for(const [x0,x1,z0,z1,top] of this.h.blocks()){let a=0,b=1;for(const [p,v,lo,hi] of [[this.x,me.x-this.x,x0,x1],[this.z,me.z-this.z,z0,z1]]){if(Math.abs(v)<1e-6){if(p<lo||p>hi)b=-1;continue;}let s=(lo-p)/v,q=(hi-p)/v;if(s>q)[s,q]=[q,s];a=Math.max(a,s);b=Math.min(b,q);}if(b<=a)continue;if(Math.min(y0+(y1-y0)*a,y0+(y1-y0)*b)<top)return false;}return true;}
  update(dt,law,me){const n=law.stars;if(!this.on){if(n>=AIR.from&&law.last&&!this.h.closed())this.start(law.last);else return;}
    if(!n||n<AIR.from-1||this.h.closed())this.leaving=true;else if(n>=AIR.from)this.leaving=false;
    const seen=!this.leaving&&law.mode==='chase'&&this.sees(me),T=this.leaving?{x:this.x+Math.sin(this.yaw)*120,z:this.z+Math.cos(this.yaw)*120}:seen?me:law.last||me;
    // where it wants to be: a point running round the ring, wider while it is only searching
    this.a+=dt*(seen?.32:.24);const R=AIR.ring*(seen?1:1.35),gx=this.leaving?T.x:T.x+Math.sin(this.a)*R,gz=this.leaving?T.z:T.z+Math.cos(this.a)*R,dx=gx-this.x,dz=gz-this.z,d=Math.hypot(dx,dz)||1,want=Math.min(AIR.speed,d*.7),k=1-Math.exp(-dt*.9),ox=this.vx,oz=this.vz;
    this.vx+=(dx/d*want-this.vx)*k;this.vz+=(dz/d*want-this.vz)*k;// a tower ahead it isn't above yet: it holds back and climbs first
    if(!this.leaving)for(const q of [1,2]){const top=this.over(this.x+this.vx*q,this.z+this.vz*q);if(top&&this.y<top+4){const b=1-Math.min(1,dt*2.6);this.vx*=b;this.vz*=b;break;}}
    this.x+=this.vx*dt;this.z+=this.vz*dt;
    const fl=this.h.ground(this.x,this.z),need=this.leaving?95:Math.max(AIR.height,...[0,.8,1.6,2.4,3.4].map(q=>this.over(this.x+this.vx*q,this.z+this.vz*q)+ROOM+3));this.y+=Math.max(-7*dt,Math.min(16*dt,(fl+need-this.y)*dt*1.1));
    const look=this.leaving?Math.atan2(this.vx,this.vz):Math.atan2(T.x-this.x,T.z-this.z);let q=look-this.yaw;q=Math.atan2(Math.sin(q),Math.cos(q));this.yaw+=q*(1-Math.exp(-dt*1.3));
    // it leans the way it is being pushed
    const ax=(this.vx-ox)/Math.max(dt,.001),az=(this.vz-oz)/Math.max(dt,.001),s=Math.sin(this.yaw),c=Math.cos(this.yaw),fw=this.vx*s+this.vz*c,sd=this.vx*c-this.vz*s;this.pitch+=(Math.max(-.3,Math.min(.3,fw*.011+(ax*s+az*c)*.02))-this.pitch)*k;this.bank+=(Math.max(-.4,Math.min(.4,-(sd*.014+(ax*c-az*s)*.02)))-this.bank)*k;
    const cam=this.h.camera.position,far=Math.hypot(this.x-cam.x,this.y-cam.y,this.z-cam.z);heliSound(far,dt);
    if(this.leaving&&Math.hypot(this.x-me.x,this.z-me.z)>210)return this.stop();
    if(seen){if((this.said-=dt)<=0){this.said=14;this.h.say(law.force(me)==='shoot'?'🚁 "Put the weapon down. You are surrounded."':'🚁 "Police. Stay where you are."');}
      if(n>=5&&law.force(me)==='shoot'&&(this.shotT-=dt)<=0){this.shotT=2.6+Math.random()*2;armsSound.shot('rifle',Math.min(1,14/(8+far)));const hit=copHit(Math.min(40,far),{moving:me.moving,car:!!me.car},n);if(hit)this.h.hurtMe(hit+4);}}
    if(this.g)this.draw(dt,T,seen);}
  draw(dt,T,seen){const g=this.g;g.visible=true;g.position.set(this.x,this.y,this.z);g.rotation.set(this.pitch,this.yaw,this.bank,'YXZ');this.t=(this.t||0)+dt;this.rot.rotation.y+=dt*34;this.tail.rotation.x+=dt*90;this.blink.visible=this.t%1.1<.12;
    const lit=!this.leaving&&this.h.night()>.35;this.beam.visible=this.pool.visible=lit;if(!lit)return;
    // the light: on him while it sees him, sweeping the block while it doesn't
    const S=this.spot||(this.spot={x:T.x,z:T.z}),w=seen?0:9,ax=T.x+Math.sin(this.t*.7)*w,az=T.z+Math.cos(this.t*.53)*w,k=1-Math.exp(-dt*(seen?3.2:1.4));S.x+=(ax-S.x)*k;S.z+=(az-S.z)*k;const y=this.h.ground(S.x,S.z)+.06,o=new THREE.Vector3(.52,.3,-.05).applyEuler(g.rotation).add(g.position),e=new THREE.Vector3(S.x,y,S.z),v=o.clone().sub(e),len=v.length(),r=3.4+len*.03;
    this.beam.position.copy(o);this.beam.scale.set(r,len,r);this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());this.beam.material.uniforms.k.value=.55*Math.min(1,this.h.night()*1.4);this.pool.position.copy(e);this.pool.scale.set(r*1.12,1,r*1.12);}
  stop(){this.on=false;this.leaving=false;if(this.g){this.g.visible=false;this.beam.visible=this.pool.visible=false;}heliSound(999,1);}
}
function poolMap(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(226,238,255,.62)');g.addColorStop(.7,'rgba(214,230,255,.46)');g.addColorStop(.86,'rgba(200,220,255,.14)');g.addColorStop(1,'rgba(200,220,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}

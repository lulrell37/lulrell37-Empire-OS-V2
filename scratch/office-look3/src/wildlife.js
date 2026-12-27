// The city's wild animals as he sees them (rules: wildSim.js; models: tools/creatures/wild.py, made from museum scans under open licences). One instanced mesh for
// everything of a kind that stands, one that flies, one for each wing. The skin shader bends the neck to feed, steps the legs and beats the wings.
import * as THREE from 'three';
import {WildSim,KINDS} from './wildSim.js';
import {WILD_GLB} from './creatureCatalog.js';
import {wildSound} from './wildSound.js';
import {LK} from './lakePlan.js';
const MAX=36,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(0,0,0,'YXZ'),V=new THREE.Vector3(),S=new THREE.Vector3();
// how far the body and the neck go down to feed, and how it holds itself between bites (radians)
const BEND={pigeon:[.62,1.0,0],gull:[.34,1.05,0],crow:[.26,.35,-.16],goose:[.5,1.55,0],redhead:[.3,1.7,.32],shoveler:[.2,1.35,0],rabbit:[0,.5,0]};
const TURN='vec2 rot(vec2 p,vec2 o,float a){float c=cos(a),s=sin(a);p-=o;return o+vec2(p.x*c-p.y*s,p.x*s+p.y*c);}\n';
const bodyGL=(D,B)=>['attribute vec4 iPose;\n'+TURN,`{vec2 nk=vec2(${D.neck[1].toFixed(4)},${D.neck[0].toFixed(4)}),hp=vec2(${D.leg.toFixed(4)},${D.belly.toFixed(4)});float T=${D.tall.toFixed(3)};
 float w=smoothstep(-.12*T,.14*T,(transformed.z-nk.x)*.5+(transformed.y-nk.y)*.86),lg=(1.-smoothstep(hp.y-.04*T,hp.y+.05*T,transformed.y))*(1.-smoothstep(.13*T,.22*T,abs(transformed.z-hp.x)));
 vec2 p=transformed.zy;p=rot(p,nk,-iPose.x*${B[1].toFixed(2)}*w+iPose.w*w*(1.-iPose.x)*0.);
 float body=(1.-lg)*(${B[2].toFixed(2)}+iPose.x*(${(B[0]-B[2]).toFixed(2)}));p=rot(p,hp,-body);
 float st=lg*iPose.y*(transformed.x>0.?1.:-1.);p=rot(p,hp,st*.55);transformed.zy=p;transformed.y+=lg*max(0.,(transformed.x>0.?1.:-1.)*iPose.z)*.09*T*step(.01,abs(iPose.y));
 float tw=iPose.w*w*(1.-iPose.x);vec2 h=rot(transformed.xz,vec2(0.,nk.x),tw);transformed.xz=h;}`];
const wingGL=(D,s)=>['attribute vec4 iPose;\n'+TURN,`{float u=${s}.*transformed.x,k=u/${D.span.toFixed(3)};vec2 q=rot(vec2(u,transformed.y),vec2(0.),.08+iPose.x*.72);q=k>.42?rot(q,rot(vec2(${(D.span*.42).toFixed(4)},0.),vec2(0.),.08+iPose.x*.72),(iPose.y*.62-.10)*smoothstep(.42,.56,k)):q;transformed.x=${s}.*q.x;transformed.y=q.y;transformed.z-=.10*k*k*${D.span.toFixed(3)}*(1.-iPose.x);}`];
function patch(m,[head,code],key){m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+head).replace('#include <begin_vertex>','#include <begin_vertex>\n'+code);};m.customProgramCacheKey=()=>key;return m;}
const mirrored=g=>{const o=g.clone();for(const k of ['position','normal']){const a=o.attributes[k];for(let i=0;i<a.count;i++)a.setX(i,-a.getX(i));}const I=o.index;for(let i=0;i<I.count;i+=3){const t=I.getX(i);I.setX(i,I.getX(i+1));I.setX(i+1,t);}return o;};
class Kind{
  constructor(k,D,gltf,scene){this.k=k;this.D=D;this.n=0;this.nf=0;const get=n=>{const o=gltf.scene.getObjectByName(n);let m=null;o&&o.traverse(q=>{if(q.isMesh&&!m)m=q;});return m;},B=BEND[k];
    const make=(src,gl,name,geo)=>{const g=geo||src.geometry.clone(),A=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4);A.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iPose',A);const mt=src.material.clone();mt.onBeforeCompile=src.material.onBeforeCompile;if(name!=='stand')mt.side=THREE.DoubleSide;if(gl)patch(mt,gl,'wild-'+k+name);
      const o=new THREE.InstancedMesh(g,mt,MAX);o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.count=0;o.name='wild-'+k+'-'+name;o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;o.userData.areaShared=true;if(gl)o.customDepthMaterial=patch(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}),gl,'wildD-'+k+name);scene.add(o);return o;};
    this.stand=make(get('stand'),bodyGL(D,B),'stand');const f=get('fly'),w=get('wing');if(f){this.fly=make(f,null,'fly');this.wl=make(w,wingGL(D,1),'wl');this.wr=make(w,wingGL(D,-1),'wr',mirrored(w.geometry));}}
  get meshes(){return [this.stand,this.fly,this.wl,this.wr].filter(Boolean);}
  begin(){this.n=this.nf=0;}
  add(a,time){const D=this.D,air=a.state==='air';S.setScalar(a.size);
    if(!air){const m=this.stand,i=this.n;if(i>=MAX)return;this.n++;a.stride=(a.stride||0)+a.v*.16;const st=a.swim||a.K.hops?0:Math.min(1,a.v*2.5),ph=time*(a.kind==='pigeon'?13:9)+a.i;a.look=a.look==null?0:a.look;if(Math.random()<.006)a.lookTo=(Math.random()-.5)*1.5;a.look+=((a.dip>.05||a.v>.05?0:a.lookTo||0)-a.look)*.12;
      const bob=a.kind==='pigeon'&&st?Math.sin(ph*2)*.1:0;m.geometry.attributes.iPose.setXYZW(i,a.dip+bob,st*Math.sin(ph),st*Math.cos(ph),a.look);
      V.set(a.x,a.y+a.lift+(a.swim?-(D.belly+D.tall*(a.kind==='goose'?.09:.13))*a.size:0),a.z);E.set(-a.tilt,a.yaw,a.bank);m.setMatrixAt(i,M.compose(V,Q.setFromEuler(E),S));return;}
    const i=this.nf;if(i>=MAX||!this.fly)return;this.nf++;const lag=Math.sin(a.flap*Math.PI*2-1.1)*(.25+.75*(a.power||0));V.set(a.x,a.y+.1,a.z);E.set(-Math.max(-.5,Math.min(.6,a.up*.12)),a.yaw,a.bank);M.compose(V,Q.setFromEuler(E),S);M.multiply(MID.makeTranslation(0,-a.beat*.03*D.tall,0));this.fly.setMatrixAt(i,M);
    for(const [w,s] of [[this.wl,1],[this.wr,-1]]){w.setMatrixAt(i,M2.copy(M).multiply(MID.makeTranslation(s*D.shoulder[0]*.8,D.shoulder[1],D.shoulder[2])));w.geometry.attributes.iPose.setXYZW(i,a.beat,-lag,0,0);}}
  end(){for(const m of this.meshes){m.count=m===this.stand?this.n:this.nf;m.visible=m.count>0;if(m.count){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.iPose.needsUpdate=true;}}}
}
const MID=new THREE.Matrix4(),M2=new THREE.Matrix4();
export class Wildlife{
  // h: {scene, P, area(), nav, groundY, hour(), status, loadGLB, seen: the list of kinds he has spotted (saved), spotted(k)}
  constructor(h){this.h=h;this.sim=new WildSim();this.K={};this.busy={};this.lx=null;this.speed=0;for(const k of h.seen||[])this.sim.met.add(k);}
  need(k){if(this.K[k]||this.busy[k])return;const D=WILD_GLB[k];if(!D){this.busy[k]=true;return;}this.busy[k]=true;this.h.loadGLB(D.url).then(g=>{this.K[k]=new Kind(k,D,g,this.h.scene);}).catch(e=>{console.warn('wildlife',k,e&&e.message);});}
  tick(dt){const h=this.h,P=h.P,out=P.mode==='city'||P.mode==='drive';if(this.lx!=null&&dt>0){const v=Math.hypot(P.x-this.lx,P.z-this.lz)/dt;this.speed+=((v>60?0:v)-this.speed)*Math.min(1,dt*6);}this.lx=P.x;this.lz=P.z;
    const N=h.nav,S=this.sim,up=S.tick(dt,{area:h.area(),x:P.x,z:P.z,speed:this.speed,hour:h.hour(),outside:out,free:(x,z)=>N.room(x,z,.2),ground:h.groundY});for(const L of S.live.values())if(L[0])this.need(L[0].kind);
    if(S.fresh){const k=S.fresh;S.fresh=null;if(WILD_GLB[k])h.spotted&&h.spotted(k,KINDS[k].name,S.met.size,Object.keys(KINDS).length);}
    if(up)wildSound(up.kind,Math.hypot(up.x-P.x,up.z-P.z),true);else if(Math.random()<dt*.09){const A=S.all;if(A.length){const a=A[Math.floor(Math.random()*A.length)];if(a.state==='ground')wildSound(a.kind,Math.hypot(a.x-P.x,a.z-P.z));}}
    for(const k in this.K)this.K[k].begin();if(out)for(const L of S.live.values())for(const a of L)if(this.K[a.kind])this.K[a.kind].add(a,S.time);for(const k in this.K)this.K[k].end();}
}

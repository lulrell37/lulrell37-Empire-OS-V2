// What a car's lamps do after dark (owner, 2026-12-25: "real lights"): the lenses were lit, yet the road in front of a moving car stayed black and the
// lamps had no glare, so a night street looked parked. Two draws for all of them: a pool of light on the road that brightens what is
// already there (it multiplies the paving's own colour, so it never looks like fog), and a soft glare that shows only from the side a lamp points to.
import * as THREE from 'three';
const MAX=72,FAR=130,BLOOM=MAX*4;
const quad=(p,i)=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setIndex(i);g.instanceCount=0;return g;};
export class CarGlow{
  constructor(group){this.k=0;
    // the pool: 7 m wide, 17 m long, in strips so it bends over nothing worse than the car's own tilt
    const p=[],ix=[],N=6;for(let j=0;j<=N;j++)for(const x of [-3.6,3.6])p.push(x,0,j/N*17);for(let j=0;j<N;j++){const a=j*2;ix.push(a,a+2,a+1,a+1,a+2,a+3);}
    const g=this.g=quad(p,ix);this.at=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4);this.sh=new THREE.InstancedBufferAttribute(new Float32Array(MAX*3),3);g.setAttribute('aAt',this.at);g.setAttribute('aSh',this.sh);
    this.pool=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor,uniforms:{k:{value:0}},
      vertexShader:`attribute vec4 aAt;attribute vec3 aSh;varying vec3 v;varying float vk;
        void main(){float s=sin(aAt.w),c=cos(aAt.w);vec3 q=vec3(position.x,.045,position.z+aSh.x-.3);v=vec3(position.x,position.z,aSh.y);vk=aSh.z;
          gl_Position=projectionMatrix*viewMatrix*vec4(aAt.x+q.x*c+q.z*s,aAt.y+q.y,aAt.z-q.x*s+q.z*c,1.);}`,
      fragmentShader:`uniform float k;varying vec3 v;varying float vk;
        float lobe(float x,float d){float w=.42+d*.15;return exp(-x*x/(w*w));}
        void main(){float d=v.y,a=lobe(v.x-v.z,d)+lobe(v.x+v.z,d);a*=smoothstep(.2,2.2,d)*exp(-d*.17)*(1.-smoothstep(11.,17.,d))*(1.-smoothstep(2.6,3.6,abs(v.x)));
          gl_FragColor=vec4(vec3(1.,.93,.80)*a*k*vk*5.5,1.);}`}));
    // the glare: a round bloom at each lens, brightest looked at head-on
    const b=this.b=quad([-1,-1,0,1,-1,0,1,1,0,-1,1,0],[0,1,2,0,2,3]);this.bp=new THREE.InstancedBufferAttribute(new Float32Array(BLOOM*4),4);this.bd=new THREE.InstancedBufferAttribute(new Float32Array(BLOOM*3),3);b.setAttribute('aP',this.bp);b.setAttribute('aD',this.bd);
    this.glare=new THREE.Mesh(b,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{k:{value:0}},
      vertexShader:`attribute vec4 aP;attribute vec3 aD;varying vec2 v;varying vec3 c;
        void main(){v=position.xy;vec3 e=cameraPosition-aP.xyz;float d=length(e);e/=d;float f=max(0.,dot(normalize(vec3(aD.x,.0,aD.y)),e));f=f*f*f;
          float head=step(0.,aP.w),s=abs(aP.w)*(.35+.65*f)*(1.+d*.012);c=mix(vec3(1.,.07,.04),vec3(1.,.94,.82),head)*aD.z*f;
          vec4 m=viewMatrix*vec4(aP.xyz+e*.35,1.);m.xy+=position.xy*s;gl_Position=f<.004?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
      fragmentShader:`uniform float k;varying vec2 v;varying vec3 c;
        void main(){float r=length(v);if(r>1.)discard;float a=exp(-r*r*34.)*1.5+exp(-r*4.6)*.30;a*=1.-smoothstep(.6,1.,r);gl_FragColor=vec4(c*a*k,1.);}`}));
    for(const [m,n,o] of [[this.pool,'car-beams',2],[this.glare,'car-glare',6]]){m.name=n;m.frustumCulled=false;m.renderOrder=o;m.castShadow=m.receiveShadow=false;m.userData.areaShared=true;m.visible=false;group.add(m);}}
  // list: the cars in view; size(c) gives {hl,hw}; lens(type) where that model's lamps really are, once its full model is in
  update(list,cam,night,size,lens,blink){const on=night>.03;this.pool.visible=this.glare.visible=on;if(!on)return;
    this.pool.material.uniforms.k.value=this.glare.material.uniforms.k.value=night;
    const L=[];for(const c of list){if(c.parked&&!c.hazard)continue;const d=cam?Math.hypot(c.x-cam[0],c.z-cam[1]):0;if(d<FAR)L.push([d,c]);}
    L.sort((a,b)=>a[0]-b[0]);let n=0,b=0;const A=this.at.array,S=this.sh.array,P=this.bp.array,D=this.bd.array;
    for(const [d,c] of L){if(n>=MAX)break;const z=size(c),q=lens(c.type)||{},fade=Math.min(1,(FAR-d)/30),e=c.m.elements,y=e[13],one=z.hw<.4,hx=one?0:q.hx||z.hw*.72,hy=q.hy||.68,hz=q.hz||z.hl,tx=one?0:q.tx||z.hw*.74,ty=q.ty||.86,tz=q.tz||-z.hl,s=Math.sin(c.yaw),k=Math.cos(c.yaw);
      if(!c.parked){A.set([c.x,y,c.z,c.yaw],n*4);S.set([hz,hx,fade],n*3);n++;}
      const put=(x,h,l,w,i,dir)=>{if(b>=BLOOM)return;P.set([c.x+x*k+l*s,y+h,c.z-x*s+l*k,w],b*4);D.set([s*dir,k*dir,i*fade],b*3);b++;};
      const brake=c.brake||(c.hazard&&blink);
      for(const m of one?[0]:[-1,1]){if(!c.parked)put(m*hx,hy,hz,.95,1.5,1);put(m*tx,ty,tz,-.55,brake?1.5:.45,-1);}}
    this.g.instanceCount=n;this.b.instanceCount=b;this.pool.visible=n>0;this.glare.visible=b>0;for(const t of [this.at,this.sh,this.bp,this.bd])t.needsUpdate=true;}
}
// where a model's lamps are, read off the model itself: the middle of the lens on the car's left (+x), as {x,y,z}
export function lensAt(parts,name){let n=0,x=0,y=0,z=0;const v=new THREE.Vector3();for(const p of parts)if(p.mat.name===name){const a=p.geo.attributes.position,st=Math.max(1,Math.floor(a.count/400));for(let i=0;i<a.count;i+=st){v.fromBufferAttribute(a,i).applyMatrix4(p.local);if(v.x<0)continue;x+=v.x;y+=v.y;z+=v.z;n++;}}return n?{x:x/n,y:y/n,z:z/n}:null;}

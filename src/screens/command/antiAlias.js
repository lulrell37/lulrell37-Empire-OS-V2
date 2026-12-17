// Anti-aliasing for the office's GLView renderer. Pure three.js (no React Native imports), so the headless render
// viewer (tools/characters/viewer) runs the exact same code for its before/after proofs.
//
// Why a pass of our own: expo-gl hands three an already-made context, so `new Renderer({antialias:true})` changes
// nothing; iOS gets real MSAA from GLView's `msaaSamples` prop, but Android's EGL config asks for no samples and
// expo-gl leaves `renderbufferStorageMultisample` unimplemented (expo-gl 14.0.2, common/EXWebGLMethods.cpp), so
// three's multisampled render targets can't be used there either. So on Android the scene is drawn into a texture
// and resolved to the screen by one full-screen pass:
//   scale 1  -> FXAA (Lottes' FXAA, console variant): edges found by luma, blended along them. Cheap.
//   scale >1 -> supersampling: the texture is `scale` x the screen in each direction, averaged down (2x2 box per
//               output pixel at scale 2), for the close-up desk view where one person fills the screen.
// The texture is sRGB-stored (SRGB8_ALPHA8), so the 8-bit target doesn't band dark gradients; the pass writes
// sRGB itself. Anything that fails (framebuffer incomplete, a GL call missing) switches the pass off for good and
// the scene draws straight to the screen as before: the office never goes black because of AA.
import*as THREE from 'three';

const VERT=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;
// FXAA (Timothy Lottes, public domain; the compact console variant). Works on sRGB-encoded colour.
const FRAG=`
precision highp float;
uniform sampler2D tDiffuse;uniform vec2 texel;uniform vec2 outTexel;uniform float mode;
varying vec2 vUv;
vec3 enc(vec3 c){c=max(c,vec3(0.0));return mix(c*12.92,1.055*pow(c,vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));}
vec3 tap(vec2 uv){return enc(texture2D(tDiffuse,uv).rgb);}
void main(){
  if(mode>0.5){ // supersampled: average 4 bilinear taps a quarter output-pixel off centre (a box over the samples)
    vec2 o=outTexel*0.25;
    vec3 c=texture2D(tDiffuse,vUv+vec2(-o.x,-o.y)).rgb+texture2D(tDiffuse,vUv+vec2(o.x,-o.y)).rgb
          +texture2D(tDiffuse,vUv+vec2(-o.x,o.y)).rgb+texture2D(tDiffuse,vUv+vec2(o.x,o.y)).rgb;
    gl_FragColor=vec4(enc(c*0.25),1.0);return;
  }
  vec3 nw=tap(vUv+vec2(-1.0,-1.0)*texel),ne=tap(vUv+vec2(1.0,-1.0)*texel),sw=tap(vUv+vec2(-1.0,1.0)*texel),se=tap(vUv+vec2(1.0,1.0)*texel),m=tap(vUv);
  vec3 L=vec3(0.299,0.587,0.114);
  float lnw=dot(nw,L),lne=dot(ne,L),lsw=dot(sw,L),lse=dot(se,L),lm=dot(m,L);
  float lmin=min(lm,min(min(lnw,lne),min(lsw,lse))),lmax=max(lm,max(max(lnw,lne),max(lsw,lse)));
  vec2 dir=vec2(-((lnw+lne)-(lsw+lse)),((lnw+lsw)-(lne+lse)));
  float red=max((lnw+lne+lsw+lse)*(0.25*(1.0/8.0)),1.0/128.0);
  float rcp=1.0/(min(abs(dir.x),abs(dir.y))+red);
  dir=clamp(dir*rcp,vec2(-8.0),vec2(8.0))*texel;
  vec3 a=0.5*(tap(vUv+dir*(1.0/3.0-0.5))+tap(vUv+dir*(2.0/3.0-0.5)));
  vec3 b=a*0.5+0.25*(tap(vUv+dir*-0.5)+tap(vUv+dir*0.5));
  float lb=dot(b,L);
  gl_FragColor=vec4((lb<lmin||lb>lmax)?a:b,1.0);
}`;

// renderer: a three WebGLRenderer (expo-three's Renderer is one). Returns {render(scene,camera), setSize(w,h),
// setScale(s), dispose(), enabled, scale}. `scale` 1 = FXAA, 1.5-2 = supersampled.
export function createAntiAlias(renderer,width,height,{scale=1,maxScale=2}={}){
  const gl=renderer.getContext();
  let w=width,h=height,cur=Math.max(1,scale),checked=false,enabled=true;
  const maxTex=Math.min(renderer.capabilities?.maxTextureSize||4096,gl.getParameter?gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)||4096:4096);
  const fit=(s)=>Math.max(1,Math.min(s,maxScale,maxTex/Math.max(w,1),maxTex/Math.max(h,1)));
  const rt=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true,stencilBuffer:false,generateMipmaps:false});
  rt.texture.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.ShaderMaterial({uniforms:{tDiffuse:{value:rt.texture},texel:{value:new THREE.Vector2()},outTexel:{value:new THREE.Vector2()},mode:{value:0}},
    vertexShader:VERT,fragmentShader:FRAG,depthTest:false,depthWrite:false});
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);quad.frustumCulled=false;
  const qScene=new THREE.Scene();qScene.add(quad);
  const qCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  function resize(){
    const s=fit(cur),rw=Math.max(1,Math.round(w*s)),rh=Math.max(1,Math.round(h*s));
    rt.setSize(rw,rh);
    mat.uniforms.texel.value.set(1/rw,1/rh);
    mat.uniforms.outTexel.value.set(1/w,1/h);
    mat.uniforms.mode.value=s>1.01?1:0;
    api.scale=s;
  }
  const api={
    get enabled(){return enabled;},
    scale:1,
    setSize(nw,nh){w=nw;h=nh;resize();},
    setScale(s){const n=Math.max(1,s||1);if(n===cur)return;cur=n;resize();},
    render(scene,camera){
      if(!enabled){renderer.setRenderTarget(null);renderer.render(scene,camera);return;}
      try{
        renderer.setRenderTarget(rt);
        if(!checked){
          checked=true;
          const st=gl.checkFramebufferStatus(gl.FRAMEBUFFER);
          if(st!==gl.FRAMEBUFFER_COMPLETE)throw new Error('framebuffer incomplete '+st);
        }
        renderer.render(scene,camera);
        renderer.setRenderTarget(null);
        renderer.render(qScene,qCam);
      }catch(e){
        enabled=false;
        console.warn('office anti-alias failed: drawing without it:',e&&e.message);
        renderer.setRenderTarget(null);renderer.render(scene,camera);
      }
    },
    dispose(){rt.dispose();mat.dispose();quad.geometry.dispose();},
  };
  resize();
  return api;
}

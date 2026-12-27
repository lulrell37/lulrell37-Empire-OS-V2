// The real-time stand-in for Blender's look (owner, 2026-12-18: "why do the blender models look amazing and in game looks like
// roblox?"). Blender's pictures are path-traced: soft contact shadows, darkened creases, glowing lamps. The plain renderer had none
// of it, so everything read flat. This is the post stack on the main view, full quality only (?q=low keeps the plain render; ?post=1
// turns it on there too, ?post=0 turns it off anywhere):
//   render into a 4x multisampled half-float target (smooth edges, light values above 1 kept for the bloom)
//   → GTAO, ground-truth ambient occlusion (corners, wheel arches, under cars and furniture, window reveals get their contact shade)
//   → bloom on what is brighter than white (lamps, signals, neon, the sun on chrome and glass)
//   → output: ACES tone mapping and sRGB, as the renderer did before
//   → Miami grade: a touch more colour, teal in the shadows and warm highlights (the film look), a gentle S-curve and a soft vignette.
// Any failure falls back to the plain render and logs once.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

export const GRADE={uniforms:{tDiffuse:{value:null},amount:{value:1},night:{value:0},tile:{value:new THREE.Vector4(0,0,1,1)}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform float amount,night;uniform vec4 tile;varying vec2 vUv;
    void main(){vec4 t=texture2D(tDiffuse,vUv);vec3 c=t.rgb;float l=dot(c,vec3(.2126,.7152,.0722));
      float mx=max(c.r,max(c.g,c.b)),st=(mx-min(c.r,min(c.g,c.b)))/max(mx,.001);vec3 g=mix(vec3(l),c,mix(1.14+.06*night,.98,smoothstep(.22,.68,st))); /* pale things gain colour, what is already strong (denim, skin, brick) doesn't */                                   // saturation
      g+=vec3(-.012,.018,.03)*pow(1.-l,2.)*mix(.35,2.,night);                         // teal shadows (bluer at night)
      g+=vec3(.035,.012,-.025)*l*l*(1.-.6*night);                              // warm highlights
      g=mix(g,g*g*(3.-2.*g),mix(.46,.18,night));                                              // S-curve
      vec2 v=tile.xy+vUv*tile.zw-.5;g*=1.-.28*dot(v,v)*(1.+night);                             // vignette (tile: the part of the whole picture being drawn, pictures rendered in pieces)
      gl_FragColor=vec4(mix(c,clamp(g,0.,1.),amount),t.a);}`};

// Sharpening (owner, 2026-12-18: "make everything look 4k"): contrast-adaptive, after the grade. Each pixel is pushed away from the
// average of its four neighbours, less where the area already has strong contrast (so edges don't ring and noise isn't boosted).
// Brings back the crispness the multisampling and texture filtering soften. ?sharp=0 off, ?sharp=0.5 stronger (default .3).
export const SHARPEN={uniforms:{tDiffuse:{value:null},px:{value:new THREE.Vector2(1,1)},amount:{value:.3}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 px;uniform float amount;varying vec2 vUv;
    void main(){vec4 c=texture2D(tDiffuse,vUv);
      vec3 n=texture2D(tDiffuse,vUv+vec2(0.,px.y)).rgb,s=texture2D(tDiffuse,vUv-vec2(0.,px.y)).rgb,e=texture2D(tDiffuse,vUv+vec2(px.x,0.)).rgb,w=texture2D(tDiffuse,vUv-vec2(px.x,0.)).rgb;
      vec3 mn=min(c.rgb,min(min(n,s),min(e,w))),mx=max(c.rgb,max(max(n,s),max(e,w)));
      vec3 k=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.))*amount;            // adaptive: little where contrast is already high
      vec3 o=c.rgb+(4.*c.rgb-n-s-e-w)*k*.25;
      gl_FragColor=vec4(clamp(o,mn,mx),c.a);}`};

// Output + grade + sharpen in ONE full-screen pass (owner, 2026-12-19: "still laggy… keep finding a fix", nothing cut). They were three
// passes, each reading and writing the whole high-density screen; on a phone that traffic is most of the cost. Same maths per pixel:
// each of the five sharpen taps is tone-mapped, sRGB-encoded and graded exactly as OutputPass + GRADE did, then sharpened as SHARPEN did.
// ?finish=0 = the old three passes.
const FINISH_FRAG=`precision highp float;
uniform sampler2D tDiffuse;uniform float amount,night,sharp;uniform vec4 tile;uniform vec2 px;varying vec2 vUv;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
vec4 outp(vec2 uv){vec4 o=texture2D(tDiffuse,uv);
  #ifdef LINEAR_TONE_MAPPING
  o.rgb=LinearToneMapping(o.rgb);
  #elif defined(REINHARD_TONE_MAPPING)
  o.rgb=ReinhardToneMapping(o.rgb);
  #elif defined(CINEON_TONE_MAPPING)
  o.rgb=OptimizedCineonToneMapping(o.rgb);
  #elif defined(ACES_FILMIC_TONE_MAPPING)
  o.rgb=ACESFilmicToneMapping(o.rgb);
  #elif defined(AGX_TONE_MAPPING)
  o.rgb=AgXToneMapping(o.rgb);
  #endif
  #ifdef SRGB_TRANSFER
  o=sRGBTransferOETF(o);
  #endif
  return o;}
vec3 graded(vec2 uv,vec3 c){float l=dot(c,vec3(.2126,.7152,.0722));
  vec3 g=mix(vec3(l),c,1.14+.06*night);
  g+=vec3(-.012,.018,.03)*pow(1.-l,2.)*mix(.35,2.,night);
  g+=vec3(.035,.012,-.025)*l*l*(1.-.6*night);
  g=mix(g,g*g*(3.-2.*g),mix(.46,.18,night));
  vec2 v=tile.xy+uv*tile.zw-.5;g*=1.-.28*dot(v,v)*(1.+night);
  return mix(c,clamp(g,0.,1.),amount);}
vec3 at(vec2 uv){return graded(uv,outp(uv).rgb);}
void main(){vec4 t=outp(vUv);vec3 c=graded(vUv,t.rgb);
  if(sharp>0.){vec2 un=vUv+vec2(0.,px.y),us=vUv-vec2(0.,px.y),ue=vUv+vec2(px.x,0.),uw=vUv-vec2(px.x,0.);
    vec3 n=at(un),s=at(us),e=at(ue),w=at(uw);
    vec3 mn=min(c,min(min(n,s),min(e,w))),mx=max(c,max(max(n,s),max(e,w)));
    vec3 k=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.))*sharp;
    c=clamp(c+(4.*c-n-s-e-w)*k*.25,mn,mx);}
  gl_FragColor=vec4(c,t.a);}`;
class FinishPass extends OutputPass{
  constructor(sharp){super();
    this.uniforms=THREE.UniformsUtils.merge([this.uniforms,{amount:{value:1},night:{value:0},tile:{value:new THREE.Vector4(0,0,1,1)},px:{value:new THREE.Vector2(1,1)},sharp:{value:sharp}}]);
    this.material.dispose();this.material=new THREE.RawShaderMaterial({name:'FinishShader',uniforms:this.uniforms,
      vertexShader:'precision highp float;uniform mat4 modelViewMatrix,projectionMatrix;attribute vec3 position;attribute vec2 uv;varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:FINISH_FRAG});
    this.fsQuad.material=this.material;}
}

// one dot that isn't a number (road paint in Alder Heights, 2026-12-27) was spread by the glow over the whole screen, which went
// black: no material can write one any more. max(0,x) gives 0 for it, and the lid is what a half-float picture can hold.
{const C=THREE.ShaderChunk,k='gl_FragColor = vec4( outgoingLight, diffuseColor.a );';if(!C.opaque_fragment.includes(k))throw new Error('post: opaque_fragment changed');
  if(!C.opaque_fragment.includes('6e4'))C.opaque_fragment=C.opaque_fragment.replace(k,'if(!(outgoingLight.r+outgoingLight.g+outgoingLight.b<1e9))outgoingLight=vec3(0.);\noutgoingLight=min(max(vec3(0.),outgoingLight),vec3(6e4));\n'+k);}
export class Post{
  constructor(renderer,scene,camera,{mobile=false,q=new URLSearchParams()}={}){
    this.r=renderer;this.scene=scene;this.camera=camera;this.failed=false;
    const want=q.get('post');this.on=want==='0'?false:want==='1'?true:!mobile;
    if(!this.on)return;
    try{
      this.k=1;const s=renderer.getDrawingBufferSize(new THREE.Vector2());
      // a screen with 2-3 dots per point hides the stair-steps by itself: 2 samples there, 4 on a plain one
      const rt=new THREE.WebGLRenderTarget(s.x,s.y,{type:THREE.HalfFloatType,samples:renderer.getPixelRatio()>=1.75?2:4});rt.texture.colorSpace=THREE.LinearSRGBColorSpace;
      const own=q.get('ao')!=='old';if(own)rt.depthTexture=new THREE.DepthTexture(s.x,s.y,THREE.UnsignedIntType);
      const c=this.composer=new EffectComposer(renderer,rt);
      // only the picture itself needs the multisampling; the second buffer just carries finished pictures from pass to pass
      if(own){const b=c.renderTarget1;b.samples=0;b.depthBuffer=false;b.depthTexture=null;}   // renderTarget2 keeps its own depth and samples
      c.addPass(new RenderPass(scene,camera));
      const ao=this.ao=new GTAOPass(scene,camera,s.x,s.y);ao.output=GTAOPass.OUTPUT.Default;ao.blendIntensity=.85;
      ao.updateGtaoMaterial({radius:.6,distanceExponent:1.4,thickness:1.2,scale:1,samples:16,distanceFallOff:1,screenSpaceRadius:false});
      // contact shade is soft: worked out at half width and height (a quarter of the dots) and spread back over the full picture
      const aoSize=ao.setSize.bind(ao);ao.setSize=(w,h)=>aoSize(Math.max(1,Math.round(w*.5)),Math.max(1,Math.round(h*.5)));if(own)ao.setSize(s.x,s.y);
      ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:4,radiusExponent:1,rings:2,samples:16});
      // the AO pass redraws the scene with one normal material for its depth and normals: cut-out cards (palm fronds, foliage,
      // grilles), see-through glass and hidden-material meshes would come out solid and darken the sky as big slabs, so they sit
      // out of that pass (their own shading is unchanged)
      const skipAO=m=>m&&(Array.isArray(m)?m.some(skipAO):(m.alphaTest>0||m.transparent||m.colorWrite===false||m.visible===false||m.alphaMap||m.userData&&m.userData.noAO));
      const ov=ao.overrideVisibility.bind(ao);ao.overrideVisibility=function(){ov();this.scene.traverse(o=>{if(o.visible&&(o.isMesh||o.isSprite)&&(o.isSprite||skipAO(o.material)))o.visible=false;});};
      // the picture's own depth feeds the AO (it works the normals out from it), so the whole scene is no longer drawn a second time
      // for it: every object, every frame (owner, 2026-12-18: "fix the slowness"). ?ao=old = the old second drawing.
      if(own&&c.renderTarget2.depthTexture){ao.setGBuffer(c.renderTarget2.depthTexture);this.own=true;}
      c.addPass(ao);
      const bloom=this.bloom=new UnrealBloomPass(new THREE.Vector2(s.x,s.y),.32,.45,1.0);c.addPass(bloom);
      // three stops each blur at one sigma, so a small bright lamp glowed as a square: a full bell curve instead, a kernel wider each step
      for(const m of bloom.separableBlurMaterials){const R=m.uniforms.gaussianCoefficients.value.length,S=R/2.7,g=[];let sum=0;for(let i=0;i<R;i++){g[i]=Math.exp(-.5*i*i/(S*S));sum+=i?2*g[i]:g[i];}m.uniforms.gaussianCoefficients.value=g.map(v=>v/sum);}
      const sa=q.get('sharp')!=null?+q.get('sharp'):.3;
      if(q.get('finish')!=='0'){const f=this.grade=new FinishPass(Math.max(0,sa));f.uniforms.px.value.set(1/s.x,1/s.y);if(sa>0)this.sharp=f;c.addPass(f);}
      else{c.addPass(new OutputPass());
        const grade=this.grade=new ShaderPass(GRADE);c.addPass(grade);
        if(sa>0){const sh=this.sharp=new ShaderPass(SHARPEN);sh.uniforms.amount.value=sa;sh.uniforms.px.value.set(1/s.x,1/s.y);c.addPass(sh);}}
    }catch(e){this.fail(e);}
  }
  fail(e){if(!this.failed)console.warn('post effects off:',e&&e.message);this.failed=true;this.on=false;}
  // the AO pass reads the scene again for its normals; inside a building the city is hidden, so nothing extra is drawn
  // the scene and its passes run at k of the screen's size (smooth.js); the last pass spreads them over the whole screen
  scale(k){if(!this.on||k===this.k)return;this.k=k;this.setSize();}
  setSize(){if(!this.on)return;const s=this.r.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(this.k).round();this.composer.setPixelRatio(1);this.composer.setSize(s.x,s.y);if(this.sharp)this.sharp.uniforms.px.value.set(1/s.x,1/s.y);}
  render(){if(!this.on){this.r.render(this.scene,this.camera);return;}
    try{if(this.own){this.composer.readBuffer=this.composer.renderTarget2;this.composer.writeBuffer=this.composer.renderTarget1;}this.composer.render();}catch(e){this.fail(e);this.r.render(this.scene,this.camera);}}
  night(k){if(this.grade)this.grade.uniforms.night.value=k;if(this.bloom)this.bloom.threshold=1.9-.9*k;}   // by day only lamps, chrome and glass glow, never a white shirt
  stats(){return {k:this.k,on:this.on,failed:this.failed,grade:!!(this.on&&this.grade),passes:this.on?this.composer.passes.map(p=>p.constructor.name):[]};}
}

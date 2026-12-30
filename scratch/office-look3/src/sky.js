import * as THREE from 'three';
// Tone mapping (owner, 2026-12-18: the Blender pictures look more real): Blender's previews use AgX, so the game does too (?tm=aces
// for the old look). three's ACES brightens by 1/0.6 inside the curve and AgX doesn't, so AgX (with the look below) gets TM_GAIN 1.4: measured to land at the old brightness and colour (mean luminance 118 vs 117).
const TM=new URLSearchParams(location.search).get('tm')==='aces'?'aces':'agx';
export const TM_GAIN=TM==='agx'?+(new URLSearchParams(location.search).get('tmgain')||1.4):1;
// Blender's previews use AgX with the "Medium High Contrast" look; three's AgX has no look, so one is put in its marked spot: a power
// curve and a saturation lift on the sigmoid's output, as Blender's looks do (Filament's "punchy" is power 1.35 / sat 1.4; this sits
// between it and none, measured against the Blender pictures by eye). ?agxlook=0 turns it off.
const LOOK=new URLSearchParams(location.search).get('agxlook')!=='0';
if(LOOK&&THREE.ShaderChunk.tonemapping_pars_fragment.includes('agxDefaultContrastApprox( color );'))   // the build strips GLSL comments, so anchor on code
  THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('agxDefaultContrastApprox( color );',
    'agxDefaultContrastApprox( color );\n{ color = pow( max( color, 0.0 ), vec3( 1.2 ) ); float l2 = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = l2 + 1.25 * ( color - l2 ); }');

const ENV_HDR=new URLSearchParams(location.search).get('env')!=='grad',HDR_DAY=+(new URLSearchParams(location.search).get('hdrday')||1.05),HDR_NIGHT=+(new URLSearchParams(location.search).get('hdrnight')||.08);
export function toneMap(r){r.toneMapping=TM==='agx'?THREE.AgXToneMapping:THREE.ACESFilmicToneMapping;}
import {SHADOWS} from './quality.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {lerp,rng} from './util.js';
import {url,manager,later,track} from './stream.js';
const C=h=>new THREE.Color(h);
// Real life (owner, 2026-12-13: "the time and weather is supposed to mimic real life"): the clock is Eastern time, right now, and
// the weather is Waldorf, MD's live weather (Open-Meteo, free and keyless, the same source A.R.A.'s briefs use), read every 15 min.
const TZ='America/New_York',HOME={lat:38.6246,lon:-76.9391,name:'Waldorf, MD'};
export function etHour(d=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:TZ,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));
  return (+p.hour%24)+(+p.minute)/60+(+p.second)/3600;}
// WMO weather code -> how it looks: cloud 0-1, rain 0-1, snow 0-1, fog 0-1, storm (lightning)
function looks(code){const c=+code;
  if(c===0)return{cloud:0,label:'Clear'};if(c===1)return{cloud:.2,label:'Mostly clear'};if(c===2)return{cloud:.5,label:'Partly cloudy'};if(c===3)return{cloud:.9,label:'Overcast'};
  if(c===45||c===48)return{cloud:.8,fog:1,label:'Fog'};
  if(c>=51&&c<=57)return{cloud:.85,rain:.3,label:'Drizzle'};
  if(c>=61&&c<=67)return{cloud:.95,rain:c===61?.45:c===63?.7:1,label:c===61?'Light rain':c===65?'Heavy rain':'Rain'};
  if(c>=71&&c<=77)return{cloud:.95,snow:c===71?.4:c===75?1:.7,label:c===75?'Heavy snow':'Snow'};
  if(c>=80&&c<=82)return{cloud:.85,rain:c===80?.5:c===82?1:.75,label:'Showers'};
  if(c===85||c===86)return{cloud:.9,snow:.7,label:'Snow showers'};
  if(c>=95)return{cloud:1,rain:1,storm:1,label:'Thunderstorm'};
  return{cloud:.4,label:''};}
const GREY=new THREE.Color(.55,.58,.62),GREY_N=new THREE.Color(.06,.07,.09);
// hour, top, horizon, sunColor, sunIntensity, hemiSky, hemiGround, hemiInt, window glow
// Miami (owner, "GTA 6 Miami style"): a saturated cyan-blue sky over a pale, humid, slightly warm horizon all day, a long golden
// hour, and dusk that goes peach -> coral -> hot pink -> violet before the night's deep blue
const G_SKY=new THREE.Color('#5a6a8c'),G_GND=new THREE.Color('#3a3230'),G_MOON=new THREE.Color('#a9bbe0');
const KEYS=[
 [0,'#04060d','#1d1a1f','#a9b6e0',.5,'#3c4256','#2c2620',.80,1.15],
 [5,'#0c1630','#3b3d68','#ffb08a',.25,'#2a3558','#161a28',.5,1.0],
 [6.2,'#4a5c98','#ff9a8c','#ffb07a',.9,'#8a90b8','#4a3a3a',.6,.65],
 [7.2,'#4f86c8','#ffd2a8','#ffd2a0',1.7,'#c9c8dc','#7a6452',.75,.3],
 [8.5,'#2a64a8','#b4cbd8','#ffe6c0',3.0,'#cfdcf0','#8c7c66',.66,.1],
 [12,'#1a58a8','#9fc0d8','#fff3df',3.7,'#d4e0f2','#93836a',.70,0],
 [16.3,'#245fa8','#c3cdce','#ffe2b4',3.4,'#cdd8ec','#8c7a60',.66,.05],
 [17.6,'#4a7cc4','#ffd29c','#ffc27a',2.0,'#d2c8cc','#7c6450',.8,.12],
 [18.4,'#55609e','#ff9c6c','#ff9058',1.3,'#b49cbc','#5c4438',.68,.4],
 [19.0,'#3a3a86','#ff6f92','#ff6a5a',.7,'#7a5a96','#3a2632',.6,.7],
 [19.6,'#1d2460','#a8488c','#d0709c',.45,'#4a4480','#2a2032',.55,.9],
 [21,'#05080f','#241f24','#a9b6e0',.5,'#3c4256','#2c2620',.80,1.15],
 [24,'#04060d','#1d1a1f','#a9b6e0',.5,'#3c4256','#2c2620',.80,1.15]];
const K=KEYS.map(k=>({h:k[0],top:C(k[1]),hor:C(k[2]),sun:C(k[3]),si:k[4],hs:C(k[5]),hg:C(k[6]),hi:k[7],win:k[8]}));
export function skyAt(hour){let a=K[0],b=K[1];for(let i=0;i<K.length-1;i++){if(hour>=K[i].h&&hour<=K[i+1].h){a=K[i];b=K[i+1];break;}}
  const t=(hour-a.h)/(b.h-a.h||1);const o={top:a.top.clone().lerp(b.top,t),hor:a.hor.clone().lerp(b.hor,t),sun:a.sun.clone().lerp(b.sun,t),si:lerp(a.si,b.si,t),hs:a.hs.clone().lerp(b.hs,t),hg:a.hg.clone().lerp(b.hg,t),hi:lerp(a.hi,b.hi,t),win:lerp(a.win,b.win,t)};
  o.night=Math.max(0,Math.min(1,(o.win-.3)/.8));return o;}
// the clouds: drawn in the sky itself from a tile of noise (soft billows in one channel, torn edges in another), lit from the sun's side with grey
// undersides, thinning at the edges and toward the horizon. Before 2026-12-25 they were 44 flat smudges ("i mean the graphics and realism also").
let NOISE=null;function cloudNoise(){if(NOISE)return NOISE;const S=256,d=new Uint8Array(S*S*4),lat=(n,seed)=>{const g=new Float32Array(n*n);let s=seed;for(let i=0;i<g.length;i++){s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0;g[i]=((s^s>>>13)>>>0)/4294967296;}return (u,v)=>{const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const q=(p,o)=>g[((o%n+n)%n)*n+(p%n+n)%n];return (q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b;};};
  const A=[4,8,16,32,64].map((n,i)=>[lat(n,11+i),.5**i]),B=[8,16,32,64,128].map((n,i)=>[lat(n,91+i),.55**i]),f=(L,u,v,bil)=>{let s=0,w=0;for(const [q,k] of L){let t=q(u,v);if(bil)t=1-Math.abs(t*2-1);s+=t*k;w+=k;}return s/w;};
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const o=(j*S+i)*4;d[o]=255*Math.min(1,Math.max(0,(f(A,i/S,j/S)-.5)*2.1+.5));d[o+1]=255*f(B,i/S,j/S,true);d[o+3]=255;}
  const t=NOISE=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
export function skyMaterial(){return new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:C('#2f7fe0')},hor:{value:C('#bfdcf5')},sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:C('#fff')},night:{value:0},glow:{value:0},noise:{value:cloudNoise()},cover:{value:0},drift:{value:new THREE.Vector2()},cLit:{value:C('#fff')},cDark:{value:C('#8fa0b4')}},
  vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 vP;uniform vec3 top,hor,sunCol,sunDir;uniform float night,glow,cover;uniform vec2 drift;uniform vec3 cLit,cDark;uniform sampler2D noise;
   float cl(vec2 p){float a=texture2D(noise,p).r*.66+texture2D(noise,p*2.7+.37).r*.22;vec4 e=texture2D(noise,p*7.3-drift*.6);return a+e.g*.12+(texture2D(noise,p*.23+.61).r-.5)*.34;}
   float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
   void main(){vec3 d=normalize(vP);float y=max(d.y,0.);vec3 c=mix(hor,top,pow(y,.40));if(d.y<0.)c=hor*(1.+d.y*.5);
    float sd=max(dot(d,normalize(sunDir)),0.);c+=sunCol*(pow(sd,900.)*3.+pow(sd,18.)*.22);
    vec3 sh=normalize(vec3(sunDir.x,0.,sunDir.z)+1e-4);float az=max(dot(normalize(vec3(d.x,0.,d.z)+1e-4),sh),0.);
    c+=sunCol*glow*pow(az,3.)*.55*exp(-y*6.);                     // the sunset band: warm along the horizon under the sun
    c=mix(c,hor*1.04,smoothstep(.13,0.,y)*.30*(1.-night));          // humid haze thickens the horizon
    vec3 q=d*170.,qi=floor(q);float hs=h(qi),st=step(.9955,hs);vec3 qo=fract(q)-.5-(vec3(h(qi+3.1),h(qi+7.7),h(qi+1.9))-.5)*.5;c+=vec3(1.,.96,.9)*st*exp(-dot(qo,qo)*90.)*(.25+.9*fract(hs*911.))*night*smoothstep(.08,.4,d.y);   // round, unequal stars
    if(cover>0.&&d.y>.004){vec2 p=d.xz/(d.y+.10)*.055+drift;float a=cl(p),th=mix(.80,.30,cover),dn=smoothstep(th,th+.13,a);
     if(dn>.001){vec2 sd2=normalize(sunDir.xz+1e-4)*.010;float lit=clamp(.62+(a-cl(p+sd2))*5.5,0.,1.),core=smoothstep(th+.04,th+.36,a);
      vec3 k=mix(cDark,cLit,clamp(lit*(1.-core*.55)+.10,0.,1.));k+=sunCol*pow(sd,10.)*(1.-core)*.45;
      k=mix(k,hor,smoothstep(.17,.0,d.y)*.70);c=mix(c,k,dn*smoothstep(.004,.10,d.y)*mix(.94,.80,night));}}
    gl_FragColor=vec4(c,1.);}`});}
// look test 2's office light: warm sun, blue-sky / warm-floor fill (night: its blue-violet values)
const WARM=new THREE.Color(0xfff1d6),FILL_SKY=new THREE.Color(0xbcd6ff),FILL_GND=new THREE.Color(0x8a7a68),NIGHT_SKY=new THREE.Color(0x2a3a66),NIGHT_GND=new THREE.Color(0x1a1420);
const ROOM_SUN=1.05,ROOM_C=new THREE.Color(1,.90,.76);
// a soft round flake
let FLAKE=null;const flake=()=>{if(FLAKE)return FLAKE;const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d'),r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.4,'rgba(255,255,255,.75)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,32,32);return FLAKE=new THREE.CanvasTexture(c);};
export class Sky{
  constructor(scene,renderer,mobile){this.scene=scene;this.renderer=renderer;this.mobile=mobile;this.hour=etHour();this.auto=true;this.real=true;this.speed=.04; // real: Eastern time now; auto without real (?t / tests): game hours per real second
    this.wx={cloud:0,rain:0,snow:0,fog:0,storm:0,label:'',temp:null};this.outdoor=true;this.flash=0;this.fetchWeather();setInterval(()=>this.fetchWeather(),15*60e3);
    this.mat=skyMaterial();this.dome=new THREE.Mesh(new THREE.SphereGeometry(2300,24,12),this.mat);this.dome.renderOrder=-10;this.dome.userData.reachAll=true;this.dome.frustumCulled=false;scene.add(this.dome);
    this.sunL=new THREE.DirectionalLight(0xffffff,2);this.sunL.castShadow=SHADOWS;scene.add(this.sunL,this.sunL.target);
    if(SHADOWS){const ms=mobile?2048:4096;this.sunL.shadow.mapSize.set(ms,ms);const s=this.sunL.shadow.camera;Object.assign(s,{left:-46,right:46,top:46,bottom:-46,near:1,far:260});this.sunL.shadow.bias=-.0004;this.sunL.shadow.normalBias=.04;}
    this.hemi=new THREE.HemisphereLight(0xffffff,0x888888,.9);scene.add(this.hemi);
    scene.fog=new THREE.FogExp2(0xd8eef0,.0016);   // Miami's humid haze
    this.win=1;
    // Inside the office: look test 2's lighting (owner 2026-12-12: 415's office looked flat next to it): a real photo sky for
    // reflections (day / night, listed in window.__PACK) and its warm sun + soft fill, still following the clock. The city keeps its own.
    // Only the office uses them, so they load right after the start set (stream.later), or at once if he rides up first.
    this.interior=false;this.hdr={};later(()=>this.loadHdr());
    this.envScene=new THREE.Scene();this.envMat=skyMaterial();this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50,16,8),this.envMat));this.pm=new THREE.PMREMGenerator(renderer);this.envHour=-99;
    this.set(this.hour,true);}
  // Gotham (gotham.js): it is never day there and it rains about seven hours in ten, in spells of twenty-odd minutes everyone shares
  setGloom(on){on=!!on;if(!!this.gloom===on)return;this.gloom=on;this.envHour=-99;this.set(this.hour,true);}
  get wxNow(){if(!this.gloom)return this.wx;const k=Math.floor(Date.now()/(23*60e3)),f=Math.abs(Math.sin(k*127.1+3.7)*43758.5453)%1,g=Math.abs(Math.sin(k*311.7+1.3)*24634.6345)%1,r=this.gloomRain??(f<.7?.55+g*.45:0);return {cloud:.92,rain:r,snow:0,fog:r?.05:.12,storm:r>.85?1:0,wind:6,label:r?'Rain':'Overcast'};}
  set(h,force){this.hour=((h%24)+24)%24;const H=this.gloom&&this.hour>4.4&&this.hour<20.6?20.6:this.hour;const s=skyAt(H);this.s=s;const a=(H-6)/12*Math.PI;const day=H>5.2&&H<19.8;
    const dir=day?new THREE.Vector3(-Math.cos(a)*.9,Math.sin(a),-.35):new THREE.Vector3(.4,.7,.3);dir.normalize();this.dir=dir;
    for(const m of [this.mat,this.envMat]){m.uniforms.top.value.copy(s.top);m.uniforms.hor.value.copy(s.hor);m.uniforms.sunDir.value.copy(dir);m.uniforms.sunCol.value.copy(s.sun).multiplyScalar(day?1:.35);m.uniforms.night.value=s.night;m.uniforms.glow.value=day?Math.max(0,1-s.si/2.2):0;}
    this.sunL.color.copy(s.sun);this.sunL.intensity=s.si;this.lastSi=s.si;this.hemi.color.copy(s.hs);this.hemi.groundColor.copy(s.hg);this.hemi.intensity=s.hi;
    this.scene.fog.color.copy(s.hor).lerp(s.top,.12);this.win=s.win;
    {const w=this.wxNow,g=Math.min(1,w.cloud*.75+w.rain*.25+w.snow*.2+w.fog*.3),grey=GREY.clone().lerp(GREY_N,s.night);
      if(g>0){for(const m of [this.mat,this.envMat]){m.uniforms.top.value.lerp(grey,g*.8);m.uniforms.hor.value.lerp(grey,g*.7);m.uniforms.sunCol.value.multiplyScalar(1-g*.85);}
        this.sunL.intensity*=1-g*.75;this.hemi.color.lerp(grey,g*.5);this.scene.fog.color.lerp(grey,g*.7);}
      this.scene.fog.density=.0016*(this.air??1)*(1+g*.7+w.fog*9+(w.rain+w.snow)*3);
      // Gotham's own night: the city's light thrown back by the cloud, and a cold moon behind it, so a man in black can be seen against the street
      if(this.gloom){this.hemi.intensity=Math.max(this.hemi.intensity,3.4);this.hemi.color.lerp(G_SKY,.7);this.hemi.groundColor.lerp(G_GND,.7);this.sunL.intensity=Math.max(this.sunL.intensity,2.6);this.sunL.color.lerp(G_MOON,.7);}
      if(this.flash>0){this.hemi.intensity+=this.flash*3;this.sunL.intensity+=this.flash*2;}}
    {const u=this.mat.uniforms,w=this.wxNow;u.cover.value=Math.min(1,.26+.74*w.cloud);const grey=GREY.clone().lerp(GREY_N,s.night);
      u.cLit.value.setRGB(1.25,1.25,1.25).lerp(s.sun,.40).lerp(s.hor,.08).lerp(s.top.clone().lerp(s.hor,.6),s.night*.92).lerp(grey,w.cloud*.45);u.cDark.value.copy(s.top).lerp(s.hor,.55).multiplyScalar(.72).lerp(new THREE.Color(.40,.44,.50),.35*(1-s.night)).lerp(grey,w.cloud*.45);}
    if(this.interior&&(this.hdr.day||this.hdr.night)){const n=s.night,env=(n>.5?this.hdr.night:this.hdr.day)||this.hdr.day||this.hdr.night;
      if(this.scene.environment!==env){if(this.scene.environment&&!this.isHdr(this.scene.environment))this.scene.environment.dispose();this.scene.environment=env;}
      this.scene.environmentIntensity=.9+(.45-.9)*n;this.envHour=-99;
      this.sunL.color.copy(s.sun).lerp(WARM,1-n);this.sunL.intensity=Math.min(2.2,s.si*.85)*(1-Math.min(1,this.wxNow.cloud*.6+this.wxNow.rain*.2));   // matches look test 2 on the floor (measured: open roof here, so a touch under its 2.4), dims with the clock
      this.hemi.color.copy(FILL_SKY).lerp(NIGHT_SKY,n);this.hemi.groundColor.copy(FILL_GND).lerp(NIGHT_GND,n);this.hemi.intensity=.4+(.25-.4)*n;
      this.renderer.toneMappingExposure=.9*TM_GAIN;return;}
    this.renderer.toneMappingExposure=.95*TM_GAIN;
    if(this.under){const k=['roomEnv','warmEnv','caveEnv'][this.under-1],env=this[k]||(this[k]=this.under===3?this.makeCaveEnv():this.under===2?this.makeWarmEnv():this.makeRoomEnv());if(this.scene.environment!==env){if(this.scene.environment&&!this.isHdr(this.scene.environment))this.scene.environment.dispose();this.scene.environment=env;}this.envHour=-99;return;}
    // outdoors (owner, 2026-12-18: "the in game photos drop realness"): cars, glass and wet paint reflect a real photographed sky
    // (the HDRIs Blender lights the studio with) instead of a painted gradient; day by day, night by night, dimmed with the light.
    // The gradient stays until they load, and on ?env=grad.
    if(ENV_HDR&&this.hdrOut&&(this.hdrOut.day||this.hdrOut.night)){const n=s.night,o=this.hdrOut,env=(n>.5?o.night:o.day)||o.day||o.night;
      if(this.scene.environment!==env){if(this.scene.environment&&!this.isHdr(this.scene.environment))this.scene.environment.dispose();this.scene.environment=env;}
      this.envHour=-99;return;}
    if(force||Math.abs(this.hour-this.envHour)>.6){this.envHour=this.hour;const e=this.pm.fromScene(this.envScene,0,1,100);if(this.scene.environment&&!this.isHdr(this.scene.environment))this.scene.environment.dispose();this.scene.environment=e.texture;this.scene.environmentIntensity=.25+.55*(1-s.night);}}
  loadHdr(){if(this.hdrP)return this.hdrP;
    return this.hdrP=track(Promise.all(['day','night'].map(k=>new Promise(res=>{const u=url('assets/ph/hdri/'+k+'.hdr');if(!u)return res();
      new RGBELoader(manager).setDataType(THREE.FloatType).load(u,t=>{t.mapping=THREE.EquirectangularReflectionMapping;this.hdr[k]=this.pm.fromEquirectangular(t).texture;
        // outdoors gets its own copy dimmed in the pixels (three r160 has no scene.environmentIntensity): HDR_DAY / HDR_NIGHT
        if(ENV_HDR){const d=t.image.data,f=k==='night'?HDR_NIGHT:HDR_DAY;for(let i=0;i<d.length;i++)if((i&3)!==3)d[i]=Math.min(d[i]*f,4000);   /* the sun pixel would overflow the half-float maps */t.needsUpdate=true;this.hdrOut=this.hdrOut||{};this.hdrOut[k]=this.pm.fromEquirectangular(t).texture;}
        t.dispose();this.set(this.hour,true);res();},undefined,e=>{console.warn('office sky failed',k,e&&e.message);res();});}))));}
  isHdr(t){const o=this.hdrOut||{};return t===this.roomEnv||t===this.warmEnv||t===this.hdr.day||t===this.hdr.night||t===o.day||t===o.night;}
  // the lab under S.T.E.P.H.A.N.I.E.'s house has no sky: its mirrors, floors and steel reflect a pale room with rows of light panels instead
  setUnder(on){on=on||0;if((this.under||0)===on)return;this.under=on;this.envHour=-99;this.set(this.hour,true);}
  makeRoomEnv(){const sc=new THREE.Scene(),geo=new THREE.BoxGeometry(1,1,1),add=(c,k,x,y,z,w,h,d,side)=>{const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:side||THREE.FrontSide}));m.position.set(x,y,z);m.scale.set(w,h,d);sc.add(m);};
    add('#d5dae2',.34,0,1.2,0,26,6.4,18,THREE.BackSide);add('#c9ced6',.2,0,-1.9,0,25.8,.1,17.8);                         // walls, floor
    for(let i=-2;i<=2;i++)for(const z of [-5,0,5])add('#fff6ea',4.6,i*4.8,4.3,z,3.0,.1,.7);                                // ceiling panels
    for(const s of [-1,1]){add('#8d96a3',.3,s*12.9,.1,0,.1,.12,17);add('#ff9ccb',1.6,s*12.85,3.2,0,.1,.07,17);for(let z=-6;z<=6;z+=3)add('#6d7683',.18,s*12.92,1,z,.06,5,.05);for(let x=-10;x<=10;x+=4)add('#6d7683',.18,x,1,s*8.92,.05,5,.06);}   // rail, a pink line, panel joints
    const t=this.pm.fromScene(sc,.01,.1,60).texture;sc.traverse(o=>{if(o.material)o.material.dispose();});geo.dispose();return t;}
  // inside the country club: polished wood, leather and brass reflect cream walls, a pale ceiling with soft lamps, a wood floor and a row of tall windows
  // (the open sky put a bright band on everything below eye height)
  makeWarmEnv(){const sc=new THREE.Scene(),geo=new THREE.BoxGeometry(1,1,1),add=(c,k,x,y,z,w,h,d,side)=>{const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:side||THREE.FrontSide}));m.position.set(x,y,z);m.scale.set(w,h,d);sc.add(m);};
    add('#e4d8c2',.5,0,.9,0,18,5.2,13,THREE.BackSide);add('#6d4a31',.42,0,-1.6,0,17.9,.1,12.9);add('#f2ebdf',.72,0,3.42,0,17.9,.1,12.9);
    for(let i=-1;i<=1;i++)for(const z of [-3,3])add('#ffe3bd',6,i*5.4,3.3,z,1.5,.08,1.5);
    for(let i=-2;i<=2;i++)add('#dfeefc',1.9,i*3.3,.7,-6.4,1.5,3.6,.08);for(const s of [-1,1])for(const z of [-3,2])add('#dfeefc',1.3,s*8.9,.7,z,.08,3.2,1.5);
    for(let i=-4;i<=4;i++)add('#4d3322',.3,i*2,3.2,0,.22,.3,12.8);add('#4d3322',.3,0,-.4,6.42,17.8,.1,.08);
    const t=this.pm.fromScene(sc,.03,.1,60).texture;sc.traverse(o=>{if(o.material)o.material.dispose();});geo.dispose();return t;}
  // under the hill (the Ossuary, marchesPlan.js): black stone with a few candles in it, so nothing down there shines with a sky it cannot see
  makeCaveEnv(){const sc=new THREE.Scene(),geo=new THREE.BoxGeometry(1,1,1),add=(c,k,x,y,z,w,h,d,side)=>{const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:side||THREE.FrontSide}));m.position.set(x,y,z);m.scale.set(w,h,d);sc.add(m);};
    add('#3a3128',.62,0,.9,0,9,5,14,THREE.BackSide);add('#2a2520',.40,0,-1.5,0,8.9,.1,13.9);for(const [x,z] of [[-3.6,-5],[3.7,-1.5],[-3.7,2.5],[3.5,5.6]])for(let i=0;i<3;i++)add('#ffb060',5.5,x+(i-1)*.25,-.5+.18*i,z,.09,.22,.09);
    const t=this.pm.fromScene(sc,.02,.1,60).texture;sc.traverse(o=>{if(o.material)o.material.dispose();});geo.dispose();return t;}
  setRoom(on){if(!!this.room===on)return;this.room=on;this.set(this.hour,true);}
  setInterior(on){if(this.interior===on)return;this.interior=on;if(on)this.loadHdr();this.envHour=-99;this.set(this.hour,true);}
  async fetchWeather(){try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat}&longitude=${HOME.lon}&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=${encodeURIComponent(TZ)}`);
      if(!r.ok)throw new Error('weather '+r.status);const c=(await r.json()).current||{};const l=looks(c.weather_code);
      if(this.forced)return;this.wx={cloud:Math.max(l.cloud||0,(+c.cloud_cover||0)/100),rain:l.rain||0,snow:l.snow||0,fog:l.fog||0,storm:l.storm||0,label:l.label,temp:c.temperature_2m==null?null:Math.round(c.temperature_2m),wind:+c.wind_speed_10m||0,at:Date.now()};
      this.set(this.hour,true);}catch(e){console.warn('weather failed',e&&e.message);}}   // keeps the last reading; clear sky until the first
  // ?wx=rain|snow|storm|fog|clear tries a look in a browser
  forceWeather(k){const m={clear:0,rain:63,snow:73,storm:95,fog:45,cloudy:3}[k];if(m==null)return;this.forced=true;const l=looks(m);this.wx={cloud:l.cloud||0,rain:l.rain||0,snow:l.snow||0,fog:l.fog||0,storm:l.storm||0,label:l.label,temp:null};this.fetchWeather=async()=>{};this.set(this.hour,true);}
  setOutdoor(on){this.outdoor=on;if(this.precip)this.precip.visible=false;}
  // rain streaks / snowflakes in a box that travels with the camera (outdoors only)
  precipTick(dt,cam){const w=this.wxNow,amt=Math.max(w.rain,w.snow);
    if(!this.outdoor||this.under||amt<=0){if(this.precip)this.precip.visible=false;return;}
    const snow=w.snow>w.rain,N=Math.round((this.mobile?1800:4200)*amt);
    if(!this.precip||this.precip.userData.snow!==snow||this.precip.userData.n!==N){if(this.precip){this.scene.remove(this.precip);this.precip.geometry.dispose();this.precip.material.dispose();}
      // each drop keeps its starting place; the graphics chip moves it (2026-12-25: 4,200 of them were moved here and sent over every frame)
      const g=new THREE.BufferGeometry(),K=snow?1:2,pos=new Float32Array(N*K*3),own=new Float32Array(N*K*2),R=rng(9);
      for(let i=0;i<N;i++){const x=R()*70,y=R()*40,z=R()*70,q=R();for(let k=0;k<K;k++){pos.set([x,y,z],(i*K+k)*3);own.set([q,k],(i*K+k)*2);}}
      g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aOwn',new THREE.BufferAttribute(own,2));
      const m=snow?new THREE.PointsMaterial({map:flake(),color:0xffffff,size:.13,transparent:true,opacity:.92,depthWrite:false}):new THREE.LineBasicMaterial({color:0xaec4dc,transparent:true,opacity:.42,depthWrite:false});
      const U=this.dropU={uT:{value:0},uW:{value:0},uC:{value:new THREE.Vector3()}};
      m.onBeforeCompile=q=>{Object.assign(q.uniforms,U);q.vertexShader='attribute vec2 aOwn;uniform float uT,uW;uniform vec3 uC;\n'+q.vertexShader.replace('#include <begin_vertex>',snow?
        'vec3 dp=position;dp.y-=uT*(1.5+1.3*aOwn.x);dp.x+=uW*uT+.35*sin(uT*(.7+aOwn.x)+aOwn.x*40.);dp.z+=.3*cos(uT*(.6+aOwn.x*.8)+aOwn.x*70.);vec3 transformed=mod(dp-uC,vec3(70.,40.,70.))-vec3(35.,20.,35.);':
        'vec3 dp=position;dp.y-=uT*(23.+6.*aOwn.x);dp.x+=uW*uT*3.;vec3 transformed=mod(dp-uC,vec3(70.,40.,70.))-vec3(35.,20.,35.);transformed+=aOwn.y*vec3(uW*.09,-.75,0.);');
        if(snow)q.vertexShader=q.vertexShader.replace('gl_PointSize = size;','gl_PointSize = size*(.45+1.1*aOwn.x*aOwn.x);');};
      this.precip=snow?new THREE.Points(g,m):new THREE.LineSegments(g,m);
      this.precip.name=snow?'snow':'rain';this.precip.frustumCulled=false;this.precip.userData={snow,n:N};this.scene.add(this.precip);}
    const p=this.precip,U=this.dropU,c=cam.position;U.uT.value=(U.uT.value+dt)%3600;U.uW.value=(w.wind||0)*.05;U.uC.value.set(c.x,c.y,c.z);p.position.copy(c);p.visible=true;}
  update(dt,focus,renderCam){if(this.real&&this.auto)this.set(etHour());else if(this.auto)this.set(this.hour+dt*this.speed);
    if(this.wxNow.storm&&this.outdoor&&!this.under){if(this.flash>0)this.flash=Math.max(0,this.flash-dt*4);else if(Math.random()<dt/9)this.flash=1;}else this.flash=0;
    this.precipTick(dt,renderCam);
    this.dome.position.copy(renderCam.position);
    this.sunL.position.set(focus.x+this.dir.x*120,focus.y+this.dir.y*120+10,focus.z+this.dir.z*120);this.sunL.target.position.copy(focus);this.sunL.target.updateMatrixWorld();
    // in a home the light comes from the ceiling: from nearly overhead, so the furniture's shadow sits under it (the sun came in slantwise through walls that aren't drawn)
    if(this.room){this.outK=Math.max(.05,this.lastSi)/ROOM_SUN;this.sunL.position.set(focus.x+9,focus.y+120,focus.z+13);this.sunL.intensity=ROOM_SUN;this.sunL.color.copy(ROOM_C);}
    this.mat.uniforms.drift.value.x=(this.mat.uniforms.drift.value.x+dt*.00022)%1;this.mat.uniforms.drift.value.y=(this.mat.uniforms.drift.value.y+dt*.00009)%1;}
}

import * as THREE from 'three';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {lerp,rng} from './util.js';
import {cloudTex} from './textures.js';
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
const KEYS=[
 [0,'#050b1e','#16203d','#8fa8ff',.35,'#1b2a52','#0b0f1c',.5,1.15],
 [5,'#0c1630','#3b3d68','#ffb08a',.25,'#2a3558','#161a28',.5,1.0],
 [6.3,'#46709c','#f0a77c','#ffc58a',1.1,'#8aa6c8','#4a4036',.65,.6],
 [8.5,'#3f86d4','#b9d6ee','#fff0d8',2.2,'#dbe6f8','#9c8c74',.85,.1],
 [12,'#2f7fe0','#bfdcf5','#fffaf0',2.8,'#e6eefc','#a39478',.95,0],
 [16.5,'#3a82d2','#c8dcee','#fff0d0',2.5,'#dde6f6','#9c8c72',.9,.05],
 [18.3,'#4d6aa8','#f3b07c','#ffb070',1.6,'#9aa8c8','#5a4a3a',.7,.45],
 [19.6,'#1d2c5e','#c0627a','#ff8a6a',.5,'#4a4a7a','#2a2230',.55,.9],
 [21,'#080f26','#1f2748','#8fa8ff',.35,'#1b2a52','#0b0f1c',.5,1.15],
 [24,'#050b1e','#16203d','#8fa8ff',.35,'#1b2a52','#0b0f1c',.5,1.15]];
const K=KEYS.map(k=>({h:k[0],top:C(k[1]),hor:C(k[2]),sun:C(k[3]),si:k[4],hs:C(k[5]),hg:C(k[6]),hi:k[7],win:k[8]}));
export function skyAt(hour){let a=K[0],b=K[1];for(let i=0;i<K.length-1;i++){if(hour>=K[i].h&&hour<=K[i+1].h){a=K[i];b=K[i+1];break;}}
  const t=(hour-a.h)/(b.h-a.h||1);const o={top:a.top.clone().lerp(b.top,t),hor:a.hor.clone().lerp(b.hor,t),sun:a.sun.clone().lerp(b.sun,t),si:lerp(a.si,b.si,t),hs:a.hs.clone().lerp(b.hs,t),hg:a.hg.clone().lerp(b.hg,t),hi:lerp(a.hi,b.hi,t),win:lerp(a.win,b.win,t)};
  o.night=Math.max(0,Math.min(1,(o.win-.3)/.8));return o;}
export function skyMaterial(){return new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:C('#2f7fe0')},hor:{value:C('#bfdcf5')},sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:C('#fff')},night:{value:0}},
  vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 vP;uniform vec3 top,hor,sunCol,sunDir;uniform float night;
   float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
   void main(){vec3 d=normalize(vP);float y=max(d.y,0.);vec3 c=mix(hor,top,pow(y,.55));if(d.y<0.)c=hor*(1.+d.y*.5);
    float sd=max(dot(d,normalize(sunDir)),0.);c+=sunCol*(pow(sd,900.)*3.+pow(sd,18.)*.22);
    vec3 q=floor(d*260.);float s=step(.9965,h(q))*night*smoothstep(.05,.3,d.y);c+=vec3(s);
    gl_FragColor=vec4(c,1.);}`});}
// look test 2's office light: warm sun, blue-sky / warm-floor fill (night: its blue-violet values)
const WARM=new THREE.Color(0xfff1d6),FILL_SKY=new THREE.Color(0xbcd6ff),FILL_GND=new THREE.Color(0x8a7a68),NIGHT_SKY=new THREE.Color(0x2a3a66),NIGHT_GND=new THREE.Color(0x1a1420);
export class Sky{
  constructor(scene,renderer,mobile){this.scene=scene;this.renderer=renderer;this.mobile=mobile;this.hour=etHour();this.auto=true;this.real=true;this.speed=.04; // real: Eastern time now; auto without real (?t / tests): game hours per real second
    this.wx={cloud:0,rain:0,snow:0,fog:0,storm:0,label:'',temp:null};this.outdoor=true;this.flash=0;this.fetchWeather();setInterval(()=>this.fetchWeather(),15*60e3);
    this.mat=skyMaterial();this.dome=new THREE.Mesh(new THREE.SphereGeometry(2300,24,12),this.mat);this.dome.renderOrder=-10;this.dome.frustumCulled=false;scene.add(this.dome);
    this.sunL=new THREE.DirectionalLight(0xffffff,2);this.sunL.castShadow=!mobile;scene.add(this.sunL,this.sunL.target);
    if(!mobile){this.sunL.shadow.mapSize.set(1536,1536);const s=this.sunL.shadow.camera;Object.assign(s,{left:-46,right:46,top:46,bottom:-46,near:1,far:260});this.sunL.shadow.bias=-.0004;this.sunL.shadow.normalBias=.04;}
    this.hemi=new THREE.HemisphereLight(0xffffff,0x888888,.9);scene.add(this.hemi);
    scene.fog=new THREE.FogExp2(0xbfdcf5,.00105);
    this.win=1;this.clouds=[];const r=rng(77);const n=mobile?26:44;
    for(let i=0;i<n;i++){const m=new THREE.SpriteMaterial({map:cloudTex(i%6+1),transparent:true,depthWrite:false,fog:false,opacity:.85});const s=new THREE.Sprite(m);
      const a=r()*Math.PI*2,d=300+r()*1500,y=150+r()*320;s.position.set(Math.cos(a)*d,y,Math.sin(a)*d);const w=280+r()*520;s.scale.set(w,w*.42,1);s.userData.v=3+r()*5;scene.add(s);this.clouds.push(s);}
    // Inside the office: look test 2's lighting (owner 2026-12-12: 415's office looked flat next to it): a real photo sky for
    // reflections (day / night, listed in window.__PACK) and its warm sun + soft fill, still following the clock. The city keeps its own.
    // Only the office uses them, so they load right after the start set (stream.later), or at once if he rides up first.
    this.interior=false;this.hdr={};later(()=>this.loadHdr());
    this.envScene=new THREE.Scene();this.envMat=skyMaterial();this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50,16,8),this.envMat));this.pm=new THREE.PMREMGenerator(renderer);this.envHour=-99;
    this.set(this.hour,true);}
  set(h,force){this.hour=((h%24)+24)%24;const s=skyAt(this.hour);this.s=s;const a=(this.hour-6)/12*Math.PI;const day=this.hour>5.2&&this.hour<19.8;
    const dir=day?new THREE.Vector3(-Math.cos(a)*.9,Math.sin(a),-.35):new THREE.Vector3(.4,.7,.3);dir.normalize();this.dir=dir;
    for(const m of [this.mat,this.envMat]){m.uniforms.top.value.copy(s.top);m.uniforms.hor.value.copy(s.hor);m.uniforms.sunDir.value.copy(dir);m.uniforms.sunCol.value.copy(s.sun).multiplyScalar(day?1:.35);m.uniforms.night.value=s.night;}
    this.sunL.color.copy(s.sun);this.sunL.intensity=s.si;this.hemi.color.copy(s.hs);this.hemi.groundColor.copy(s.hg);this.hemi.intensity=s.hi;
    this.scene.fog.color.copy(s.hor).lerp(s.top,.12);this.win=s.win;
    {const w=this.wx,g=Math.min(1,w.cloud*.75+w.rain*.25+w.snow*.2+w.fog*.3),grey=GREY.clone().lerp(GREY_N,s.night);
      if(g>0){for(const m of [this.mat,this.envMat]){m.uniforms.top.value.lerp(grey,g*.8);m.uniforms.hor.value.lerp(grey,g*.7);m.uniforms.sunCol.value.multiplyScalar(1-g*.85);}
        this.sunL.intensity*=1-g*.75;this.hemi.color.lerp(grey,g*.5);this.scene.fog.color.lerp(grey,g*.7);}
      this.scene.fog.density=.00105*(1+g*2.5+w.fog*9+(w.rain+w.snow)*3);
      if(this.flash>0){this.hemi.intensity+=this.flash*3;this.sunL.intensity+=this.flash*2;}}
    const cc=new THREE.Color(1,1,1).lerp(s.hor,.55).lerp(new THREE.Color(.15,.17,.25),s.night*.8).lerp(GREY.clone().multiplyScalar(.8).lerp(GREY_N,s.night),this.wx.cloud*.6);
    const shown=Math.round(this.clouds.length*(.25+.75*Math.max(this.wx.cloud,.15)));this.clouds.forEach((c,i)=>{c.material.color.copy(cc);c.visible=i<shown;c.material.opacity=.6+.35*this.wx.cloud;});
    if(this.interior&&(this.hdr.day||this.hdr.night)){const n=s.night,env=(n>.5?this.hdr.night:this.hdr.day)||this.hdr.day||this.hdr.night;
      if(this.scene.environment!==env){if(this.scene.environment&&!this.isHdr(this.scene.environment))this.scene.environment.dispose();this.scene.environment=env;}
      this.scene.environmentIntensity=.9+(.45-.9)*n;this.envHour=-99;
      this.sunL.color.copy(s.sun).lerp(WARM,1-n);this.sunL.intensity=Math.min(2.2,s.si*.85)*(1-Math.min(1,this.wx.cloud*.6+this.wx.rain*.2));   // matches look test 2 on the floor (measured: open roof here, so a touch under its 2.4), dims with the clock
      this.hemi.color.copy(FILL_SKY).lerp(NIGHT_SKY,n);this.hemi.groundColor.copy(FILL_GND).lerp(NIGHT_GND,n);this.hemi.intensity=.4+(.25-.4)*n;
      this.renderer.toneMappingExposure=.9;return;}
    this.renderer.toneMappingExposure=.95;
    if(force||Math.abs(this.hour-this.envHour)>.6){this.envHour=this.hour;const e=this.pm.fromScene(this.envScene,0,1,100);if(this.scene.environment&&!this.isHdr(this.scene.environment))this.scene.environment.dispose();this.scene.environment=e.texture;this.scene.environmentIntensity=.25+.55*(1-s.night);}}
  loadHdr(){if(this.hdrP)return this.hdrP;
    return this.hdrP=track(Promise.all(['day','night'].map(k=>new Promise(res=>{const u=url('assets/ph/hdri/'+k+'.hdr');if(!u)return res();
      new RGBELoader(manager).load(u,t=>{t.mapping=THREE.EquirectangularReflectionMapping;this.hdr[k]=this.pm.fromEquirectangular(t).texture;t.dispose();if(this.interior)this.set(this.hour,true);res();},undefined,e=>{console.warn('office sky failed',k,e&&e.message);res();});}))));}
  isHdr(t){return t===this.hdr.day||t===this.hdr.night;}
  setInterior(on){if(this.interior===on)return;this.interior=on;if(on)this.loadHdr();this.envHour=-99;this.set(this.hour,true);}
  async fetchWeather(){try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat}&longitude=${HOME.lon}&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=${encodeURIComponent(TZ)}`);
      if(!r.ok)throw new Error('weather '+r.status);const c=(await r.json()).current||{};const l=looks(c.weather_code);
      this.wx={cloud:Math.max(l.cloud||0,(+c.cloud_cover||0)/100),rain:l.rain||0,snow:l.snow||0,fog:l.fog||0,storm:l.storm||0,label:l.label,temp:c.temperature_2m==null?null:Math.round(c.temperature_2m),wind:+c.wind_speed_10m||0,at:Date.now()};
      this.set(this.hour,true);}catch(e){console.warn('weather failed',e&&e.message);}}   // keeps the last reading; clear sky until the first
  // ?wx=rain|snow|storm|fog|clear tries a look in a browser
  forceWeather(k){const m={clear:0,rain:63,snow:73,storm:95,fog:45,cloudy:3}[k];if(m==null)return;const l=looks(m);this.wx={cloud:l.cloud||0,rain:l.rain||0,snow:l.snow||0,fog:l.fog||0,storm:l.storm||0,label:l.label,temp:null};this.fetchWeather=async()=>{};this.set(this.hour,true);}
  setOutdoor(on){this.outdoor=on;if(this.precip)this.precip.visible=false;}
  // rain streaks / snowflakes in a box that travels with the camera (outdoors only)
  precipTick(dt,cam){const w=this.wx,amt=Math.max(w.rain,w.snow);
    if(!this.outdoor||amt<=0){if(this.precip)this.precip.visible=false;return;}
    const snow=w.snow>w.rain,N=Math.round((this.mobile?1800:4200)*amt);
    if(!this.precip||this.precip.userData.snow!==snow||this.precip.userData.n!==N){if(this.precip){this.scene.remove(this.precip);this.precip.geometry.dispose();this.precip.material.dispose();}
      const g=new THREE.BufferGeometry(),pos=new Float32Array(N*(snow?3:6)),R=rng(9);
      for(let i=0;i<N;i++){const x=(R()-.5)*70,y=R()*40,z=(R()-.5)*70;if(snow)pos.set([x,y,z],i*3);else pos.set([x,y,z,x,y-.7,z],i*6);}
      g.setAttribute('position',new THREE.BufferAttribute(pos,3));
      this.precip=snow?new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:.14,transparent:true,opacity:.9,depthWrite:false})):new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xaec4dc,transparent:true,opacity:.45,depthWrite:false}));
      this.precip.frustumCulled=false;this.precip.userData={snow,n:N};this.scene.add(this.precip);}
    const p=this.precip,a=p.geometry.attributes.position.array,fall=(snow?2.2:26)*dt,drift=(w.wind||0)*.02*dt,st=snow?3:6,t=performance.now()/1000;
    for(let i=0;i<a.length;i+=st){let y=a[i+1]-fall;let dx=drift+(snow?Math.sin(t+i)*.01:0);if(y<0)y+=40;a[i]+=dx;a[i+1]=y;if(!snow){a[i+3]=a[i]+drift*3;a[i+4]=y-.7;}
      if(a[i]>35)a[i]-=70;else if(a[i]<-35)a[i]+=70;if(!snow){a[i+3]=a[i];}}
    p.geometry.attributes.position.needsUpdate=true;p.position.set(Math.round(cam.position.x),cam.position.y-20,Math.round(cam.position.z));p.visible=true;}
  update(dt,focus,renderCam){if(this.real&&this.auto)this.set(etHour());else if(this.auto)this.set(this.hour+dt*this.speed);
    if(this.wx.storm&&this.outdoor){if(this.flash>0)this.flash=Math.max(0,this.flash-dt*4);else if(Math.random()<dt/9)this.flash=1;}else this.flash=0;
    this.precipTick(dt,renderCam);
    this.dome.position.copy(renderCam.position);
    this.sunL.position.set(focus.x+this.dir.x*120,focus.y+this.dir.y*120+10,focus.z+this.dir.z*120);this.sunL.target.position.copy(focus);this.sunL.target.updateMatrixWorld();
    for(const c of this.clouds){c.position.x+=c.userData.v*dt;if(c.position.x>1800)c.position.x=-1800;}}
}

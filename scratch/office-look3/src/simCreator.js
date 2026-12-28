// Create-A-Empire SIM, the screen (owner, 2026-12-14 / 12-16): build or edit a character in the game. The phone's 🧬 app (and a
// tap on a placed sim) opens it. The game's own renderer draws a lit studio with the sim in it while the screen is open (the city
// isn't drawn meanwhile), so he sees exactly the body the world will show: the full-detail copy up close, and the light copy in
// the "far" view, the distance where the game swaps it. Sliders, presets and colour swatches change the sim live.
import * as THREE from 'three';
import {SimBody,garmentsOf,meshKey} from './simBody.js';
import {loadGLB,simPath} from './rigged.js';
import {svg} from './icons.js';
import {BASES,BASE_IDS,SLIDERS,SLIDER,PARTS,allowed,BODY_PRESETS,SKIN_TONES,HAIR_COLORS,EYE_COLORS,CLOTH_COLORS,FIT_MAX,blankSpec,normalizeSpec,newId} from './simSpec.js';

const esc=(v)=>String(v==null?'':v).replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// the same design system as every other menu (skin.js): dark glass, thin light edge, the brand gold, the game's own line icons
const CSS=`#cas{position:fixed;inset:0;z-index:60;display:none;pointer-events:none;font-size:13px;color:var(--ink);--w:min(440px,46vw)}
body.cas-open>:not(#cas):not(#cs):not(#toast):not(canvas):not(:has(>canvas)){visibility:hidden!important}body.cas-open #toast{z-index:70}
#cas .glass{background:var(--glass2);border:1px solid var(--edge);border-radius:20px;backdrop-filter:blur(16px) saturate(1.25);-webkit-backdrop-filter:blur(16px) saturate(1.25);box-shadow:var(--sh),var(--hi)}
#cas .drag{pointer-events:auto;position:absolute;left:0;top:0;right:var(--w);bottom:0;touch-action:none;cursor:grab}#cas .drag:active{cursor:grabbing}
#cas .hd{pointer-events:auto;position:absolute;left:max(14px,var(--sal));top:max(14px,var(--sat));display:flex;align-items:center;gap:12px;padding:8px 14px 8px 8px}
#cas .hd #casX{width:44px;height:44px;padding:0;display:flex;align-items:center;justify-content:center;border-radius:14px}
#cas .hd small{display:block;color:var(--gold2);font-size:10.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;margin-bottom:1px}
#cas .hd input{font:inherit;font-size:19px;font-weight:800;color:#fff;background:transparent;border:0;border-bottom:1px dashed var(--edge2);padding:2px 0;width:min(210px,22vw);outline:0}#cas .hd input:focus{border-bottom:1px solid var(--gold2)}#cas .hd input::placeholder{color:var(--dim)}
#cas .views{pointer-events:auto;position:absolute;left:calc((100% - var(--w))/2);transform:translateX(-50%);bottom:max(16px,var(--sab));display:flex;gap:3px;padding:4px;border-radius:18px}
#cas .views button{border:0;background:transparent;min-height:40px;padding:8px 16px;border-radius:14px;color:var(--mut);white-space:nowrap}#cas .views button.on{background:linear-gradient(180deg,rgba(242,201,76,.3),rgba(212,160,23,.14));color:var(--gold2);box-shadow:inset 0 0 0 1px rgba(242,201,76,.5)}
#cas .pan{pointer-events:auto;position:absolute;right:max(14px,var(--sar));top:max(14px,var(--sat));bottom:max(14px,var(--sab));width:calc(var(--w) - 28px);display:grid;grid-template:1fr auto/72px 1fr;overflow:hidden}
#cas .tabs{display:flex;flex-direction:column;gap:4px;padding:8px 6px;background:rgba(255,255,255,.025);border-right:1px solid var(--edge);overflow:auto}
#cas .tabs button{flex:none;height:58px;padding:0;border:0;background:transparent;border-radius:14px;color:var(--mut);font-size:10.5px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
#cas .tabs button.on{background:linear-gradient(180deg,rgba(242,201,76,.26),rgba(212,160,23,.1));color:var(--gold2);box-shadow:inset 3px 0 0 var(--gold2)}
#cas .body{overflow:auto;padding:14px 16px 18px;touch-action:pan-y;min-width:0}
#cas .body h4{margin:0 0 2px;font-size:19px;font-weight:800;color:#fff}#cas .note{color:var(--mut);font-size:12px;line-height:1.45;margin:2px 0 10px}
#cas h5{margin:18px 0 8px;color:var(--mut);font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
#cas .ft{grid-column:1/3;display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--edge);background:rgba(255,255,255,.02)}#cas .ft button{min-height:44px}#cas .ft #casPlace{flex:1}
#cas .go{flex:1;background:linear-gradient(180deg,var(--gold2),var(--gold));border-color:transparent;color:#1a1303;font-weight:800;box-shadow:0 4px 16px rgba(212,160,23,.3)}
#cas .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px}
#cas .strip{display:flex;overflow-x:auto;margin:0 -16px;padding:2px 16px 8px;scroll-snap-type:x proximity;touch-action:pan-x}#cas .strip .card{flex:0 0 78px;scroll-snap-align:center}
#cas .parts{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 14px}#cas .parts button{border-radius:999px;min-height:40px;padding:7px 14px;color:var(--mut)}#cas .parts button.on{background:linear-gradient(180deg,rgba(242,201,76,.3),rgba(212,160,23,.14));color:var(--gold2);border-color:rgba(242,201,76,.5)}
#cas .card{position:relative;padding:0;border-radius:14px;overflow:hidden;aspect-ratio:4/5;background:radial-gradient(circle at 50% 35%,#33435a,#141b27 75%);border:1px solid var(--edge)}
#cas .card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 20%}#cas .card svg{position:absolute;left:0;right:0;top:9%;height:62%;margin:auto;color:#8f9cb0}#cas .card i{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--dim)}
#cas .card span{position:absolute;left:0;right:0;bottom:0;padding:18px 4px 7px;font-size:11px;font-weight:700;text-align:center;background:linear-gradient(transparent,rgba(6,9,15,.92));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cas .card.on{border-color:var(--gold2);box-shadow:0 0 0 2px rgba(242,201,76,.35),0 6px 18px rgba(0,0,0,.4)}#cas .card.on span{color:var(--gold2)}
#cas .chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px}#cas .chips button{border-radius:999px;min-height:38px;padding:7px 14px}
#cas .sl{display:grid;grid-template-columns:1fr auto;column-gap:10px;margin:0 0 10px}#cas .sl b{font-weight:600;font-size:12.5px}#cas .sl em{font-style:normal;color:var(--gold2);font-size:12px;font-weight:700;font-variant-numeric:tabular-nums}
#cas input[type=range]{grid-column:1/3;-webkit-appearance:none;appearance:none;width:100%;height:30px;margin:0;background:transparent;--p:50%}
#cas input[type=range]::-webkit-slider-runnable-track{height:5px;border-radius:3px;background:linear-gradient(90deg,var(--gold) 0,var(--gold2) var(--p),rgba(255,255,255,.14) var(--p))}
#cas input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;margin-top:-7.5px;border-radius:50%;background:#fff;border:3px solid var(--gold);box-shadow:0 2px 8px rgba(0,0,0,.5)}
#cas .sw{display:flex;flex-wrap:wrap;align-items:center;gap:9px;margin:6px 0 10px}#cas .sw i{width:34px;height:34px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22),inset 0 -5px 10px rgba(0,0,0,.22);cursor:pointer}#cas .sw i.sel{outline:2px solid var(--gold2);outline-offset:3px}
#cas .sw label{position:relative;width:34px;height:34px;border-radius:50%;background:conic-gradient(#ff5f5f,#ffd24a,#5fe07a,#4fc3ff,#9b6bff,#ff5fb0,#ff5f5f);cursor:pointer;overflow:hidden}#cas .sw input[type=color]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
#cas .sm{min-height:36px;padding:6px 12px;font-size:12px}
#cas .it{padding:10px 12px;margin:0 0 8px;border-radius:14px;background:rgba(255,255,255,.035);border:1px solid var(--edge)}#cas .it .sw{margin:8px 0 2px;gap:7px}#cas .it .sw i,#cas .it .sw label{width:27px;height:27px}
#cas .li{display:flex;align-items:center;gap:8px}#cas .li span{flex:1;font-weight:700;min-width:0}#cas .li small{display:block;color:var(--mut);font-weight:500;font-size:11px}
#cas details{margin:0 0 8px;border-radius:14px;background:rgba(255,255,255,.035);border:1px solid var(--edge)}#cas summary{padding:12px;font-weight:700;cursor:pointer;display:flex;justify-content:space-between;list-style:none}#cas summary em{font-style:normal;color:var(--mut);font-weight:600;font-size:12px}#cas details .li{padding:7px 12px;border-top:1px solid var(--edge)}
#cas .busy{position:absolute;left:calc((100% - var(--w))/2);transform:translateX(-50%);top:max(22px,var(--sat));color:var(--gold2);font-weight:700;font-size:12.5px}
@media (max-aspect-ratio:1/1){#cas{--w:0px}#cas .pan{left:8px;right:8px;width:auto;top:auto;height:52vh;grid-template:auto 1fr auto/1fr}#cas .tabs{flex-direction:row;border-right:0;border-bottom:1px solid var(--edge);padding:6px}#cas .tabs button{flex:1 0 56px;height:52px}#cas .tabs button.on{box-shadow:inset 0 -3px 0 var(--gold2)}#cas .ft{grid-column:1}
 #cas .drag{right:0;bottom:52vh}#cas .views{bottom:calc(52vh + 24px)}#cas .hd input{width:46vw}#cas .busy{top:84px}}`;

const TABS=[['base','Start'],['body','Body'],['face','Face'],['skin','Skin'],['hair','Hair'],['clothes','Clothes']];
// the studio backdrop: lighter behind the sim, dark at the edges
function glow(w,stops){const c=document.createElement('canvas');c.width=c.height=w;const x=c.getContext('2d'),g=x.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);for(const [o,k] of stops)g.addColorStop(o,k);x.fillStyle=g;x.fillRect(0,0,w,w);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}

export class SimCreator{
  // o: {renderer, anims, life, toast, placeHere(): {x,z,yaw,mode,home} where he stands, onChange(): the saved sims changed}
  constructor(o){Object.assign(this,o);this.open=false;this.tab='base';this.part={body:0,face:0};this.view='full';this.yaw=0;this.gen=0;
    const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
    this.$=document.createElement('div');this.$.id='cas';document.body.appendChild(this.$);
    // the studio: soft light all round, a key light, a floor disc
    const s=this.scene=new THREE.Scene();s.background=new THREE.Color('#0b0f17');
    s.add(new THREE.HemisphereLight(0xfff4e6,0x2c3444,1.5));const key=new THREE.DirectionalLight(0xfff1df,2.7);key.position.set(2.2,3.6,3.6);s.add(key);
    const rim=new THREE.DirectionalLight(0xa8c8ff,2.2);rim.position.set(-3,3.2,-3.4);s.add(rim);const gold=new THREE.DirectionalLight(0xffd27a,.8);gold.position.set(3.4,1.6,-3);s.add(gold);
    const flat=(geo,o)=>new THREE.Mesh(geo,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,...o}));
    const back=this.back=flat(new THREE.PlaneGeometry(1,1),{map:glow(256,[[0,'#3a4a66'],[.45,'#1b2536'],[1,'rgba(11,15,23,0)']])});back.renderOrder=-3;s.add(back);
    const floor=flat(new THREE.CircleGeometry(2.6,72),{map:glow(256,[[0,'#46566f'],[.6,'rgba(34,45,64,.75)'],[1,'rgba(11,15,23,0)']])});floor.rotation.x=-Math.PI/2;floor.renderOrder=-2;s.add(floor);
    const ring=flat(new THREE.RingGeometry(.86,.875,96),{color:'#d4a017',opacity:.75});ring.rotation.x=-Math.PI/2;ring.position.y=.002;ring.renderOrder=-1;s.add(ring);
    const sh=flat(new THREE.CircleGeometry(.48,48),{map:glow(128,[[0,'rgba(0,0,0,.62)'],[1,'rgba(0,0,0,0)']])});sh.rotation.x=-Math.PI/2;sh.position.y=.003;s.add(sh);
    this.camera=new THREE.PerspectiveCamera(32,1,.05,300);this.stage=new THREE.Group();s.add(this.stage);this.body=null;this.wardrobe={};}

  // ---- open / close
  async start(spec){this.spec=normalizeSpec(spec?JSON.parse(JSON.stringify(spec)):blankSpec(BASE_IDS[Math.floor(Math.random()*BASE_IDS.length)],''))||blankSpec();
    this.isNew=!spec||!(this.life.sims()[this.spec.id]);this.open=true;this.$.style.display='block';document.body.classList.add('cas-open');this.draw();await this.rebuild();}
  close(){this.open=false;this.$.style.display='none';document.body.classList.remove('cas-open');this.gen++;if(this.body){this.body.dispose();this.body=null;}}
  // a new base / face / hair / layer: a fresh body (the old one stays on screen until it's ready)
  async rebuild(){const gen=++this.gen;this.busy(true);
    try{const b=await new SimBody(this.spec,this.anims).init();if(gen!==this.gen||!this.open){b.dispose();return;}
      if(this.body)this.body.dispose();this.body=b;this.stage.add(b.group);b.lod(this.dist());}
    catch(e){this.toast('Could not build that look: '+e.message,4000);}finally{if(gen===this.gen)this.busy(false);}}
  busy(v){this.building=v;const e=this.$.querySelector('.busy');if(e)e.textContent=v?'Building…':'';}
  live(){if(this.body)this.body.update(this.spec);}
  // a mesh slider: rebuild once he pauses (the bone and colour part of the change shows at once)
  soon(){this.live();clearTimeout(this._shapeT);this._shapeT=setTimeout(()=>this.reshape(),180);}
  reshape(){if(!this.open)return;this.live();if(!this.body||this.body.shapeKey()!==meshKey(this.spec))this.rebuild();}

  // ---- the studio camera: full body, face, or as far away as the world shows the light copy
  dist(){return this.view==='face'?1.2:this.view==='far'?13.5:4.6;}
  frame(dt,renderer){const r=renderer||this.renderer,c=r.domElement,w=c.clientWidth||c.width,h=c.clientHeight||c.height;
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    const narrow=w/h<1,d=this.dist(),hs=this.body?this.body.spec:this.spec,hy=(hs.body.height||1);
    const ty=this.view==='face'?1.62*hy:.95*hy;this.camera.position.set(Math.sin(this.yaw)*d,ty+(this.view==='far'?1:.1),Math.cos(this.yaw)*d);this.camera.lookAt(0,ty,0);
    const bd=d+4,bs=2*bd*Math.tan(THREE.MathUtils.degToRad(16));this.back.position.set(-Math.sin(this.yaw)*4,ty,-Math.cos(this.yaw)*4);this.back.rotation.y=this.yaw;this.back.scale.set(bs*1.5,bs*1.35,1);
    // keep the sim in the open part of the screen (left of the panel, or above it on a tall screen)
    const pan=narrow?0:Math.min(440,w*.46);if(narrow)this.camera.setViewOffset(w,h,0,h*.25,w,h);else this.camera.setViewOffset(w,h,pan/2,0,w,h);
    if(this.body){this.body.lod(d);this.body.setPose({moving:false},dt);}r.render(this.scene,this.camera);(this.shot||(this.shot={view:new THREE.Matrix4(),proj:new THREE.Matrix4()})).view.copy(this.camera.matrixWorldInverse);this.shot.proj.copy(this.camera.projectionMatrix);this.shot.w=w;this.shot.h=h;this.camera.clearViewOffset();}

  // a tap on the sim opens the sliders of the part he touched: the nearest joint on the screen
  tapBody(px,py){const m=this.body&&this.body.models[this.body.activeKey];if(!m||!this.shot)return;const v=new THREE.Vector3();let best=null,bd=90;
    const W=[['Head',-1],['neck_01',1],['clavicle_',1],['upperarm_',1],['spine_03',2],['spine_02',3],['spine_01',3],['pelvis',4],['thigh_',4],['calf_',5],['foot_',7],['lowerarm_',6],['hand_',7]];
    const mids={thigh_:['calf_',5],upperarm_:['lowerarm_',6],calf_:['foot_',5],lowerarm_:['hand_',6]},see=(p,k)=>{v.copy(p).applyMatrix4(this.shot.view).applyMatrix4(this.shot.proj);const d=Math.hypot((v.x*.5+.5)*this.shot.w-px,(-v.y*.5+.5)*this.shot.h-py);if(d<bd){bd=d;best=k;}};
    const at=(n)=>{const b=m.root.getObjectByName(n);return b&&b.getWorldPosition(new THREE.Vector3());};
    for(const [n,k] of W)for(const s of n.endsWith('_')?['l','r']:['']){const p=at(n+s);if(!p)continue;if(k===-1)p.y+=.09;see(p,k);if(mids[n]){const q=at(mids[n][0]+s);if(q)see(p.lerp(q,.5),mids[n][1]);}}
    if(best===null)return;if(best===-1){this.tab='face';this.view='face';}else{this.tab='body';this.part.body=best;}this.draw();}

  // ---- the panel
  draw(){const s=this.spec;
    this.$.innerHTML=`<div class="drag"></div><div class="hd glass"><button id="casX" aria-label="Close">${svg('back',22)}</button><label><small>Create-A-Sim</small><input id="casName" maxlength="40" value="${esc(s.name)}" placeholder="Name them"></label></div>
      <div class="views glass">${[['full','Full body'],['face','Face'],['far','From afar']].map(([k,n])=>`<button data-view="${k}" class="${this.view===k?'on':''}">${n}</button>`).join('')}</div>
      <div class="pan glass"><div class="tabs">${TABS.map(([k,n])=>`<button data-tab="${k}" class="${this.tab===k?'on':''}">${svg('sim'+k,24)}${n}</button>`).join('')}</div><div class="body"></div>
      <div class="ft"><button data-dice="1" aria-label="Random sim" title="Random sim">${svg('dice',20)}</button><button id="casPlace" title="Save and put them next to you">Save + place</button><button class="go" id="casSave">Save</button></div></div><div class="busy"></div>`;
    const $=(q)=>this.$.querySelector(q);
    $('#casName').oninput=(e)=>{this.spec.name=e.target.value;};
    $('#casSave').onclick=()=>this.save(false);$('#casPlace').onclick=()=>this.save(true);$('#casX').onclick=()=>{this.close();if(this.onClose)this.onClose();};
    this.$.querySelectorAll('[data-view]').forEach((b)=>b.onclick=()=>{this.view=b.dataset.view;this.draw();});
    this.$.querySelectorAll('[data-tab]').forEach((b)=>b.onclick=()=>{this.tab=b.dataset.tab;if(this.view!=='far')this.view=['face','skin','hair'].includes(this.tab)?'face':'full';this.draw();});
    // drag to turn the sim
    const dr=$('.drag');let px=null;dr.onpointerdown=(e)=>{px=e.clientX;dr.setPointerCapture(e.pointerId);};dr.onpointermove=(e)=>{if(px==null)return;this.yaw-=(e.clientX-px)*.01;px=e.clientX;};let tap=0;dr.addEventListener('pointerdown',(e)=>{tap=e.clientX+e.clientY;});dr.onpointerup=(e)=>{px=null;if(Math.abs(e.clientX+e.clientY-tap)<6)this.tapBody(e.clientX,e.clientY);};
    $('[data-dice]').onclick=()=>{this.randomize();this.draw();this.rebuild();};
    this.drawTab($('.body'));this.busy(this.building);}
  // a picture card per body, for the base, the face and the hair; the pictures are taken one at a time and kept
  card(attr,id,on,label){const p=id==='none'?null:this.portrait&&this.portrait(id,(u)=>this.$.querySelectorAll(`[data-pic="${id}"]`).forEach((e)=>{e.outerHTML=`<img alt="" src="${u}">`;}));
    return `<button class="card ${on?'on':''}" data-${attr}="${id}">${p?`<img alt="" src="${p}">`:`<i ${id==='none'?'':`data-pic="${id}"`}>${svg(id==='none'?'close':'simbase',30)}</i>`}<span>${esc(label||BASES[id].name)}</span></button>`;}
  slider(k,label,a,b,v){return `<div class="sl"><b>${esc(label)}</b><em>${Math.round(v*100)}%</em><input type="range" min="${a}" max="${b}" step="0.005" value="${v}" data-sl="${k}" style="--p:${(v-a)/(b-a)*100}%"></div>`;}
  swatches(key,list,cur,extra=''){return `<div class="sw" data-sw="${key}">${list.map((c)=>`<i style="background:${c}" data-c="${c}" class="${cur===c?'sel':''}"></i>`).join('')}<label title="Any colour"><input type="color" value="${cur||list[0]}" data-cc="${key}"></label>${extra}</div>`;}
  async drawTab(el){const s=this.spec,t=this.tab;let h='';
    const presets=()=>`<div class="chips">${Object.keys(BODY_PRESETS).map((p)=>`<button data-preset="${p}">${p}</button>`).join('')}</div>`;
    if(t==='base')h=`<h4>Start from</h4><div class="note">Pick someone to start with, then change anything.</div><div class="cards">${BASE_IDS.map((id)=>this.card('base',id,s.base===id)).join('')}</div><h5>Build</h5>`+presets();
    else if(t==='body'||t==='face'){
      const row=([k,n,a,b,d])=>this.slider(k,n,a,b,s.body[k]!=null?s.body[k]:d);
const list=PARTS[t],at=Math.min(this.part[t]||0,list.length-1);
      h=`<div class="parts">${list.map(([n],i)=>`<button data-part="${i}" class="${i===at?'on':''}">${n}</button>`).join('')}</div>`+list[at][1].filter((k)=>allowed(s.base,k)).map((k)=>row(SLIDER[k])).join('');
      if(t==='face')h=`<h4>Face</h4><div class="note">Pick a face, then tap a part to shape it.</div><div class="cards strip">${BASE_IDS.map((id)=>this.card('face',id,s.face===id)).join('')}</div>`+h;
      if(t==='body')h=`<h4>Body</h4><div class="note">Start from a build, then tap a part (or tap it on the body) to shape it.</div>`+presets()+h;
      h+=`<button data-reset="${t}" class="sm">Reset ${t}</button>`;}
    else if(t==='skin')h=`<h4>Skin and eyes</h4><h5>Skin tone</h5>`+this.swatches('skin',SKIN_TONES,s.colors.skin)+`<button class="sm" data-clear="skin">Their own skin</button><h5>Eyes</h5>`+this.swatches('eyes',EYE_COLORS,s.colors.eyes)+`<button class="sm" data-clear="eyes">Their own eyes</button><h5>Brows</h5>`+this.swatches('brows',HAIR_COLORS,s.colors.brows)+`<button class="sm" data-clear="brows">Match the hair</button>`;
    else if(t==='hair')h=`<h4>Hair</h4><div class="cards" style="margin-top:10px">${BASE_IDS.map((id)=>this.card('hair',id,s.hair===id)).join('')}${this.card('hair','none',s.hair==='none','None')}</div>${s.hair==='none'?'':'<h5>Shape</h5>'+PARTS.hair[0][1].map((k)=>this.slider(k,SLIDER[k][1],SLIDER[k][2],SLIDER[k][3],s.body[k]!=null?s.body[k]:1)).join('')}<h5>Colour</h5>`+this.swatches('hair',HAIR_COLORS,s.colors.hair)+`<button class="sm" data-clear="hair">Natural colour</button>`;
    else if(t==='clothes'){el.innerHTML='<div class="note">Loading the wardrobe…</div>';const own=await this.garments(s.base);const all={};for(const id of BASE_IDS)all[id]=await this.garments(id);if(this.tab!=='clothes'||this.spec!==s)return;
      h=`<h4>Clothes</h4><h5>Wearing</h5>`+own.map((m)=>`<div class="it"><div class="li"><span>${esc(pretty(m))}</span>${/glass|optical/i.test(m)?`<button class="sm" data-hide="${esc(m)}">${s.clothes[m]&&s.clothes[m].hidden?'Put on':'Take off'}</button>`:''}<button class="sm" data-uncl="${esc(m)}">Original</button></div>`+this.swatches('cloth:'+m,CLOTH_COLORS,(s.clothes[m]||{}).color)+'</div>').join('')+
        (s.layers.length?`<h5>Layers on top (${s.layers.length})</h5>`:'')+s.layers.map((l,i)=>`<div class="it"><div class="li"><span>${esc(pretty(l.mesh))}<small>from ${esc(BASES[l.from].name)}</small></span><button class="sm" data-up="${i}" aria-label="Move up">↑</button><button class="sm" data-rm="${i}">Remove</button></div>`+this.swatches('layer:'+i,CLOTH_COLORS,l.color)+this.slider('fit:'+i,'Fit (loosen)',0,FIT_MAX,l.fit||0)+'</div>').join('')+
        `<h5>Add from the wardrobe</h5><div class="note">Anyone's clothes, worn on top. Loosen the fit over a bigger body.</div>`+BASE_IDS.map((id)=>`<details><summary>${esc(BASES[id].name)}<em>${all[id].length} pieces</em></summary>${all[id].map((m)=>`<div class="li"><span>${esc(pretty(m))}</span><button class="sm" data-add="${id}|${esc(m)}">Add</button></div>`).join('')}</details>`).join('');}
    el.innerHTML=h;this.wire(el);}
  async garments(id){if(!this.wardrobe[id])this.wardrobe[id]=loadGLB(simPath(id,true)).then((g)=>garmentsOf(g.scene)).catch(()=>[]);return this.wardrobe[id];}
  wire(el){const s=this.spec,re=()=>this.drawTab(el),now=()=>{s.edited=Date.now();};
    el.querySelectorAll('[data-sl]').forEach((i)=>i.oninput=()=>{const k=i.dataset.sl,v=+i.value;i.previousElementSibling.textContent=Math.round(v*100)+'%';i.style.setProperty('--p',(v-i.min)/(i.max-i.min)*100+'%');
      if(k.startsWith('fit:')){const l=s.layers[+k.slice(4)];if(l){l.fit=v;clearTimeout(this._fitT);this._fitT=setTimeout(()=>this.rebuild(),250);}return;}
      s.body[k]=v;if(SLIDER[k]&&SLIDER[k][6]==='mesh')this.soon();else this.live();});
    el.querySelectorAll('[data-part]').forEach((b)=>b.onclick=()=>{this.part[this.tab]=+b.dataset.part;re();});const on=el.querySelector('.strip .on');if(on)on.parentNode.scrollLeft=on.offsetLeft-on.parentNode.offsetLeft-120;
    el.querySelectorAll('[data-base]').forEach((b)=>b.onclick=()=>{const id=b.dataset.base;const keep=s.face===s.base,keepH=s.hair===s.base;s.base=id;if(keep)s.face=id;if(keepH)s.hair=id;s.clothes={};re();this.rebuild();});
    el.querySelectorAll('[data-face]').forEach((b)=>b.onclick=()=>{s.face=b.dataset.face;re();this.rebuild();});
    el.querySelectorAll('[data-hair]').forEach((b)=>b.onclick=()=>{s.hair=b.dataset.hair;re();this.rebuild();});
    el.querySelectorAll('[data-preset]').forEach((b)=>b.onclick=()=>{const keepFace={};for(const x of SLIDERS)if(x[5]!=='body'&&s.body[x[0]]!=null)keepFace[x[0]]=s.body[x[0]];s.body={...keepFace,...BODY_PRESETS[b.dataset.preset]};for(const k of Object.keys(s.body))if(!allowed(s.base,k))delete s.body[k];this.reshape();re();});
    el.querySelectorAll('[data-reset]').forEach((b)=>b.onclick=()=>{for(const x of SLIDERS)if(x[5]===b.dataset.reset)delete s.body[x[0]];this.reshape();re();});
    el.querySelectorAll('[data-random]').forEach((b)=>b.onclick=()=>{this.randomize();re();this.rebuild();});
    el.querySelectorAll('[data-clear]').forEach((b)=>b.onclick=()=>{delete s.colors[b.dataset.clear];this.live();re();});
    const setC=(key,c)=>{if(key.startsWith('cloth:')){const m=key.slice(6);s.clothes[m]={...(s.clothes[m]||{}),color:c};}else if(key.startsWith('layer:')){const l=s.layers[+key.slice(6)];if(l)l.color=c;}else s.colors[key]=c;
      if(key.startsWith('layer:'))this.rebuild();else this.live();};
    el.querySelectorAll('[data-sw]').forEach((w)=>{w.querySelectorAll('i').forEach((i)=>i.onclick=()=>{setC(w.dataset.sw,i.dataset.c);re();});});
    el.querySelectorAll('[data-cc]').forEach((i)=>i.oninput=()=>setC(i.dataset.cc,i.value));
    el.querySelectorAll('[data-uncl]').forEach((b)=>b.onclick=()=>{const m=b.dataset.uncl;if(s.clothes[m]){delete s.clothes[m].color;}this.live();re();});
    el.querySelectorAll('[data-hide]').forEach((b)=>b.onclick=()=>{const m=b.dataset.hide;s.clothes[m]={...(s.clothes[m]||{}),hidden:!(s.clothes[m]&&s.clothes[m].hidden)};this.live();re();});
    el.querySelectorAll('[data-add]').forEach((b)=>b.onclick=()=>{const [from,mesh]=b.dataset.add.split('|');s.layers.push({from,mesh,fit:.008});re();this.rebuild();});
    el.querySelectorAll('[data-rm]').forEach((b)=>b.onclick=()=>{s.layers.splice(+b.dataset.rm,1);re();this.rebuild();});
    el.querySelectorAll('[data-up]').forEach((b)=>b.onclick=()=>{const i=+b.dataset.up;if(i>0){const t=s.layers[i];s.layers[i]=s.layers[i-1];s.layers[i-1]=t;re();this.rebuild();}});}
  randomize(){const s=this.spec,R=(a,b)=>a+Math.random()*(b-a),pick=(l)=>l[Math.floor(Math.random()*l.length)];
    s.base=pick(BASE_IDS);s.face=Math.random()<.5?s.base:pick(BASE_IDS);s.hair=Math.random()<.1?'none':pick(BASE_IDS);s.body={};
    for(const [k,,a,b] of SLIDERS){if(!allowed(s.base,k))continue;const m=(a+b)/2,w=(b-a)/2;s.body[k]=+(m+R(-w,w)*.6).toFixed(3);}
    s.colors={skin:pick(SKIN_TONES),hair:pick(HAIR_COLORS),eyes:pick(EYE_COLORS)};s.clothes={};s.layers=[];}

  // ---- save: into the game's save (life.js), on the server and in this browser
  save(place){const s=normalizeSpec({...this.spec,name:(this.spec.name||'').trim()||'Sim',edited:Date.now()});if(!s){this.toast('That sim could not be saved.');return null;}
    if(place){const p=this.placeHere&&this.placeHere();if(p)s.placed=p;}
    else{const old=this.life.sims()[s.id];if(old&&old.placed)s.placed=old.placed;}
    this.life.saveSim(s);this.spec=JSON.parse(JSON.stringify(s));this.toast(`${s.name} saved${place?' and placed next to you':''}.`);if(this.onChange)this.onChange();
    if(place){this.close();if(this.onClose)this.onClose();}return s;}
}
export const pretty=(m)=>String(m).replace(/^clothes_/,'').replace(/^[a-z]+_/,'').replace(/[_-]+/g,' ').replace(/\b\w/g,(c)=>c.toUpperCase());
export {newId};

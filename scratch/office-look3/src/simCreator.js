// Create-A-Empire SIM, the screen (owner, 2026-12-14 / 12-16): build or edit a character in the game. The phone's 🧬 app (and a
// tap on a placed sim) opens it. The game's own renderer draws a lit studio with the sim in it while the screen is open (the city
// isn't drawn meanwhile), so he sees exactly the body the world will show: the full-detail copy up close, and the light copy in
// the "far" view, the distance where the game swaps it. Sliders, presets and colour swatches change the sim live.
import * as THREE from 'three';
import {SimBody,garmentsOf,meshKey} from './simBody.js';
import {loadGLB,charPath,LOD_NEAR} from './rigged.js';
import {BASES,BASE_IDS,SLIDERS,SLIDER,BODY_PRESETS,SKIN_TONES,HAIR_COLORS,EYE_COLORS,CLOTH_COLORS,FIT_MAX,blankSpec,normalizeSpec,newId} from './simSpec.js';

const esc=(v)=>String(v==null?'':v).replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSS=`#cas{position:fixed;inset:0;z-index:60;display:none;pointer-events:none;font:13px system-ui,sans-serif;color:#e8f1ff}
#cas .pan{pointer-events:auto;position:absolute;right:0;top:0;bottom:0;width:min(380px,44vw);background:rgba(8,12,20,.93);border-left:1px solid #2c3a4e;display:flex;flex-direction:column}
@media (max-aspect-ratio:1/1){#cas .pan{left:0;right:0;top:auto;width:auto;height:50vh;border-left:0;border-top:1px solid #2c3a4e}}
#cas .tb{display:flex;gap:6px;padding:8px;padding-top:max(8px,env(safe-area-inset-top));align-items:center;border-bottom:1px solid #1f2b3c}
#cas .tb input{flex:1;min-width:0;font:inherit;color:#e8f4ff;background:#0f1722;border:1px solid #2c3a4e;border-radius:9px;padding:7px 9px}
#cas button{background:#1b2a3e;color:#e8f1ff;border:0;border-radius:8px;padding:7px 10px;font:inherit;cursor:pointer}#cas button.go{background:#1f6feb}#cas button.on{background:#d4a017;color:#111}
#cas .tabs{display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px}#cas .body{flex:1;overflow:auto;padding:4px 12px 14px;touch-action:pan-y}
#cas .sl{display:flex;align-items:center;gap:8px;margin:7px 0}#cas .sl b{width:118px;font-weight:500;font-size:12px}#cas .sl input{flex:1}#cas .sl em{width:38px;text-align:right;font-style:normal;color:#9fc3e6;font-size:11px}
#cas .sw{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 10px}#cas .sw i{width:26px;height:26px;border-radius:50%;border:2px solid #0008;cursor:pointer;display:inline-block}#cas .sw i.sel{border-color:#ffd24a}
#cas .sw input[type=color]{width:30px;height:28px;border:0;background:none;padding:0}
#cas h5{margin:12px 0 4px;color:#ffd24a;font-size:12px;letter-spacing:.04em}#cas .note{color:#8aa4c0;font-size:11px;margin:4px 0}
#cas .li{display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px solid #18222f}#cas .li span{flex:1;font-size:12px}
#cas .views{pointer-events:auto;position:absolute;left:10px;top:max(10px,env(safe-area-inset-top));display:flex;gap:6px}
#cas .drag{pointer-events:auto;position:absolute;left:0;top:0;right:min(380px,44vw);bottom:0;touch-action:none}
@media (max-aspect-ratio:1/1){#cas .drag{right:0;bottom:50vh}}
#cas .busy{position:absolute;left:12px;bottom:12px;color:#9fc3e6;font-size:12px}`;

const TABS=[['base','Start from'],['body','Body'],['face','Face'],['skin','Skin & eyes'],['hair','Hair'],['clothes','Clothes']];

export class SimCreator{
  // o: {renderer, anims, life, toast, placeHere(): {x,z,yaw,mode,home} where he stands, onChange(): the saved sims changed}
  constructor(o){Object.assign(this,o);this.open=false;this.tab='base';this.view='full';this.yaw=0;this.gen=0;
    const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
    this.$=document.createElement('div');this.$.id='cas';document.body.appendChild(this.$);
    // the studio: soft light all round, a key light, a floor disc
    const s=this.scene=new THREE.Scene();s.background=new THREE.Color('#1a2433');s.fog=new THREE.Fog('#1a2433',30,120);
    s.add(new THREE.HemisphereLight(0xfff4e6,0x3a4658,2.1));const key=new THREE.DirectionalLight(0xffffff,2.4);key.position.set(2.5,4,4);s.add(key);
    const rim=new THREE.DirectionalLight(0x9fc3ff,1.2);rim.position.set(-3,3,-4);s.add(rim);
    const floor=new THREE.Mesh(new THREE.CircleGeometry(2.2,48),new THREE.MeshStandardMaterial({color:'#2b3a50',roughness:.8}));floor.rotation.x=-Math.PI/2;s.add(floor);
    this.camera=new THREE.PerspectiveCamera(32,1,.05,300);this.stage=new THREE.Group();s.add(this.stage);this.body=null;this.wardrobe={};}

  // ---- open / close
  async start(spec){this.spec=normalizeSpec(spec?JSON.parse(JSON.stringify(spec)):blankSpec(BASE_IDS[Math.floor(Math.random()*BASE_IDS.length)],''))||blankSpec();
    this.isNew=!spec||!(this.life.sims()[this.spec.id]);this.open=true;this.$.style.display='block';this.draw();await this.rebuild();}
  close(){this.open=false;this.$.style.display='none';this.gen++;if(this.body){this.body.dispose();this.body=null;}}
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
  dist(){return this.view==='face'?1.2:this.view==='far'?LOD_NEAR*3:4.6;}
  frame(dt,renderer){const r=renderer||this.renderer,c=r.domElement,w=c.clientWidth||c.width,h=c.clientHeight||c.height;
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    const narrow=w/h<1,d=this.dist(),hs=this.body?this.body.spec:this.spec,hy=(hs.body.height||1);
    const ty=this.view==='face'?1.62*hy:.95*hy;this.camera.position.set(Math.sin(this.yaw)*d,ty+(this.view==='far'?1:.1),Math.cos(this.yaw)*d);this.camera.lookAt(0,ty,0);
    // keep the sim in the open part of the screen (left of the panel, or above it on a tall screen)
    const pan=narrow?0:Math.min(380,w*.44);if(narrow)this.camera.setViewOffset(w,h,0,h*.25,w,h);else this.camera.setViewOffset(w,h,pan/2,0,w,h);
    if(this.body){this.body.lod(d);this.body.setPose({moving:false},dt);}r.render(this.scene,this.camera);this.camera.clearViewOffset();}

  // ---- the panel
  draw(){const s=this.spec;
    this.$.innerHTML=`<div class="drag"></div><div class="views">${[['full','Full body'],['face','Face'],['far','Far (LOD)']].map(([k,n])=>`<button data-view="${k}" class="${this.view===k?'on':''}">${n}</button>`).join('')}</div>
      <div class="pan"><div class="tb"><input id="casName" maxlength="40" value="${esc(s.name)}" placeholder="Name"><button class="go" id="casSave">Save</button><button id="casPlace" title="Save and put them next to you">Save + place</button><button id="casX">✕</button></div>
      <div class="tabs">${TABS.map(([k,n])=>`<button data-tab="${k}" class="${this.tab===k?'on':''}">${n}</button>`).join('')}</div><div class="body"></div></div><div class="busy"></div>`;
    const $=(q)=>this.$.querySelector(q);
    $('#casName').oninput=(e)=>{this.spec.name=e.target.value;};
    $('#casSave').onclick=()=>this.save(false);$('#casPlace').onclick=()=>this.save(true);$('#casX').onclick=()=>{this.close();if(this.onClose)this.onClose();};
    this.$.querySelectorAll('[data-view]').forEach((b)=>b.onclick=()=>{this.view=b.dataset.view;this.draw();});
    this.$.querySelectorAll('[data-tab]').forEach((b)=>b.onclick=()=>{this.tab=b.dataset.tab;this.draw();});
    // drag to turn the sim
    const dr=$('.drag');let px=null;dr.onpointerdown=(e)=>{px=e.clientX;dr.setPointerCapture(e.pointerId);};dr.onpointermove=(e)=>{if(px==null)return;this.yaw-=(e.clientX-px)*.01;px=e.clientX;};dr.onpointerup=()=>{px=null;};
    this.drawTab($('.body'));}
  slider(k,label,a,b,v){return `<div class="sl"><b>${esc(label)}</b><input type="range" min="${a}" max="${b}" step="0.005" value="${v}" data-sl="${k}"><em>${Math.round(v*100)}%</em></div>`;}
  swatches(key,list,cur,extra=''){return `<div class="sw" data-sw="${key}">${list.map((c)=>`<i style="background:${c}" data-c="${c}" class="${cur===c?'sel':''}"></i>`).join('')}<input type="color" value="${cur||list[0]}" data-cc="${key}">${extra}</div>`;}
  async drawTab(el){const s=this.spec,t=this.tab;let h='';
    if(t==='base')h=`<div class="note">Every sim starts from one of the photo-built bodies (same rig, same detail up close and far away). Pick one, then change anything.</div>`+
      BASE_IDS.map((id)=>`<div class="li"><span>${s.base===id?'● ':''}${esc(BASES[id].name)}</span><button data-base="${id}">${s.base===id?'Current':'Start from this'}</button></div>`).join('')+
      `<h5>PRESETS</h5><div class="sw">${Object.keys(BODY_PRESETS).map((p)=>`<button data-preset="${p}">${p}</button>`).join('')}</div><button data-random="1">🎲 Random sim</button>`;
    else if(t==='body'||t==='face'){
      const row=([k,n,a,b,d])=>this.slider(k,n,a,b,s.body[k]!=null?s.body[k]:d);
      h=`<h5>${t==='face'?'HEAD':'PROPORTIONS'}</h5>`+SLIDERS.filter((x)=>x[5]===t&&!x[6]).map(row).join('')+`<h5>${t==='face'?'STRUCTURE':'SHAPE'}</h5>`+SLIDERS.filter((x)=>x[5]===t&&x[6]).map(row).join('');
      if(t==='face')h=`<h5>FACE</h5><div class="note">Whose face (the photo-built face and skin detail):</div>`+`<div class="sw">${BASE_IDS.map((id)=>`<button data-face="${id}" class="${s.face===id?'on':''}">${esc(BASES[id].name)}</button>`).join('')}</div><h5>SHAPE</h5>`+h;
      if(t==='body')h=`<div class="sw">${Object.keys(BODY_PRESETS).map((p)=>`<button data-preset="${p}">${p}</button>`).join('')}</div>`+h;
      h+=`<button data-reset="${t}" style="margin-top:8px">Reset ${t}</button>`;}
    else if(t==='skin')h=`<h5>SKIN TONE</h5>`+this.swatches('skin',SKIN_TONES,s.colors.skin)+`<button data-clear="skin">Their own skin</button><h5>EYES</h5>`+this.swatches('eyes',EYE_COLORS,s.colors.eyes)+`<button data-clear="eyes">Their own eyes</button><h5>BROWS</h5>`+this.swatches('brows',HAIR_COLORS,s.colors.brows)+`<button data-clear="brows">Match the hair</button>`;
    else if(t==='hair')h=`<h5>STYLE</h5><div class="sw">${BASE_IDS.map((id)=>`<button data-hair="${id}" class="${s.hair===id?'on':''}">${esc(BASES[id].name)}'s</button>`).join('')}<button data-hair="none" class="${s.hair==='none'?'on':''}">None</button></div><h5>COLOUR</h5>`+this.swatches('hair',HAIR_COLORS,s.colors.hair)+`<button data-clear="hair">Natural colour</button>`;
    else if(t==='clothes'){el.innerHTML='<div class="note">Loading the wardrobe…</div>';const own=await this.garments(s.base);const all={};for(const id of BASE_IDS)all[id]=await this.garments(id);if(this.tab!=='clothes'||this.spec!==s)return;
      h=`<h5>WEARING</h5>`+own.map((m)=>`<div class="li"><span>${esc(pretty(m))}</span>${/glass|optical/i.test(m)?`<button data-hide="${esc(m)}">${s.clothes[m]&&s.clothes[m].hidden?'Put on':'Take off'}</button>`:''}</div>`+this.swatches('cloth:'+m,CLOTH_COLORS,(s.clothes[m]||{}).color,`<button data-uncl="${esc(m)}">Original</button>`)).join('')+
        `<h5>LAYERS ON TOP (${s.layers.length})</h5>`+s.layers.map((l,i)=>`<div class="li"><span>${esc(pretty(l.mesh))} <small>(${esc(BASES[l.from].name)})</small></span><button data-up="${i}">↑</button><button data-rm="${i}">Remove</button></div>`+this.swatches('layer:'+i,CLOTH_COLORS,l.color)+this.slider('fit:'+i,'Fit (loosen)',0,FIT_MAX,l.fit||0)).join('')+
        `<h5>ADD FROM THE WARDROBE</h5><div class="note">Any piece from any body, worn on top. Use Fit to loosen it over a bigger body.</div>`+BASE_IDS.map((id)=>all[id].map((m)=>`<div class="li"><span>${esc(pretty(m))} <small>(${esc(BASES[id].name)})</small></span><button data-add="${id}|${esc(m)}">Add</button></div>`).join('')).join('');}
    el.innerHTML=h;this.wire(el);}
  async garments(id){if(!this.wardrobe[id])this.wardrobe[id]=loadGLB(charPath(id,true)).then((g)=>garmentsOf(g.scene)).catch(()=>[]);return this.wardrobe[id];}
  wire(el){const s=this.spec,re=()=>this.drawTab(el),now=()=>{s.edited=Date.now();};
    el.querySelectorAll('[data-sl]').forEach((i)=>i.oninput=()=>{const k=i.dataset.sl,v=+i.value;i.nextElementSibling.textContent=Math.round(v*100)+'%';
      if(k.startsWith('fit:')){const l=s.layers[+k.slice(4)];if(l){l.fit=v;clearTimeout(this._fitT);this._fitT=setTimeout(()=>this.rebuild(),250);}return;}
      s.body[k]=v;if(SLIDER[k]&&SLIDER[k][6]==='mesh')this.soon();else this.live();});
    el.querySelectorAll('[data-base]').forEach((b)=>b.onclick=()=>{const id=b.dataset.base;const keep=s.face===s.base,keepH=s.hair===s.base;s.base=id;if(keep)s.face=id;if(keepH)s.hair=id;s.clothes={};re();this.rebuild();});
    el.querySelectorAll('[data-face]').forEach((b)=>b.onclick=()=>{s.face=b.dataset.face;re();this.rebuild();});
    el.querySelectorAll('[data-hair]').forEach((b)=>b.onclick=()=>{s.hair=b.dataset.hair;re();this.rebuild();});
    el.querySelectorAll('[data-preset]').forEach((b)=>b.onclick=()=>{const keepFace={};for(const x of SLIDERS)if(x[5]==='face'&&s.body[x[0]]!=null)keepFace[x[0]]=s.body[x[0]];s.body={...keepFace,...BODY_PRESETS[b.dataset.preset]};this.reshape();re();});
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
    for(const [k,,a,b] of SLIDERS){const m=(a+b)/2,w=(b-a)/2;s.body[k]=+(m+R(-w,w)*.6).toFixed(3);}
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

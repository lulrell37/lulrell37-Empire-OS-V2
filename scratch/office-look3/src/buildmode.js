// Build mode (owner, 2026-12-18): "a gallery for homes I have you build but we don't place yet, then in build mode I can place or
// bulldoze lots". Sims-style world edit: in the Suburbs a Build button shows every lot; tap one and a sheet opens with the gallery of
// home designs (pictures rendered in the game), Place one, give it a New look (another colour scheme, materials and garden), Bulldoze it to
// an empty lot, or put back the street's Original. Placing and bulldozing are free (world edit, not the family's money). What stands on
// each lot is saved with the game in sim.s.lots, so it is the same on the phone and the computer.
import * as THREE from 'three';
import {DESIGNS,designById,lotKey,buildHome,buildGlbHome,homeMaterials,MAT_KEYS,hashKey,fitsLot} from './houses.js';
import {HOME_GLB,loadParts} from './homeModels.js';
import {Batch} from './util.js';
import {url as assetURL} from './stream.js';

const CSS=`
#bBuild.on{background:rgba(242,201,76,.22)!important;border-color:rgba(242,201,76,.6)!important}
#buildBar{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:25;display:none;align-items:center;gap:10px;padding:8px 10px 8px 16px;border-radius:16px;
 background:var(--glass2,rgba(16,20,28,.86));border:1px solid rgba(242,201,76,.45);color:#fff;font:600 13.5px system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45)}
#buildBar b{color:#f2c94c}#buildBar button{min-height:40px;padding:0 14px;border-radius:12px;font-weight:800}
#buildSheet{width:min(760px,calc(100vw - 24px))}
#buildSheet .bs{overflow:auto;padding:12px 18px 18px}
#buildSheet .now{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px}
#buildSheet .now span{flex:1;min-width:180px;font-size:13px;color:var(--mut,#9aa4b2)}#buildSheet .now span b{color:#fff;font-size:15px}
#buildSheet .now button{min-height:42px;padding:0 14px;border-radius:12px;font-weight:800}
#buildSheet .now .bz{background:rgba(220,70,60,.18)!important;border-color:rgba(220,70,60,.5)!important}
#buildSheet .gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
#buildSheet .card{display:flex;flex-direction:column;text-align:left;padding:0;overflow:hidden;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);cursor:pointer}
#buildSheet .card.sel{border-color:rgba(242,201,76,.8);box-shadow:0 0 0 2px rgba(242,201,76,.35)}
#buildSheet .card.cur{border-color:rgba(127,211,255,.7)}
#buildSheet .card img,#buildSheet .card .ph{width:100%;aspect-ratio:16/10;object-fit:cover;display:block;background:linear-gradient(160deg,#2a3442,#1a2029)}
#buildSheet .card .tx{padding:8px 10px 10px}#buildSheet .card b{display:block;font-size:14px;color:#fff}
#buildSheet .card small{display:block;font-size:11.5px;color:var(--mut,#9aa4b2);margin-top:2px;line-height:1.35}
#buildSheet .card .st{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#f2c94c}
#buildSheet .go{position:sticky;bottom:0;display:flex;gap:8px;justify-content:flex-end;padding:12px 0 0;background:linear-gradient(0deg,var(--glass2,#121722) 70%,transparent)}
#buildSheet .go button{min-height:46px;padding:0 20px;border-radius:14px;font-weight:800}
#buildSheet .go .pl{background:rgba(242,201,76,.25)!important;border-color:rgba(242,201,76,.7)!important}`;

export class BuildMode{
  // o: {homes (Neighborhood), sim (Sim), renderer, scene, planeHit(px,py,y), toast(text), area() -> current area, mode() -> P.mode,
  //     onRebuilt() (split.sweep), dock (element to put the Build button in)}
  constructor(o){Object.assign(this,o);this.active=false;this.sel=null;this.pickId=null;this.thumbs={};this.applied=null;
    const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
    const btn=this.btn=document.createElement('button');btn.id='bBuild';btn.title='Build: the home you are in, or the lots in the Suburbs';btn.textContent='Build';
    btn.onclick=()=>this.press();(this.dock.querySelector('#bPlaces')||this.dock.lastChild).after(btn);
    const bar=this.bar=document.createElement('div');bar.id='buildBar';bar.className='hud';
    bar.innerHTML='<span><b>Build mode</b> · tap a lot to place a home or bulldoze it</span><button data-x>Done</button>';bar.querySelector('[data-x]').onclick=()=>this.toggle(false);
    document.body.appendChild(bar);
    const sh=this.sheet=document.createElement('div');sh.id='buildSheet';sh.className='hud pill sheet';sh.style.display='none';
    sh.innerHTML='<div class="sh"><div><b data-t>Lot</b><small data-s></small></div><button class="shx" aria-label="Close" data-x>✕</button></div><div class="bs"><div class="now" data-now></div><div class="gal" data-gal></div><div class="go"><button class="pl" data-place disabled>Place this home</button></div></div>';
    sh.querySelector('[data-x]').onclick=()=>this.closeSheet();sh.querySelector('[data-place]').onclick=()=>this.place();
    document.body.appendChild(sh);
    this.homes.onChange=()=>{if(this.onRebuilt)this.onRebuilt();if(this.active)this.drawLots();};
    this.sync();}
  // apply the saved lots (after load, or a save merged from another device)
  sync(){const s=this.sim.s.lots||{},j=JSON.stringify(s);if(j===this.applied)return;this.applied=j;this.homes.load(JSON.parse(j));}
  save(){this.sim.s.lots=JSON.parse(JSON.stringify(this.homes.state));this.applied=JSON.stringify(this.sim.s.lots);this.sim.save();}
  // the Build button is always there (owner, 2026-12-19: "i dont want none of my functions to leave based on where i am"): building happens on
  // the Suburbs' lots, so from anywhere else it takes him there and starts
  get here(){return this.area()==='suburbs'&&this.mode()==='city';}
  tick(){if(!this.here){if(this.active)this.toggle(false);}else if(this.want){this.want=false;this.toggle(true);}}
  press(){if(this.indoors&&this.indoors())return;if(this.here)return this.toggle();this.want=false;if(this.goThere&&this.goThere()){this.want=true;this.toast('Off to the Suburbs to build…');}}
  toggle(on=!this.active){this.active=on;this.btn.classList.toggle('on',on);this.bar.style.display=on?'flex':'none';if(on)this.drawLots();else{this.clearLots();this.closeSheet();}}
  // lot outlines: gold = a home stands there, white = empty, blue = the one picked
  drawLots(){this.clearLots();const pos=[],colr=[];const add=(l,c)=>{const C=Math.cos(l.yaw),S=Math.sin(l.yaw),W=l.w/2-.15,D=l.d/2-.15,y=.32;
      const P=[[-W,-D],[W,-D],[W,D],[-W,D]].map(([a,b])=>[l.cx+a*C+b*S,y,l.cz-a*S+b*C]);for(let i=0;i<4;i++){pos.push(...P[i],...P[(i+1)%4]);colr.push(...c,...c);}};
    for(const l of this.homes.lots){const e=this.homes.entry(l);add(l,l===this.sel?[.5,.85,1]:e?[.95,.79,.3]:[1,1,1]);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colr,3));
    const m=new THREE.LineBasicMaterial({vertexColors:true,depthTest:false,transparent:true,opacity:.95});
    this.lines=new THREE.LineSegments(g,m);this.lines.renderOrder=999;this.lines.userData.areaShared=true;this.scene.add(this.lines);}
  clearLots(){if(this.lines){this.lines.removeFromParent();this.lines.geometry.dispose();this.lines.material.dispose();this.lines=null;}}
  // a tap while building: pick the lot under it (true = the tap was used)
  tap(px,py){if(!this.active)return false;const h=this.planeHit(px,py,.15);const l=h&&this.homes.lotAt(h.x,h.z);
    if(!l){this.toast('Tap inside a lot outline');return true;}this.open(l);return true;}
  open(l){this.sel=l;this.pickId=null;this.drawLots();const e=this.homes.entry(l),d=e&&designById(e.design);
    const S=this.sheet,q=s=>S.querySelector(s);q('[data-t]').textContent=d?d.name:'Empty lot';
    q('[data-s]').textContent=`${Math.round(l.w)} × ${Math.round(l.d)} m lot · placing and bulldozing are free in build mode`;
    const now=q('[data-now]');now.innerHTML='';const info=document.createElement('span');
    info.innerHTML=d?`On this lot now: <b>${d.name}</b> · ${d.style}`:'<b>Nothing built here.</b> Pick a home below.';now.appendChild(info);
    const B=(t,f,cls)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;b.onclick=f;now.appendChild(b);};
    if(d)B('New look',()=>this.set(l,{design:d.id,seed:(Math.random()*4294967295)>>>0},'A new look for the '+d.name));
    if(this.homes.state[lotKey(l)]!==undefined)B('Original',()=>this.set(l,undefined,'Back to how the street had it'));
    if(d)B('Bulldoze',()=>this.set(l,null,'Bulldozed: the lot is empty'),'bz');
    const gal=q('[data-gal]');gal.innerHTML='';
    for(const D of DESIGNS){const fits=fitsLot(D,l);const c=document.createElement('button');c.className='card'+(d&&d.id===D.id?' cur':'');c.dataset.id=D.id;
      c.innerHTML=`${this.thumbs[D.id]?`<img alt="" src="${this.thumbs[D.id]}">`:'<div class="ph"></div>'}<div class="tx"><div class="st">${D.style}</div><b>${D.name}</b><small>${D.beds} bed · ${D.baths} bath · ${D.stories} ${D.stories===1?'storey':'storeys'}${fits?'':' · a tight fit on this lot'}</small><small>${D.blurb}</small></div>`;
      c.onclick=()=>{this.pickId=D.id;gal.querySelectorAll('.card').forEach(x=>x.classList.toggle('sel',x===c));const p=q('[data-place]');p.disabled=false;p.textContent=(d?'Replace with the ':'Place the ')+D.name;};
      gal.appendChild(c);}
    const p=q('[data-place]');p.disabled=true;p.textContent='Pick a home';S.style.display='block';this.renderThumbs();}
  closeSheet(){this.sheet.style.display='none';this.sel=null;if(this.active)this.drawLots();}
  place(){if(!this.sel||!this.pickId)return;const D=designById(this.pickId);this.set(this.sel,{design:D.id,seed:hashKey(lotKey(this.sel)+':'+D.id+':'+Date.now())},'Placed the '+D.name);}
  set(l,entry,msg){const k=lotKey(l);if(entry===undefined)delete this.homes.state[k];else this.homes.state[k]=entry;this.homes.rebuild();this.save();if(msg)this.toast(msg);
    this.sheet.style.display='none';this.sel=null;this.drawLots();}
  // the gallery's pictures: each design on a sample lot, drawn once with the game's own renderer into a small picture
  renderThumbs(){if(this._thumbing)return;
    // a modelled design's picture is its Blender render (tools/homes/homes.py), so nothing is loaded just to draw a picture
    for(const d of DESIGNS){const t=HOME_GLB[d.id]&&HOME_GLB[d.id].thumb;if(t&&!this.thumbs[d.id]){this.thumbs[d.id]=assetURL(t);
      const card=this.sheet&&this.sheet.querySelector(`.card[data-id="${d.id}"]`),ph=card&&card.querySelector('.ph');if(ph){const i=document.createElement('img');i.alt='';i.src=this.thumbs[d.id];ph.replaceWith(i);}}}
    const todo=DESIGNS.filter(d=>!this.thumbs[d.id]);if(!todo.length)return;this._thumbing=true;this._glbParts=this._glbParts||{};
    const r=this.renderer,W=320,H=200,rt=new THREE.WebGLRenderTarget(W,H,{samples:4});rt.texture.colorSpace=THREE.SRGBColorSpace;const sc=new THREE.Scene();sc.background=new THREE.Color(0xa9cbe8);sc.environment=this.scene.environment||null;
    sc.add(new THREE.HemisphereLight(0xdfefff,0x6d7a55,1.4));const sun=new THREE.DirectionalLight(0xfff1d6,2.4);sun.position.set(-8,14,12);sc.add(sun);
    const gr=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.MeshStandardMaterial({color:0x7fae5c,roughness:1}));gr.rotation.x=-Math.PI/2;sc.add(gr);
    const cam=new THREE.PerspectiveCamera(36,W/H,.3,200),M=homeMaterials(),px=new Uint8Array(W*H*4),cv=document.createElement('canvas');cv.width=W;cv.height=H;const cx=cv.getContext('2d');
    const lot={cx:0,cz:0,yaw:0,w:16,d:13};
    const one=()=>{const d=todo.shift();if(!d){rt.dispose();gr.geometry.dispose();gr.material.dispose();this._thumbing=false;
        if(!this._again){this._again=true;setTimeout(()=>{for(const k of Object.keys(this.thumbs))if(!(HOME_GLB[k]&&HOME_GLB[k].thumb))delete this.thumbs[k];this.renderThumbs();},4000);}return;}
      const entry={design:d.id,seed:hashKey('gallery:'+d.id)},gl=HOME_GLB[d.id],h=gl?buildGlbHome(lot,entry,5):buildHome(lot,entry,5);const ms=[];
      for(const k of MAT_KEYS){const b=h.K.B[k];if(b.empty)continue;const g=b.geo();g.translate(0,0,h.dz);const m=new THREE.Mesh(g,M[k]);sc.add(m);ms.push(m);}
      // a modelled design: its full model, in this copy's colours (one instance each, so the palette tint works as on the street)
      if(gl&&!this._glbParts[d.id]){loadParts(gl.lod).then(p=>{this._glbParts[d.id]=p;todo.unshift(d);}).catch(()=>{this._glbParts[d.id]=[];todo.unshift(d);});
        for(const m of ms){m.removeFromParent();m.geometry.dispose();}setTimeout(one,30);return;}
      if(gl)for(const p of this._glbParts[d.id]){const m=new THREE.InstancedMesh(p.geo,p.mat,1);m.setMatrixAt(0,new THREE.Matrix4().makeTranslation(0,0,h.dz).multiply(p.local));
        m.setColorAt(0,p.key&&h.pal[p.key]?h.pal[p.key]:new THREE.Color(1,1,1));m.frustumCulled=false;m.userData.keepGeo=true;sc.add(m);ms.push(m);}
      const tall=d.stories>=3?1.35:d.stories>=2?1.12:1;cam.position.set(9.5,6.5*tall,15.5*tall);cam.lookAt(0,2.6*tall,0);
      const old=r.getRenderTarget(),te=r.toneMappingExposure;r.toneMappingExposure=1;r.setRenderTarget(rt);r.render(sc,cam);r.readRenderTargetPixels(rt,0,0,W,H,px);r.setRenderTarget(old);r.toneMappingExposure=te;
      const id=cx.createImageData(W,H);for(let y=0;y<H;y++)id.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);cx.putImageData(id,0,0);
      this.thumbs[d.id]=cv.toDataURL('image/jpeg',.85);for(const m of ms){m.removeFromParent();if(!m.userData.keepGeo)m.geometry.dispose();else m.dispose();}
      const card=this.sheet.querySelector(`.card[data-id="${d.id}"]`),ph=card&&card.querySelector('.ph,img');if(ph){const i=document.createElement('img');i.alt='';i.src=this.thumbs[d.id];ph.replaceWith(i);}
      setTimeout(one,30);};
    setTimeout(one,60);}
}

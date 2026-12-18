// the checks test-sims.mjs runs (kept apart so they read as a list)
export async function run({J,ok,shot}){
  // ---- 1. a plain body vs a sim on the same base: same detail at both levels
  let r=await J(`const plain=await new h.RiggedBody('resident2',h.anims).init();h.scene.add(plain.group);plain.group.position.x=-50;
    const sp=h.blankSpec('resident2','Test');const sim=await new h.SimBody(sp,h.anims).init();h.scene.add(sim.group);
    await h.settle(plain,30);await h.settle(sim,30);const far=[h.tris(plain.group),h.tris(sim.group),sim.activeKey];
    await h.settle(plain,2);await h.settle(sim,2);const near=[h.tris(plain.group),h.tris(sim.group),sim.activeKey];
    plain.dispose();sim.dispose();return {far,near}`);
  ok(r.far[2]==='lod'&&r.far[0]===r.far[1],`far away: the sim shows the light copy with the same triangles as the plain body (${r.far})`);
  ok(r.near[2]==='hi'&&r.near[0]===r.near[1]&&r.near[1]>r.far[1]*1.5,`up close: the full-detail copy, same triangles as the plain body (${r.near})`);
}
export async function run2({J,ok,shot}){
  // ---- 2. a full custom sim: another face, another hairstyle, a borrowed layer, colours, proportions
  let r=await J(`const g=await h.loadGLB(h.charPath('haven',true));const garments=h.garmentsOf(g.scene);
    const plain=await new h.RiggedBody('ara',h.anims).init();h.scene.add(plain.group);plain.group.position.x=-50;await h.settle(plain,3);
    let skin0=null;plain.group.traverse(o=>{if(o.isSkinnedMesh)[].concat(o.material).forEach(m=>{if(m.name==='skin')skin0=m.color.getHexString();});});
    const sp=h.normalizeSpec({...h.blankSpec('ara','Kim'),face:'haven',hair:'resident1',body:{height:1.12,build:1.2,legs:1.1,head:1.1},
      colors:{skin:'#6e4329',hair:'#a33a22',eyes:'#3d6f8f',brows:'#2b1b10'},layers:[{from:'haven',mesh:garments.find(n=>/cardigan/.test(n)),color:'#7a1f2b',fit:.014}]});
    const sim=await new h.SimBody(sp,h.anims).init();h.scene.add(sim.group);await h.settle(sim,3);for(let i=0;i<30;i++)sim.setPose({moving:false},.05);h.view(sim.group.position,4.2,1.1);
    const names=[];sim.group.traverse(o=>{if(o.isSkinnedMesh)names.push(o.name);});
    let skin=null,hair=null;sim.group.traverse(o=>{if(o.isSkinnedMesh)[].concat(o.material).forEach(m=>{if(m.name==='skin')skin=m;if(/hair/.test(m.name))hair=m;});});
    let skinA=null;plain.group.traverse(o=>{if(o.isSkinnedMesh)[].concat(o.material).forEach(m=>{if(m.name==='skin')skinA=m.color.getHexString();});});
    const cov=h.coverage();
    const foot=n=>{const v=new THREE.Vector3();return n.getObjectByName('ball_l').getWorldPosition(v).y-n.getWorldPosition(new THREE.Vector3()).y;};
    const out={garments,names,cov,skinChanged:skin&&skin.color.getHexString()!==skin0,plainSame:skinA===skin0,
      hairFrom:names.filter(n=>/hair/.test(n)),footSim:foot(sim.group),footPlain:foot(plain.group),
      height:(()=>{const v=new THREE.Vector3();return sim.group.getObjectByName('Head').getWorldPosition(v).y;})(),heightPlain:(()=>{const v=new THREE.Vector3();return plain.group.getObjectByName('Head').getWorldPosition(v).y-plain.group.position.y;})()};
    window.__sim=sim;window.__plain=plain;return out`);
  ok(r.garments.some(n=>/cardigan/.test(n)),'the wardrobe lists H.A.V.E.N.\'s garments ('+r.garments.join(', ')+')');
  ok(r.names.some(n=>/cardigan/.test(n)),'the borrowed cardigan is worn by the sim');
  ok(r.hairFrom.length&&r.hairFrom.every(n=>/long01/.test(n)),'hair is Resident 1\'s style, A.R.A.\'s bun is gone ('+r.hairFrom+')');
  ok(r.skinChanged&&r.plainSame,'the sim\'s skin is tinted and A.R.A.\'s own body keeps her colour (materials are the sim\'s own)');
  ok(r.cov.n>8000,'the custom sim renders up close ('+r.cov.n+' px)');
  ok(Math.abs(r.footSim-r.footPlain*1.12)<.03,`standing, feet stay on the floor with longer legs and more height (ball ${r.footSim.toFixed(3)} m vs ${(r.footPlain*1.12).toFixed(3)} m for the same body 12% taller)`);
  ok(r.height>r.heightPlain*1.08,`taller: head at ${r.height.toFixed(2)} m vs ${r.heightPlain.toFixed(2)} m`);
  await shot('custom-close');
  r=await J(`const s=window.__sim;await h.settle(s,40);h.view(s.group.position,40,1);return {k:s.activeKey,cov:h.coverage()}`);
  ok(r.k==='lod'&&r.cov.n>30,'40 m away the custom sim is the light copy and still draws ('+r.cov.n+' px)');
  await shot('custom-far');
  r=await J(`const s=window.__sim;h.view(s.group.position,2.2,1);await h.settle(s,2.2);return {k:s.activeKey,cov:h.coverage()}`);
  ok(r.k==='hi','back up close the full-detail copy returns, built with the same customisation');await shot('custom-hi');
  r=await J(`const s=window.__sim;const n=[];s.group.traverse(o=>{if(o.isSkinnedMesh)n.push(o.name);});return n`);
  ok(r.some(n=>/cardigan/.test(n))&&r.some(n=>/long01/.test(n)),'the full-detail copy has the same layer and hair');
}
export async function run3({J,ok}){
  // ---- 3. walking: longer legs don't sink through the floor (the walk keys the hip height)
  const r=await J(`const lowest=async(spec)=>{const s=await new h.SimBody(h.normalizeSpec({...h.blankSpec('resident1','W'),body:spec}),h.anims).init();await h.settle(s,30);
      let lo=Infinity;const v=new THREE.Vector3();for(let i=0;i<80;i++){s.setPose({moving:true,speed:1.6},.04);s.group.updateMatrixWorld(true);for(const n of ['ball_l','ball_r'])lo=Math.min(lo,s.group.getObjectByName(n).getWorldPosition(v).y);}s.dispose();return lo;};
    return {plain:await lowest({}),long:await lowest({legs:1.18}),short:await lowest({legs:.86})}`);
  ok(Math.abs(r.long-r.plain)<.03&&Math.abs(r.short-r.plain)<.03,`walking, the lowest toe is where the plain body's is (plain ${r.plain.toFixed(3)}, long legs ${r.long.toFixed(3)}, short ${r.short.toFixed(3)} m)`);
}
export async function run4({J,ok,shot}){
  // ---- 4. the flesh itself: slim-thick, bodybuilder and face structure change the mesh (not just bone sizes), on this sim only
  const r=await J(`
    const spread=(grp,bone)=>{const pts=[];grp.traverse(mesh=>{if(!mesh.isSkinnedMesh||!/^(body|clothes_)/.test(mesh.name))return;const pa=mesh.geometry.attributes.position,si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight,bs=mesh.skeleton.bones;
      for(let i=0;i<pa.count;i++){let b=-1,bw=0;for(let k=0;k<4;k++){const w=sw.getComponent(i,k);if(w>bw){bw=w;b=si.getComponent(i,k);}}if(bs[b]&&bs[b].name===bone&&bw>.6)pts.push(new THREE.Vector3().fromBufferAttribute(pa,i));}});
      const c=pts.reduce((a,p)=>a.add(p),new THREE.Vector3()).divideScalar(pts.length);return Math.sqrt(pts.reduce((a,p)=>a+p.distanceToSquared(c),0)/pts.length);};
    const nan=grp=>{let bad=0;grp.traverse(o=>{if(o.isSkinnedMesh){const a=o.geometry.attributes.position.array;for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i]))bad++;}});return bad;};
    const plain=await new h.RiggedBody('resident2',h.anims).init();await h.settle(plain,30);
    const before={th:spread(plain.group,'thigh_l'),wa:spread(plain.group,'spine_01')};
    const mk=async(body)=>{const s=await new h.SimBody(h.normalizeSpec({...h.blankSpec('resident2','S'),body}),h.anims).init();await h.settle(s,30);return s;};
    const base=await mk({}),thick=await mk(h.BODY_PRESETS['Slim-thick']),bb=await mk(h.BODY_PRESETS.Bodybuilder);
    const out={plain:before,base:{th:spread(base.group,'thigh_l'),wa:spread(base.group,'spine_01')},thick:{th:spread(thick.group,'thigh_l'),wa:spread(thick.group,'spine_01')},
      bb:{ua:spread(bb.group,'upperarm_l'),ua0:spread(base.group,'upperarm_l')},nan:nan(thick.group)+nan(bb.group)};
    // the plain body's own geometry is untouched by sims made after it
    out.plainAfter={th:spread(plain.group,'thigh_l'),wa:spread(plain.group,'spine_01')};
    let cl=0;thick.group.traverse(o=>{if(o.isSkinnedMesh&&/^clothes_/.test(o.name)&&o.userData.ownGeo)cl++;});out.clothesMoved=cl;
    // face: a longer nose and bigger eyes move this head's own vertices
    const face=await mk({noseLen:1.6,eyeSize:1.3,jaw:1.3});const nose=g=>{let m=null;g.traverse(o=>{if(o.isSkinnedMesh&&o.name==='body')m=o;});const pa=m.geometry.attributes.position;let mx=-Infinity;for(let i=0;i<pa.count;i++)mx=Math.max(mx,pa.getZ(i),pa.getY(i));return mx;};
    let fm=0;{let a=null,b=null;base.group.traverse(o=>{if(o.isSkinnedMesh&&o.name==='body')a=o;});face.group.traverse(o=>{if(o.isSkinnedMesh&&o.name==='body')b=o;});const A=a.geometry.attributes.position.array,B=b.geometry.attributes.position.array;for(let i=0;i<A.length;i++)fm=Math.max(fm,Math.abs(A[i]-B[i]));}
    out.faceMax=fm;out.faceNan=nan(face.group);
    if(window.__sim)window.__sim.group.visible=false;if(window.__plain)window.__plain.group.visible=false;h.scene.add(thick.group);thick.group.position.x=20;h.view(thick.group.position,3.6,1);for(let i=0;i<5;i++)thick.setPose({moving:false},.05);out.cov=h.coverage().n;
    window.__thick=thick;for(const b of [plain,base,bb,face])b.dispose();return out`);
  ok(r.base.th===r.plain.th,'a sim with no shape sliders keeps the body exactly as built ('+r.base.th.toFixed(4)+')');
  ok(r.thick.th>r.base.th*1.08&&r.thick.wa<r.base.wa*.95,`slim-thick: thicker thighs (${r.thick.th.toFixed(3)} vs ${r.base.th.toFixed(3)}) and a smaller waist (${r.thick.wa.toFixed(3)} vs ${r.base.wa.toFixed(3)}) on the mesh`);
  ok(r.bb.ua>r.bb.ua0*1.3,`bodybuilder: bigger upper arms (${r.bb.ua.toFixed(3)} vs ${r.bb.ua0.toFixed(3)})`);
  ok(r.plainAfter.th===r.plain.th&&r.plainAfter.wa===r.plain.wa,'the plain body\'s geometry is untouched by the sims (each sim gets its own)');
  ok(r.clothesMoved>0,'the clothes are reshaped with the body ('+r.clothesMoved+' garments)');
  ok(r.nan===0&&r.faceNan===0,'no broken vertices');
  ok(r.faceMax>.004,'the face sliders move this face\'s own vertices (up to '+(r.faceMax*1000).toFixed(1)+' mm)');
  ok(r.cov>4000,'the slim-thick sim renders ('+r.cov+' px)');
  await shot('slim-thick');
  const r2=await J(`const s=window.__thick;s.lod(2);await h.settle(s,2);const n=[];s.group.traverse(o=>{if(o.isSkinnedMesh&&o.name==='body')n.push(o.userData.ownGeo);});return {k:s.activeKey,own:n}`);
  ok(r2.k==='hi'&&r2.own.every(Boolean),'up close the full-detail copy is shaped too');
}
export async function run5({J,ok,shot,E}){
  // ---- 5. side view and the face up close (renders for a look; SHOTS=1)
  if(!process.env.SHOTS)return;
  await J(`const s=window.__thick;s.lod(3);await h.settle(s,3);h.camera.position.set(23.5,1.1,0);h.camera.lookAt(20,1,0);return 1`);await shot('slim-thick-side');
  await J(`const f=await new h.SimBody(h.normalizeSpec({...h.blankSpec('resident2','F'),body:{noseLen:1.5,noseW:1.3,jaw:1.35,chin:1.4,lips:1.5,eyeSize:1.25,cheeks:1.6}}),h.anims).init();h.scene.add(f.group);f.group.position.x=40;await h.settle(f,1);
    const v=new THREE.Vector3();f.group.getObjectByName('Head').getWorldPosition(v);h.camera.position.set(40,v.y+.08,.55);h.camera.lookAt(40,v.y+.07,0);
    const g=await new h.SimBody(h.normalizeSpec(h.blankSpec('resident2','G')),h.anims).init();h.scene.add(g.group);g.group.position.x=60;await h.settle(g,1);window.__faces=[f,g];return 1`);await shot('face-shaped');
  await J(`const g=window.__faces[1];const v=new THREE.Vector3();g.group.getObjectByName('Head').getWorldPosition(v);h.camera.position.set(60,v.y+.08,.55);h.camera.lookAt(60,v.y+.07,0);return 1`);await shot('face-plain');
}
export async function run6({J,ok}){
  // ---- 6. every slider at its very end, both ways, on every base: no broken vertices, the body still stands and draws
  const r=await J(`const out=[];for(const base of ['resident1','resident2','haven']){for(const end of [2,3]){const body={};for(const s of h.SLIDERS)body[s[0]]=s[end];
      const b=await new h.SimBody(h.normalizeSpec({...h.blankSpec(base,'X'),body}),h.anims).init();await h.settle(b,2);
      let bad=0;b.group.traverse(o=>{if(o.isSkinnedMesh){const a=o.geometry.attributes.position.array;for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i]))bad++;}});
      b.group.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(b.group);out.push({base,end:end===2?'min':'max',bad,h:box.max.y-box.min.y,low:box.min.y});b.dispose();}}return out`);
  ok(r.every(x=>x.bad===0&&x.h>.8&&x.h<4&&Number.isFinite(x.low)),'every slider at its minimum and maximum, on three bodies: no broken vertices, a body of sane size ('+r.map(x=>x.base+' '+x.end+' '+x.h.toFixed(2)+'m').join(', ')+')');
}
export async function run7({J,ok}){
  // ---- 7. the seat is a rounded mass (owner, 2026-12-16: "her ass flat, but all the way out ... that needs to get rounded or I need
  // to be able to round it out in the game"). Each point's move, binned by its height on the body as built (bind pose, behind the
  // hips): the old push was biggest right under the waistband and kept going down the thigh (a flat shelf).
  const r=await J(`
    const pts=async(base,body)=>{const s=await new h.SimBody(h.normalizeSpec({...h.blankSpec(base,'R'),body}),h.anims).init();const root=s.models.lod.root;root.updateMatrixWorld(true);
      const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),P={};root.traverse(o=>{if(o.isBone&&!P[o.name])P[o.name]=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);});
      const up=P.neck_01.clone().sub(P.pelvis).normalize(),side=P.thigh_l.clone().sub(P.thigh_r).normalize(),fwd=new THREE.Vector3().crossVectors(side,up).normalize();if(P.ball_l.clone().sub(P.foot_l).dot(fwd)<0)fwd.negate();side.crossVectors(up,fwd).normalize();
      const out={},v=new THREE.Vector3();let bad=0,tris=0;
      root.traverse(o=>{if(!o.isSkinnedMesh)return;if(o.geometry.index)tris+=o.geometry.index.count/3;if(!/^(body|clothes_)/.test(o.name))return;const pa=o.geometry.attributes.position,m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),a=[];
        for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(m).sub(P.pelvis);const x=v.dot(side),y=v.dot(up),z=v.dot(fwd);if(!Number.isFinite(x+y+z))bad++;a.push(x,y,z);}out[o.name]=a;});
      s.dispose();return {out,bad,tris};};
    const res={};for(const base of ['resident2','ara','haven']){const a=await pts(base,{});
      const bins=async(body)=>{const b=await pts(base,body),B={};for(const [n,A] of Object.entries(a.out)){const S=b.out[n];if(!S)continue;
          for(let i=0;i<A.length;i+=3){const x=A[i],y=A[i+1],z=A[i+2];if(z>-.06||Math.abs(x)>.17)continue;const k=(Math.round(y*50)/50).toFixed(2);const e=B[k]||(B[k]=[0,0,0]);e[0]+=z-S[i+2];e[1]+=y-S[i+1];e[2]++;}}
        const o={};for(const [k,e] of Object.entries(B))o[k]=[+(e[0]/e[2]).toFixed(4),+(e[1]/e[2]).toFixed(4)];return {o,bad:b.bad,tris:b.tris};};
      const st=await bins(h.BODY_PRESETS['Slim-thick']),flat=await bins({glutes:1.6,gluteRound:.3}),round=await bins({glutes:1.6,gluteRound:2});
      res[base]={st:st.o,flat:flat.o,round:round.o,bad:a.bad+st.bad+flat.bad+round.bad,tris:[a.tris,st.tris]};}
    return res`);
  for(const [base,x] of Object.entries(r)){
    const ks=Object.keys(x.st).map(Number).filter(k=>k<.3&&k>-.6).sort((a,b)=>b-a),back=(o,y)=>{const k=ks.reduce((m,k)=>Math.abs(k-y)<Math.abs(m-y)?k:m,ks[0]);const e=o[k.toFixed(2)];return e?e[0]:0;};
    const peak=ks.reduce((m,k)=>back(x.st,k)>back(x.st,m)?k:m,ks[0]),P=back(x.st,peak);
    ok(P>.03&&peak<0.03&&peak>-0.2,`${base}: slim-thick pushes the seat out most at the glutes' own height (${(P*100).toFixed(1)} cm at ${peak.toFixed(2)} m from the hip joint), not under the waistband`);
    ok(back(x.st,peak+.18)<P*.45,`${base}: it eases into the lower back above (${(back(x.st,peak+.18)*100).toFixed(1)} cm 18 cm up): no shelf`);
    ok(back(x.st,peak-.22)<P*.5,`${base}: it tucks back in at the fold under it (${(back(x.st,peak-.22)*100).toFixed(1)} cm 22 cm down): rounded, not a slab down the thigh`);
    // roundness: under the peak, the round end moves the flesh down as well as back (outward and downward round the curve); the
    // flat end mostly straight back
    let dr=0,br=0,df=0,bf=0;for(const k of ks)if(k<peak-.03&&k>peak-.14){const R=x.round[k.toFixed(2)],F=x.flat[k.toFixed(2)];if(R){br+=R[0];dr+=R[1];}if(F){bf+=F[0];df+=F[1];}}
    ok(dr/br>df/bf+.15&&br>bf,`${base}: the roundness slider rounds the underside out and down (down vs back under the peak: ${(dr/br).toFixed(2)} at roundness 2, ${(df/bf).toFixed(2)} at 0.3) and fills it (${(br*100).toFixed(1)} vs ${(bf*100).toFixed(1)})`);
    ok(x.bad===0,`${base}: no broken vertices`);
    ok(x.tris[1]>x.tris[0]&&x.tris[1]<x.tris[0]*2.5,`${base}: the seat is split finer to carry the curve, and only there (${x.tris[0]} -> ${x.tris[1]} triangles)`);
  }
}
export async function run8({J,ok}){
  // ---- 8. standing in the relaxed pose, seen from behind and both back 3/4s: no skin shows through the garment over the seat.
  // Skin green, that garment red, the rest hidden: pixels where the garment alone draws red but skin and garment together draw
  // green are skin through the garment (or a hand in front, the same with and without the sliders), against the body as built.
  const r=await J(`
    const look=async(base,body,garment)=>{const s=await new h.SimBody(h.normalizeSpec({...h.blankSpec(base,'P'),body}),h.anims).init();h.scene.add(s.group);s.group.position.set(80,0,0);await h.settle(s,2);for(let k=0;k<5;k++)s.setPose({moving:false},.05);
      const G=new THREE.MeshBasicMaterial({color:0x00ff00}),R=new THREE.MeshBasicMaterial({color:0xff0000,side:THREE.DoubleSide});let skin=null;
      s.group.traverse(o=>{if(!o.isSkinnedMesh)return;if(o.name==='body'){o.material=G;skin=o;}else if(garment.test(o.name))o.material=R;else o.visible=false;});
      const p=new THREE.Vector3();s.group.getObjectByName('pelvis').getWorldPosition(p);const gl=h.renderer.getContext(),W=480,H=480,A=new Uint8Array(W*H*4),B=new Uint8Array(W*H*4);let n=0;
      for(const [x,z] of [[0,-1.6],[1.15,-1.15],[-1.15,-1.15]]){h.camera.position.set(p.x+x,p.y,p.z+z);h.camera.lookAt(p.x,p.y-.05,p.z);
        skin.visible=false;h.renderer.render(h.scene,h.camera);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,A);skin.visible=true;h.renderer.render(h.scene,h.camera);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,B);
        for(let i=0;i<A.length;i+=4)if(A[i]>200&&A[i+1]<60&&B[i+1]>200&&B[i]<60)n++;}
      s.dispose();return n;};
    const out={};for(const [base,re] of [['resident2',/shorts/],['haven',/pants/],['ara',/skirt/]]){out[base]={plain:await look(base,{},re),st:await look(base,h.BODY_PRESETS['Slim-thick'],re),big:await look(base,{glutes:2.4,gluteRound:2.2,hipW:1.7},re)};}
    return out`);
  for(const [base,x] of Object.entries(r))ok(x.st<=x.plain+25&&x.big<=x.plain+60,`${base}: no skin through the garment over the seat, standing, from behind and both back 3/4s (skin pixels where the garment should be: as built ${x.plain}, slim-thick ${x.st}, every seat slider at max ${x.big})`);
}
export async function run10({J,ok}){
  // ---- 10. no spikes or dents in a reshaped garment (2026-12-17: the coat's hang read cell by cell left a column of dark dots
  // down each side). Per garment, over the back below the waist: how far each point sits off the average of its mesh neighbours
  // (welded), along the back, over the mean neighbour distance. A smooth surface keeps it small; the shaped garment's worst may not
  // be much worse than the garment as built.
  const r=await J(`
    const lap=async(base,body)=>{const s=await new h.SimBody(h.normalizeSpec({...h.blankSpec(base,'L'),body}),h.anims).init();const root=s.models.lod.root;root.updateMatrixWorld(true);
      const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),P={};root.traverse(o=>{if(o.isBone&&!P[o.name])P[o.name]=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);});
      const up=P.neck_01.clone().sub(P.pelvis).normalize(),side=P.thigh_l.clone().sub(P.thigh_r).normalize(),fwd=new THREE.Vector3().crossVectors(side,up).normalize();if(P.ball_l.clone().sub(P.foot_l).dot(fwd)<0)fwd.negate();side.crossVectors(up,fwd).normalize();
      const out={},v=new THREE.Vector3();root.traverse(o=>{if(!o.isSkinnedMesh||!/^clothes_/.test(o.name)||!o.geometry.index)return;const pa=o.geometry.attributes.position,m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);
        const X=[],Y=[],Z=[],id=new Int32Array(pa.count),key=new Map();
        for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(m).sub(P.pelvis);const x=v.dot(side),y=v.dot(up),z=v.dot(fwd);const k=Math.round(x*2e4)+','+Math.round(y*2e4)+','+Math.round(z*2e4);let j=key.get(k);if(j==null){j=X.length;key.set(k,j);X.push(x);Y.push(y);Z.push(z);}id[i]=j;}
        const nb=X.map(()=>new Set()),ix=o.geometry.index.array;for(let t=0;t<ix.length;t+=3){const a=id[ix[t]],b=id[ix[t+1]],c=id[ix[t+2]];nb[a].add(b).add(c);nb[b].add(a).add(c);nb[c].add(a).add(b);}
        let worst=0;for(let j=0;j<X.length;j++){if(!(Z[j]<-.02&&Y[j]<0&&Y[j]>-.6&&Math.abs(X[j])<.24))continue;const n=[...nb[j]].filter(q=>q!==j);if(n.length<3)continue;
          let mz=0,el=0;for(const q of n){mz+=Z[q];el+=Math.hypot(X[q]-X[j],Y[q]-Y[j],Z[q]-Z[j]);}mz/=n.length;el/=n.length;if(el<1e-4)continue;worst=Math.max(worst,Math.abs(mz-Z[j])/el);}
        out[o.name.replace(/^clothes_[a-z]+_/,'')]=worst;});s.dispose();return out;};
    const res={};for(const base of ['haven','resident2','ara']){const a=await lap(base,{}),b=await lap(base,h.BODY_PRESETS['Slim-thick']),c=await lap(base,{glutes:2.4,gluteRound:2.2,hipW:1.7});res[base]={a,b,c};}
    return res`);
  // tight garments (shorts, trousers, a mini skirt) follow the cleft between the cheeks on purpose: real curvature, not a spike
  // (their shape and the skin under them are run7 / run8); this is for what should lie smooth over the seat (coats, shirts, tops)
  for(const [base,x] of Object.entries(r))for(const n of Object.keys(x.a).filter((n)=>!/shorts|pants|trousers|jeans|skirt|leggings/.test(n)))ok(x.b[n]<=Math.max(x.a[n]*1.5,LAP)&&x.c[n]<=Math.max(x.a[n]*1.5,LAP*1.6),`${base} ${n}: no spikes or dents in the reshaped cloth (worst bump over neighbour distance: as built ${x.a[n].toFixed(2)}, slim-thick ${x.b[n].toFixed(2)}, max ${x.c[n].toFixed(2)})`);
}
const LAP=+(process.env.SIM_LAP||0.35);
export async function run9({J,ok}){
  // ---- 9. a long garment hangs from the seat (2026-12-17: H.A.V.E.N.'s lab coat shrink-wrapped each cheek, pinched back in under
  // them, and her pants came through it). Bind pose, moves along the body's back direction, per garment.
  const r=await J(`
    const pts=async(base,body)=>{const s=await new h.SimBody(h.normalizeSpec({...h.blankSpec(base,'D'),body}),h.anims).init();const root=s.models.lod.root;root.updateMatrixWorld(true);
      const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),P={};root.traverse(o=>{if(o.isBone&&!P[o.name])P[o.name]=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);});
      const up=P.neck_01.clone().sub(P.pelvis).normalize(),side=P.thigh_l.clone().sub(P.thigh_r).normalize(),fwd=new THREE.Vector3().crossVectors(side,up).normalize();if(P.ball_l.clone().sub(P.foot_l).dot(fwd)<0)fwd.negate();side.crossVectors(up,fwd).normalize();
      const out={},v=new THREE.Vector3();root.traverse(o=>{if(!o.isSkinnedMesh||!/^clothes_/.test(o.name))return;const pa=o.geometry.attributes.position,m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),a=[];
        for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(m).sub(P.pelvis);a.push(v.dot(side),v.dot(up),v.dot(fwd));}out[o.name.replace(/^clothes_[a-z]+_/,'')]=a;});s.dispose();return out;};
    // the shaped garment's points matched to the plain one's: the first points are the original ones (refine only appends)
    const res={};for(const [base,body] of [['haven',h.BODY_PRESETS['Slim-thick']],['haven',{glutes:2.4,gluteRound:2.2,hipW:1.7}],['resident2',h.BODY_PRESETS['Slim-thick']],['ara',h.BODY_PRESETS['Slim-thick']]]){
      const a=await pts(base,{}),b=await pts(base,body),o={};
      for(const [n,A] of Object.entries(a)){const B=b[n];if(!B)continue;const rows=[];for(let i=0;i<A.length;i+=3)rows.push([A[i],A[i+1],A[i+2],A[i+2]-B[i+2]]);
        const band=(y0,y1,xm)=>{let s=0,c=0;for(const q of rows)if(q[2]<-.02&&Math.abs(q[0])<xm&&q[1]<y0&&q[1]>y1){s+=q[3];c++;}return c?s/c:null;};
        o[n]={seat:band(-.02,-.14,.12),fold:band(-.17,-.27,.12),under:band(-.3,-.5,.12),legs:band(-.45,-.7,.2)};}
      res[base+(res[base]?'-max':'')]=o;}
    return res`);
  const H=r.haven,coat=H['long_open_front']||Object.values(H).find((x,i)=>/cardigan/.test(Object.keys(H)[i]));
  const nm=Object.keys(H);ok(!!coat,'H.A.V.E.N. wears the long coat ('+nm.join(', ')+')');if(!coat)return;
  ok(coat.under>coat.seat*.55,`the coat hangs from the seat instead of pinching back in under it (back move under the seat ${(coat.under*100).toFixed(1)} cm, at the seat ${(coat.seat*100).toFixed(1)} cm)`);
  const pants=Object.entries(H).find(([n])=>/pants/.test(n))[1];
  ok(Math.abs(pants.legs)<.008,`her pants are not draped: down the legs they stay on the legs (${(pants.legs*100).toFixed(2)} cm back)`);
  // shorts and a mini skirt still tuck in at the fold under the cheeks (hung like the coat, they'd stay out there)
  for(const [k,re] of [['resident2',/shorts/],['ara',/skirt/]]){const [n,x]=Object.entries(r[k]).find(([n])=>re.test(n));
    ok(x.seat>.02&&(x.fold==null||x.fold<x.seat*.7),`${k} ${n}: a short, tight garment is not hung like a coat: it tucks in under the seat or ends above the fold (back move at the seat ${(x.seat*100).toFixed(1)} cm, at the fold ${x.fold==null?'none, it ends above':(x.fold*100).toFixed(1)+' cm'})`);}
  // the pants never show through the coat, standing (pants green, coat red, the rest hidden)
  const px=await J(`
    const look=async(body,walk)=>{const s=await new h.SimBody(h.normalizeSpec({...h.blankSpec('haven','Q'),body}),h.anims).init();h.scene.add(s.group);s.group.position.set(80,0,0);await h.settle(s,2);for(let k=0;k<(walk?walk:5);k++)s.setPose({moving:!!walk},.05);
      const G=new THREE.MeshBasicMaterial({color:0x00ff00}),R=new THREE.MeshBasicMaterial({color:0xff0000,side:THREE.DoubleSide});let inner=null;
      s.group.traverse(o=>{if(!o.isSkinnedMesh)return;if(/pants/.test(o.name)){o.material=G;inner=o;}else if(/cardigan/.test(o.name))o.material=R;else o.visible=false;});
      const p=new THREE.Vector3();s.group.getObjectByName('pelvis').getWorldPosition(p);const gl=h.renderer.getContext(),W=480,H=480,A=new Uint8Array(W*H*4),B=new Uint8Array(W*H*4);let n=0;
      for(const [x,z] of [[0,-1.6],[1.15,-1.15],[-1.15,-1.15]]){h.camera.position.set(p.x+x,p.y-.15,p.z+z);h.camera.lookAt(p.x,p.y-.2,p.z);
        inner.visible=false;h.renderer.render(h.scene,h.camera);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,A);inner.visible=true;h.renderer.render(h.scene,h.camera);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,B);
        for(let i=0;i<A.length;i+=4)if(A[i]>200&&A[i+1]<60&&B[i+1]>200&&B[i]<60)n++;}
      s.dispose();return n;};
    const o={plain:await look({}),st:await look(h.BODY_PRESETS['Slim-thick']),max:await look({glutes:2.4,gluteRound:2.2,hipW:1.7}),w:[]};
    // and walking, at a few points of the stride
    for(const f of [9,15,21])o.w.push([await look({},f),await look(h.BODY_PRESETS['Slim-thick'],f)]);return o`);
  ok(px.st<=px.plain+25&&px.max<=px.plain+60,`H.A.V.E.N.'s pants don't show through her coat, standing, from behind and both back 3/4s (pants pixels where the coat should be: as built ${px.plain}, slim-thick ${px.st}, every seat slider at max ${px.max})`);
  ok(px.w.every(([a,b])=>b<=a+40),`walking too (as built vs slim-thick at three points of the stride: ${px.w.map(([a,b])=>a+'/'+b).join(', ')})`);
}
export async function run11({J,ok,shot}){
  // ---- 11. the men's bases (2026-12-17): DeAndre (young adult) and Dino (boy), plus Elisa and Dina, build like any other base, at
  // both detail levels, with a borrowed outfit layer from another body and changed colours; a man is a man's body
  for(const base of ['deandre','dino','elisa','dina']){
    const r=await J(`const plain=await new h.RiggedBody('${base}',h.anims).init();h.scene.add(plain.group);plain.group.position.x=-50;
      const sp=h.normalizeSpec({...h.blankSpec('${base}','T'),colors:{skin:'#5a3a26',hair:'#1a120c'},body:{height:1.04,build:1.1}});
      const sim=await new h.SimBody(sp,h.anims).init();h.scene.add(sim.group);
      await h.settle(plain,30);await h.settle(sim,30);const far=[h.tris(plain.group),h.tris(sim.group),sim.activeKey];
      await h.settle(plain,2.5);await h.settle(sim,2.5);for(let i=0;i<30;i++)sim.setPose({moving:false},.05);const near=[h.tris(plain.group),h.tris(sim.group),sim.activeKey];
      h.view(sim.group.position,3.6,.95);const cov=h.coverage();const base=sp.base;plain.dispose();window.__last=sim;return {far,near,cov,base}`);
    ok(r.base==='${base}'.replace(/\$\{base\}/,'')||r.base===base,`${base}: accepted as a base (${r.base})`);
    ok(r.far[2]==='lod'&&r.far[0]===r.far[1],`${base}: far away, the light copy (${r.far})`);
    ok(r.near[2]==='hi'&&r.near[1]>r.far[1]*1.5,`${base}: up close, full detail (${r.near})`);
    ok(r.cov&&r.cov.n>2000,`${base}: the body is drawn (${r.cov&&r.cov.n} px)`);
    await shot('base-'+base);
    await J(`window.__last.dispose();return 1`);
  }
}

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
  ok(r.thick.th>r.base.th*1.25&&r.thick.wa<r.base.wa*.95,`slim-thick: thicker thighs (${r.thick.th.toFixed(3)} vs ${r.base.th.toFixed(3)}) and a smaller waist (${r.thick.wa.toFixed(3)} vs ${r.base.wa.toFixed(3)}) on the mesh`);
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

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

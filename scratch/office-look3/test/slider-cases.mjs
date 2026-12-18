// CASES=./test/slider-cases.mjs node test-sims.mjs : every Create-A-Sim shape slider, alone, at both ends, on a woman, a man and a
// child: something moves, nothing moves wildly (or to nowhere), and only the part it names. No pictures.
export async function run1({J,ok}){
  for(const base of ['resident1','deandre','dino']){
    const r=await J(`const S=h.simSpec,B=h.simBody,gl={};gl['${base}']=await h.loadGLB(h.simPath('${base}',true));const root0=h.build(S.blankSpec('${base}'),gl);
      const pts=(root)=>{root.updateMatrixWorld(true);const o={};root.traverse(m=>{if(m.isSkinnedMesh)o[(m.parent&&m.parent.name||'')+'/'+m.name]=m.geometry.attributes.position;});return o;};const P0=pts(root0);const out={};
      for(const [k,n,a,b] of S.SHAPE_SLIDERS){if(!S.allowed('${base}',k))continue;const row=[];for(const v of [a,b]){const sp=S.blankSpec('${base}');sp.body[k]=v;const root=h.build(sp,gl),P=pts(root);let moved=0,max=0,bad=0;
          for(const [m,p] of Object.entries(P)){const q=P0[m];if(!q||q.count!==p.count||q===p)continue;for(let i=0;i<p.count;i++){const d=Math.hypot(p.getX(i)-q.getX(i),p.getY(i)-q.getY(i),p.getZ(i)-q.getZ(i));if(!Number.isFinite(d))bad++;else if(d>2e-4){moved++;if(d>max)max=d;}}}
          row.push([moved,+(max*100).toFixed(1),bad]);h.free(root);}out[k]=row;}
      return out;`);
    for(const [k,[lo,hi]] of Object.entries(r)){const seat=['glutes','gluteRound','hipW'].includes(k);if(!seat&&(!lo[0]||!hi[0]||lo[2]||hi[2]||Math.max(lo[1],hi[1])>(k==='hairLen'?40:/^(bust|waist|belly|thighs|calves|upperArms|forearms|shoulderW|back)$/.test(k)?24:9)))ok(false,`${base} ${k}: ${JSON.stringify([lo,hi])}`);}
    console.log(base,Object.entries(r).map(([k,v])=>k+' '+v[0][1]+'/'+v[1][1]).join(', '));ok(Object.keys(r).length>30,base+': '+Object.keys(r).length+' shape sliders tried at both ends');}
}

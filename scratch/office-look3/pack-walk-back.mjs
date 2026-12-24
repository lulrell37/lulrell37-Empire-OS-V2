// node pack-walk-back.mjs : takes the walking-backwards clip out of combatAnims.glb into a small file of its own (assets/models/walkBack.glb),
// so he can step back with S anywhere without loading the whole fight library (owner, 2026-12-23: "i hope s allows me to walk backward").
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {prune,dedup} from '@gltf-transform/functions';
let opt={};try{const {MeshoptDecoder,MeshoptEncoder}=await import('meshoptimizer');await MeshoptDecoder.ready;await MeshoptEncoder.ready;opt={'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder};}catch(e){}
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies(opt),d=await io.read('../../assets/models/combatAnims.glb');
for(const a of d.getRoot().listAnimations())if(!/Walk_Bwd_Loop$/.test(a.getName())){a.listChannels().forEach(c=>c.dispose());a.listSamplers().forEach(s=>s.dispose());a.dispose();}
await d.transform(prune({keepLeaves:true}),dedup());await io.write('../../assets/models/walkBack.glb',d);console.log(d.getRoot().listAnimations().map(a=>a.getName()+' '+a.listChannels().length));

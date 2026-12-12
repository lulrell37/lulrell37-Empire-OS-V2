// Clothing for the Quaternius bodies, built from the "Persona Look References" note
// (Mr. Burrus's reference photos, as described there). A garment is NOT a box on a bone:
// it is the body's own skinned triangles for a region (chosen by which bone moves each
// vertex, and by height), pushed out along their normals and given a cloth material.
// It shares the body's skeleton, so every animation clip moves it with no retargeting.
// Pure three.js (no Expo imports) so it runs in Node / headless Chrome for the look tests.
import*as THREE from 'three';

const L=s=>[`${s}_l`,`${s}_r`];
export const BONES={
  torso:['pelvis','spine_01','spine_02','spine_03','neck_01',...L('clavicle')],
  arms:[...L('upperarm'),...L('lowerarm')],
  hands:[...L('hand')],
  thighs:[...L('thigh')],
  calves:[...L('calf')],
  feet:[...L('foot'),...L('ball')],
};

// region = {bones:[group names], y:[lo,hi] as a fraction of body height (0 = soles, 1 = head top)}
// off = how far (metres) the cloth stands off the skin
export const GARMENTS={
  topLong:{region:{bones:['torso','arms'],y:[0.58,0.84]},off:0.006},       // long-sleeve top / shirt
  topSleeveless:{region:{bones:['torso'],y:[0.58,0.84]},off:0.006,noArms:true},
  cropLong:{region:{bones:['torso','arms'],y:[0.64,0.84]},off:0.006},      // crop top: stops above the waist
  coat:{region:{bones:['torso','arms','thighs'],y:[0.36,0.85]},off:0.022,flare:0.03,hem:0.36}, // lab coat, to the knee
  jacket:{region:{bones:['torso','arms'],y:[0.55,0.85]},off:0.014},
  skirt:{region:{bones:['torso','thighs'],y:[0.44,0.585]},off:0.007,flare:0.05,hem:0.44},      // short skirt
  dress:{region:{bones:['torso','thighs'],y:[0.34,0.84]},off:0.007,noArms:true,flare:0.025,hem:0.36},
  pants:{region:{bones:['torso','thighs','calves','feet'],y:[0.04,0.60]},off:0.007,bodyOnly:'legs'},
  highPants:{region:{bones:['torso','thighs','calves','feet'],y:[0.04,0.66]},off:0.008,bodyOnly:'legs'},
  boots:{region:{bones:['feet','calves'],y:[0,0.2]},off:0.008},
  heels:{region:{bones:['feet'],y:[0,0.06]},off:0.006,heel:0.09},
};

// per-person looks. Colours are sRGB hex; hair.style picks the cap shape.
// `src` names the note line it came from (Persona Look References, 2026-12-11).
export const LOOKS={
  ara:{src:'A.R.A. photo: dark updo, glasses, black long-sleeve button-up, tight black leather skirt, black nails; his change: black heels',
    skin:0xE0B592,hair:{color:0x1b1412,style:'updo'},glasses:{color:0x111111},
    wear:[['topLong',0x141414,{rough:0.55}],['skirt',0x0c0c0c,{rough:0.22,metal:0.15}],['heels',0x0c0c0c,{rough:0.3}]]},
  haven:{src:'H.A.V.E.N. photo: blonde hair, white lab coat with a name tag, stethoscope, clipboard',
    skin:0xF0CDB0,hair:{color:0xE3C57A,style:'ponytail'},stethoscope:true,nameTag:true,
    wear:[['topLong',0xDDE3EA,{rough:0.7}],['pants',0x2B3440,{rough:0.7}],['coat',0xF4F6F8,{rough:0.75}],['boots',0x20242A,{rough:0.6}]]},
  selene:{src:'S.E.L.E.N.E. photo: long dark hair, sleeveless form-fitting pink satin dress, gold bracelet and necklace',
    skin:0xD9AE8D,hair:{color:0x1a1210,style:'long'},necklace:0xD4AF37,bracelet:0xD4AF37,
    wear:[['dress',0xE58AB0,{rough:0.25,metal:0.1}]]},
  muse1:{src:'JACKIE photo: long dark hair, black fur-trimmed bucket hat, black Prada jacket',
    skin:0xD2A581,hair:{color:0x1a1210,style:'long'},hat:{color:0x0f0f0f,style:'bucket'},
    wear:[['jacket',0x0d0d0d,{rough:0.4}],['pants',0x15171B,{rough:0.6}],['boots',0x0d0d0d,{rough:0.5}]]},
  stephanie:{src:'S.T.E.P.H.A.N.I.E. photo: pink hair, white zip-up outfit, pink boots, pink handbag',
    skin:0xF1D2B8,hair:{color:0xF06AA8,style:'long',flat:true},handbag:0xF49AC2,
    wear:[['topLong',0xF5F5F5,{rough:0.6}],['pants',0xF5F5F5,{rough:0.6}],['boots',0xF06AA8,{rough:0.45}]]},
  stephanieLab:{src:'S.T.E.P.H.A.N.I.E. lab outfit: lab coat, black pants, black-and-white Jordans, black-and-white trucker hat',
    skin:0xF1D2B8,hair:{color:0xF06AA8,style:'long',flat:true},hat:{color:0x111111,style:'trucker'},
    wear:[['pants',0x101010,{rough:0.6}],['coat',0xF4F6F8,{rough:0.75}],['boots',0xEDEDED,{rough:0.5}]]},
  aisha:{src:'A.I.S.H.A. photo: hair tied back, large black sunglasses, red lipstick, white long-sleeve crop top, high-waisted black leather pants, black boots, black handbag',
    skin:0xC99875,hair:{color:0x1a1210,style:'tied'},glasses:{color:0x050505,big:true},lips:0xB3122A,handbag:0x0a0a0a,
    wear:[['cropLong',0xF2F2F2,{rough:0.6}],['highPants',0x0c0c0c,{rough:0.22,metal:0.15}],['boots',0x0a0a0a,{rough:0.4}]]},
  resident1:{src:'Resident 1 photo: long straight hair, form-fitting light blue dress, wine glass',
    skin:0xE2B896,hair:{color:0x3a2a20,style:'long'},wear:[['dress',0x9CC3EA,{rough:0.5}]]},
  resident2:{src:'Resident 2 photo: hair in two high buns with baby hairs, white tank top, arm tattoo',
    skin:0xC08E69,hair:{color:0x1a1210,style:'buns'},wear:[['topSleeveless',0xF2F2F2,{rough:0.65}],['pants',0x2A3342,{rough:0.7}]]},
  resident3:{src:'Resident 3 photo: sunglasses, bright pink halter dress',
    skin:0xD7A783,hair:{color:0x1a1210,style:'long'},glasses:{color:0x050505,big:true},wear:[['dress',0xFF4FA0,{rough:0.4}]]},
  resident4:{src:'Resident 4 photo: long dark side-parted hair, pink long-sleeve top, black pants, pink phone case',
    skin:0xD5A482,hair:{color:0x1a1210,style:'long'},wear:[['topLong',0xF08CB0,{rough:0.6}],['pants',0x111111,{rough:0.65}],['boots',0x111111,{rough:0.5}]]},
};
// Men and the story characters (no photo references for these: outfits follow the roles he gave, 2026-12-11).
Object.assign(LOOKS,{
  burrus:{src:'Mr. Burrus: navy suit, gold tie, short black hair',skin:0x8A5A3A,hair:{color:0x0e0b09,style:'short'},
    wear:[['topLong',0x1c2233,{rough:0.55}],['pants',0x1c2233,{rough:0.6}],['boots',0x0c0c10,{rough:0.4}]]},
  jarvis:{src:'J.A.R.V.I.S.: charcoal engineer jacket with orange trim, grey hair',skin:0xE8C4A0,hair:{color:0x6a6a70,style:'short'},
    wear:[['topLong',0x2b2f36,{rough:0.55}],['jacket',0x3a3f48,{rough:0.45}],['pants',0x1b1d22,{rough:0.6}],['boots',0x101114,{rough:0.4}]]},
  atlas:{src:'A.T.L.A.S.: gold-trimmed brown suit',skin:0xB57A52,hair:{color:0x1a1a1a,style:'short'},
    wear:[['topLong',0xE9E2D0,{rough:0.6}],['jacket',0x5a3d24,{rough:0.5}],['pants',0x3a2a1c,{rough:0.6}],['boots',0x14100c,{rough:0.4}]]},
  talon:{src:'T.A.L.O.N.: green trader jacket, black pants',skin:0x8A5A3A,hair:{color:0x111111,style:'short'},
    wear:[['topLong',0x161a1c,{rough:0.6}],['jacket',0x17C08B,{rough:0.4}],['pants',0x101214,{rough:0.6}],['boots',0x0c0c0c,{rough:0.4}]]},
  rogue:{src:'R.O.G.U.E.: green hoodie, dark jeans',skin:0xD9A273,hair:{color:0x262626,style:'short'},
    wear:[['topLong',0x4A9E7A,{rough:0.75}],['pants',0x1f2733,{rough:0.7}],['boots',0xe8e8e8,{rough:0.5}]]},
  batman:{src:'Batman: black tactical suit, cowl with ears, long cape, utility belt',skin:0xD9B08C,hair:{color:0x0b0b12,style:'short'},
    cowl:{color:0x0b0b12},cape:{color:0x12121a,len:1.25},belt:0xC89B3C,
    wear:[['topLong',0x1d1d28,{rough:0.45}],['pants',0x1d1d28,{rough:0.45}],['jacket',0x23233a,{rough:0.4}],['boots',0x0b0b10,{rough:0.4}]]},
  doom:{src:'Doctor Doom: iron mask, green hood and cloak, steel armour',skin:0x9AA1A9,hair:{color:0x2f5d2c,style:'short'},
    mask:{color:0x8d949c},hood:{color:0x2c5a2a},cape:{color:0x2c5a2a,len:1.3},belt:0x8d949c,
    wear:[['topLong',0x3F6B3A,{rough:0.5}],['jacket',0x6f767e,{rough:0.3,metal:0.6}],['pants',0x2a3a2a,{rough:0.6}],['boots',0x6f767e,{rough:0.3,metal:0.6}]]},
  abraham:{src:'Abraham: cream robe with a gold sash, white beard, staff',skin:0xC58C5F,hair:{color:0xE8E8E8,style:'short'},beard:0xE8E8E8,
    wear:[['dress',0xE4D8B4,{rough:0.7}],['topLong',0xE4D8B4,{rough:0.7}],['boots',0x6a4a28,{rough:0.6}]]},
  malaysia:{src:'Malaysia (no photo yet): long dark hair, lavender dress',skin:0xC58C5F,hair:{color:0x2a1a14,style:'long'},
    wear:[['dress',0xB9A4FF,{rough:0.5}]]},
});

// Everyone else on the floor (worker #408): no photo from him yet, so each is a real body (not the mannequin) in a role
// outfit in their own colour. When he sends a photo, replace the line with one built from it (Persona Look References).
Object.assign(LOOKS,{
  scribe:{src:'S.C.R.I.B.E. (no photo yet): writer, blue shirt, dark jeans, short dark hair',skin:0xD9A273,hair:{color:0x1a1412,style:'short'},
    wear:[['topLong',0x3FA7D6,{rough:0.65}],['pants',0x232a38,{rough:0.7}],['boots',0x14161a,{rough:0.5}]]},
  hook:{src:'H.O.O.K. (no photo yet): hook writer, orange hoodie, black pants',skin:0xC99875,hair:{color:0x15110f,style:'short'},
    wear:[['topLong',0xE4572E,{rough:0.75}],['pants',0x15171b,{rough:0.65}],['boots',0xeeeeee,{rough:0.5}]]},
  sage:{src:'S.A.G.E. (no photo yet): researcher, soft blue sweater, grey trousers, hair tied back',skin:0xE2B896,hair:{color:0x3a2a20,style:'tied'},
    wear:[['topLong',0x6C8EBF,{rough:0.7}],['pants',0x4a4f58,{rough:0.65}],['boots',0x1c1c20,{rough:0.5}]]},
  woke:{src:'W.O.K.E. (no photo yet): truth analyst, purple jacket over black, short hair',skin:0xB57A52,hair:{color:0x111111,style:'short'},
    wear:[['topLong',0x16161c,{rough:0.6}],['jacket',0x9B6BFF,{rough:0.45}],['pants',0x16161c,{rough:0.6}],['boots',0x0c0c10,{rough:0.4}]]},
  wire:{src:'W.I.R.E. (no photo yet): news analyst, rust blazer, white blouse, dark skirt',skin:0xC99875,hair:{color:0x2a1a14,style:'long'},
    wear:[['topLong',0xF2F2F2,{rough:0.6}],['jacket',0xC75B4A,{rough:0.5}],['skirt',0x1b1b20,{rough:0.55}],['heels',0x111111,{rough:0.4}]]},
  scout:{src:'S.C.O.U.T. (no photo yet): outreach, bright blue jacket, white top, jeans',skin:0xD7A783,hair:{color:0x1a1210,style:'ponytail'},
    wear:[['topLong',0xF2F2F2,{rough:0.6}],['jacket',0x2E86FF,{rough:0.45}],['pants',0x2a3547,{rough:0.7}],['boots',0xf0f0f0,{rough:0.5}]]},
  nova:{src:'N.O.V.A. (no photo yet): analyst, indigo jacket, grey shirt, dark pants',skin:0xE8C4A0,hair:{color:0x2d2420,style:'short'},
    wear:[['topLong',0x8a8e99,{rough:0.6}],['jacket',0x7C83FF,{rough:0.45}],['pants',0x1d2029,{rough:0.65}],['boots',0x101114,{rough:0.4}]]},
  pulse:{src:'P.U.L.S.E. (no photo yet): analytics, light blue shirt, navy trousers',skin:0x8A5A3A,hair:{color:0x0e0b09,style:'short'},
    wear:[['topLong',0x8FB7C9,{rough:0.6}],['pants',0x1e2638,{rough:0.65}],['boots',0x14100c,{rough:0.45}]]},
  andrew:{src:'ANDREW (no photo yet): accountability coach, charcoal tracksuit top, black joggers',skin:0xB57A52,hair:{color:0x0e0b09,style:'short'},
    wear:[['topLong',0x5A5A5A,{rough:0.7}],['pants',0x16171a,{rough:0.7}],['boots',0xf0f0f0,{rough:0.5}]]},
  pen:{src:'P.E.N. (no photo yet): prompt writer, lilac cardigan, dark trousers',skin:0xF0CDB0,hair:{color:0x3a2a20,style:'short'},
    wear:[['topLong',0xE9E4F2,{rough:0.7}],['jacket',0x8E7CC3,{rough:0.6}],['pants',0x232530,{rough:0.65}],['boots',0x18181c,{rough:0.5}]]},
  muse2:{src:'MUSE II (no photo yet): influencer, teal satin top, black high-waisted pants',skin:0xC08E69,hair:{color:0x1a1210,style:'long'},
    wear:[['topSleeveless',0x14B8A6,{rough:0.3,metal:0.1}],['highPants',0x0c0c0c,{rough:0.3}],['heels',0x0c0c0c,{rough:0.35}]]},
  muse3:{src:'MUSE III (no photo yet): influencer, amber dress',skin:0xE2B896,hair:{color:0x5a3a22,style:'long'},
    wear:[['dress',0xF59E0B,{rough:0.4}],['heels',0xf3e7cf,{rough:0.4}]]},
  forge:{src:'F.O.R.G.E. (no photo yet): batch maker, orange work jacket, black pants',skin:0xD9A273,hair:{color:0x1a1a1a,style:'short'},
    wear:[['topLong',0x2b2b30,{rough:0.7}],['jacket',0xFF5A1F,{rough:0.5}],['pants',0x1a1a1e,{rough:0.7}],['boots',0x3a2a1c,{rough:0.6}]]},
  herald:{src:'H.E.R.A.L.D. (no photo yet): publisher, blue blazer, white shirt, grey trousers',skin:0xC99875,hair:{color:0x15110f,style:'short'},
    wear:[['topLong',0xF4F4F4,{rough:0.6}],['jacket',0x3B82F6,{rough:0.45}],['pants',0x3d414a,{rough:0.65}],['boots',0x111114,{rough:0.45}]]},
});
// the same note's stephanie but at home in the mansion
export const LOOK_IDS=Object.keys(LOOKS);

// vertices' dominant bone name per vertex of a skinned mesh
function dominantBones(mesh){
  const g=mesh.geometry,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,names=mesh.skeleton.bones.map(b=>b.name);
  const out=new Array(si.count);
  for(let i=0;i<si.count;i++){
    let best=0,bw=-1;
    for(let k=0;k<4;k++){const w=sw.getComponent(i,k);if(w>bw){bw=w;best=si.getComponent(i,k);}}
    out[i]=names[best];
  }
  return out;
}

// Build one garment mesh from the body skinned mesh. Returns null when the region has no triangles.
export function makeGarment(body,spec,{color,rough=0.6,metal=0}={}){
  const g=body.geometry,pos=g.attributes.position,nor=g.attributes.normal;
  g.computeBoundingBox();
  const bb=g.boundingBox,H=bb.max.y-bb.min.y;
  const dom=body.userData._dom||(body.userData._dom=dominantBones(body));
  const allowed=new Set(spec.region.bones.flatMap(k=>BONES[k]||[]));
  if(spec.noArms)for(const b of BONES.arms.concat(BONES.hands))allowed.delete(b);
  const [lo,hi]=spec.region.y;
  const ok=i=>{
    const fy=(pos.getY(i)-bb.min.y)/H;
    return allowed.has(dom[i])&&fy>=lo&&fy<=hi;
  };
  const idx=g.index?g.index.array:null;
  const keep=[];
  const n=idx?idx.length:pos.count;
  for(let t=0;t<n;t+=3){
    const a=idx?idx[t]:t,b=idx?idx[t+1]:t+1,c=idx?idx[t+2]:t+2;
    if(ok(a)&&ok(b)&&ok(c))keep.push(a,b,c);
  }
  if(!keep.length)return null;
  const ng=new THREE.BufferGeometry();
  // shell: same vertex arrays (so skin weights / uvs carry over), pushed along the normal
  const p2=new Float32Array(pos.count*3);
  // flare: below the hip the cloth swings out sideways (skirt / dress / coat hem) instead of hugging the leg
  const hipY=bb.min.y+H*0.53,hemY=bb.min.y+H*(spec.hem??0.40),fl=spec.flare||0;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    let o=spec.off,fx=0,fz=0;
    if(fl&&y<hipY&&dom[i]&&/thigh|calf|foot|ball/.test(dom[i])){
      const t=Math.min(1,(hipY-y)/Math.max(1e-3,hipY-hemY));
      const side=dom[i].endsWith('_l')?1:-1;
      fx=side*fl*t;fz=0;o+=fl*0.35*t;
    }
    p2[i*3]=x+nor.getX(i)*o+fx;p2[i*3+1]=y+nor.getY(i)*o;p2[i*3+2]=z+nor.getZ(i)*o+fz;
  }
  ng.setAttribute('position',new THREE.BufferAttribute(p2,3));
  ng.setAttribute('normal',nor);ng.setAttribute('skinIndex',g.attributes.skinIndex);ng.setAttribute('skinWeight',g.attributes.skinWeight);
  ng.setIndex(keep);
  const mat=new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,side:THREE.DoubleSide});
  const m=new THREE.SkinnedMesh(ng,mat);
  m.bind(body.skeleton,body.bindMatrix);
  m.frustumCulled=false;m.name='garment';
  m.userData.garment=true;
  return m;
}

// Apply a LOOKS entry to a loaded Quaternius body (a cloned scene). Returns the list of added objects.
export function dressBody(root,look){
  const added=[];
  let body=null,hairMesh=null;
  root.traverse(o=>{
    if(o.isSkinnedMesh){
      const mn=(o.material&&o.material.name)||'';
      if(/Superhero/.test(mn))body=o;else if(/Hair/.test(mn))hairMesh=o;
    }
  });
  if(!body)return added;
  // skin: multiply the painted atlas (it is mid-tone) toward the wanted tone
  // the painted atlas averages about (0.80,0.55,0.42): darken toward a deeper tone, lift toward a lighter one with a little emissive
  const sm=body.material.clone();const want=new THREE.Color(look.skin||0xC8956F),avg=new THREE.Color(0.80,0.55,0.42);
  sm.color=new THREE.Color(Math.min(1,want.r/avg.r),Math.min(1,want.g/avg.g),Math.min(1,want.b/avg.b));
  const lum=c=>0.2126*c.r+0.7152*c.g+0.0722*c.b;
  sm.emissive=want.clone().multiplyScalar(Math.max(0,lum(want)-lum(avg))*0.7);
  body.material=sm;
  if(hairMesh&&look.hair){
    const hm=hairMesh.material.clone();
    hm.color=new THREE.Color(look.hair.color);
    if(look.hair.flat)hm.map=null;   // dyed colours (pink / blonde) replace the dark strand map
    hairMesh.material=hm;
  }
  added.push(...addHeadAndAccessories(root,body,look));
  for(const [name,color,opt] of look.wear||[]){
    const spec=GARMENTS[name];if(!spec)continue;
    const m=makeGarment(body,spec,{color,rough:opt?.rough,metal:opt?.metal});
    if(m){body.parent.add(m);added.push(m);}
  }
  return added;
}

// ---- hair, hats, glasses, jewellery: small meshes fixed to a bone at the rest pose ----
function fixToBone(root,bone,mesh){
  // `mesh` carries its desired transform in the root's space at rest; re-express it in the bone's frame
  root.updateMatrixWorld(true);mesh.updateMatrix();
  const boneInRoot=new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(bone.matrixWorld);
  const local=new THREE.Matrix4().copy(boneInRoot).invert().multiply(mesh.matrix);
  mesh.matrixAutoUpdate=false;mesh.matrix.copy(local);mesh.matrixWorldNeedsUpdate=true;
  bone.add(mesh);return mesh;
}
const MAT=(color,rough=0.55,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
function ell(rx,ry,rz,x,y,z,mat){const m=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),mat);m.scale.set(rx,ry,rz);m.position.set(x,y,z);return m;}

export function addHeadAndAccessories(root,body,look){
  const out=[];
  const head=root.getObjectByName('Head'),neck=root.getObjectByName('neck_01');
  if(!head)return out;
  body.geometry.computeBoundingBox();
  const top=body.geometry.boundingBox.max.y;       // head top, in the body's own space (rest pose)
  const hr=0.098;                                  // head half-width
  const cy=top-0.115;                              // head centre height
  const add=(m)=>{out.push(fixToBone(root,head,m));};
  const hm=MAT(look.hair?.color??0x1a1210,0.5);
  if(look.hair){
    const style=look.hair.style||'long';
    const cap=ell(hr*1.06,hr*0.95,hr*1.0,0,cy+0.035,-0.028,hm);add(cap);
    if(style==='long'||style==='tied'||style==='ponytail'){
      const len=style==='long'?0.27:style==='ponytail'?0.2:0.12;
      if(style==='long'){add(ell(hr*1.12,len,0.075,0,cy-len*0.72,-0.075,hm));add(ell(0.03,len*0.8,0.06,hr*1.0,cy-len*0.55,0.0,hm));add(ell(0.03,len*0.8,0.06,-hr*1.0,cy-len*0.55,0.0,hm));}
      else add(ell(0.04,len,0.04,0,cy-len*0.5,-hr*1.25,hm));
    }
    if(style==='updo')add(ell(0.065,0.06,0.065,0,cy+hr*0.95,-0.06,hm));
    if(style==='buns'){add(ell(0.052,0.052,0.052,0.07,cy+hr*1.0,-0.02,hm));add(ell(0.052,0.052,0.052,-0.07,cy+hr*1.0,-0.02,hm));}
  }
  const dark=MAT(look.glasses?.color??0x111111,0.2,0.2);
  if(look.glasses){
    const big=look.glasses.big,rw=big?0.045:0.034,ry=big?0.03:0.026;
    const lensMat=big?dark:new THREE.MeshStandardMaterial({color:0x9fb7c9,roughness:0.1,transparent:true,opacity:0.22});
    for(const sx of[-1,1]){
      add(ell(rw,ry,0.005,sx*0.04,cy-0.018,hr*1.0+0.01,lensMat));
      if(!big){const fr=new THREE.Mesh(new THREE.TorusGeometry(0.03,0.0035,6,20),dark);fr.scale.set(1.1,0.9,1);fr.position.set(sx*0.04,cy-0.018,hr*1.0+0.01);add(fr);}
    }
    add(ell(0.014,0.004,0.004,0,cy-0.014,hr*1.0+0.01,dark));
  }
  if(look.lips){add(ell(0.022,0.007,0.006,0,cy-0.066,hr*0.97,MAT(look.lips,0.3)));}
  if(look.cowl){const cm=MAT(look.cowl.color,0.45);
    add(ell(hr*1.14,hr*1.05,hr*1.1,0,cy+0.03,-0.012,cm));add(ell(hr*1.08,0.055,hr*1.0,0,cy-0.075,-0.02,cm));
    for(const sx of[-1,1]){const ear=new THREE.Mesh(new THREE.ConeGeometry(0.03,0.11,6),cm);ear.position.set(sx*0.062,cy+hr*1.18,-0.004);add(ear);
      add(ell(0.02,0.006,0.004,sx*0.038,cy-0.004,hr*1.0+0.012,MAT(0xf2f2f2,0.3)));}}
  if(look.hood){const hm2=MAT(look.hood.color,0.8);add(ell(hr*1.28,hr*1.2,hr*1.25,0,cy+0.02,-0.025,hm2));add(ell(hr*1.12,hr*0.95,0.07,0,cy-0.05,-hr*1.1,hm2));}
  if(look.mask){const mm=MAT(look.mask.color,0.22,0.75);add(ell(hr*0.92,hr*1.0,0.034,0,cy-0.012,hr*0.9,mm));
    for(const sx of[-1,1])add(ell(0.017,0.008,0.004,sx*0.036,cy+0.006,hr*0.9+0.03,MAT(0x050505,0.3)));add(ell(0.008,0.026,0.01,0,cy-0.03,hr*0.9+0.032,mm));
    add(ell(0.02,0.006,0.004,0,cy-0.062,hr*0.9+0.03,MAT(0x050505,0.3)));}
  if(look.beard){add(ell(hr*0.82,0.075,hr*0.7,0,cy-0.075,hr*0.34,MAT(look.beard,0.9)));}
  if(look.cape||look.belt){
    const sp=root.getObjectByName('spine_03')||root.getObjectByName('spine_02');
    if(sp){root.updateMatrixWorld(true);const sw=new THREE.Vector3().setFromMatrixPosition(sp.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(root.matrixWorld).invert());
      if(look.cape){const L=look.cape.len||1.2;const cmat=new THREE.MeshStandardMaterial({color:look.cape.color,roughness:0.6,side:THREE.DoubleSide});
        const cp=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.42,L,10,1,true,Math.PI*0.62,Math.PI*0.76),cmat);cp.rotation.y=0;cp.position.set(sw.x,sw.y+0.12-L*0.5,sw.z-0.1);out.push(fixToBone(root,sp,cp));}
      if(look.belt){const bm=new THREE.Mesh(new THREE.CylinderGeometry(0.15,0.15,0.045,16),MAT(look.belt,0.35,0.6));bm.scale.set(1.15,1,0.8);bm.position.set(sw.x,sw.y-0.2,sw.z);out.push(fixToBone(root,sp,bm));}}}
  if(look.hat){
    const hat=new THREE.Group(),c=MAT(look.hat.color,0.8);
    const crown=ell(hr*1.12,0.065,hr*1.12,0,cy+0.07,0,c);hat.add(crown);
    if(look.hat.style==='bucket'){const brim=new THREE.Mesh(new THREE.CylinderGeometry(hr*1.7,hr*1.55,0.012,24),c);brim.position.set(0,cy+0.065,0);hat.add(brim);}
    else{const brim=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.008,0.09),c);brim.position.set(0,cy+0.05,hr*1.25);hat.add(brim);}
    out.push(fixToBone(root,head,hat));
  }
  if(neck){
    root.updateMatrixWorld(true);
    const nw=new THREE.Vector3().setFromMatrixPosition(neck.matrixWorld);
    const rel=nw.clone().applyMatrix4(new THREE.Matrix4().copy(root.matrixWorld).invert());
    const ring=(color,R,t,y,rough=0.35,metal=0.6)=>{const m=new THREE.Mesh(new THREE.TorusGeometry(R,t,8,24),MAT(color,rough,metal));m.rotation.x=Math.PI/2;m.position.set(rel.x,y,rel.z);return fixToBone(root,neck,m);};
    if(look.necklace)out.push(ring(look.necklace,0.062,0.004,rel.y-0.03));
    if(look.stethoscope)out.push(ring(0x222222,0.075,0.008,rel.y-0.05,0.6,0.2));
  }
  if(look.bracelet){
    const hand=root.getObjectByName('lowerarm_l');
    if(hand){root.updateMatrixWorld(true);const hw=new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(root.matrixWorld).invert());
      const m=new THREE.Mesh(new THREE.TorusGeometry(0.03,0.005,8,16),MAT(look.bracelet,0.3,0.7));m.rotation.y=Math.PI/2;m.position.set(hw.x+0.2,hw.y,hw.z);out.push(fixToBone(root,hand,m));}
  }
  return out;
}

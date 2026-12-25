// node bake-tiny.mjs [folder=homes] [ids…] : the third detail of a modelled building, for when it is small on the screen (owner, 2026-12-25: "do
// everything possible there is to do for lag"): made from its _lod.glb by joining corners and leaving out what is too small to be a dot at
// that distance (LEAF=6: a plant's leaves thinned instead). Writes <id>_tiny.glb beside it (homeModels.js, kind 'tiny'). Same materials, so it batches with the rest.
import {NodeIO} from '/home/runner/workspace/node_modules/@gltf-transform/core/dist/index.js';import {ALL_EXTENSIONS} from '/home/runner/workspace/node_modules/@gltf-transform/extensions/dist/index.js';
import {MeshoptSimplifier as S} from '/home/runner/workspace/node_modules/meshoptimizer/index.js';import {execFileSync} from 'child_process';import fs from 'fs';
const [folder='homes',...ids]=process.argv.slice(2),dir=fs.realpathSync(`assets/models/${folder}`),GT='/home/runner/workspace/.tools/gltf/node_modules/.bin/gltf-transform';await S.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),SMALL=+(process.env.SMALL||.28),ERR=+(process.env.ERR||.10);   // metres: the smallest piece kept, how far a surface may move
for(const f of fs.readdirSync(dir).filter(n=>/_lod\.glb$/.test(n)&&(!ids.length||ids.includes(n.slice(0,-8))))){const id=f.slice(0,-8),doc=await io.read(`${dir}/${f}`);let n0=0,n1=0;
  for(const node of doc.getRoot().listNodes()){const mesh=node.getMesh();if(!mesh)continue;const M=node.getWorldMatrix(),sc=Math.hypot(M[0],M[1],M[2]);
    for(const p of mesh.listPrimitives()){const P=p.getAttribute('POSITION'),N=p.getAttribute('NORMAL'),I=p.getIndices();if(!I)continue;const nv=P.getCount(),pos=new Float32Array(nv*3),e=[];for(let i=0;i<nv;i++){P.getElement(i,e);pos.set(e.map(q=>q*sc),i*3);}
      const idx=Uint32Array.from(I.getArray());n0+=idx.length/3;
      // corners in the same spot are one corner here, so a piece is one piece whatever its seams
      const key=new Map(),same=new Uint32Array(nv);for(let i=0;i<nv;i++){const k=pos.slice(i*3,i*3+3).map(q=>Math.round(q*500)).join();if(!key.has(k))key.set(k,i);same[i]=key.get(k);}
      const up=Uint32Array.from({length:nv},(_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;};for(let t=0;t<idx.length;t+=3){const a=root(same[idx[t]]);up[root(same[idx[t+1]])]=a;up[root(same[idx[t+2]])]=a;}
      const box=new Map();for(let i=0;i<nv;i++){const r=root(same[i]);let b=box.get(r);if(!b)box.set(r,b=[1e9,1e9,1e9,-1e9,-1e9,-1e9]);for(let c=0;c<3;c++){b[c]=Math.min(b[c],pos[i*3+c]);b[c+3]=Math.max(b[c+3],pos[i*3+c]);}}
      const keep=[],glassy=/glass|pane|glow|lit/i.test(p.getMaterial()?.getName()||'');for(let t=0;t<idx.length;t+=3){const b=box.get(root(same[idx[t]])),d=[b[3]-b[0],b[4]-b[1],b[5]-b[2]].sort((x,y)=>y-x);if(glassy||d[0]>SMALL*2&&d[1]>+(process.env.THIN||.055)||d[1]>SMALL)keep.push(idx[t],idx[t+1],idx[t+2]);}
      let out=Uint32Array.from(keep);if(out.length>60){const [r]=S.simplify(out,pos,3,Math.max(36,Math.floor(out.length*.1/3)*3),ERR,['ErrorAbsolute','Prune']);out=r;
        // a wall of hundreds of separate stones can't get lighter piece by piece: those are melted together on a grid finer than a dot at that distance
        const want=Math.max(36,Math.floor(keep.length*.12/3)*3);if(process.env.MELT&&!glassy&&out.length>want*1.4&&out.length>1500){const ext=S.getScale(pos,3),[q]=S.simplifySloppy(Uint32Array.from(keep),pos,3,null,want,+process.env.MELT/ext);if(q.length>=300&&q.length<out.length)out=q;}}
      // LEAF=6: of a plant, one leaf in six, that much bigger, so it keeps its shape and its thickness from afar
      const LF=+process.env.LEAF||0;if(LF&&/leaf|brom|flower|petal/i.test(p.getMaterial()?.getName()||'')){const by=new Map();for(let t=0;t<idx.length;t+=3){const r=root(same[idx[t]]);(by.get(r)||by.set(r,[]).get(r)).push(idx[t],idx[t+1],idx[t+2]);}
        const g=Math.sqrt(LF)*.92,done=new Set(),k0=1/sc;let q=0;out=[];for(const [r,L] of by){if(q++%LF)continue;const b=box.get(r),c=[0,1,2].map(a=>(b[a]+b[a+3])/2);let K=L;if(K.length>12){const [w]=S.simplify(Uint32Array.from(K),pos,3,6,.03,['ErrorAbsolute']);if(w.length)K=[...w];}
          for(const i of new Set(L))if(!done.has(i)){done.add(i);P.getElement(i,e);P.setElement(i,e.map((v,a)=>(c[a]+(v*sc-c[a])*g)*k0));}out.push(...K);}}
      n1+=out.length/3;if(!out.length){p.dispose();continue;}
      const used=[...new Set(out)],at=new Map(used.map((v,i)=>[v,i]));for(const s of p.listSemantics()){const A=p.getAttribute(s),n=A.getElementSize(),src=A.getArray(),arr=new src.constructor(used.length*n);used.forEach((v,i)=>{for(let c=0;c<n;c++)arr[i*n+c]=src[v*n+c];});p.setAttribute(s,A.clone().setArray(arr));}
      p.setIndices(I.clone().setArray(used.length>65535?Uint32Array.from(out,v=>at.get(v)):Uint16Array.from(out,v=>at.get(v))));}
    if(!mesh.listPrimitives().length)node.setMesh(null);}
  const tmp=`${dir}/${id}_tiny.tmp.glb`,to=`${dir}/${id}_tiny.glb`;await io.write(tmp,doc);execFileSync(GT,['prune',tmp,to,'--keep-attributes','true'],{stdio:'ignore'});fs.unlinkSync(tmp);console.log(id,'far',n0,'tiny',n1,(fs.statSync(to).size/1e3|0)+' KB');}

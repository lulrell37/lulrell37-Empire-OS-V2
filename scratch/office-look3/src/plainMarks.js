// The bought models came with the makers' real marks modelled into them: a tyre maker down the dirt bike's fork, a brake maker on the
// calipers, a car maker's name on its flank. None of that belongs in our city (owner: no real brands). This is the one place they go,
// for every copy of a model: his own (h_), the street's (r_, p_) and the simpler far ones, as each file is read (gltf.js, rigged.js).
// name of the model without its letters -> [material, from x, y, z, to x, y, z] in its own metres (nose +z), both sides of it (|x|): every
// triangle lying wholly inside goes. {small}: only those shorter than that, so the plain face under a raised name stays; {as}: painted over in that
// material instead of taken out, where the name is let into the skin; {flat}: a raised name in the skin's own colour is pressed level with it; {twin}: only what lies on a piece of that
// material; {cap: x, y, z, radius}: a plain polished boss where a crest was.
import {BufferAttribute,BufferGeometry,Mesh,SphereGeometry,Triangle,Vector3} from 'three';
export const MARKS={
  moto:[[/^(seat_hide|paint_accent)$/,.05,.825,-.42,.12,.89,-.30,{as:/^paint_body$/}],[/^paint_body$/,.05,.76,-.46,.12,.885,-.28,{flat:.006}],[/^(bike_alloy|paint_body)$/,.115,.66,.02,.135,.695,.10,{as:/^chrome$/}],[/^seat_hide$/,.045,.60,-.80,.075,.622,-.69],[/^seat_hide$/,.045,.065,-.80,.07,.092,-.69],
    [/^rubber_trim$/,.09,.40,.67,.125,.465,.72],[/^(seat_hide|paint_accent)$/,0,1.005,-.96,.06,1.03,-.88]],
  nero:[[/^trim_gloss$/,.105,.285,.675,.13,.355,.71],[/^trim_gloss$/,.008,.215,-.725,.025,.27,-.665],[/^bike_alloy$/,.155,.32,-.01,.168,.342,.08,{flat:.02}],[/^bike_alloy$/,.155,.32,-.01,.168,.342,.08,{as:/^engine_cast$/}]],
  fortytwo:[[/^paint_body$/,0,.70,-.37,.175,.84,.07,{twin:/^seat_hide$/}]],   // (no mark: its seat was in there twice, painted and in hide at the same place, and flickered),
  tundra:[[/^engine_cast$/,.12,.37,.02,.135,.394,.085,{small:.014}]],
  aurel:[[/^chrome$/,.32,.89,.40,.44,.95,.445]],
  zenith:[[/^chrome$/,.92,.50,.60,.96,.57,.88]],
  mako:[[/^chrome$/,.86,.62,.50,.93,.70,.78]],
  raijin:[[/^chrome$/,.20,.74,-2.23,.29,.785,-2.19]],
  skyliner:[[/^(cabin_dark|chrome)$/,.99,.468,-.845,1.03,.575,-.737,{cap:[1.006,.5215,-.791,.049]}]],
  serrano:[[/^chrome$/,.66,1.04,-1.32,.74,1.17,-1.14]],
};
const v=new Vector3();
export function plainMarks(scene,at){const m=/(?:^|\/)[hrp]_([a-z0-9]+)(?:_(?:lod|tiny))?\.glb/.exec(at||''),L=m&&MARKS[m[1]];if(!L)return 0;let gone=0;scene.updateMatrixWorld(true);const list=[];scene.traverse(o=>{if(o.isMesh)list.push(o);});
  for(const o of list){const nm=o.material.name||'',B=L.filter(b=>b[0].test(nm));if(!B.length)continue;const g=o.geometry,P=g.attributes.position,I=g.index,N=(I||P).count,K=[],T=[0,0,0],over=new Map();
    const at=k=>v.fromBufferAttribute(P,k).applyMatrix4(o.matrixWorld),inside=(b,k)=>{at(k);const x=Math.abs(v.x);return x>=b[1]&&v.y>=b[2]&&v.z>=b[3]&&x<=b[4]&&v.y<=b[5]&&v.z<=b[6];};
    const long=()=>{const p=T.map(k=>at(k).clone());return Math.max(p[0].distanceTo(p[1]),p[1].distanceTo(p[2]),p[2].distanceTo(p[0]));};
    for(const b of B)if((b[7]||{}).flat)level(o,b,inside);
    const hide=b=>{const H=[];for(const q of list)if(b[7].twin.test(q.material.name||'')){const P=q.geometry.attributes.position,I=q.geometry.index,N=(I||P).count;for(let i=0;i<N;i+=3)H.push(new Triangle(...[0,1,2].map(j=>new Vector3().fromBufferAttribute(P,I?I.getX(i+j):i+j).applyMatrix4(q.matrixWorld))));}return H;},under=new Map(B.filter(b=>(b[7]||{}).twin).map(b=>[b,hide(b)])),c=new Vector3(),lies=(b,p)=>under.get(b).some(t=>t.closestPointToPoint(p,c).distanceTo(p)<.005);
    for(let i=0;i<N;i+=3){for(let j=0;j<3;j++)T[j]=I?I.getX(i+j):i+j;const b=B.find(b=>{const q=b[7]||{};return !q.flat&&T.every(k=>inside(b,k))&&(!q.small||long()<q.small)&&(!q.twin||T.every(k=>lies(b,at(k).clone())));});
      if(!b)K.push(T[0],T[1],T[2]);else{gone++;const as=(b[7]||{}).as;if(as)(over.get(as)||over.set(as,[]).get(as)).push(T[0],T[1],T[2]);}}
    for(const [as,t] of over){const skin=list.find(q=>as.test(q.material.name||''));if(!skin)continue;const q=new Mesh(new BufferGeometry(),skin.material);for(const [n,a] of Object.entries(g.attributes)){const s=a.itemSize,A=new Float32Array(t.length*s),G=['getX','getY','getZ','getW'];t.forEach((k,i)=>{for(let c=0;c<s;c++)A[i*s+c]=a[G[c]](k);});q.geometry.setAttribute(n,new BufferAttribute(A,s));}q.geometry.setIndex(t.map((_,i)=>i));q.name=o.name+'_plain';q.position.copy(o.position);q.quaternion.copy(o.quaternion);q.scale.copy(o.scale);o.parent.add(q);q.updateMatrixWorld(true);}
    if(K.length<N)g.setIndex(K);}
  for(const [,,,,,,,q] of L)if(q&&q.cap){const c=list.find(o=>/^chrome$/.test(o.material.name||''));if(!c)continue;const [x,y,z,r]=q.cap;for(const s of [1,-1]){const m=new Mesh(new SphereGeometry(r,32,10,0,Math.PI*2,0,Math.PI/2).scale(1,.2,1).rotateZ(-s*Math.PI/2).translate(s*x,y,z),c.material);m.name='plain_boss';scene.add(m);m.updateMatrixWorld(true);}}
  return gone;}
// the points of a raised name laid on the plane the skin has there, one side of it at a time, all lit the same way
function level(o,b,inside){const g=o.geometry,P=g.attributes.position,Q=g.attributes.normal,M=o.matrixWorld,W=M.clone().invert(),n=new Vector3();for(const s of [1,-1]){const S=[];for(let k=0;k<P.count;k++)if(inside(b,k)&&v.x*s>0)S.push([k,v.x,v.y,v.z]);if(S.length<9)continue;
    // x = a + b y + c z through them, by least squares about their middle
    let mx=0,my=0,mz=0;for(const q of S){mx+=q[1];my+=q[2];mz+=q[3];}mx/=S.length;my/=S.length;mz/=S.length;let yy=0,zz=0,yz=0,xy=0,xz=0;for(const q of S){const x=q[1]-mx,y=q[2]-my,z=q[3]-mz;yy+=y*y;zz+=z*z;yz+=y*z;xy+=x*y;xz+=x*z;}
    const D=yy*zz-yz*yz;if(!(Math.abs(D)>1e-12))continue;const B=(xy*zz-xz*yz)/D,C=(xz*yy-xy*yz)/D;n.set(s,-B*s,-C*s).applyMatrix4(M.clone().transpose().setPosition(0,0,0)).normalize();
    for(const [k,x,y,z] of S){const f=mx+B*(y-my)+C*(z-mz);if(Math.abs(x-f)>b[7].flat)continue;v.set(f,y,z).applyMatrix4(W);P.setXYZ(k,v.x,v.y,v.z);if(Q)Q.setXYZ(k,n.x,n.y,n.z);}}}

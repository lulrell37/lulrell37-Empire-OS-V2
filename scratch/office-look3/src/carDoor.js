// Doors that open on any car (owner, 2026-12-27: "i dont want to teleport in or out of vehicals"). The models are welded shut, one mesh a material. A door is cut out of the
// bodywork along its own shut line the first time somebody goes to it: every triangle the line crosses is split on it, so the edge is clean whatever the mesh. It hangs on its
// front hinges with a lining, a thickness and its own window (which can be broken). Where the shut line runs on each model: doorShapes.js (gen-doors.mjs finds it from the side windows).
// Car space everywhere: nose +z, up +y, its left +x.
import * as THREE from 'three';
const cl=(v,a,b)=>v<a?a:v>b?b:v;
export const NOTBODY=/^(tyre|rim|brake|caliper|whitewall|steel_wheel|hub|spoke|bike_|rider|helmet|visor|taxi_sign|lamp_|head|bracket)/i;
// ---- the door as cells, each the inside of some planes [nx,ny,nz,d]: n.p<=d. A plane marked in is the cell's inner face or the join between them: no edge to be seen there
// D.f and D.r: its front and rear shut line from the sill up, [height, z] pairs on the same heights; D.n of them are below the window
function cells(D,s){const line=(z1,y1,z2,y2,inz,iny)=>{let n=[0,z2-z1,-(y2-y1)],l=Math.hypot(n[1],n[2]);n=n.map(v=>v/l);let d=n[1]*y1+n[2]*z1;if(n[1]*iny+n[2]*inz>d){n=n.map(v=>-v);d=-d;}return [...n,d];},xi=D.xb-.15,C=[],k=D.yt>D.yb+.05?(D.xb-D.xt)/(D.yt-D.yb):0,l=Math.hypot(1,k),N=D.f.length;
  for(let i=0;i+1<N;i++){const [y,f]=D.f[i],[Y,F]=D.f[i+1],r=D.r[i][1],R=D.r[i+1][1];if(Y-y<.004)continue;const mz=(f+F+r+R)/4,my=(y+Y)/2,top=i+2===N,q=[line(f,y,F,Y,mz,my),line(r,y,R,Y,mz,my),[0,1,0,Y],[0,-1,0,-y]];if(!top)q[2].push(1);if(i)q[3].push(1);q.push(my<D.yb?[-s,0,0,-xi,1]:[-s/l,-k/l,0,-(xi+k*D.yb)/l,1]);C.push(q);}
  // the mirror goes with the door
  C.unshift([[-s,0,0,-D.xb-.03,1],[0,1,0,D.yb+.3,1],[0,-1,0,-D.yb+.16,1],[0,0,1,D.za+.06,1],[0,0,-1,-D.za+.62,1]]);return C;}
// ---- one mesh cut by the cells: what stays (its own index, the same vertices), the split pieces that stay, the door's own triangles, and the cut edges
function cutGeo(geo,mtx,C,flip){const P=geo.attributes.position,I=geo.index,n=I?I.count:P.count,N=P.count,p=new Float32Array(N*3),v=new THREE.Vector3(),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for(let i=0;i<N;i++){v.fromBufferAttribute(P,i).applyMatrix4(mtx);p[i*3]=v.x;p[i*3+1]=v.y;p[i*3+2]=v.z;}
  const keep=[],stay=[],door=[],edges=[],dist=(q,w)=>q[0]*w[0]+q[1]*w[1]+q[2]*w[2]-q[3];let hit=false;
  for(let i=0;i<n;i+=3){const t=[0,1,2].map(j=>I?I.getX(i+j):i+j),W=t.map(q=>[p[q*3],p[q*3+1],p[q*3+2]]);let whole=true,left=[[[1,0,0],[0,1,0],[0,0,1]]];
    for(const cell of C){let out=false;for(const q of cell)if(dist(q,W[0])>1e-6&&dist(q,W[1])>1e-6&&dist(q,W[2])>1e-6){out=true;break;}if(out)continue;
      const next=[];for(const poly of left){let inn=poly;for(const q of cell){if(!inn)break;const d=inn.map(b=>{const w=[0,1,2].map(c=>b[0]*W[0][c]+b[1]*W[1][c]+b[2]*W[2][c]);return dist(q,w);}),A=[],O=[];
            for(let a=0;a<inn.length;a++){const b=(a+1)%inn.length,da=d[a],db=d[b];if(da<=1e-7)A.push(inn[a]);if(da>=-1e-7)O.push(inn[a]);if(da<-1e-7&&db>1e-7||da>1e-7&&db<-1e-7){const u=da/(da-db),m=inn[a].map((x,c)=>x+(inn[b][c]-x)*u);A.push(m);O.push(m);}}
            if(O.length>2&&d.some(x=>x>1e-7))next.push(O);inn=A.length>2&&d.some(x=>x<-1e-7)?A:null;}
          if(inn){hit=true;if(inn!==poly||left.length>1||poly.length>3)whole=false;door.push({t,poly:inn});
            const X=inn.map(b=>[0,1,2].map(c=>b[0]*W[0][c]+b[1]*W[1][c]+b[2]*W[2][c]));for(let a=0;a<X.length;a++){const b=(a+1)%X.length;for(const q of cell)if(!q[4]&&Math.abs(dist(q,X[a]))<2e-5&&Math.abs(dist(q,X[b]))<2e-5){edges.push([X[a],X[b],q]);break;}}
            if(whole)whole='door';}}
      left=next;if(!left.length)break;}
    if(whole===true&&left.length===1&&left[0].length===3&&left[0][0][0]===1&&left[0][1][1]===1&&left[0][2][2]===1)keep.push(t[0],t[1],t[2]);else for(const q of left)stay.push({t,poly:q});}
  if(!hit)return null;
  const nm=new THREE.Matrix3().getNormalMatrix(mtx),names=Object.keys(geo.attributes).filter(k=>k!=='position'),make=L=>{let c=0;for(const e of L)c+=e.poly.length;const G=new THREE.BufferGeometry(),pos=new Float32Array(c*3),ix=[],at={};for(const k of names)at[k]=new Float32Array(c*geo.attributes[k].itemSize);let o=0;
    for(const {t,poly} of L){for(let a=2;a<poly.length;a++)flip?ix.push(o,o+a,o+a-1):ix.push(o,o+a-1,o+a);for(const b of poly){for(let q=0;q<3;q++)pos[o*3+q]=b[0]*p[t[0]*3+q]+b[1]*p[t[1]*3+q]+b[2]*p[t[2]*3+q];
          for(const k of names){const A=geo.attributes[k],s=A.itemSize;for(let q=0;q<s;q++)at[k][o*s+q]=b[0]*A.getComponent(t[0],q)+b[1]*A.getComponent(t[1],q)+b[2]*A.getComponent(t[2],q);if(k==='normal'){v.fromArray(at[k],o*3).applyMatrix3(nm).normalize().toArray(at[k],o*3);}}o++;}}
    G.setAttribute('position',new THREE.BufferAttribute(pos,3));for(const k of names)G.setAttribute(k,new THREE.BufferAttribute(at[k],geo.attributes[k].itemSize));G.setIndex(ix);return G;};
  const body=new THREE.BufferGeometry();for(const k in geo.attributes)body.setAttribute(k,geo.attributes[k]);body.setIndex(N>65535?new THREE.Uint32BufferAttribute(keep,1):new THREE.Uint16BufferAttribute(keep,1));if(!geo.boundingSphere)geo.computeBoundingSphere();body.boundingSphere=geo.boundingSphere;
  return {body,stay:stay.length?make(stay):null,door:make(door),edges};}
// a band of metal behind each cut edge: the door's own thickness, and the frame it shuts into
function rim(edges,s,deep,inset,names){const pos=[],nor=[],ix=[],G=new THREE.BufferGeometry();for(const [a,b,q] of edges){const o=pos.length/3,k=inset;for(const [p,d] of [[a,0],[b,0],[b,1],[a,1]]){pos.push(p[0]-s*deep*d,p[1]-q[1]*k*d,p[2]-q[2]*k*d);nor.push(0,q[1]*Math.sign(k||1),q[2]*Math.sign(k||1));}ix.push(o,o+1,o+2,o,o+2,o+3);}
  G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));if(names.uv)G.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));G.setIndex(ix);return G;}
const LIN={};function lining(c=0x17181b){return LIN[c]||(LIN[c]=new THREE.MeshStandardMaterial({color:c,roughness:.82,metalness:0,side:THREE.DoubleSide,name:'door_lining'}));}
const box=(w,h,d,x,y,z,rx=0)=>{const g=new THREE.BoxGeometry(w,h,d,1,1,1);if(rx)g.rotateX(rx);g.translate(x,y,z);return g;};
// a rounded cushion: a box with its corners drawn in
function pad(w,h,d,r=.05){const g=new THREE.BoxGeometry(w,h,d,8,6,8),P=g.attributes.position,q=new THREE.Vector3(),c=new THREE.Vector3();for(let i=0;i<P.count;i++){q.fromBufferAttribute(P,i);c.set(cl(q.x,-w/2+r,w/2-r),cl(q.y,-h/2+r,h/2-r),cl(q.z,-d/2+r,d/2-r));q.sub(c);if(q.lengthSq()>1e-9)q.setLength(r);q.add(c);P.setXYZ(i,q.x,q.y,q.z);}g.computeVertexNormals();return g;}
// where he sits in it
export function seatOf(D){const len=D.za-D.zb,roof=Math.max(D.roof||0,D.open?D.yb+.45:0),y=cl(roof-.94,.27,1.25);return {x:Math.min(.42,D.xb*.42),y,z:cl(D.za-.92,D.zb+.16,D.zb+Math.max(.2,len-.62)),floor:Math.max(D.y0-.02,y-.36)};}
// a street car has dark glass and nothing behind it: a floor, a seat, a dashboard and a wheel for the open door to show
function cabin(D,s){const S=seatOf(D),g=new THREE.Group(),dark=lining(),hide=lining(0x2b2a2c),W=D.xb-.09,zf=D.za+.12,zr=Math.min(D.zb-.45,S.z-.5),top=D.yt-.03,add=(geo,m)=>{const o=new THREE.Mesh(geo,m);o.receiveShadow=true;g.add(o);return o;},mx=(D.xt-.1);
  const len=zf-zr,mz=(zf+zr)/2;add(box(W*2,.03,len,0,S.floor-.02,mz),dark);add(box(.03,D.yb-S.floor,len,-s*W,(D.yb+S.floor)/2,mz),dark);add(box(W*2,top-S.floor,.03,0,(top+S.floor)/2,zr),dark);add(box(mx*2,.02,len*.7,0,top,zr+len*.35),dark);
  add(box(W*2,D.yb-S.floor-.02,.25,0,(D.yb+S.floor)/2-.02,zf-.02),dark);add(box(.22,.26,.9,0,S.floor+.13,S.z+.1),dark);
  for(const x of [S.x,-S.x]){const b=pad(.5,.17,.54);b.translate(x,S.y-.13,S.z+.10);add(b,hide);const h=Math.min(.6,top-S.y-.12),k=pad(.48,h,.15);k.translate(0,h/2,0);k.rotateX(-.24);k.translate(x,S.y-.05,S.z-.2);add(k,hide);if(top-S.y>.86){const e=pad(.25,.16,.1,.04);e.translate(x,S.y+h+.06,S.z-.24-h*.24);add(e,hide);}}
  const w=new THREE.TorusGeometry(.185,.016,10,36);w.rotateX(-.42);w.translate(...wheelAt(D));add(w,dark);const c=new THREE.CylinderGeometry(.03,.03,.3,12);c.rotateX(Math.PI/2-.42);const q=wheelAt(D);c.translate(q[0],q[1]-.06,q[2]+.14);add(c,dark);return g;}
export function wheelAt(D){const S=seatOf(D);return [S.x,S.y+.36,Math.min(S.z+.50,D.za-.1)];}
// ---- the door cut out of a car and hung. root: the car's own group (its children in car space), meshes: the ones to cut, mtx(o): each one's place in car space.
// Gives {open(k) 0..1, pane (its window), group, D, s, undo()}
export function hangDoor(root,meshes,D,s,{mtx,cab=false,paint=/^paint(_body)?$/i}={}){const C=cells(D,s),H=[s*(D.xb-.03),0,D.za-.015],hinge=new THREE.Group(),still=new THREE.Group(),was=[];hinge.position.set(...H);hinge.name='door-'+(s>0?'L':'R');const E=[];let coat=null,pane=null;
  for(const o of meshes){const nm=o.material.name||'';if(NOTBODY.test(nm)&&!/^lamp/i.test(nm)||/^plate/.test(nm))continue;const M=mtx(o),memo=o.geometry.userData.doors||(o.geometry.userData.doors={}),key=s+'|'+D.za+'|'+D.zb;const R=memo[key]===undefined?(memo[key]=cutGeo(o.geometry,M,C,M.determinant()<0)):memo[key];if(!R)continue;
    was.push([o,o.geometry]);o.geometry=R.body;const glass=/glass/i.test(nm),put=(G,to,at)=>{const q=new THREE.Mesh(G,o.material);q.name=nm+'-door';q.castShadow=o.castShadow&&!glass;q.receiveShadow=true;q.userData.noMerge=true;if(at)q.position.set(-H[0],0,-H[2]);to.add(q);return q;};
    if(R.stay)put(R.stay,still);const d=put(R.door,hinge,true);if(glass){d.userData.pane=true;if(!pane)pane=d;}if(paint.test(nm)){E.push(...R.edges);coat=o.material;
      // the lining: the same skin, a hand's breadth in, looking the other way
      const l=new THREE.Mesh(R.door,lining());l.position.set(-H[0]-s*.055,0,-H[2]);l.name='door-lining';l.receiveShadow=true;l.userData.noMerge=true;hinge.add(l);}}
  if(coat&&E.length){const uv={uv:true},a=new THREE.Mesh(rim(E,s,.055,0,uv),lining(0x1c1d20));a.position.set(-H[0],0,-H[2]);hinge.add(a);still.add(new THREE.Mesh(rim(E,s,.10,-.012,uv),lining(0x1c1d20)));}
  // an arm rest and a pull to shut it by
  {const g=box(.05,.05,.34,s*(D.xb-.115)-H[0],D.yb-.24,(D.za+D.zb)/2-.05-H[2]),m=new THREE.Mesh(g,lining(0x2b2a2c));hinge.add(m);}
  if(cab)still.add(cabin(D,s));root.add(hinge,still);const L=D.za-D.zb,max=cl(1.12-(L-1)*.35,.78,1.15);
  return {D,s,group:hinge,still,pane,k:0,max,open(k){this.k=k;hinge.rotation.y=-s*max*k;still.visible=true;},smash(){hinge.traverse(o=>{if(o.userData.pane)o.visible=false;});this.broken=true;},undo(){for(const [o,g] of was)o.geometry=g;hinge.removeFromParent();still.removeFromParent();}};}

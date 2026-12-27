// Things that stand still cost nothing (2026-12-24, "still very laggy"): three.js works out the place of every object on the map again on every picture, 9,000 of them, though
// nearly all are walls, trees and furniture. Here, during the once-a-picture pass only, an object whose position, turn, size and parent are the same as last time is left as it is,
// and a district or a house interior that is not being shown is not walked at all. Any other call (code that asks for a place now) works as three.js wrote it.
import * as THREE from 'three';
const O=THREE.Object3D.prototype,plainMatrix=O.updateMatrix,plainWorld=O.updateMatrixWorld;let pass=false,tickN=0,zone=0,phase=0;
export const still={on:true,done:0,kept:0,slept:0,quiet:0};
// Buildings, furniture and the street's fittings (2026-12-27, the lag: just looking at 5,000 of them was 3 ms of every picture): a group in which nothing has moved for a while is itself
// looked at every time, what hangs under it every fourth picture. A door that starts to swing is noticed at most three pictures later and then followed every time.
const ZONE=/^(area-wrap:|street-life$|world$)/,QUIET=40;
const ASLEEP=/^(area|interior):/;
O.updateMatrix=function(){this._st=null;return plainMatrix.call(this);};   // moved or asked for by hand: not "the same as last time" any more
function same(o){const s=o._st,p=o.position,q=o.quaternion,k=o.scale;if(!s)return false;
  return s[0]===p.x&&s[1]===p.y&&s[2]===p.z&&s[3]===q._x&&s[4]===q._y&&s[5]===q._z&&s[6]===q._w&&s[7]===k.x&&s[8]===k.y&&s[9]===k.z&&o._sp===o.parent;}
function note(o){const p=o.position,q=o.quaternion,k=o.scale,s=o._st||(o._sa||(o._sa=new Float64Array(10)));s[0]=p.x;s[1]=p.y;s[2]=p.z;s[3]=q._x;s[4]=q._y;s[5]=q._z;s[6]=q._w;s[7]=k.x;s[8]=k.y;s[9]=k.z;o._st=s;o._sp=o.parent;}
O.updateMatrixWorld=function(force){if(!pass)return plainWorld.call(this,force);let moved=false;
  if(!this.visible&&this._sa&&ASLEEP.test(this.name)){if(force)this._late=true;still.slept++;return false;}   // asleep; what it missed is made up when it is shown
  if(this._late){this._late=false;force=true;}
  if(this.matrixAutoUpdate){if(same(this))still.kept++;else{this.updateMatrix();note(this);still.done++;}}
  if(this.matrixWorldNeedsUpdate||force){if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=false;force=true;moved=true;}
  const c=this.children,l=c.length;if(!l)return moved;
  if(zone&&!moved&&this._qn>=QUIET&&((tickN+phase)&3)){still.quiet++;return false;}
  const top=!zone&&ZONE.test(this.name);if(top)zone=1;
  for(let i=0;i<l;i++){const k=c[i];if(top)phase=i&3;if(k.matrixWorldAutoUpdate===true||force===true)if(k.updateMatrixWorld(force)!==false)moved=true;}   // bodies and cameras have a way of their own, which says nothing: never quiet
  if(top)zone=0;this._qn=moved?0:(this._qn||0)+1;return moved;};
// Asking where one thing is (getWorldPosition and the like) went up through everything it stands in and called each of those moved, so the next picture the whole city under them was worked
// out again: nothing was ever quiet, 5.7 ms of every picture (2026-12-27, the lag). What has not moved is not called moved any more; the answer is the same.
O.updateWorldMatrix=function(up,down){const p=this.parent;if(up===true&&p!==null&&p.matrixWorldAutoUpdate===true)p.updateWorldMatrix(true,false);
  if(this.matrixAutoUpdate&&!same(this))this.updateMatrix();
  if(p===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(p.matrixWorld,this.matrix);
  if(down===true)for(const c of this.children)if(c.matrixWorldAutoUpdate===true)c.updateWorldMatrix(false,true);};
export function standStill(scene){scene.updateMatrixWorld=function(force){if(force||!still.on)return plainWorld.call(this,force);still.done=still.kept=still.slept=still.quiet=0;tickN++;pass=true;try{O.updateMatrixWorld.call(this,false);}finally{pass=false;zone=0;}};}

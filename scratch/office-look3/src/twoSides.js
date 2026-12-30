// A see-through thing with two sides (a car window, a lamp lens) is drawn twice, its back and then its front. The engine does that by turning the material over and telling itself the
// material is new, both times, every picture: everything about it was worked out again, about 26 times a picture on Eastside, for nothing (owner, 2026-12-28: "its still lagging"). Now each
// such material has its back and its front ready beside it: the same two draws, in the same order, of the same things, and nothing worked out again. ?twosides=0 = the engine's own way (tests).
import {BackSide,FrontSide,DoubleSide} from 'three';
const TWO='two',kept=new WeakMap();let n=0;   // TWO in forceSinglePass: the engine hands the thing over once, and it is drawn here twice
export const twoStats={materials:0,off:false};
function face(m,side){const f=Object.create(m);   // everything it is asked is answered by the material itself, so a changed colour, light or picture is on both at once
  for(const [k,v] of [['side',side],['id',-(++n)-1],['_listeners',{}]])Object.defineProperty(f,k,{value:v,writable:true,enumerable:true,configurable:true});return f;}
function faces(m){let p=kept.get(m);if(!p){p=[face(m,BackSide),face(m,FrontSide)];kept.set(m,p);twoStats.materials++;const gone=()=>{m.removeEventListener('dispose',gone);kept.delete(m);twoStats.materials--;for(const f of p)f.dispose();};m.addEventListener('dispose',gone);}return p;}
export function twoSides(renderer){renderer.twoSides=twoStats;const draw=renderer.renderBufferDirect;let back=null;
  renderer.renderBufferDirect=function(cam,sc,geo,mat,o,gr){
    if(mat.forceSinglePass===TWO&&mat.transparent&&mat.side===DoubleSide){const p=faces(mat);draw.call(this,cam,sc,geo,p[0],o,gr);return draw.call(this,cam,sc,geo,p[1],o,gr);}
    // the engine's own two goes at one thing, back then front: from the next picture on it is done as above
    if(!twoStats.off&&mat.transparent&&mat.forceSinglePass===false&&!mat.isShaderMaterial&&!(mat.transmission>0)){if(mat.side===BackSide)back=[mat,o];else if(mat.side===FrontSide&&back&&back[0]===mat&&back[1]===o){back=null;mat.forceSinglePass=TWO;}else back=null;}else back=null;
    return draw.call(this,cam,sc,geo,mat,o,gr);};}

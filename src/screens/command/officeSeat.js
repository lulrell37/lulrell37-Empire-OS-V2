// Pure seat / facing rules for THE OFFICE desks (no three.js, no Expo: `node server/scripts/test-office-seat.js`
// loads this file directly). Convention everywhere in the office: a desk record's `facing` is the yaw the
// seated person looks along (0 = toward +Z, into the desk), the desk's top is on that side of them, and a prop
// model's front faces +Z at yaw 0 (PROP_SPECS).

// The seated character's hips sit at the desk record's x/z (OfficeScene), so the chair goes right under them,
// nudged toward the desk by CHAIR_BACK (negative = toward the desk) so the seat takes the weight. Its yaw IS the
// desk's facing: seat toward the desk, backrest away from it. (It was facing + PI, back to the desk.)
export const CHAIR_BACK=-0.1;
export function chairPose(d){
  const back=CHAIR_BACK*d.scale;
  return{x:d.x-Math.sin(d.facing)*back,z:d.z-Math.cos(d.facing)*back,yaw:d.facing};
}
// A laptop's screen side is +Z at yaw 0; the person is on the -Z side, so it is turned to face them.
export function laptopYaw(d){return d.facing+Math.PI;}
// Unit vector the chair's front (seat side) points along in the world, for a given yaw (front is +Z at yaw 0).
export function frontOf(yaw){return{x:Math.sin(yaw),z:Math.cos(yaw)};}

// The base animation clips were authored on the mannequin, whose Armature node is scaled 100x, so their bone
// translations are in 1/100 units. The Quaternius bodies have a 1x Armature: played raw, their pelvis drops to
// the floor and they sit on the ground instead of in the chair. This returns a copy of a clip with every
// `.position` track multiplied by k; the shared clip is never edited. `clip` needs .clone() and .tracks.
export const ARMATURE_SCALE_FIX=100;
export function scaleClipPositions(clip,k=ARMATURE_SCALE_FIX){
  const out=clip.clone();
  out.tracks.forEach(t=>{if(/\.position$/.test(t.name)){const v=Array.from(t.values);for(let i=0;i<v.length;i++)v[i]*=k;t.values=v;}});
  return out;
}

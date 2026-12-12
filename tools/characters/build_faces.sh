#!/usr/bin/env bash
# Rebuild the face-baked characters from his photos (private: the photos and the baked textures are NOT committed).
#   tools/characters/build_faces.sh <photos dir with <id>.jpg> <landmarks.json> <in dir (rig-fixed glbs)> <out dir>
# 1) face_atlas.py warps each photo's face into an atlas  2) bake_face.py wraps it onto the head mesh and tints the skin.
# Skin-tone overrides: where the cheek patch is unreliable (sunglasses / shadow on a ~140 px face) a hand-picked tone from the photo is used.
set -e
PH=$1; LM=$2; IN=$3; OUT=$4; HERE=$(cd "$(dirname "$0")" && pwd); B=${BLENDER:-blender}; mkdir -p "$OUT" /tmp/atlas
# VMAX = how far down the atlas the photo is used. Three-quarter or tilted heads (haven, selene, aisha, resident1-4) put lips on the wrong side of the nose,
# so only the eyes, brows, glasses and nose bridge come from the photo and the mesh keeps its own mouth.
declare -A VM=([haven]=0.58 [selene]=0.58 [aisha]=0.58 [resident1]=0.58 [resident2]=0.58 [resident3]=0.58 [resident4]=0.58)
declare -A SK=([aisha]="0.52 0.34 0.26" [resident4]="0.62 0.45 0.38")
for i in haven ara selene muse1 stephanie aisha resident1 resident2 resident3 resident4; do
  c=$(python3 "$HERE/face_atlas.py" "$PH/$i.jpg" /tmp/atlas/$i.png "$LM" $i | python3 -c "import json,sys;print(*json.loads(sys.stdin.read())['cheek'])")
  c=${SK[$i]:-$c}
  for suf in "" _lod; do "$B" -b --python "$HERE/bake_face.py" -- "$IN/$i$suf.glb" "$OUT/$i$suf.glb" /tmp/atlas/$i.png $c ${VM[$i]:-0.86} | grep -E "BAKED|Error|Trace"; done
done

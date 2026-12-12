# Sims-style characters (worker #414)

`characters.json` = one spec per photo (10: haven, ara, selene, muse1/Jackie, stephanie, aisha, resident1-4).
`build_character.py` (Blender 4.2 + MPFB2) builds each: MakeHuman body + hair/clothes, weights data-transferred onto the Quaternius UAL skeleton so the
44 existing clips in `assets/models/officeWorker.glb` play without retargeting (position tracks x100 for metre bodies).
Output: `assets/models/characters/<id>.glb` (hi, closest camera) and `<id>_lod.glb` (decimated, 512 px textures, used at distance).
Run: `blender -b --python tools/characters/build_character.py -- <id> <outdir> [--blend]`.

Test: `node server/scripts/test-sims-characters.js`. Look-test renders: `scratch/office-look3` (`node chars.mjs`, `node res.mjs`, `node clip4.mjs`, `node clip5.mjs` = the close walking clip, then ffmpeg -framerate 8 -i out/frames5/%04d.png).

## Worker #416 (2026-12-12): arms, hands, faces

- **Distorted arms/hands, cause found by rendering** (`viewer/render.mjs`, before/after): the GLBs carry NO non-uniform bone scale (checked). The mangled hands came from the build: finger weights were copied from the mannequin's FIST mesh onto an OPEN hand, so when the clips curl the finger bones the open fingers collapsed into shards. `fix_rig.py` (Blender, run on the built GLBs, no MPFB needed) makes every hand/finger vertex follow the hand bone rigidly, lets trousers and shoes take the body's leg weights, smooths skirt/dress/long-coat leg weights, and sinks the body 8 mm under garments so skin no longer pokes through at knees/hips. The app side: `officeCharacter.js` applied `scale.set(limbX,1,limbZ)` (NON-uniform) to upperarm/thigh bones, which shears the rotated forearm/hand/shin/foot children; now uniform only, and none at all for `char_*` bodies. `node server/scripts/test-character-limbs.js` (`CHAR_DIR=` to test another folder).
- **Faces from the photos** (private, NOT committed: photos of real people): `face_atlas.py` finds the face with MediaPipe FaceLandmarker (model: storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) and warps it into an atlas; `bake_face.py` projects the atlas onto the HEAD MESH from the front (eye positions of the character's own eyes, soft ellipse mask, front-facing only) and bakes it into the skin texture's own UVs with Cycles, tinting skin toward the photo's skin tone; `build_faces.sh` runs all ten. Not an AI portrait: OpenAI's image model could not be reached from a worker (no key on the runner, no worker endpoint), so the face is the photo itself with a soft smoothing pass, on the generic MakeHuman head shape. Three-quarter / tilted photos use eyes, brows, glasses and nose only (mouth stays the mesh's own).
- Render proofs: `viewer/render.mjs <jobs.json>` (headless Chrome, standalone viewer, any clip and time).

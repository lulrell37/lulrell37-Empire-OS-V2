# Sims-style characters (worker #414)

`characters.json` = one spec per character (14: haven, ara, selene, muse1/Jackie, stephanie, aisha, resident1-4 from photos; Dion's family elisa, dina, deandre, dino, `who: family`, `photo: null`, fictional, no face bake).
`build_character.py` (Blender 4.2 + MPFB2) builds each: MakeHuman body + hair/clothes, weights data-transferred onto the Quaternius UAL skeleton so the
44 existing clips in `assets/models/officeWorker.glb` play without retargeting (position tracks x100 for metre bodies).
Output: `assets/models/characters/<id>.glb` (hi, closest camera) and `<id>_lod.glb` (decimated, 512 px textures, used at distance).
Run: `blender -b --python tools/characters/build_character.py -- <id> <outdir> [--blend]`.

Test: `node server/scripts/test-sims-characters.js`. Look-test renders: `scratch/office-look3` (`node chars.mjs`, `node res.mjs`, `node clip4.mjs`, `node clip5.mjs` = the close walking clip, then ffmpeg -framerate 8 -i out/frames5/%04d.png).

## Worker #416 (2026-12-12): arms, hands, faces

- **Distorted arms/hands, cause found by rendering** (`viewer/render.mjs`, before/after): the GLBs carry NO non-uniform bone scale (checked). The mangled hands came from the build: finger weights were copied from the mannequin's FIST mesh onto an OPEN hand, so when the clips curl the finger bones the open fingers collapsed into shards. `fix_rig.py` (Blender, run on the built GLBs, no MPFB needed) makes every hand/finger vertex follow the hand bone rigidly, lets trousers and shoes take the body's leg weights, smooths skirt/dress/long-coat leg weights, and sinks the body 8 mm under garments so skin no longer pokes through at knees/hips. The app side: `officeCharacter.js` applied `scale.set(limbX,1,limbZ)` (NON-uniform) to upperarm/thigh bones, which shears the rotated forearm/hand/shin/foot children; now uniform only, and none at all for `char_*` bodies. `node server/scripts/test-character-limbs.js` (`CHAR_DIR=` to test another folder).
- **Faces from the photos** (private, NOT committed: photos of real people): `face_atlas.py` finds the face with MediaPipe FaceLandmarker (model: storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) and warps it into an atlas; `bake_face.py` projects the atlas onto the HEAD MESH from the front (eye positions of the character's own eyes, soft ellipse mask, front-facing only) and bakes it into the skin texture's own UVs with Cycles, tinting skin toward the photo's skin tone; `build_faces.sh` runs all ten. Not an AI portrait: OpenAI's image model could not be reached from a worker (no key on the runner, no worker endpoint), so the face is the photo itself with a soft smoothing pass, on the generic MakeHuman head shape. Three-quarter / tilted photos use eyes, brows, glasses and nose only (mouth stays the mesh's own).
- Render proofs: `viewer/render.mjs <jobs.json>` (headless Chrome, standalone viewer, any clip and time).

## Relaxed stand (2026-12-12)

The library's `Idle_Loop` / `Idle_Talking_Loop` are a fighter's ready stance (legs wide, knees bent, fists forward); on the
fuller photo bodies the hands landed on the belly. `src/screens/command/relaxedStand.js` (pure three.js) fixes it in the app,
no rebuild of the GLBs:
- `fitArmJoints`: in the bind pose, the shoulder / elbow / wrist joints move onto the centre line of the body's own arm skin
  (the shared skeleton sat ~10 cm above and behind the MakeHuman arms, which kinked bare shoulders). Positions only; the clips
  key only rotations on these bones, so every clip still plays. Bodies with no arm skin (deleted under sleeves: A.R.A.) are left as built.
- `apply(legs, arms)`: each frame after the mixer, weighted by how much a standing clip shows: legs straight under the hips,
  feet flat, pelvis lifted to keep the feet on the floor; arms hang at the sides, angled out just enough to clear that body's
  own hips (measured from its meshes), aimed by the arm MESH's axis; spine, neck and head keep the clip. While talking the arms keep 60% of the clip.
- `reset()` before `mixer.update()`: bones a clip doesn't key (spine_01, ball_*, some fingers) never keep the stand after it fades.
Proof: `viewer/render.mjs` with `opts.relax: 1`; a stand->sit fade ends within 0.04 deg of the plain clip for all ten.
`node server/scripts/test-relaxed-stand.js`. Walking and sitting are unchanged (their own clips).

## Walking, sitting, shoes (2026-12-12)

`relaxedStand.js` also fixes the library's walk and sit on the photo bodies (app and preview, weighted by the clips):
- `walk(w)`: the walk clips carry the forearms out front like a tray; arms now hang as in the stand and swing against the legs,
  read each frame from the clip's own thighs (difference between the two, so they alternate at any speed).
- `sit(w)`: the sit clips spread the knees and angle the shins in; thighs go parallel, shins straight down, feet flat. Hips,
  seat height, back and hands on the lap stay the clip's.
- `lift(w)`: heels / soles reach 16-22 cm under the bare body the builder stood on the floor; raised unless seated.
- `inflate_garment.js <glb> <mesh> <metres> [r g b]`: pushes a garment out along its normals so skin can't show through.
  H.A.V.E.N.'s flats (`clothes_toigo_flats`, both LODs): 9 mm and white 0.97 (her toes showed through as dark slivers).
  Run it again after any rebuild of her GLBs.
- `transplant_shoes.js <from.glb> <to.glb> <shoe mesh> --dx --dy --dz [--fit] [--color r g b] [--rough] [--metal]`: gives one
  character another's shoes (same skeleton). MakeHuman heels have no foot inside (the builder deletes the foot skin and the shoe
  sits under the ankle), so it hides the target's feet and seats the shoe's collar around its ankle; then drops unused data.
  S.E.L.E.N.E. (both LODs): A.R.A.'s stiletto booties in her dress's pink satin,
  `--dx 0.0155 --dy 0.092 --dz -0.015 --fit 0.84 --color 0.78 0.12 0.24 --rough 0.25 --metal 0.1` (~13 cm heel; the stand's shoe lift
  picks it up). True open pumps need MakeHuman's shoe library, i.e. a Blender rebuild (`build_character.py`), which would also
  redo her face bake.
- Shoe check 2026-12-12: A.R.A., Jackie, S.T.E.P.H.A.N.I.E., A.I.S.H.A. clean; Resident 3's sandals pushed out 12 mm (toes showed).

## Dion's family (2026-12-14)

Elisa (Stephanie's mother), Dina, DeAndre (~12-13) and Dino (~8): built and `fix_rig.py`'d like the others, no photos. The boys are
adult-proportion young slim male bodies (gender 1, age 0.38 / 0.35) on the same adult skeleton, full height; the game scales the whole
model uniformly (~0.8 DeAndre, ~0.62 Dino), never per bone. Pack setup that worked on a GitHub runner: Blender 4.2.23 LTS tarball,
MPFB 2.0.18 from extensions.blender.org (`blender --command extension install-file -r user_default -e mpfb.zip`, with
`BLENDER_USER_RESOURCES` set), the MakeHuman asset-pack zips (files.makehumancommunity.org/asset_packs/<pack>/<pack>_cc0|ccby.zip)
unzipped into `$BLENDER_USER_RESOURCES/extensions/.user/user_default/mpfb/data`.
- `fix_rig.py` leg-wear pass: MakeHuman deletes the leg skin under tight jeans / leggings, so the nearest body vertex was the crotch or a
  foot and the trousers tore at the hips when a thigh lifted (jog, walk). A garment vertex with no body skin within 3.5 cm (`NEAR`) now
  keeps its own weights. The ten earlier GLBs were not rebuilt (their trousers have skin under them).
- Avoid `cortu_cargo_pants` (tears at the front hip on a high knee) and `mindfront_male_trousers_1` (the build came out mangled).

# Sims-style characters (worker #414)

`characters.json` = one spec per photo (10: haven, ara, selene, muse1/Jackie, stephanie, aisha, resident1-4).
`build_character.py` (Blender 4.2 + MPFB2) builds each: MakeHuman body + hair/clothes, weights data-transferred onto the Quaternius UAL skeleton so the
44 existing clips in `assets/models/officeWorker.glb` play without retargeting (position tracks x100 for metre bodies).
Output: `assets/models/characters/<id>.glb` (hi, closest camera) and `<id>_lod.glb` (decimated, 512 px textures, used at distance).
Run: `blender -b --python tools/characters/build_character.py -- <id> <outdir> [--blend]`.
Known limits: faces are generic MakeHuman faces, not likenesses (a photo-to-3D tool such as Reallusion Headshot would be needed; it costs money). 
Test: `node server/scripts/test-sims-characters.js`. Look-test renders: `scratch/office-look3` (`node chars.mjs`, `node res.mjs`, `node clip4.mjs`, `node clip5.mjs` = the close walking clip, then ffmpeg -framerate 8 -i out/frames5/%04d.png).

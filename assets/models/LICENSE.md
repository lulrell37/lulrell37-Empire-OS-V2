# 3D model assets

## Avocado.glb

Test fixture for the HUD diagram card (Item 1c-C). Temporary — it will be
replaced by text-to-3D generation once the backend (Item 4) is in place.

- Source: Khronos glTF-Sample-Assets — <https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Avocado>
- © 2017, Microsoft. Released to the public domain under
  [Creative Commons Zero v1.0 Universal (CC0)](https://creativecommons.org/publicdomain/zero/1.0/legalcode).
- No attribution required; included here only to develop and test the
  rotate / zoom / pan / tap-to-isolate interaction.

## officeWorker.glb

Rigged humanoid base body + shared animation set for THE OFFICE (the 3D
persona desks scene, replacing the old orb galaxy). One shared skeleton
across every persona — persona.color tint + an optional face photo
(`assets/persona-faces/<id>.jpg`) is what differentiates them.

- Source: Quaternius — "Universal Animation Library" (`UAL1_Standard.fbx`),
  <https://quaternius.com/packs/universalanimationlibrary.html>, mirrored at
  <https://github.com/IAFahim/quaternius.universalAnimationLibrary.standard>.
- Released to the public domain under
  [Creative Commons Zero v1.0 Universal (CC0)](https://creativecommons.org/publicdomain/zero/1.0/legalcode).
  No attribution required.
- Converted from the source FBX to GLB with `FBX2glTF` (Oculus VR, LLC) —
  a one-time asset-prep step, not a runtime dependency. No native module or
  new npm dependency was added to the app itself; `three`, `expo-three` and
  `expo-gl` already parse GLTFLoader the same way `Avocado.glb` does (see
  `src/screens/hud/DiagramPanel.js`).
- The mesh itself ("Mannequin") is a stylized, jointed placeholder figure —
  not a photorealistic clothed human — with 44 baked animation clips
  (`Idle_Loop`, `Sitting_Idle_Loop`, `Sitting_Talking_Loop`, `Sitting_Enter`/
  `Sitting_Exit`, `Walk_Loop`, `Walk_Formal_Loop`, and more) covering every
  behavior THE OFFICE needs (idle-at-desk, talking, standing, walking).

## personaBodyMale.glb / personaBodyFemale.glb

Optional per-persona body upgrade — real textured PBR humans (skin, hair,
eyes) instead of the flat-tinted Mannequin, for personas listed in
`assets/persona-faces/body-models.json` as `quaterniusMale` / `quaterniusFemale`
(everyone else stays on the Mannequin). Selected via `bodyModel` in
`officeCharacter.js`'s `createOfficeCharacter`.

- Source: Quaternius — "Universal Base Characters" ("Superhero" build, male
  and female), <https://quaternius.com/packs/universalbasecharacters.html>
  (mirrored at <https://quaternius.itch.io/universal-base-characters>).
- Released to the public domain under
  [Creative Commons Zero v1.0 Universal (CC0)](https://creativecommons.org/publicdomain/zero/1.0/legalcode).
  No attribution required.
- Ships from Quaternius as a loose `.gltf` + `.bin` + seven PNG textures per
  body (2048×2048 skin/hair normal + base color + roughness maps) — merged
  into one self-contained `.glb` with `gltf-pipeline` (`--binary`), the same
  kind of one-time asset-prep step as `officeWorker.glb`'s FBX→GLB conversion.
  Two texture filenames the pack ships (`T_Hair_1_Normal_png.png`,
  `T_Eye_Normal_png.png`) didn't match what the `.gltf` actually references
  after upload — duplicated from the sibling file without the `_png` before
  merging; check that against the pack's own files again if this is ever
  re-generated from a fresh download instead of the `_source/` copy here.
  The original loose files are kept in `_source/quaternius-universal-base-
  characters/` (not loaded at runtime) in case a re-export is ever needed;
  `Hair_*.fbx` / `Eyebrows_*.fbx` in there are unused modular hair/eyebrow
  attachments from the same pack — each body's own hair (`MI_Hair_1`) and
  eyes (`MI_Eyes`) are already part of the merged FullBody mesh.
- No animations of its own — it is explicitly published by Quaternius to
  pair with the Universal Animation Library above. Verified directly rather
  than taken on faith: both files carry the identical 65 bone names, so
  `officeWorker.glb`'s 44 clips play on this skeleton with zero retargeting.
  One thing that does NOT carry over: the Mannequin's `Armature` node has its
  own (100,100,100) scale, so anything parented to one of its bones (the
  jacket block, the face plate) is authored 100x small and relies on that
  parent scale to read right; this pack's `Armature` has no scale override
  (glTF default of 1), so `officeCharacter.js` uses `BONE_LOCAL_SCALE=1` for
  it instead of 100 — get that wrong and bone-parented decoration is either
  invisible (divided by 100 when it shouldn't be) or room-sized (not divided
  when it should be).
- A second thing that also does NOT carry over, checked the same way (forward
  kinematics on `foot_l`/`ball_l`, not just node translations, which are in
  each bone's own local space and don't tell you the rest pose's world
  direction): the Mannequin's rest pose faces -Z; this pack's rest pose faces
  +Z — the opposite — on both the male and female body, despite the identical
  skeleton. `officeCharacter.js` resolves a per-bodyModel `forwardOffset` (0
  here, `MODEL_FORWARD_OFFSET` = π for the Mannequin) and hands it back on the
  character object; every caller of `worldForward` / `yawToRotation` for a
  character that might be on an alt body must pass that character's own
  `forwardOffset`, never assume the Mannequin's.

## Sources approved for the Empire City / office upgrade (worker #385, 2026-12-11)

Nothing below is downloaded into the app yet — this run could not measure frame rate on a phone, so no new
heavy model was added blind. These are the free, commercially usable sources the preview branches
(`worker/380`–`384`, `scratch/`) already use; each file that is ever added gets its own entry above with
author, license and URL before it is committed.

- Quaternius packs (people, furniture, props, vehicles) — CC0, <https://quaternius.com>
- Kenney asset packs (furniture, city, cars) — CC0, <https://kenney.nl/assets>
- Poly Haven (models, HDRIs, textures) — CC0, <https://polyhaven.com>
- Mixamo animations/rigs — free for commercial use under Adobe's terms (animations must not be redistributed as a standalone library): <https://www.mixamo.com>

## props/ — real office furniture (worker #388, 2026-12-11)

Poly Haven models, all CC0 (public domain, no attribution required; Poly Haven's license page
<https://polyhaven.com/license> says "CC0 means absolute freedom"). Downloaded as the 1k glTF from
`https://api.polyhaven.com/files/<id>`, textures resized to at most 512 px, welded and decimated with
meshoptimizer (`@gltf-transform/functions` `simplify`), one-time asset prep, packed to GLB with gltf-pipeline.
Each has a near version (`<id>.glb`, about 10-25% of the original triangles) and, where it shrinks, a far
version (`<id>_far.glb`, 2-5%) that `THREE.LOD` swaps in by camera distance (`officeProps.js`).

| File | Poly Haven id | Author |
| --- | --- | --- |
| metal_office_desk | metal_office_desk | Ulan Cabanilla |
| modern_arm_chair_01 | modern_arm_chair_01 | Vibrant Nordic |
| classic_laptop | classic_laptop | Arrangemonk |
| desk_lamp_arm_01 | desk_lamp_arm_01 | Yann Kervran, Kuutti Siitonen |
| sofa_02 | sofa_02 | Kirill Sannikov |
| modern_coffee_table_01 | modern_coffee_table_01 | Amin |
| wooden_bookshelf_worn | wooden_bookshelf_worn | Ulan Cabanilla |
| wall_clock | wall_clock | PierreB3D |

Checked and NOT used: Kenney's City Builder starter kit models are CC0 but its repo license file is MIT for the
code, and the style is flat low-poly (the look he rejected). Poly Haven's `potted_plant_01` is 5.5 MB after
resizing, too heavy for the phone, so it is left out.

## props/kenney_*.glb and city/ — Kenney packs (worker #389, 2026-12-11)

All CC0 (public domain), by Kenney (<https://kenney.nl>), from OpenGameArt. Licence texts: `props/KENNEY-FURNITURE-LICENSE.txt`,
`city/KENNEY-LICENSE.txt`. The mix of Poly Haven + Kenney + Quaternius was approved by Mr. Burrus in the first look test.

| File | Kit | Author |
| --- | --- | --- |
| kenney_pottedPlant | Furniture Kit (OBJ converted with obj2gltf, one-time asset prep) | Kenney |
| kenney_lampRoundFloor | Furniture Kit | Kenney |
| kenney_bookcaseClosed | Furniture Kit | Kenney |
| kenney_rugRectangle | Furniture Kit | Kenney |
| kenney_sideTableDrawers | Furniture Kit | Kenney |
| kenney_coatRackStanding | Furniture Kit | Kenney |
| kenney_kitchenCoffeeMachine | Furniture Kit | Kenney |

`assets/models/city/` — 25 buildings from Kenney's City Kit (Commercial) 2.1 (building-a..i, k..m, skyscrapers a-e, and the low-detail
variants used for the outer ring). Kenney's GLBs point at an external `Textures/colormap.png`; `scratch/office-lookdev/embed-colormap.mjs`
packs it into each file so the app (which loads one file) shows colour instead of white.

`officeOutfits.js` is our own code: hair, clothes and accessories for the Quaternius female body, built from the body's own skinned triangles.

## The Empire city: one line per pack, source + licence confirmed (worker #406, 2026-12-12)

Mr. Burrus's look-test-2 city, ported into the app whole. Every pack below was downloaded from its OpenGameArt page and the
`License.txt` inside the zip was read: each says "Creative Commons Zero, CC0" (public domain, no attribution required; Kenney
asks only for an optional credit). The licence text is kept next to the models. Kenney's GLBs point at an external
`Textures/colormap.png`; `scratch/office-lookdev/embed-colormap.mjs` packs it into each file so the app shows colour, not white.

- **City Kit (Commercial) 2.1**, Kenney: `city/*.glb` (25 buildings), <https://opengameart.org/content/city-kit-commercial>, CC0, `city/KENNEY-LICENSE.txt`: source + licence confirmed.
- **City Kit (Roads) 2.2**, Kenney: `city/roads/*.glb` (road tiles, bridge pieces, street lamp, traffic light), <https://opengameart.org/content/city-kit-roads>, CC0, `city/roads/KENNEY-ROADS-LICENSE.txt`: source + licence confirmed.
- **Car Kit 3.1**, Kenney: `city/cars/*.glb` (7 cars), <https://opengameart.org/content/car-kit>, CC0, `city/cars/KENNEY-CAR-KIT-LICENSE.txt`: source + licence confirmed.
- **City Kit (Suburban) 2.0**, Kenney: `city/suburb/*.glb` (houses, trees, fence), <https://opengameart.org/content/city-kit-suburban>, CC0, `city/suburb/KENNEY-SUBURBAN-LICENSE.txt`: source + licence confirmed.
- **Castle Kit**, Kenney: `city/castle/*.glb` (walls, towers, gate, flags, rocks: Wayne Manor, Latveria, the chapel, the Batcave), <https://opengameart.org/content/castle-kit>, CC0, `city/castle/KENNEY-CASTLE-KIT-LICENSE.txt`: source + licence confirmed.
- **Furniture Kit**, Kenney (`props/kenney_*.glb`, `props/KENNEY-FURNITURE-LICENSE.txt`): CC0, confirmed by worker #389.
- **Poly Haven** models (`props/*.glb`, table above): CC0 per polyhaven.com/license, confirmed by worker #388. **KayKit Furniture Bits** was used only in the scratch look test and is NOT shipped in the app, so no KayKit file is here.
- **Quaternius Universal Base Characters / Universal Animation Library** (people): CC0, confirmed above.

## props/ — the rest of the approved three-pack mix (worker #408, 2026-12-11/12)

The office is built from Kenney Furniture Kit + KayKit Furniture Bits + Poly Haven (the mix in the Look Test 2 note,
`scratch/office-lookdev/catalog2.js`), all CC0 (public domain). People are Quaternius's Universal Base Characters.
Kenney / KayKit OBJ / glTF converted with obj2gltf / gltf-transform (one-time asset prep); Poly Haven 1k glTF welded,
decimated to 25% and textures cut to 256 px. KayKit Furniture Bits 1.0 is CC0, <https://kaylousberg.com>.

| File | Pack | Author |
| --- | --- | --- |
| kenney_chairDesk | Kenney Furniture Kit | Kenney |
| kenney_computerScreen | Kenney Furniture Kit | Kenney |
| kenney_computerKeyboard | Kenney Furniture Kit | Kenney |
| kenney_kitchenCabinet | Kenney Furniture Kit | Kenney |
| kenney_kitchenCabinetUpper | Kenney Furniture Kit | Kenney |
| kenney_kitchenFridgeSmall | Kenney Furniture Kit | Kenney |
| kenney_trashcan | Kenney Furniture Kit | Kenney |
| kenney_loungeChairRelax | Kenney Furniture Kit | Kenney |
| kenney_pillow | Kenney Furniture Kit | Kenney |
| kenney_bookcaseOpen | Kenney Furniture Kit | Kenney |
| kaykit_pictureframe_large_A | KayKit Furniture Bits 1.0 | Kay Lousberg |
| kaykit_book_set | KayKit Furniture Bits 1.0 | Kay Lousberg |
| kaykit_cactus_medium_A | KayKit Furniture Bits 1.0 | Kay Lousberg |
| metal_stool_01 | Poly Haven (metal_stool_01) | Poly Haven artists |
| round_wooden_table_01 | Poly Haven (round_wooden_table_01) | Poly Haven artists |
| planter_box_01 | Poly Haven (planter_box_01) | Poly Haven artists |
| steel_frame_shelves_01 | Poly Haven (steel_frame_shelves_01) | Poly Haven artists |

# Office look test (scratch)
Look-development only; nothing here ships. `npm i`, then fetch CC0 assets into `assets/` (gitignored):
- Kenney Furniture Kit + City Kits (Commercial, Roads) from OpenGameArt
- KayKit Furniture Bits (GitHub KayKit-Game-Assets)
- Poly Haven models / HDRIs / PBR textures: `node fetch-assets.mjs`

Test 1: `scene.js` + `run.mjs`. Test 2 (city + persona offices): `scene2.js`, `catalog2.js`, `run2.mjs`
(`node run2.mjs '[{"name":"ara","shot":"ara"}]'`, `node run2.mjs video 120` makes frames in out2/frames, then ffmpeg).
Params: `?shot=city|push|overview|coffee|<persona id>&time=day|night&merge=1&noshadow=1`.

# Look test 3 — playable city + office preview (scratch, preview only)

Nothing here ships: no app changes, no APK, nothing merged to `main`. It is a browser game that shows the look and
the play loop Mr. Burrus asked for (2026-12-11).

- **Play it:** open `dist/empire-look3.html` (built by `npm run build`; one self-contained file, works from a double-click
  or from a phone's file viewer / any static host). Desktop: click to walk, drag to turn, wheel to zoom. Phone: tap to walk,
  swipe to turn, pinch to zoom. `?q=low` forces the phone profile, `?t=21` sets the hour, `?jobs=<url>` feeds the wall
  board from a JSON list (`[{personaName,title,percent,current}]`, same fields as the server's `GET /jobs`).
- **Check it:** `npm i && npm test` (headless Chrome, swiftshader; `test.mjs` drives the whole play loop with real mouse
  events, `test-mobile.mjs` with touch events). `npm run clip` records the frames for the screen clip; `shots.mjs` takes stills.
- **Code:** `src/world.js` city/suburbs/river/bridge, `src/office.js` the nine offices + live job board, `src/people.js`
  figures, crowd, cars, `src/sky.js` day/night + clouds, `src/home.js` his house, `src/main.js` input/camera/game loop.
- Persona colours are read from `src/personas/personas.js`; `test.mjs` fails if they drift.

## Office merge (2026-12-11)
The office is now look test 2's office (free CC0 models: Kenney Furniture Kit, KayKit Furniture Bits, Poly Haven), moved onto the tower roof in place of
look test 4's old office. Nothing else in the city changed. Door signs and plaques are filled with each persona's own app colour; desk chairs face their
desk (the Kenney desk chair's front is -z) and lounge chairs face the middle of their room; an elevator stands on the office's east wall.
`node fetch-office-assets.mjs` downloads the packs into `assets/` (gitignored); `build.mjs` inlines them (textures cut to 256 px) into `dist/empire-look3.html`
(about 14 MB, so the built file is not committed with this change: run `npm run build`). `npm test` runs `test-office.mjs` first.
`views2.mjs name:camX,camY,camZ,lookX,lookY,lookZ` takes stills from any camera position.

## Office look + tower (2026-12-12, on top of 415)

- **Textures:** `pack-office.mjs` no longer cuts every texture to 256 px (that made 415's office flat and blurry next to look test 2):
  room surfaces (floor, walls, carpet) and the big furniture stay at look test 2's 1024 px, small props 512, JPEG quality 85.
- **Light inside the office:** `sky.js` `setInterior` (main.js `setMode`): look test 2's photo skies (Poly Haven `day` / `night`
  HDRI, fetched by `fetch-office-assets.mjs`, packed by `pack-office.mjs`) for reflections, its warm sun and blue / warm fill,
  exposure 0.9, all still following the clock. The city outside keeps its own sky. Measured on the lounge floor: look test 2
  162/108/84 (RGB), this 168/111/85, 415 was 151/109/98.
- **Tower:** exactly the office's footprint (`TOWER` 11..39 x -35..-17), with the office's curtain wall all the way down
  (`src/tower.js`: same frame, bay spacing and 3.8 m floor rhythm; solid reflective glass below, only the office is see-through).
- The built files are not committed (`dist/` is gitignored; 2026-12-13: the one-file preview reached 147 MB, over GitHub's
  100 MB limit, and blocked every push). `npm run build` makes the streamed build in `dist/city/` (what /city serves);
  `SINGLE=1 node build.mjs` makes the one-file `dist/empire-look3.html` the stills scripts open.
- Renders: `node views3.mjs` (office, look test 2's three cameras), `node tower-views.mjs` (outside).

## The photo characters in the office (2026-12-12)

This morning's characters (416: hand fix, uniform limb scale, face bake) plus the relaxed stand, the same code as the app
(`src/screens/command/relaxedStand.js`, imported by `src/rigged.js`; `build.mjs` pins its `three` to this preview's copy):
legs straight and arms at the sides on the standing clips, arm joints fitted to each body, and a **shoe lift**: the builder stood
the bare body on the floor, so heels and soles sank 16-22 cm through it (A.R.A., S.T.E.P.H.A.N.I.E., A.I.S.H.A., Jackie);
the body is raised by that much while standing / walking and not while seated. Renders: `node char-views.mjs` (standing),
`node seat-views.mjs` (at their desks).

## The estates, rebuilt for realism (2026-12-12)

Owner: "I hate the block and cylinder concept, need more realism ... look up a better version of Castle Doom and Wayne Manor", then "I need interiors done too". The office and the tower are untouched.

- **Wayne Manor** (`src/estates.js` `wayneExterior`): an original Elizabethan prodigy house in the style of the real stand-ins (Wollaton Hall, Mentmore Towers). Honey limestone (ambientCG Bricks084), grids of mullioned windows that light up at night, four corner pavilions with ogee-capped turrets, a raised central hall with turrets, balustraded lead roofs, clustered chimneys, a columned frontispiece, gravel forecourt with a fountain and yew hedges. Everything above the main cornice is in `*_hi` batches, which `main.js` hides while he is inside so the game camera sees the hall.
- **Wayne Manor's hall** (`wayneInterior`): chequered marble and parquet, oak panelling, a solid staircase with a red runner and oak balusters, a stone fireplace with a gilt mirror, a sitting area, a dining table for eight under a chandelier, the gothic bookcase wall with a reading corner, statues, busts, paintings, the grandfather clock (still the way down to the cave).
- **Castle Doom** (`doomExterior`): a 16th-century Central-European fortress. Grey ashlar curtain wall on a sloped plinth with a machicolated wall-walk, round towers with tall copper-patina spires, a twin-tower gatehouse, the keep with buttresses and lancets, a 50 m square donjon behind it, a rocky crag.
- **Doom's throne hall** (`doomInterior`): flagstones, a black marble aisle with a green runner, a stepped dais and a tall iron-and-gold throne, stone columns, lancet windows on the inner walls, green banners, braziers, iron chandeliers, gothic statues.
- Furniture is Poly Haven (CC0) glTF, listed in `src/estateCatalog.js`, loaded by `src/estateProps.js` (cutaway applied). `node fetch-city-assets.mjs` fetches it with the materials; `pack-city.mjs` inlines it (textures 512 px).
- The bathroom and kitchen rooms inside the estates (`amenities.js`) now use dark oak walls in Wayne Manor and stone in the keep.
- Stills: `node estate-views.mjs <prefix> [view]`. Views: `wayne`, `doom`, the `in_*` interiors, and `wayne_play` / `doom_play` (the game's own camera with him inside).

## Taps, the browser, bathrooms, the task list, people (2026-12-13)

Owner: "I click the top of the bed, it doesn't work… the bathrooms don't work… the tasks stay open at the top… the residents that
walk by, I can't click on them", and the computer should open his browser, not the site.

- **Hit areas** (`src/pick.js`): every interactable has a box around the whole thing (`box`: the bed, the computer, the door,
  every fixture, TV, couch, kiosks; a generous one from its radius otherwise) and a tap's ray is tested against them, so any
  face counts. The bed's point used to sit past its foot corner, so a tap on the top of the bed missed.
- **People**: residents, the street crowd, the laptop walkers and the other playable character are picked by a body box where
  each one really is (`pickWalker`); whoever is in front along the ray wins. The photo residents were never looked for at all.
- **Computer / phone Browser**: `openBrowser` (lifeui.js), a full-screen start page with an address bar on every page.
- **Bathrooms**: a tap opens a menu (Use the toilet / Take a shower / Wash up); he walks in, sits or showers (`P.act`) and the
  need fills. The homes' 1 m grid sealed the bathroom door (doorways are opened in the grid now) and the estates' 2 m grid seals
  whole rooms, so the walk goes to the nearest reachable point and then through the room's doorway (`routeTo`, `via`).
- **Tasks widget**: tap the header to fold or open it; kept in this browser.
- Tests: `node test-pick.mjs` (no browser), `node test-interact.mjs` (q=low, 640x360, memory watchdog).

## Real furniture inside (2026-12-13)

Owner: "inside the homes is still blocky ... use those packs inside of the homes". His house and Dion's (`src/home.js`) are furnished
with the office's packs plus more Poly Haven pieces (all CC0) through `estateProps.place` (streamed): photo parquet / walnut floor,
plaster walls, a bedroom (double bed, nightstands and lamps, wardrobe, rug, picture), a living room (media cabinet + TV, sofa, coffee
table, armchair, shelves, floor lamp), a kitchen (sink and drawer units, wall cabinets, coffee maker; the fridge, stove and bathroom stay
in `amenities.js`), a dining table with chairs, the computer desk (monitor, keyboard, desk chair) and the entry (coat stand, bench).
Every position is relative to the house's origin (`LAYOUT`), so it moves with the house; fabrics are tinted per household (`tint`).
Also: a study at Wayne Manor, shields, swords, lion heads, chests and lantern chandeliers in Doom's hall, goblets and chandeliers in the
chapel, Stephanie's bedroom on the villa gallery, glassware and instruments in the lab, work stations and a workshop in the Batcave.
`estateCatalog.js` now takes Kenney OBJ (`KN`) and KayKit (`KY`) pieces too; `pack-city.mjs` packs them.
Check: `node test-interiors.mjs` (q=low, no screenshots: every piece loads, every interaction point reachable, nothing on a fixture);
stills: `node interior-views.mjs <prefix> [view]` (q=low, 640x360).

## Crash guards (2026-12-17)

Owner: "when we work on the game Claude keeps crashing". This machine has 8 GB and no swap; when it runs out, Replit restarts the
whole machine (the session, `~/.claude` and everything outside `workspace/` go with it, so no log survives). The game's own tools were
the load: Chrome decoding the 174 MB one-file build, `preview-server.mjs` gzipping it in memory, and a leak: `close()` killed only
Chrome's main process, so every script that crashed or was cut off left a whole browser running, and reruns piled them up.

- **`lib.mjs` (every script's browser):** always the streamed build (`dist/city`; `LOOK3_SINGLE=1` for the one-file one on purpose),
  `?q=low` added unless the URL sets `q` (`LOOK3_FULL=1` for full quality), Chrome in its own process group with a 2 GB JS heap and at
  most 2 renderers; closing kills the whole group, and so does the script exiting, crashing, Ctrl-C or SIGTERM; a **memory guard**
  kills the browser and exits 3 when available memory falls under `LOOK3_GUARD_MB` (1500); no browser starts with under 2.5 GB free;
  each launch first clears look3 browsers whose script is gone (`killStale`).
- **`preview-server.mjs`** serves `dist/city` file by file (no more reading the 174 MB file).
- **`build.mjs`:** `SINGLE=1` refuses unless `SINGLE_OK=1` and 5 GB are free.
- Don't search inside `dist/`: `index.html` is one ~100 KB line and floods the chat.
- Checked: `test-interact.mjs` all pass on a fresh build (lowest free 2.7 GB); a script killed with -9 left 11 browser processes and the
  next launch cleared them; with memory eaten down to 1.36 GB free the guard killed the browser and memory came back to 4.4 GB.

## Life sim (2026-12-13, owner: "Sims-like open-ended gameplay")

Rules in `src/sim.js` (no three.js, saved in the game state as `sim`), the ⭐ Life panel in `src/simui.js`, the world side in
`src/lifeplay.js`, the car in `src/car.js`.
- **Family tree** with Dion's canon family: Dion married to Elisa and Dina (Elisa and Dina partners), DeAndre and Dino their sons
  with Dina, Stephanie Elisa's daughter (Dion her stepdad, the boys her stepbrothers), Malaysia her partner. Elisa, Dina, DeAndre and
  Dino live in Dion's house on photo-built rigged bodies (`tools/characters`); the boys play in the front yard in the daytime.
- **Relationship path** from the social menu: date → going steady → engaged → married → move in → intimacy (fade to black) → try for
  a baby → pregnancy (2 days) → birth (name and gender). Never with a child or teen, never with a relative (blood or step).
- **Life stages** baby → toddler → child → teen → young adult → adult → elder; aging manual (🎂 on a person's card) by default, or
  automatic at slow / normal / fast (Life › Settings). Raising kids: feed, homework, teach a skill.
- **Goals** (family, romance, career, wealth, street, hero, science), **jobs** (apply, shifts, promotions), **the street** (crimes,
  police heat, jail, bail, reputation), **Batman patrols** (crime markers in the city), **the lab with Stephanie**, **homes and cars**.
- **Money rule:** all of it runs on separate *Empire City dollars*. His real pocket and bank (`life.s.money`) are never read or
  changed by the sim (`server/scripts/test-city-life-sim.js` checks the source).
- Another device's life is joined in on load and before each save (`Life.addJoiner` + `mergeSim`), never overwritten.
- **The car:** parked in front of his house; tap it to drive (arrows / WASD or the on-screen pedals), 🅿️ to park (the spot is saved).
  It only drives on open ground inside the area. Model: Khronos glTF sample "Car Concept" by Eric Chadwick / DGG, CC-BY 4.0
  (fetched by `fetch-city-assets.mjs`, not in the repo).
- **In the world (run 2):** workplace and street-spot signs in the city (12, only the area he is in; apply / work a shift / the street
  jobs that fit each spot run from the sign), Batman walks beside him on patrol, every household member is drawn (babies in a bassinet
  at home, toddlers and kids on rigged bodies with a child's head scale), a pregnancy shows as a bump in her own top's material.
- Publishing: the four family bodies (`assets/models/characters/{elisa,dina,deandre,dino}[_lod].glb`) and the car model must be in the
  pack, so publish with a full `server/scripts/publish-city.sh` (not `--no-build`, not `js-build.mjs` on an old build).
- Check: `node test-life.mjs` (q=low, 640x360, memory watchdog; `SHOTS=1` saves stills), `node server/scripts/test-city-life-sim.js`;
  clip: `node life-clip.mjs`.

## Sims-style interactions (2026-12-13, job #441)

Owner: "tapping the toilet should use the toilet directly… pie menus… flirt, hug, kiss… they were just standing there… the other
person walks away while still talking."

- **Direct use** (`amenities.js` `ACTIONS` / `isDirect`, `main.js` `fixtureMenu`): a fixture with one use (toilet, shower, public
  restroom, coffee machine, food stand) is walked to and used on the tap, no menu. One with several opens a **pie menu** of its
  own uses only: sink (wash up, brush teeth, drink water), fridge (snack, drink, leftovers), stove (cook and eat, quick breakfast,
  big meal), TV (watch, video games), couch (nap, sit and relax). The bed (sleep, nap, relax) and the computer (browse the web,
  computer games, work) get one too (`thingPie`). Each choice changes his needs.
- **The pie** (`src/pie.js`): an oval of choices around what he tapped, a title in the middle, ◀ Back between rings, a tap outside
  closes it; the dialogue box and the HUD fade while it's up so it fits a phone held sideways.
- **People** (`social.js`): 💬 Social… opens a pie of groups (Friendly, Romance, Mean, Other) with 26 actions (wave, chat, joke,
  compliment, ask about their day, high five, fist bump, hug, dance together, deep talk, share a secret; flirt, compliment their
  looks, kiss on the cheek, kiss, slow dance, ask on a date, make it official, propose; tease, insult, argue, shove, fight; ask
  for advice, apologize). Only what the relationship allows shows (no romance with family; kisses wait for romance; shoving and
  fighting only once they dislike each other). Outcomes move friendship / romance as before; `partner` / `engaged` are kept.
- **Animations on both bodies** (`src/gestures.js`): every action plays on him AND on them, accepted or turned down (a refused
  hug is her pulling back). One description per gesture drives the procedural figures (`people.js`), the photo-built bodies
  (`rigged.js`: arm bones aimed, spine / head turned after the clip, plus the library's clips where they fit: talk, dance, punch,
  hit, kneel) and the street crowd (whole-body lean / bob / sway). Hugs, kisses, slow dances and high fives step in close first
  (never into a wall). Tap his own character for his own pie (check phone, dance, stretch, think, push-ups, meditate, open phone).
- **They stay with him** (`main.js` `keepPartner`): whoever he's talking to stops, faces him and stays put while the dialogue, the
  pie, the chat window beside them or an action is going; then they go back to what they were doing.
- Checks: `node test-social.mjs`, `node test-interact.mjs` (`?q=low`, 640x360, memory watchdog). Stills: `node social-views.mjs
  selene hug kiss propose …` (out/social-*.png).

## Create-A-Empire SIM (worker #468, 2026-12-17)

Mr. Burrus's own characters, built in the game: the phone's **Create-A-Sim** app (or tap a placed sim → Edit) opens a full-screen
creator (`src/simCreator.js`). A sim is a spec (`src/simSpec.js`, pure): a base body, a face (any body's baked face), hair (any
body's, or none), colours (skin, hair, brows, eyes, each garment), garments hidden or recoloured, layers borrowed from any body's
wardrobe (each its own colour and fit), proportions and shape. No cap on how many sims or layers.
- **Proportions** are bone scales (height, build, upper body, pelvis, arms, hands, legs, feet, neck, head size and shape).
- **Shape** is the flesh itself (`src/simShape.js`): thighs, calves, arms, waist, belly, bust, glutes, hip and shoulder width, neck,
  and the face's structure (jaw, chin, cheeks, nose width / length / size, lips, forehead, eye size and spacing). Each vertex of the
  body and everything worn on it moves in the bind pose by the skeleton's own skin weights, so clothes move with the skin and the
  photo texture rides along. Ranges go well past normal (slim-thick, bodybuilder, giants, tiny); presets: Average, Slim, Slim-thick,
  Athletic, Curvy, Heavy, Bodybuilder, Tall, Petite. A mesh slider rebuilds the body once he stops moving it.
- **The seat** (owner, 2026-12-16: "a botched BBL ... flat, but all the way out"): each glute is a rounded mass of its own (curving
  out and down, easing into the lower back, tucking in at the fold), not a flat stretch. **Glutes** sets how much, **Glute
  roundness** (0.3-2.2) how round: low is flatter, high fuller underneath. Long garments (a coat, dress, long skirt: anything that
  covers the middle of the back well below the seat) hang from the curve instead of shrink-wrapping each cheek; pants, shorts and
  tight skirts follow it. The skin is kept under every garment, and anything worn under a hanging garment under it.
  `node sim-shape-views.mjs out/dir 'label={"glutes":1.6}'` renders a body side / 3/4 / back (`BASE=`, `VIEWS=`).
- **Same pipeline as everyone:** `SimBody` extends `RiggedBody` on the photo-built 65-bone rig (`assets/models/characters`), so the
  light copy far away and the full-detail copy within `LOD_NEAR` are the same as the residents'. Each sim owns its materials and
  shaped geometry; the shared GLBs are never changed.
- **Saved** in the game's save (`life.js` `sims`, synced through `/game/state`; the server keeps every sim across devices,
  `server/cityGame.js` `mergeSims`, newest edit wins, deletes kept as tombstones).
- **In the world** (`SimPeople`): a placed sim is drawn only in the area (or building) he's in, built once the camera is within
  `RES_LOAD`, freed past 1.3x that or when he leaves the area.
- Checks: `node test-sims.mjs` (harness, 520x520; `SHOTS=1` writes stills to `out/sims`, `ONLY=run7,run9` runs chosen cases), `node test-sims-world.mjs` (the built
  one-file city at `?q=low`, 640x360, memory watchdog: phone → creator → Save + place → reload → near / far / another area),
  `node ../../server/scripts/test-city-sims.js`.

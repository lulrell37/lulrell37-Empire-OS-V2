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
- The built preview (`dist/empire-look3.html`) is now ~106 MB with full-size textures, over GitHub's 100 MB file limit, so the
  committed copy is still 415's: run `npm run build` for this version.
- Renders: `node views3.mjs` (office, look test 2's three cameras), `node tower-views.mjs` (outside).

## The photo characters in the office (2026-12-12)

This morning's characters (416: hand fix, uniform limb scale, face bake) plus the relaxed stand, the same code as the app
(`src/screens/command/relaxedStand.js`, imported by `src/rigged.js`; `build.mjs` pins its `three` to this preview's copy):
legs straight and arms at the sides on the standing clips, arm joints fitted to each body, and a **shoe lift**: the builder stood
the bare body on the floor, so heels and soles sank 16-22 cm through it (A.R.A., S.T.E.P.H.A.N.I.E., A.I.S.H.A., Jackie);
the body is raised by that much while standing / walking and not while seated. Renders: `node char-views.mjs` (standing),
`node seat-views.mjs` (at their desks).

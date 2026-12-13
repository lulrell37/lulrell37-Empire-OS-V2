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

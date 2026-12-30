# WHERE IT STANDS (2026-12-28, evening) — read this first
- **LIVE 20:30 UTC Dec 28: version 20261228200243, js 272e3f944cdf4bde** (lag + body sliders + lanyard/shoes; his yes to the full list). Old live copy: out/rollback/live228-build, its pieces are still in the release. Publishing needs `PUBLISH_TMP=<dir on /tmp>`: the workspace disk quota is full. Everything below marked waiting for his yes on these is done.
- Now: Gotham fight pictures, then second car.
**Lag work, on his words: "lower my thing to 30 meters, lower the traffic all around, only draw thing sin the area im in. cut the waste".** NOT live, NOT pushed. Needs the live-vs-new list and his yes before publishing.
- Standing things stop at 30 m (`REACH`, src/reach.js; was 100). Kerbs / lane paint / park paving stop at 100 m. Moving traffic halved (`SPACING`, src/traffic.js); parked cars unchanged.
- A next place: made ready from 300 m as before, nothing of it drawn till 120 m (`SEEN`, src/areas.js), then only roads and ground.
- Waste: 69 cars had no `_tiny.glb` (14-55k triangles each when far): made with `node bake-tiny.mjs vehicles <ids>` (in assets/models/vehicles, not in git). Signals and lamps use their `_lod` up close (src/street.js). Empire Hills' fine grass is its own sheet, a plain one stands in past 500 m (src/hillGrass.js).
- Eastside 492.6,-243.8 at ?q=low: live 1.07-1.37 M triangles, this build 0.49-0.63 M. His tablet can't be measured here; pixel cost (glass, shadows, glow, sharpness) is NOT looked at yet.
- Build: `bash out/soft/mk.sh` = live build's files + this code + the 69 cars into dist/city. Live copy to go back to: out/rollback/live228-build (js 73e81eee9682e2dd).
- **READY, waiting for his yes to the list:** dist/city, js d68f4bfaf1dc7dee. The missing road lines were a bug in reach.js (fixed); lamps were only late loading. test-drive-across ALL PASS on this build.
- Checked: traffic-sim, go-round, garage-clear, tiles pass; test-street crashes at the same line on the live build.
**Body sliders: DONE, in the same build, waiting for his yes** (dist/city js 272e3f944cdf4bde; lag update alone = out/rollback/lag-build). Tests: slider-zones / shape-kit fail only where live fails; stack passes; clothes numbers same as live. Suggestion only: smallest butt has a hard corner at the low end of Butt size (live too).
Also waiting on him: lanyard / shoe fixes (cd5a51cf, in this build), push of the live code to main.

# Next steps (Empire City). Keep this file true: change it whenever a step is finished or he gives a new order. Newest first.
- **LIVE since 14:26 UTC, Dec 28:** a/8bf896af40ecc5c6.js, version 20261228140101 (page identical to the build, 60 random files checked on his server). Driving, inside the mod shops and the club were NOT tested in the game; he will say if something is wrong.
- **After that, "continue with the rest of the stuff":** clothes on the very biggest custom bodies: repair is in `src/clothFit.js`, uncommitted, unpublished (`out/wearfit/NOTES.md`, last block). His word: "if it only tears on biggest leav it in", so the leftovers stay (he said "Thats fne"); seen with the game's own people code. Heels (22) and necklaces (52) seen on people; lanyard strap fixed (`src/wearExtra.js` `layBand`). Next: the new wardrobe. Needs a new list and a new yes before it goes out.

## NOT LIVE YET, WAITING FOR HIS YES (saved 2026-12-28, evening; newest)
- Built in dist/city: a/196086e70b9c10f1.js (live is a/272e3f944cdf4bde.js = cb7b9147). In it: 01fcaffe (under-the-butt slider all the way to no crease), ec851f8e (less drawing work), 562c62b9 (Gotham: knocked-out men lie on the ground).
- Lag, measured here: glass was set up again about 26 times a picture (src/twoSides.js: 36 -> 8 in all), game side of drawing 15.4 -> 13.7 ms on the same page turn about; his and the crowd's shadow 551k -> 199k triangles on Eastside (crowd differs a little between runs). Tests: test-two-sides, test-hair-shadow, test-body-cull (city), test-sim-look pass. The hair itself is untouched (still ON HOLD), only its shadow drawing.
- NOT known: what is slow on HIS tablet. Ask for Phone > Settings > "Test how smooth it runs" (game / sending / chip). smooth.js accepts 40 pictures a second while moving (MOVE_MS 25): aiming for 60 means a softer picture while moving, HIS choice.
- passes.mjs: every pass, what is drawn, what is thrown away or worked out again (WHAT, HEAP, PROF, REDO, AB).

## BEFORE ANYTHING GOES OUT (saved 2026-12-28, 13:55 UTC; newest)
- **New standing rule, top of AGENTS.md:** nobody changes what he did not say to change (suggestions only), and before EVERY push or publish: compare live code with new code, give him the list (asked / not asked / not sure), wait for his yes.
- The publish of a/dbde50ec5afd6637.js was started and STOPPED at his message. Live is still a/444bf10508238871.js = commit 0b7788e5 (checked: size, river numbers). One unused piece `city-20261228134024.part00` is in the release.
- Compared 0b7788e5 with 2361a8aa. NOT asked for and not on the 34 list: (1) `src/carSwitch.js` ON=false closes the mod shops that are open in the live game and brings back "Repair it", which he had removed (REQUESTS.md 2026-12-27); (2) the river's course round Alder Heights (d7b4559c); (3) the black-picture fix in post.js (d7b4559c); (4) the smoothness test shows more numbers. Plus the four clothes changes, still unanswered.
- **His answers (14:00 UTC):** mod shops OPEN with no check, and "Repair it" KEPT beside them (done: carSwitch ON, lifeplay menu); river and the four clothes changes fine; memory growth in the office can wait; driving need not be tested "if its the same as old code" (it is NOT the same: he is being told); asked what 3 and 4 are. "finishthe loading checks and then we should be good".
- **To publish: a/8bf896af40ecc5c6.js in dist/city** (same page in dist/hint, which the last checks use: out/rel2/q4.sh, logs out/circle/r-h-*.log; border: r-g-border.log).
- **14:01 UTC: his yes to publish** ("ill take my chanves with the rest": driving checks skipped by him, wider turns above 94 mph told to him and fine) and to push main ("push"), the four small changes outside the game included. Publish running, log out/publish.log; way back: out/rollback/empire-city.json (version 20261227163536, its pieces are still in the release).
- Found, NOT fixed (tell him, his call): when the phone takes the graphics away and gives them back within 4 s, reflected light is gone (dark, speckled street; out/circle/lost/after-*.jpg). sky.js is the same as in the live game.

## START HERE (saved 2026-12-28, 1:50 AM UTC; newest)
He confirmed the list: "I need this done quick and right. Nothing less than A+ first try. do not come back to me if it is anything less". One update, not two.
**His newest order: "ok stop everyone and focus one at a time #3,,#7,#6,#9, then the rest".** So ONE piece at a time, finished to A+ before the next:
**Newest, 2:05 AM UTC:** "Diversify however you need, just make sure were moving fast and not crashing machine". So five at work, big jobs in priority order (`PRI=n ./one.sh`): sim 1, circle 2, board 3, biz 4, wearnew 5 (mostly no browser). When wearnew is done: wearfit. Then cars, m3, goth as places free up.
**2:45 AM UTC:** the new-clothes helper ("wearnew") was stopped by the AI safeguards over an image; its files are in the working tree, notes in out/wearnew/NOTES.md, not reviewed. Clothes ("wearnew", "wearfit") wait for his answer. "cars" took its place.
**His answer about the clothes stop:** "keep the intended order": Create a Sim, loading, vehicles, business tabs, then the rest, clothes first among the rest. Asked to leave underwear and swimwear out he said "no, keep the intended plan": the clothes list in CLOTHES.md stays whole, nothing cut, and clothes start when their turn comes. If the safeguards stop it again, tell him; never work around them. "cars" runs last in line meanwhile and may not hold up the first four.
**HIS ORDER FOR THE NIGHT (Dec 27, 10:46 PM ET; he is asleep):** "finish 1-4 and then push what we have. i need to be able to play game when i wake up. after push continue to work on number fix and rest of game list". So: Create a Sim, loading, vehicles, business tabs finished -> full build, all checks, lag test, publish (this is his yes for ONE publish), confirm live, push to main. Then number five (new clothes) and the rest of the list. The rest is NOT covered by that yes: a second publish needs a new one. If the new build is not solid, do not publish it: the game that is live now stays playable.
**His decision on the club:** "ill allow the club stuff to get pushed with you testing ill test it in the morning". So the club parts go out ON, not proven in the game, and he tests them. The two refused runs (`test-business-game.mjs club`, `dance`) stay unrun. In the morning give him the list of what to try, and say plainly nobody has seen it run. Lead at the freeze: commit src/main.js, src/fortPlay.js + centre, garageRun, park, sendShapes, shadowCull together.
**Release gate, cars:** Car app and mod shops are OFF (`src/carSwitch.js` ON=false). His new starter car, real top speeds, $25 delivery and both-sided car bodies go out either way, so `test-car-drive.mjs` (at least PART=car) and `test-crash-game.mjs` MUST pass on the release build (both are in the vehicles helper's line, out/bd/car-drive.log, crash-game.log). New car models are only on disk: build from this workspace.
1. #3 Create a Sim: glow and smooth drag, name dice, Sim from another Sim (helper "sim", at work). **HAIR IS ON HOLD** (everything kept: branch `hold/hair-2026-12-28`; "keep all thr progress so far just dont worry about finishing right now") (his words, 2026-12-28: "drop #4 for now"): 69 new styles built, none passed; what is wrong is in out/sim/NOTES.md. Do not work on it until he says so. Before publishing: unfinished hair must not go out as finished; the hair that is live now stays in the update unless he says otherwise (last live build a/444bf105…, before dc2bd456).
2. #7 Loading: the 44 m circle, memory, smoothness (helper "circle", stopped)
3. #6 Vehicles: getting in and out, breaking in ("board", stopped)
4. #9 Business, Careers, Fame ("biz", stopped)
5. Then: new clothes and heels ("wearnew"), clothes on every body and custom size ("wearfit"), first car + top speeds + Car app + mod shop ("cars"), second car ("m3"), Gotham fighting ("goth").
Rules: HELPERS.md; notes in `out/<name>/NOTES.md`; everything unfinished as it stood at the stop: branch `wip/snapshot-2026-12-28b` (also still in the working tree). Same session: carry a stopped helper on with SendMessage. New session: start one new helper from the notes.
Known at the stop: "cars" had just found an error in the retro build of the mod shop; "wearnew" had pumps standing right and was about to test heels at the slider ends.
**After each piece the lead** looks at the pictures (`out/<name>/final/`), sends back anything under A+, commits, ticks CHECKLIST.md. **At the end:** Drive checklist, full build, ALL checks, lag test, publish (his yes stands once everything passes), confirm live, push to main, tell him to close and reopen.

## Before that (saved 2026-12-27, late night)
**He is in the middle of the CLOTHES.** His newest orders (also in REQUESTS.md):
1. "put blessed visionary cl;othes in the game": his four real shirts (Doves Fly, Mark 11:24, Dove Logo, Basic Tee). Shop photos are in `out/bv/shirts` (from `<server>/blessed/api/products`). Real name stays on these.
2. "the whole clothing thing": go through Sims 4 CC on Pinterest, men and women, and make our OWN versions of all the looks (he was told the CC files themselves are other makers' and are not used). 72 women's and 35 men's pins with captions: `out/bv/pins.json`, pictures `out/bv/pins/f000.jpg` / `m000.jpg`. Next: list the looks, mark what we have, make the rest.
3. "fake names on them instead of just having blank clothes": made-up brand names where real or maker names were blanked: jeans, skinny_jeans, classic_jeans, tennis_shoes, running_shoes, ball_cap, swim_cap, sport_bra (originals `out/texbak`). Check no real company uses the name.
4. "in creat a sim when i put my mouse to the character to drag body part i want the body oart to glow slightly and the drag should be smooth". Plan: body redone every frame (12 ms), clothes ride on it by their nearest skin points, real refit when the hand stops; glow = a soft weight per skin point for the part under the mouse, on skin and clothes (new `src/touchBody.js`, hooked in `simStudio.js` touchOn / frame).
**The full clothes checklist, ticked as it goes: `CLOTHES.md`** (sleep, house and underwear added). **The maker: `tailor.mjs` + `tailor-cloth.mjs` + `tailor-list.mjs`** (`PREV=out/tl node tailor.mjs <id>` makes a piece and draws it in 5 s, no browser). `shoe-true.mjs` keeps each shoe's true shape. Done so far, not yet seen on a person: his 8 shirts (`prints.mjs`, `src/prints.js`, `src/printShop.js`, `src/printList.js`; pictures coming in `out/bvs`, jobs `out/bvjobs.mjs`) and the made-up names Brasswick (denim) and Tavrio (sports) (`name-wear.sh`).
Still open on clothes: shoe pictures (`out/shn`), accessory close-ups (`out/xs3`), glasses arms just lowered onto the ear (not seen yet), men's `straight_jeans` / `bootcut_jeans` / `belted_shorts` on Very heavy (cloth crosses itself, `u=sm(1.06,1.85,...)` in clothFit.js), thumbs (`sim-thumbs.mjs`), then every body type again.
**His car**: being baked again without doubled paint (`out/sup.log`), then look, catalog, tiny, doors, Drive comparison.
**Five helpers at work** (their files are uncommitted: leave them): vehicles/break-ins, one-circle loading, hair, mod shop, Gotham fights.
**Nothing from tonight is on his phone.** He was asked, not answered: send this part first, mod shop and Gotham as a second update?


**Being worked on** (saved 2026-12-27, 11 PM UTC)
1. **Clothes and accessories** (his words: "Lets do clothes too ans add face accessorie. galsses, peircings, earrings, etc. Braclets, wtches, belts, etc for all cattegories. Allow all clothes to show up in any catergory"; and every piece fits every body: "Dont come back until that is an A+").
   - Done: 93 new real pieces in (`wear-picks.mjs`, `pack-wear.mjs more`), pickable in every category; drawn on 11 women's and 11 men's bodies, no body poking through; hoodie fixed; cap, swim cap and sport bra have no words or marks on them. 53 accessories built (`src/wearExtra.js`).
   - Left: look at the accessory pictures (`out/xs`, `out/xs2`; the arms of the glasses pass above the ears); a belt tucks the shirt in (`TUCKS`, not wired in `human.js`); plain leather patches on the jeans (`classic_jeans` has a duck and a name on it; the tan patch on `jeans` / `skinny_jeans` looks like bare skin at big sizes); biggest butt size: `classic_jeans` waistband tears, shirts flare; `winter_coat` looks like a robe, name it so; new shoes and hats to look at; clothes cards (`sim-thumbs.mjs`) for new pieces and slots; credits; `test-sim-look.mjs`.
2. **His first car as a McLaren 720S look-alike** ("remake mine to look like McLaren"; own name and badge; 212 mph): baked and right but for a small grainy patch on the hood beside the vent. Then catalog, tiny version, doors, pictures to Drive.
3. **Mod shop: everything GTA 6 has that ours lacks** ("ad nything gta 6 allows that we dont have"): the list is in REQUESTS.md. Not started.
4. **Gotham fights** (only the way they fight, no warehouse, no scene: "I said have them fight like that"; "look up how the rest of the batfamily fight and put it on each one too"): each one's style is looked up and listed at the end of REQUESTS.md. Not started.
5. Helpers at work: hair, women and men, all races; getting in and out of vehicles and breaking in, no teleporting; the one 44 m circle, nothing inside loaded on the street, no loading screens.
6. A dice beside First name and one beside Last name in Create a Sim: built, to be checked in the game.

**Built, still to be checked in the game**
5. Real top speeds on every car.
6. The Car app on the phone, $25 to have a car delivered (the top Car button is gone).
7. "Make a Sim from another Sim" made simple: look at its pictures.

**Waiting on him**
8. BMW M3 Competition sedan as a second car in his garage: needs the model file in Drive › Claude code.
9. Do the 31 older made-up street cars stay or go?
10. Car radio and street sounds stay off until he has heard samples and says yes.

**Then**
11. Run every check again, and the lag test (60 fps, picture quality never lowered).
12. Publish the update when it all passes (he said yes to that), check it is live, copy it to GitHub, tell him to close and reopen the app.

Done and passed, not on his phone yet: other characters get only the basics, sliders move only their own part, Create a Sim stands still.
The full record and his rules: PROGRESS.md in this folder.

**How to report (his words, 2026-12-27):** "if you heed to fix it fix it dont come to until everything is workedo oyt already". Fix it to A+ first, then tell him.

## Saved 2026-12-27, late (in the middle of the clothes)
- Shoes: they were fitted like cloth and the soles got crushed (toes came through). `HumanMesh.shoe()` + `stiff` in `human.js fitG` now keep them stiff and lift the person by the sole. Pictures to look at: `node out/shjobs.mjs` then `human-shot.mjs out/shj.json out/shn`.
- Belts: a shirt is tucked under the belt (`hideG`, `tk`). `@tank`/`@bra` lie across the chest (`cups`, `bridge`). Close-ups of accessories: `ONLY= SEX= node out/xjobs2.mjs` then `out/xj3.json` to `out/xs3`.
- Marks and names painted off jeans, skinny_jeans, classic_jeans, tennis_shoes, running_shoes (originals `out/texbak`).
- His car: `undouble` in `real.py` now also drops the smaller of two sheets that weave through each other (the hood's grain); baking again.
- Helpers working: vehicle animations, one-circle loading, hair, mod shop (`out/mods/NOTES.md`), Gotham fights (`out/goth/NOTES.md`).

## Where the work stands (saved 2026-12-27, 11:50 PM)
- **His car**: baked right (`out/vehicles/h_supercar_*.png`); catalog done; `bake-tiny.mjs vehicles h_supercar` and `gen-doors.mjs` in line (`out/carfin.log`). Then: new comparison picture to Drive, chart.
- **Glow + smooth drag**: built (`src/touchBody.js`, `simStudio.js` pulling / light / touchOn); check in line: `test-touch.mjs` on `out/fam` (log `out/touch.log`, pictures `out/touch`). Not looked at yet.
- **Blessed Visionary shirts**: on people and right; ink mixing fixed (thin lines were washing out on white), new pictures on several bodies + the fixed shoes in `out/mix`. Then cards (`sim-thumbs.mjs bv_…`).
- **Shoes**: names read right on both feet (`src/wearWords.js`), shoes cut on the other sex keep their true shape (`shoe-true.mjs`, run again after any shoe file is remade; old files `out/shoebak`).
- **Our own clothes**: the maker works. Still to write: every piece in `CLOTHES.md` into `tailor-list.mjs` (bases seen in `out/tlv`), read `r`/`m` (shine, metal) from wear.json in `human.js garment()`, add to WEAR in `simLook.js`, cards, then all 11 bodies.
- **Underwear, sleep, slippers, sets**: underwear and bras are cut from the skin (`clothMaterial` / `CUT` in `human.js`), so new shapes go there (they fit every body); a "sets" tab puts a matching bra and bottom on in one tap. Adults only.
- Helpers still working: vehicles/break-in, one circle + driving at speed (pieces must be ready sooner at top speed), hair, mod shop, Gotham fights.

## Checklist (his order, 2026-12-28)
CHECKLIST.md is his plain list; the same text is the Google Doc "Empire City checklist" in Drive > Claude code. Update BOTH whenever he asks for something or a thing is finished (Drive has no edit: upload the new one, then trash the old one). CHECKLIST-older.md (a helper is writing it) = the old asks with their true status, to be added to both.
Opening the game: shown only once everything in the circle is at full (helper B has it).
Ask him, when the vehicle moves are finished (helper A's extras, all in 416380c5; keep or undo): hands on the wheel seen while driving; camera no longer snaps behind the car; getting out while moving brakes first; the hot-wire dials happen sitting in the car; a smashed window stays gone; street cars have a plain cabin; new door and glass sounds; parked bike leans smoothly; getting in/out takes a couple of seconds.
Made-up street cars STAY (his answer 2026-12-28). M3: he was given the link to the 3D model; waiting for the GLB in Drive.
M3 (newest): he does NOT download anything; a helper builds our own look-alike from photos (out/m3/NOTES.md). CHECKLIST.md now holds the older asks too.

## Saved 2026-12-28 (clothes, where to start)
- About 85 tailored pieces (`t_…`, tailor-list.mjs) are cut; NOT yet fitted on all bodies or seen on real people. A six-body measuring run was started (`fit-draw.mjs`, ONLY='^t_').
- Bra gaps: `bridge()` in src/human.js changed so the cloth never lies under the skin. NOT looked at yet: pictures come from out/u3.json + out/u4.json into out/uv (log out/uv.log).
- 21 more free pieces packed (wear-picks.mjs, last lines): sandals, flats, boots, jumpsuit, coveralls, gowns, bikini. Still to do: names in WEAR (simLook.js), credits, thumbs; short_bodysuit has a crest to paint off; draped_gown_*, ruffle_blouse, retro_shorts, monk_strap_shoes_f show skin through; wedge/heeled boots need the foot posed. Old list: out/wear.prev.json.
- Small faults left: t_corset* bust specks (fat .004), re-run t_camel_coat, t_leather_coat, t_sequin_gown; t_dinner_jacket specks and hem; t_tuxedo grain; robe hem corner mark; tights drawn on a hand.
- Then: slippers and the rest of CLOTHES.md, all 11 bodies both sexes, cards, credits.
- Drive checklist is Doc 18xDvkGl_OZdj0iYlTyN3NJYZvO93oM5b8N-Fb3OGsi8 (older one trashed).
- Later the same night: fifth lot cut (24 pieces: slippers, slides, moccasins, blazer, military coat, onesie, pinafore, slit gown...), previews in out/tlv look clean; the 20 packed pieces are named in simLook.js and credited (short_bodysuit is used only as t_unitard). Still to make: shoulder coat, cape, trouser suit, tie bikini, logo-band underwear, platform sandals/boots, strappy heels, two-tone oxfords, chunky sneakers, backwards cap, lanyard, nose plaster, ear stretchers, thigh strap.
- 04:18 UTC: out/order.sh holds the line in my order (files in out/line-hold; it puts them back if it ends). Circle has no off switch: insides + area-mem must pass or the release waits.
- **04:21 UTC, owner: "no if something cant be fixed put it to the side. the update still happens".** Anything that fails and can't be fixed by the freeze is set aside (switch off, or its old version put back) and the rest goes out. A failed piece no longer stops the update. Every piece needs a tested way out by 06:15 UTC, the circle first.
- **04:25 UTC, owner (replaces the 04:21 line): "no switches. I take it back, make it get fixed. the update needs to happen, no other way".** No new off switches, nothing set aside: whatever fails gets fixed, and the update goes out. Never publish one that does not open and play: keep fixing until it does. Say plainly what is not proven. (carSwitch.js is older and hides the later car app / mod shop work, not one of 1-4: it stays.)
- **04:30 UTC, owner: "you know exactly what i want. make it haoppen. i only approved one thing to get put in update withou being looked at thats it".** ONLY the club's new parts go out unseen. Everything else in the build (Gotham fighting, new clothes and heels, first car and driving, every vehicle way in and out, the three tabs, Create a Sim, loading, office, memory) must be run AND looked at, and fixed, before the publish. The time (2 AM ET) gives way, not the check. Keep messages to him very short.

- (05:27 UTC) Release needs the FULL build (`node build.mjs`): the first car's files (h_supercar*.glb) are newer than every test build. After building, check that index.html names them. server/routes/city.js has a small fix (files left open by stopped downloads); it goes live with the next server restart after the push, nothing depends on it.
- (06:07) Shared people commit at the freeze: src/human.js, src/nearPics.js, src/simTex.js, src/clothFit.js, src/neatBrow.js together, after clothes numbers and the loading helper's tests pass.
- **~09:55 UTC, owner on loading: everything IN THE CIRCLE must be ready when the game opens (corrected himself: "everything in the circle i mean, not whole game"), not only his body.** The full opening test has to pass on the newest build before the publish. Then: "lets hurry it up".

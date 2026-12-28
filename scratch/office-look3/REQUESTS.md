# Empire City: everything the owner has asked for (ledger)

Written 2026-12-18 by reading PROGRESS.md (every "His ask", "Owner ask/asks/additions", "Sims pack comparison", "Next", "Plan"
and "Open questions" section), the git log of `game/empire-city-rebuild`, and the code in `src/`. A line is **DONE** only where
the code was checked (file and identifier named). **PARTLY** says what exists and what is missing. **NOT STARTED** means no code
for it was found (often only a plan in PROGRESS.md). Dates are 2026-12-17 unless said otherwise. Nothing here is published to his
phone yet: the branch is not pushed or published (PROGRESS "Where the work is").

Status format: `[DONE]`, `[PARTLY]`, `[NOT STARTED]`.

---

## 2026-12-23, playing the pre-debut version (newest first, do these before new places)
- [ ] "Teleportaion should not be a thing. If i click on a place on the map it should set a waypoint and tell me how to get there via the mini map like gta 6"
- [ ] "i dont see amini map"
- [ ] "lets size the things onscreen back up… on mine they are really small now"
- [ ] "i want to be able to control all functions of car, including start stop etc"
- [ ] "what buttons for driving i never asked for buttons": the block of car buttons is gone; a click on the car opens it all on the pie menu
- [ ] "wasd is how i want to drive and walk as well as click to go like sims" (the arrows show only on a touch screen with no keyboard, and go at the first key)
- [ ] "mini map at bottom left move houshold characters to the right side of mini map"
- [ ] "my car still breaks when i get in it"
- [ ] "The motor cycle is saying im hitting it but im feet away" (hit box)
- [ ] "if i hit motorcycle they should fll off and npc vehicals should take damage too"
- [~] ON HOLD (owner, 2026-12-23: "actually dont worry abuout mod shops noe"): mod shops, several around the map. Five buildings are modelled (`tools/city/modshop.py`, ms_brick / neon / dock / deco / goth in assets/models/fronts), not in the game or its catalogue. Repairs stay on the car's own menu.
- [ ] "after bike went im stoll hitting something there inveisble"
- [ ] "if i reverse i dont want my camera to turn around"
- [ ] "cars hit box are too bog too, look int aall hit boxes"
- [ ] "allow me tal walkwith wasd also"
- [ ] "there are places i can not walk to, im tryngto cross a street and i cat walk over the" (check found invisible blocked squares inside the Ring Road and others)
- [ ] "when i zoom out regular map it like it has to load or something cuz its baclack then it fills in. i need more fluid"
- [ ] "still a littl laggy lets see what wlse we can about lag, the most we can do about lag"
- [ ] "character wont com out of water at the beach"
- [ ] "my camera wont alow me to go to all of stephanie house"
- [ ] "I want to actullay see the experiment happen with setphanie not just talk about it" (the lab experiments, side.js: play them out, both of them at the bench)
- [ ] "i should be able to zoom out way more than i am currently" (while on the street)
- [ ] "i want the pie menu to be the only interaction menu that comes up, i dont like the other one, but everything on the other one should be accessible through the pie menu"
- [ ] (in cutaway; "full wall drop is good") "all the walls do not drop. i cant remember exactly how sims does it but i know its not like this"
- [ ] "lets have the pending thing to be done go up instaed of to the side like sims and give it soemthing aound it like sism"
- [ ] "when im in car i need a low camera so i can see ahead"
- [ ] "if im in the car my camera should never switch to arial view when imc lose to wall"
- Order after that: Latveria, Gotham, Savage Land last; then nitpicks; then people. "Do not rush at all."

## Standing rules (apply to every piece; not tasks)

1. **Highest quality, no rushing.** "The most detail, the most depth, attention to detail at the max for everything. Take your
   time, do not rush." "Highest quality on everything." Each piece is built, checked in pictures, tested, committed before the next.
2. **No blocks and no cylinders at all.** Nothing may read as a box or tube stand-in: people, furniture, buildings, props, cars,
   trees. Real CC0 models or properly modelled geometry with bevels and photo materials, and audit what's already there.
   *Currently broken in code:* (the traffic is now Blender models, 2026-12-18) the crowd is
   simple instanced bodies (`people.js` `class Crowd`, `crowdGeos`), and **Mr. Burrus and Dion are still the simple jointed
   figures** (`main.js` `player=makeFigure(...)`, `figs.dion=makeFigure(...)`).
3. **Today's A.R.A. render is the floor:** nothing in the game lower in detail than `tools/characters/build_ara_v2.py` + `ara_hq/`.
4. **Runs on his tablet, GTA style:** full detail near him, cheap stand-ins far away, load ahead / unload behind.
5. **Downloads allowed:** free / CC0 packs (Poly Haven, ambientCG, Kenney, KayKit, Quaternius); licences kept; big files in
   `assets/` (gitignored), fetched by scripts, never committed.
6. **Show him as you go:** after each finished piece, small pictures to Drive › "Claude code" (folder id
   1vN71Tp5SmrnQPScRdKghmFptBGnZTyeP), named "Empire City – <piece> – <what>.png"; don't wait for him.
7. **Never full-quality renders on this 8 GB machine:** `?q=low`, small window, memory watchdog (`lib.mjs` crash guards).
8. **Privacy:** photos of real people stay in `/home/runner/workspace/private-photos/`, never committed.
9. **Don't push to GitHub or publish the city without asking him.** Publishing = his phone sees it.
10. **Our own designs only:** no GTA / Sims / DC / Elden Ring / brand assets, names or logos copied or renamed; invented names.
11. **Declined (told him):** teen pregnancy, explicit content (Wicked Whims), renamed copies of brand / Sims CC models.
12. **Seasons, weather and holidays follow real life** (Eastern time), plus our own made-up holidays.
13. **He never kneels or bows** (to Doom or anyone).
14. **Adults only for romance / intimacy; jiggle physics adults only.**

---

## 0. How everything works: Sims 4 is the floor (owner, 2026-12-21)

His words: "i need more to the pie menus and animations and how things are done. also every item should have a pie menu function. ...
When you grocery shop the items go to your fridge. You should only be able to cook with the items you have. Making a meal i should
actually see characters getting what they need to cook, pans etc, doing the animations like prepping depending on the food and putting
food, cooking it and actually putting it on a plate. Depending on what you click in pie menu like make something for yourself or cook a
meal, i should be able to choose how big a meal, 2 serving, 4 serving, eight serving, then what doesnt get ate i can put in the fridge
and i should actually see him put it in the fridge. Also just like sims make them autonomous switchable in game setting, make requests
stackable so they dont cancel what they do to go do another thing. This is supposed to be a better version of sims 4 so the floor is
how sims 4 actually functions."

- [NOT STARTED] **Every item has a pie menu** (today only beds, toilets, showers, sinks, fridges, stoves, TVs, couches, computers do).
- [DONE for him, 2026-12-21] **Request queue** (`src/doing.js`): what he taps stacks up and runs in order, icons bottom left, a tap
  cancels just that one; an open-ended action (TV, games, sitting, a nap) runs until stopped or until something waits behind it, then
  wraps up properly (gets up, TV off). A ground tap joins the queue as "Go here". NOT YET: household members' own queues (they still
  run the older household routine), a pause/stop-all button. `node test-doing.mjs`, `test-tv.mjs`.
- [NOT STARTED] **Groceries**: bought food goes in that home's fridge; recipes only cook from what is there.
- [NOT STARTED] **Cooking you can see**: fetch the food and the pan, prep by dish (chop, mix...), cook on the stove or in the oven, plate it.
- [NOT STARTED] **Servings**: something for yourself, or a meal for 2, 4 or 8; others come and take a plate.
- [NOT STARTED] **Leftovers**: put away in the fridge (seen doing it), eaten later, they spoil; dirty dishes get washed.
- [NOT STARTED] **Autonomy switch** in the game settings: off / household acts on its own / his own character too.
- [DONE, 2026-12-21] **Household bar** (`src/householdBar.js`; NOT YET: each member keeping their own queue after a switch) ("all members should be at the bottom just like sims, and i can switch between them when clicked. It
  should just switch the camera to that person not take me to a black screen, they are in the same house. The only reason that should
  happen is if they are in different places away from the house"): portraits with mood along the bottom, a tap glides the camera to
  them and he is playing them, each keeps their own queue; the loading screen only when that person is in another place.
- [NOT STARTED] **Everything at that depth** ("the cooking and kitchen example was just an example. Basically everything done in game needs
  that level of depth"): every action is real steps with the real things in hand, at the real spot, and lasts as long as it should.
- [DONE, 2026-12-21] **TV and games** (`src/tv.js`: six channels + a racing game drawn live on the glass; he finds the couch facing the
  TV, sits on a real seat, watches or games until stopped; channel changes are instant; checked in the penthouse, `test-tv.mjs`): "the tv should actually turn on if i watch tv and my character should actually sit on couch to watch.
  right now he sits in the middle of the room on the coffee table. They need to be able to actually locate the couch and sit and watch
  or play games until i tell them to stop. tv should turn on and have channels".
- The neighbours, Dion's house, the penthouse and every place get the same objects and menus.

---

## 0b. No house is a box with one open space inside (owner, 2026-12-22)

"no house should be a box and open space inside, same for the lab." Every home he can enter (his house, Dion's, the suburb
houses, Wayne Manor, S.T.E.P.H.A.N.I.E.'s mansion, the estates, Dion's and Jackie's mansions) and her lab under the mansion
have real rooms: interior walls, doorways and doors, each room with its own purpose and furniture. Modern homes keep an open-plan
living core (kitchen, living, dining flowing together, big glass) — "these are modern day homes with more open designs but… not a
box with just open space": bedrooms, baths, office, laundry, closets, pantry, garage and stairs are walled rooms with doors. [STANDING RULE] Applies to
every new building; the existing ones are audited and fixed one by one.

## 0c. Empire Hills on real hills, with houses on the hillside (owner, 2026-12-22)

"Lets add some houses on a hillside too." Besides the flat-pad estates, some homes stand on the slope itself: stepped
foundations, a walk-out lower floor on the downhill side, decks out over the drop, drives climbing to the garage. Only some homes, not all ("not all homes just some"); one of them is Jackie's mansion (2026-12-22). [IN PROGRESS]
Also (same day): "check all walls too, I see characters walking through them" — every wall blocks every mover. [TO DO]

## 0c2. Jackie's house, from his memory (owner, 2026-12-22) [ROOMS DONE 2026-12-23; THE HILL AND THE VIEW TO DO NOW; the people wait]

**The view (owner, 2026-12-23) [TO DO NOW]:** "when I said hillside, the house is supposed to be on the hill and have a great view of the distance and see
the city in the distance, mountains and all." Found: the lot is only 8.6 m up, the decks and pool look west (away from the city, which is south-east), and the
mountains (worldPlan RIDGES) are only on the map. Then (same day): "make the hill top like part of the mountains". Then: "im not feeling the giant mountain infront" → low foothills near, peaks only in the distance. Then, FINAL: "right there should be open and give it more of a hollywood rich beverly hills vibe. This is empire hills not the actual mountains" → no rock, no snow, no peaks: open rolling hills, palms, estates. Wanted: well up on a real hillside, decks and pool looking over the drop to the city, mountains on the horizon.

He described the layout (no photo). Modern, "not a box, give it some shape", one of the hillside houses with a pool and a view.
- Finishes: birch floors, light tan; theme black, red and grey; a modern front door.
- Ground floor, open plan. Entering: on the LEFT a bathroom (+ another small room). To the RIGHT the living room: three large
  windows to the outside, couch, coffee table, a big TV hung on a wall that juts out. STRAIGHT BACK open space, then the
  kitchen running along the back from about the front door to the right side of the house. On the LEFT: dining table and chairs.
  Stairs by the jutting TV wall: up, turn, up again. A door from near the front door / start of the kitchen out to the lower
  deck / balcony.
- Upstairs: a large hallway; her bedroom is the biggest, on the RIGHT above the living room, with a door to the upper balcony.
- Two balconies (upper and lower deck), a pool, the view. [TO DO, after the estate roads]
- Her household (same day): Jackie, her husband Jaquan and their baby girl live there. [TO DO]
- [DONE] The office on the middle floor of Jackie's house is **Jackie's** office, not Jaquan's (owner, 2026-12-23).
- His 2 reference pictures (same day; kept in private-photos/, never committed: jackie-house-living.png, jackie-house-kitchen.png):
  - Living room: a full wall of floor-to-ceiling glass in thin dark-grey frames (three big panes), looking onto a patio of grey pavers,
    white square planters with clipped shrubs, a rock waterfall, a lawn and the road beyond. Light grey walls, light birch floor.
    A red tufted mid-century sofa (black side panels, splayed dark legs) facing in from the glass, a red armchair, a big
    dark-grey rug with a lighter border, a low black coffee table, a black-and-red console cabinet.
  - Kitchen: a long run of matte black cabinets with steel bar handles and a black counter, a black sink, a red coffee maker,
    a feature wall of pale grey long-brick tile with two wide horizontal windows over the counter; tall glass doors at the side;
    a black-and-white organic-pattern rug on the birch floor.
  - Jackie's look (the woman in the kitchen picture): long wavy red hair with darker roots, curvy full figure, a sleeve
    tattoo on her right arm, black cropped tee, black leggings, black boots, red bag, gold necklace. Use as her reference.
  - He confirmed (2026-12-22): that is Jackie; the hairstyle changes, the right-arm sleeve tattoo and her curvy figure stay. Don't
    rebuild her yet: people come later, the foundation (places, homes, systems) first. He has a clearer picture for when we do.

## 0g. His car hits something invisible (owner, 2026-12-22)

"as I start to drive it's like I hit an invisible something and my car gets damaged and I can't drive forward." Find what it hits, fix it.
- [FIXED 2026-12-22] Cause: his car was parked in Flagler Street's only driving lane (the first home spot, 68,-52.5, is in the lane, and
  parking took the first free spot, lanes included). Traffic went round it; the moment he moved off, his car stopped counting as an
  obstacle and the 12 m bus mid-pass swung back into his lane right in front of him: he hit its back over and over. Now: a car that has
  started passing finishes the pass (traffic.js goRound), his car is brought to and left at a kerb spot when there is one (traffic.js
  kerbSpot / inLane, drive.js summon + getOut "Pulled in to the kerb"), and a car of his already sitting in a lane is moved to the kerb
  while he's away from it (drive.tidy). Dropped off ("when they drop my car off put it in a parking spot not the middle of the street"):
  the nearest kerb spot within 60 m, he walks to it; never a driving lane. `node test-car-pullaway.mjs`.

## 0f. The world layout (owner, 2026-12-22; plan in `src/worldPlan.js`, pictures in Drive "World plan v3")

"I don't want it to be a straight road to the right… Latveria can not be next to the wealthy part… that river is too straight…
I need realism… give it some abstract architecture"; "the chapel space is way too big"; "there should be things there not just woods";
"the Empire Hills homes that have the hill view [should] see the city in the distance from the balconies"; "the airport is kind of far";
"I don't like how it's only one road"; "I do like the idea of Lakeside"; "Wayne Manor should be in Gotham". He likes the concept and placement.
- [AGREED] Winding river round the foot of the hills, between downtown and the suburbs, into Empire Bay.
- [AGREED] Empire Hills north-west in the hills (S.T.E.P.H.A.N.I.E.'s mansion, Dion's estate, Jackie's hillside home, country club),
  homes facing the skyline (a distant skyline is drawn there); the chapel one small hilltop lot; Latveria beyond the northern range
  with a border checkpoint; Wayne Manor and the Batcave on the wooded hills above Gotham, across Empire Bay.
- [AGREED] Between them: Empire University, Riverfront Park and Empire Stadium, Westgate (mall, auto row, truck stop), foothill farms and
  winery, the airport right across the river from downtown (Airport Bridge to the terminal), the Airport Business Park beside it; Lakeside round Lake Serene; Midtown and the hospital; Eastside;
  the industrial district and port; Fort Empire; Empire Beach; the Savage Land out to sea.
- [AGREED] A road network, never one road: the Empire Beltway loop, Riverside Drive, Canyon Road, College Avenue, Old Mill Road, Midtown
  Avenue, Airport Road, Shore Road, the Bay Bridge and Bay Tunnel, Wayne Estate Road; the Empire Metro rail line with stations.

## 0e. Taxi / Uber rides and a GTA 6-style minimap (owner, 2026-12-22)

"you should be able to take a taxi or uber places. also add a mini map gta 6 style"
- [NOT STARTED] **Rides:** hail a taxi on the street (one of the traffic taxis pulls over), or order an Uber-style ride on the phone
  (a car comes to him, he sees it on the map); he gets in, picks a place, rides there in real traffic (skip ahead if he wants), pays a
  fare from his game money, gets out at the kerb. Works to other areas too (loading screen like goArea).
- [NOT STARTED] **Minimap, GTA 6 style:** a round map in the bottom-left corner that turns with the camera; real roads drawn from the
  road network (name on hover / the street he's on), his arrow in the middle, blips for places, shops, homes, personas and his car,
  the route line to a waypoint, north marker, zooms out while driving; tap it to open the full map. No API cost: drawn from the game's
  own data.

## 0d. Dion's mansion and swimming (owner, 2026-12-22)

"Dion's house should be huge and has a swimming pool surrounding the home. Add swimming to the game." Dion's mansion (Empire
Hills, level estate) is huge, with a pool that wraps around the house. Swimming is a real activity: get in by the steps or a
dive, swim laps / tread / float with their own animations, wet look after, get out; every pool and the beach. [TO DO]
Same day: "4 levels huge, outdoor basketball court top floor. make a 3 person bed because he has 2 wives. they also have a
robot butler, Stephanie is a manufacturer and sells them." Dion's mansion: 4 levels, a rooftop basketball court on the top
level, a three-person bed in the main bedroom (Dion and his two wives), a robot butler who lives there and serves the household.
S.T.E.P.H.A.N.I.E. manufactures and sells the robot butlers: her lab's robotics bay is where they are made. [DONE 2026-12-22, not published;
the robots' own models wait for the hold to lift]

## 1. Characters and bodies

- [IN PROGRESS] **EVERYONE in the game, personas and NPCs, has a real body at the level of the last A.R.A. Blender render** (owner,
  2026-12-18, repeated: "everyone in the game, personas and NPCs, is supposed to have a real body, the same level of detail as the
  last A.R.A. render in Blender"; first asked 2026-12-17: "the level of depth we went into for ara i want for all people in the
  world, may take longer but it will be worth it. as far as looks just randomize for the npcs and people we dont have pics for").
  Reference: Drive › Claude code › `ARA_blender_front/face/side/back/hands/feet.png`. Not met yet: every `makeFigure(` call is still a
  simple figure (Mr. Burrus, Dion, Batman x3, office personas without a photo body, S.C.O.U.T. and P.U.L.S.E., places' people, the
  suspect, the knocked-down / talking stand-ins) and the whole street crowd (`people.js` `Crowd`); the 14 photo bodies are the older
  level. Order: A.T.L.A.S. (first through the reusable pipeline), Mr. Burrus, the other personas, Dion and family, Batman / Doom, then
  the randomized NPC generator with far copies for the crowd.
- **A.R.A.'s ONLY reference photo** (owner, 2026-12-18: "that is the correct photo going forward"): Drive › Claude code ›
  SIDE VIEW, added by him 2026-12-18 ("make it based off that cuz i dont like any of these renders"): Drive `ara side view.jpg` (id
  `1haS6RTTYCFWPLSmJJo8rEEcVWocmBEBL`), saved as `private-photos/ara-side.jpg`; her side outline is measured from it. FRONT:
  `grok_1797270324548.jpg` (id `1YY3x0E3u1rhJeBJ-XZEp53sFzR8D1ZdF`), saved as `private-photos/ara.jpg` (the Dec 11 one is
  `ara-old-dec11.jpg`: don't use it). Tall black patent platform heels. His edits on top of the photo are in `fixes` in
  `tools/characters/people/ara.json`: shoulders, chest, skirt, shirt, thighs, calves, face, and a much fuller backside.
- [DONE] **J.A.R.V.I.S. has no body**: he is the clickable AI button (`bJarvis`) and the phone (owner, repeated 2026-12-18). Never build one.
- **Written looks for everyone he sent photos of**: Drive note "Persona Look References.md" (id `1pCCp7Zp7Sk1BqfLxs_j1zmbJaXZZJCxe`):
  H.A.V.E.N., A.R.A., S.E.L.E.N.E., Jackie, S.T.E.P.H.A.N.I.E., A.I.S.H.A., residents 1-4, Elisa, the two clones, the lab staff. Later
  canon in PROGRESS wins where they differ. Hand him one labelled full-body picture per person. Characters that belong to a
  film, comic or game (Batman, Doom, Spock, H.A.V.E.N.'s "Dr. Ziegler" reference) get our own original design, not a copy.
- **The photos he sent J.A.R.V.I.S. on Dec 11 are found** (2026-12-18): left panel of the `<id>-side-by-side.png` pictures in Drive folder
  `1Qe9CzPpYeXVrQL4k8eokFIgZklPLCsBC` (A.R.A., S.E.L.E.N.E., S.T.E.P.H.A.N.I.E., A.I.S.H.A., H.A.V.E.N., Jackie = muse1, residents 1-4),
  cropped to `private-photos/<name>.jpg` (never committed). Don't ask him for them again. The same pictures show the old models next
  to the photos: grim faces, broken hands, torn clothes, wrong skin tones. Every one of them gets rebuilt. No photo: R.O.G.U.E. (described below),
  T.A.L.O.N., S.C.O.U.T., P.U.L.S.E. and the rest (looks are ours to make up). Brand logos in the photos are left off.
- [DONE 2026-12-18, not published] **Fixes from the Dec 18 city pictures** (his words: "Loooking good, only things i se is minor, the food stand and
  stufio front and probably the elvetor at the front of the office look weird they are still the old blocky designs with no detail.
  Trees go thouh some building. and make sure the eheels of the cars actually move when car is driving. and i think that tan stuff
  is sand, lets add some more detail their"): food stand, The Studio front, office front elevator, trees clear of buildings,
  car wheels turning (and steering) while driving, detailed sand.
- [NOT STARTED] **H.A.V.E.N. keeps her name** (his own, 2026-12-18; the picture was based on a game character, the rest he generated).
  Her body is our own design: `tools/characters/people/haven.json`.
- [NOT STARTED] **R.O.G.U.E. is a goth girl** (owner, 2026-12-18: "kinda goth girl", baggy alt-streetwear vibe; no photo). Our own
  original face, not a real person's: `tools/characters/people/rogue.json`.
- **Dion has no photo; his description is the spec**: heavyset, long hair up in a bun, skin a little darker than S.T.E.P.H.A.N.I.E.'s
  (`tools/characters/people/dion.json`). Don't ask for a picture.
- [NOT STARTED] **A.T.L.A.S. from his photo** (Drive › Claude code › `atlas.jpg`, 2026-12-18; private copy in `private-photos/`): deep
  brown skin, long black waves with a middle part, tortoiseshell glasses, warm smile, fitted black long-sleeve dress with a white
  pointed collar and white cuffs, sheer black knee socks, black strappy heels.
- [PARTLY] "Characters like today's A.R.A. render, for everyone we have pictures for, plus Dr. Doom and Batman." The A.R.A. Blender
  pipeline exists (`tools/characters/build_ara_v2.py`, `ara_hq/`) and A.R.A. was rebuilt in game (merged worker 470/474). The photo
  specs in `tools/characters/characters.json` cover 14 people (haven, ara, selene, muse1, stephanie, aisha, resident1-4, elisa,
  dina, deandre, dino) on the older photo-built rig; they have not been rebuilt to A.R.A.'s new level. **No spec for Dr. Doom or
  Batman.** 4 test-sims checks for A.R.A.'s new outfit still failed after the merge.
- [NOT STARTED] **His own character from his 2 photos, with his outfits.** The photos are in Drive › Claude code (`me.png`, `me.jpg`, Dec 17); no spec, and he is still
  the simple figure (`main.js` `player=makeFigure`).
- [NOT STARTED] **Dion on a real body** (named in the "audit what's already there" rule: "him and Dion are still the simple
  figures"). `figs.dion=makeFigure(...)` in `main.js`.
- [PARTLY] **A.R.A.-level depth for every person; randomize looks for people without photos.** Create-A-SIM bodies exist
  (`simSpec.js`, `simBody.js` `SimBody`, `simShape.js`) and household members without photos get one (`main.js` `figFor`). The
  parametric Blender generator (seed → sex, age, build, skin, face, hair, clothes by class/job, LOD chain hero/near/crowd) does not
  exist, and the street crowd is still simple instanced figures (`people.js` `Crowd`).
- [DONE] Character level of detail / streaming: full-detail copy near, light copy beyond (`rigged.js` `LOD_NEAR`, `LOD_FAR_HIDE`,
  `CHAR_PREFETCH`; `stream.js`).
- [PARTLY] Skin under clothes fix (worker 475): merged (`tools/characters/retaper.js`), but built characters still have the old
  inset until retaper is run in Blender (PROGRESS "Open items").
- [NOT STARTED] **Jiggle physics** (spring bones on adult rigs: chest, hips/glutes, belly, thighs, plus hair, ponytails, capes,
  coats, earrings, loose clothes; scaled by body type and clothing; adults only, never kids or teens). No spring-bone code found.

## 2. Households, family, aging, life stages

- [DONE] Households button replaces "Play as …": lists households, play as any member (`sim.js` `HOUSEHOLD_NAMES`,
  `HOUSEHOLD_ORDER`; `simui.js`; `test-households.mjs`).
- [DONE] Households panel shows portrait cards of every member, like The Sims (`main.js` studio-headshot portraits near line 156;
  `out/households-panel.png`).
- [DONE] Create characters (`sim.js` `createCharacter`, `simCreator.js` Create-A-Empire SIM, `test-sims.mjs`).
- [PARTLY] **Create-A-Sim: every part of the body has sliders** (owner, 2026-12-18: "Every part of the body should have sliders and
  customizabiliy"; "why are there no sliders for the face ?": the 15 face sliders sit under five rows of portraits). Today 19 body + 15
  face. To add: traps, shoulder caps, back, ribcage, bust height / spacing, love handles, glute height / width, inner thigh, knees,
  ankles, elbows, wrists, fingers, foot width, torso length; brows, eye shape / tilt / height / depth, nose bridge / tip / nostrils,
  mouth width / height / corners, upper and lower lip, cheekbones, jaw angle, chin width, ears; hair length and volume. Grouped by
  body part, sliders visible first (portraits one sideways row; `cards strip` class is in, its CSS is not). No bust / hip / glute sliders on child bodies.
- [DONE] Family tree shows only the family of the character being played (`sim.js` `familyOf`, used in `simui.js`).
- [DONE] He is 25, a young adult; automatic aging OFF; aging up only by birthday cake (buy / bake, light candles, blow out)
  (`cake.js`, `sim.js` `ageUp`, `test-cake.mjs`).
- [DONE] Ages: teen 13-19, young adult from 20; romance by age 18+ (`sim.js` `ageOf`, `canRomance`).
- [DONE] DeAndre is a young adult with girlfriend Kiara and baby girl Amara (names good for now, he said 2026-12-18) as a household (`sim.js` lines
  59-61, `apt_deandre`). Their apartment as a place: see Homes.
- [DONE] Dion's household canon: Dion married to Elisa and Dina, Dino; "Alicia" = Elisa (he confirmed 2026-12-18; the spelling is **Elisa**)
  (`sim.js` `CANON`).
- [DATA DONE 2026-12-22, `src/families.js`] Family name **Lyman** for Dion, Dina, Elisa, Dino, DeAndre, Stephanie, Koby.
- [DONE] Dion has **two wives**, Elisa and Dina, both married to him and partners with each other (`sim.js` `CANON_BONDS`:
  dion-elisa married, dion-dina married, elisa-dina steady).
- [DATA DONE 2026-12-22] Stephanie is Elisa's daughter and Dion's stepdaughter; her dad **Marcus "Mook" Reynolds** (rival crew head), both
  she and Elisa hate him.
- [DATA DONE 2026-12-22, faces and home with the people stage] **Koby's household:** Koby (Dion's little brother, head of the drug crew), girlfriend **India** (brown skin, slim
  with a curvy lower body), son **Isaiah** (infant/toddler). Only "Koby's crew" exists as the street-loan lender (`sim.js` `shark`).
- [NOT STARTED] **Koby's crew:** Rashad "Shad" Bell, Malik "Moose" Grant, Darius "D-Roc" Lane, Terrence "T" Moore.
- [NOT STARTED] **Rival crew of 5:** Mook, Trey "T-Bone" Walker, Jamal "Slim" Hayes, Andre "Dre" Price, Lamont "Monty" Fields;
  territory, beefs, fights.
- [DATA DONE 2026-12-22, faces and home with the people stage] Kiara's **twin Kiana** and their mom **Denise Carter** (single, low income, low-income apartment).
- [NOT STARTED] Dina = stay-at-home mom; Elisa = luxury clothes designer (label, studio, runway); Dion famous, retired from the
  drug game, owns a **rap studio**.
- [NOT STARTED] DeAndre is a fairly well-known **streamer** (PC, cameras, ring light, mic; streams, followers grow, career =
  streamer). Kiara works in the **eco field** (confirm "eco" vs economics with him).
- [PARTLY] Pregnancy and birth: pregnancy, **trimesters like The Sims** (`sim.js` `TRI`), birth choice hospital ($250) or home
  birth with a midwife (`sim.js` `haveBaby(…, where)`, `test-birth.mjs`) DONE; "once Empire General is built, the couple goes there
  for a maternity scene" not done (no hospital building).
- [PARTLY] Growing Together / Parenthood: raising kids exists in the life sim (`lifeplay.js` raise options); infant → toddler →
  child milestones, potty training, character values, sibling rivalry, parenting choices not found.
- [NOT STARTED] Life & Death: death (old age, accidents, starvation), our own reaper, funerals, ghosts, wills and inheritance,
  grief, bucket lists (no death / reaper / funeral / ghost code).

## 3. Homes, interiors, build mode, real estate

- [DONE] **His home: no more suburbs; a penthouse in the city on one of the towers**, two floors, stairs, elevator to the street
  (`homePlans.js` `PENTHOUSE`, `interior.js` `buildInterior`, `furnish.js` `furnishPenthouse`, `test-penthouse.mjs`).
- [DONE] Penthouse real fixtures (37 Blender models, CC0) shipping in the build (`estateCatalog.js` ECAT entries, `furnish.js`).
- [DONE] Penthouse main level: big arches instead of doors; doors only on bedrooms and bathrooms (`homePlans.js` / `interior.js`
  arch openings; commit f0c84be).
- [DONE] Modern kitchen with upper cabinets (handleless walnut, stone counters, uppers to the ceiling, induction, built-in hood,
  island) (`tools/interiors/kitchen_modern.py`, `estateCatalog.js`, `furnish.js`).
- [DONE] Penthouse window rework from his notes (commit 705cd5e).
- [DONE] **Private garage** under the tower at street level, elevator up to the penthouse, whatever is parked there stays
  (`homePlans.js` `PENT_GARAGE`, `GARAGE_BAYS`, `GARAGE_ELEV`; `furnish.js` `furnishGarage`; `test-garage.mjs`), quality pass done.
- [PARTLY] Houses with garages have working ones; storing things other than the car in a garage waits on an inventory.
- [DONE] Door locks on his home and car (lock / unlock, leave and lock up, knock on someone else's locked door)
  (`locks.js`, `breakInRisk`, `test-locks.mjs`). [PARTLY] "Doors of every home can be locked": his own door and car only.
- [DONE] Sims-style walls button: Walls up / Cutaway / Walls down inside homes (`textures.js` `WALLCUT`, `main.js` walls button,
  `test-garage.mjs`).
- [DONE] Stairs walked tread by tread; interior doors swing on hinges (commit d749c9d, `interior.js`).
- [DONE 2026-12-22, not published] **Dion's mansion in Empire Hills** (`src/dionIn.js`).
- [NOT STARTED] **Jackie's mansion in Empire Hills** (owner, 2026-12-18: "Give her a mansion in Empire Hills"): modelled like the
  houses (no blocks), with real rooms and furniture, its own gate, drive and grounds.
- [NOT STARTED] **Apartments in the city**, including DeAndre's (he, Kiara, Amara). `apt_deandre` is only a household id in
  `sim.js`; no building, plan or interior.
- [NOT STARTED] **A.R.A.'s own city apartment**, detailed and furnished like the penthouse, with a city view.
- [NOT STARTED] **Koby's apartment in the city** (he asked about it 2026-12-23; it was not on this list): Koby, India and Isaiah. They exist as people and family data only, `sim.js` gives them no home.
- [PARTLY] **Every building has real interiors** (rooms, detail, several floors; "not big open boxes"). Interiors exist for the
  office (Empire Tower), the penthouse, the garage, his old house and Dion's house (`home.js`), Wayne Manor and the Batcave
  (`estates.js` `wayneInterior`, `places_a.js` `buildCave`), Stephanie's mansion and the lab (`estates2.js` `villaInterior`,
  `places_b.js` `buildLab`), the chapel (`estates2.js` `chapelInterior`), Castle Doom (`estates.js` `doomInterior`). The downtown
  towers, shops and The Studio have no walk-in interiors.
- [PARTLY] **No two houses alike, inside and out** (owner, 2026-12-18: "all houses should not look the same inside out").
  REBUILT IN BLENDER (owner, 2026-12-18: "they look like they are in a roblox game… rule number one is the highest quality of
  detail"): every design is now a real modelled house (`tools/homes/homekit.py` + `homes.py` → `assets/models/homes/<id>.glb` +
  `_lod.glb`): modelled barrel / shingle / standing-seam roofs with fascia, soffits, gutters and downspouts, rafter tails and knee
  braces, windows with casings, sills, sashes, muntins and curtains, panelled doors with hardware, turned balusters, columns,
  shutters, chimneys with caps, cornices with dentils, lap siding / board-and-batten / stucco / brick / fieldstone photo materials.
  In game (`homeModels.js`): one InstancedMesh per material per design, full model within 70 m, LOD beyond, per-lot colours through
  instance colours on the paint_* / tint_roof_* materials; yards, drives, fences and nav still per lot (`buildGlbHome`).
  Earlier procedural version (2026-12-18, `houses.js`, kept as the fallback for a design with no model): 9 designs (Miami modern, Spanish Revival villa, South Beach deco cottage,
  craftsman bungalow, mid-century ranch, Georgian colonial, modern farmhouse, Key West conch, Brickell townhouse) with framed windows,
  real doors, porches, garages, balconies, shutters, chimneys, clay tile / metal / shingle roofs; every lot draws its own colours,
  materials, mirror image, driveway, fence / wall / hedge and mailbox from its seed; no two neighbours share a design; 65 suburb lots.
  INSIDE NOT YET: stage 2 = a floor plan per design, finishes and furniture per house, enterable (built when he walks in).
- [DONE] **A gallery of homes, placed by him in build mode** (2026-12-18, `buildmode.js`, `test-build.mjs`: Build button in the
  Suburbs, lot outlines, tap a lot → gallery with a picture of every design → Place / New look / Bulldoze / Original, free, saved
  in `sim.s.lots`). Original wording (owner, 2026-12-18: "a gallery for homes I have you build but
  we don't place yet, then in build mode I can place or bulldoze lots"): Claude designs homes into a catalog (styles, floor plans,
  pictures) that sit unplaced; in build mode he taps a lot and places a design from the gallery, or bulldozes the lot to an empty
  one; saved with his game.
- [PARTLY] **Build mode** (lots only so far, 2026-12-18: place a home from the gallery, new look, bulldoze; `buildmode.js`. Still to do: Sims-style pick up / move / rotate / delete / sell, catalog with prices, swap pieces, grid snap,
  doorway checks, wall colour and floor swaps, undo/redo, saved per home, touch and PS5 controls).
- [NOT STARTED] **Real estate agents** (agent NPC and office, listings by neighbourhood with photos, viewings, mortgage, sell with
  fee, rent out).
- [PARTLY] **Own more than one home** and switch between them, bills per home. A property list you can buy from exists
  (`sim.js` `PROPERTY`, `property` array, "Own a property" goals); travelling between several owned, separately furnished homes
  and bills per home not found.
- [NOT STARTED] Lawn and yard upkeep (grass growth stages, weeds, mower push / ride-on, edging, hedges, autumn leaves, sprinklers,
  gardener, HOA notes, curb appeal).
- [NOT STARTED] For Rent: be a landlord (units, tenants, repairs).
- [NOT STARTED] Dream Home Decorator career.

## 4. Areas, city map and look

- [DONE] Separate areas, Sims style, with loading screens (`areas.js` `AREAS`, `AreaSplit`, `EXITS`; `test-areas.mjs`).
- [DONE] GTA-style streaming near him, unload far (`stream.js`, 200 m load / 380 m unload).
- [DONE] **Miami look and vibe ("gta 6 miami look and vibe")**: sun-bleached coastal city, palm-lined boulevards, pastel
  art-deco blocks, neon signs, beach and boardwalk on the ocean side, marinas and causeways, humid haze, pink-orange sunsets,
  magenta/teal neon at night, wet-street reflections, filmic colour grade, more palms, sports cars and boats, beach crowds.
  DONE: Blender coconut and royal palms on the medians, islands, sidewalks and waterfront; the Bayshore beach with a promenade
  (commit 8291f40). Pastel deco blocks downtown DONE (facade kit, modelled bays near). Marina and boats DONE 2026-12-18 (`tools/city/marine.py`,
  `marina.js`, `test-marina.mjs`: lofted-hull bowrider, centre console, flybridge yacht, sloop, jet ski side-tied to floating docks on
  the river's north bank, riding the swell). Neon DONE 2026-12-18 (`tools/city/neon.py`, `neon.js`, `test-neon.mjs`: 127 Blender signs on downtown facades, deco blades HOTEL / BAR / DINER, script "Nights" / "Cocktails", flamingo, palm, cocktail glass, OPEN window signs, one "Empire Palms" marquee; soft by day, bright with bloom at night). Docks walkable DONE 2026-12-18 (nav opened over the docks, he stands at deck height, `MARINA` in world.js). Causeway DONE 2026-12-18 (`tools/city/bridge.py`, `bridges.js`, `test-bridges.mjs`: both river bridges are Blender causeways, cambered deck on piers, lane lines, coral sidewalks, deco parapets, teal rails, deco lamps and pylons; feet and wheels follow the deck). Haze / grade / sunsets DONE 2026-12-18 (`sky.js` Miami keys: humid pale horizon, long golden hour, peach-coral-pink-violet dusk with a sun glow band, thicker haze; `post.js` grade pass: saturation, teal shadows, warm highlights, S-curve, vignette). Miami look: all items built; pictures with the post effects follow once the car build frees memory.
- [PARTLY] **Fewer straight roads:** DONE 2026-12-18 in code (`roads.js` network, `roadmesh.js` geometry, `lots.js` frontage):
  a curved ring road, Bayshore Boulevard along the water with a palm median and a roundabout at Empire Avenue, a second
  roundabout at the east exit, diagonals, curving streets, suburb crescents with cul-de-sacs, a winding estate road; painted lanes,
  zebra crossings and stop lines at every junction, kerbs that follow every curve, raised sidewalks; buildings and houses face
  the road they stand on. Small grid kept only round Empire Tower, The Studio and his penthouse tower. Beach, promenade, marina and palms DONE since.
  Still to do: the income-level neighbourhoods.
- [PARTLY] **More areas by income level** (projects / rowhouse, middle-class suburb, old-money estates, downtown arts/lofts,
  waterfront, trailer park / rural edge), each laid out like a real one, never one street with 1-2 houses. Research spec written
  (`NEIGHBORHOODS.md`); none built.
- [PARTLY] **Empire Hills** area (estates, gated, country club). Empire Wood is now called Empire Hills (owner, 2026-12-18:
  "that's what we're changing Empire Wood to"; the code's id stays `empirewood` so saves keep working). Wayne Manor and
  S.T.E.P.H.A.N.I.E.'s mansion are there. Still to do: estate lots and hills, the gatehouse, the country club, Dion's and Jackie's
  mansions.
- [PARTLY] **Terrain with real relief** (hills, valleys with streams, mountains on the horizon, ridges between areas as real
  hills). Wooded ridges between areas exist (`world.js` `buildEdges`); no heightmap terrain.
- [NOT STARTED] **Industrial district** (river / docks): factories, warehouses, port with cranes and containers, rail yard,
  scrapyard, power plant, shift workers, industrial careers, crew meetings.
- [NOT STARTED] **Police**: precinct downtown (front desk, offices, interrogation, cells, sally port), patrol cars, officers on
  beats, real responses, chases, arrests, cell, bail at the desk, police career rookie → chief. Today police exist only as text and
  heat in the street-crime rules (`sim.js` "🚓 Police! … in jail").
- [NOT STARTED] **Military base** outside the city (gate, barracks, motor pool, armoury, training yard, range, helipad,
  hangar), soldiers, military career, off limits without clearance.
- [NOT STARTED] **Hospital (Empire General)**: ER and ambulance bay, triage, exam rooms, OR, ward, maternity, pharmacy,
  cafeteria, roof helipad; ambulances; medical career. Today "the hospital" is a bill and a toast (`sim.js`, `main.js` hospital
  outcome of fainting), no building.
- [NOT STARTED] **Schools**: elementary, middle, high (college later): classrooms, gym, cafeteria, library, fields, buses,
  school days, grades, homework, report cards, clubs, prom, teacher / principal careers, kids enrolled by age.
- [DONE 2026-12-24] **Gotham** as its own area (dark gothic city, rain ~70%, gargoyles, art-deco towers, steam, alleys, docks, asylum
  island, chemical plant, old amusement park), **Wayne Manor and the Batcave moved to its outskirts**, the Batman story running
  there. Today Wayne Manor and the Batcave are in Empire Hills (`areas.js`); "Gotham" is only names in the patrol ranks / threat map
  (`sideCore.js`, `places_a.js`).
- [NOT STARTED] **Vacation islands** (own area by plane / yacht, beaches, palms, resort, overwater villas, beach bar, marina,
  jungle trail, waterfall, cliff; swim, jet ski, snorkel, boat trips, volleyball, spa, bonfire; rent a villa; bring partner /
  household / A.R.A.; own an island villa later).
- [DONE] Lab reached through the mansion's hatch; lab walkable again; Wayne Manor and Latveria doors walkable (commits 832ec7c,
  60fe1ed; `places_b.js` `buildLab` 1 m nav grid).
- [DONE] Plants in proper planters (commit c8c1739, `estateCatalog.js` `planter`).
- [NOT STARTED] Draw calls at q=low too high (test-places 674) and city building batches: merge / instance (PROGRESS 1b).

- [NOT STARTED] **An airport** (owner, 2026-12-18: "airport if that wasnt already on the list"): its own area reached by travel,
  with a terminal (check-in, gates, waiting lounges), runways and taxiways, planes parked at gates and taking off / landing,
  a control tower, hangars, parking and a drop-off loop. Real modelled planes and buildings, no box stand-ins.

## 5. Roads, traffic and driving

- [PARTLY] **Real traffic like GTA**: DONE 2026-12-18 (`traffic.js` simulation, `people.js` `Cars`; `test-traffic-sim.mjs`,
  `test-traffic.mjs`, `test-fleet.mjs`, `test-street.mjs`): 230+ cars with IDM following and braking, lanes, signalled junctions
  with queues, amber decisions and box rules, turning, parked cars along kerbs, buses dwelling at 22 stops, taxis and police;
  211 Blender vehicles in 23 families (`tools/vehicles/fleet.py`) on a rotating pool of 28 models (16 on `?q=low`) with merged
  far LODs; Blender street furniture (`tools/city/street.py`, `street.js`): mast-arm signals whose lit lens IS the simulation's
  light, pedestrian heads, cobra-head lamps (box lamps removed) glowing at night, glass bus shelters and stop signs; brake lights
  follow each car's braking, headlights on at night. Time-of-day flow, lane changes, stopping for people on foot and horns
  DONE 2026-12-18 (`traffic.js` flowAt / laneChange / honk, `horns.js`: rush hours full, 3 AM thin, MOBIL-style overtaking with a
  smooth drift, cars stop for anyone crossing their lane and for him, two-tone horns when held up). Delivery vans DONE 2026-12-18
  (step vans, cargo vans, box trucks double-park mid-block with hazards blinking while they unload; traffic goes round or honks).
  Motorbikes DONE 2026-12-18 (`tools/vehicles/bikes.py`: sport bike, scooter, cruiser, 8 variants, each with a lofted
  rider in helmet, jacket, gloves and boots posed by IK on the grips and pegs; they ride in the traffic, `test-bikes.mjs`).
- [DONE] **Much denser city traffic** (owner, 2026-12-18: "lets make the traffic much more dense in the city"): one car per 12 m
  of city lane (was 24), up to 560 at once (200 on `?q=low`), and it still flows: drivers avoid a road out that is a standing queue,
  change their mind after 6 s held at the line, only enter a junction with room for themselves and everyone already crossing to that
  lane, a car stuck 2 min out of sight is cleared, honks only at real dawdlers (`traffic.js`; `test-traffic-sim.mjs`).
- [DONE] **Getting hit and run over; everyone takes damage** (owner, 2026-12-18: "you should be able to get hit by cars and run
  over, characters and npcs should take damage from anything that should hurt"; `src/health.js`, `test-health.mjs`): health 0-100
  for him, the crowd and the residents (on his card as ❤ while he's hurt). A car hits harder with speed (30 km/h about half, 50 km/h
  usually fatal), throws you along its path (never through a wall), knocks you down (knockback, lying, getting up); a car that
  drives over someone lying in the road runs them over; fights and shoves hurt (loser more). The driver stops with hazards on.
  At 0 he's rushed to Empire General ($1,200 bill, back at 60); a crowd person or resident is taken by ambulance and is back later.
  Health comes back slowly on your feet. Hit-by-car / run-over moodlets. Still to do: falls from height, fire, weapons and
  the Latveria combat (that list's own piece), and a blood-free injury look (limp, bandage).
- [NOT STARTED] **The Savage Lands** (owner, 2026-12-18: "add an island called savage lands and when you go here it turns into an
  ark style game"). A new island area of its own (travel there like the other areas: Places menu, phone map, a boat or plane from
  the marina / airport), and inside it the game becomes a dinosaur survival game in that genre, with our own island, creatures
  and look (nothing copied from ARK): health, hunger, thirst and stamina; gather wood, stone, fibre and meat by hand and with
  tools; craft (stone tools, spear, bow, campfire, cooking), build a base piece by piece (foundations, walls, doors, roof);
  real modelled prehistoric creatures that roam, hunt and attack (plant eaters in herds, raptor-type packs, a big predator);
  knock out and tame creatures, feed them, ride them, and have them follow / guard; day and night, jungle, beach, volcano and
  swamp zones. Leaving the island goes back to the normal game; progress there is saved separately.
- [IN PROGRESS] **Everything looks 4K** (owner, 2026-12-18: "i think i like the darker colors more… make everything look 4k"). The
  darker, richer real-sky look stays. Done: every photo material (walls, roads, floors, roofs) fetched at 2K instead of 1K and
  kept at 2048 px in the build (was 1024 colour, 512 relief); the furniture models' textures 1024 (was 512); texture filtering at
  the device's best (usually 16x, was 4-8x) so slanted roads and floors stay sharp; a contrast-adaptive sharpening pass at the
  end of the picture (`post.js`, `?sharp=`); the houses' own textures kept at 1024 (the export had shrunk them to 512 / 256).
  Pictures shared between models are now stored and loaded once (`split-glb.mjs`, `src/gltf.js`; 2026-12-18, done). Next: compressed GPU textures (KTX2; the tool is installed) so 4K textures fit a tablet's memory, then 4K on the
  surfaces seen closest.
- [DONE] Cars collide and take damage, his and the street's: dents, smoke, slower when damaged, repair (2026-12-19).
- [DONE] His car to drive: real Car Concept model, chase camera, on-screen pad, stays on roads (`drive.js`, `driveCore.js`).
- [DONE] **One car system** ("unify the cars"): drive.js drives the life sim's car (model colour, top speed, parked spot in
  `sim.cars`) (`drive.js`, `lifeplay.js`; `test-life.mjs`, `test-drive-side-game.mjs`).
- [DONE] Drive from area to area on the road (loading screen, still driving on the far side; Latveria road ends at its border)
  (`main.js` `driveAcross`, `test-drive-across.mjs`).
- [PARTLY] "The trip by road is the travel, no loading screen when he drives, the next area streams in as he crosses": today a
  loading screen still shows, he comes out driving. Roads to the industrial area / Gotham / Empire Hills can't exist until those
  areas do. Islands by boat / plane later.
- [DONE] Car locks; a locked or garaged car can't be broken into (`locks.js` `breakInRisk`).
- [NOT STARTED] **Car delivery (valet)** from the phone, fee, a minute or two.
- [NOT STARTED] **Car customization** shop: paint finishes, wheels, tint, body kits, spoilers, lowering, interior colour,
  plates, horn, underglow, engine / brakes / tyres; saved with the car.
- [PARTLY] Buying cars: `sim.js` `CARS` (sedan, sports coupe, …) bought in Life › Homes & Car; no car dealership building.

## 6. People, life sim, needs, careers, street

- [DONE] Life sim core (merged worker 445): needs, moodlets, goals / aspirations (`sim.js` `ASPIRATIONS`), 7 skills
  (`SKILLS`), jobs.
- [PARTLY] **Careers**: 6 careers with 4 levels (`sim.js` `CAREERS`: office / Empire Digital, barista, mechanic, security, lab,
  chef). Missing his named ones: police, medical, military, teacher, streamer, eco, athlete, trucker / dock / factory, interior
  designer, social media, and **active careers** (go to work with him: doctor, detective with cases, scientist).
- [PARTLY] **Selling drugs** and the street path (sell, steal, rob, police heat, jail, bail, rep) exist (`sim.js` "the street",
  `lifeplay.js` crime). **Using drugs: NOT STARTED.**
- [NOT STARTED] **Getting sick** (illness, doctor / ER). Only morning sickness in pregnancy (`life.js` `morningsick`).
- [DONE] **Needs consequences, Sims style**: bladder accident, starving → fainting → hospital, energy → passing out, hygiene →
  reeking with flies and people backing away, fun → meltdown and refusing work, lonely (`life.js` lines ~200-220 `hit('accident'…)`,
  `passedout`, `fainted`, `reeking`, `meltdown`; `main.js` `passout`; `test-needs.mjs`). [NOT STARTED] **death by starvation with
  our own reaper scene**.
- [DONE] **Debt**: credit card, bank loan, Koby's crew's street loan, interest, minimums, credit score, collections, bills on the
  card (`sim.js` `shark`, `bank`, `test-debt.mjs`).
- [PARTLY] **New pie menus (radial) for everything**: Sims pie menus on objects, people and self (`pie.js`, merged 441/446,
  `test-social.mjs`); pies for careers, drugs and sickness specifically not built.
- [PARTLY] **NPCs of many kinds living their own lives** (classes, races, ages, jobs, dress; homes, jobs, schedules,
  relationships; fights, dates, parties, arrests, moving in, births without him). The crowd has jobs, ages and lines
  (`people.js` `crowdIdentity`, `AGES`, `NAMES`) and other people's love lives move daily (`romance.js`). No NPC homes /
  schedules / autonomous events.
- [NOT STARTED] **Fame** 0-5 stars (careers, music, fashion, science, social media; fans, autographs, paparazzi, VIP, scandals);
  Stephanie a famous scientist (awards, press); Dion famous.
- [NOT STARTED] **Celebrities** (our own invented stars).
- [NOT STARTED] **Butlers**: the pink robot at Stephanie's mansion is her butler (greets, serves, cleans, answers the door);
  an Alfred-style butler of our own at Wayne Manor; rich households can hire one.
- [NOT STARTED] **Dion's strip club**, biggest in the city (downtown, neon, main stage with poles, VIP, bar, DJ, door security,
  dancers in club outfits, pole / stage dance, "make it rain", no nudity; income and staff).
- [NOT STARTED] **Guns** (handguns / rifles, holsters, gun store, range, aim on touch and PS5 L2/R2, police respond,
  injuries / hospital). `Pistol_*` clips are packed but unused.
- [NOT STARTED] Own and run businesses (Dion's rap studio and club for real, restaurants, tattoo parlour, retail shop: staff,
  prices, customers, reviews).
- [PARTLY] **Crime everywhere**, less than Gotham, by area (muggings, car break-ins, shoplifting, robberies, fights; police
  respond; he steps in, calls it in or walks away). Batman crime patrols exist (`side.js`, `sideCore.js`) and `locks.js`
  `breakInRisk` is ready; autonomous crime in every area is not built.
- [PARTLY] **Animations for everything possible** (every action, object use, social, chore). Many exist (`anim.js`, `gestures.js`,
  scrub for brushing teeth, `Idle_Rail` elevator). The audit list (PROGRESS "Animation audit") is still largely open: `Driving_Loop`
  visible driver, `PickUp_Table`, `Pistol_*`, `Crouch_*`, `Spell_Simple_*`, `Mining_Loop`, `Swim_*`, `Sprint_Loop` are used
  nowhere in `src/`.
- [DONE] **Real touch**: hugs, kisses, dances, high fives put hands on the other body; hands go onto fixtures (`contact.js`
  two-bone IK; `test-touch.mjs`). [PARTLY] "Extend to every remaining action" ongoing.
- [DONE] A.R.A. sometimes does office rounds with a tablet she holds and taps (`main.js` `sendRounds`, `walkers.js` `tablet`; was a clipboard, "lets chage that to a talet", 2026-12-22; not published yet).

## 7. Social and romance

- [DONE] Sims-style social: 26 actions in Friendly / Romance / Mean / Other on both bodies (`gestures.js`, `social.js`,
  `test-social.mjs`).
- [DONE] **Deeper romance**: types / traits / turn-ons, five flirt styles, dates at city places, the spark, cheating found out,
  other people's love lives (`romance.js`, `test-romance.mjs`).
- [DONE] **Intimacy like base Sims, no fade to black**: both into the nearest bed, duvet up, wiggles, hearts and sparkles, get
  out (`woohoo.js`, `test-woohoo.mjs`, `test-woohoo-unit.mjs`).
- [NOT STARTED] Intimacy with no bed near: **in a car (car rocks, hearts) or a closet / wardrobe (doors shake)**. `woohoo.js` is
  bed only.
- [NOT STARTED] **Showering and changing (plus the Sims spin) undressed with the pixel-mosaic censor** following chest and hips
  (his final word, commit 5b97153). No censor / mosaic / spin code.
- [NOT STARTED] My Wedding Stories: real weddings (venue, guests, vows, cake, reception, bachelor / bachelorette), anniversaries.
  (Engagement / marriage steps exist in the life sim; no wedding event.)
- [PARTLY] Lovestruck: turn-ons / turn-offs, jealousy, cheating DONE (`romance.js`); **dating app** NOT STARTED.
- [DONE] People he meets go into the phone's Contacts and can be texted (server `cityTexts.js`, `test-contacts.mjs`).

## 8. Personas and app links

- [DONE] **A.R.A. Follow me / Stop following** on her pie: follows everywhere including in and out of the office (`main.js`
  `followStart`, "👣 Follow me"; `test-follow.mjs`).
- [DONE] **J.A.R.V.I.S. off the game floor**: a glowing J button to talk / type, toggles, draggable, remembered position
  (`main.js` `jarvisBtn`; `test-jarvis-locks.mjs`).
- [DONE] **Stephanie's lab hologram table** showing his newest Blender hologram (`holotable.js`).
- [PARTLY] **Blender holograms instead of Meshy** (app + server, branch `feature/blender-holograms`, worktree `.wt/holo`, commit
  a956e80): built, needs an APK, a server redeploy and the workflow in main. Not shipped.
- [DONE] (2026-12-13, carried) The Studio → Content, S.C.O.U.T. / P.U.L.S.E. → Leads / Analytics, Places, phone apps (`app.js`
  `openRoute`, `walkers.js`).

## 9. Latveria and Doom

- [PARTLY] **Latveria like the comics' old Eastern-European mountain kingdom**: a cobbled main street, half-timbered houses and a
  plaza with Doom's statue, and Castle Doom with courtyard, stalls and Doombots (`places_b.js` `buildLatveria`, `estates.js`
  `doomExterior`, `doomInterior`). Missing: cathedral, fountain square, the castle on a crag above the town, forest and mountains
  round it (no terrain), a real old town to the `NEIGHBORHOODS.md` #10 spec.
- [NOT STARTED] **Knight armour with a cross** as a wearable outfit (a real model on his body); kept in his armoury in Latveria,
  Doom's gift as backstory.
- [NOT STARTED] **Things to do with Doom** (all): audience as equals with a handshake / forearm grip, ask favours, deals (money,
  Doombots, an embassy); sparring in armour; chess at the war table; sorcery + science lessons; state dinner with a date; tour of
  castle and town (villagers bow); Doombot border patrol with events; the time platform at high bond; his moods (insult =
  banished a day, trust = equal). (A chess set is only a prop in Wayne Manor.)
- [NOT STARTED] **Latveria plays like a different game, Elden Ring style, never an ending**: darker grade and fog, own HUD
  (health / stamina / focus), combat camera, lock-on, light / heavy attack, dodge roll, block / parry, sword; mission board at
  Doom's war table; side missions and bosses in wilds, ruins, catacombs, fortress; braziers as checkpoints; Doom as a companion
  ("Fight beside me"); repeatable, nothing lost on death; original enemies and bosses.
- [NOT STARTED] **Latveria progression**: XP and levels, stat points (vigour, endurance, strength, dexterity, focus),
  blacksmith / armoury forge, upgrade and alter armour and weapons (swap pieces, recolour, engrave the cross), new weapons
  (longsword, greatsword, spear, axe, shields, Doom-tech gauntlet), weapon skills and enchantments; look carries into the life game
  only if worn.

- [BUILT, being tested] **S walks him backwards instead of turning him round** (owner, 2026-12-23), town and fights (`test-walk-back.mjs`).
- [NOT STARTED] **Latveria MUCH bigger than it is now** (owner, 2026-12-23: "Also latveria needs to be much bigger than it is now"), town and country round the castle.
- [NOT STARTED] **Doom's statue is way too small** (owner, 2026-12-23): a colossus over the square, remodelled for that size, not only scaled.
- [BUILT, being tested] **Doom uses his abilities beside him in the Marches, not when sparring** (owner, 2026-12-23): ray, lightning, force field, shock, hold, blink, jets,
  a doombot (`src/doomPowers.js` rules, `src/doomFx.js` picture; `test-doom-powers.mjs`, `test-doom-marches.mjs`).
- Order he gave, 2026-12-23: "then continue with everything too finish lateveria and the marches".
- [NOT STARTED] **The Marches bigger** (owner, 2026-12-23, asked if it is open world and told what it lacks next to Elden Ring: "lets make it bigger and
  add those things tgat are still missing"): (1) a much larger map, several regions that each look different (not one landscape), still walked
  freely with no loading inside; (2) **catacombs / caves / dungeons** under the ruins; (3) a **horse** to ride and fight from; (4) more **bosses**, at least
  one to each new region, any order; more places, braziers, folk and missions to fill it. Original enemies only, never an ending, nothing lost for good.
  Also still missing in Latveria: sparring with Doom, tours of castle and town, Doombot border patrols, engraving the cross on the armour.
  Do the first play test of what is there (`test-marches.mjs`) before building on it. Memory: one region drawn at a time near him (the
  8 GB test machine dies at ~1.5 GB free).

## 10. Gotham, Batman and villains

- [DONE] (earlier) Batman crime patrols beside him, hero ranks, Batmobile workshop in the cave (`side.js`, `sideCore.js`,
  `places_a.js`).
- [DONE 2026-12-24] Gotham area with Wayne Manor on its outskirts (`gotham.js`, `gothamPlan.js`, `wayneLot.js`). Small fixes left: PROGRESS "Next step".
- [PARTLY: villains, lairs, crews, schemes and boss fights are in (`gothamSim.js`, `gothamPlay.js`); their clothes wait for the outfits pass] **Original villains** (chaos-clown anarchist, riddling puzzle-master, fear-gas scientist, mob boss, plant
  eco-terrorist, brute, cold-tech villain…) each with a lair, henchmen, boss fight and escapes.
- [DONE 2026-12-24; suit polish waits for the outfits pass] **Bat-family and Gotham life**: Alfred (butler), Selina married to Bruce, daughter Helena (Huntress), Damian
  (Robin), Cassandra (Batgirl), Batwoman, Nightwing; our own suits modelled in Blender; the family fully autonomous; Gotham dark
  all the time with crime happening on its own constantly.

## 11. Industrial, military, police, hospital, schools

All NOT STARTED; see section 4 lines for each (industrial district, police precinct and patrols, military base, Empire General
hospital, schools). Counted there.

## 12. Nature, wildlife and pets

- [NOT STARTED] Wildlife living on its own: birds (flocks, perching), squirrels, deer in Empire Hills, ducks / geese, rabbits,
  stray cats, downtown pigeons, fish in ponds. (No bird / deer / squirrel code.)
- [NOT STARTED] **Pets**: adopt a dog or cat (breeds), name, feed / walk / play / pet / train, needs and moods, follow him, bed,
  belong to a household and show in Households. (The only dog is the "dog walker" crowd job.)
- [NOT STARTED] Cottage Living / Horse Ranch: gardening and farming, farm animals, horses and riding.
- [NOT STARTED] Eco Lifestyle: eco footprint, neighbourhood votes, solar / wind.

## 13. Sports and outdoors

- [NOT STARTED] **Sports**: pickup basketball at courts, a gym, running, swimming, a downtown stadium with games NPCs attend,
  youth / school teams, golf at the Empire Hills country club, boxing gym, athlete career and athletic skill, watching games on
  TV with friends, NPC teams and fans with game days, our own team names and logos. (Only a "fitness" skill and "Watch the
  football game" Thanksgiving activity exist.)
- [NOT STARTED] Spa Day / Outdoor Retreat / Snowy Escape / Jungle Adventure: spa and yoga, camping, hiking, skiing, rock
  climbing, ruins, day trips.

## 14. Stores, mall, clothes

- [NOT STARTED] **Real-life clothes, made ourselves**: our own modelled wardrobe (hoodies, joggers, jeans, cargo, tees, puffer /
  bomber / leather jackets, overcoat, suits, dress shirts, polos, sweaters, dresses, skirts, leggings, sneakers, boots, heels,
  caps, beanies, jewellery, watches), cloth-simulated, real fabric textures, our own names and logos. Reference board
  `out/wardrobe/REFS.md` (from Pinterest / lookbooks) not made yet. (Create-A-SIM layers / colours exist on the old garment set.)
- [RULE 2026-12-22] **The wardrobe has to be right**: "when we do get the wardrobe portion of the build it will be very important we get it
  right. I take fashion very serious." Fit, cut, drape, fabric, stitching and how pieces layer come before how many there are. Make the look
  board first, then a few finished pieces shown to him close up and on his character, and only build the full closet once he likes those.
- [ASKED 2026-12-22, goes with the wardrobe, last] **Satin and lace like the Blender clip he sent** (x.com/GameFrontierHQ/status/2135108120523178354,
  art by blenderwizardry): satin with real folds (drape simulated in Blender, baked into the garment's shape and normal map), see-through
  lace (alpha-cut pattern over the skin, torn places included). Moving cloth only as a light version: skirt / dress / coat hems on spring
  bones for him and whoever is close; no full cloth simulation in the browser.
- [BUILT, NOT PUBLISHED 2026-12-22] **The mall** (two floors, atrium, escalators, food court, anchor store, clothing / shoes / electronics /
  jewellery / sporting goods / toys / books, cinema).
- [NOT STARTED] **Neighbourhood shopping by income** (corner store / bodega, strip mall with grocery, pharmacy, dollar store,
  downtown boutique row, luxury avenue near Empire Hills, car dealerships), walk-in interiors with shelves, racks, tills, shoppers
  and clerks on schedules.
- [NOT STARTED] **Buying works**: try-on in a fitting room, groceries that fill the fridge, furniture for homes, electronics,
  gifts (ties into romance / friendship), cars at dealerships.
- [NOT STARTED] Laundry Day / Bust the Dust / Home Chef: dirty clothes and laundry, dirt and dust, chores, bills and utilities,
  recipes with ingredients, groceries.

## 15. Seasons, holidays, weather

- [DONE] **Seasons and holidays on the real date** (Eastern time), Calendar tab, holiday moodlets and activities (`seasons.js`,
  `test-seasons.mjs`).
- [DONE] Christmas tree, presents and wreath built in Blender, placed in the penthouse from the day after Thanksgiving to New
  Year's (`tools/interiors/holiday.py`, `furnish.js` `xmasTree`, `xmasWreath`).
- [DONE] Live real weather drawn in the sky (Waldorf, MD, Open-Meteo: rain, snow, fog, storm) (`sky.js`).
- [PARTLY] Seasons pack: clothes for the weather, our own made-up holidays (only real US holidays listed in `seasons.js`),
  traditions beyond the activity lists, gardening skill — not found.

## 16. Other Sims packs he said "add all" to

- [NOT STARTED] City Living / Get Together: festivals and street events, karaoke, clubs / crews with rules and hangouts,
  apartment neighbours and noise, social-media career and phone apps.
- [MOSTLY] Discover University / High School Years: Empire University is built outside and in (2026-12-22, not published): library, science hall, Founders Hall, two
  residence halls, enrolling, classes, finals, degrees, a dorm room; Stephanie has a doctorate. Clubs, high school days and prom not started.
- [NOT STARTED] Hobbies: painting, instruments (songs he composes), pottery, knitting, photography, gaming, streaming.
- [NOT STARTED] **Art and galleries**: painting skill (easel, canvases improving with skill; abstract / portrait / landscape /
  street art), sell and commission, downtown gallery and museum (openings, buy art for homes), hang art in build mode, sculpture,
  photo prints, street murals; all artworks generated for the game. (The word "gallery" only appears as rooms in the estates.)
- [NOT STARTED] **Supernatural**, all, our own designs and names: vampires, werewolves, spellcasters, mermaids, aliens, fairies,
  a StrangerVille-style mystery.

## 17. UI and controls

- [DONE] **Modern game UI** (dark glass + gold skin, dock, location and character cards, sheets for Places / Help, new pie,
  loading screens, own line icons) (commit 7d0b32c; `lifeui.js`, `pie.js`, `icons.js`; `out/ui/`).
- [DONE] Level switcher like The Sims in the right-side tools; stairs in the penthouse work (2026-12-19).
- [DONE] J.A.R.V.I.S. button at a fixed point above the right-side controls (2026-12-19).
- [DONE] Camera doesn't zoom by itself while turning (2026-12-19).
- [PARTLY] Voice works without closing the app: fixed in the app's code, needs a new APK.
- [DONE] **PS5 controller**: sticks walk / camera, ✕ use, ○ back, △ phone, □ actions, R2/L2 drive, L1/R1 zoom, d-pad focus ring
  (`gamepad.js`, `test-gamepad.mjs`). [PARTLY] Whether his tablet's WebView exposes `navigator.getGamepads()` is unchecked; a
  native bridge would need an APK (ask first).
- [DONE] Top-left place pill names the penthouse / garage / Dion's house (commit 456bb49).
- [NOT STARTED] Controller and touch controls for build mode, guns (L2 aim / R2 fire) and Latveria combat (depend on those
  features).

## 18. Performance and tablet

- [DONE] Streaming and areas (`stream.js`, `areas.js`); character LODs (`rigged.js`); furniture textures 1024
  (`tools/interiors/cap_textures.mjs`).
- [PARTLY] Interiors only while near / inside, crowd on low LODs with instancing for A.R.A.-level people, traffic LOD-streamed:
  interiors are per area; traffic is streamed with far copies (done 2026-12-18); the A.R.A.-level crowd does not exist yet.
- [PARTLY] test-interact trips the 1.5 GB memory guard on this machine; needs splitting or a lighter q=low city.
- [NOT STARTED] Before publishing: pack the interior GLBs (`assets/models/interior`, not in git) into the asset release that
  `publish-city.sh` fetches (an upload: ask him first).

## 19. Open questions still waiting on him

- Kiara's field: "eco" (environmental) or economics (he asked what the difference is, 2026-12-18; explained, waiting on his pick).
- Whether to push / publish, and the asset upload for the new models (interiors, homes, city, fleet, bikes, street, marine, neon,
  bridges).


## 20. Earlier asks (Dec 11-14) that were missing from this list

Added 2026-12-18 after comparing with the older Drive lists ("20-Item Checklist", "Empire City vs The Sims 4", "Real Sims
Characters (parked)") and the Dec 13-14 git log.

- [DONE] (Dec 13-14) The in-game phone: his real Telegram with voice notes and profile pictures, Messages with the personas, Notes,
  Tasks with a widget, Money (pocket and bank), Map, Empire, his website, Browser, Alerts, YouTube / CapCut / Photos / Email, back
  and home buttons (`lifeui.js`, `tgmedia.js`, `test-phone.mjs`).
- [DONE] Friendship and romance on everyone; tap a toilet / shower to use it, pie menus on everything else; the person he talks to
  stays with him (`social.js`, `pie.js`, `test-interact.mjs`).
- [DONE] The office: booths in each persona's colour, the live job board on the wall, the elevator, S.E.L.E.N.E.'s sign reads
  Marketing (`office.js`, `test-office.mjs`).
- [PARTLY] **Jackie is a model at The Studio** (owner, 2026-12-18: "Jackie is a Model at the studio"; the building across from
  Empire Tower). Her card says "Model at The Studio" and she talks about it. Still to do: she has no shoots or schedule there and the
  building has no inside (a real studio: set, lights, backdrops, wardrobe, makeup); its pink front is still plain blocks.
- [PARTLY] **S.T.E.P.H.A.N.I.E.'s lab-outfit switch**: in the lab she is a separate simple figure in a coat and trucker hat
  (`places_b.js`), not her real body changing clothes.
- [NOT STARTED] **Every named person on a real body**: Batman, Doom, Abraham, Malaysia, Spock, the alien, the clones and the lab
  robots are simple figures too (the no-blocks rule). The rest of the office team without photos needs bodies as well.
- [NOT STARTED] Outfit categories (everyday, formal, sleep, swim, athletic) and changing clothes; goes with the wardrobe.
- [NOT STARTED] Faces that move: expressions, blinking, mouths that talk.
- [PARTLY] Sound: only car horns and Telegram voice notes. No music, city ambience, footsteps or engine sounds.
- [NOT STARTED] Pause / normal / fast time controls, a photo mode, and memories of what happened between people.
- [PARTLY] Faces matched to the photos: the photo is still laid on a general head, except A.R.A.'s rebuild (section 1).
- [PARKED] Using real Sims 4 characters exported from the EA game (his note, Dec 12: "come back to it when he says"). Our own Blender
  characters are the path now.

---

## Biggest gaps (most significant NOT STARTED / PARTLY)

1. **Miami look and vibe**: built 2026-12-18 (palms, pastel deco, neon, beach, marina, causeways, haze, grade, sunsets); pictures to Drive pending memory.
2. **Real GTA-style traffic**: built 2026-12-18 (section 5); left: nothing on the traffic list.
3. **Curved, varied roads**: built 2026-12-18 (see section 4); income-level neighbourhoods still to do.
4. **No blocks rule broken**: Mr. Burrus and Dion are still simple figures, the crowd is simple instanced bodies (traffic fixed 2026-12-18).
5. **Characters at A.R.A.'s level** for everyone with photos plus Doom and Batman, his own character from his photos with his
   outfits, and the parametric generator for everyone else.
6. **Empire Hills: Dion's and Jackie's mansions, city apartments (DeAndre's, A.R.A.'s)**: households exist, the homes don't.
7. **Interiors in every building** (downtown towers, shops, The Studio) and **build mode / real estate / several homes**.
8. **New places**: the Savage Lands (dinosaur survival island), the airport, Gotham (with Wayne Manor moved there, villains, Bat-family), industrial district, police precinct, military
   base, hospital, schools, vacation islands, the mall and stores.
9. **Latveria as an Elden Ring-style game** (combat, missions, bosses, Doom companion, progression, knight armour) and the
   Doom activities.
10. **Missing life systems**: sickness and drug use, fame, guns, pets and wildlife, sports, clothes you buy, death, weddings,
    the base-Sims censor for showering / changing, and the new families (Koby's household, both crews, Kiara's twin and mom).

## REMIND HIM AT 100%: Stephanie's business (his words, 2026-12-22)

"stephanie's business, just remind me to do that when we reach 100% of build if we don't do it before."
Minutes later: "well we're here and you remember, so we need a way people can purchase robots and pay stephanie." So it comes NOW, right after Dion's rooms.
- [NEXT] **S.T.E.P.H.A.N.I.E.'s business**: she manufactures and sells the robot butlers (0d; Dion's household has one). When everything else on this list is done and
  this isn't, TELL HIM before calling the build finished.

## Build mode inside a home, the Sims 4 way (his words, 2026-12-22)

"i want the ability to go into build mode and edit the houses if that's not already a thing. Use sims 4 build mode as the reference."
What exists: whole homes only, Suburbs only (`buildmode.js`: place / new look / bulldoze a lot). NOT there yet, and what this asks for:
- [DONE 2026-12-23, not published] **Inside any home**: time stops, the camera goes free over the floor he picks, and he edits the house itself. Tools as Sims 4 has them:
  hand (pick up, move, turn in 45° / free, put back), catalogue by room and by kind with prices and search, eyedropper (copy), sledgehammer (sell),
  design (every finish of a piece), paint walls and floors (one wall, one room), undo / redo.
- [PART DONE 2026-12-23: all but stairs, levels, roofs, terraces and pools] **Walls and rooms**: draw a wall, draw a room and pull its sides, take a wall out, doors / arches / windows put into a wall and slid along it,
  stairs, fences and rails, levels up and down, roofs over a new room, terraces and pools.
- Rules: nothing may shut a doorway or leave a room nobody can reach (red outline and why); a moved bed still sleeps, a moved stove still cooks; saved per
  home in the game save; people walk by the new plan at once; works by touch, mouse and controller.
- How: every inside is already a plan as data (rooms, walls, openings, items, uses: `neighborPlans.js` `Floor` / `walls`, `interior.js`), so build mode edits the plan and
  redraws that floor. Dion's house (`dionIn.js`) is written that way. The older ask with buying, selling and several homes is in PROGRESS.md "Owner ask 2026-12-17".
- ORDER: straight after the inside of Dion's house.

## Snow place, resort, hiking, and activities you really do (his words, 2026-12-22)
"Before I forget, let's add a snow place to the map and have a resort there. And add hiking as something to do, solo or with people. I don't
want it to be a cut scene, I want to actually go and do the activities. That's how all activities should work."
- [NOT STARTED] **Snow area** on the map (its own area with road and travel, like the others): real snowy mountains, pines, deep snow, frozen lake,
  a village street; full depth, no blocks or cylinders.
- [NOT STARTED] **Snow resort**: a lodge you walk into (lobby, fire, restaurant, bar, rooms to stay in, hot tub / spa, ski hire), chairlifts that
  carry you, slopes. Skiing, snowboarding and the rest are played by him, steered down the hill.
- [NOT STARTED] **Hiking**: real trails he walks himself, start to finish (trailhead sign, climbs, bridges, lookouts, rest spots, wildlife), in the
  snow place and the wooded areas; alone, or he invites people and they walk with him and talk on the way. It works their fitness, energy and mood.
- [STANDING RULE] **No activity is a cut scene.** He goes there and does it with his own controls, solo or with people. Check every activity already
  built (sports, swimming, dates, work, lessons, Doom's) against this and rebuild any that only plays an animation, skips, or fades to a result.

## Inventories (his words, 2026-12-22: "sims need inventories")
- [NOT STARTED] **Every Sim has an inventory** he can open (phone and the character's own menu): everything they own, with a picture, how many, what
  it cost. What he buys anywhere (the mall already saves it per person as `people[me].things`, only readable at the mall directory) lands there.
  From it: use it, wear it (clothes, shoes, watches), place it in the house or garage, give it to someone, sell it. Household members and others
  have their own. Food from shops can be carried home; hiking / ski gear, books, phones and tools come from it. Clothes worn need the clothes work.

## Robbing places and people; wardrobe last (his words, 2026-12-22)
"I want you to add the ability to rob these places and people. We can do wardrobe when we do people so that will be last."
- [NOT STARTED] **Rob places**: every shop, bank, the mall, the airport, homes. He does it himself, never a cut scene: walk in, choose to rob, threaten the
  clerk or sneak and pick locks / crack the till or safe, bag the goods (they land in the inventory) and get out. Alarms, guards, cameras, witnesses,
  police response from the precinct, a chase, getting caught (arrest, the precinct's cells, fine, record), stolen goods to sell or keep.
- [NOT STARTED] **Rob people**: hold up or pickpocket anyone on the street. They hand it over, run, fight back or call the police by who they are; it
  changes how they and witnesses see him, and they remember.
- **Wardrobe (wearing bought clothes) waits for the people work, which is last.**

- [NOT STARTED, with the people] `server/scripts/test-character-pbr.js` fails 50 checks here: the full-detail skin maps are missing on A.I.S.H.A., A.R.A., H.A.V.E.N., muse1,
  residents 1-4, S.E.L.E.N.E. and S.T.E.P.H.A.N.I.E. (5 each). Run the skin-map step on every body when they are rebuilt.

## Crime, police, people and weapons, the GTA 6 way (his words, 2026-12-22)
"I want robberies, NPC interaction, police, etc. to be like GTA 6, so look up how they do it. I'm not sure if you added guns and weapons yet but I want a
weapon wheel like GTA." This is the design for "Robbing places and people" above and section "Guns" / "Police" / "Crime everywhere". NOTHING of it is
built yet: today there are only police heat numbers and dialogue at the precinct, no weapon, no officer who responds. From fan guides read 2026-12-22 (they
disagree on details, not Rockstar's own words): the idea is taken, every model, name, icon and layout here is our own.
Build in this order, each finished and tested, all of it played by him, never a cut scene:
1. [BUILT 2026-12-25, browser tests still to pass on the new build] **Weapons + wheel.** Hold (touch button, PS5 L1) = the wheel, world slowed; tabs Weapons / Items (R1). Carries 2 handguns, 2 long guns (one on
   the back, one in hand, both seen on the body), 1 melee, throwables, fists. Items tab: masks, hats, glasses, bags, food, med kits. The rest lives in the car's
   trunk, home, or the gun shop's locker. Aim L2 / fire R2, reload, recoil, cover, holster, own sounds and flashes. Gun store + range (Empire Arms), ammo,
   attachments. Real detailed models. Hangs on the inventory (build that first).
   Added 2026-12-25 (his words): "how you can store stuff and weapons in your trunk also. and i like the way the gta charaters hold 2 gubs they have out and
   one goes on theirbak hanfing off their shoulder". So: walk to the back of the car, the trunk opens, put in / take out weapons AND anything else (bags, goods,
   clothes); each car's trunk is its own and holds what it can. Two long guns out at once: one in the hands, the other on a sling over the shoulder on the back,
   really on the body, swapped with a real motion (gun swings round, the other goes back).
   Looked up 2026-12-25 (guides and previews, may be off in detail): on the body 2 concealed handguns + 2 long guns (one slung on the back, the other in the hands),
   1 melee, throwables, some health / energy items. Trunk: stand at the back of his own car, it opens, hold the wheel button = storage; guns AND clothes (change to
   lose the police). Gun shop locker is linked to the trunk. Bought guns stay his if lost or dropped; picked-up ones don't. People don't panic at a gun on the back,
   they do at one in the hands. Crimes need a witness or an alarm.
2. [BUILT 2026-12-25, browser tests still to pass on the new build] **People you face.** ("I don't want the NPC interaction to change what's there already, just add to it": every action, menu and conversation stays exactly as it is.) Look at anyone: Greet / Taunt / Calm down / Rob (gun or fist out). By who they are they chat, laugh, shove back, fight, freeze,
   hand it over, run, or draw their own. A gun out or a mask on makes people nervous, a shop more so. They remember him, and talk.
3. [BUILT 2026-12-25, browser tests still to pass on the new build] **Witnesses.** No crime is known until somebody sees it or a camera / alarm catches it. A witness takes out the phone and calls: he sees it
   happening and can talk them down, scare them or leave. Self-defence isn't a crime.
4. [BUILT 2026-12-25, browser tests still to pass on the new build] **Police.** Up to 6 stars, plus icons for what they KNOW: face, clothes, car, weapon, accomplice, camera. Stars show the state: chasing (seen),
   searching (lost him), known but gone, unknown suspect. They search where he was last seen for that description, no dots on the map. 1-2 officers on foot and
   tasers, "hands up" first; 3 cars and roadblocks; 4 helicopter and tactical; 5-6 the army base. Losing them = change what they know: clothes, mask off, other
   car, split up, back door. Give up = cuffs, ride to the precinct, cells, bail. Then a hot zone stays on that block and a record grows.
5. [BUILT 2026-12-25, browser tests still to pass on the new build] **Robbing a place.** Case it, mask, walk in, aim, shout; the clerk fills the bag, stalls, reaches for the alarm or a gun, by nerve. Till, then the safe
   (code found on a note or from staff, or blown open: burns some cash). Back-office alarm panel and camera recorder. Every stack and item is picked up by
   hand into a bag seen on him. Shop shut for days after. Small shops, jeweller (Regalia), the mall, then the bank as a planned job with a crew.
6. [BUILT 2026-12-25: fence, lost cash, and his people reacting (`src/word.js`, `test-word.mjs` passes); not yet played in the browser] **After.** Stolen goods sold to a fence, cash carried is lost if arrested, his household, friends and personas hear about it and react.
7. [BUILT 2026-12-25, browser tests still to pass on the new build] **Gangs by product, and smoking** (his words, 2026-12-22): "I want the gangs to be specific to a certain product. I want gangs to also be
   able to form on their own as NPCs. If I am playing I want to be able to choose what product: weed, cocaine, meth, pills, LSD, etc. Similar to the Sims drugs
   and gangs mod, look that up if you need reference. Dion started with weed, they eventually did weed and cocaine. Dion is out the game now so Koby is the head
   of the gang now selling weed and cocaine. Koby should be able to sell to people on the street just like the Sims mods and have his gang sell or rob too. If
   gangs sell the same thing they beef, or if something happened between them can start beef. Koby's gang and Stephanie's dad's gang beef currently.
   Stephanie's dad's gang got pills though. Koby's gang killed one of Stephanie's dad's gang members a while back when Dion was still the head, so they still
   have beef because of that too. All Sims can smoke and develop habits. There's a Sims mod for that too I want you to replicate but I can't remember what it's
   called. But Koby and Stephanie smoke together often. India, Koby's girlfriend, used to be a part of the gang but stepped away to raise the child. India also
   has a sister that lives with them, she's probably like 18 and I think she likes girls."
   Reference: Basemental Drugs (buy, sell, use, tolerance, withdrawal, rehab) and Basemental Gangs (found or join, manage members and loyalty, rivals, missions,
   HQ, turf, bodyguards); he confirmed both 2026-12-22 (there is one more mod he can't name, not WickedWhims; he'll say if it comes back). Ideas only.
   How it will work here:
   - **A gang** = name, colours, boss, members (nerve, loyalty, skill), products (1-2), corners it holds, cash, heat, a history with every other gang.
     Lymans' crew: Koby, Shad, Moose, D-Roc, T; weed + cocaine. Reynolds' crew: Mook, T-Bone, Slim, Dre, Monty; pills. Theirs starts as beef from the killing
     (before the game, under Dion), not from product. He never said who was killed: ask, or it stays "one of Mook's".
   - **Beef** is a number with reasons: the same product on the same streets raises it each day; a robbery, a taken corner, a killing or an insult jumps it; time,
     money or a sit-down lowers it. High = threats, tagged corners, stick-ups, then shootouts. Dion can be asked to make peace.
   - **New gangs form by themselves**: city people with low money, high nerve and friends in common start one, pick a product nobody nearby sells (or don't,
     and beef starts), take a corner, recruit, grow, break up or get swallowed. A cap, so the city never fills with them.
   - **He plays it**: as Koby, or starts his own and picks the product. Walk up to people on the street, offer, haggle, hand over; regulars come back; some say no,
     some call the police, some are police. Send a member to a corner, on a robbery, or as a bodyguard; pay them or lose them. Each step done in person.
   - Products differ only as game numbers (price, demand, heat, who buys, how a night on it feels). Nothing shows how any of it is really made.
   - **Smoking and habits**: anyone 18+ can smoke (cigarettes, cigars, weed, hookah), alone or together: sit down, light up, pass it, talk; it relaxes and brings
     friends closer. Each kind has its own habit meter, cravings, tolerance, cough / smell / cost, and quitting (cold, patches, a friend's help, a clinic at Empire
     General). Under 18: never uses, buys, sells or joins. Koby and Stephanie have it as a regular thing they do together.
   - DONE 2026-12-22 (family data): Koby, India (ex-crew), Isaiah, Mook, Denise, Kiana, and India's sister **Imani** (name OK'd by him 2026-12-22, 18, likes girls) with how they all feel
     about each other (`src/families.js`). Their faces, homes and bodies come with the people stage.
- Game money only. His real pocket / bank numbers (life.js mirror) are never changed by a robbery, a fine or bail: crime cash is its own purse.
- The six stars and icons are ours in look; nothing of Rockstar's art, names or music.


## Stephanie's robots, stations and cyborgs (2026-12-22, his words) [IN PROGRESS]
- "in sims there is a robot building station you can buy. Stephanie has 4 robot building stations and 4 robots that build the in the labm. I want you to look up how they operate the stations and the robots and implement it the same way The robots are the ones making the new robots to go out to the people. one the robots get built they are programed to go to the new owners hose and add themselves to the house hold. I also wan tyu to see how the robots function in the sims for a similar experiance on empire os. Also there are a few different robot skins, the base robots should look like the regular sims 2 robots i belive."
- "actually i was in development of making the robots more human like and turning them to cyborgs so give me like a multi leveel tats to work on doing that i game as stephanie."
- "let me see interior of deons house"

**Added 2026-12-22 (his words):** "I think i got the pink robot from froma mod so see if you can find that to make it look likr the mod. also there are little cleaner bot you can make in sims i wnt to be able to make them ere also." and "all buildble items in sims should be buildble in empire os" [OPEN]
- The pink robot: find the mod, match its look with our own model.
- Little cleaner bots (and the other small bots) built at the station by him, not only by the lab's robots.
- Everything a Sim can build / craft in The Sims is buildable here: list them all from the games first, then station by station.
- CORRECTION (his words): "no sims 2 robot with the bow is the stepanies pink robot", then "i just said thats not the correct one": the Sims 2 Servo with the bow / pink dress is NOT Stephanie's pink robot. Still to be found; never assume one, show him pictures and let him pick.
- PICKED (his words): "its the pink plumbot mod", "the one with a single screen on the face and 2 spiken ears" = the pink Plumbot with one dark screen across the face and a pointed ear each side ("Kayla" in the Plumbots from TS3 mod, number 2 in the line-up): hot pink shell, pale stripe down the chest, silver round waist, black hips, big flared thighs, knee cuffs, heeled boots. This is Stephanie's pink robot.
- 2026-12-22, his words: "put the sism robot picture in drive so i can make sure it the right one, we dont have time ti work on people or robots right now". ROBOT AND PEOPLE MODELS ARE ON HOLD until he says so (first versions of pinky and servo are built by tools/characters/build_robots.py, not in the game). Carry on with the rest of Empire Hills.
- CONFIRMED (his words, 2026-12-22): "the one that says kayla is the right one, but the silver robot isnt the right one. Dions house look beautiful". Stephanie's pink robot = Kayla. The silver base robot (`servo` in tools/characters/build_robots.py) is REJECTED: when robots come off hold, show him Sims pictures of base robots first and let him pick; build nothing before that.

## STEPHANIE'S HOUSE: REDO FROM SCRATCH (owner, 2026-12-22) [TO DO, right after Dion's house is fully finished]
His words: "finish dions hous fully first. When you get to stephanie house, redo hers from scartch. big big modern house witha  lot of tech. she has a puppy, make sure she ahs a gardern in the back that is gowing monwy trees. the lab should have a secret hidden elevator to go down. big lab with different rooms testing area, work station, debriefing chnaging arae, shower, food court. the clones, spok and alien should have bedrooms in the lab, only stephanie malaysia, and robot can come upstairs to house. reeber the clone are like the powerpuff girls, one like blue the other likes green, that should show in their bedrooms. also he house should be by some water"
- [ ] New house from scratch: very big, modern, full of tech. By water (lake or shore), swimmable.
- [ ] Her puppy lives there (own bed, bowls, toys).
- [ ] Back garden growing MONEY TREES.
- [ ] Secret hidden elevator from the house down to the lab.
- [ ] Big lab with separate rooms: testing area, work station (the 4 robot stations go here), debriefing, changing area, showers, food court.
- [ ] Bedrooms IN THE LAB for the two clones, Spock and the alien. Clones like the Powerpuff Girls: one blue bedroom, one green bedroom.
- [ ] Access rule: only Stephanie, Malaysia and her robot (Kayla) may come up to the house; clones, Spock and the alien stay in the lab.
- Order now: Dion's house fully -> Stephanie's house and lab -> Jackie's -> the rest of the Hills.

## Amazon in the game (owner, 2026-12-23) [TO DO, LATER]
His words: "speaking of delivery car we need amazon in the game, later build".
- [ ] Amazon in the game. Only that and "later" are his. Ask him what he wants in it before building.
- Ideas of ours to offer him, not agreed: order from the phone, a van drives to his door and the driver leaves the parcel, he opens it into his inventory
  or home; a warehouse in the industrial district (goes with ports / factories); delivery driver and warehouse jobs; parcels stolen off porches.
- What is there already to build on: delivery vans double-parking with hazards (traffic), the phone, stores.

## A.I.S.H.A.: her own city apartment, out of the office, his lawyer, playable (owner, 2026-12-23) [TO DO]
His words: "Also give aisha an apartment in the city too. Take her out the office. Shes my lawyer and a playable charcater".
- [NOT STARTED] **Her own apartment downtown**, a real one inside and out like the other homes (goes with A.R.A.'s and DeAndre's city apartments, section 3).
- [NOT STARTED] **Out of the office**: no booth, desk, breaks or meetings on the office floor; her days run from her own place.
- [NOT STARTED] **She is his lawyer**: her card, talk and pie menu say so; her real chat still opens from her figure and the phone.
- [NOT STARTED] **Playable**: on the household bar / switch list, with her own needs, home, money and friends.

## Wayne Manor and the Batcave: REBUILD (seen in pictures 2026-12-23) [TO DO]
Only MOVED on 2026-12-22, never rebuilt; wrongly told him they were done. Batcave (`places_a.js` buildCave) is still box rock walls, cone stalagmites, a box Batmobile, plain
suit cases, and the sky shows over it. The manor (`estates.js`) is one hall with no other rooms, block hedges and lamps, a fairy-tale castle roof. Pictures: `shot-wayne.mjs`.

## THE MANOR AND THE BATCAVE LIKE THE ACTUAL ONES (owner, 2026-12-24) [REBUILT, not published; pictures in Drive; his look awaited]
"the manor and batcave need to be like the actual manor and batcave. look up what you need." This replaces "our own design" for these two places (models are still built by us, no copied files).
Looked up (Wikipedia Batcave / Wayne Manor, dc.com trophies, ifanboy history; pictures of the comics' house and of the houses in the films):
- Manor: Gothic, grey stone, sharp straight gables, a big square battlemented tower, a round turret with a cone roof, tall chimneys, mullioned windows, a rough stone wall round the grounds, gate piers with
  the WAYNE name; inside the two-storey hall with its gallery, the study with the grandfather clock (10:47, the time his parents died), portrait of Thomas and Martha, the piano, a bust of Shakespeare.
- Cave: stairs cut in the rock down from the clock; decks and bridges over deep water; the computer on its own raised deck; the car on a turntable over the drop, out through the waterfall; suits in glass;
  Robin's case ("A GOOD SOLDIER"); the full size mechanical T-rex, the giant penny, the giant Joker card; lab, medical bay, gym, workshop; the river dock and boat, the plane; bats, stalactites.

### Added by him while the cave was being rebuilt (2026-12-24)
- [x] **Chess with Doom: he controls his own moves** (done 2026-12-24, not published) ("when i play chess with doom i want to be able to control my moves"). Tap the piece itself, drag it, or arrow keys + Enter; he picks what a pawn becomes.
- **Every film / TV batsuit (1992-2022, Justice League too), wearable from the case: NOT built.** Those are other people's copyrighted designs and we do not copy them; he was told. He does not want original suits in their place (2026-12-24: "i didnt ask for original suits"), so do not make any. The suits already in the cave stay as they are.

## The city apartments: four different buildings, all fancy (owner, 2026-12-23) [TO DO]
"Dont have them all in the sam building but they all can have fancy apartments": A.R.A., A.I.S.H.A., Koby (India, Isaiah), DeAndre (Kiara, Amara). Each in its OWN building in the city
(own lobby, look and view), every one a fancy apartment, each to its owner's taste.

## The Savage Land, seen in pictures 2026-12-23 (`shot-savage.mjs`) [TO POLISH]
Plays through, but: the ground is one flat olive colour in the jungle, volcano rock meets it in smeared dark patches (also by the lake), low fern leaves are plain diamonds.

## SAVAGE LAND: DO IT ALL OVER (owner, 2026-12-23) [IN PROGRESS, FIRST]
"This looks absolutly yerrible. The models are terrible. The savage land looks terrible. Do it all over That is not the leve of quality, depth attention to detail, and realism we have been working withb"
Every model (dinosaurs, trees, plants, rocks, hut, tools), the ground, water, volcano, light and air: remade at the level of Dion's / Jackie's houses and the A.R.A. render. Rules of play stay.
Bar for each piece: a close-up at real size that he would accept, looked at before it goes in the game. NOT done until he has seen pictures and says so.

## ORDER (owner, 2026-12-23, his newest): 1. Savage Land redone  2. Latveria done  3. Gotham done (with Wayne Manor and the Batcave rebuilt)  4. "Then the other stuff" (memory, apartments, bigger Marches...)
"Fix that, I want Latveria and Gotham done after. Then the other stuff." Also "stop rushing": one piece at a time, each held to a close-up.

- STANDING (2026-12-23): "i need picture of everything going forward": every finished piece goes to him as a picture, as it finishes.

## S.E.L.E.N.E. makes marketing campaigns and ads (owner, 2026-12-23) [IN PROGRESS, FIRST: he said "Build 1 and 2"; branch feat/selene-campaigns in .wt/selene]
His words: "i need selene to be able to make marketing campaigns and ads etc. i think jarvis connected eleven labs but is there another way other than higgsfield". Told him: ElevenLabs creative is built (`server/elevenCreative.js`) but not signed in; fal.ai is the pay-per-clip option; offered every brand + one whole campaign in one ask.
Then: "can she use canva alternative?", "there has to be some type of open source alternative for both". Offered: Penpot (open source, official AI connection) for editable designs, and a free ad-video maker on his server (photos, moving text, music, voiceover); realistic AI clips stay pay-per-use. Waiting on his go.

## TALK TO CLAUDE THROUGH A.R.A. (owner, 2026-12-23) [NEXT, RIGHT AFTER S.E.L.E.N.E.'S ADS]
"can i have ara talk directly to you?"; "jarvis just isnt performing the way i want. I tell him to fix something and he breaks it. I tell you to fix something and it gets done. so i think i want to be able to talk to you through ara when i cant talk to you directly myself"
Told him: "tell Claude ..." goes to a Claude session on his server (not J.A.R.V.I.S.), works with this chat closed, starts with these notes, his rules and where each job stands, checks its work before saying done; A.R.A. passes his words exactly and brings back the answer. It is not this same chat. FIRST look at J.A.R.V.I.S.'s recent failed fixes to see why they broke, so it isn't repeated.
Why J.A.R.V.I.S. underperforms (his last 60 jobs read 2026-12-23, told to him): (1) his words are retold by A.R.A. then the front desk (Sonnet) before a job sees them; (2) every job starts cold on a new branch, #491/#492 built the same map at once; (3) jobs check the task as written, not what he meant (overlaps took #519, #522, #527); (4) ~18 of 60 were automatic self-fix jobs (effect on behaviour is a guess, not proven); 7 of 60 died before starting.
2026-12-23, his words on the Claude line: "i dont want aras path to end up like jarvis". Then: "no rules yet" (he typed "o rules yet"): nothing about how this line works is decided; do not build it or write rules until he says.
AGREED 2026-12-23 (plan only, NOT built, wait for his "build it"): J.A.R.V.I.S.'s workers, and later A.R.A.'s line to Claude, run like this chat: (1) on the Replit workspace with his files, models, Blender; (2) his exact words; (3) one conversation that keeps going; (4) workers start as copies of it and report back into it; (5) he can correct it live; (6) same folder, see each other's changes, the file being edited is locked; (7) everything tested together and looked at. Start with 2 workers, add more if the workspace holds. He still says push. First: can the workspace stay awake, and the cost (ask him before paying). Existing separate branches get combined into one first; ask before dropping any.
His warning: this changes earlier fixes ("like the integration check and maybe others"). Before building, list every one it touches and tell him keep / change / remove; remove nothing without his yes.
How he wants answers: short, plain, basic ✅/❌ chart only when he asks.
2026-12-23 GO from him: "yes my jobs always go first, change whatever you need to change". Only J.A.R.V.I.S. gets this setup; he still hands things off through A.R.A. (she passes his exact words, the answer comes back through her). His jobs always first; J.A.R.V.I.S.'s own jobs only when nothing of his waits, and they pause for his. Old way stays until the new one has worked on a real job.
Awake test 1 (no keep-awake) started 2026-12-23T22:01:59Z: .tools/awake-test/beat.log, one line a minute; a gap = asleep. He closes Replit about an hour. Test 2 = same with the server pinging this workspace's address.
2026-12-23 5 PM ET: "we dont have time for that right now. lets save this, finish selene and get back to the game." J.A.R.V.I.S. rebuild PARKED until he brings it up: awake test stopped before it ran (rerun .tools/awake-test/beat.sh; ~an hour with Replit closed). Findings: the workspace sleeps when closed and no current Replit setting found to stop it; an always-on 8 GB Replit VM lists at $50/month (check files survive a restart; never buy without his OK). ORDER NOW: finish S.E.L.E.N.E.'s ads, then resume the game.
2026-12-23 evening: S.E.L.E.N.E.'s ads FINISHED and saved (branch feat/selene-campaigns, 3 commits, db1487ad), NOT pushed: he hasn't said push yet ("save this too, i may need higgsfield then"). He may want Higgsfield for realistic AI video of people (it costs credits: ask before using). Before relying on it live: [AD_VOICES] first (does the server's ElevenLabs key allow listing voices?), then one real voiced video. Logos: white name on transparent, invisible on white. NOW: "continue with the city fixes".
2026-12-23: "when i said crash i was talking about the car, not the game": his crash reports mean the CAR (breaks when he gets in, hits from feet away, invisible thing after the bike).
For the parked J.A.R.V.I.S. plan (found 2026-12-23): on the workspace, /home/runner outside /home/runner/workspace is kept in MEMORY (~/.claude, ~/.empire-bin): Claude's conversation and notes there may be lost when the workspace sleeps. One conversation that lasts must be stored under /home/runner/workspace (a copy of this one: .tools/claude-keep/). Same for this machine's memory: big files in /tmp or ~ take RAM from the game tests (Chrome moved to .tools/empire-bin, linked).
2026-12-23: the next-task list (queue) goes all the way LEFT, above the mini map (it was toward the middle). Asked why only some screenshots show the map (indoors it is hidden).
2026-12-23: "keep the map on indoors too".
2026-12-23: car TOP SPEED: leave as it is now (sedan 58, SUV 54, coupe 72 mph); raising it (offered 120 / 110 / 160, with the city loading further ahead and steering / brakes to match) is one of the LAST things, unless he moves it up.
2026-12-23: "while you wait continue with the rest of the game" (Latveria next, then Gotham).
2026-12-23: "Now i want you to give me christian poweers fro marches. Look them up also": HIS OWN powers in the Marches, taken from scripture and looked up (not Doom's sorcery). God's power given to him, never magic; he never kneels or bows.
2026-12-23: "put those powers in a note for me": Drive note "Christian Powers for the Marches" (the agreed list to build from: 10 to use, 3 always on; KJV verses checked). He has them all from the start, stronger with levels; gold and white, never green; he stays standing. Follow his changes to that note.
2026-12-24: "Can we add an animation where i take out and open the bible before i use the powers": every one of his powers in the Marches starts with him taking out a Bible and opening it, then the power comes. Real modelled book (cover, pages that open), light from the pages. Add to the Drive note.
2026-12-24: "Niv": his Bible and every verse in the Marches are the NIV, not the King James. Update the Drive note too. Quote only the called verse of each (short), with the publisher's notice.

## S.E.L.E.N.E.'s video ads (owner, 2026-12-24): NOT STARTED, waiting on when
"thats how we can make our ads, ive seen people have real people in their videos as bystanders you dont need higgsfield". Videos written in code (moving text, graphics, product, music, ElevenLabs voice, MP4) over free stock footage of real people as background (check each clip's licence; never shown as customers or endorsing). First sample offered: a 15-second Blessed Visionary ad.
Then (same night): "we use jackie as our person or one of our personas, you would just code them in". So: our own 3D characters (Jackie first, S.E.L.E.N.E., A.R.A.) animated in the ad, their own voices, wearing the shirts; stock clips only for background if at all. Sample = 15 s Blessed Visionary ad with Jackie, right after Latveria unless he says "ad first".
2026-12-24: he said "ad first". IN PROGRESS NOW, before the rest of Latveria.
2026-12-24: he put 12 Jackie pictures in Drive Claude code/Jackie (1FOt9eUMp8t1wdmHbJv1RfJMksJT_k76e); 3 saved in private-photos (jackie-face-red, jackie-black-hair, jackie-full-body), ten are over the 10 MB connector limit. Tattoo sleeve is on her LEFT arm (the pictures show it), freckles, light brown/hazel eyes, gold heart necklace.

## SPAR WITH BATMAN; NO TITLE UNDER HIS NAME (owner, 2026-12-24) [DONE 2026-12-24, part of Gotham]
"let me be able to spar batman too and take off the tactical stratigist title from him".

## HIS GOTHAM OUTFIT (owner, 2026-12-24) [DONE 2026-12-24, sword and mask from his photos included, part of Gotham]

- Also (12-24): "thats a sword im holdin on my other hand make sure that gets added. ill send what t looks lik in a little"; "it should attach o my left side not the right like te oicture". The photo is a mirror shot (rear camera): image left = HIS left. So: sword on the LEFT hip, pack on the RIGHT hip, long sleeve on BOTH arms (his word 12-24: "both my arms should have sleeves"), watch on the RIGHT arm, silver zip pocket on the LEFT thigh. [WAITING for the sword picture; everything else goes ahead]
"i put a picture in drive this is my gotam outfit i should be able to change into. black glasses and a gas mask too. have it in the sui case and i can put it on when i go there"
- modelled from his photo (photo stays in private-photos/, never committed); black glasses and a gas mask that go on and off; its own case in the Batcave with the
  family's suits; changed into there and when he goes to Gotham.

## PLAYING THE LIVE GAME: HIS LIST (owner, 2026-12-24) [built and saved here, NOT published: needs his push]
His words, then what was done. Publish only on a new yes. "mo apk": no APK for any of it.
- "take off the on screen fight mechanics… im am going to control everthing fro my keyboard or controler": no fight buttons anywhere (`test-no-buttons.mjs`).
- "i should be able to go anywhere with the camera": free camera (V, R3) flies over the whole map, places are drawn round it (`holdView`, `showAreas`, `test-cam-game.mjs`).
- "still very laggy… i need everything we can do about lag done": still.js, ktx.js photos dropped once uploaded, packed interiors; Phone › Settings › Test how smooth it runs keeps the proof.
- "wen i press car… it needs to get delivered to the nearest road": the car comes, he walks to it and gets in himself.
- "why am i teleporting there. i should be abke to drive on the highway. no cutscense": no loading between places (only the Savage Land's boat and the Marches).
- "no barriers on the grass", "No barriers at all": `land.js`; only water and real buildings stop him. Canyon Bridge to the houses on the far hills.
- "if ii dont turn engine off when i get out car it should stay on": it does, lights too.
- "player should not be able to walk throu car or other objects": `test-solid.mjs`.
- "there should be no play as other charcaterr button in pie menu"; "i shouldent have to click social just to get to the real pie menu": both gone.
- "reapir car doesnt work, says i only have $500… when i hae more": the game spends its own game cash, never his real wallet or bank; it says so now and his game card can pay the rest.
- "game just randomly had a loading screen": the edge signs' trigger is gone; if the tablet runs out of memory the restart log now says where.
- "every caracter shoud be playabel in my house holds. seperate from who ive played and evry person in the game": two lists in Households.
- "what are these random staffs… the stck out the ground and say locations": the travel signs and job sign posts are gone (jobs are in the Life panel; only the Savage Land boat keeps its sign).
- "gotahm waypoint not showing on mini map it says ti go somwhere else": one gold line the whole way by the real roads, pin on the place (`areaMap.js` country, `miniMap.js`, `test-waypoint.mjs`). Bay Road is new: there was no road to Gotham.

## NAMES AND NEW PEOPLE (owner, 2026-12-25)
His words: "im goin to update some names, deondre girlfrind is Payton Forte. Daughter name is Kasey Forte-Lyman. They have a a robot from stephanie. Stephanie mom name is Joanne. Stephanie clones names are Stephanie 2.0 and Stepahnie 3.0. Add Marceline Abadeer, shes a vampire, she has a daughter (not biological) named Tala. Shes not a vampire yet. Marcelie has a crew with her and lady named prisha that she turned. Koby name is Kobe and india last name is livingston. India sister name is liz ivingston. Add Joaquin le Chien and his wife Caitlyn le chien. joaquin had an affair with Rubi rose and they have a daughter named Alysha. His wife doesnt know . Joaquin is a producer at dion record lable. Payton has a twin sister named Tayran Forte and their mom name is Millie Cortes. Payton and tayan have same father but they have another baby sister named hande cortes that ahs a differnet dad."
- Ids stay the old ones in code and saves (kiara = Payton, amara = Kasey, kiana = Tayran, denise = Millie, koby = Kobe, imani = Liz, elisa = Joanne, clone_blue / clone_green = Stephanie 2.0 / 3.0); only the names he sees change.
- [BUILT 2026-12-25, checks running, not published] Names, family tree, twins / half-sister, Livingstons, the le Chiens, the secret (`HUSH`, `sim.js`: playing Caitlyn, nothing links Joaquin to Rubi or Alysha), DeAndre's robot (`robots.js`), Stephanie 2.0 (blue) and 3.0 (green).
- [NOT STARTED] Marceline, Tala, Prisha and the crew: faces, a home, being a vampire in play. Dion's record label as a place with Joaquin working there. Bodies for all the new people.
- HIS ANSWERS (2026-12-25): "they are all toddlers, tala is a kid" (Hande and Alysha toddlers, Tala a child); the crew: "yes" (taken as Prisha is the crew); last names Abadeer and Rose: "yes thats fine". MY GUESS, his to change: the robot is the butler model.

## Owner, 2026-12-25 (order of work)
- "finish the city, we need record lable and strp club" → [IN PROGRESS] Dion's record label (`label`, Joaquin produces there) and Dion's club (`crown`), downtown, walk-in.
- "then put the packs in the ame" → [NEXT, right after the two buildings] the Sims packs he said "add all" to (PROGRESS.md "Sims pack comparison"; section 16 above): everything still NOT STARTED / PARTLY there.
- "save sabage land for later lets focus on these first" → [ON HOLD, by his word] the Savage Land and the dinosaurs. Where it stands: raptor (head he approved) baked in assets/models/creatures, not yet put in the game (`node gen-fronts-catalog.mjs; bash try.sh creatures raptor`); triceratops sculpt `tools/creatures/trike.py` at its third look (`out/creatures/trike2_*`), not baked; Savage Land fixes in `src/savage.js` written, not checked in the game; findings on the green strip and black trunks in `out/probe-sv.txt`.
- 2026-12-24 8:56 PM: Drive "Claude code/comparison": "That what our gae looks like now and this si what i want it to look like" → [IN PROGRESS: "do a street and show me", no PC, no rental; ONE street in the present game, before/after to Drive, label/club/packs wait for his verdict] he means GRAPHICS and REALISM overall (materials, models, people, cars, trees), NOT lighting: "no lightng is going t amke our game look like that. when i say look like that im talking graphixs, realism, etc".

- 2026-12-25: "seperate the club and the strip club. the velvent crwon can be the trsip club but take out the dance floor and put it in the regular club" → [IN PROGRESS] the Crown = the strip club, no dance floor; Afterglow = the new nightclub downtown with the dance floor.
- 2026-12-25: "look up real examples of thes places if you need eference dont just guess"; "i dont want to have to go over anything again. insidesa and outsides need to be al out"; the Drive "comparison" photo: "thats what everything should look like" → [STANDING] every place, in and out, is held beside out/compare/target.jpg before it is called done.

- 2026-12-25: "i want tyou to check your work after you finish something and give it a grade. if its less than an A redo it until ut is an A+" → [STANDING] each finished piece: pictures, held beside target.jpg and photos of the real kind of place, graded on materials, detail, light, fullness, people, faults; redone until A+; the grade and what cost points are told to him. Crown at the start of this rule: outside C, inside D.

## Romance, beyond the bed scene (offered 2026-12-25, his answer: "that can be last just focus on the game")
He asked for WickedWhims (explicit) with blur: told no, blur does not change it. Offered instead, base-Sims style: slow dance, couch, longer kiss, led by the hand;
hot tub / steamed shower / fogged car seen from outside; cuddle, morning-after moods, texts; getting caught, jealousy, gossip, exes. LAST, after everything else.

## Order of work after the outsides (his words, 2026-12-25)
"then i want you to do cars. we need dealerships, real cars but chage them like gta, cars of all times, then i want you to work on the gts style stuff we
talked about." So: (1) all the outsides, (2) cars: car dealerships you walk into and buy from; cars based on real ones but changed the GTA way (own shape
details, own names and badges, never a real logo or name); ALL TYPES (he corrected "all times" to "all types"), plus some cool old ones; (3) the GTA-style list above ("Crime, police,
people and weapons, the GTA 6 way" + taxi / Uber and the minimap, section 0e), (4) romance. INSIDES are done WITH the outsides, place by place (his change, 2026-12-25 night: "lets d insides tooit dont make sense not too since your alrady doig outside").

## Offroading in the mountains (owner, 2026-12-25 night)
His words, with a video (x.com/rewind02/status/2136442300293120332; frames in `out/compare/offroad-ref.jpg`): "we need something like this in the game i love offroading / i want
to see all the suspenion of the truck, movement etc"
- [NOT STARTED] **The truck:** a lifted crew-cab pickup of our own design (no real maker): roof rack, bull bar, big mud tyres. The suspension is modelled and seen working: every wheel
  follows the ground by itself, coil springs squeeze and stretch, shocks slide, control arms and the rear axle swing, driveshaft turns, the body rolls, dives and squats, tyres bulge.
- [NOT STARTED] **How it drives off the road:** each wheel its own spring, grip by ground (dirt, mud, rock, grass, water), wheel lift, bottoming out, getting stuck and spinning, low
  range and locked axles, dust, mud thrown up and staying on the paint, ruts and tyre marks, splashes. Cameras that show it: low beside the wheel, chase, hood.
- [NOT STARTED] **The place:** a rough trail with ruts, rocks, fallen logs, puddles that mirror the sky, a creek to ford, climbs; tall pines with sun shafts and mist, ferns, yellow
  bushes, fallen leaves, mushrooms, long grass that moves; out on foot to a lake under snowy peaks with waterfalls and deer.
- When: cars step of his order (after the places and lag), unless he moves it up. Our own design; the clip shows the quality, not a copy.

## GTA 6 comparison (owner, 2026-12-25: "just like we looked at sims to see what we dont have tat they have i want you to look at gta 6 and do the same")
GTA 6 came out 2026-11-19. Read: Wikipedia, Vice, allthings.how, timesaver.gg, gameleap, gamerpapers (they disagree on small things). Ideas only: every name, model, icon and joke
here is ours. **SAVED ONLY** (his answer, 2026-12-25: "no, just save that. continue wit the city"): start nothing here until he says.
**We have it or it is built, some still to be tested:** weapon wheel, two long guns (one slung), trunk storage; six stars, police who search for what they know, witnesses, surrender and cells;
robbing shops and people, fences, lost cash; helicopter; gangs; taxi / ride app; round minimap; dense traffic; car damage; playing several people; weather; fishing, boats, jet skis,
hoops, tennis, golf; dealerships. Ours and not theirs: real talking personas, a whole life sim, homes to build, five other worlds, romance and families.
**Missing:**
1. Cars: [ ] ways to steal a parked one (window, slim jim, hot-wire, key cloner) with alarms and trackers; an app that scans a car (lock, tracker, worth) [ ] fuel and gas stations that also fix the
   car [ ] mod shops, respray that loses the police (on the cars list) [ ] garages to buy, car delivered or recovered by phone, impound [ ] push a stuck car, shot tires, crash camera [ ] real
   difference in handling by drive, tires and suspension (goes with the offroading) [ ] dirt bikes, airboats, e-scooters.
2. Races and stunts: [ ] street races day and night with crews [ ] dirt track / mud club, medals [ ] stunt jumps [ ] drone courses [ ] base jumping and parachute [ ] planes and helicopters he flies.
3. The city alive: [ ] things that happen on the street by themselves (stick-ups, arrests, breakdowns, odd characters) he can join or walk past [ ] strangers with a string of small stories
   [ ] a social app of the city's own posts and videos that point at things really happening now [ ] buildings that open: many more small insides [ ] drive-thrus.
4. Himself: [ ] body changes with food, gym and sleep [ ] gym with real sets [ ] barber, tattoos, nails, shaving at the mirror [ ] sweat, sunburn, sand and wet clothes [ ] a reputation by how he acts
   (careful / violent) that people react to.
5. Money: [ ] cash on him, bank, ATM; carried cash lost [ ] big planned jobs with a crew: armoured van, jeweller, bank (the bank is on the crime list) [ ] odd jobs: debt collecting, repossessing, package flights.
6. Things to do: [ ] pool as a real game, mini golf, arcade and console games, boxing / wrestling, shooting range medals [ ] scuba and wrecks, hunting, birds and animals to spot, zoo.
7. Phone and media: [ ] camera and photo mode [ ] car radio with stations and podcasts (his own songs and shows), TV shows of our own.
8. Fighting and moving: [ ] slow-motion aim, limb hits and disarm [ ] real falling bodies (ragdoll) [ ] break glass and cover [ ] dive, crawl, carry a body [ ] binoculars.
9. Secrets: [ ] hidden places, legends and jokes of our own all over the map.

## Bandana, no heists, areas by income (his words, 2026-12-26)
"i know we havent donclothes yet but we need to be able to put on bandana. also dont worry about the heists or big jobs. Also we talked about different income areas, we need that too. Study how real places work we have a lot
of open area in between some places, especial close to the city"
- [NOT STARTED] Bandana worn and taken off, before the clothes work. - [DROPPED BY HIM] heists, big jobs, the bank with a crew. - [NOT STARTED] areas by income; the open land between places filled, near the city first, from a study of real cities.

## Create-A-Sim rebuilt on two real bases (owner, 2026-12-26) — NEXT, right after the bandana and My Things, before Eastside
"i feel like creat a sim lacks the deatil you should have. Can we have create a sim open blender?" (told: Blender cannot run in the game or on the phone; the shapes are made in Blender and the controls live in Create-A-Sim) then
"i like that but, just make 1 male and female base for the editing so every new character starts from there but id be able to grab and drag or slide slider anywhere i want. Everything about create a sim needs to be A+, base blender models included,
they need to be better than ara and atlas. I need real characters. Were going for GTa 6 level realism."
**"Listen, i need you to go all out with the realism. Dont hold back because if the device. Give me what im asking for"** (owner, 2026-12-26): no triangle, texture or shader limit set for the phone's sake on the bases. Speed is solved afterwards with lighter copies at a distance, never by a plainer face up close.
- [ ] One MALE base and one FEMALE base (Blender, better than A.R.A. and Atlas: real skin, eyes, lashes, brows, teeth, hands, muscle). Every new character starts from one of the two.
- [PARTLY] Grab and drag anywhere on the face or body; sliders for everything as well; undo. (2026-12-26: the engine is done and tested, `pack-shapes.mjs` → `assets/sim/shapes.bin`, `src/shapeKit.js`, `test-shape-kit.mjs`: 343 sliders off 604 sculpted shapes, pull any point. NOT yet wired to a body or the Create-A-Sim screen.)
- [ ] Sculpted shapes (eyes, nose, lips, jaw, cheeks, ears), muscle and fat apart, skin (pores, freckles, moles, scars, wrinkles, age, undertone, make-up, tattoos), hair (fades, waves, locs, braids, afros, curls), beards, brows, hairlines, clothes that fit any body.
- [ ] One face finished completely and shown to him before the rest. This lifts "people wait" for Create-A-Sim and its bases only.
- "The inventoru should not be an app put an icone that opne sup on screen" (2026-12-26): done in code, `src/invUI.js`, dock icon + I key; the phone's My Things app is gone. Still to do: real pictures instead of the simple icons for small things.
- [ ] **"also in creat a sim make sure we can do everything the sims creat a sim allows too, name, walk , personality, etc. look it up for refernce. also make sure sliders touch everywhete on body, chest, titties, waist, calfs, shoulders, feet, ass, etc"** (owner, 2026-12-26). Chest and backside shape sliders are for adult characters only.
  - Checked 2026-12-26: all 13,380 skin points are moved by at least one slider (`out/dt/cover.mjs`); chest, bust, waist, hips, backside, thighs, calves, shoulders, hands, feet each have their own. Only one backside slider and one pelvis slider exist in the library: add our own (lift, width, roundness).
  - Sims 4 list off EA's pages: name, pronouns (he / she / they / own), physical frame, clothing preference, who they're attracted to, voice, walk, traits, aspiration, likes and dislikes, turn-ons / turn-offs, genetics from two people, outfits per occasion, base layers. NOT confirmed from a source (wiki blocked): exact walk and voice names, so ours are our own.
  - [ ] who they are (names, pronouns, age, attraction, voice, walk, traits that really change play, life goal, likes) [ ] outfits per occasion [ ] family: make a child, sibling or parent from two people [ ] relationships between household members [ ] skin details, tattoos, scars, make-up, nails, piercings, body hair
- [ ] **"in create a sim i need to be able to do all shapes and sizes. dont give me unrealist size restrction like the sims"** (owner, 2026-12-26). A slider ends only where the body would fold through itself (measured per shape in `pack-shapes.mjs`), never at a "normal" size. Height, weight, every part. Clothes, sitting, walking and doors have to work at the extremes too: test the biggest, smallest, tallest and shortest.
- [ ] **"for titties, they llways get this wring, i ahould be able to move them closer to the middle, fater apart, up, down, thicker etc"** (owner, 2026-12-26). Own shapes, each side alone or together: closer / apart, up / down, size, thicker (out from the chest), wider, taller, fuller on top or below, firm / hanging, pointing in / out, nipple size and point. Adults only (both bases are). Has to hold with clothes on and when walking.
  - "smaller, bigger, etc" (owner, same day): the size slider, both ways, each side.
- [ ] **"check all those for ass too. these are important"** (owner, same day): bigger / smaller, closer / apart, up / down, thicker (out the back), wider, taller, fuller on top / below, firm / hanging, rounder; each side alone or together.
  - "i feel like 5 isncges is too short" (owner, same day, on how far the ass goes out): ends raised; no low stops anywhere on chest or ass.
- "let me see man and woman when they finish" (owner, 2026-12-26): send pictures of BOTH bases (Drive › Claude code, and tell him).
- **"also jiggle physics, idk when that foes in nut i know we talked about it"** (owner, 2026-12-26). When: with the bases' bodies, straight after the faces, before the new Create-A-Sim screen.
  Real soft-body follow-through on chest, ass, belly, thighs, arms (and hair, earrings): springs driven by how the body really moves (walk, run, stairs, stop, turn, dance, fall), heavier = slower and
  further, firm = less, held by what they wear; sliders for how much and how firm, each part, off to a lot. **"just on the females not males"** (owner, same day): women's bodies only. Adults only. Same per-frame layer as src/walkStyle.js (reset before the mixer, apply after).
- "Is this the max? round and thick are not round or thicj at all" (owner, 2026-12-26, on the chest sheet): rebuild round / thick / bigger as a real ball shape, not a cone; show part way AND max on the next sheet.
- "I feel like theyre still off. do some research for referece" (owner, 2026-12-26, chest sheet 2): real measurements and proportions first, then rebuild; same for the ass.
- "much better. let me see the ass one if you have them" (owner, 2026-12-26, chest sheet 3 liked): send the ass sheet, part way and MAX.
- "Not bad but lets do some reference research fir this too" (owner, 2026-12-26, ass sheet 1): real shapes, anatomy and measurements first, then rebuild and resend.
- "beter, think ill have to play with the thighs too in order for it to look real" (owner, 2026-12-26, ass sheet 2): a full set of thigh sliders (thicker, inner / gap, outer, front, back, top, above the knee), each side, matched to the ass; thighs follow a bigger ass by themselves but can be changed on their own.
- "its fine, i think certain one ill have to play with in creat a sim" (owner, 2026-12-26, thigh sheet): chest / ass / thigh shapes accepted; stop polishing them, he tunes them himself in the creator, so every one of these sliders must be in the new Create-A-Sim screen. Next: the two faces, then bodies, then that screen.
- "the thigh slider is differnt frim ass right liek i can put each to were i want?" (owner, 2026-12-26): ass and thighs fully independent; "thighs follow the ass" must be its own on/off switch in the creator, off = the ass slider never moves the thighs.
- "Thes elook good for B+, lets keep improving them" (owner, 2026-12-26, the two faces).
## HIS ORDER BEFORE BED (owner, 2026-12-26 ~4 AM UTC): work through the night, do not stop
"ok after create a sim, finish the partly dones, amke sure a gunstore is in the game and you should be able to find weapons around the map in random locations. then do the not stsrated in order. Go allout on eeast side so we can do it first try. some of the houses should be purchasable dont worry about interiors. im going to bed, dont stop. pictures aftre you finish stuf"
1. [ ] Create-A-Sim finished (faces, bodies, soft body on her only, the new screen, everything the list has).
2. [ ] The partly dones: bandana graded, inventory (lamp, book, real pictures, icon), gym / piano / painting / pool done for real, store robbery full run.
3. [ ] A gun store in the game (check it is there, reachable, on the map) and [ ] weapons to find at random places around the map.
4. [ ] Not started, IN ORDER: Eastside + the other income areas (ALL OUT, right the first time; some of its houses can be BOUGHT; no interiors), pets, house parties, weddings, sickness, old age and death, chores, bills, gardening, festivals, karaoke, stadium, museum, small stores, camping, spa, wildlife, fame, photo mode, businesses, dating app, vampires, music and city sound, barber and tattoos.
5. Pictures to Drive > Claude code after each finished thing. Nothing published without his yes.
6. [ ] **"also creat a sim needs a modern ui upgrade too. similar to sims"** (owner, same night): part of step 1. The sim big in the middle, clean icon tabs, tap / drag the body part itself, live preview, undo, randomise. The way it works like the Sims, our own look and icons.
7. "ifferent guns dhould be able to be found around map too" (owner, same night): all seven guns turn up, two finds in three are guns, no repeats in one part of town on the same day (finds.js).

## Cars: real ones only (owner, 2026-12-27)
"your missing the most important part. Real cars only. change name and few things like gta does" → every car from one real car, recognisable at a glance, own name and badge, a few details changed. [NOT STARTED, after Eastside]
"do everything in that exact order … one pass better be an a+ then keep going … keep going dont stop"; "one pass on eastside thats it".

## 2026-12-27 (owner, while the extras were being built)
"there's a glitch where you repair car and it's still smoking and damaged. also add the mod shops around the map. one you do the remove self repair feature
i want you to researh all sims 4 mmods and include anything we dont have. Aterr you finish what your doing"
- [ ] FIRST: a repaired car must stop smoking and lose its damage.
- [ ] Mod shops around the map (no longer on hold). Once they are in: repairing a car yourself goes away, the shops do it.
- [ ] After the work in hand: research the Sims 4 mods, list what we do not have, build it.

### Sims 4 mods: what they add that we do not have (researched 2026-12-27; ideas only, our own code, words and art, nobody's files)
Sources: https://findingdulcinea.com/best-sims-4-mods-you-need/ , https://thecozygameshub.com/blog/best-sims-4-mods/ , https://simscommunity.info/2026/02/23/20-essential-the-sims-4-mods-2026-edition/ ,
https://ofzenandcomputing.com/all-adeepindigo-sims-4-mods/ , the "Extensive Index of Sims 4 Mods" document (docs.google.com/document/d/12zld_vXH2UXELLkABDjFnu3WDNGaZuExUr_DIrkR9D8).
(We already had: loans, credit score, card, weekly home bills with shut-off, illness, attraction, funerals and heirs, fame, own businesses.) Counted against src/ by searching for each. Tick when built, tested and looked at.
- [RULES + PANEL DONE 2026-12-27, not seen in the game yet; `src/moreLife.js`, `src/moreUI.js`] **Bank and bills** (banking / bills / insurance / taxes mods): checking and savings with interest, credit score, card, loans and mortgage with a schedule, separate utilities by use with shut-offs, health / home / car insurance, tax day, unemployment and benefits
- [RULES + PANEL DONE 2026-12-27, not seen in the game yet; `src/moreLife.js`, `src/moreUI.js`] **Odd jobs and work life**: a board of day jobs with their own tasks and pay, freelance work, layoffs, career counselling, more careers
- [PARTLY 2026-12-27: check-ups, dentist, eyes and glasses, flu jab, therapy in `src/moreTown.js`; left: long-term conditions, surgery, a clinic to run] **Health**: catching things, allergies, long-term conditions, prescriptions, dentist, eyes and glasses, therapy, surgery, a clinic to run (hospital exists)
- [RULES + PANEL DONE 2026-12-27, not seen in the game yet; `src/moreLife.js`, `src/moreUI.js`] **How people feel**: first impressions, attraction and compatibility, grudges and feuds, memories that come back, moods that last and fade, fears, dreams and nightmares, diary, more traits, birthday sign
- [RULES + PANEL DONE 2026-12-27, not seen in the game yet; `src/moreLife.js`, `src/moreUI.js`] **Life events**: invitations from friends and family (brunch, barbecue, spa day), people turning up for birthdays and funerals, grief, burglars, power cuts, random drama, accidents
- [PARTLY 2026-12-27, `src/moreLife.js`] **Family**: foster, babysitter, daycare, allowance, curfew, discipline, chores for kids, custody and support after a split, retirement and pension, wills and funerals
- [PARTLY 2026-12-27, `src/moreLife.js`] **School**: preschool, private school, after-school teams, dances, science fair, school trips, summer camp, university applications, essays and scholarships
- [PARTLY 2026-12-27, `src/moreLife.js`] **Phone and fame**: photos and posts with followers, comments and sponsors, podcast, news app, book tours
- [PARTLY: driving test] **Getting about**: driving licence and test, passport, subway, flights with a ticket
- [ALREADY OURS: groceries, recipes, leftovers; left: thirst, food trucks, drinks that do something] **Food**: groceries needed to cook, thirst, more recipes and a cookbook, food trucks, drinks that do something (21 and over)
- [PARTLY 2026-12-27, `src/moreLife.js`] **Hobbies**: lessons and recitals, pottery, knitting, book club, flea market and thrift, collecting, crosswords
- [PARTLY 2026-12-27, `src/moreLife.js`] **Town**: charity and volunteering, elections and mayor, protests, club memberships and entry fees, new holidays and New Year resolutions
- [ ] **Supernatural** (on the Later list already): vampires, werewolves, witches and fairies, mermaids, ghosts and seances, zombies
- Already ours: population that lives by itself, pregnancy and birth, ownable cars, gangs / police / courts, height and body sliders, arcades, build tools, robots, school, university, restaurants, weather, pets.
- Not built, told before: explicit content, teen pregnancy, serial killer / gore mods as they are.
- Left out as fixes for Sims 4 itself: bug fixers, cheats, search bars, load-time mods.

**2026-12-27 night, the mod shop:** he asked "what does the mod shop allow you to custmize?" and, after the list, "ad nything gta 6 allows that we dont have".
- [ ] Everything GTA 6 lets you do to a car that our mod shop does not have yet, added to our mod shops (looked up first; our own designs, no real names).
  What GTA 6 has (guides read 2026-12-27: meowdb, outputlag, keengamer, neonlightsmedia) that ours lacks, to add to `src/mods.js` / `modPlay.js` / `drive.js trim()`:
  - [ ] Ready-made full builds, three steps each: street, muscle, luxury, donk, off-road, lowrider, retro
  - [ ] Paint: glitter, colour flip, brushed metal, a second colour, any colour, put the factory paint back
  - [ ] Stripes, liveries, wraps, decals (our own designs); take them off
  - [ ] Licence plates: style and own words
  - [ ] Underglow bought front / sides / back separately
  - [ ] Body: hoods and hood pins, front and rear bumpers, splitter, canards, spoilers and wings, side skirts, mirrors, exhausts, lights, trim; roof rack / winch / tow hitch / snorkel / bash bar / side steps / antenna on trucks
  - [ ] Performance: intake, supercharger, transmission (3), nitrous boost he can fire
  - [ ] Wheels: rim style, rim size, tyre type (street, performance, slick, off-road, whitewall), brake caliper colour, ride height up as well as down
  - [ ] Inside: seats, colour and material, stitching, trim, steering wheel, shifter, roll cage
  Already ours: paint and 6 finishes, rim colour, underglow, tint, engine, turbo, brakes, lowering, armor, horn, repair.

**2026-12-27 night, how they fight in Gotham:** a film clip (x.com/aji35mm/status/2137121676001194033; stills in `out/batfight/`, not committed) and "can we have batily hm fight like this in gotahm". Then, about my plan: **"no. i dont want you to recreat the scene. I said have them fight like that"**. So NO warehouse, no scene, no copied story: only the way of fighting, in the Gotham fights there already are.
- [ ] Batman goes from man to man without stopping: heavy punches, elbows, knees, blocks, arm locks, throws into walls and the ground, both bodies really touching. The men come at him together and react: stagger, are slammed, stay down. Weight and speed in every hit. He himself plays as he does now. Own moves, no gore. `combatSim.js` / `gothamPlay.js` / `fightBody.js`. After clothes, his car and the mod shop.
  Then: **"and look up how the rest of the batfamily fight and put it on each one too"**: every one of the family fights in their own way, looked up first.
  Looked up 2026-12-27 (told him; * = my call where sources were thin):
  - [ ] Batman: the bruiser; close in, elbows, knees, heavy fists, arm locks, throws, slams, straight on to the next man
  - [ ] Nightwing: the acrobat; two sticks, fast strings, flips, spinning kicks, never still
  - [ ] Batgirl (Cassandra): reads the body and slips a swing by an inch; one or two exact hits and he is down*
  - [ ] Robin (Damian): fast, aggressive, leaps and spins after Nightwing's manner; legs, and jumps to reach heads*; keeps his sticks
  - [ ] Selina: whip to trip and disarm, then claws and kicks, then out of reach again
  - [ ] Batwoman: army and boxing; tight guard, straight combinations, takedowns
  - [ ] Huntress: crossbow from a distance, never a gun; staff and hard strikes up close

## Clothes, the whole thing (owner, 2026-12-27 night)
- [ ] "put blessed visionary cl;othes in the game" : his real shirts from his shop, on men and women, every body type.
- [ ] "we are going to do th whole clothing thing npw then. what i want you to do is look at sims 4 cc on Pinterest abd get eveything you can get male and female" : go through the looks, men and women, and make our own versions of all of them (told him: the CC files themselves are other makers' work and are not used; the styles are).
- [ ] "can we =make fake names on them instaed of just having blank clothes if it says the vrand name?" : every piece that had a brand name or logo gets a made-up one in the same spot (jeans, skinny_jeans, classic_jeans, tennis_shoes, running_shoes, ball_cap, swim_cap, sport_bra were blanked: put names on; originals in out/texbak). Names checked against real companies. Blessed Visionary keeps its real name.
- [ ] "also in creat a sim when i put my mouse to the character to drag body part i want the body oart to glow slightly and the drag should be smooth" : soft glow on the part under the mouse, and a smooth drag.
- [ ] "make sure your geetting sleep/house  attire too, pajamas, underwaer , slippers, bras, etc matching sets for women. etc. Thongs, gstrings etc" : list in CLOTHES.md; underwear adults only.
- [ ] (2026-12-28) "i think we need a business and career tab in game. for example dion own the strip club, he should be able to see reenue, control who works ther and does what , cintrol workers outfits, kick peopel out, etc. Dancers can dance or walk the floor tending the crwod.  also lap dances shouls be doable in the club by dances and if you visist you can ask a dancer of your choice for a lap dance. for careers it should work like sism carerrs. and add a fame tab like sims also"
  Private dance = ask a dancer of his choice, pay, walk to the booth together, the curtain closes and the time passes (nothing sexual is drawn). Adults only, 18+ club.
- [ ] (2026-12-28) "Lets add designer stuff too. I saw you say robes ad i thought of the versace robes everone has" : our own designer houses (made-up names, our own prints: baroque gold scrolls, monograms, chains), never the real name, logo or print.
- [ ] (2026-12-28) "also on load into game i dont still want to see things loading everything shukd alraedy be ready when i see the game" : on opening, the game is shown only once everything in his circle is at full (given to the loading helper).
- [ ] (2026-12-28) "make sure your keepinng track of everythinh ive asked for so we can kee checking of the list. out it in drive ad updat eit there as wel as here" : one checklist, here (REQUESTS.md) and in Drive, both updated whenever something is asked or finished.
- [x] (2026-12-28) "the made up cars can stay" : the 31 older made-up street cars are kept.
- [ ] (2026-12-28) M3: "a picture on google is finr. they care wont be the car in game" : build our own look-alike from photos (own name and badge); nothing to download from him.
- [ ] (2026-12-28) "i forgot to say chains and necklaces also, same pintist sims 4 cc lookup" : chains and necklaces, men and women, looked up on Pinterest Sims 4 CC, our own versions.
- [ ] (2026-12-28) "i forgot heels, idk if you alredy did or have them" : heels. Have: ankle-strap heels, ankle-strap platforms, heeled booties, heeled ankle boots, high-heel knee boots, wedge boots. To add, looked up on Pinterest Sims 4 CC like the chains: pumps, stilettos, platform pumps, mules, slingbacks, lace-ups, block heels, thigh-high heels, our own versions.
- [ ] (2026-12-28) "clothes beed to fit on all body types and all custom sizes for everything if that makes sense" : every piece and accessory fits any body made with the sliders (each slider at its ends, hard combinations, random bodies), not only the 11 presets.
- [ ] (2026-12-28) "we dont have time to keepgoing over it over nd over so we need it to be perfect firsst try" : each piece has a finish list proven line by line before he hears about it. Order: Create a Sim, loading, vehicles, business tabs, then the rest, one at a time.
- [ ] ON HOLD (2026-12-28) hair: "drop #4 for now".
- [ ] (after the game list; talk it through with him first) J.A.R.V.I.S. should work like tonight (written into the Drive note "J.A.R.V.I.S. rebuild plan (saved for later)", Doc 1TAXW-y4Tlj6-mrtpZzhnwxqA6BAvlxF615Q7uPl0Do8, section WHAT WAS LEFT OUT: THE LEAD; not agreed or built yet): "this is exactly how i want jarvis to work. it seems like you are the deligator and the workers do the work" (2026-12-27).

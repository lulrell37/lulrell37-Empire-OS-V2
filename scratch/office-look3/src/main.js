import {Reach} from './reach.js';import {FULL as PC} from './full.js';import {askKey} from './guest.js';import './fast.js';import {air as line,giveUp} from './patient.js';
import {ShadowCull} from './shadowCull.js';
import {Mirrors} from './mirrors.js';
import './matcopy.js';
import {tempo} from './human.js';
import {underRoof} from './chapelLot.js';import {rsLight} from './rsLight.js';
import {Blades} from './turf.js';
import {tileWorld} from './tiles.js';import {compact,saved} from './compact.js';import {Harness} from './harness.js';import {ownWear,ownKey} from './ownFit.js';import {QuestPlay} from './questPlay.js';import {GothamPlay,newGotham,W as GOTH_WARDROBE} from './gothamPlay.js';import {CaveSuits,caveTalk} from './caveSuits.js';import {SuitUp,SUIT_OF} from './suitUp.js';import {Cast} from './cast.js';import {BatSpar,BAT_BOUTS} from './batSpar.js';import {SavagePlay,newCastaway} from './savagePlay.js';import * as savagePlan from './savagePlan.js';import {SALLY} from './castle.js';import {questSound} from './horns.js';import {Resume,readResume} from './resume.js';
import * as THREE from 'three';
import {textureStats} from './matCache.js';
import {SHADOWS} from './quality.js';
import {clamp,lerp,smooth,col,dropLists} from './util.js';
import {Sky,toneMap,TM_GAIN} from './sky.js';
import {buildWorld,groundY,TOWER,HOUSE,DION_HOUSE,PENT,NET,MARINA,RIVER,BRIDGES} from './world.js';
import {buildInterior,downlights} from './interior.js';import {HomeLive,dye1} from './homeLive.js';import {HouseBuild} from './houseBuild.js';import {SHOP as HomeShop} from './homeShop.js';import {instance as propInstance} from './estateProps.js';import * as HomeEditSums from './homeEdit.js';import {furnishPenthouse,furnishGarage} from './furnish.js';import {place as placeProp} from './estateProps.js';import {contact,TOUCH,reachTo as handOn,bodyTurn,gripHand,openHands,touchReport} from './contact.js';import {Pause} from './pause.js';import {Gamepad} from './gamepad.js';import {Woohoo,bedLayout,headOf} from './woohoo.js';import {STYLES} from './romance.js';import {Cake} from './cake.js';import {PENTHOUSE,PENT_GARAGE,GARAGE_BAYS,GARAGE_ELEV} from './homePlans.js';
import {makeFigure,Crowd,Cars,crowdIdentity} from './people.js';import {CrowdBodies,crowdSpec} from './crowdBodies.js';import {CrowdFar} from './crowdFar.js';import {clubOf} from './clubStaff.js';import {FameStreet} from './fameStreet.js';import {folk} from './clubFolk.js';import {Health,carComing} from './health.js';
import {OWN_BODY,loadAnims,upgradeFigure,attachBody,Residents,CHAR_IDS,loadGLB,fixPos,mine as minePlayed} from './rigged.js';import {LOOK_IDS,lookId,crewSpec,isCrew} from './crewLook.js';
import {buildOffice,PERSONAS,ORDER,OFFY,OC,drawBoard,JobSim,AVATARS} from './office.js';
import {buildHome,HX,HZ} from './home.js';
import {labelSprite,CUT,setLots,setWallMap} from './textures.js';
import {buildPlaces,PLACE_PERSONAS,LY} from './places.js';import {WM,WAYNE_DOOR,wayneLine,wayneLights} from './wayneLot.js';import {buildWayneHome} from './wayneHome.js';
import {Apartments} from './aptHome.js';import {APTS,APT_IDS} from './aptSites.js';import {CallBack} from './callback.js';import {Api} from './api.js';import {Life,PLAYABLE} from './life.js';import {socialOptions,doSocial,relBars,runSocial,socialGroups} from './social.js';import {Pie} from './pie.js';import {play as playAct,stop as stopAct} from './anim.js';import {startGesture,gesturePose,gestureLive,SELF_ACTS,clock} from './gestures.js';
import {calendarOn} from './seasons.js';
import {HoloTable} from './holotable.js';
import * as Locks from './locks.js';
import {signNight} from './shopSigns.js';import {Wildlife} from './wildlife.js';import {TrailPlay} from './trailPlay.js';import {GarageRun} from './garageRun.js';import {trailLights} from './trailPlan.js';import {clubSignNight} from './clubSign.js';import {buildAmenities,USES,menuFor,actionsFor} from './amenities.js';import {onRoad} from './roads.js';import {HERE} from './land.js';import {LANES,ESTATES} from './hillsAround.js';import {WAYS,wayDist} from './highways.js';import {TRUNKS,clearRoads,SOLID_R,treesArea,NearTrees,buildTrees,fitTrees,treesPlaced,gapTo,crown} from './trees.js';import {Swim} from './swim.js';import {SWIMS,hillsLights,dionStalls,stephStalls,jackieStalls,DION,DION_DOOR,STEPH,STEPH_DOOR,JACKIE,JACKIE_DOOR} from './hillsLayout.js';import {buildCastleHome,KEEP_DOOR,knockLine} from './castleHome.js';import {buildJackieHome} from './jackieHome.js';import {buildDionHome} from './dionHome.js';import {buildStephHome,buildLabHome} from './stephHome.js';import {PetWorld} from './petWorld.js';import {PartyWorld} from './partyWorld.js';import {MatchPlay} from './matchPlay.js';import {Festivals,tapGame} from './festival.js';import {festLights} from './festPlan.js';import {Pup} from './pup.js';import {HoopsPlay} from './hoopsPlay.js';import {Butler} from './butler.js';import * as Robots from './robots.js';import {tickPools} from './hillsHomes.js';import {plantLandscape} from './landscape.js';import {AirTraffic} from './airport.js';import {airportLights,stalls} from './airportPlan.js';import {FLIGHTS_OUT} from './airportIn.js';import {SHOPS,FOODS,FILMS} from './mallIn.js';import {westgateLights,lotCars} from './westgatePlan.js';import {universityLights,uniCars} from './universityPlan.js';import {lotCars as esCars} from './eastsidePlan.js';import {FrontsKit,STANDS} from './fronts.js';import {nightWindows} from './windows.js';
import {PhotoMode,cameraPage} from './photoMode.js';import {neonLights,shopLights,LampLight} from './lampLight.js';import {RS_LAMPS} from './rsLight.js';import {grates,downtownLights,DT} from './downtownPlan.js';import {parkFloor} from './cityPark.js';import {latveriaLights} from './latveriaTown.js';import {LifeUI} from './lifeui.js';
import * as stream from './stream.js';import {startKtx,softWait,sweepPhotos,lean} from './ktx.js';import {nearTick,nearLook} from './nearPics.js';import {still,standStill} from './still.js';import {startKeep} from './keep.js';startKeep(window.__PACK);
import {heard,openRoute,ROUTES,SITE,say as sayOut,hush} from './app.js';import {CREW,crewId} from './crew.js';import {TalkBox,ROSTER} from './talkbox.js';
import {Arms} from './arms.js';import {Finds} from './finds.js';import {Agent} from './agent.js';import {FaceCover,BANDANAS} from './faceCover.js';import * as Things from './things.js';import {OWN_LOOK,OWN_SHAPE} from './ownLook.js';import {CARS,PROPERTY} from './sim.js';import {fillMarket,livable} from './homes.js';import {Reading} from './reading.js';import {Inventory} from './invUI.js';import {url as assetURL} from './stream.js';import {SHEET as PIECE_SHEET} from './pieceSheet.js';import {ITEMS} from './bag.js';import {Patrol} from './patrol.js';import {FRONTS_GLB} from './frontsCatalog.js';import {Faces} from './stickup.js';import {Word} from './word.js';import {GangPlay} from './gangPlay.js';import {CORNERS} from './gangs.js';import {carPage} from './carApp.js';
import {Rides} from './rides.js';import {PlaceRob} from './placeRob.js';import {Walkers,tablet,tabletHold,holdTablet} from './walkers.js';import {pickByRay,pickPeople,routeTo,personWins} from './pick.js';import {inApp,openChat,closeChat,callSay} from './app.js';
import {Knock,DOORS} from './knock.js';import {answers,line as doorLine} from './visit.js';import {wallsFor} from './wallsOff.js';
import {HIM,CIRCLE,UP,gapY} from './centre.js';import {TOOK,LOADS,queued,notFull,dropNow} from './levels.js';import {Park} from './park.js';import {twoSides} from './twoSides.js';import {sendShapes} from './sendShapes.js';import {AREAS,AREA_IDS,areaAt,areaNear,areaOfPos,AreaSplit,DRAWN,areasRound,readyNear,boxDist,APART,EXITS,HOME_AREA,freeGPU,outward} from './areas.js';
import {WorldMap} from './worldMap.js';import {AreaMap} from './areaMap.js';import {MiniMap} from './miniMap.js';import {SparPlay,YARD} from './sparPlay.js';import {LatveriaFolk} from './latveriaFolk.js';import {TourPlay} from './tourPlay.js';import * as PLAN from './worldPlan.js';
import {KaraokeAct} from './karaokeAct.js';import {setKaraoke} from './karaokeIn.js';import {MuseumAct} from './museumAct.js';import {setMuseum} from './museumIn.js';import {SpaAct} from './spaAct.js';import {setSpa} from './spaIn.js';import {Showroom} from './showroom.js';import {setShowroom} from './showroomIn.js';import {Armory} from './armory.js';import {setArmory} from './armoryIn.js';import {ECAT} from './estateCatalog.js';
import {TheftPlay} from './theftPlay.js';import {LifePlay,HEAD as STAGE_HEAD} from './lifeplay.js';   // the life sim in the world: family, romance to babies, aging, jobs, street, Batman, lab, car
import {propDetail,propStats,PLACED} from './estateProps.js';import {KitchenScene} from './kitchenScene.js';import {LabScene} from './labScene.js';import {makeCooking} from './cooking.js';import {GroceryList} from './groceryUI.js';import {Neighbors,yard,bodySpec} from './neighbors.js';import {Venues} from './venues.js';import {venue,venueAt,venueLights,clubLamps,venueProps} from './venueSites.js';import {Doer,seatForTv,seatsOf} from './doing.js';import {TVs,CHANNELS,GAME} from './tv.js';import {HomeLife,freeSeat,AUTONOMY} from './homeLife.js';import {HouseholdBar} from './householdBar.js';import {BuildMode} from './buildmode.js';   // the Suburbs' build mode: place homes from the gallery or bulldoze lots
import {FACELESS,STAGES,lookSpec} from './sim.js';
import * as DEG from './degrees.js';
import {VEH_GLB} from './vehicleCatalog.js';
import {SimBody} from './simBody.js';
import {Drive} from './drive.js';import {SoundHere} from './soundHere.js';import {Side} from './side.js';import {reachNear} from './pick.js';import {deco as figDeco} from './kit.js';   // his car + the side activities with Batman / S.T.E.P.H.A.N.I.E. (owner, 2026-12-13)
import {TalkHold,crowdKeeper,residentKeeper,walkerKeeper,actorKeeper,personaKeeper} from './talkhold.js';
import {maskUrl} from './icons.js';
import {Post} from './post.js';import {Smooth} from './smooth.js';import {SmoothTest} from './smoothTest.js';
import {Merge,canMerge,Many,FarRooms} from './merge.js';
import {StreetKit} from './street.js';
import {Marina} from './marina.js';
import {NeonKit,neonLayout} from './neon.js';
import {Bridges} from './bridges.js';
import {bonesOf} from './contact.js';import {honk,crunch,knockSound,ballSound,golfSound,tennisSound} from './horns.js';import {doomSound} from './horns.js';import {DoomPlay} from './doomPlay.js';import {TennisPlay,PRO} from './tennisPlay.js';import {GolfPlay} from './golfPlay.js';import {clubStalls} from './club.js';import {Horizon} from './horizon.js';import {gothamLights} from './gothamPlan.js';import {beachStalls,beachLights,beachSwim} from './beachPlan.js';import {eastsideLights} from './eastsidePlan.js';import {courtsLights,lotCars as hcCars} from './courtsPlan.js';import {modLights,modClear,SHOPS as MODSHOPS,spot as modSpot} from './modPlan.js';import {ModPlay} from './modPlay.js';import {alderLights,lotCars as ahCars} from './alderPlan.js';import {pressLights,lotCars as prCars,BATHS_OPEN} from './pressPlan.js';import {flood,stadiumLights,holdAisle,lotCars as stCars} from './stadiumPlan.js';import {tickOcean,liveWave} from './ocean.js';import {oceanY} from './oceanSim.js';import {NightAct} from './nightAct.js';import {setShow} from './nightIn.js';import {GlowAct} from './glowAct.js';import {DoorLine} from './doorLine.js';import {setGlow} from './glowIn.js';import {canRomance} from './sim.js';import {PortMoves,portFlood} from './portMoves.js';import {portLights,stalls as portStalls} from './portPlan.js';import {HOLES as GOLF,RANGE as GRANGE,CLUB} from './clubPlan.js';import {PortAct} from './portAct.js';import {lakeLights,lakeStalls,lakeSwim,holdDock,PIER as LAKE_PIER,lakeSpin,BOATHOUSE} from './lakePlan.js';import {LakePlay} from './lakePlay.js';import {BeachPlay} from './beachPlay.js';import {Staff} from './staff.js';import {fortLights,stalls as fortStalls} from './fortPlan.js';import {legOn,hipsOf} from './contact.js';import {lakeSound,fortSound,beachSound} from './horns.js';import {FortPlay} from './fortPlay.js';import * as FortSim from './fortSim.js';import {Meeting} from './meeting.js';
import {Crash,whiplash} from './crashCore.js';import {BikeRide} from './bikeRide.js';import {Riders,OFF_V} from './riders.js';import {CAR_BOX} from './driveCore.js';
import {Wrecks} from './wrecks.js';
import {CamClear,TwoFingers} from './camClear.js';
import {SimPeople} from './simBody.js';import {SimCreator} from './simCreator.js';import {SimStudio} from './simStudio.js';import {newId as newSimId,blankSpec} from './simSpec.js';
let talk=null,talkKeep=null,chatFocus=null;   // speaking with a persona: the app's chat window (or talkbox.js in a browser)

const q=new URLSearchParams(location.search);
// Best quality on every device, always (owner, 2026-12-13: "I need best of the best at all times, we'll see how it runs"):
// phones and tablets get the same shadows, resolution, crowd and textures as a computer. ?q=low still forces the light profile.
const mobile=q.get('q')==='low';
const $=id=>document.getElementById(id);
stream.showProgress($('loadMsg'));   // streamed build: "Loading the city… 37%" while the start set comes in
const canvas=$('c');
let renderer;try{renderer=new THREE.WebGLRenderer({canvas,antialias:!mobile&&!((devicePixelRatio||1)>=1.75),powerPreference:'high-performance',preserveDrawingBuffer:q.has('capture')});}catch(e){document.getElementById('load').innerHTML='<div style="padding:24px;text-align:center">This preview needs WebGL, which this browser has turned off. Try Chrome or Safari with hardware acceleration on.</div>';throw e;}
if(q.get('twosides')!=='0')twoSides(renderer);/* car windows and lenses: not worked out again on every picture (twoSides.js) */startKtx(renderer);softWait(renderer);   // photos in the graphics chip's own compressed form (ktx.js)
let pr=Math.min(devicePixelRatio||1,mobile?1.5:3);if(q.get('pr'))pr=+q.get('pr');renderer.setPixelRatio(pr);
// texture filtering at the device's best (owner, 2026-12-18: "make everything look 4k"): roads, floors and walls seen at a slant stay
// sharp instead of smearing; every texture made from here on (GLBs included) takes it. ?q=low keeps 4.
THREE.Texture.DEFAULT_ANISOTROPY=mobile&&!q.has('hitex')?4:q.get('aniso')?+q.get('aniso'):Math.max(4,renderer.capabilities.getMaxAnisotropy()||4);
renderer.outputColorSpace=THREE.SRGBColorSpace;toneMap(renderer);renderer.toneMappingExposure=.95*TM_GAIN;
const warmQ=[];let warmAt=0;   // shaders waiting to be built (warmTick)
renderer.debug.checkShaderErrors=mobile||q.has('gldebug');   // asking the graphics chip for its report on every new material makes it stop and wait (a hitch); only the test page asks
renderer.shadowMap.enabled=SHADOWS;renderer.shadowMap.type=THREE.PCFSoftShadowMap;if(window.__texMax)renderer.capabilities.maxTextureSize=window.__texMax;   // test pages only: small photos, but the sun's shadows at their own size (lib.mjs)
// the sun's shadows are redrawn every other picture (every third when his device is struggling), not every one
const shadowEvery=(!mobile||q.get('smooth')==='1')&&!q.has('capture')&&!q.get('still')&&q.get('shadows')!=='all';let shadowN=0,sharp=null;
const scene=new THREE.Scene();standStill(scene);const camera=new THREE.PerspectiveCamera(52,1,.5,4200);const post=new Post(renderer,scene,camera,{mobile,q});
function resize(){const w=q.get('w')?+q.get('w'):innerWidth,h=q.get('h')?+q.get('h'):innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(typeof post!=='undefined'&&post)post.setSize();}
addEventListener('resize',resize);resize();

const sky=new Sky(scene,renderer,mobile);if(q.get('t')){sky.real=false;sky.set(+q.get('t'),true);}if(q.get('still'))sky.auto=false;if(q.get('wx'))sky.forceWeather(q.get('wx'));
const _n0=scene.children.length;const world=buildWorld(scene,mobile,mobile?.7:1);const reach=new Reach(scene);const horizon=new Horizon(scene,world,{low:mobile});const WORLD_ROOTS=scene.children.slice(_n0);
const office=await buildOffice(scene,mobile),OFFICE_ROOTS=[office.root];   // its rooms and its people come up with him and go when he leaves (office.js show / hide)
// one interior per household: his place and Dion's house (owner 2026-12-12: Dion playable)
// Mr. Burrus lives in the penthouse on top of his downtown tower now (owner, 2026-12-17: "give me a penthouse in the city"):
// built physically on the tower (interior.js), so its glass looks at the real city; Dion's household keeps its house until the mansion
const PLACE_LOTS=[{x0:255-826,x1:277-826,z0:15-460,z1:45-460,h:19},   /* the chapel on its own lot (places_a.js CHAPEL_SHIFT) */{x0:WM.x-WM.X-.8,x1:WM.x+WM.X+.8,z0:WM.z-WM.Z-.6,z1:WM.z+WM.Z+1.9,h:18},{x0:STEPH.x-22,x1:STEPH.x+22,z0:STEPH.z-13,z1:STEPH.z+13,h:13.6},{x0:JACKIE.x-8,x1:JACKIE.x+9.2,z0:JACKIE.z-14.4,z1:JACKIE.z+13,h:JACKIE.T+10.2}];
const homes={tarell:buildInterior(scene,PENTHOUSE,{ox:(PENT.x0+PENT.x1)/2,oz:(PENT.z0+PENT.z1)/2,y0:PENT.h,physical:true,lazy:true,facade:true,area:'city',
  exit:{x:PENT.door[0],z:PENT.door[1]+2.2,yaw:0}}),dion:buildDionHome(scene),mansion:buildStephHome(scene),lab:buildLabHome(scene),jackie:buildJackieHome(scene),keep:buildCastleHome(scene),wayne:buildWayneHome(scene)};let home=homes.tarell;for(const [id,h] of Object.entries(homes))if(h.area)HOME_AREA[id]=h.area;
const places=buildPlaces(scene,world,mobile,{makeFigure,labelSprite,homes});places.me=()=>life.s.player;
// other people's front doors (knock.js): shut until he has knocked and been let in
let knock=null;const makeKnock=()=>new Knock({scene:places.gCity,get P(){return P;},player:()=>life.s.player,actor:id=>places.byId(id),send:(...a)=>places.send(...a),say:(m,ms)=>status(m,ms),walkTo:(x,z,f)=>walkTo(x,z,f),later:(f,ms)=>later(f,ms),sound:()=>knockSound(),
  hour:()=>sky.hour,person:id=>doorPerson(id),
  act:()=>playAct(player,'use',1.2),busy:()=>busy||dlgOpen,talking:()=>dlgOpen,view:d=>doorView(d),open:d=>openDialogue({who:d.name,text:'The door is shut.',options:[{label:'✊ Knock',k:'knock'},{label:'Leave',k:'leave'}]},op=>{closeDialogue();if(op.k==='knock')knock.knock(d.id);else doorView(null);return{text:'',opts:[]};})});
// bathrooms everywhere, kitchens where real life has them, city restrooms + food (amenities.js)
// HIS PRIVATE GARAGE (owner, 2026-12-17): at street level in the tower's base, its sectional door on the east face (x 90) onto the
// road; inside (built off the map like Dion's house), the bays, the workshop and his private elevator up to the penthouse.
// A car driven up to the door goes in (drive.js stow); 🚗 in the garage drives it back out; a car in the garage is safe.
const GARAGE={ox:2300,oz:2000,door:[90,-75],walk:[92.6,-71.8],out:{x:97,z:-75,yaw:Math.PI/2}};
homes.garage=buildInterior(scene,PENT_GARAGE,{ox:GARAGE.ox,oz:GARAGE.oz,lazy:true,area:'city',exit:{x:GARAGE.walk[0],z:GARAGE.walk[1],yaw:Math.PI/2}});HOME_AREA.garage='city';
furnishGarage(homes.garage,GARAGE_BAYS);
furnishPenthouse(homes.tarell,{lazy:true});   // his furniture and fixtures (furnish.js), before the amenities lay the fixtures out
const amen=buildAmenities(scene,{world,office,homes,places,OC,OFFY,LY});office.root.add(amen.groups.office);   // the restroom and the fridge are part of the office (they vanished with the city, 2026-12-19)
// the real trees every place above planted (trees.js): one instanced card set per species
// first, no crown through a building: the tallest blocks' outlines with their kit fronts, the houses' walls, the places, the canopies
const TREE_LOTS=(()=>{const box=(x0,z0,x1,z1,pad=.5)=>({x0,z0,x1,z1,pad}),out=[];const homes=new Set(world.houseLots||[]);
  for(const l of world.lots)if(!l.obb||!homes.has(l.obb))out.push({...l,pad:.7});
  for(const h of [...((world.homes&&world.homes.placed)||[]),...((world.lakeHomes&&world.lakeHomes.placed)||[])])for(const r of h.rects){const q=Math.hypot(r.w,r.d)/2;out.push({x0:r.cx-q,z0:r.cz-q,x1:r.cx+q,z1:r.cz+q,obb:r,pad:.5});}
  for(const l of PLACE_LOTS)out.push(box(l.x0,l.z0,l.x1,l.z1));
  out.push(box(-36,-12,-14,-8.2,.2),box(16.1,-17,33.9,-13.6,.2));for(const s of Object.values(STANDS))out.push(box(s.x-s.w/2,s.z-s.d/2,s.x+s.w/2,s.z+s.d/2,.3));return out;})();
// woods, avenues and wooded ridges round the places outside the city (landscape.js), clear of where he arrives, the signs and the doors
const land=plantLandscape({net:NET,nav:world.nav,far:world.far||[],spots:[...Object.values(AREAS).map(a=>[a.entry.x,a.entry.z,9]),...EXITS.flatMap(e=>[[e.x,e.z,9],[e.go[0],e.go[1],7]])]});
const treeFit=fitTrees(TREE_LOTS,(x,z)=>!onRoad(NET,x,z));grates(NET);const parkLay=parkFloor(scene,DT,0,{road:(x,z)=>onRoad(NET,x,z),free:(x,z)=>world.nav.at(x,z)});
const blades=(q.has('blades')?q.get('blades')!=='1':!PC)?null:new Blades(scene,renderer,{low:mobile});const _n1=scene.children.length;const plantsOffRoad=clearRoads((x,z)=>onRoad(NET,x,z));const trees=buildTrees(scene,{shadows:SHADOWS,areaOf:areaAt});const nearTrees=new NearTrees(scene,{shadows:SHADOWS,areaOf:areaAt});
const FULL=!mobile||q.has('full');   // ?q=low&full=1: his real number of people and cars, for measuring (lag.mjs)
const crowd=new Crowd(scene,world.nav,FULL?66:34,mobile);
const cars=new Cars(scene,FULL?560:200,mobile);const street=new StreetKit(scene,{world,net:NET,traffic:cars.sim});cars.warm=street.warm=warmObjs;cars.sim.keepClear=[{x:104.62,z:-61.4,r:3.4,reach:0},{x:GARAGE.door[0],z:GARAGE.door[1],r:3.2,reach:16},...venueProps().filter(p=>p.model==='schoolbus').map(p=>({x:p.x,z:p.z,r:5.6,reach:0})),...modClear()];cars.sim.parkedOn.clear();const marina=new Marina(scene);const fronts=new FrontsKit(scene,{nav:world.nav});const air=new AirTraffic(fronts);const portMoves=new PortMoves(fronts);portMoves.wires(THREE,scene);cars.sim.lots=[{id:'airport',cx:-515,cz:306,full:.46,spots:stalls()},{id:'westgate',cx:-1030,cz:43,full:.52,spots:lotCars()},{id:'university',cx:-367,cz:-127,full:.6,spots:uniCars()},{id:'eastside',cx:460,cz:-160,full:.55,spots:esCars()},{id:'courts',cx:470,cz:-36,full:.6,spots:hcCars()},{id:'alder',cx:350,cz:206,full:.75,spots:ahCars()},{id:'press',cx:-178,cz:-310,full:.7,spots:prCars()},{id:'stadium',cx:-778,cz:20,full:.55,spots:stCars()},{id:'dion',cx:-1058,cz:-810,full:.7,spots:dionStalls()},{id:'steph',cx:STEPH.x,cz:STEPH.z-24,full:.6,spots:stephStalls()},{id:'jackie',cx:JACKIE.x+20,cz:JACKIE.z-14,full:1,spots:jackieStalls()},{id:'club',cx:-1039,cz:-656,full:.62,spots:clubStalls()},{id:'port',cx:1040,cz:190,full:.7,spots:portStalls()},{id:'lakeside',cx:-698,cz:580,full:.62,spots:lakeStalls()},{id:'fort',cx:1330,cz:-1190,full:.7,spots:fortStalls()},{id:'beach',cx:330,cz:1538,full:.78,spots:beachStalls()}];const neon=new NeonKit(scene,{world});const pools=new LampLight(scene,[...RS_LAMPS,...downtownLights(),...clubLamps(),...[...street.items.street_lamp||[],...street.items.signal_lamp||[]].map(l=>({x:l.x+l.meta.lampDir[0]*2.62,y:l.y+.03,z:l.z+l.meta.lampDir[1]*2.62,r:12,k:7,h:8.6,R:27})),...latveriaLights(),...venueLights(),...airportLights(),...westgateLights(),...universityLights(),...portLights(),...lakeLights(),...fortLights(),...beachLights(),...eastsideLights(),...courtsLights(),...alderLights(),...modLights(),...pressLights(),...stadiumLights(),...flood(),...gothamLights(),...hillsLights(),...wayneLights(),...trailLights(),...festLights()],{areaOf:areaAt});pools.add('shops',shopLights(world.kitJobs));pools.add('neon',neonLights(neonLayout(world.kitJobs)));const bridges=new Bridges(scene);const STREET_ROOTS=scene.children.slice(_n1);const merge=new Merge(scene,{on:q.get('merge')!=='0'&&canMerge(renderer)});canvas.addEventListener('webglcontextrestored',()=>merge.restored(()=>{for(const k of [fronts,cars,street,neon,marina,world.homes&&world.homes.glb,world.lakeHomes&&world.lakeHomes.glb])if(k&&k.reload)k.reload();}));merge.watch(cars.group,street.group,marina.group,fronts.group,neon.group,bridges.group);merge.warm=l=>warmObjs(l,4000,true);
// S.C.O.U.T. and P.U.L.S.E. with laptops, walking the office floor (owner, 2026-12-13: "put Scout and Pulse back in the office")
const walkers=new Walkers(office.crew,office.nav,makeFigure,{y:OFFY,mode:'office',spots:[[14,-20],[20,-24],[26,-20],[32,-24],[36,-20],[14,-31],[22,-28],[30,-31],[36,-28],[25,-26]]});
const jobs=new JobSim(q.has('pretendjobs'));
// ---- photo-built Sims-style people (rigged, animated, level of detail); anything that fails to load keeps the simple figure
const anims=await loadAnims().catch(e=>{console.warn('animations failed',e&&e.message);return null;});
// personas on the new people's bodies (crewLook.js): his own save of them, once there is one, is what they wear; every copy of them in the game changes together
const crewOn=new Set();let crewSims=()=>null;for(const id of LOOK_IDS)OWN_BODY.set(id,(an,o)=>{for(const b of crewOn)if(b.dead)crewOn.delete(b);const b=new SimBody(crewSpec(id,crewSims()),an,o);b.crew=id;b.lodOnly=mobile&&!q.has('people');crewOn.add(b);return b;});
function crewSync(){for(const b of crewOn){if(b.dead){crewOn.delete(b);continue;}const s=crewSpec(b.crew,crewSims());if(b.ready&&s.edited!==b.spec.edited)b.update(s);}}
const RIGGED=['haven','ara','selene','stephanie','aisha','atlas'];
// her mansion and lab copies get the same photo-built body as the office one (owner 2026-12-13: "why does stephanie not have her updated body type?")
const PLACE_RIGGED=[['stephanie_home','stephanie'],['stephanie_lab','stephanie']].map(([aid,id])=>[places.byId(aid),id]).filter(([a])=>a);
if(anims)for(const [a,id] of PLACE_RIGGED){try{await upgradeFigure(a.fig,id,anims);}catch(e){console.warn('body failed',a.id,e&&e.message);}}
// ---- everyone else still on the block figure gets the same rigged Create-A-SIM body the neighbours have (owner, 2026-12-22: "the
// rigged ones are fine, we can do all NPCs like that until we redo them"), in their own skin and hair colours. Anything that fails keeps
// the figure. Batman and Doom keep their suits (cape, cowl, armour live on the figure) and the alien stays an alien until each is rebuilt. ?q=low keeps the light copies (tests).
const GENDER={ara:'f',jarvis:'m',selene:'f',atlas:'f',stephanie:'f',haven:'f',aisha:'f',talon:'m',woke:'m',wire:'f',scout:'f',scribe:'m',hook:'m',rogue:'f',nova:'m',sage:'f',pulse:'m',
  malaysia:'f',spock:'m',alien:'m',clone_blue:'f',clone_green:'f',abraham:'m',alfred:'m',selina:'f',damian:'m',helena:'f',batman:'m',cass:'f',dick:'m',kate:'f'};
const rigQ=[];let rigBusy=false;
// a body is built only once its person is drawn where he is (their area, the office when he's in it…), so places he isn't in cost nothing
const drawnNow=o=>{for(let x=o;x;x=x.parent)if(!x.visible)return false;return true;};
// nobody is shown as a block figure while their body loads (owner, 2026-12-25: "just make them not block figures anymore"): the pieces wait hidden, and come back only if it fails
const blockOff=f=>{const L=f.children.filter(c=>c!==f.userData.label&&c.visible&&!c.userData.noHide);for(const c of L)c.visible=false;return ()=>{for(const c of L)c.visible=true;};};
function rigUp(f,key,o={}){if(!f||f.userData.rigged||f.userData.rigWanted)return;f.userData.rigWanted=1;if(anims)f.userData.blockBack=blockOff(f);rigQ.push([f,key,o]);if(o.now&&anims)rigNext();}
// a crowd person acting for a while (talking with him, hurt): the body they walk in, or one built for them; until it is there the crowd goes on drawing them
function personBody(f,p,ready){const own=crowdBodies&&crowdBodies.take(p);if(own){attachBody(f,own);return ready();}if(!anims)return ready();f.visible=false;
  let bad=false;new SimBody(crowdSpec(p),anims,{casual:!/^wm_/.test(p.base||'')}).init().then(b=>{if(f.userData.dropped)return b.dispose();b.lodOnly=mobile;attachBody(f,b);},e=>{bad=!!p.club;console.warn('body failed',p.name,e&&e.message);}).then(()=>{if(!f.userData.dropped&&!bad){f.visible=true;ready();}});}
function personDone(f,p){f.userData.dropped=1;scene.remove(f);p.hidden=false;const b=f.userData.rigged;if(!b)return;f.remove(b.group);if(crowdBodies&&!p.club&&!(p.downT>0||p.gone))crowdBodies.give(p,b);else b.dispose();}
setInterval(()=>{if(anims&&!rigBusy&&rigQ.some(([f])=>drawnNow(f)))rigNext();},1000);
const npcSpec=(key,o)=>{const g=o.gender||GENDER[key]||'m',colors={};if(o.skin)colors.skin=o.skin;if(o.hair)colors.hair=o.hair;
  return lookSpec({id:'npc-'+key,gender:g,stage:'adult',look:{...(o.base?{base:o.base}:g==='m'?{base:'deandre'}:o.clothes?{base:'elisa'}:{}),colors,body:o.body||{},...(o.clothes?{clothes:o.clothes}:{})}});};
async function rigNext(){if(rigBusy)return;rigBusy=true;for(;;){const i=rigQ.findIndex(([f])=>f.userData.dropped||f.userData.rigged||drawnNow(f));if(i<0)break;const [f,key,o]=rigQ.splice(i,1)[0];if(f.userData.rigged||f.userData.dropped)continue;
  try{const b=await new SimBody(npcSpec(key,o),anims).init();
    if(f.userData.dropped){b.dispose&&b.dispose();continue;}b.lodOnly=mobile;attachBody(f,b);if(o.done)o.done(f);}catch(e){console.warn('body failed',key,e&&e.message);if(f.userData.blockBack)f.userData.blockBack();}}
  rigBusy=false;}
// the people of the office: their bodies come with the office (or when one of them walks out with him) and go with it
const STAFF=[...ORDER.map(id=>[office.figs[id],id,{skin:PERSONAS[id].skin,hair:PERSONAS[id].hair}]),...AVATARS.map(([k,f])=>[f,k,{}]),...walkers.list.map(w=>[w.fig,w.persona||w.id,w.fig.userData.look||{}])];
function crewBody(f,key,o={}){const u=f.userData;u.wantBody=true;if(u.rigged||!anims)return Promise.resolve();if(u.making)return u.making;const back=u.blockBack||(u.blockBack=blockOff(f)),made=()=>{u.making=null;if(!u.wantBody)crewBare(f);};
  return u.making=(RIGGED.includes(key)?upgradeFigure(f,key,anims):new SimBody(npcSpec(key,o),anims).init().then(b=>{b.lodOnly=mobile;attachBody(f,b);})).then(made,e=>{console.warn('body failed',key,e&&e.message);back();made();});}
function crewBare(f){const u=f.userData,b=u.rigged;u.wantBody=false;if(!b||u.making)return;f.remove(b.group);b.dispose();u.rigged=null;u.setPose=u.setPoseProcedural;}
office.onShow=async root=>{upL=null;const g=amen.groups.office;await amen.officeRoom.on();if(q.get('compact')!=='0'){compact(root);compact(g);dropLists();}boardT=0;
  // the team first, behind the lift's doors; the rest come in a moment after
  const all=async L=>{for(const [f,k,o] of L)if(office.open)await crewBody(f,k,o);};await Promise.race([all(STAFF.slice(0,ORDER.length)),new Promise(r=>setTimeout(r,9000))]);all(STAFF);};
office.onHide=()=>{amen.officeRoom.off();for(const [f,k] of STAFF)if(!(AI[k]&&AI[k].state==='follow'&&FIG[k]===f))crewBare(f);farOffice&&(farOffice.out=null);upL=null;};
if(anims){for(const a of (places.actors||[]))if(a.fig&&!/batman_cave|doom|alien/.test(a.id)&&!PLACE_RIGGED.some(([pa])=>pa===a))rigUp(a.fig,a.id,a.fig.userData.look||{});}
if(anims)new CrowdFar(scene,crowd,crowdIdentity,SHADOWS).load(anims).then(f=>{crowd.far=f;});
const crowdBodies=anims?new CrowdBodies(scene,crowd,anims):null;if(crowdBodies)crowdBodies.warm=warmObjs;if(crowdBodies&&mobile){crowdBodies.max=q.has('people')?+q.get('people'):0;crowdBodies.full=2;}
const _n2=scene.children.length;const residents=anims?await new Residents(scene,world.nav,anims,labelSprite,crowd.list.slice(0,5).map(c=>[c.x,c.z])).init().catch(e=>{console.warn('residents failed',e&&e.message);return null;}):null;
// Inside a building the city isn't drawn or animated (owner, 2026-12-13: "when in building have everything unload, would that help?"):
// in the office the street life, trees and the estates go (the downtown blocks stay, they're the view out of the glass);
// at home, in the Batcave and the lab, all of it. Nothing is thrown away, so walking back out is instant.
const LIFE_ROOTS=[...STREET_ROOTS,...scene.children.slice(_n2),places.gCity];
// ---- areas (areas.js; owner, 2026-12-13: "like the Sims have different areas you can travel to"): the city, the suburbs, Empire Hills,
// the chapel and Latveria are drawn one at a time. The world's meshes and the street life go into one group each (so the old
// inside-a-building switch is one flag), and AreaSplit cuts both, the estates, the amenities, the office and the labels into one group
// per area. Nav walls on the borders keep anyone from walking between areas; travel is a loading screen (goArea below).
const worldG=new THREE.Group(),lifeG=new THREE.Group();worldG.name='world';lifeG.name='street-life';scene.add(worldG,lifeG);
for(const o of WORLD_ROOTS)worldG.add(o);for(const o of LIFE_ROOTS)lifeG.add(o);
for(const o of [cars.group])o.userData.areaShared=true;   // per-person / per-car filter (people.js)
if(residents)for(const r of residents.list)if(r.fig)r.fig.userData.areaShared=true;       // they walk; rigged.js hides the ones elsewhere
for(let i=0;i<TRUNKS.length;i+=3)if(TRUNKS[i+2]>=SOLID_R&&wayDist(TRUNKS[i],TRUNKS[i+1],null,60,true)>.6)/* a tree down in the canyon stopped cars up on the bridge over it, 2026-12-25 */world.nav.solid(TRUNKS[i],TRUNKS[i+1],TRUNKS[i+2],TRUNKS[i+2]);
// anyone who started on a border wall steps off it onto their own side (else they'd stand there for good)
for(const p of [...crowd.list,...(residents?residents.list:[])])if(!world.nav.at(p.x,p.z)){const n=world.nav.nearest(p.x,p.z,20);if(n){p.x=n[0];p.z=n[1];p.sx=n[0];p.sz=n[1];p.path=null;}}
knock=makeKnock();const split=new AreaSplit(),_t0=performance.now();split.split(worldG);split.split(lifeG);split.split(amen.groups.city);{const n=q.get('tiles')==='0'?0:tileWorld(worldG);if(n)console.info('ground tiles',n);}if(q.get('compact')!=='0'){for(const o of [worldG,lifeG,...OFFICE_ROOTS,...Object.values(amen.groups).filter(o=>o&&o.isObject3D)])compact(o);console.info('shapes made smaller',saved.shapes,(saved.bytes/1e6).toFixed(1)+' MB','lists dropped',(dropLists()*8/1e6).toFixed(0)+' MB');}const areaMaps=new AreaMap({areas:AREAS,nav:world.nav,plan:PLAN});areaMaps.collect([worldG]);merge.watchLoose(...OFFICE_ROOTS,...Object.values(amen.groups).filter(o=>o&&o.isObject3D),lifeG,...places.groups3d);
split.wrap(new THREE.Group(),'city');{const w=split.wraps[0];{const gf=new THREE.Group();gf.name='garage-front';w.add(gf);const gy=groundY(GARAGE.door[0]+.5,GARAGE.door[1]);/* the shutter and its stone surround are in the street front (realStreet.js rs_west) */
  for(const dz of[-2.75,2.75])placeProp(gf,'gBollard',GARAGE.door[0]+1.05,gy,GARAGE.door[1]+dz,0);
  // the way out: a yellow line each side from the door to the kerb, on the street's own paving
  {const yl=rsLight(new THREE.MeshStandardMaterial({color:0xc79a24,roughness:.75}));
   const pad=(x0,z0,x1,z1,m,dy)=>{const g=new THREE.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-Math.PI/2);const p=new THREE.Mesh(g,m);p.position.set((x0+x1)/2,groundY((x0+x1)/2,(z0+z1)/2)+dy,(z0+z1)/2);p.receiveShadow=true;gf.add(p);};
   for(const s of[-1,1])pad(GARAGE.door[0]+.55,GARAGE.door[1]+s*1.9-.06,94,GARAGE.door[1]+s*1.9+.06,yl,.016);}}scene.add(w);for(const o of OFFICE_ROOTS)w.add(o);for(const h of Object.values(homes))if(h.physical&&h.area==='city')w.add(h.root);}   // the office and its people: the city
const tagsG=new THREE.Group();tagsG.name='labels';scene.add(tagsG);
stream.setAreas(areaAt);split.ms=Math.round(performance.now()-_t0);
crowd.offRoad=(x,z)=>!onRoad(NET,x,z);crowd.areaOf=cars.areaOf=street.areaOf=marina.areaOf=fronts.areaOf=neon.areaOf=bridges.areaOf=areaAt;if(residents)residents.areaOf=areaAt;
let area=null;let photo=null;   // photo mode (photoMode.js)

const gatePts=[];
const park=q.get('park')==='0'||q.has('capture')?null:new Park({scene,groups:()=>split.groups(),wanted:a=>a===area||DRAWN.has(a)||park.coming.has(a)||readyNear(area,P.x,P.z).includes(a)});let parkT=8;
split.send=g=>sendShapes(renderer,g);split.warm=l=>warmObjs(l,6000);
setInterval(()=>sweepPhotos(renderer,scene),60);
setInterval(()=>{if(!window.__noNear)nearTick(camera,scene,creator&&creator.open&&creator.h?[creator.h]:[]);},250);
function setArea(a,now=true){if(!a||a===area)return;if(gplay&&area==='gothcity')gplay.away();const was=area;area=a;crowd.area=cars.area=a;if(residents)residents.area=a;sky.setGloom(a==='gothcity'||a==='gotham');if(a==='gothcity')world.gotham.bind(fronts);stream.setArea(a);
  showAreas(now||was==null);}
// what is drawn: every place within PLACES metres of him (areas.js), as its simpler version outside the circle round him (centre.js). now = behind a loading screen, else they come a piece at a time while he moves
function showAreas(now=false){const ids=new Set(areasRound(area,P.x,P.z));ids.add(area);
  // a place whose shapes are put away is read in first, and drawn when it is whole
  if(park)for(const a of [...ids])if(park.isAway(a)||park.coming.has(a)){ids.delete(a);park.back(a).catch(e=>console.warn('place',a,e&&e.message));}
  if(park&&!now)for(const a of readyNear(area,P.x,P.z))if(!ids.has(a)&&park.isAway(a)&&!park.coming.has(a)){park.back(a).catch(e=>console.warn('place',a,e&&e.message));break;}
  if(showIds([...ids],now))parkT=3;}
function showIds(ids,now){if(!now&&ids.length===DRAWN.size&&ids.every(x=>DRAWN.has(x)))return false;split.set(area,ids,now);treesArea(area);for(const m of [street,marina,fronts,neon,pools,bridges,horizon])m.setArea(area);split.sweep();return true;}
function cityShown(m){const all=m==='city',view=all||m==='office'||(m==='home'&&home&&home.physical);lifeG.visible=all;worldG.visible=view;indoorSet(m);apronShown(m);}
// the airport's gates look out on real aeroplanes: they are building-layer pieces (airportPlan.js apronView), so inside the terminal that one layer stays on
// (a mansion that is open to its own lot, Dion's: his terrace, the water, the court on the roof are that layer too, and the ground outside stays as it is)
let apronHid=null;function apronShown(m){const lot=m==='home'&&home&&home.live,on=lot||m==='home'&&home&&home===homes.vn&&venues.open&&venues.open.plan.apron;if(apronHid){for(const [o,v] of apronHid)o.visible=v;apronHid=null;}
  if(!on)return;const keep=o=>{let k=false;o.traverse(c=>{if(c.name==='fronts')k=true;});return k;};apronHid=[];const go=g=>{for(const o of g.children){if(o.name==='fronts')continue;if(keep(o)){go(o);continue;}apronHid.push([o,o.visible]);o.visible=false;}};for(const r of lot?[lifeG]:[worldG,lifeG])if(keep(r)){go(r);r.visible=true;}}
// ---- inside the office or his penthouse (owner, 2026-12-19: "If I go inside the office or the penthouse, nothing else needs to be
// loaded"; he chose a picture of the city outside the windows, and the city freed while he's in, coming back when he leaves). Once the
// city near him has loaded, one 360° picture is taken from where he stands, with the room itself left out; it becomes the view out of
// every window (it replaces the sky dome too). Then everything outside (buildings, street, cars, people, amenities, the walkers) is
// hidden and its graphics memory freed; leaving puts it all back, uploaded again behind the fade. The picture is retaken when the time
// of day moves on (day / evening / night). ?indoor=0 = the live city through the glass, as before.
const indoor={on:false,mode:null,gen:0,hidden:null,rt:null,cc:null,phase:null,bg:null,dome:true};
const dayPhase=()=>{const h=sky.hour;return h<6||h>=20?'night':h<17?'day':'evening';};
function indoorKeep(m){return m==='office'?OFFICE_ROOTS:m==='home'&&home&&home.physical&&!home.live?[home.root]:null;}
function indoorOutside(keep){const L=[worldG,lifeG];if(amen.groups.city&&amen.groups.city.isObject3D)L.push(amen.groups.city);const w=split.wraps[0];
  if(w)for(const c of w.children)if(!keep.includes(c))L.push(c);return L;}
function indoorCapture(keep){const size=q.has('capture')?256:1024;
  if(!indoor.rt){indoor.rt=new THREE.WebGLCubeRenderTarget(size,{type:THREE.HalfFloatType,generateMipmaps:false});indoor.cc=new THREE.CubeCamera(camera.near,camera.far,indoor.rt);}
  const kv=keep.map(o=>o.visible),pv=player.visible,bg=scene.background,dv=sky.dome.visible;
  for(const o of keep)o.visible=false;player.visible=false;scene.background=null;sky.dome.visible=true;
  const tm=[...new Set((world.towerMeshes||[]).map(o=>o.material))];if(P.mode==='office')for(const m of tm)m.visible=false;   // the tower's own frame isn't part of its view
  const prev=renderer.getRenderTarget();
  // Taken from above the room, with everything down to its own roof cut away (the near planes): from his eye height the tower's own
  // roof filled the picture and, spread out to the horizon, looked like a giant copy of the building around the room (owner, 2026-12-19).
  const O=P.mode==='office',top=O?OFFY:PENT.h,nears=[16,16,13.6,13.6,16,16];indoor.cc.children.filter(c=>c.isCamera).forEach((c,i)=>{if(c.near!==nears[i]){c.near=nears[i];c.updateProjectionMatrix();}});   // sideways past its own outer walls too (14 m off at the office, 15 at the penthouse): at 13.6 the far wall stood in the view as a glass room hanging over the street (2026-12-23)
  try{indoor.cc.position.set(O?OC.x:(PENT.x0+PENT.x1)/2,top+12.5,O?OC.z:(PENT.z0+PENT.z1)/2);indoor.cc.updateMatrixWorld();sky.dome.position.copy(indoor.cc.position);reach.off(()=>indoor.cc.update(renderer,scene));}
  finally{renderer.setRenderTarget(prev);keep.forEach((o,i)=>o.visible=kv[i]);player.visible=pv;scene.background=bg;sky.dome.visible=dv;for(const m of tm)m.visible=true;}
  indoor.phase=dayPhase();}
function indoorHide(keep){if(indoor.hidden)return;indoor.hidden=indoorOutside(keep).map(o=>[o,o.visible]);
  indoor.bg=scene.background;indoor.dome=sky.dome.visible;scene.background=indoor.rt.texture;sky.dome.visible=false;
  const keepTex=new Set();const tex=r=>r.traverse(o=>{for(const mt of [].concat(o.material||[]))for(const v of Object.values(mt))if(v&&v.isTexture)keepTex.add(v);});
  for(const r of keep)tex(r);tex(player);
  for(const [o] of indoor.hidden){o.visible=false;freeGPU(o,keepTex);}}
function indoorShow(){if(!indoor.hidden)return;for(const [o,v] of indoor.hidden)o.visible=v;indoor.hidden=null;scene.background=indoor.bg;sky.dome.visible=indoor.dome;}
function indoorSet(m){const keep=q.get('indoor')==='0'?null:indoorKeep(m);
  if(!keep){if(indoor.on){indoor.on=false;indoor.gen++;if(indoor.hidden)indoorShow();}lifeG.visible=m==='city';worldG.visible=m==='city'||m==='office'||(m==='home'&&home&&home.physical);return;}
  if(indoor.on&&indoor.mode===m&&indoor.keep&&indoor.keep.length===keep.length&&keep.every((o,i)=>o===indoor.keep[i]))return;
  if(indoor.hidden)indoorShow();indoor.on=true;indoor.mode=m;indoor.keep=keep;const g=++indoor.gen;
  // the picture waits for the city near him to finish loading (straight away when he walks in; longer when the game starts in here)
  Promise.race([stream.ready(),new Promise(r=>setTimeout(r,8000))]).then(()=>{if(g!==indoor.gen||!indoor.on)return;
    try{indoorCapture(keep);indoorHide(keep);}catch(e){console.warn('inside view failed',e&&e.message);indoorShow();}});}
// the time of day moved on while he's inside: the picture is taken again (the city is shown for that one picture, then freed again)
function indoorTick(){if(!indoor.on||!indoor.hidden||dayPhase()===indoor.phase)return;const keep=indoor.keep;
  try{indoorShow();indoorCapture(keep);indoorHide(keep);}catch(e){console.warn('inside view failed',e&&e.message);indoorShow();}}
const lodFigures=()=>{for(const id of RIGGED){const b=office.figs[id].userData.rigged;if(b)b.lod(HIM.distanceTo(office.figs[id].position));}
  for(const [a] of PLACE_RIGGED){const b=a.fig.userData.rigged;if(b&&a.group.visible)b.lod(HIM.distanceTo(a.fig.getWorldPosition(_lodV)));}};const _lodV=new THREE.Vector3();
// ---- player: Mr. Burrus
let player=makeFigure({shirt:'#1c2233',pants:'#1c2233',tie:'#d4a017',skin:'#8a5a3a',hair:'#0e0b09',label:'MR. BURRUS',labelColor:'#ffd24a',big:true});scene.add(player);
const P={x:25,z:-9,y:0,yaw:Math.PI,path:null,moving:false,onArrive:null,speed:4.6,mode:'city',home:'tarell'};
// ---- life: needs, moods, money, relationships, who you're playing (life.js), saved on the server
import {isHim,canAsk,canGo,awayFromOffice} from './own.js';   // what is his alone
const api=new Api(q);const life=new Life(api,(m,ms)=>toast(m,ms,{title:'Needs'}));const himNow=()=>isHim(life.s.player);api.may=path=>canAsk(life.s.player,path);
// ignored needs play out on his body (owner 2026-12-17, "just like sims"): an accident leaves a puddle and he stands ashamed,
// passing out or fainting drops him to the floor for a few seconds then he gets up groggy, reeking sends flies round him.
life.onNeed=(kind,id)=>{if(id!==life.s.player||!player)return;
  if(kind==='accident'){playAct(player,'sad',4);needPuddle();}
  else if(kind==='hospital'){P.path=null;if(player)playAct(player,'lie',4);later(()=>toWard(),2600);}
  else if(kind==='passout'||kind==='faint'){P.path=null;playAct(player,'lie',6);later(()=>playAct(player,'getup',2.5),6000);later(()=>playAct(player,'tired',4),8500);}
  else if(kind==='reeking')needFlies(true);
  else if(kind==='meltdown'||kind==='isolated')playAct(player,'sad',4);};
// the real calendar's holiday says hello once a day (seasons.js)
{const c=calendarOn();if(c.today.length){const k='holiday:'+c.date.y+'-'+c.date.m+'-'+c.date.d;try{if(!localStorage.getItem(k)){localStorage.setItem(k,'1');later(()=>toast(c.today.map(h=>`${h.icon} Happy ${h.name}!`).join(' ')+' Life › Calendar has the traditions.',8000,{title:'Holiday'}),9000);}}catch(e){}}}
let needFlyGroup=null;
function needPuddle(){const g=new THREE.Mesh(new THREE.CircleGeometry(.42,28),new THREE.MeshStandardMaterial({color:0xc9b25a,roughness:.05,metalness:0,transparent:true,opacity:.55,depthWrite:false}));
  g.rotation.x=-Math.PI/2;g.position.set(P.x,yFor(P.mode,P.x,P.z)+.012,P.z);g.scale.set(1,.8,1);scene.add(g);
  later(()=>{scene.remove(g);g.geometry.dispose();g.material.dispose();},45000);}
function needFlies(on){if(!on){if(needFlyGroup){scene.remove(needFlyGroup);needFlyGroup=null;}return;}if(needFlyGroup)return;
  needFlyGroup=new THREE.Group();const m=new THREE.MeshBasicMaterial({color:0x111111});
  for(let i=0;i<7;i++){const f=new THREE.Mesh(new THREE.SphereGeometry(.012,6,4),m);f.userData.ph=i*.9;needFlyGroup.add(f);}scene.add(needFlyGroup);}
function needFliesTick(t){if(!needFlyGroup)return;const c=life.me&&life.me.needs;if(!c||c.hygiene>20){needFlies(false);return;}
  const y=yFor(P.mode,P.x,P.z)+1.75;needFlyGroup.children.forEach((f,i)=>{const a=t*3.1+f.userData.ph;f.position.set(P.x+.32*Math.cos(a)*(1+.3*Math.sin(t*5+i)),y+.15*Math.sin(t*4+i),P.z+.32*Math.sin(a*1.3));});}
// Dion (owner 2026-12-12): heavyset, long hair up in a bun, skin a little darker than S.T.E.P.H.A.N.I.E.'s
const figs={tarell:player,dion:makeFigure({heavy:true,bun:true,skin:'#9a6440',hair:'#140d09',shirt:'#2f3a2f',pants:'#23262c',label:'DION',labelColor:'#7fd3ff',big:true})};scene.add(figs.dion);
const DEFPOS={tarell:{mode:'city',x:25,z:-9,yaw:Math.PI,home:'tarell'},dion:{mode:'city',x:DION_DOOR.go[0],z:DION_DOOR.go[1],yaw:DION_DOOR.yaw,home:'dion'}};
// Anyone in a household can be played (owner, 2026-12-17, households like The Sims). Mr. Burrus and Dion are always drawn where they
// were left; a household member being played gets a body of their own (their photo-built one where there is one), and is drawn by
// the life sim again (lifeplay's household) once he plays someone else.
const otherId=()=>life.s.player==='tarell'?'dion':'tarell';
let play=null;   // the life sim in the world (made below, once the scene is ready)
const others=()=>['tarell','dion'].filter(id=>id!==life.s.player);
const nameOf=id=>PLAYABLE[id]?PLAYABLE[id].name:((play&&play.sim.person(id))||{}).name||id;
// where someone not yet played starts: at their household's door (homes not built yet start downtown, by Empire Tower)
// a saved spot counts only on the map it was saved on (owner, 2026-12-18: "standing in a place that looks like a sunset": his last spot
// was from the old map). Raise MAP_V whenever places or rooms move: everyone then starts at their usual place once.
const MAP_V=3,spotOk=p=>!!(p&&p.map===MAP_V&&Number.isFinite(p.x)&&Number.isFinite(p.z));
const madeSim=id=>{const s=/^sim/.test(id)&&!isCrew(id)?life.sims()[id]:null;return s&&!s.deleted?s:null;};   // somebody he made in Create-A-Sim
const posFor=id=>{const c=life.s.chars[id];{const s=madeSim(id);if(s&&s.placed&&id!==life.s.player&&Number.isFinite(s.placed.x))return {...s.placed,map:MAP_V};}if(c&&spotOk(c.pos))return c.pos;if(DEFPOS[id])return DEFPOS[id];{const e=cast&&cast.get(id);if(e&&e.at)return {home:'tarell',...e.at()};}   // someone of the game's own: where they are standing
  const h=((play&&play.sim.person(id))||{}).home,hp=play&&play.sim.placeOf&&play.sim.placeOf(id);const base=hp?{mode:'city',x:hp.live.go[0],z:hp.live.go[1],yaw:hp.live.yaw+Math.PI,home:'tarell'}:h==='dion'?{...DEFPOS.dion,home:'dion'}:h==='mansion'?{mode:'city',x:STEPH_DOOR.go[0],z:STEPH_DOOR.go[1],yaw:STEPH_DOOR.yaw,home:'mansion'}:APTS[h]?{mode:'city',...apts.out(h),home:h}:{...DEFPOS.tarell,home:'tarell'};
  // their own spot near it, never on top of Mr. Burrus or Dion: a few metres out on a circle, the angle from their id
  let k=0;for(const c of String(id))k=(k*31+c.charCodeAt(0))>>>0;const a=(k%360)*Math.PI/180,r=3.2+(k%5)*.6;
  const x=base.x+Math.cos(a)*r,z=base.z+Math.sin(a)*r,nn=world.nav&&world.nav.nearest(x,z,8);return {...base,x:nn?nn[0]:x,z:nn?nn[1]:z};};
// everyone in the game (cast.js; made below with the life sim): their body as the world has it, until he gives them another look in Create-A-SIM
let cast=null;const ownFig=id=>places.own&&places.own[id]?places.own[id]():null;
const castBody=(id,p)=>{const own=madeSim(id);if(own)return new SimBody(own,anims);const e=!p.look&&cast&&cast.get(id);if(e&&e.nb)return new SimBody(bodySpec(e.nb),anims);if(e&&e.look)return new SimBody(npcSpec(id,{gender:e.gender,...e.look}),anims);return new SimBody(lookSpec(p),anims);};
// his own body on its way: the title waits for it (notYet), whether it comes or fails
const bodyOn=(f,p)=>{f.userData.bodyOn=true;const off=()=>{f.userData.bodyOn=false;};p.then(off,off);return p;};
function figFor(id){if(figs[id])return figs[id];const p=(play&&play.sim.person(id))||{},st=!madeSim(id)&&STAGES.find(x=>x.id===p.stage)||STAGES[4];
  // no block figure (owner, 2026-12-17): an empty figure with their name, which gets their photo body, or a Create-A-SIM body of the
  // right kind with their own look, as soon as it's built
  const f=new THREE.Group();f.name='played-'+id;const lab=labelSprite(String(p.name||id).toUpperCase().slice(0,24),'#ffd24a','',.5);lab.position.y=2.1;f.add(lab);f.userData.label=lab;
  f.userData.setPose=()=>{};f.scale.setScalar(st.scale);scene.add(f);figs[id]=f;
  {const own=!p.look&&ownFig(id);if(own){f.add(own);f.userData.setPose=(q,dt)=>own.userData.setPose(q,dt);f.remove(lab);return f;}}
  if(anims){const body=!p.look&&CHAR_IDS.includes(id)?null:castBody(id,p);
    bodyOn(f,body?body.init().then(b=>{b.lodOnly=mobile;attachBody(f,b);if(suitUp&&SUIT_OF[id])suitUp.add(f,SUIT_OF[id],{auto:()=>area==='gothcity'||P.mode==='cave'||sky.hour>=21||sky.hour<5});return b;}):upgradeFigure(f,id,anims)).then(b=>{if(b&&b.setLook&&!madeSim(id))b.setLook({head:STAGE_HEAD[p.stage]||1});}).catch(e=>console.warn('body failed',id,e&&e.message));}
  return f;}
// ---- portraits for the Households panel (owner, 2026-12-17: "the households should show the characters that are in that
// household like sims"): each person's own body (their photo body or Create-A-SIM look, at their life stage) built once off
// screen, posed standing, lit like a studio headshot and rendered to a small picture; cached per person and stage
const portraits={},portraitWait={};let pRT=null,pScene=null,pCam=null;
function portraitOf(id,done){const p=play&&play.sim.person(id);if(!p||!anims)return null;const key=id+':'+p.stage+':'+(p.lookV||0)+':'+((madeSim(id)||{}).edited||0);
  if(portraits[key])return portraits[key];if(portraitWait[key])return null;portraitWait[key]=1;
  const st=STAGES.find(x=>x.id===p.stage)||STAGES[4],f=new THREE.Group();f.userData.setPose=()=>{};
  const own=!p.look&&ownFig(id);if(own){own.traverse(o=>{if(o.isSprite)o.visible=false;});own.userData.setPose({moving:false},.1);portraits[key]=shoot(own,1);delete portraitWait[key];return portraits[key];}
  const body=!p.look&&CHAR_IDS.includes(id)?null:castBody(id,p);
  (body?body.init().then(b=>attachBody(f,b)):upgradeFigure(f,id,anims)).then(b=>{if(b&&b.setLook&&!madeSim(id))b.setLook({head:STAGE_HEAD[p.stage]||1});
    for(let i=0;i<12;i++)f.userData.setPose({moving:false},.1);
    portraits[key]=shoot(f,st.scale);delete portraitWait[key];done&&done();}).catch(e=>{console.warn('portrait failed',id,e&&e.message);delete portraitWait[key];});
  return null;}
function shoot(f,scale){const W=192,H=240;
  if(!pRT){pRT=new THREE.WebGLRenderTarget(W,H,{samples:4,type:THREE.HalfFloatType});pScene=new THREE.Scene();pCam=new THREE.PerspectiveCamera(22,W/H,.05,20);
    pScene.add(new THREE.HemisphereLight(0xdfe8ff,0x2a2520,1.1));const key=new THREE.DirectionalLight(0xfff1e0,2.4);key.position.set(1.2,2.2,2.4);const rim=new THREE.DirectionalLight(0x9fc4ff,1.6);rim.position.set(-1.6,2,-1.8);pScene.add(key,rim);}
  pScene.add(f);f.updateMatrixWorld(true);const bb=new THREE.Box3();f.traverseVisible(o=>{if(o.isMesh)bb.expandByObject(o);});const h=Math.max(.4,bb.max.y-bb.min.y),cx=(bb.min.x+bb.max.x)/2,cz=(bb.min.z+bb.max.z)/2;
  const top=bb.max.y,ty=top-h*.13,span=Math.max(.32,h*.36),d=span/2/Math.tan(THREE.MathUtils.degToRad(11));
  pCam.position.set(cx+d*.12,ty+span*.05,cz+d);pCam.lookAt(cx,ty-span*.05,cz);
  const old=renderer.getRenderTarget(),oc=renderer.getClearColor(new THREE.Color()),oa=renderer.getClearAlpha();
  renderer.setRenderTarget(pRT);renderer.setClearColor(0x000000,0);renderer.clear();renderer.render(pScene,pCam);
  const px=new Uint16Array(W*H*4);renderer.readRenderTargetPixels(pRT,0,0,W,H,px);renderer.setRenderTarget(old);renderer.setClearColor(oc,oa);pScene.remove(f);
  const c=document.createElement('canvas');c.width=W;c.height=H;const cx2=c.getContext('2d'),img=cx2.createImageData(W,H);
  // a render target gets linear light with no tone mapping: ACES filmic and the sRGB curve here, as the screen would
  const half=THREE.DataUtils.fromHalfFloat,aces=v=>{v*=.6;return Math.min(1,Math.max(0,(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14)));},srgb=v=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((H-1-y)*W+x)*4,o=(y*W+x)*4;for(let k=0;k<3;k++)img.data[o+k]=Math.round(srgb(aces(half(px[i+k])))*255);img.data[o+3]=Math.round(Math.min(1,Math.max(0,half(px[i+3])))*255);}
  cx2.putImageData(img,0,0);return c.toDataURL('image/png');}
const homeY=()=>home&&home.floorY||0;
// the floor he is LOOKING at inside a home (the level switcher), and its height; his own floor unless he switched
const viewFl=()=>home?home.viewFloor??home.floor??0:0,viewY=()=>home&&home.viewY!=null?home.viewY:homeY();
const yFor=(m,x,z)=>m==='office'?OFFY:m==='cave'?LY:m==='home'?homeY():groundY(x,z);
// ---- Create-A-Empire SIM (owner, 2026-12-14 / 12-16; simSpec.js, simBody.js, simCreator.js): the characters he makes in the phone's
// 🧬 app, saved in the game's save. The ones he placed stand where he put them; like every other character they are drawn only
// in the area (and building) he's in, built only once the camera is near, full detail up close and the light copy far off.
// the neighbours: knock at any house in the Suburbs, somebody opens, and there is a furnished home and a household inside (neighbors.js)
const showroom=new Showroom({get camera(){return camera;},ask:(d,f)=>openDialogue(d,f),warm:l=>warmObjs(l,4000,true)});setShowroom((home,X,Z,id)=>showroom.open(home,X,Z,id));
const venues=new Venues({scene,homes,amen,world,P});HOME_AREA.vn='city';
// the four city apartments: built when somebody goes in, taken down after (aptHome.js); the pieces of the building he is inside step aside
const apts=new Apartments({scene,homes,amen,P,shell:(ids,v)=>{if(!fronts||!fronts.items)return;for(const id of ids){const L=fronts.items[id];if(L&&!!L[0].hidden!==v){L[0].hidden=v;fronts.dirty=true;}}}});
function aptLift(){if(busy)return;const to=home.floor?0:1;playAct(player,'use',1);status(to?'Going up…':'Going down to the lobby…',1500);busy=true;P.path=null;fadeTo(1,450);later(()=>{home.setFloor(to);home.tick(0);P.yaw=home.liftYaw;snapCam();fadeTo(0,500);busy=false;status(to?home.title+'.':home.building+'.',2200);},900);}
const neighbors=new Neighbors({owners:()=>houseOwners(),scene,homes,sim:()=>play.sim,amen,world,P,camera,labelSprite,anims:()=>anims,hour:()=>sky.hour,day:()=>new Date().getDay(),rel:p=>life.rel(p.id)});
const simPeople=anims?new SimPeople(scene,anims,{labelSprite,yFor,areaOf:areaAt}):null;
const simSpot=()=>{let x=P.x+Math.sin(P.yaw)*1.4,z=P.z+Math.cos(P.yaw)*1.4;const nav=navFor(),n=nav&&nav.nearest(x,z,6);if(n){x=n[0];z=n[1];}return{x,z,yaw:Math.atan2(P.x-x,P.z-z),mode:P.mode,home:P.home,floor:home.floor||0};};
// the cards' pictures: each body's light copy, one at a time, freed as soon as its picture is taken
const basePics={},basePicWait={};let basePicQ=Promise.resolve();
function basePic(id,done){if(basePics[id])return basePics[id];if(basePicWait[id]){basePicWait[id].push(done);return null;}basePicWait[id]=[done];
  basePicQ=basePicQ.then(async()=>{const f=new THREE.Group(),b=await new SimBody(blankSpec(id,''),anims).init();f.add(b.group);for(let i=0;i<12;i++)b.setPose({moving:false},.1);basePics[id]=shoot(f,1);b.dispose();for(const d of basePicWait[id])d(basePics[id]);delete basePicWait[id];await new Promise(r=>setTimeout(r,30));}).catch(e=>{console.warn('portrait failed',id,e&&e.message);delete basePicWait[id];});return null;}
const creatorOpts=()=>({portrait:basePic,renderer,anims,life,toast:(m,ms)=>status(m,ms),placeHere:simSpot,onChange:()=>{if(simPeople)simPeople.sync(life.sims());crewSync();}});
// the new Create-A-Sim (simStudio.js); somebody made on a photo body before it opens in the screen they were made with
const studioNew=anims?new SimStudio(creatorOpts()):null,studioOld=anims?new SimCreator(creatorOpts()):null;let creator=studioNew;
let casBack=null;
// o: {done(sim), ask: the button's word}. Leaving it goes back to the Households screen when that is where he came from
function openCreator(spec,o={}){casBack=play&&play.ui.open?'house':null;if(play)play.ui.close();if(!creator)return toast('The character creator needs the animation library, which did not load.');ui.closePhone();closeDialogue();creator=spec&&!spec.look?studioOld:studioNew;creator.onClose=()=>{const b=casBack;casBack=null;if(b&&play)play.ui.show(b);};creator.start(spec,o);}
// markers
const ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.07,8,24),new THREE.MeshBasicMaterial({color:0xffd24a,transparent:true,opacity:0,depthTest:false,fog:false}));ring.rotation.x=Math.PI/2;ring.renderOrder=15;scene.add(ring);
const selRing=new THREE.Mesh(new THREE.TorusGeometry(.8,.07,8,28),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,depthTest:false,fog:false}));selRing.rotation.x=Math.PI/2;selRing.visible=false;selRing.renderOrder=15;scene.add(selRing);
const tagL=[];const tag=(txt,x,y,z,c='#ffd24a',s=1)=>{const l=labelSprite(txt,c,'',s);l.position.set(x,y,z);tagsG.add(l);tagL.push(l);return l;};
// a place's name shows as he comes near it: from across downtown they were specks of yellow on other buildings' walls (2026-12-25)
function nearTags(){const p=camera.position;for(const l of tagL){const d=Math.hypot(l.position.x-p.x,l.position.z-p.z),k=Math.max(0,Math.min(1,(42-d)/10));l.visible=k>0;l.material.opacity=k;}}
tag('▲ ELEVATOR',25,6.4,-11,'#ffd24a',1.1);tag('🎬 THE STUDIO',-25,11.2,-10,'#ff69b4',1.6);tag("🔬 S.T.E.P.H.A.N.I.E.'S HOUSE",STEPH_DOOR.go[0],12.4,STEPH_DOOR.go[1]-2,'#ff9ccb',1.1);tag("🏠 JACKIE'S HOUSE",JACKIE.x,JACKIE.T+9.4,JACKIE.z-7,'#ff8f8f',1.1);tag("🏠 DION'S HOUSE",DION.x-19,7.4,DION.z,'#7fd3ff',1.1);for(const [t,x,y,z] of amen.signs)tag(t,x,y,z,'#ffffff',.8);tag('🏠 YOUR HOUSE',HOUSE.x,7.6,HOUSE.z+8.5,'#ffd24a',1.1);tag('🏠 YOUR PENTHOUSE',PENT.door[0],7.4,PENT.door[1]+1.6,'#ffd24a',1.15);tag('🅿️ YOUR GARAGE',GARAGE.door[0]+1.2,4.6,GARAGE.door[1],'#ffd24a',1);
for(const e of EXITS)if(APART.has(e.to))tag(e.label,e.x,4.2,e.z,AREAS[e.to].color,1.15);   // only the boat to the Savage Land: everywhere else is a road now (owner, 2026-12-24)
split.split(tagsG);
const homeTags=[];

// ---- camera orbit
const cam={yaw:0,pitch:.95,dist:34,tx:25,ty:1,tz:-3,min:2.5,max:150,sx:25,sy:1,sz:-3};
// the estates' buildings too (chapel, Wayne Manor, the mansion, the keep), roofs included: the camera keeps clear of them
const camClear=new CamClear();let camLots=null;const CAM_LOTS=()=>camLots&&camLots.n===world.lots.length?camLots:(camLots=[...world.lots,...PLACE_LOTS],camLots.n=world.lots.length,camLots);
// every zoom goes through here. Held in by a building, zooming in starts from where the camera really is, not from where it would like to be
// The camera has no barriers (owner, 2026-12-24: "the camera fix is being able to go wherever on the map, no barrier"): dragged, it goes anywhere on the whole map, out of any
// house or the office, over the sea, the Marches and the Savage Land, and what is under it is drawn. Once he has touched it no building moves it. Walking on, or ◎, brings it
// back. Nothing else about the camera was asked for: no new keys, no new modes. Free camera (V, or R3) is as it was.
const PMIN=-1.1,PMAX=1.5;cam.w=1;cam.ph=0;cam.fly=false;cam.out=false;cam.mineT=-9;
const view=()=>cam.out?'city':P.mode;   // what the camera is looking at: he may be indoors while it is outside
function mine(){cam.mineT=t;if(cam.mine||P.mode!=='city')return;cam.mine=true;if(cam.w>.01&&cam.shown!=null&&cam.shown<cam.dist-.05){cam.wish=cam.dist;cam.dist=cam.zd=cam.shown;cam.wishTo=cam.dist;}if(cam.w>.01&&cam.shownP!=null)cam.pitch=cam.shownP;cam.w=0;}
function turnBy(dy,dp){cam.hand=(cam.hand||0)+1;mine();cam.yaw+=dy;cam.pitch=clamp(cam.pitch+dp,PMIN,PMAX);}
function loosen(){if(cam.loose)return;mine();cam.loose=true;cam.px=cam.tx;cam.pz=cam.tz;cam.ph=0;}
// how far it may go: the whole map. Past the walls of a house or the office it is outside, over the front door
const MAPBOX=AREA_IDS.reduce((m,id)=>{const b=AREAS[id].box;return [Math.min(m[0],b[0]),Math.min(m[1],b[1]),Math.max(m[2],b[2]),Math.max(m[3],b[3])];},[-2550,-2800,2950,1900]);
function holdView(){if(view()!=='city'&&!(hb&&hb.on)&&!busy){const [x0,z0,x1,z1]=P.mode==='home'&&home.bounds?home.bounds():[P.x-32,P.z-32,P.x+32,P.z+32];
    if(cam.px<x0-9||cam.px>x1+9||cam.pz<z0-9||cam.pz>z1+9)lookOut();}
  if(view()==='city'){cam.px=clamp(cam.px,MAPBOX[0]-300,MAPBOX[2]+300);cam.pz=clamp(cam.pz,MAPBOX[1]-300,MAPBOX[3]+300);}}
function outside(on){sky.setOutdoor(on||P.mode==='city');sky.setInterior(!on&&P.mode==='office');amen.setMode(on?'city':P.mode,P.home);places.setMode(on?'city':P.mode);
  if(P.mode==='home'&&home){for(const o of home.meshes)o.visible=!on;for(const l of home.lights)l.visible=!on;if(home.inside)home.inside(!on);}cityShown(on?'city':P.mode);}
function lookOut(){const d=doorNow()||P;cam.out=true;cam.ph=0;cam.px=cam.sx=d.x;cam.pz=cam.sz=d.z;cam.sy=cam.ty=groundY(d.x,d.z)+1;cam.dist=cam.zd=Math.max(cam.dist,30);outside(true);showAreas();status('Outside. ◎ brings the camera back in.',2200);}
function lookIn(){if(!cam.out)return;cam.out=false;outside(false);showAreas();cam.dist=cam.zd=P.mode==='home'?14:26;cam.tx=P.x;cam.tz=P.z;cam.ty=baseY()+1;cam.sx=cam.tx;cam.sy=cam.ty;cam.sz=cam.tz;}
function flyBy(lx,ly,up,fast,dt){if(!lx&&!ly&&!up)return;cam.hand=(cam.hand||0)+1;loosen();const v=Math.max(7,cam.dist*.85)*(fast?2.6:1)*dt,s=Math.sin(cam.yaw),c=Math.cos(cam.yaw);cam.px+=(c*lx+s*ly)*v;cam.pz+=(-s*lx+c*ly)*v;cam.ph=clamp(cam.ph+up*v*.7,view()==='city'?-30:-3,view()==='city'?320:30);holdView();}
function setFly(on){if(on&&(busy||drive.driving||fights()||playing()||(hb&&hb.on)))return;if(on){loosen();cam.fly=true;P.path=null;status('🎥 Free camera. Move keys or left stick to go anywhere, E and Q or ↑ ↓ for height. V or R3 to come back.',5200);}else{follow0();status('Back to him.',1200);}}
function zoomBy(f){mine();const at=f<1&&cam.shown!=null&&cam.shown<cam.dist-.3?cam.shown:cam.dist;if(at!==cam.dist)cam.zd=at;cam.dist=clamp(at*f,cam.min,view()==='city'&&!(drive&&drive.driving)?620:cam.max);camClear.release();}
function placeCamera(dt,snap){if(photo&&photo.on){photo.eye(dt);CUT.uOn.value=0;CUT.uWall.value=0;return;}if(window.__shotCam){const c=window.__shotCam;camera.position.set(c[0],c[1],c[2]);camera.lookAt(c[3],c[4],c[5]);CUT.uOn.value=0;{const dx=c[3]-c[0],dz=c[5]-c[2],L=Math.hypot(dx,dz)||1,f=Math.min(L,24)/L;cam.sx=c[0]+dx*f;cam.sy=c[1]-1.6;cam.sz=c[2]+dz*f;sky.update(0,{x:cam.sx,y:cam.sy,z:cam.sz},camera);}/* the sun's shadows go where the picture is taken; they stayed where he first stood, so every photo of downtown had none (2026-12-25) */if(view()==='home'&&home&&home.view)home.view(c[1]);return;}   // pictures only (photo scripts); nothing is dissolved between him and a camera that isn't his
if(fights()&&fights().eye(dt))return;if(labScene.on&&labScene.eye(dt)){CUT.uOn.value=0;CUT.uWall.value=0;return;}
const k=snap?1:1-Math.exp(-7*dt);cam.sx+=(cam.tx-cam.sx)*k;cam.sy+=(cam.ty-cam.sy)*k;cam.sz+=(cam.tz-cam.sz)*k;
  // zoom eases to cam.dist instead of jumping a step per wheel notch (owner, 2026-12-13: "zoom… kind of buggy going in and out")
  cam.zd=snap||cam.zd==null?cam.dist:cam.zd+(cam.dist-cam.zd)*(1-Math.exp(-12*dt));
  let pitch=cam.pitch,dist=cam.zd;let cx,cy,cz;
  const calc=()=>{cx=cam.sx+Math.sin(cam.yaw)*Math.cos(pitch)*dist;cy=cam.sy+Math.sin(pitch)*dist;cz=cam.sz+Math.cos(cam.yaw)*Math.cos(pitch)*dist;};calc();
  // Out in the city buildings stay solid (owner, 2026-12-12: "when I go behind stuff whatever is supposed to cover me turns
  // see-through, I don't like that"): the camera comes in front of whatever is between it and him instead. Inside a walk-in
  // place (chapel, Wayne Manor, the keep) the cutaway stays, the way The Sims drops the walls.
  const inside=!cam.out&&view()==='city'&&places.zone('city',P.x,P.z)==='chapel';
  // the chapel roof (the *_hc meshes) lifts off while he is inside it
  // (and the villa's upper storey _hv, the chapel's roof _hc); one suffix per building so the others stay whole in the distance
  { const suf=wallsNow(dt,inside?places.zone('city',P.x,P.z):null).lift;if(suf!==cam.hiOff){cam.hiOff=suf;scene.traverse(o=>{if(o.isMesh&&/^place-.*_h[ivc]$/.test(o.name))o.visible=!suf||!o.name.endsWith(suf);});}}
  // camClear.js: smooth all the way round, and turning never moves it back out by itself
  if(view()==='city'&&!inside){const ox=cam.tx-(cam.px0??cam.tx),oz=cam.tz-(cam.pz0??cam.tz),mv=P.moving||!!(drive&&drive.driving&&drive.car&&Math.abs(drive.car.v)>.5)||ox*ox+oz*oz>1e-6;cam.px0=cam.tx;cam.pz0=cam.tz;
    const gone=wallsW.dropped,r=camClear.step(dt,gone.length?CAM_LOTS().filter(l=>!gone.some(g=>g===l||(g.x0===l.x0&&g.z0===l.z0))):CAM_LOTS(),cam.sx,cam.sy,cam.sz,cam.yaw,pitch,dist,{snap,moving:mv,low:!!(drive&&drive.driving)}),car=!!(drive&&drive.driving);if(car&&!drive.held&&!cam.loose)cam.mine=false;
    cam.w=cam.mine||cam.loose?0:snap||car?1:cam.w+(1-cam.w)*(1-Math.exp(-1.6*dt));const w=cam.w;if(w>0&&(r.dist<dist-.001||r.pitch>pitch+.001)){dist+=(r.dist-dist)*w;pitch+=(r.pitch-pitch)*w;calc();}cam.shown=dist;cam.shownP=pitch;}else{camClear.reset();cam.shown=cam.shownP=null;}
  // never under the ground: held just over it, the view looks up instead, so he can see the tops of the towers
  let up=0;{const f=view()==='city'?groundY(cx,cz)+.45:pitch<.15?floorY()+.45:-1e9;if(cy<f){up=Math.max(0,f-cy);cy=f;}}
  if(typeof drive!=='undefined'&&drive.hoodCam&&view()==='city'){const c=drive.car,s=Math.sin(c.yaw),q=Math.cos(c.yaw),y=groundY(c.x,c.z)+1.24;camera.position.set(c.x+s*.42,y,c.z+q*.42);camera.lookAt(c.x+s*.42-Math.sin(cam.yaw)*10,y+.1-Math.sin(cam.pitch)*10,c.z+q*.42-Math.cos(cam.yaw)*10);return;}
  camera.position.set(cx,cy,cz);camera.lookAt(cam.sx,cam.sy+(cam.sy>20?.4:.9)+up,cam.sz);CUT.uA.value.copy(camera.position);CUT.uB.value.set(cam.sx,cam.sy+.4,cam.sz);CUT.uOn.value=(view()==='home'&&!home.cutaway)||(view()==='city'&&!inside)?0:1;{const under=inside&&underRoof(camera.position)&&!(WALLS&&WALLS.mode>1);if(under!==chapelIn){chapelIn=under;}const off=inside&&!under&&camera.position.y>5;if(off!==chapelOff&&fronts&&fronts.items){chapelOff=off;for(const q of fronts.items.ch_roof||[])q.hidden=off;fronts.dirty=true;}setLots(under?{...wallsW,boxes:wallsW.boxes.filter(b=>!b.roof)}:wallsW,WALLS?WALLS.mode:1,camera.position);}setWallMap(view()==='home'&&home.wallMap?home.wallMap():view()==='office'&&office.wallMap?office.wallMap():null,view()==='home'?home.ox:0,view()==='home'?home.oz:0);if(view()==='home'&&home.view)home.view(camera.position.y);
  // inside a home the walls follow the walls button (Sims up / cutaway / down) and nothing else is dithered away
  if(view()==='home'&&home.cutaway){CUT.uOn.value=0;CUT.uWall.value=labScene.on||cam.aimK>.3?0:WALLS?WALLS.mode:1;CUT.uFloor.value=viewY();const kb=home.keepBoxes?home.keepBoxes():[];
    CUT.uKeep.value.forEach((v,i)=>{const b=kb[i];if(b)v.set(b[0],b[1],b[2],b[3]);else v.set(0,0,0,0);});}else{const m=WALLS?WALLS.mode:1;CUT.uWall.value=view()==='city'&&!inside&&m<2?0:m;CUT.uFloor.value=baseY();CUT.uKeep.value.forEach(v=>v.set(0,0,0,0));}}
let chapelIn=false,chapelOff=false;   // the chapel: the camera is in there with him, under the roof / its roof is off
// at someone's front door: low and close behind him; null = back to how he had it
let doorCam=null;function doorView(d){if(d){if(!doorCam)doorCam={pitch:cam.pitch,dist:cam.dist};cam.loose=false;cam.yaw=d.out>0?.35:Math.PI+.35;cam.pitch=.3;cam.dist=9;camClear.reset();}else if(doorCam){cam.pitch=doorCam.pitch;cam.dist=doorCam.dist;doorCam=null;}}
// the walls that are down where he is (wallsOff.js); looked at again a few times a second, or at once when he changes place or presses the button
var wallsW={boxes:[],strips:0,lift:'',dropped:[]},wallsKey='',wallsT=0;
function wallsNow(dt,zone){const m=WALLS?WALLS.mode:1,k=P.mode+'/'+zone+'/'+m;wallsT-=dt;if(k!==wallsKey||wallsT<=0){wallsKey=k;wallsT=.3;wallsW=wallsFor({place:P.mode,zone,x:P.x,z:P.z,mode:m,y:baseY(),lots:world.lots,extra:places.places.latveria.boxes});}return wallsW;}
// Sims-style walls (owner, 2026-12-17: "lets add a drop walls feature like sims"): the button by the camera controls, in every
// place (owner, 2026-12-19), goes walls up → cutaway → walls down (PageUp / PageDown on a keyboard too); remembered on this device.
var WALLS={names:['Walls up','Cutaway','Walls down'],icons:['wallsup','wallscut','wallsdown'],
  mode:(()=>{const v=+localStorage.getItem('ec.walls');return v>=0&&v<=2&&localStorage.getItem('ec.walls')!==null?v:1;})(),
  set(m,quiet){this.mode=(m+3)%3;try{localStorage.setItem('ec.walls',this.mode);}catch(_){}const b=$('bWalls');
    if(b){b.title=b.ariaLabel='Walls: '+this.names[this.mode].toLowerCase();b.style.setProperty('--ic',maskUrl(this.icons[this.mode]));}
    if(!quiet)status(this.names[this.mode],1200);}};
let selected=null,follow=true;
function recenter(){const t=selected&&P.mode==='office'?FIG[selected]:null;if(t){cam.tx=t.x;cam.tz=t.z;cam.ty=OFFY+1;}else{cam.tx=P.x;cam.tz=P.z;cam.ty=P.y+1;}}

// ---- UI helpers
// Owner, 2026-12-13: "Alerts should go straight to the phone… I don't want to see those notifications in the middle of the
// screen anymore." toast() is a phone notification (LifeUI.notify: the Alerts list, the 📱 button buzzes and glows);
// status() is a short line at the bottom left, only for an action in progress (walking over, the elevator, sleeping…).
let toastT=0,uiRef=null;const early=[];
function toast(t,ms,o){if(!t)return;const n={title:'Empire City',source:'game',text:String(t),...(o||{})};if(uiRef)uiRef.notify(n);else early.push(n);}
function status(t,ms=2600){const e=$('toast'),h=$('hint');clearTimeout(toastT);const off=()=>{e.style.opacity=0;h.style.visibility='';};if(!t)return off();e.textContent=t;e.style.opacity=1;h.style.visibility='hidden';toastT=setTimeout(off,ms);}
// the name of the house he is in, off the house itself (they all read HOME · SUBURBS, 2026-12-24)
function homeSign(){const h=homes[P.home];return P.home==='garage'?'GARAGE · EMPIRE CITY':P.home==='tarell'?'PENTHOUSE · EMPIRE CITY':h&&h.title?h.title.toUpperCase():'HOME';}
function hint(){const e=$('hint');e.textContent=P.mode==='city'?(area==='city'?'Tap the ground to walk · tap people to chat'+(himNow()?' · gold door = elevator to the office · YOUR PENTHOUSE sign = home · pink marquee = The Studio':'')+' · 🧭 Places to travel':'Tap the ground to walk · tap people to chat · signs at the edge lead on · 🧭 Places to travel'):P.mode==='office'?'Tap a persona for info · drag them around · tap the wall board · tap the elevator to go down':P.mode==='home'?(P.home==='lab'?'The lab · tap people and things · tap the elevator to go back up':P.home==='garage'?'Your garage · 🚗 Car drives it out · tap the elevator to go up to the penthouse · tap the lobby door to walk out':P.home==='tarell'?'Tap the bed to sleep · tap the elevator to go down (the street or your garage)':'Tap the bed to sleep · tap the door to leave'):'The Batcave · tap Batman to talk · tap the glowing pad to go back up';$('where').textContent=P.mode==='city'?(AREAS[area]||AREAS.city).name.toUpperCase():P.mode==='office'?'EMPIRE TOWER · OFFICE':P.mode==='home'?homeSign():P.mode==='cave'?'BATCAVE · BELOW WAYNE MANOR':'LAB · UNDER THE MANSION';}
function fmtClock(){const h=sky.hour,hh=Math.floor(h),mm=Math.floor((h-hh)*60);const ap=hh>=12?'PM':'AM';return `${((hh+11)%12)+1}:${String(mm).padStart(2,'0')} ${ap}`;}
const fade=$('fade');if(q.has('capture'))fade.style.transition='none';function fadeTo(a,ms=450){fade.style.transitionDuration=ms+'ms';fade.style.opacity=a;}

// ---- walking
// ---- Lake Serene (lakePlay.js): the boats, a rod, the fire. Made the first time he is there
let fort=null;const forter=()=>fort||(fort=new FortPlay({spend:n=>play.sim.spend(play.sim.me,n),cash:()=>play.sim.cash(play.sim.me),scene,fronts,P,cam,camera,player:()=>player,nav:world.nav,here:()=>area==='fort'&&P.mode==='city',walk:(x,z,f)=>walkTo(x,z,f),status,sound:fortSound,ground:groundY,later,act:(k,s)=>playAct(player,k,s),fill:(fx,md)=>life.fill(fx,md),skill:n=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,'fitness',n);},level:()=>play&&play.sim?play.sim.skillLv(life.s.player,'fitness')||0:0,
  save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},person:()=>play&&play.sim&&play.sim.person(life.s.player),sim:()=>play&&play.sim,hour:()=>sky.hour,addHours:h=>portAct().h.addHours(h),dialog:openDialogue,close:()=>closeDialogue(false),makeFigure,rig:(f,k,o)=>rigUp(f,k,o),driving:()=>!!(play&&play.car&&play.car.driving)||!!(hb&&hb.driving),travel:id=>travel(id)}));
// ---- the people behind the desks of the public buildings (staff.js)
let staff=null;const staffer=()=>staff||(staff=new Staff({scene,P,open:()=>P.mode==='home'&&P.home==='vn'?venues.open:null,makeFigure,rig:(f,k,o)=>rigUp(f,k,o),own:()=>nightA?nightA.floor.till():null,hour:()=>sky.hour,closed:(id,p)=>!!robber&&!!play&&robber.closed(id,p)}));let robber=null;
// ---- Empire Beach (beachPlay.js): surfing, volleyball, jet skis, the wheel, the sand
let beach=null;const beacher=()=>beach||(beach=new BeachPlay({spend:n=>!play||!play.sim||play.sim.spend(play.sim.me,n),cash:()=>play&&play.sim?play.sim.cash(play.sim.me):0,scene,fronts,P,cam,camera,player:()=>player,nav:world.nav,here:()=>area==='beach'&&P.mode==='city',walk:(x,z,f)=>walkTo(x,z,f),status,sound:beachSound,ground:groundY,later,act:(k,s)=>playAct(player,k,s),fill:(fx,md)=>life.fill(fx,md),skill:n=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,'fitness',n);},level:()=>play&&play.sim?play.sim.skillLv(life.s.player,'fitness')||0:0,
  wake:(x,z,y,a,b)=>swim.ring(x,z,y,a,b),swimming:()=>!!swim.on,night:()=>sky.s.night>.5,save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},person:()=>play&&play.sim&&play.sim.person(life.s.player),hour:()=>sky.hour,dialog:openDialogue,close:()=>closeDialogue(false),makeFigure,rig:(f,k,o)=>rigUp(f,k,o),driving:()=>!!(play&&play.car&&play.car.driving)||!!(hb&&hb.driving)}));
let lake=null;const laker=()=>lake||(lake=new LakePlay({scene,fronts,P,cam,camera,player:()=>player,nav:world.nav,pier:LAKE_PIER,inLake:()=>area==='lakeside'&&P.mode==='city',grip:(v,d,o,s)=>gripHand(player,v,d,o,s),reach:(v,s)=>handOn(player,v,1,s),open:()=>openHands(player),body:(l,t,k)=>bodyTurn(player,l,t,k),leg:(s,t,p)=>legOn(player,s,t,p),pelvis:()=>hipsOf(player),
  wake:(x,z,y,a,b)=>swim.ring(x,z,y,a,b),status,sound:lakeSound,ground:groundY,later,act:(k,s)=>playAct(player,k,s),night:()=>sky.s.night,fill:(fx,md)=>life.fill(fx,md),skill:n=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,'fitness',n);},spend:n=>!play||!play.sim||play.sim.spend(life.s.player,n),cash:()=>play&&play.sim?play.sim.cash(life.s.player):0,save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},person:()=>play&&play.sim&&play.sim.person(life.s.player),dialog:(d,f)=>openDialogue(d,f),close:()=>closeDialogue(false)}));
// swimming (swim.js): tap the water and he walks to the edge and jumps in
let oceanT=0;const swim=new Swim({scene,P,sites:[...SWIMS,lakeSwim(),beachSwim(()=>oceanY(P.x,P.z,oceanT,liveWave()))],nav:world.nav,player:()=>player,walk:(x,z,f)=>walkTo(x,z,f),status,ground:groundY,fill:(fx,m)=>life.fill(fx,m),skill:n=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,'fitness',n);},save:()=>life.save()});
// Dion's house (dionHome.js): the doors to the pool, the court on the roof (hoopsPlay.js), the robot butler (butler.js)
let hoops=null,butler=null;const bots=new Map();let shopT=0;   // bots: every house robot, Dion's own and the ones people bought (robots.js)
function dionAct(it,key){if(key==='dnback'){if(busy)return;busy=true;doorHand();fadeTo(1,350);if(P.home==='wayne'){later(()=>{setMode('city');P.x=WAYNE_DOOR.backGo[0];P.z=WAYNE_DOOR.backGo[1];P.yaw=Math.PI;P.path=null;snapCam();fadeTo(0,450);busy=false;},380);return;}later(()=>{setMode('city');P.x=DION_DOOR.back[0];P.z=DION_DOOR.back[1];P.yaw=DION_DOOR.yaw+Math.PI;P.path=null;snapCam();fadeTo(0,450);busy=false;},380);return;}
  if(key==='dncourt'){if(!hoops)hoops=new HoopsPlay({scene,home:homes.dion,P,player:()=>player,act:(k,s)=>playAct(player,k,s),hand:(v,w)=>handOn(player,v,Math.max(0,Math.min(1,w))),walk:(x,z,f)=>walkTo(x,z,f),status,sound:ballSound,fill:(fx,m)=>life.fill(fx,m),
      skillOf:()=>{const p=play&&play.sim&&play.sim.person(life.s.player);return (p&&p.skills&&p.skills.fitness)||0;},learn:n=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,'fitness',n);},save:()=>life.save(),name:()=>life.who.name});hoops.start();}}
function butlerPie(b){const s=screenOf(b.x,b.home.floors[b.floor].y+1.9,b.z);pie.onClose=null;pie.show({x:s.x,y:s.y,title:b.id==='dion'&&b===butler?'The butler':'Your robot',items:b.menu},op=>b.tell(op.key));}
function robotAt(id,start,opt){return new Butler({scene,homes,P,busy:()=>busy||!!P.act,status,fill:(fx,m)=>life.fill(fx,m),act:(k,s)=>playAct(player,k,s),dirty:()=>cook.dirtyItems(),wash:d=>cook.clear(d),
    sink:f=>{const u=amen.spots.find(q=>q.area==='home:'+id&&q.floor===f&&(q.use==='fridge'||q.use==='dnbar'||q.use==='sink'));return u?u.go:null;}},id,start,opt);}
function dionTick(dt){homes.dion.tick(dt);if(!cook||!play)return;if(!butler){butler=robotAt('dion',homes.dion.at('butler'));bots.set('dion',butler);}
  if((shopT-=dt)<=0){shopT=2;for(const e of Robots.tickShop(play.sim))if(e.to===life.s.player)status(e.text,5200);
    for(const id of ['tarell','dion','mansion',...Object.keys(APTS)])for(const [i,o] of homes[id]?Robots.robotsIn(play.sim,id).entries():[])if(!bots.has(o.id)){const h=homes[id],up=APTS[id]&&h.at(APTS[id].owner),d=up?{...up,floor:1}:h.spawn,q=h.floors[d.floor||0].nav.nearest(d.x+1.2+i*.9,d.z+.8,8)||[d.x,d.z],m=Robots.model(o.model);bots.set(o.id,robotAt(id,{x:q[0],z:q[1],floor:d.floor||0},{can:m&&m.can,finish:Robots.finish(o.finish)}));}}
  for(const b of bots.values())b.tick(dt);}
// buying one from her, face to face: which, what color, paid
function robotShop(){const s=play.sim,me=life.s.player,list=()=>[...Robots.offers().map(m=>({label:'🤖 '+m.label,k:'m:'+m.id})),{label:'Not today',end:true}];let pick=null;
  openDialogue({who:'S.T.E.P.H.A.N.I.E.',text:`"I build every one of them myself. Which one?" You have ${Robots.usd(s.cash(me))}.`,options:list()},op=>{const k=String(op.k||'');
    if(k.startsWith('m:')){pick=Robots.model(k.slice(2));return{text:`"The ${pick.name.toLowerCase()}. ${pick.line} It is ${Robots.usd(pick.price)}. What color?"`,opts:[...Robots.FINISHES.map(f=>({label:f.name+' · pay '+Robots.usd(pick.price),k:'f:'+f.id})),{label:'Show me the others',k:'back'}]};}
    if(k.startsWith('f:')&&pick){const r=Robots.buy(s,{who:me,home:myHomeId(),modelId:pick.id,finishId:k.slice(2)});if(r.ok)playAct(player,'show',1.4);return{text:r.text,opts:r.ok?[{label:'Thank you',end:true},{label:'One more',k:'back'}]:list()};}
    return{text:'"Take your time."',opts:list()};});}
homes.dion.onView=(inside,f)=>{if(!fronts||!fronts.items)return;const set=(id,v)=>{const L=fronts.items[id];if(L&&!!L[0].hidden!==v){L[0].hidden=v;fronts.dirty=true;}};if(inside&&f>1&&fronts.items.dion_court){fronts.build('dion_court','far');fronts.build('dion_court','near');}   // on its way up before he is
  set('dion_house',inside);set('dion_court',inside&&f<3);};
// ---- S.T.E.P.H.A.N.I.E.'s house and the lab under it (stephHome.js): the hidden elevator behind the bookcase in her study, the garden door, the core, the puppy (pup.js)
const stephSpot=(x,z,f=0)=>[STEPH.x-x,STEPH.z-z,f];   // plan metres (front door at +z) on her lot
homes.mansion.onView=(inside,f)=>{if(!fronts||!fronts.items)return;const set=(id,v)=>{const L=fronts.items[id];if(L&&!!L[0].hidden!==v){L[0].hidden=v;fronts.dirty=true;}};set('steph_house',inside);set('steph_deck1',inside&&f<1);set('steph_deck2',inside&&f<2);};
venues.h.shell=(ids,v)=>{if(!fronts||!fronts.items)return;for(const id of ids){const L=fronts.items[id];if(L)for(const q of L)if(!!q.hidden!==v){q.hidden=v;fronts.dirty=true;}}};
homes.jackie.onView=(inside,f)=>{if(!fronts||!fronts.items)return;const set=(id,v)=>{const L=fronts.items[id];if(L&&!!L[0].hidden!==v){L[0].hidden=v;fronts.dirty=true;}};set('jackie_house',inside);set('jackie_deck1',inside&&f<1);set('jackie_deck2',inside&&f<2);};
homes.keep.onView=inside=>{if(!fronts||!fronts.items)return;const L=fronts.items.cd_keep;if(L&&!!L[0].hidden!==inside){L[0].hidden=inside;fronts.dirty=true;}};
homes.wayne.onView=inside=>{if(!fronts||!fronts.items)return;for(const id of ['wy_west','wy_east','wy_porch','wy_back','wy_stack','wy_tower','wy_turret'])for(const q of fronts.items[id]||[])if(!!q.hidden!==inside){q.hidden=inside;fronts.dirty=true;}};
let doomP=null;const doomer=()=>doomP||(doomP=new DoomPlay({scene,home:homes.keep,places,P,camera,player:()=>player,me:()=>life.s.player,status,sound:doomSound,later,act:(k,s)=>playAct(player,k,s),fill:(fx,m)=>life.fill(fx,m),skill:(sk,n)=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,sk,n);},person:()=>play&&play.sim&&play.sim.person(life.s.player),save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},dialog:openDialogue,close:()=>closeDialogue(false),hour:()=>sky.hour,day:()=>Date.now()/864e5,talk:()=>{const a=places.byId('doom');if(a)actorMenu(a);},gate:()=>leaveHome(),spar:k=>toSpar(k),walk:k=>toTour(k),touring:()=>!!tour&&tour.kind==='castle',march:{offers:()=>quester().offers(),take:j=>quester().take(j),go:w=>toMarches(w)}}));
// the Marches beyond the castle's back wall (questPlay.js): out by the postern, back in by it
let quest=null,bagOut=false;const quester=()=>quest||(quest=new QuestPlay({scene,camera,cam,P,player:()=>player,rec:()=>doomer().rec(),save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},status,dialog:openDialogue,close:()=>closeDialogue(false),talking:()=>dlgOpen,makeFigure,rig:(f,k,o)=>rigUp(f,k,o),loadGLB,fixPos,sound:questSound,later,fill:(fx,m)=>life.fill(fx,m),day:()=>Date.now()/864e5,leave:()=>fromMarches(),
  // B out there: his bag over the fight, which goes on. over(): what lies on top of it, so its keys rest
  bag:()=>{if(inv.open){inv.close();return false;}if(pie.open||padLayers().some(shown))return false;bagOut=true;inv.show();bagOut=false;return inv.open;},over:()=>pause.on?'pause':inv.open?'bag':''}));
let gplay=null;let wild=null;let spar=null,bspar=null;const fights=()=>quest&&quest.on?quest:spar&&spar.on?spar:bspar&&bspar.on?bspar:gplay&&gplay.on?gplay:wild&&wild.on?wild:null;
// the Savage Land (savagePlay.js): by boat off Empire Pier, and back. What he has there is its own: person.savage
const wildRec=()=>{const p=play&&play.sim&&play.sim.person(life.s.player);if(!p)return wildRec._||(wildRec._=newCastaway());return p.savage||(p.savage=newCastaway());};
const savager=()=>wild||(wild=new SavagePlay({scene,camera,cam,P,player:()=>player,rec:wildRec,save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},status,dialog:openDialogue,close:()=>closeDialogue(false),talking:()=>dlgOpen,makeFigure,rig:(f,k,o)=>rigUp(f,k,o),loadGLB,fixPos,sound:questSound,later,fill:(fx,m)=>life.fill(fx,m),day:()=>Date.now()/864e5,night:()=>sky.s.night,leave:()=>fromSavage()}));
async function toSavage(){if(busy||questGo||fights())return false;questGo=true;try{status('The skipper unties the boat. He does not ask when to come back…',3000);const Q=savager();await Q.prepare();const ok=await goArea({mode:'city',...AREAS.savage.entry,label:AREAS.savage.name},{msg:'The boat does not wait.'});if(ok)await Q.begin();return ok;}catch(e){console.warn('savage failed',e&&e.message);status('No boat right now. Try again in a moment.',3200);return false;}finally{questGo=false;}}
function fromSavage(){if(busy)return false;closeDialogue();return goArea({mode:'city',x:442,z:1660,yaw:Math.PI,label:'Empire Pier'},{msg:'Salt on his face, the city coming up out of the haze.',before:()=>{if(wild&&wild.on)wild.end();}});}
// Gotham: its crime, the family and his patrols (gothamPlay.js). His record there is his own: person.gotham
const gothRec=()=>{const p=play&&play.sim&&play.sim.person(life.s.player);if(!p)return gothRec._||(gothRec._=newGotham());return p.gotham||(p.gotham=newGotham());};
const gothamer=()=>gplay||(gplay=new GothamPlay({scene,camera,cam,P,player:()=>player,undress:()=>ownOff(),rec:gothRec,save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},status,dialog:openDialogue,close:()=>closeDialogue(false),talking:()=>dlgOpen,makeFigure,rig:(f,k,o)=>rigUp(f,k,o),loadGLB,fixPos,sound:questSound,later,fill:(fx,m)=>life.fill(fx,m),day:()=>Date.now()/864e5,gotham:()=>world.gotham,shut:()=>busy||socialBusy||dlgOpen||P.mode!=='city'||!!(play&&play.car.driving),go:()=>toPatrol(),leave:()=>{closeDialogue(false);gplay.end();}}));
async function toPatrol(){if(busy||questGo||fights()||area!=='gothcity'||P.mode!=='city')return false;questGo=true;try{status('Gloves on…',1600);await gothamer().begin();return true;}catch(e){console.warn('gotham failed',e&&e.message);status('Not right now. Try again in a moment.',3000);return false;}finally{questGo=false;}}
let questGo=false;async function toMarches(friend=null){if(busy||questGo||quest&&quest.on)return false;questGo=true;try{status('The postern is unbarred…',2600);const Q=quester();await Q.prepare();Q.friend=friend;const ok=await goArea({mode:'city',...AREAS.marches.entry,label:AREAS.marches.name},{msg:'The door shuts behind you.'});if(ok)await Q.begin();return ok;}catch(e){console.warn('marches failed',e&&e.message);status('The postern will not open right now. Try again in a moment.',3200);return false;}finally{questGo=false;}}
// a bout with Doom in the yard: out of the great doors together, and he goes back in when it is done
const sparrer=()=>spar||(spar=new SparPlay({scene,camera,cam,P,player:()=>player,rec:()=>doomer().rec(),save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},status,dialog:openDialogue,close:()=>closeDialogue(false),talking:()=>dlgOpen,makeFigure,rig:(f,k,o)=>rigUp(f,k,o),loadGLB,fixPos,sound:questSound,later,fill:(fx,m)=>life.fill(fx,m),skill:(sk,n)=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,sk,n);},day:()=>Date.now()/864e5,ground:groundY,free:(x,z)=>world.nav.at(x,z),like:n=>doomer().like(n),
  leave:won=>{P.yaw=0;snapCam();status(won===null?'Doom gives the blade to a doombot and goes in.':won?'“Next time I will bring the other hand.” He goes in.':'“You are better than you were.” He goes in.',4200);}}));
// and on the mats in the Batcave with Batman (batSpar.js): bare hands, the same count of touches, his own record of it in Gotham
const batSparrer=()=>bspar||(bspar=new BatSpar({scene,camera,cam,P,LY,group:places.gCave,cave:()=>places.places.cave,actor:()=>places.byId('batman_cave'),player:()=>player,undress:()=>ownOff(),rec:gothRec,save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},status,dialog:openDialogue,close:()=>closeDialogue(false),talking:()=>dlgOpen,makeFigure,rig:(f,k,o)=>rigUp(f,k,o),loadGLB,fixPos,sound:questSound,later,fill:(fx,m)=>life.fill(fx,m),skill:(sk,n)=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,sk,n);},day:()=>Date.now()/864e5,like:()=>{},
  leave:won=>{snapCam();status(won===null?'He goes back to the screens.':won?'“Same time tomorrow.” He is already back at the screens.':'“You lasted longer than Dick did, the first time.” He goes back to the screens.',4200);}}));
function batSparMenu(){const S=gothRec().spar||{w:0,l:0},n=S.w+S.l;return{text:n?`“Gloves are on the bench.” You have won ${S.w} of ${n}.`:'“On the mats. No blades, no belt. I want to see what you do when you have nothing in your hands.”',opts:[...Object.entries(BAT_BOUTS).filter(([,b])=>S.w>=(b.wins||0)).map(([k,b])=>({label:b.name,k:'bs:'+k})),{label:'Another day',end:true}]};}
async function toBatSpar(kind){if(busy||questGo||fights())return false;questGo=true;busy=true;try{status(P.mode==='cave'?'He takes the belt off and lays it on the desk.':'The clock swings open. He goes down first.',2800);const S=batSparrer();await S.prepare();fadeTo(1,450);await new Promise(r=>later(r,500));if(P.mode!=='cave')setMode('cave');const a=S.ring;P.x=a.x-S.gap;P.z=a.z;P.yaw=Math.PI/2;P.path=null;snapCam();busy=false;await S.begin(kind);fadeTo(0,600);return true;}catch(e){console.warn('bat spar failed',e&&e.message);if(bspar&&bspar.on)bspar.end();fadeTo(0,300);status('Not right now. Try again in a moment.',3000);return false;}finally{questGo=false;busy=false;}}
// walking with Doom, or with his doombots (tourPlay.js)
// the people of the town (latveriaFolk.js); the Dooms they bow to: the one walking with him, or himself when he is playing as Doom
let lfolk=null;const folker=()=>lfolk||(lfolk=new LatveriaFolk({scene,P,makeFigure,rig:(f,k,o)=>rigUp(f,k,o),nav:world.nav,ground:groundY,here:()=>area==='latveria'&&P.mode==='city',status,
  doom:()=>{const L=[];if(tour&&tour.on&&tour.kind==='town')for(const a of tour.men)L.push(a.w);if(life.s.player==='doom')L.push(P);return L;}}));
let tour=null;const tourer=()=>tour||(tour=new TourPlay({P,places,keep:homes.keep,rec:()=>doomer().rec(),like:n=>doomer().like(n),save:()=>life.save(),status,dialog:openDialogue,close:()=>closeDialogue(false),talking:()=>dlgOpen,fill:(fx,m)=>life.fill(fx,m),nav:world.nav,free:(x,z)=>world.nav.at(x,z),ground:groundY,sparrer,day:()=>Date.now()/864e5,away:()=>area!=='latveria'||!!fights()}));
async function toTour(kind){if(busy||questGo||fights())return false;if(kind==='castle')return tourer().start('castle');questGo=true;busy=true;try{status(kind==='town'?'“The town, then.” The great doors open before he reaches them.':'Two doombots fall in beside you. “Round begins,” says one.',3000);await sparrer().prepare();fadeTo(1,450);await new Promise(r=>later(r,500));setMode('city');P.x=KEEP_DOOR.go[0];P.z=KEEP_DOOR.go[1];P.yaw=0;P.path=null;snapCam();await tourer().start(kind);fadeTo(0,600);return true;}catch(e){console.warn('tour failed',e&&e.message);if(tour)tour.stop();fadeTo(0,300);status('Not right now. Try again in a moment.',3000);return false;}finally{questGo=false;busy=false;}}
async function toSpar(kind){if(busy||questGo||fights())return false;questGo=true;busy=true;try{status('“The yard, then.” A doombot carries out two swords.',2800);const S=sparrer();await S.prepare();fadeTo(1,450);await new Promise(r=>later(r,500));setMode('city');const a=YARD;P.x=a.x-2.6;P.z=a.z;P.yaw=Math.PI/2;P.path=null;snapCam();busy=false;await S.begin(kind);fadeTo(0,600);return true;}catch(e){console.warn('spar failed',e&&e.message);if(spar&&spar.on)spar.end();fadeTo(0,300);status('Not right now. Try again in a moment.',3000);return false;}finally{questGo=false;busy=false;}}
function fromMarches(){if(busy)return false;closeDialogue();return goArea({mode:'city',x:SALLY.go[0],z:SALLY.go[1],yaw:0,label:'Castle Doom'},{msg:'The postern is barred again. The yard is quiet.',before:()=>{if(quest&&quest.on)quest.end();}});}
function sallyDoor(){const D=doomer(),r=D.rec();if(D.shut())return status('The doombot at the postern does not move. Not today.',2600);openDialogue({who:'The postern',text:`A narrow door in the back wall, and a doombot that has the key. ${r.job?`You hold: ${r.job.icon} ${r.job.title}.`:'You hold no work from the board. The country beyond is open all the same.'}`,options:[{label:'📜 Look over the work',k:'board'},{label:'🗡 Go out',k:'out'},{label:'Not yet',end:true}]},op=>{closeDialogue();if(op.k==='board')later(()=>D.boardMenu(),60);else later(()=>toMarches(),60);return{text:'',opts:[]};});}
function doomAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);doomer().use(it,key);}
// Castle Doom's doors: he strikes the knocker, a doombot answers; Doom himself just walks in
function castleDoor(){if(life.s.player==='doom')return enterHome('keep');if(doomer().shut())return openDialogue({who:'The doors of Castle Doom',text:'The slot opens. “Doom has nothing to say to you today.” It shuts again. Tomorrow, then.',options:[{label:'Leave',end:true}]},()=>({text:''}));openDialogue({who:'The doors of Castle Doom',text:'Iron and oak, twice your height. Two carved lions hold the knockers in their teeth.',options:[{label:'✊ Strike the knocker',k:'knock'},{label:'Leave',end:true}]},op=>{
  if(op.k==='knock'){closeDialogue();playAct(player,'use',1.2);knockSound();const w=life.s.latv||(life.s.latv={}),known=!!w.known;w.known=true;life.save();later(()=>{status(knockLine(sky.hour,known),3600);later(()=>enterHome('keep'),1700);},1300);}return{text:'',opts:[]};});}
// Wayne Manor (wayneHome.js): Alfred answers the front door; the garden door lets out on the terrace; the study clock goes down to the cave
function wayneDoor(it){if(it&&it.back)return doorIn('wayne',()=>{const s=homes.wayne;enterHome('wayne',[WM.x,WM.z-12.6,0]);});openDialogue({who:'The front door of Wayne Manor',text:'An iron knocker the size of a dinner plate. Behind it, somewhere, a clock.',options:[{label:'✊ Knock',k:'knock'},{label:'Leave',end:true}]},op=>{
  if(op.k==='knock'){closeDialogue();playAct(player,'use',1.2);knockSound();const w=life.s.wayne||(life.s.wayne={}),known=!!w.known;w.known=true;life.save();later(()=>{status(wayneLine(sky.hour,known),3800);later(()=>enterHome('wayne'),1700);},1300);}return{text:'',opts:[]};});}
function wayneAct(it,key){if(busy||key!=='wmclock')return;P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1.4);later(enterCave,900);}
// the Batcave (caveIn.js): the computer shows the calls that are open in Gotham right now and he can go to one; the car takes him; the suits and the trophies have their stories
const caveCity=()=>{const Q=gothamer();return Q.life();};places.hooks.city=()=>P.mode==='cave'?caveCity():null;
function caveAct(it,key){if(busy)return;P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1.1);const T=caveTalk(key,caveCity());openDialogue(T,op=>{if(op.k&&String(op.k).startsWith('own:')){const o=T.more(op);life.save();if(play&&play.sim&&play.sim.save)play.sim.save();if(op.k==='own:on'||op.k==='own:off')playAct(player,'use',1.1);return o;}if(op.go){closeDialogue(false);status(op.say||'The turntable comes round. The engine catches.',2600);later(async()=>{await goArea({mode:'city',...caveStreet(op.go),label:'Gotham'},{msg:op.msg||'Out through the water and up the hill road, lights off.'});later(()=>toPatrol(),500);},900);return{text:'',opts:[]};}return T.more?T.more(op):{text:''};});}
// the open street nearest a place in Gotham
function caveStreet(c){if(!c||c===true)return AREAS.gothcity.entry;for(const r of [15,20,11,26]){for(let i=0;i<12;i++){const a=i*Math.PI/6,x=c.x+Math.sin(a)*r,z=c.z+Math.cos(a)*r;if(areaAt(x,z)==='gothcity'&&world.nav.at(x,z))return{x,z,yaw:Math.atan2(c.x-x,c.z-z)};}}return AREAS.gothcity.entry;}
// the family in and out of their suits, in the manor and in the cave (suitUp.js)
const suitUp=anims?new SuitUp({W:GOTH_WARDROBE,places,camera,rec:gothRec,save:()=>{life.save();if(play&&play.sim&&play.sim.save)play.sim.save();},hour:()=>sky.hour,day:()=>Date.now()/864e5,drawn:drawnNow,
  make:async o=>{const b=await new SimBody(lookSpec({id:'npc-'+o.key,gender:o.gender,stage:'adult',look:{base:o.base,colors:{},body:o.body||{height:1},clothes:{}}}),anims).init();b.lodOnly=mobile;return b;}}):null;
const suitTalk=(a,op)=>{if(!suitUp||!op.k||!String(op.k).startsWith('suit:'))return null;const e=suitUp.of(a.fig);return e?{text:suitUp.ask(e.id,op.k==='suit:on')}:null;};
// someone resting in the cave
function caveMenu(a){P.yaw=Math.atan2(a.x-P.x,a.z-P.z);openDialogue({who:a.name,text:a.text,options:[...suitUp.opt(a.fig),{label:'Leave them to it',end:true}]},op=>suitTalk(a,op)||{text:''});}
const caveSuits=anims?new CaveSuits({suits:suitUp,people:places.actors,y:LY,cave:places.places.cave,group:places.gCave,actor:places.byId('batman_cave'),makeFigure,rig:(f,k,o)=>rigUp(f,k,o),W:GOTH_WARDROBE,low:mobile,me:P,city:()=>gplay&&gplay.life(),say:t=>status(t,3600)}):null;
function jackieAct(it,key){if(busy||key!=='jkpool')return;busy=true;doorHand();fadeTo(1,350);later(()=>{setMode('city');P.x=JACKIE_DOOR.poolGo[0];P.z=JACKIE_DOOR.poolGo[1];P.yaw=JACKIE_DOOR.yaw+Math.PI;P.path=null;snapCam();fadeTo(0,450);busy=false;},380);}
// his own clothes for Gotham (ownFit.js): on wherever he goes in Gotham, the manor and the cave until he changes back; anywhere else he is in his ordinary ones
let ownHa=null;function ownOff(){if(ownHa){ownHa.off();ownHa=null;}}
function ownTick(dt){const r=anims&&life.s.player==='tarell'?gothRec():null;if(!r||!r.own||fights()||!(P.mode==='cave'||P.mode==='home'&&P.home==='wayne'||P.mode==='city'&&(area==='gothcity'||area==='gotham')))return ownOff();if(ownHa&&ownHa.fig!==player)ownOff();const k=ownKey(r);if(!ownHa)ownHa=new Harness(player);if(ownHa.key!==k){ownHa.key=k;ownHa.wear(ownWear(r)).catch(e=>console.warn('own outfit failed',e&&e.message));}ownHa.after(dt,0);}
let pup=null;function stephTick(dt){ownTick(dt);homesTick(dt);homes.mansion.tick(dt,P);homes.lab.tick(dt,P);homes.jackie.tick(dt);homes.keep.tick(dt);homes.wayne.tick(dt);if(suitUp&&(P.mode==='cave'||P.mode==='home'&&P.home==='wayne'))suitUp.step(dt);if(P.mode==='cave'){gothamer().tick(dt,true);if(caveSuits)caveSuits.step(dt,camera);}if(area==='latveria')doomer().tick();if(tour&&tour.on)tour.step(dt);if(!cook||!play)return;if(!pup)pup=new Pup({home:homes.mansion,id:'mansion',P,busy:()=>busy||!!P.act,status,fill:(fx,m)=>life.fill(fx,m),act:(k,s)=>playAct(player,k,s)});pup.tick(dt);}
// his own dogs and cats (petWorld.js): tap one for its menu
let petW=null;const petHand=()=>{if(!player)return null;const m=player.userData.rigged&&player.userData.rigged.active,b=m&&m.root&&(m.root.getObjectByName('hand_l')||m.root.getObjectByName('hand_r'));return b?b.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(P.x+Math.cos(P.yaw)*.28,player.position.y+.92,P.z-Math.sin(P.yaw)*.28);};
function petTick(dt){if(!play||!play.sim.pets)return;if(!petW)petW=new PetWorld({scene,camera,homes,P,area:()=>area,groundY,cityNav:world.nav,status,sim:play.sim,busy:()=>busy||!!P.act,act:(k,s)=>playAct(player,k,s),fill:(fx,m)=>life.fill(fx,m),loadGLB,hand:petHand});petW.tick(dt);}
// pigeons, gulls, crows, geese, ducks and rabbits (wildlife.js); every kind he has seen is remembered
let wildL=null;function wildTick(dt){if(!play||!play.sim)return;const seen=play.sim.s.wild||(play.sim.s.wild=[]);if(!wildL)wildL=new Wildlife({scene,P,area:()=>area,nav:world.nav,groundY,hour:()=>sky.hour,loadGLB,seen,spotted:(k,name,n,of)=>{const L=play.sim.s.wild||(play.sim.s.wild=[]);if(L.includes(k))return;L.push(k);status(`Spotted: ${name} · ${n} of ${of} wild animals`,3400);if(play.sim.save)play.sim.save();}});wildL.tick(dt);}
// a party in his house (partyWorld.js): tap a guest and he is the host
let partyW=null;function partyTick(dt){if(!play||!play.sim.occ||!anims)return;if(!partyW)partyW=new PartyWorld({scene,anims,homes,P,sim:play.sim,status,act:(k,s)=>playAct(player,k,s),fill:(fx,m)=>life.fill(fx,m),names:id=>life.contacts()[id]||play.sim.person(id)||{name:'A guest'}});partyW.tick(dt);}
// a festival, on its own days (festival.js)
// Empire Stadium: the game, the crowd, his seat (matchPlay.js)
let matchP=null;function matchTick(dt){if(area==='stadium'&&world.stadium)world.stadium.seats.tick(dt,P);if(!matchP){if(area!=='stadium'||!anims)return;matchP=new MatchPlay({scene,anims,renderer,P,cam,area:()=>area,hour:()=>sky.hour,date:()=>new Date(),night:()=>sky.s.night,sim:()=>play&&play.sim,status,act:(k,s)=>playAct(player,k,s),stop:()=>stopAct(player),fill:(fx,m)=>life.fill(fx,m),dialog:(d,cb)=>openDialogue(d,cb),close:()=>closeDialogue(),walk:(x,z,f)=>walkTo(x,z,f),fade:f=>{if(busy)return f();busy=true;fadeTo(1,350);later(()=>{f();snapCam();fadeTo(0,450);busy=false;},400);}});}matchP.tick(dt);}
function stadGo(q){const go=()=>{P.yaw=Math.atan2(q.x-P.x,q.z-P.z);matchP.menu(q);},[gx,gz]=q.go||[q.x,q.z];if(Math.hypot(P.x-gx,P.z-gz)<1.6||q.id==='seat')return go();walkTo(gx,gz,go,1.0);}
let festW=null;function festTick(dt){if(!anims)return;if(!festW)festW=new Festivals({scene,anims,P,sim:()=>play&&play.sim,hour:()=>sky.hour,area:()=>area,status,act:(k,s)=>playAct(player,k,s),fill:(fx,m)=>life.fill(fx,m),tap:(G,cb)=>tapGame(G,cb),pickOne:(who,text,opts,cb)=>openDialogue({who,text,options:opts.map((label,k)=>({label,k}))},op=>({text:cb(op.k),opts:[{label:'Good one',end:true}]}))});festW.tick(dt);}
function festPie(q){const go=()=>{P.yaw=Math.atan2(q.x-P.x,q.z-P.z);const s=screenOf(q.x,1.7,q.z);pie.onClose=null;pie.show({x:s.x,y:s.y,title:q.name,items:festW.menu(q)},op=>festW.tell(op.key,q));};if(Math.hypot(P.x-q.x,P.z-q.z)<2)return go();walkTo(q.x,q.z,go,1.0);}
function guestPie(q){const go=()=>{P.yaw=Math.atan2(q.x-P.x,q.z-P.z);const s=screenOf(q.x,q.y+1.6,q.z);pie.onClose=null;pie.show({x:s.x,y:s.y,title:q.name,items:partyW.menu()},op=>partyW.tell(op.key,q));};if(Math.hypot(P.x-q.x,P.z-q.z)<2.2)return go();walkTo(q.x,q.z,go,1.2);}
function petPie(b){const go=()=>{const s=screenOf(b.x,b.y+b.breed.size+.15,b.z);pie.onClose=null;pie.show({x:s.x,y:s.y,title:b.d.name,items:b.menu},op=>b.tell(op.key));};if(Math.hypot(P.x-b.x,P.z-b.z)<1.9)return go();b.wait=Math.max(b.wait,6);if(b.mode==='free')b.path=null;walkTo(b.x,b.z,go,1.1);}
function pupPie(b){const go=()=>{const s=screenOf(b.x,homes.mansion.floors[0].y+.7,b.z);pie.onClose=null;pie.show({x:s.x,y:s.y,title:'The puppy',items:b.menu},op=>b.tell(op.key));};if(Math.hypot(P.x-b.x,P.z-b.z)<1.7)return go();b.wait=Math.max(b.wait,6);walkTo(b.x,b.z,go,1.1);}
function rideLab(down){const h=homes[down?'lab':'mansion'],s=h.at('lift');if(down){if(himNow())holoTable.refresh();}else homes.mansion.secret.toggle(true);enterHome(down?'lab':'mansion',[s.x,s.z,0]);later(()=>{P.yaw=s.yaw;status(down?'Down to the lab.':'Back up behind the bookcase.',2400);},700);}
function stephAct(it,key){if(busy)return;if(key==='stback'){busy=true;doorHand();fadeTo(1,350);later(()=>{setMode('city');P.x=STEPH_DOOR.back[0];P.z=STEPH_DOOR.back[1];P.yaw=STEPH_DOOR.yaw+Math.PI;P.path=null;snapCam();fadeTo(0,450);busy=false;},380);return;}
  if(key==='stlift'){playAct(player,'use',1);status(inLab()?'Going up…':'Going down…',1600);return rideLab(!inLab());}
  if(key==='stcase'){const S=homes.mansion.secret;P.yaw=Math.atan2(it.x-P.x,it.z-P.z);return openDialogue({who:'The bookcase',text:S.open?'It stands open. Behind it, a glass elevator.':'Robotics, genetics, three on puppies. One red book has no title, and no dust on it.',options:[...(S.open?[]:[{label:'📕 Pull the red book',k:'pull'}]),{label:'📖 Take one to read',k:'read'},{label:'Leave it',end:true}]},op=>{closeDialogue();
      if(op.k==='pull'){playAct(player,'use',1.2);later(()=>{S.toggle(true);status('Something clicks. The whole bookcase swings out.',3200);},900);}else if(op.k==='read')useFixture({...it,use:'mlread'},'mlread');return{text:'',opts:[]};});}
  if(key==='stcore')return openDialogue({who:'The core',text:'It hums through the floor. There is one pink button, and a note taped under it: "Do not. —S."',options:[{label:'🩷 Press it',k:'press'},{label:'Step away',end:true}]},op=>{if(op.k!=='press')return{text:''};playAct(player,'use',1);homes.lab.party=12;life.fill({fun:16},'happy');return{text:'Every light in the lab goes pink. Somewhere behind you: "I left a NOTE."',opts:[{label:'Worth it',end:true}]};});}
function swimPie(px,py){pie.onClose=null;pie.show({x:px,y:py,title:{lake:'In the lake',ocean:'In the ocean'}[swim.s&&swim.s.id]||'In the pool',items:[{key:'lap',label:swim.s&&swim.s.lapLabel||'🏊 Swim laps'},{key:'dive',label:'🤿 Dive under'},{key:'rest',label:'🌊 Stay here and tread water'},{key:'out',label:'🪜 Get out'}]},op=>{
  if(op.key==='lap')swim.lap();else if(op.key==='dive')swim.dive();else if(op.key==='rest'){P.path=null;P.onArrive=null;}else swim.out(P.x,P.z,()=>{});});}
function swimTap(px,py){const s=swim.s,h=planeHit(px,py,s.water);if(!h||swim.hop)return;if(Math.hypot(h.x-P.x,h.z-P.z)<1.1)return swimPie(px,py);P.path=null;P.onArrive=null;
  if(s.wet(h.x,h.z)){if(swim.to(h.x,h.z))ring.position.set(h.x,s.water+.05,h.z),ring.material.opacity=1,ring.scale.setScalar(1);}else swim.out(h.x,h.z);}
function walkTo(x,z,onArrive,stopShort=0){const nav=navFor();if(!nav)return false;P.gesture=null;let pa=nav.path(P.x,P.z,x,z);if(!pa)return false;
  if(stopShort>0&&pa.length){const l=pa[pa.length-1],pr=pa.length>1?pa[pa.length-2]:[P.x,P.z];const dx=l[0]-pr[0],dz=l[1]-pr[1],d=Math.hypot(dx,dz);if(d>stopShort+.2){pa[pa.length-1]=[l[0]-dx/d*stopShort,l[1]-dz/d*stopShort];}else if(pa.length>1)pa.pop();else pa=[];}
  P.trip=null;P.path=pa;P.onArrive=onArrive||null;P.arrived=false;if(!pa.length&&onArrive){const f=onArrive;P.onArrive=null;f();}return true;}
// the homes: what is inside one goes a moment after he has walked out of it (dionHome.js, furnish.js, interior.js: rest, empty), and is made again as he goes in
const HOMES=Object.keys(homes),outT={};
function homesTick(dt){for(const id of HOMES){const h=homes[id];if(!h.rest||h.asleep||busy||P.mode==='home'&&P.home===id){outT[id]=0;continue;}if((outT[id]=(outT[id]||0)+dt)<2.5)continue;outT[id]=0;h.inside(false);if(h.empty)h.empty();h.rest();if(farPent&&id==='tarell')farPent.out=null;}}
function navFor(){return P.mode==='city'?swim&&swim.on?swim.navOf(swim.s):world.nav:P.mode==='office'?office.nav:P.mode==='home'?home.nav:places.navFor(P.mode);}
const under=()=>P.mode==='cave';const inLab=()=>P.mode==='home'&&P.home==='lab';
const baseY=()=>P.swimY!=null?P.swimY:P.mode==='office'?OFFY:under()?LY:P.mode==='home'?homeY():groundY(P.x,P.z);
function showRing(x,z){ring.position.set(x,(P.mode==='office'?OFFY:under()?LY:P.mode==='home'?viewY():groundY(x,z))+.12,z);ring.material.opacity=1;ring.scale.setScalar(1);}
// ---- getting hurt (health.js; owner, 2026-12-18: "you should be able to get hit by cars and run over, characters and npcs should take
// damage from anything that should hurt"). Every frame: the traffic and his car against him, the crowd and the residents near the
// camera. What it reports is played here: a hit throws them and knocks them down (knockback, then lying, then getting up), a crowd
// person near the camera is swapped for a full body for it (victims), the driver stops with hazards on, his health shows on his card.
const health=new Health({free:(x,z)=>world.nav.at(x,z)});const victims=new Map();
// ---- weapons (arms.js): what the streets do about them. A shot carries: people near it run, further off they look; the police heat rises with
// what was seen (sim.js street heat). Only grown people of the street can be hurt.
const armsPeople=()=>P.mode==='city'?crowd.list.filter(p=>!(p.gone>0)&&!(p.age<18)&&crowd.inArea(p.x,p.z)&&Math.abs(p.x-P.x)<130&&Math.abs(p.z-P.z)<130):[];
const scared=new Set();
function runFrom(x,z,r,only=null){for(const p of only||crowd.list){if(p.police||p.calling)continue;const d=Math.hypot(p.x-x,p.z-z);if(d>r||p.downT>0||p.gone>0||!crowd.inArea(p.x,p.z))continue;p.fearT=performance.now()+9000+Math.random()*6000;if(scared.has(p)&&p.path&&p.path.length)continue;if(!scared.has(p)){scared.add(p);p.calm=p.speed;}p.speed=3.6+Math.random()*1.4;p.talking=0;p.gesture=null;
  const a=Math.atan2(p.x-x,p.z-z);for(let i=0;i<7;i++){const b=a+(i%2?1:-1)*i*.32,L=26+Math.random()*16,n=world.nav.nearest(p.x+Math.sin(b)*L,p.z+Math.cos(b)*L,8),w=n&&world.nav.path(p.x,p.z,n[0],n[1]);if(w&&w.length){p.path=w;break;}}}}
function calmStep(){if(!scared.size)return;const t=performance.now();for(const p of scared)if(t>p.fearT||p.gone>0){p.speed=p.calm;scared.delete(p);}}
// the police (law.js: what was seen, who calls it in, the stars; patrol.js: the cars and officers)
const bodyKey=()=>{const r=player&&player.userData.rigged,q=r&&(r.spec||r.active&&r.active.spec);return life.s.player+':'+(q?JSON.stringify(q.clothes||q):'');};
// the car he is in as a witness tells it: which model, what colour
const carSeen=()=>{const o=drive.owner||life.s.player;return (drive.modelOf(o)||'sedan')+'/'+drive.paintOf(o);};
let meT=0,meK='';const lawMe=()=>{const n=performance.now();if(n>meT){meT=n+900;meK=bodyKey();}const c=drive.driving&&drive.car,e=arms&&play&&play.sim&&arms.held(),gun=!!(e&&ITEMS[e.id].mag);return {x:P.x,z:P.z,face:!P.masked,clothes:meK,car:c?carSeen():null,gun,out:gun&&arms.g.visible,moving:!!P.moving||!!(c&&Math.abs(c.v||0)>1)};};
function addHeat(n){const S=play&&play.sim;if(!S)return;const st=S.street();st.heat=Math.min(100,(st.heat||0)+n);S.save();}
// his people hear about an arrest, or his face on the news, and bring it up themselves (word.js)
const word=new Word({sim:()=>play.sim,rel:id=>life.rel(id),now:()=>play.sim.now(),crew:id=>life.s.player==='tarell'&&!!crewId(id),street:id=>['koby','mook','india'].includes(id)});
const reading=new Reading({scene,P,player:()=>player});const faceCover=new FaceCover({P,player:()=>player,bag:()=>play&&play.sim&&play.bag(),who:()=>life.s.player,status});
let patrol=null;try{patrol=new Patrol({scene,cars,crowd,camera,P,few:mobile,player:()=>player,bodies:()=>crowdBodies,nav:world.nav,ground:(x,z)=>groundY(x,z),tall:c=>{const g=VEH_GLB[c.type];return g?g.size[1]+.02:1.6;},me:lawMe,people:()=>armsPeople(),arms:null,kit:id=>arms&&arms.kit(id),night:()=>sky.s.night,model:id=>loadGLB(FRONTS_GLB[id].url).then(g=>{const s=(g.scene||g);s.traverse(o=>{if(o.isMesh)o.castShadow=true;});const a=(FRONTS_GLB[id].anchors||{}).origin||[0,0,0],w=new THREE.Group();s.position.set(-a[0],-a[1],-a[2]);w.add(s);return w;}),blocks:()=>arms?arms.h.blocks():[],status,
  runs:p=>{runFrom(P.x,P.z,Math.hypot(p.x-P.x,p.z-P.z)+1,[p]);},heat:n=>addHeat(n*5),say:(p,t)=>status(`👮 ${t}`,2400),
  hurtMe:(k,p,fist)=>{if(P.downT>0||P.ko||busy)return;if(p&&!p.police)patrol.law.cameAt(p);health.hurt(P,k);if(life.me)life.me.hp=P.hp;if(P.ko){patrol.law.lose();patrol.clear();health.events.push({kind:'knocked',p:P,who:{p:P,kind:'player'},dmg:k,v:4,shot:!fist,fist});}else{health.events.push({kind:'struck',p:P,who:{p:P,kind:'player'},dmg:k,v:1,shot:!fist,fist});}},
  boards:(p,c,s,into,then)=>drive.brd.crew(p,c,s,{cars,bodies:crowdBodies,into,then}),
  arrested:(r,done)=>{const S=play.sim,st=S.street();if(S.stand)S.stand.deed('arrest',Math.max(1,r.stars*.6));if(theft)theft.drop();if(arms){arms.setAim(false);arms.draw(null);}closeDialogue();P.path=null;status('🚔 You are under arrest.',2600);patrol.handsUp=true;later(()=>{patrol.handsUp=false;const fine=Math.min(S.cash(S.me),r.fine);S.pay(S.me,-fine);const lost=st.dirty||0,b=play.bag().of(S.me);st.dirty=0;b.items=b.items.filter(e=>!/^o_(jewels|cash)/.test(e.id||''));st.busts++;st.jailUntil=S.now()+r.hours*36e5;if(word)word.add('arrest',{stars:r.stars,hours:r.hours});S.note(`🚓 Arrested: ${r.hours} hours, fine $${fine}${lost?`, and $${lost} of dirty cash taken`:''}.`);S.save();done();toCell(r.hours);},1700);},
  news:n=>{if(word)word.add('news',{stars:n});},
  ask:()=>{if(!patrol.law.stars||busy)return;openDialogue({who:'The police want you',text:patrol.law.mode==='chase'?'They can see you.':'They are looking for you. Get out of sight, change your clothes, or give up.',options:[patrol.handsUp?{label:'🏃 Hands down, run',k:'run'}:{label:'🙌 Give up',k:'up'},{label:'Keep going',end:true}]},op=>{later(()=>closeDialogue(),10);patrol.handsUp=op.k==='up';if(patrol.handsUp){P.path=null;if(arms){arms.setAim(false);arms.draw(null);}}return{text:'',opts:[]};});}});}catch(e){console.warn('police failed',e);}
const armory=new Armory({P,load:loadGLB,url:k=>ECAT[k].url,sim:()=>play&&play.sim,bag:()=>play.bag(),who:()=>life.s.player,ask:(d,f)=>openDialogue(d,f),status,later,open:()=>venues.open,adult:()=>{const p=play&&play.sim.person(play.sim.me);return !!p&&['youngadult','adult','elder'].includes(p.stage);},fun:n=>{life.fill({fun:n});}});setArmory((home,X,Z)=>armory.open(home,X,Z));
let arms=null;try{arms=new Arms({boards:()=>armory.boards(),fired:()=>armory.fired(),landed:()=>armory.landed(),scene,P,cam,camera,player:()=>player,bag:()=>play.bag(),who:()=>life.s.player,load:loadGLB,warm:l=>warmObjs(l,4000,true),status,later,
  shown:()=>!!(play&&play.sim)&&!drive.driving&&!cam.fly&&!inFirst(),can:()=>!!(play&&play.sim)&&(P.mode==='city'||armory.on()||!!robber&&robber.here())&&!busy&&!drive.driving&&!playing()&&!fights()&&!(hb&&hb.on)&&!dlgOpen&&!(P.downT>0)&&!P.fly&&!swim.on,busyAct:()=>!!P.act&&!P.act.drive||!!P.climb,
  people:()=>P.mode==='city'?armsPeople():[],blocks:()=>P.mode!=='city'?armory.walls():CAM_LOTS().filter(l=>l.x1>P.x-160&&l.x0<P.x+160&&l.z1>P.z-160&&l.z0<P.z+160).map(l=>[l.x0,l.x1,l.z0,l.z1,l.h||8]),ground:(x,z)=>P.mode==='city'?groundY(x,z):P.y||0,
  scared:(x,z,r)=>{if(P.mode==='city')runFrom(x,z,r);},heard:(x,z)=>{if(P.mode!=='city'){if(robber&&!armory.on())robber.shot();return;}runFrom(x,z,34);if(patrol)patrol.crime('shots');},
  hurt:(p,dmg,dir,how)=>{const was=p.ko;health.hurt(p,dmg);p.path=null;p.yaw=Math.atan2(-dir[0],-dir[1]);if(was)return;if(p.ko||dmg>40)p.downT=Math.max(p.downT||0,p.ko?22:5);health.events.push({kind:p.ko||dmg>40?'knocked':'struck',p,who:{p,kind:'npc'},dmg,v:1});runFrom(p.x,p.z,16);if(patrol)patrol.crime(p.police?(p.ko?'copdown':'copshot'):p.ko?'killing':how==='shot'?'shooting':'assault',{on:p});}});}catch(e){console.warn('weapons failed',e);}if(patrol)patrol.h.arms=arms;
let faces=null;try{if(patrol)faces=new Faces({scene,P,bodies:()=>crowdBodies,arms:()=>arms,patrol:()=>patrol,sim:()=>play&&play.sim,bag:()=>play.bag(),who:()=>life.s.player,nav:world.nav,ground:(x,z)=>groundY(x,z),player:()=>player,later,status,
  runs:p=>runFrom(P.x,P.z,Math.hypot(p.x-P.x,p.z-P.z)+1,[p]),say:(p,t)=>status(t,2600),hurtMe:(k,p)=>patrol.h.hurtMe(k,p,true),
  walkOff:p=>{const a=Math.atan2(p.x-P.x,p.z-P.z)+(Math.random()-.5),n=world.nav.nearest(p.x+Math.sin(a)*24,p.z+Math.cos(a)*24,10),w=n&&world.nav.path(p.x,p.z,n[0],n[1]);p.wait=0;p.talking=0;p.speed=p.calm&&!scared.has(p)?p.calm:Math.min(p.speed,1.5);if(w&&w.length)p.path=w;}});}catch(e){console.warn('faces failed',e);}
try{if(patrol&&faces)robber=new PlaceRob({scene,P,busy:()=>armory.on(),open:()=>venues.open,staff:()=>staffer(),arms:()=>arms,patrol:()=>patrol,sim:()=>play&&play.sim,bag:()=>play.bag(),who:()=>life.s.player,player:()=>player,nav:()=>navFor(),load:loadGLB,status,toast,later,hurtMe:(k,p)=>patrol.h.hurtMe(k,p),take:(c,j)=>faces.take(c,j)});}catch(e){console.warn('robbing failed',e);}
let theft=null;try{if(patrol)theft=new TheftPlay({P,cars:()=>cars,drive:()=>drive,sim:()=>play&&play.sim,bag:()=>play.bag(),who:()=>life.s.player,crowd,patrol:()=>patrol,arms:()=>arms,nav:world.nav,area:()=>area,player:()=>player,ground:(x,z)=>groundY(x,z),
  act:(k,s)=>player&&playAct(player,k,s),walkTo:(x,z,f,r)=>walkTo(x,z,f,r),dialog:(d,f)=>openDialogue(d,f),close:()=>closeDialogue(),later,status,runs:p=>runFrom(P.x,P.z,Math.hypot(p.x-P.x,p.z-P.z)+1,[p]),fight:p=>faces&&faces.react(p,'fight'),hurtMe:(k,p)=>patrol.h.hurtMe(k,p,true)});}catch(e){console.warn('theft failed',e);}
let rides=null;try{rides=new Rides({P,cars:()=>cars,drive:()=>drive,ground:(x,z)=>groundY(x,z),sim:()=>play.sim,area:()=>area,areaOf:(x,z)=>areaAt(x,z)||areaNear(x,z),goArea:t=>goArea(t),nav:()=>world.nav,places:()=>ridePlaces(),toast,status,later,fade:(t,ms,fn)=>play.fade(t,ms,fn),act:(k,s)=>player&&playAct(player,k,s),walkTo:(x,z,f)=>walkTo(x,z,f),dialog:(d,f)=>openDialogue(d,f),close:()=>closeDialogue(),wanted:()=>!!(patrol&&patrol.law&&patrol.law.stars>0)});}catch(e){console.warn('rides failed',e);}
// where a ride can go: his waypoint, then every built place with a door on the street, nearest first
function ridePlaces(){const L=[],w=miniMap.way;if(w)L.push({name:w.name,icon:'📍',x:w.x,z:w.z});const S=[];for(const p of MAP_PINS){if(p.state!=='built'||!p.go)continue;const t=target(WAY_DOOR[p.go]||p.go);if(!t||t.mode!=='city'||APART.has(areaOfPos(t))||Math.hypot(t.x-P.x,t.z-P.z)<40)continue;S.push({name:p.name,icon:p.icon,x:t.x,z:t.z,yaw:t.yaw});}return L.concat(S.sort((a,b)=>Math.hypot(a.x-P.x,a.z-P.z)-Math.hypot(b.x-P.x,b.z-P.z)));}
let gangs=null;try{if(patrol)gangs=new GangPlay({scene,P,crowd,camera,bodies:()=>crowdBodies,nav:world.nav,ground:(x,z)=>groundY(x,z),sim:()=>play&&play.sim,bag:()=>play.bag(),who:()=>life.s.player,life:()=>life,player:()=>player,patrol:()=>patrol,toast,status,later,area:()=>area,areaAt,runs:p=>runFrom(P.x,P.z,20,[p])});}catch(e){console.warn('gangs failed',e);}
// never on a road, never near the two schools
const findBad=(x,z)=>onRoad(NET,x,z)||z>330&&z<470&&Math.abs(x)<200;
let agent=null,agentT=0;try{agent=new Agent({goIn:k=>{const p=PROPERTY[k];if(p&&p.live)goInOwn(ownHouse(k));},sim:()=>play&&play.sim,adult:()=>{const p=play.sim.person(play.sim.me);return !!p&&['youngadult','adult','elder'].includes(p.stage);},ask:(d,f)=>openDialogue(d,f),fronts,status,look:(x,z)=>{P.yaw=Math.atan2(x-P.x,z-P.z);},cheer:()=>later(()=>playAct(player,'cheer',1.6),300)});}catch(e){console.warn('agent failed',e&&e.message);}
let finds=null;try{finds=new Finds({scene,P,nav:world.nav,ground:(x,z)=>groundY(x,z),area:()=>area,box:id=>AREAS[id]&&AREAS[id].box,day:()=>Math.floor(play.sim.now()/864e5),state:()=>play&&play.sim&&play.sim.s,save:()=>play.sim.save(),bag:()=>play.bag(),who:()=>life.s.player,
  adult:()=>{const p=play&&play.sim.person(play.sim.me);return !!p&&['youngadult','adult','elder'].includes(p.stage);},load:loadGLB,bad:(x,z)=>findBad(x,z),status,toast,act:(k,s)=>player&&playAct(player,k,s)});}catch(e){console.warn('finds failed',e);}
const inFirst=()=>typeof doomP!=='undefined'&&!!(doomP&&doomP.on);
addEventListener('keydown',e=>{if(!arms||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')||(e.target&&e.target.isContentEditable)||pie.open||dlgOpen||padLayers().some(shown))return;if(!e.repeat&&(faces&&faces.key(e.code)||robber&&robber.key(e.code))||arms.key(e.code,true,e.repeat)){e.preventDefault();e.stopImmediatePropagation();}},true);
addEventListener('keyup',e=>{if(arms&&arms.key(e.code,false))e.preventDefault();},true);
// B: the bandana up over his face, or down round his neck
addEventListener('keydown',e=>{if(e.code!=='KeyB'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')||(e.target&&e.target.isContentEditable)||pie.open||dlgOpen||busy||playing()||fights()||drive.driving||padLayers().some(shown)||!(play&&play.sim))return;faceCover.toggle();});
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===2&&arms&&arms.isGun()&&P.mode==='city'&&arms.setAim(true)){e.preventDefault();e.stopImmediatePropagation();}},true);
addEventListener('pointerup',e=>{if(e.pointerType==='mouse'&&e.button===2&&arms&&arms.wantAim)arms.setAim(false);});
function victimFig(p){let v=victims.get(p);if(v)return v.fig;if(stand&&stand.n===p)dropStand();if(victims.size>=4)return null;
  const f=makeFigure({shirt:p.shirt,skin:p.skin,pants:'#2a2a33',hair:'#2b2018'});scene.add(f);victims.set(p,{fig:f,end:0});personBody(f,p,()=>{p.hidden=true;});return f;}
function dropVictim(p){const v=victims.get(p);if(!v)return;victims.delete(p);personDone(v.fig,p);}
const HURT_SAY={knocked:'Hit by a car',struck:'Clipped by a car',runover:'Run over'};
// knocked down on his way somewhere (his car, a person, a door): once he's up he carries on there, unless he has been told something else
function dropTrip(){if(P.path&&P.path.length)P.trip={to:P.path[P.path.length-1],then:P.onArrive,mode:P.mode,at:[P.x,P.z]};P.path=null;P.onArrive=null;}
function resumeTrip(){const t=P.trip;P.trip=null;if(!t||P.path||P.onArrive||busy||P.act||P.downT>0||P.ko||P.mode!==t.mode||Math.hypot(P.x-t.at[0],P.z-t.at[1])>15)return;walkTo(t.to[0],t.to[1],t.then);}
// one entry per person and per car, kept and brought up to date (they were made new for all of them every picture)
const hsWho=new WeakMap(),hsAs=(p,kind,r)=>{let w=hsWho.get(p);if(!w||w.kind!==kind)hsWho.set(p,w={p,kind,r});return w;};
const hsCar=new WeakMap(),hsOf=c=>{let e=hsCar.get(c);if(!e){const s=cars.size(c);hsCar.set(c,e={id:c.id,x:0,z:0,yaw:0,v:0,len:s.hl*2,wid:s.hw*2,ref:c,type:c.type});}else if(e.type!==c.type){const s=cars.size(c);e.type=c.type;e.len=s.hl*2;e.wid=s.hw*2;}e.id=c.id;e.x=c.x;e.z=c.z;e.yaw=c.yaw;e.v=c.v;return e;};
function healthStep(dt){
  const city=P.mode==='city',T=cars.sim,cx=camera.position.x,cz=camera.position.z,people=[],list=[];
  if(life.me){if(life.me.hp==null)life.me.hp=100;P.hp=life.me.hp;}
  if(!(city&&(drive.driving||rides&&rides.on)))people.push({p:P,kind:'player',r:.42});   // a passenger isn't run over by the cab he sits in
  if(city){for(const n of crowd.list)if(Math.abs(n.x-cx)<150&&Math.abs(n.z-cz)<150&&areaAt(n.x,n.z)===area)people.push(hsAs(n,'npc',.38));
    if(residents)for(const r of residents.list)if(r.fig&&Math.abs(r.x-cx)<150&&Math.abs(r.z-cz)<150)people.push(hsAs(r,'resident',.4));
    for(const c of T.cars)if(c.v>.8)list.push(hsOf(c));
    if(drive.driving&&drive.car){const c=drive.car,v=Math.abs(c.v||0);list.push({id:'his',x:c.x,z:c.z,yaw:(c.v||0)<0?c.yaw+Math.PI:c.yaw,v,len:drive.box().hl*2,wid:drive.box().hw*2});}}
  if(city)people.push(...riders.people());health.step(dt,list,people);
  if(life.me)life.me.hp=P.hp;
  for(const e of health.events.splice(0)){if(riders.event(e))continue;const p=e.p,k=e.who.kind,fig=k==='player'?player:k==='resident'?p.fig:(Math.hypot(p.x-cx,p.z-cz)<45?victimFig(p):null);
    if(e.car&&e.car.id==='his'&&k!=='player'&&patrol&&(e.kind==='knocked'||e.kind==='runover'))patrol.crime(p.police?'copshot':'carhit',{on:p});
    if(e.car&&e.car.ref)e.car.ref.hitStop=Math.max(e.car.ref.hitStop||0,6+Math.random()*4);
    if(e.kind==='knocked'||e.kind==='runover'){if(fig){playAct(fig,'knockback',.7);later(()=>{if(p.downT>0)playAct(fig,'lie',60);},650);}
      if(k==='player'){dropTrip();life.addMoodlet(e.kind==='runover'?'runover':'hitbycar');toast(`${e.fist?'Knocked out':e.shot?'Shot down':HURT_SAY[e.kind]}! −${e.dmg} health${P.ko?' — you\'re out.':''}`,3500,{title:'Ouch'});}}
    else if(e.kind==='struck'){if(fig)playAct(fig,'hit',1.1);if(k==='player'){life.addMoodlet('sore');toast(`${e.fist?'They hit you':e.shot?'You are hit':HURT_SAY.struck}. −${e.dmg} health`,2500,{title:'Ouch'});}}
    else if(e.kind==='getup'){if(fig){playAct(fig,'getup',2.4);if(k==='player'){later(()=>playAct(player,'tired',3),2400);later(resumeTrip,2600);}}if(k==='npc')later(()=>dropVictim(p),2500);}
    else if(e.kind==='hospital'){P.trip=null;life.hospitalize('was hit and rushed to Empire General');P.hp=life.me?life.me.hp:60;}
    else if(e.kind==='ambulance'){if(k==='npc')dropVictim(p);if(Math.hypot(p.x-cx,p.z-cz)<60)toast(`An ambulance took ${p.name||'them'} to Empire General.`,3000,{title:'Empire City'});}
    else if(e.kind==='back'){if(p.sx!=null){p.x=p.sx;p.z=p.sz;}p.hidden=false;}}
  for(const [p,v] of victims){v.fig.position.set(p.x,groundY(p.x,p.z),p.z);v.fig.rotation.y=p.yaw;if(P.mode!=='city')dropVictim(p);}}
// ---- crashes (crashCore.js; owner, 2026-12-19: "cars need to be able to collide and take damage"): his car, driven or parked, against
// the traffic and the parked cars, and whatever they are knocked into; sparks, glass, smoke and dents (wrecks.js); the bill is in the car's menu
let tidyT=1;const crash=new Crash({size:c=>cars.size(c),free:(x,z)=>world.nav.free(x,z)&&!places.zone('city',x,z)});
const wrecks=new Wrecks({scene,groundY,catalog:VEH_GLB,parts:t=>cars.nearParts(t),pal:c=>cars.pal(c),warm:l=>warmObjs(l,4000,true)});cars.wrecks=wrecks;
const riders=new Riders({scene,groundY,makeFigure,rig:(f,k,o)=>rigUp(f,k,o),health,parts:t=>cars.nearParts(t),sim:()=>cars.sim});
function crashStep(dt){const T=cars.sim,hb=drive.body();const at=hb&&[hb.o.x,hb.o.z,hb.o.yaw];crash.step(dt,hb,T.cars,T.parked);if(hb&&(at[0]!==hb.o.x||at[1]!==hb.o.z||at[2]!==hb.o.yaw))drive.place();const cx=camera.position.x,cz=camera.position.z;
  for(const e of crash.events.splice(0)){crunch(Math.hypot(e.x-cx,e.z-cz),e.v);wrecks.burst(e.x,groundY(e.x,e.z)+.6,e.z,e.v);
    // a motorbike that was hit hard: down it goes, and the rider off it
    if(e.b)for(const [o,s,q] of [[e.a,-1,e.b],[e.b,1,e.a]])if(o.kind==='bike'&&!o.down&&e.v>OFF_V)riders.off(o,e.n[0]*s*e.v,e.n[1]*s*e.v,e.v,q===e.his&&hb.driving?'his':q.id);
    if(!e.his)continue;const who=hb.driving?drive.owner||drive.who:drive.who,d=e.his.dmg;if(!d)continue;/* a tap on a car with no mark on it leaves none */drive.setDamage(d,who);if(!hb.driving){if(play&&play.sim)play.sim.save();continue;}
    drive.path=null;if(riding.fall(e.v,e.n[0]))continue;const hp=Math.round(d.hp),hurt=whiplash(e.dv);let say=`${e.kind==='wall'?'You hit something':'Crash'}! Your car is at ${hp}%.`;
    if(hurt&&life.me){health.hurt(P,Math.min(hurt,Math.max(0,(P.hp||100)-5)));life.me.hp=P.hp;life.addMoodlet('sore');say+=` −${hurt} health.`;}
    if(hp<60)say+=' It runs rough now. A mod shop will fix it: 🔧 on the map.';if(e.v>3)toast(say,3200,{title:'Your car'});}
  riders.step(dt,cx,cz);const near=[];if(hb)near.push({x:hb.o.x,z:hb.o.z,yaw:hb.o.yaw,hl:hb.hl,dmg:hb.o.dmg});for(const c of cars.cars)if(c.dmg&&c.dmg.hp<45&&Math.hypot(c.x-cx,c.z-cz)<90)near.push({x:c.x,z:c.z,yaw:c.yaw,hl:cars.size(c).hl,dmg:c.dmg});wrecks.effects(dt,near);return hb;}
// Cars are solid (owner, 2026-12-24): traffic, parked ones and his own. Whatever way he walks, he ends beside one, never in it; a walk he tapped goes round it.
// So are the posts and shelters of the street for a tapped walk (the keys and the stick feel those through nav.room).
function solidNear(r){const L=[],add=(x,z,hw,hl,yaw,id)=>{const dx=P.x-x,dz=P.z-z;if(dx*dx+dz*dz<(hl+hw+r+1)**2)L.push({x,z,hw,hl,s:Math.sin(yaw),c:Math.cos(yaw),id});};
  const T=cars.sim;if(T)for(const list of [T.cars,T.parked])for(const c of list){const dx=c.x-P.x,dz=c.z-P.z;if(dx*dx+dz*dz>120)continue;const s=cars.size(c);add(c.x,c.z,s.hw,s.hl,c.yaw||0,c.id);}
  for(const id of drive.owners()){const c=drive.raw(id);if(!c||c.garage||!isFinite(c.x)||drive.driving&&id===(drive.owner||drive.who)||areaAt(c.x,c.z)!==area)continue;const m=drive.meshes[id],q=drive.coming&&id===drive.who&&m?{x:m.position.x,z:m.position.z,yaw:m.rotation.y}:c;add(q.x,q.z,drive.box(id).hw,drive.box(id).hl,q.yaw||0,'his:'+id);}
  const S=P.path&&world.nav.postsAt?world.nav.postsAt(P.x,P.z):null;if(S)for(const [x,z,hw,hd,c,s] of S)L.push({x,z,hw,hl:hd,s,c,id:x+','+z});return L;}
function keepOut(step){if(P.mode!=='city'||P.act||P.climb||drive.driving||P.fly||P.downT>0)return;const r=.3,nav=world.nav;
  for(const b of solidNear(r)){const dx=P.x-b.x,dz=P.z-b.z;let f=dx*b.s+dz*b.c,l=dx*b.c-dz*b.s;const F=b.hl+r,W=b.hw+r;if(Math.abs(f)>=F||Math.abs(l)>=W)continue;
    const end=F-Math.abs(f)<W-Math.abs(l),put=(ff,ll)=>[b.x+b.s*ff+b.c*ll,b.z+b.c*ff-b.s*ll],ok=q=>nav.room(q[0],q[1],.2)||!nav.room(P.x,P.z,.2)&&nav.at(q[0],q[1]);
    const T=P.path&&P.path[0];let q=end?put(Math.sign(f||1)*F,l):put(f,Math.sign(l||1)*W);
    if(T){const tx=T[0]-b.x,tz=T[1]-b.z,tf=tx*b.s+tz*b.c,tl=tx*b.c-tz*b.s;
      // where he is going is up against it: he is there
      if(Math.abs(tf)<F+.05&&Math.abs(tl)<W+.05&&(P.path.length===1)&&Math.hypot(tf-f,tl-l)<b.hl+b.hw+.6){P.x=q[0];P.z=q[1];const go=P.onArrive;P.path=null;P.onArrive=null;if(go)go();return;}
      if(Math.abs(tf)<F&&Math.abs(tl)<W&&P.path.length>1)P.path.shift();
      const a=end?l:f,ta=end?tl:tf,H=(end?W:F)+.03;if(!P.round||P.round.id!==b.id||P.round.end!==end||performance.now()-P.round.at>1500)P.round={id:b.id,end,d:Math.abs(a-H)+Math.abs(ta-H)<Math.abs(a+H)+Math.abs(ta+H)?1:-1};P.round.at=performance.now();
      const go=d=>end?put(Math.sign(f||1)*F,l+d*step):put(f+d*step,Math.sign(l||1)*W);let n=go(P.round.d);if(!ok(n)){P.round.d*=-1;n=go(P.round.d);}q=n;}
    if(ok(q)||!P.was){P.x=q[0];P.z=q[1];}else{P.x=P.was[0];P.z=P.was[1];}}
  P.was=[P.x,P.z];}
function updatePlayer(dt){let moving=false;if(P.downT>0||P.fly||P.gone>0)dropTrip();   /* knocked down (health.js) */if(P.climb){if(P.climbY==null)P.climbY=P.climb.pts[0][2];climbStep(dt);if(P.climb){player.position.set(P.x,P.climbY,P.z);player.rotation.y=P.yaw;P.y=P.climbY;P.moving=true;player.userData.setPose({moving:true,speed:3.2},dt);return;}}
  if(swim.on&&swim.update(dt))return;if(lake&&lake.on&&lake.update(dt))return;if(fort&&fort.on&&fort.update(dt))return;if(beach&&beach.on&&beach.update(dt))return;if(doomP&&doomP.on&&doomP.update(dt))return;if(fights()&&fights().update(dt))return;
  if(P.path&&P.path.length){const t=P.path[0],dx=t[0]-P.x,dz=t[1]-P.z,d=Math.hypot(dx,dz);const run=P.path.length>2||d>14;const sp=P.speed*(run?1.45:1);
    const look=P.mode==='city'&&cars.sim&&d>=.25&&carComing(P.x,P.z,P.x+dx/d*1.4,P.z+dz/d*1.4,cars.sim.cars);   // wait at the kerb for a car (health.js)
    if(look&&(P.kerbT=(P.kerbT||0)+dt)<3){P.yaw=Math.atan2(dx,dz);}else{if(!look)P.kerbT=0;
    if(d<.25){P.path.shift();if(!P.path.length){const f=P.onArrive;P.onArrive=null;P.path=null;if(f)f();}}else{const s=Math.min(sp*dt,d);P.x+=dx/d*s;P.z+=dz/d*s;let ty=Math.atan2(dx,dz),df=((ty-P.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;P.yaw+=df*Math.min(1,dt*12);moving=true;P.run=run;}}}
  keepOut(P.speed*(P.run?1.45:1)*dt);
  let back=false;if(!moving&&P.padMove&&P.padMove.t>0){moving=true;back=!!P.padMove.back;P.run=P.padMove.run;P.padMove.t-=dt;}P.back=back;
  if(area==='lakeside'&&P.mode==='city'&&P.swimY==null)holdDock(P);if(area==='stadium'&&P.mode==='city'&&!P.act)holdAisle(P);P.moving=moving;P.y=baseY();
  player.position.set(P.x,P.y+(P.lift||0),P.z);player.rotation.y=P.yaw;carryPose(moving);player.userData.setPose({moving,back,speed:back?P.speed*.5:P.run?7:4.6,sit:!moving&&!!(P.act&&P.act.sit),typing:!moving&&!!(P.act&&P.act.game),emote:!moving&&P.act?P.act.emote:null,gesture:moving||P.act?null:gesturePose(P.gesture)},dt);
  if(ring.material.opacity>0){ring.material.opacity=Math.max(0,ring.material.opacity-dt*.8);ring.scale.setScalar(1+(1-ring.material.opacity)*.6);}}

// ---- personas
const FIG=office.figs;const AI={};
function seatOf(id){return office.seats[id];}
for(const id of ORDER){const s=seatOf(id);AI[id]={id,x:s.x,z:s.z,yaw:s.yaw,state:'work',path:null,wait:3+Math.random()*20,sit:true,act:PERSONAS[id].work[0],actI:0,actT:8+Math.random()*10,spot:null,speed:2.4};}
function pickBreak(a){const keys=['coffee','lounge','gaze','gaze2','stretch'];const k=keys[Math.floor(Math.random()*keys.length)];return k;}
// never a straight line through walls (owner, 2026-12-22: "I see characters walking through them"): with no route from where they
// stand they step onto the nearest open floor and try again; still none = they stay and try again in a few seconds
function goTo(a,x,z,then){let pa=office.nav.path(a.x,a.z,x,z);if(!pa){const n=office.nav.nearest(a.x,a.z,8);if(n){a.x=n[0];a.z=n[1];pa=office.nav.path(a.x,a.z,x,z);}}
  a.sit=false;a.then=then;if(!pa){a.path=null;a.state='break';a.wait=3+Math.random()*3;a.onDone=()=>goTo(a,x,z,then);return;}a.path=pa;a.state='go';}
function sendBreak(a,k){const sp=office.spots[k];a.spot=k;goTo(a,sp.x,sp.z,()=>{a.state='break';a.yaw=sp.yaw;a.sit=!!sp.sit;a.act=sp.act+' '+sp.emoji;a.wait=12+Math.random()*14;});}
// A.R.A.'s rounds (owner, 2026-12-13: "have ara walk around with clipboard sometimes"; a tablet since 2026-12-22): instead of some of her breaks she walks
// the floor with her tablet, stopping behind two or three desks to check in, then goes back to hers.
const araBoard=tablet();araBoard.visible=false;FIG.ara.add(araBoard);
function sendRounds(a){const pool=ORDER.filter(i=>i!=='ara').sort(()=>Math.random()-.5).slice(0,2+Math.floor(Math.random()*2));a.rounds=true;
  const next=()=>{const id=pool.shift();if(!id){a.rounds=false;return sendDesk(a);}const s=seatOf(id),bx=s.x-Math.sin(s.yaw)*1.25,bz=s.z-Math.cos(s.yaw)*1.25,n=office.nav.nearest(bx,bz,4)||[bx,bz];
    a.act='Checking in with '+PERSONAS[id].name;goTo(a,n[0],n[1],()=>{a.state='break';a.spot=null;a.sit=false;a.yaw=Math.atan2(s.x-a.x,s.z-a.z);a.wait=4+Math.random()*4;a.onDone=next;});};next();}
function sendDesk(a){a.rounds=false;const s=seatOf(a.id);const wasSeatPoint=[s.x,s.z];goTo(a,s.x,s.z,()=>{a.state='work';a.sit=true;a.yaw=s.yaw;a.act=PERSONAS[a.id].work[a.actI];a.wait=30+Math.random()*50;a.x=s.x;a.z=s.z;});a.act='Heading back to the desk';}
// ---- A.R.A. follows him (owner, 2026-12-17: "i want her to be able to follow me when i activate it so she goes wherever i go, in
// and out the office"). Her office figure leaves the office logic and walks his trail (the points he walked, so she goes round
// walls the way he did), staying a step and a half behind; after any travel (a new place, the elevator, a door) she is put right
// beside him. She is lifted out of whatever area group holds her so she shows in every area. "Stop following" sends her back.
const trail=[];let trailMode=null;
function followStart(a){if(!himNow())return;const f=FIG[a.id];a.state='follow';a.sit=false;a.path=null;a.rounds=false;a.act='With Mr. Burrus';a.home0=a.home0||f.parent;scene.attach(f);
  trail.length=0;a.fx=null;try{localStorage.setItem('follow:'+a.id,'1');}catch(e){}crewBody(f,a.id,STAFF.find(c=>c[0]===f)[2]);}
function followStop(a){const f=FIG[a.id];a.state='work';try{localStorage.removeItem('follow:'+a.id);}catch(e){}
  if(a.home0&&a.home0!==scene)a.home0.attach(f);if(!office.open)crewBare(f);const s=seatOf(a.id);
  if(P.mode==='office'&&Math.abs((a.y??OFFY)-OFFY)<1){sendDesk(a);return;}
  a.x=s.x;a.z=s.z;a.yaw=s.yaw;a.sit=true;a.act=PERSONAS[a.id].work[a.actI];a.wait=30+Math.random()*50;}
function followStep(a,f,dt){const py=player.position.y;
  const last=trail[trail.length-1];if(trailMode!==P.mode||!last||Math.hypot(P.x-last.x,P.z-last.z)>6||Math.abs(py-last.y)>2.5){trail.length=0;trailMode=P.mode;a.fx=null;}
  if(!trail.length||Math.hypot(P.x-trail[trail.length-1].x,P.z-trail[trail.length-1].z)>.25)trail.push({x:P.x,z:P.z,y:py});
  if(trail.length>200){trail.shift();for(const id of followingNow())if(AI[id].ti!=null)AI[id].ti=Math.max(0,AI[id].ti-1);}
  // the point 1.5 m back along his trail (each one after the first a bit further, so they don't stand in each other)
  const nth=Math.max(0,followingNow().indexOf(a.id)),back=1.5+nth*.9;
  let want=null,acc=0;for(let k=trail.length-1;k>0;k--){const p0=trail[k],p1=trail[k-1];acc+=Math.hypot(p0.x-p1.x,p0.z-p1.z);if(acc>=back){want=p1;break;}}
  if(a.fx==null){// just arrived somewhere with him: beside and a little behind him, on walkable floor
    const sd=(nth%2?-1:1)*.6*(1+(nth>>1)),bk=1.3+(nth>>1)*.9,bx=P.x-Math.sin(P.yaw)*bk+Math.cos(P.yaw)*sd,bz=P.z-Math.cos(P.yaw)*bk-Math.sin(P.yaw)*sd,nv=navFor(),nn=nv&&nv.nearest&&nv.nearest(bx,bz,3);
    a.x=nn?nn[0]:bx;a.z=nn?nn[1]:bz;a.y=py;a.fx=1;a.yaw=P.yaw;a.ti=trail.length-1;}
  // she walks HIS trail point by point (where he could walk, she can), never cutting across to the point she's after: corners and
  // doorways are taken the way he took them (2026-12-22, the walls). She stops `back` metres behind him along it.
  let moving=false;if(want){if(a.ti==null||a.ti>=trail.length)a.ti=trail.length-1;
    let left=0;for(let k=a.ti;k<trail.length-1;k++)left+=Math.hypot(trail[k+1].x-trail[k].x,trail[k+1].z-trail[k].z);
    const tgt=trail[a.ti],dx=tgt.x-a.x,dz=tgt.z-a.z,d=Math.hypot(dx,dz)+0;
    if(d<.12&&a.ti<trail.length-1&&left>back)a.ti++;
    if(d>.08&&(left+d>back)){const gap=left+d-back,sp=Math.max(P.speed*1.05,gap*2.2),nv=navFor();
      // his trail crosses something she can't walk (he was carried, warped or squeezed past): her own route to the point she's after
      if(a.fpath&&a.fpath.length){const q=a.fpath[0],qx=q[0]-a.x,qz=q[1]-a.z,qd=Math.hypot(qx,qz);if(qd<.2)a.fpath.shift();else{const st=Math.min(sp*dt,qd);a.x+=qx/qd*st;a.z+=qz/qd*st;a.yaw=Math.atan2(qx,qz);}
        if((a.fpt=(a.fpt||0)+dt)>1){a.fpath=null;a.fpt=0;}moving=true;
        let bk=trail.length-1;for(let k=trail.length-1,acc=0;k>0;k--){acc+=Math.hypot(trail[k].x-trail[k-1].x,trail[k].z-trail[k-1].z);if(acc>=back){bk=k-1;break;}}
        let nk=a.ti;for(let k=a.ti;k<=bk;k++)if(Math.hypot(trail[k].x-a.x,trail[k].z-a.z)<.6)nk=k;a.ti=nk;}
      else{const st=Math.min(sp*dt,d),nx=a.x+dx/d*st,nz=a.z+dz/d*st;
        if(!nv||!nv.at||nv.at(nx,nz)||!nv.at(a.x,a.z)){a.x=nx;a.z=nz;a.yaw=Math.atan2(dx,dz);moving=gap>.12;}
        else if(want&&nv.path){a.fpath=nv.path(a.x,a.z,want.x,want.z)||null;a.fpt=0;}}}
    a.y+=(tgt.y-a.y)*Math.min(1,dt*8);}
  if(!moving){const ty=Math.atan2(P.x-a.x,P.z-a.z);let dy=((ty-a.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;a.yaw+=dy*Math.min(1,dt*3);}
  f.visible=true;f.position.set(a.x,a.y,a.z);f.rotation.y=a.yaw;
  f.userData.setPose({moving,speed:P.speed,sit:false,typing:false,look:0,emote:null,talk:a.id===selected,gesture:moving?null:gesturePose(a.gesture)},dt);}
// ---- a message to a persona moves their figure (owner, 2026-12-19: "messages should trigger their in game form"): he writes to
// them anywhere (Telegram, the app, the phone in the game) and they answer on their phone; "come here", "follow me", "take a
// break", "back to work" and "stop following" are done. Judged on the server (cityTalk.js reacts), asked for every 6 s.
function crewAct(id,act){const a=AI[id],nm=(PERSONAS[id]||ROSTER[id]||{}).name||id,gest=e=>{if(e)startGesture(e,'phone',undefined,5);};
  if(!a){const w=places.byId&&places.byId(id);if(!isPartner(w))gest(w);if(act==='come'||act==='follow')status(`${nm} isn't in the office. Find them from Places.`,3200);return;}
  const onMe=id===selected||isPartner(a);if(!onMe&&a.state!=='go')gest(a);if(act==='none'||!act)return;
  if(act==='stop'){if(a.state==='follow')followStop(a);return;}
  if(act==='follow'||(act==='come'&&P.mode!=='office')){if(a.state!=='follow'){followStart(a);status(`${nm} is here.`,2600);}return;}
  if(act==='come'){if(a.state==='follow')return;a.rounds=false;const n=office.nav.nearest(P.x+Math.sin(P.yaw)*1.4,P.z+Math.cos(P.yaw)*1.4,4)||[P.x,P.z];goTo(a,n[0],n[1],()=>{a.state='idle';a.wait=45;a.yaw=Math.atan2(P.x-a.x,P.z-a.z);});a.act='On the way to you';return;}
  if(a.state==='follow')followStop(a);if(act==='break')sendBreak(a,pickBreak(a));else if(act==='desk')sendDesk(a);}
let reactAt=-1,reactBusy=false;
async function pollReacts(){if(reactBusy||!api.linked||document.hidden||!himNow())return;reactBusy=true;
  try{const j=await api.get('/game/reacts?after='+reactAt,25000);if(j&&j.last>=0)reactAt=j.last;if(himNow())for(const x of(j&&j.acts)||[])crewAct(x.persona,x.act);}catch(e){if(/404/.test(e.message))reactAt=-1;}finally{reactBusy=false;}}
if(!q.has('capture'))setInterval(pollReacts,6000);
const followingNow=()=>ORDER.filter(id=>AI[id]&&AI[id].state==='follow');
// ---- the executive meeting at the whiteboard (meeting.js): the three stand in a half circle in front of it and really talk
const meetSpots=(()=>{const b=office.boardPos,[gx,gz]=b.go,dx=gx-b.x,dz=gz-b.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l,at=(f,s)=>office.nav.nearest(gx+ux*f-uz*s,gz+uz*f+ux*s,3)||[gx,gz];return{ara:at(-.6,0),atlas:at(.8,1.15),selene:at(.8,-1.15)};})();
let meetSay=null;const meetEl=document.createElement('div');meetEl.id='execMeet';meetEl.style.cssText='position:fixed;left:50%;bottom:96px;transform:translateX(-50%);width:min(560px,86vw);display:none;z-index:30;padding:10px 14px;border-radius:12px;background:rgba(7,11,18,.9);border:1px solid #d4a017;color:#e8f4ff;font:15px/1.4 system-ui,sans-serif';
meetEl.innerHTML='<b style="color:#d4a017"></b><div style="max-height:30vh;overflow:auto;margin:3px 0 8px"></div><form style="display:flex;gap:6px"><input placeholder="Speak up in the meeting…" maxlength="1500" style="flex:1;min-width:0;padding:8px 10px;border-radius:8px;border:1px solid #2a3a50;background:#0d1522;color:#fff;font:16px system-ui"><button style="padding:8px 14px;border-radius:8px;border:0;background:#d4a017;color:#10131a;font-weight:700">Say it</button></form>';
document.body.appendChild(meetEl);for(const ev of['pointerdown','keydown','keyup','wheel','touchstart'])meetEl.addEventListener(ev,e=>e.stopPropagation());
const meeting=new Meeting({api,inOffice:()=>P.mode==='office',near:()=>{const a=AI.ara;return Math.hypot(a.x-P.x,a.z-P.z)<14;},notice:t=>toast(t,6000),
  gather:ids=>{for(const id of ids){const a=AI[id];if(['meet','follow','held'].includes(a.state)||a.toMeet)continue;const[x,z]=meetSpots[id];a.rounds=false;a.onDone=null;a.toMeet=true;goTo(a,x,z,()=>{a.toMeet=false;a.state='meet';a.sit=false;a.yaw=Math.atan2((meetSpots.atlas[0]+meetSpots.selene[0]+meetSpots.ara[0])/3-a.x,(meetSpots.atlas[1]+meetSpots.selene[1]+meetSpots.ara[1])/3-a.z);});a.act='In the executive meeting 👑';}},
  send:ids=>{meetSay=null;for(const id of ids){const a=AI[id];if(a.state==='meet'||a.toMeet){a.toMeet=false;sendDesk(a);}}},
  ready:()=>['ara','atlas','selene'].every(id=>AI[id].state==='meet'||AI[id].state==='follow'||AI[id].state==='held'),
  face:id=>{meetSay=id;const t=AI[id];for(const o of['ara','atlas','selene'])if(o!==id&&AI[o].state==='meet')AI[o].yaw=Math.atan2(t.x-AI[o].x,t.z-AI[o].z);},
  mouth:(id,t)=>speaks(id,t),voice:(id,t)=>{if(!inApp())return 0;callSay(id,t,{raw:true});return 4000+t.length*88;},
  show:l=>{meetEl.style.display=l&&!dlgOpen?'block':'none';if(l){meetEl.children[0].textContent=l.name;meetEl.children[1].textContent=l.text;if(!l.id)meetSay=null;}}});
meetEl.querySelector('form').onsubmit=async e=>{e.preventDefault();const i=meetEl.querySelector('input'),t=i.value.trim();if(!t)return;i.disabled=true;try{const j=await meeting.say(t);if(j.ok)i.value='';else status('Not said: '+j.why+'.',3500);}catch(x){status('Not said: '+x.message,3500);}finally{i.disabled=false;}};
if(!q.has('capture'))setInterval(()=>{if(document.hidden||!himNow())return;meeting.poll();meeting.tick();},500);
function updatePersonas(dt){for(const id of ORDER){const a=AI[id],f=FIG[id];
    if(a.state==='follow'){followStep(a,f,dt);continue;}
    if(a.state==='held'){}
    else if(a.state==='go'){const t=a.path&&a.path[0];if(!t){a.state='idle';(a.then||(()=>{}))();}else{const dx=t[0]-a.x,dz=t[1]-a.z,d=Math.hypot(dx,dz);if(d<.2){a.path.shift();if(!a.path.length){a.path=null;const th=a.then;a.then=null;if(th)th();else a.state='idle';}}else{const s=Math.min(a.speed*dt,d);a.x+=dx/d*s;a.z+=dz/d*s;a.yaw=Math.atan2(dx,dz);}}}
    else if(a.state==='work'){a.wait-=dt;a.actT-=dt;if(a.actT<=0){a.actT=14+Math.random()*16;a.actI=(a.actI+1)%PERSONAS[id].work.length;a.act=PERSONAS[id].work[a.actI];}if(a.wait<=0&&P.mode!=='x'){if(id==='ara'&&Math.random()<.6)sendRounds(a);else sendBreak(a,pickBreak(a));}}
    else if(a.state==='break'){a.wait-=dt;if(a.wait<=0){const f=a.onDone;a.onDone=null;if(f)f();else sendDesk(a);}}
    else if(a.state==='idle'){a.wait-=dt;if(a.wait<=0)sendDesk(a);}
    const moving=a.state==='go'&&a.path&&a.path.length>0,held=a.state==='held';if(id==='ara')araBoard.visible=!!a.rounds;
    f.position.set(a.x,OFFY+(held?.45:0),a.z);f.rotation.y=a.yaw+(held?Math.sin(performance.now()*.01)*.2:0);
    if(!office.open)continue;   // nobody is up there to see it: their day goes on as numbers
    let pd=dt;if(P.mode!=='office'){a.poseT=(a.poseT||0)+dt;if(a.poseT<.25)continue;pd=Math.min(a.poseT,.25);a.poseT=0;}
    f.userData.setPose({moving:moving||held,speed:held?5:2.4,sit:a.sit&&!moving&&!held,typing:a.state==='work'&&a.sit,look:0,emote:a.state==='break'&&a.spot==='coffee'?'interact':null,talk:(id===selected||isPartner(a)||id===meetSay)&&a.state!=='go'&&!gestureLive(a),gesture:moving||held?null:gesturePose(a.gesture),hold:id==='ara'&&a.rounds&&!held?tabletHold(performance.now()/1000,moving):null},pd);
    if(id==='ara'&&a.rounds)holdTablet(araBoard,f);}}

// ---- clicks / picking
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function rayAt(px,py){const r=canvas.getBoundingClientRect();ndc.set(((px-r.left)/r.width)*2-1,-((py-r.top)/r.height)*2+1);ray.setFromCamera(ndc,camera);return ray.ray;}
function planeHit(px,py,y){const r=rayAt(px,py);if(Math.abs(r.direction.y)<1e-4)return null;const t=(y-r.origin.y)/r.direction.y;if(t<0)return null;return{x:r.origin.x+r.direction.x*t,z:r.origin.z+r.direction.z*t};}
const floorY=()=>P.mode==='home'?viewY():baseY();   // taps land on the floor he is looking at
// the floor under one thing (the city's ground rises and falls; the office, cave, lab and homes are flat)
const itemFloor=it=>P.mode==='home'?viewY():yFor(P.mode,it.x,it.z);
// rooms inside the estates are in the city's list too: their boxes only count when he is near (a tap on Wayne Manor's roof from the street must not send him to its bathroom)
const rayItems=()=>interactables(viewFl()).filter(it=>P.mode!=='city'||!it.area||it.area==='city'||Math.hypot(it.x-P.x,it.z-P.z)<25);
function pickPersona(px,py){let best=null,bd=1.25;
  // whoever is following him can be tapped anywhere (at her own height); the rest only in the office
  for(const id of followingNow()){const a=AI[id],h=planeHit(px,py,a.y+.95);if(!h)continue;const d=Math.hypot(a.x-h.x,a.z-h.z);if(d<bd){bd=d;best=id;}}
  if(best||P.mode!=='office')return best;const h=planeHit(px,py,OFFY+.95);if(!h)return null;for(const id of ORDER){const a=AI[id];if(a.state==='follow')continue;const d=Math.hypot(a.x-h.x,a.z-h.z);if(d<bd){bd=d;best=id;}}return best;}
// boxes for things defined elsewhere
const BOX={clock:it=>[it.x-.9,0,it.z-.9,it.x+.9,2.6,it.z+.9]};
function interactables(fl=home&&home.floor||0){return interactables1(fl).map(it=>it.box||!BOX[it.k]?it:{...it,box:BOX[it.k](it)});}
// ---- the country club's course (club.js the ground, golfPlay.js the game): tap a tee, or the range's mat
let golf=null;const golfer=()=>golf||(golf=new GolfPlay({scene,course:world.hillsHomes.club.golf,P,cam,player:()=>player,grip:(v,d,o,s)=>gripHand(player,v,d,o,s),open:()=>openHands(player),body:(l,t,k)=>bodyTurn(player,l,t,k),walk:(x,z,f)=>walkTo(x,z,f),status,sound:golfSound,ground:groundY,free:(x,z)=>x>-1118&&x<-906&&z<-430&&!!world.nav.nearest(x,z,2.5),
  fill:(fx,m)=>life.fill(fx,m),cheer:()=>playAct(player,'cheer',1.6),skillOf:()=>{const p=play&&play.sim&&play.sim.person(life.s.player);return (p&&p.skills&&p.skills.fitness)||0;},learn:n=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,'fitness',n);},save:()=>life.save(),name:()=>life.who.name}));
function golfMenu(it){const n=it.n,H=GOLF[n-1],go=o=>later(()=>golfer().start(n||1,o),60);
  openDialogue(n?{who:`Hole ${n} · ${H.name}`,text:`Par ${H.par}. Hold SWING for power, let go, then tap as the needle comes back to the line.`,options:[{label:n===1?'⛳ Play the round (6 holes)':`⛳ Play on from here (${7-n} holes)`,k:'round'},{label:'Just this hole',k:'one'},{label:'Not now',end:true}]}:{who:'Driving range',text:'A bucket of balls and all the room you need.',options:[{label:'🏌️ Hit some balls',k:'range'},{label:'Not now',end:true}]},
    op=>{closeDialogue(false);if(op.k)go({only:op.k==='one',range:op.k==='range'});return {text:'',opts:[]};});}
// ---- tennis on the club's two courts (tennis.js the game, tennisPlay.js how it is played)
let tennis=null;const COURT_Y=()=>groundY(CLUB.tennis[0].x,CLUB.tennis[0].z)+.055,tenniser=()=>tennis||(tennis=new TennisPlay({scene,P,cam,camera,court:CLUB.tennis[0],y:COURT_Y(),player:()=>player,makePro:()=>{const f=makeFigure({shirt:'#f4f4f0',pants:'#1d3557',skin:PRO.skin,hair:PRO.hair,hairLong:true,label:'ELENA',labelColor:'#d3e23c',sub:'Club pro'});scene.add(f);rigUp(f,'tennispro',{skin:PRO.skin,hair:PRO.hair,gender:PRO.gender});return f;},
  grip:(f,v,d,o,s)=>gripHand(f,v,d,o,s),reach:(f,v,s)=>handOn(f,v,1,s),open:f=>openHands(f),body:(f,l,t,k)=>bodyTurn(f,l,t,k),pose:(f,p,dt)=>f.userData.setPose(p,dt),status,sound:tennisSound,fill:(fx,m)=>life.fill(fx,m),cheer:()=>later(()=>playAct(player,'cheer',1.8),900),skillOf:()=>{const p=play&&play.sim&&play.sim.person(life.s.player);return (p&&p.skills&&p.skills.fitness)||0;},learn:n=>{if(play&&play.sim&&play.sim.skill)play.sim.skill(life.s.player,'fitness',n);},save:()=>life.save(),name:()=>life.who.name,flood:f=>{places.flood=f;}}));
const TENNIS_OPTS=[{label:'🎾 Just a hit, no score',k:'hit'},{label:'🙂 A match, she takes it easy',k:'m',v:.2},{label:'💪 A proper match',k:'m',v:.5},{label:'🔥 Her best tennis',k:'m',v:.9}];
const tennisGo=(o,c)=>later(()=>tenniser().start({rally:o.k==='hit',level:o.k==='hit'?.5:o.v,court:c||CLUB.tennis[0]}),60);
function tennisMenu(it){openDialogue({who:PRO.name,text:'Court is free and the balls are new. What are we playing?',options:[...TENNIS_OPTS,{label:'Not now',end:true}]},op=>{closeDialogue(false);if(op.k)tennisGo(op,it.court);return {text:'',opts:[]};});}
function tennisSpots(){if(tennis&&tennis.on)return[];return CLUB.tennis.map(c=>{const y=groundY(c.x,c.z);return {k:'tennis',court:c,x:c.x,z:c.z+6,r:5,go:[c.x,c.z+8],box:[c.x-5.4,y-.1,c.z+1,c.x+5.4,y+.3,c.z+11.8]};});}
function golfSpots(){if(golf&&golf.on)return[];const o=GOLF.map(H=>{const [x,z]=H.line[0],y=groundY(x,z);return {k:'golf',n:H.n,x,z,r:3,go:[x+1.2,z],box:[x-2.6,y-.1,z-2.6,x+2.6,y+.5,z+2.6]};}),[x,z]=GRANGE.tee,y=groundY(x,z);o.push({k:'golf',n:0,x,z,r:3,go:[x+1.2,z],box:[x-3,y-.1,z-2,x+3,y+.5,z+2]});return o;}
function interactables1(fl){const L=interactables0(fl);if(P.mode==='home'&&P.home==='vn'&&!fl)L.push(...staffer().spots());if(P.mode==='home')for(const it of L)it.fl=fl;if(P.mode==='city'){if(area==='city')L.push(...apts.doors());if(area==='empirewood')L.push(...golfSpots(),...tennisSpots());if(area==='lakeside')L.push(...laker().spots());if(area==='fort')L.push(...forter().spots());if(area==='beach')L.push(...beacher().spots());if(area==='latveria')L.push(...folker().spots());if(area==='latveria'){const a=KEEP_DOOR.at;L.push({k:'sally',name:'The postern',x:SALLY.at[0],z:SALLY.at[1],r:3,go:SALLY.go,box:[SALLY.at[0]-1.1,.2,SALLY.at[1]-.8,SALLY.at[0]+1.1,3,SALLY.at[1]+.4]},{k:'keep',name:'The doors of Castle Doom',x:a[0],z:a[1],r:4.6,go:KEEP_DOOR.go,box:[a[0]-2.8,.5,a[1]-1.2,a[0]+2.8,7,a[1]+1]});}if(area==='gotham'){const a=WAYNE_DOOR.at,b=WAYNE_DOOR.back;L.push({k:'wayne',name:'The front door',x:a[0],z:a[1],r:4.6,go:WAYNE_DOOR.go,box:[a[0]-2.2,.5,a[1]-.6,a[0]+2.2,5.2,a[1]+2.6]},{k:'wayne',back:true,name:'The garden door',x:b[0],z:b[1],r:3.4,go:WAYNE_DOOR.backGo,box:[b[0]-2.6,.8,b[1]-.9,b[0]+2.6,4.6,b[1]+.5]});}{const y=JACKIE.T,a=JACKIE_DOOR.at,p=JACKIE_DOOR.pool;L.push({k:'jackie',x:a[0],z:a[1],r:3.2,go:JACKIE_DOOR.go,box:[a[0]-3,y+.3,a[1]-3,a[0]+3,y+3.6,a[1]+.6]},{k:'jackie',back:true,x:p[0],z:p[1],r:3,go:JACKIE_DOOR.poolGo,box:[p[0]-4.2,y+JACKIE.low,p[1]-.8,p[0]+3.4,y+JACKIE.low+3.2,p[1]+.5]});}L.push({k:'steph',x:STEPH_DOOR.at[0],z:STEPH_DOOR.at[1],r:3.2,go:STEPH_DOOR.go,box:[STEPH_DOOR.at[0]-5,.4,STEPH_DOOR.at[1]-.6,STEPH_DOOR.at[0]+5,8.6,STEPH_DOOR.at[1]+.5]},{k:'steph',back:true,x:STEPH_DOOR.back[0],z:STEPH_DOOR.back[1]-2.9,r:3,go:STEPH_DOOR.back,box:[STEPH_DOOR.back[0]-6.6,.4,STEPH_DOOR.back[1]-3.2,STEPH_DOOR.back[0]+6.6,4.4,STEPH_DOOR.back[1]-2.4]},{k:'dion',x:DION_DOOR.at[0],z:DION_DOOR.at[1],r:3.2,go:DION_DOOR.go,box:[DION_DOOR.at[0]-.5,1.5,DION_DOOR.at[1]-4.6,DION_DOOR.at[0]+.7,9.6,DION_DOOR.at[1]+4.6]},{k:'dionold',x:DION_HOUSE.door[0],z:DION_HOUSE.door[1],r:3.2,go:[DION_HOUSE.door[0],DION_HOUSE.door[1]-2.4]});
    if(knock)for(const d of DOORS)if(!knock.state(d.id).in&&!knock.mine(d))L.push({k:'knock',id:d.id,name:d.name,x:d.x,z:d.z,r:2.4,go:[d.x,d.z+d.out*2.2],box:[d.x-d.w/2,0,d.z-.3,d.x+d.w/2,d.h,d.z+.3]});
    if(area==='suburbs'||area==='lakeside')L.push(...neighbors.houses().filter(q=>q.area===area));L.push(...venues.doors());
    for(const e of EXITS)if(e.area===area&&APART.has(e.to))L.push({k:'exit',to:e.to,x:e.x,z:e.z,r:3.6,go:e.go});}
  const all=[...L,...amen.here(P.mode,P.home,fl)];if(cakeHere()&&(P.mode!=='home'||cake.floor===fl))all.push(cakeItem());
  {const d=cook.dishItem();if(d&&(d.fl==null||d.fl===fl))all.push(d);for(const x of cook.dirtyItems())if(x.fl==null||x.fl===fl)all.push(x);}
  // outdoors only what stands in the area he is in (the others aren't drawn and can't be walked to)
  return P.mode==='city'?all.filter(it=>areaAt(it.x,it.z)===area):all;}
function interactables0(fl=home&&home.floor||0){if(P.mode==='cave')return places.interactables(P.mode);
  if(P.mode==='city')return[...(finds?finds.items():[]),...(theft&&play?theft.items():[]),...(agent?agent.items(area):[]),...places.interactables('city'),...(himNow()?[{k:'tower',x:25,z:-12.6,r:3.8,go:[25,-10.6]}]:[]),{k:'pent',x:PENT.door[0],z:PENT.door[1]+.4,r:3.4,go:[PENT.door[0],PENT.door[1]+2.2],box:[PENT.door[0]-8.5,0,PENT.door[1]-.2,PENT.door[0]+8.5,4.4,PENT.door[1]+3.2]},{k:'studio',x:-25,z:-10.6,r:4.2,go:[-25,-7.6]},{k:'house',x:HOUSE.door[0],z:HOUSE.door[1],r:3.2,go:[HOUSE.door[0],HOUSE.door[1]+2.2]},{k:'garage',x:GARAGE.door[0]+.6,z:GARAGE.door[1],r:3.2,go:[GARAGE.door[0]+2.6,GARAGE.door[1]],box:[GARAGE.door[0]-.4,0,GARAGE.door[1]-2.5,GARAGE.door[0]+1.6,3.6,GARAGE.door[1]+2.5]}];
  if(P.mode==='office')return[{k:'elev',x:office.elev.x,z:office.elev.z,r:2.4,go:office.elev.go},{k:'board',x:office.boardPos.x,z:office.boardPos.z,r:3.4,go:office.boardPos.go}];
  const on=o=>o&&(o.floor==null||o.floor===fl);
  const out=[on(home.pc)&&{k:'pc',x:home.pc.x,z:home.pc.z,r:1.6,go:home.pc.go,box:home.pc.box},on(home.door)&&{k:'hdoor',x:home.door.x,z:home.door.z,r:2.2,go:home.door.go||[home.door.x,home.door.z-.7],box:home.door.box},on(home.bed)&&{k:'bed',x:home.bed.x,z:home.bed.z,r:2.2,go:home.bed.go,box:home.bed.box}].filter(Boolean);
  // the garage: his elevator up, the car door out to the street, his car in its bay
  if(P.home==='garage'){const X=x=>GARAGE.ox+x,Z=z=>GARAGE.oz+z,[ex,ez]=GARAGE_ELEV;out.push({k:'gelev',x:X(ex),z:Z(ez),r:1.8,go:[X(ex+.85),Z(ez)],box:[X(ex)-.15,0,Z(ez)-.7,X(ex)+.3,2.4,Z(ez)+.7]});
    out.push({k:'gdoor',x:X(13.8),z:Z(0),r:2.6,go:[X(12.6),Z(0)],box:[X(13.5),0,Z(-1.6),X(14),2.6,Z(1.6)]});
    const c=drive.garaged(),b=c&&GARAGE_BAYS[c.slot||0];if(b)out.push({k:'gcar',x:X(b[0]),z:Z(b[1]),r:3,go:[X(b[0]+1.6),Z(b[1]+1.2)],box:[X(b[0]-.95),0,Z(b[1]-2.15),X(b[0]+.95),1.45,Z(b[1]+2.15)]});}
  // the stairs: the whole flight takes the tap, from either floor (owner, 2026-12-19: he couldn't get upstairs; only a small box at
  // the foot counted, and a tap on the treads went to the floor behind them)
  if(home.stairPoints)for(const s of home.stairPoints())if(s.floor===fl){out.push({k:'stairs',x:s.x,z:s.z,r:1.4,go:s.go,to:s.to,land:s.land,flight:s.flight,box:[s.x-.7,0,s.z-.7,s.x+.7,2.4,s.z+.7],boxes:stairBoxes(s)});}
  return out;}
// the foot (or head) of the flight and eight stepped boxes up its treads, heights from the floor s belongs to
function stairBoxes(s){const out=[[s.x-.7,0,s.z-.7,s.x+.7,2.4,s.z+.7]],L=s.flight;if(!L)return out;
  for(let k=0;k<L.length-1;k++){const a=L[k],b=L[k+1],n=L.length===2?8:Math.abs(b[2]-a[2])>.1?5:1,ya=a[2]-L[0][2],dy=b[2]-a[2];   // a flight with a turn has a landing between its two halves
    for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n,x0=a[0]+(b[0]-a[0])*u,x1=a[0]+(b[0]-a[0])*v,z0=a[1]+(b[1]-a[1])*u,z1=a[1]+(b[1]-a[1])*v,y0=ya+dy*u,y1=ya+dy*v,
      wx=Math.abs(b[0]-a[0])<.01?.6:0,wz=wx?0:.6;out.push([Math.min(x0,x1)-wx,Math.min(y0,y1)-.15,Math.min(z0,z1)-wz,Math.max(x0,x1)+wx,Math.max(y0,y1)+.35,Math.max(z0,z1)+wz]);}}
  return out;}
// Using a fixture, Sims-style: his character plays it (sits on the toilet, stands in the shower scrubbing, washes at the sink,
// steps into a public restroom out of sight) while the clock moves on, then the need fills (life.js) and he steps back out.
function useFixture(it,key=it.use,onDone){const u=USES[key];if(!u||busy)return onDone&&onDone();if(key==='aplift'){aptLift();return onDone&&onDone();}if(u.venue){(key[0]==='h'?hospitalAct:key.startsWith('sc')?schoolAct:key.startsWith('ap')?airportAct:key.startsWith('ml')?mallAct:key.startsWith('un')?uniAct:key.startsWith('sh')?dealAct:key.startsWith('ea')?armsAct:key.startsWith('cl')?clubAct:key.startsWith('pw')&&key!=='pwanted'?((i,k)=>portAct().use(i,k)):key.startsWith('dn')?dionAct:key.startsWith('st')?stephAct:key.startsWith('jk')?jackieAct:key.startsWith('wm')?wayneAct:key.startsWith('bc')?caveAct:key.startsWith('bh')?boathouseAct:key.startsWith('fl')?flamingoAct:key.startsWith('ft')?fortAct:key.startsWith('ns')?((i,k)=>karaokeAct().use(i,k)):key.startsWith('mz')?((i,k)=>museumAct().use(i,k)):key.startsWith('sp')?((i,k)=>spaAct().use(i,k)):key.startsWith('ag')?((i,k)=>glowAct().use(i,k)):key.startsWith('nl')||key.startsWith('lb')?((i,k)=>(venues.open&&venues.open.id==='glow'?glowAct():nightAct()).use(i,k)):key.startsWith('dm')?doomAct:precinctAct)(it,key);return onDone&&onDone();}
  if(u.web){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);life.fill(u.fx,u.moodlet);playAct(player,'use',1.2);return ui.openBrowser('Computer');}
  busy=true;closeDialogue();const pl=u.play||{},sx=P.x,sz=P.z;P.path=null;P.onArrive=null;
  P.yaw=Math.atan2(it.x-P.x,it.z-P.z);
  if(pl.on!=null){const f=pl.on;P.x=it.x+(sx-it.x)*f;P.z=it.z+(sz-it.z)*f;if(pl.sit)P.yaw=Math.atan2(sx-it.x,sz-it.z);}
  // lying down (the bed, the couch): onto the middle of it, raised to the mattress / cushions, the length of it
  const lie=pl.act==='lie'||pl.act==='sitground';if(lie&&it.box){const b=it.box;P.x=(b[0]+b[3])/2;P.z=(b[2]+b[5])/2;P.lift=Math.max(.3,Math.min(.7,(Math.max(b[1],b[4])-Math.min(b[1],b[4]))*.45));
    P.yaw=Math.abs(b[3]-b[0])>Math.abs(b[5]-b[2])?Math.PI/2:0;}
  const secs=u.secs||2.2;P.act={sit:!!pl.sit,emote:pl.emote||null,hide:!!pl.hide,use:key};
  // the hand goes ON the thing (contact.js reachTo): the nearest point of its box to him, at hand height (its top, up to 1.25 m)
  // taking something out first (the fridge: a snack, a drink): his hand goes into the fridge for a second, then he eats / drinks it
  const grab=(u.name==='Fridge')&&['eat','drink'].includes(pl.act);
  if(it.box&&!pl.sit&&!lie&&!pl.hide&&(grab||['use','cook','scrub','offer'].includes(pl.act))){const b=it.box,fy=baseY();
    const x=Math.max(Math.min(b[0],b[3]),Math.min(Math.max(b[0],b[3]),P.x)),z=Math.max(Math.min(b[2],b[5]),Math.min(Math.max(b[2],b[5]),P.z));
    const top=Math.max(b[1],b[4]),y=fy+Math.max(.75,Math.min(1.25,top>1.6?1.05:top+.03));
    // step in until it's in arm's reach (≈0.45 m from his chest), never through it; facing it
    {const dx=x-P.x,dz=z-P.z,d=Math.hypot(dx,dz);if(d>.48){const k=(d-.45)/d,nx=P.x+dx*k,nz=P.z+dz*k;P.x=nx;P.z=nz;}P.yaw=Math.atan2(x-P.x,z-P.z);}
    P.reach={x,y,z,t:0,secs:grab?1.2:pl.then?secs*.55:secs,use:key,from:[sx,sz]};}
  if(grab){playAct(player,'use',1.3);later(()=>{if(P.act&&P.act.use===key)playAct(player,pl.act,secs-.7);},1200);}
  else if(pl.act){playAct(player,pl.act,pl.then?secs*.55:secs+.5);if(pl.then)later(()=>{if(P.act&&P.act.use===key)playAct(player,pl.then,secs*.5+.5);},secs*550);}
  status(life.who.name+': '+u.verb+'…',2400);if(u.sleep){fadeTo(1,1400);}
  later(()=>{if(u.sleep){if(!sky.real)sky.set(7,true);}else sky.set(sky.hour+u.mins/60);life.lastHour=null;life.fill(u.fx,u.moodlet);if(u.skill)play.sim.skill(play.sim.me,...u.skill);if(key==='unread'||key==='unddesk'){const t=DEG.study(play.sim);if(t)later(()=>status('📖 '+t,3600),900);}life.save();P.act=null;P.lift=0;stopAct(player);P.x=sx;P.z=sz;if(u.cake)setCake(it);
    if(u.sleep){fadeTo(0,700);status('Good morning, '+life.who.name+'.'+(sky.real?'':' It is 7:00 AM.'));}
    else status(key==='food'?'Food from the '+it.name.toLowerCase()+'. Hunger handled.':u.verb+': done.');busy=false;if(onDone)onDone();},secs*1000);}
// A tap on a thing (owner, 2026-12-13): one obvious action (the toilet, the shower, a restroom, a food stand) = he walks over
// and does it, no menu; several (the bed, the computer, the fridge, the stove, the couch, the TV, the sink and its mirror) = the
// pie menu round it, and he walks over and does the one picked. (amenities.js ACTIONS, USES)
function objKind(it){return it.k==='use'?it.use:it.k==='bed'?'bed':it.k==='pc'?'pc':null;}
// ---- the birthday cake (cake.js; owner, 2026-12-17: aging is manual, like The Sims: bake a cake, light the candles, blow them out).
// One cake at a time, on the counter where it was made (the stove's top, else the nearest worktop in that kitchen); its own tap
// point and pie menu: light the candles, then a birthday for anyone in this household who can still age up, then slices.
let cake=null;
function counterFor(it){const top=b=>Math.max(b[1],b[4]);const ok=f=>f.box&&top(f.box)>.7&&top(f.box)<1.15;   // boxes are from the floor (amenities.js)
  if(ok(it))return it;let best=null,bd=1e9;for(const f of amen.here(P.mode,P.home)){if(!ok(f))continue;const d=Math.hypot(f.x-it.x,f.z-it.z);if(d<bd&&d<8){bd=d;best=f;}}return best||it;}
function setCake(it){removeCake();const at=counterFor(it),b=at.box;const c=new Cake({candles:6});
  const x=b?(b[0]+b[3])/2:it.x,z=b?(b[2]+b[5])/2:it.z,y=baseY()+(b&&Math.max(b[1],b[4])<1.2?Math.max(b[1],b[4]):.92);c.g.position.set(x,y,z);c.g.rotation.y=Math.random()*6.28;scene.add(c.g);
  cake={c,x,y,z,mode:P.mode,home:P.home,floor:home&&home.floor||0,go:at.go||it.go||[P.x,P.z],area};status('🎂 The cake is on the counter. Tap it to light the candles.',3600);}
function removeCake(){if(!cake)return;scene.remove(cake.c.g);cake.c.dispose();cake=null;}
function cakeHere(){return cake&&cake.mode===P.mode&&(P.mode!=='home'||(cake.home===P.home&&cake.floor===(home.floor||0)))&&(P.mode!=='city'||cake.area===area);}
function cakeItem(){return{k:'cake',x:cake.x,z:cake.z,r:1.2,go:cake.go,name:'Birthday cake',box:[cake.x-.2,cake.y-baseY(),cake.z-.2,cake.x+.2,cake.y-baseY()+.45,cake.z+.2]};}
// who can blow the candles out: whoever is played, and the rest of the household who are here and not elders
function birthdayFolks(){const s=play.sim,me=life.s.player,hm=(s.person(me)||{}).home;const ids=[me];
  for(const h of s.households())if(h.id===hm)for(const id of h.members)if(!ids.includes(id))ids.push(id);
  return ids.filter(id=>{const p=s.person(id);return p&&p.stage!=='elder';});}
function cakeMenu(it,px,py){const c=cake.c,items=[];
  if(!c.lit&&!c.blown)items.push({key:'light',label:'🕯 Light the candles'});
  if(c.lit)for(const id of birthdayFolks()){const nm=id===life.s.player?'your':play.sim.name(id)+"'s";items.push({key:'bday:'+id,label:'🎂 Make a wish: '+nm+' birthday'});}
  if(!c.lit)items.push({key:'slice',label:'🍰 Have a slice'});
  items.push({key:'toss',label:'🗑 Put it away'});
  const sp=screenOf(cake.x,cake.y+.4,cake.z);pie.onClose=null;
  pie.show({x:sp.x,y:sp.y,title:'Birthday cake',items},op=>{if(!walkTo(cake.go[0],cake.go[1],()=>cakeDo(op.key)))status("Can't reach the cake from here.");});}
function cakeDo(key){if(!cake||busy)return;const c=cake.c;P.yaw=Math.atan2(cake.x-P.x,cake.z-P.z);
  if(key==='light'){playAct(player,'use',1.6);later(()=>{if(cake)cake.c.lightCandles();status('The candles are lit. Who is making a wish?',3200);},900);return;}
  if(key==='toss'){playAct(player,'offer',1.4);later(removeCake,1000);return;}
  if(key==='slice'){busy=true;playAct(player,'eat',3.2);status(life.who.name+': having a slice of cake…',2600);
    later(()=>{life.fill({hunger:25,fun:10},'snack');life.save();if(cake&&cake.c.eatSlice()<=0)removeCake();busy=false;},3300);return;}
  if(key.startsWith('bday:')){const id=key.slice(5),s=play.sim,me=id===life.s.player,who=me?player:(figs[id]||(play.figOf&&play.figOf(id)));
    busy=true;const f=me?player:who;
    // the wish: lean in to the candles, blow, the flames go out, then the cheer, a sparkle and the new stage
    if(f)playAct(f,'show',1.6);status((me?life.who.name:s.name(id))+' makes a wish…',2000);
    later(()=>{if(cake)cake.c.blowOut();},1500);
    later(()=>{const msg=s.ageUp(id);s.save&&s.save();if(f){playAct(f,'cheer',2.6);}if(player&&!me)playAct(player,'cheer',2.2);
      status((msg&&msg.text)||msg||'🎂 Happy birthday!',4200);ui&&ui.refresh&&ui.refresh();busy=false;},2300);return;}}
function fixtureMenu(it){if(objKind(it)==='tv')return tvMenu(it);if(objKind(it)==='fridge'||objKind(it)==='stove')return kitchenMenu(it);const keys=actionsFor(objKind(it));if(!keys.length)return;
  if(keys.length===1)return goUse(it,keys[0]);
  const sp=screenOf(it.x,(it.box?Math.max(it.box[1],it.box[4])*.6:1.2)+itemFloor(it),it.z);
  pie.onClose=null;pie.show({x:sp.x,y:sp.y,title:it.name||USES[keys[0]].name,items:keys.map(k=>({key:k,label:USES[k].menu||USES[k].verb}))},op=>goUse(it,op.key));}
// ---- doing things, Sims style (doing.js, tv.js; owner 2026-12-21): a queue of real jobs for whoever he plays. The TV turns on and
// shows a channel; he finds the couch that faces it, sits on a real seat and watches (or games) until he stops it or queues
// something else; the couch is for sitting or napping until stopped. Other things he picks queue too, so a new pick never cuts off
// what he's doing.
const tvs=new TVs(scene);
const spotFloorY=s=>{const f=P.mode==='home'&&home&&home.floors?home.floors[s.floor??s.fl??0]:null;return f?f.y:baseY();};
const meAct={got:false,seat:null,
  walk(x,z,near,st){meAct.got=false;const done=()=>{meAct.got=true;};const fl=st&&st.floor;
    const go=()=>st&&st.fix?(()=>{const pa=routeTo(navFor(),P.x,P.z,st.fix);if(!pa)return false;P.path=pa;P.arrived=false;P.onArrive=done;return true;})():walkTo(x,z,done,near);
    if(fl!=null&&offFloor(fl))return goFloor(fl,()=>{if(!go())meAct.got=true;});return go();},
  arrived:()=>meAct.arrivedFlag(),
  face(x,z){P.yaw=Math.atan2(x-P.x,z-P.z);},
  sit(seat){P.path=null;P.onArrive=null;P.x=seat.x;P.z=seat.z;P.yaw=seat.yaw;P.lift=0;P.act={sit:true,use:'job',game:!!seat.game};meAct.seat=seat;},
  stand(){const s=meAct.seat;P.act=null;P.lift=0;stopAct(player);if(s&&s.front){P.x=s.front[0];P.z=s.front[1];}meAct.seat=null;},
  seated:()=>!!meAct.seat,
  place(sp){P.path=null;P.onArrive=null;P.x=sp.x;P.z=sp.z;if(sp.yaw!=null)P.yaw=sp.yaw;P.act={use:'job'};meAct.seat={front:sp.front};},
  hide(v){if(v)P.act={hide:true,use:'job'};else if(P.act&&P.act.hide)P.act={use:'job'};},
  lie(sp){P.path=null;P.onArrive=null;P.x=sp.x;P.z=sp.z;P.yaw=sp.yaw;P.lift=sp.lift||.42;P.act={use:'job'};playAct(player,'lie',9999);meAct.seat={front:sp.front};},
  act(k,secs){playAct(player,k,secs||3);},stopAct(){stopAct(player);},
  fill(rates,h){const d={};for(const k in rates)d[k]=rates[k]*h;life.fill(d,null);},
  say(t){status(t,2600);},
  busy:()=>busy||socialBusy||!!P.climb};
meAct.arrivedFlag=()=>{if(meAct.got)return true;if(!P.path&&!P.onArrive&&!P.climb){meAct.got=true;return true;}return false;};
// everybody in the house has a queue of their own (homeLife.js): `doer` is always the queue of whoever he's playing
const NOT_HOMES=new Set(['nb','vn','garage']);let hl=null;
const hlHere=()=>P.mode==='home'&&!NOT_HOMES.has(P.home)&&!!home&&!(hb&&hb.on);
const homeOfMe=()=>((play&&play.sim&&play.sim.person(life.s.player))||{}).home||(life.s.player==='dion'?'dion':'tarell');
const memberOf=id=>play&&play.members?play.members.find(m=>m.id===id&&m.home===P.home&&m.inside&&!m.missing):null;
const charHome=id=>{const p=posFor(id);return p.mode==='home'&&p.home===P.home;};
function hlFolk(){const out=[];if(!play)return out;for(const m of play.members){if(m.home!==P.home||!m.inside||m.missing||m.id===life.s.player)continue;const p=play.sim.person(m.id)||{};
    out.push({id:m.id,stage:p.stage||'adult',x:m.x,z:m.z,yaw:m.yaw,fl:play.floorOf(m),fig:m.fig,moved:!!m.moved,held:!!m.talkingTo||!!(convo&&convo.ent===m)});m.moved=false;}
  for(const id of others()){if(!charHome(id)||!figs[id])continue;const p=posFor(id);out.push({id,stage:((play.sim.person(id))||{}).stage||'adult',x:p.x,z:p.z,yaw:p.yaw||0,fl:p.floor||0,fig:figs[id],held:!!(convo&&convo.ent===charG[id])});}
  return out;}
// where a body has got to goes back to the world: the family's own figure, or Tarell's / Dion's; and where they are, for the save and for switching to them
function hlPut(id,b,dt){const f=b.fig;if(!f)return;const m=memberOf(id);if(m){m.x=b.x;m.z=b.z;m.yaw=b.yaw;m.y=b.y;m.fl=b.fl;m.path=null;}
  life.charOf(id).pos={map:MAP_V,mode:'home',x:b.x,z:b.z,yaw:b.yaw,home:P.home,floor:b.fl};
  const h=kscene.holding(f),want=h&&h.hands==='both'?(b.moving?'carry':'holdout'):null,cur=f.userData.act;
  if(want){if(!cur||cur.key!==want&&cur.key!=='eat')playAct(f,want,9999);}else if(cur&&(cur.key==='carry'||cur.key==='holdout'))stopAct(f);
  f.visible=!b.hide&&(!home.floors||viewFl()===b.fl||!!b.climb&&b.y<viewY()+.5);f.position.set(b.x,b.y+(b.lift||0),b.z);f.rotation.y=b.yaw;if(!f.visible)return;
  const q={moving:b.moving,speed:1.35,sit:!b.moving&&b.sit,typing:b.game,talk:!b.moving&&!b.sit&&!!(convo&&convo.id===id&&dlgOpen),gesture:b.moving||b.sit?null:gesturePose(b.gesture||(m||charG[id]||{}).gesture)};
  if(m)play.poseMember(m,q,dt);else if(f.userData.setPose)f.userData.setPose(q,dt);}
const bedSpots=()=>{const out=[];for(const r of PLACED){if(!r.o||!/bed(_|$|[0-9])|bunk|crib/i.test(r.key)||/bedside|bench|crib/i.test(r.key))continue;const fl=home.floors?home.floors.findIndex(f=>Math.abs(f.y-r.y)<.5):0;if(fl<0)continue;
    if(!r.bedBox){r.o.updateWorldMatrix(true,true);const b=new THREE.Box3().setFromObject(r.o);if(!isFinite(b.max.y)||b.max.x-b.min.x<.7||b.max.z-b.min.z<.7)continue;r.bedBox=[b.min.x,0,b.min.z,b.max.x,Math.min(.75,b.max.y-r.y),b.max.z];}
    const b=r.bedBox,x=(b[0]+b[3])/2,z=(b[2]+b[5])/2;if(home.bed&&Math.hypot(home.bed.x-x,home.bed.z-z)<1&&(home.bed.floor||0)===fl)continue;const nav=home.floors?home.floors[fl].nav:home.nav;
    let go=null;for(const p of [[b[0]-.45,z],[b[3]+.45,z],[x,b[2]-.45],[x,b[5]+.45]])if(nav.at(p[0],p[1])){go=p;break;}if(go)out.push({k:'bed',x,z,fl,go,box:b,name:'Bed'});}return out;};
hl=new HomeLife({life,P,meAct,tvs,USES,playAct:(f,k,s)=>playAct(f,k,s),stopAct:f=>stopAct(f),nameOf:id=>nameOf(id),
  onQueue:id=>{if(id===life.s.player)drawQueue();},place:()=>P.mode==='home'?'home:'+P.home:P.mode+':'+area,atHome:hlHere,atOwnHome:()=>P.home===homeOfMe(),home:()=>home,folk:hlFolk,put:hlPut,hour:()=>sky.hour,
  stageOf:id=>((play&&play.sim&&play.sim.person(id))||{}).stage||'adult',figOf:id=>id===life.s.player?player:(memberOf(id)||{}).fig||figs[id]||null,
  changeBody:(from,to)=>{if(!from||!to||from===to)return;to.userData.act=from.userData.act?{...from.userData.act}:null;from.userData.act=null;kscene.rekey(from,to);},
  fixtures:()=>{const n=home.floors?home.floors.length:1,out=[];for(let f=0;f<n;f++)for(const it of interactables(f))if((it.k==='use'||it.k==='bed'||it.k==='pc')&&it.go)out.push({...it,fl:f});return[...out,...bedSpots()];},
  idle:()=>!busy&&!P.path&&!P.act&&!P.climb&&!dlgOpen&&!pie.open&&!convo&&!socialBusy&&!drive.driving&&!(P.padMove&&P.padMove.t>0)&&!anyShown(),
  jobs:{tv:(it,ch)=>tvJob(it,ch),couch:(it,k)=>couchJob(it,k),use:(it,k)=>fixtureJob(it,k)},cook:id=>cookOf(id)});
const doer=new Proxy({},{get:(_,k)=>{const d=hl.doer(life.s.player),v=d[k];return typeof v==='function'?v.bind(d):v;},set:(_,k,v)=>{hl.doer(life.s.player)[k]=v;return true;}});
// ---- the kitchen (kitchen.js books, kitchenScene.js things, cooking.js jobs; owner 2026-12-21): groceries into the fridge, only
// cook what's there, see every step, meals for 1-8, leftovers into the fridge, dirty plates to the sink
const kscene=new KitchenScene(scene),groceries=new GroceryList();
// each person cooks with their own hands in the one kitchen (the same dish on the counter, the same chairs and dirty plates)
const kitchenShared={out:{dish:null,dirty:[]},takenSeats:new Set()},cooks=new Map();
const isMe=id=>life.s.player===id,bodyNow=id=>isMe(id)?P:hl.mind(id).b;
const personP=id=>new Proxy({},{get:(_,k)=>k==='mode'||k==='home'?P[k]:bodyNow(id)[k],set:(_,k,v)=>{bodyNow(id)[k]=v;return true;}});
const personLife=id=>({get s(){return life.s;},who:{get name(){return nameOf(id);}},fill:(d,m)=>{life.charOf(id);life.fill(d,m,isMe(id)?null:id);},addMoodlet:k=>life.addMoodlet(k,isMe(id)?undefined:id),save:()=>life.save()});
const navOfPerson=id=>isMe(id)?navFor():hl.nav(hl.mind(id).b.fl),floorOfPerson=id=>isMe(id)?(home&&home.floor)||0:hl.mind(id).b.fl;
const cookOf=id=>{let k=cooks.get(id);if(!k)cooks.set(id,k=makeCook(id));return k;};
const cook=new Proxy({},{get:(_,k)=>cookOf(life.s.player)[k]});
const makeCook=id=>makeCooking({life:personLife(id),P:personP(id),shared:kitchenShared,callToMeal:(D,asked)=>hlHere()?hl.callToMeal(D,asked):0,kscene,doer:hl.doer(id),status:(t,ms)=>{if(isMe(id))status(t,ms);},later,player:()=>hl.c.figOf(id),area:()=>area,
  floorY:o=>o&&o.y!=null&&o.fl==null&&o.floor==null&&!o.go?o.y:spotFloorY(o||{}),placed:()=>PLACED,
  near:(it,use,r)=>{let b=null,bd=r;for(const f of amen.here(P.mode,P.home,it.fl??it.floor??((home&&home.floor)||0))){if(f.use!==use)continue;const d=Math.hypot(f.x-it.x,f.z-it.z);if(d<bd){bd=d;b=f;}}return b;},
  nearPoint:(p,use,r)=>{let b=null,bd=r;for(const f of amen.here(P.mode,P.home,floorOfPerson(id))){if(f.use!==use)continue;const d=Math.hypot(f.x-p.x,f.z-p.z);if(d<bd){bd=d;b=f;}}return b;},
  topOf:o=>{if(!o)return null;const b=new THREE.Box3().setFromObject(o);return isFinite(b.max.y)?b.max.y:null;},
  standNear:(x,z)=>{const n=navOfPerson(id);if(!n)return null;for(const r of [.55,.7,.9])for(let k=0;k<8;k++){const a=k/8*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(n.at(px,pz))return[px,pz];}const q=n.nearest(x,z,3);return q?[q[0],q[1]]:null;},
  surface:(()=>{const rc=new THREE.Raycaster(),dn=new THREE.Vector3(0,-1,0),o=new THREE.Vector3();return(x,z,fl)=>{o.set(x,fl+1.5,z);rc.set(o,dn);rc.far=1.45;
    const hits=[];const folk=new Set([player,...hlFolk().map(f=>f.fig)]);scene.traverseVisible(m=>{if(!m.isMesh||m.isSprite||m.isInstancedMesh&&!m.count)return;for(let k=m;k;k=k.parent)if(folk.has(k)||k.userData.prop&&/^kw_/.test(k.userData.prop))return;try{m.raycast(rc,hits);}catch(e){}});
    hits.sort((a,b)=>a.distance-b.distance);for(const h of hits){const y=h.point.y-fl;if(y>.6&&y<1.15)return h.point.y;}return null;};})(),   // the first worktop-height surface (shelves above skipped)
  hour:()=>sky.hour,advance:m=>{if(isMe(id)&&!sky.real)sky.set(sky.hour+m/60);},reach:()=>{},
  playAct:(f,k,s)=>playAct(f,k,s),stopAct:f=>stopAct(f),pickGroceries:cb=>groceries.open(cb)});
function kitchenMenu(it){const fr=objKind(it)==='fridge',items=fr?cook.fridgeItems(it):cook.stoveItems(it);
  const sp=screenOf(it.x,(it.box?Math.max(it.box[1],it.box[4])*.6:1.2)+itemFloor(it),it.z);pie.onClose=null;
  pie.show({x:sp.x,y:sp.y,title:fr?'Fridge':'Stove',items},op=>{if(op.dim){status(op.hint?('Not enough food: '+op.hint+'. Order groceries from the fridge.'):'Not enough food.',3400);return;}if(!cook.pick(it,op.key))goUse(it,op.key);});}
function dishTap(it){const m=it.k==='dish'?cook.dishMenu(it):{title:'Dirty plate',items:[{key:'clean',label:'🧽 Clean up the dishes'}],pick:()=>doer.push(cook.cleanJob())};if(!m)return;
  const sp=screenOf(it.x,(it.box?it.box[4]:.9)+itemFloor(it)+.2,it.z);pie.onClose=null;pie.show({x:sp.x,y:sp.y,title:m.title,items:m.items},op=>m.pick(op));}
// carrying with both hands: the carry walk while he moves, arms out while he stands (kitchenScene puts the hands on it)
function carryPose(moving){const h=kscene.holding(player);const want=h&&h.hands==='both'?(moving?'carry':'holdout'):null,cur=player.userData.act;
  if(want){if(!cur||cur.key!==want)playAct(player,want,9999);}else if(cur&&(cur.key==='carry'||cur.key==='holdout'))stopAct(player);}
// what he's going to do, bottom left (like The Sims; owner, 2026-12-23: "go up instead of to the side… give it something around it"): a framed
// panel that grows upward. At the bottom, in gold, what he's doing now; above it, in order, what's lined up. A tap on one cancels it
const qEl=document.createElement('div');qEl.id='queue';document.body.appendChild(qEl);
{const st=document.createElement('style');st.textContent=`#queue{position:fixed;left:max(10px,var(--sal,0px));bottom:calc(max(10px,var(--sab,0px)) + 58px);display:flex;flex-direction:column-reverse;gap:4px;z-index:30;pointer-events:none;width:206px;box-sizing:border-box;padding:6px;border-radius:18px;
 background:linear-gradient(180deg,rgba(20,25,37,.9),rgba(9,12,19,.93));border:1px solid rgba(242,201,76,.42);box-shadow:0 12px 32px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.08);}
#queue:empty{display:none}
#queue .q{pointer-events:auto;position:relative;display:flex;align-items:center;gap:9px;min-height:40px;padding:3px 30px 3px 4px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07);color:#dfe6ef;font:600 12.5px/1.2 system-ui,sans-serif;cursor:pointer;animation:qin .2s ease-out}
#queue .q i{flex:none;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:19px;background:rgba(0,0,0,.35)}
#queue .q span{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
#queue .q.run{min-height:52px;color:#fff;font-weight:800;background:linear-gradient(90deg,rgba(242,201,76,.26),rgba(242,201,76,.07));border-color:#f2c94c}#queue .q.run i{width:44px;height:44px;font-size:25px;border-radius:12px;box-shadow:0 0 0 1.5px #f2c94c}
#queue .q small{display:block;font:700 9.5px/1 system-ui;letter-spacing:.08em;color:#f2c94c;margin-bottom:3px}
#queue .q.stopping{opacity:.45}
#queue .q::after{content:'✕';position:absolute;right:8px;top:50%;margin-top:-9px;width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font:700 10px/18px system-ui;text-align:center}
@media (hover:hover){#queue .q:hover::after{background:#c0392b}}
@keyframes qin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (max-height:500px){#queue{width:182px}#queue .q{min-height:34px}#queue .q i{width:28px;height:28px;font-size:16px}#queue .q.run{min-height:44px}#queue .q.run i{width:36px;height:36px;font-size:20px}}`;document.head.appendChild(st);}
function drawQueue(){const L=doer.list(),room=innerHeight<500?3:6;qEl.textContent='';L.forEach((j,n)=>{if(n>room)return;const b=document.createElement('div');b.className='q'+(j.running?' run':'')+(j.stopping?' stopping':'');b.title=j.label+' — tap to cancel';
    const ic=document.createElement('i'),tx=document.createElement('span');ic.textContent=j.icon||'•';tx.textContent=j.running&&j.key==='tv'&&doer.cur&&doer.cur.watching?(()=>{const c=tvs.channelOf(doer.cur.watching);return c==='game'?'Video games':'TV: '+((CHANNELS.find(q=>q.id===c)||{}).name||'');})():j.label;
    if(j.running){const sm=document.createElement('small');sm.textContent=j.stopping?'STOPPING':'NOW';tx.prepend(sm);}if(n===room&&L.length>room+1){tx.textContent=`${L.length-room} more lined up`;ic.textContent='…';}
    b.append(ic,tx);b.addEventListener('pointerdown',e=>{e.stopPropagation();doer.cancel(j.id);});qEl.appendChild(b);});}
// the couch that faces a TV, and its free seat
function couchSpots(){return interactables().filter(i=>i.k==='use'&&(i.use==='nap'||i.use==='relax'));}
function seatFor(tv,who=life.s.player){const fl=tv.floor??tv.fl??0,sp=(P.mode==='home'?interactables(fl).filter(i=>i.k==='use'&&(i.use==='nap'||i.use==='relax')):couchSpots()).map(s=>({...s,floor:s.floor??s.fl??0}));return seatForTv({x:tv.x,z:tv.z,floor:fl},sp,st=>hl.seatTaken(st,who));}
// Watch TV / play games: to the TV's couch, sit, remote, on, watch until stopped or something else is lined up
function tvJob(it,ch){const game=ch==='game',info=game?GAME:CHANNELS.find(c=>c.id===ch)||CHANNELS[0];
  return{key:'tv',label:game?'Video games':'TV: '+info.name,icon:game?'🎮':'📺',endless:true,tv:it,
    run:function*(J,a){const p=seatFor(it,a.id),chOf=()=>game?'game':info.id,done=()=>J.more||J.stopping||J.limit&&J.t>J.limit;
      if(p){const st=p.seat;hl.keepSeat(a.id,st);yield {walk:st.front,floor:it.floor??it.fl};yield {face:[it.x,it.z]};
        try{yield {sit:{x:st.x,z:st.z,yaw:st.yaw,front:st.front,game}};
          if(!tvs.isOn(it)){yield {wait:.6};if(!tvs.isOn(it))tvs.turnOn(it,chOf(),spotFloorY(it));}else if(a.me()&&!J.auto)tvs.setChannel(it,chOf());
          J.watching=it;yield {say:a.name()+(game?': playing video games.':': watching '+info.name+'.')};
          yield {fill:game?{fun:55,energy:-4}:{fun:40,energy:3}};yield {until:done};}
        finally{J.watching=null;hl.keepSeat(a.id,null);yield {fill:null};if(!hl.watching(it,a.id))tvs.turnOff(it);yield {stand:true};a.moodlet(game?'gamed':'tv');life.save();}}
      else{// no couch faces this TV: he stands and watches from where you watch it
        yield {walk:it.go,floor:it.floor??it.fl};yield {face:[it.x,it.z]};try{if(!tvs.isOn(it))tvs.turnOn(it,chOf(),spotFloorY(it));else if(a.me()&&!J.auto)tvs.setChannel(it,chOf());J.watching=it;yield {fill:{fun:30}};yield {until:done};}finally{J.watching=null;yield {fill:null};if(!hl.watching(it,a.id))tvs.turnOff(it);}}}};}
// the couch: sit (relax) or nap, until stopped
function couchJob(it,key){const nap=key==='nap';return{key:'couch',label:nap?'Nap on the couch':'Sitting on the couch',icon:nap?'😴':'🛋',endless:true,
  run:function*(J,a){const st=freeSeat(it,s=>hl.seatTaken(s,a.id)),done=()=>J.more||J.stopping||J.limit&&J.t>J.limit;if(!st){yield {say:'Every seat there is taken.'};return;}
    hl.keepSeat(a.id,st);yield {walk:st.front,floor:it.floor??it.fl};yield {face:[st.x+Math.sin(st.yaw),st.z+Math.cos(st.yaw)]};
    try{if(nap){const b=it.box,len=Math.abs(b[3]-b[0])>Math.abs(b[5]-b[2]);yield {lie:{x:(b[0]+b[3])/2,z:(b[2]+b[5])/2,yaw:len?Math.PI/2:0,lift:.42,front:st.front}};yield {fill:{energy:35}};
        yield {until:()=>done()||hl.needs(a.id).energy>=99};}
      else{yield {sit:{x:st.x,z:st.z,yaw:st.yaw,front:st.front}};yield {fill:{energy:10,fun:10}};yield {until:done};}}
    finally{hl.keepSeat(a.id,null);yield {fill:null};yield {stand:true};a.moodlet(nap?'napped':'relaxed');life.save();}}};}
// anything else (toilet, shower, sink, fridge, stove, bed…): walks there and does it as before, queued
function fixtureJob(it,key){const u=USES[key]||{};return{key,label:u.verb||u.name||key,icon:(u.menu||'').match(/^\p{Extended_Pictographic}/u)?.[0]||'✋',
  // the walk and the use are one step: he starts it the moment he arrives (no idle frame between)
  run:function*(J,a){if(!a.me()||J.auto){yield* hl.use(J,a,it,key);return;}   // somebody else, or on their own: at its own pace, the clock doesn't jump
    if(hl.taken(it,a.id)){yield {say:'Somebody is using the '+(it.name||'it').toLowerCase()+'. Waiting for it.'};yield {until:()=>!hl.taken(it,a.id),max:180};}
    if(offFloor(it.fl??it.floor)){yield {go:d=>goFloor(it.fl??it.floor,d)};}
    yield {go:d=>{const use=()=>{useFixture(it,key,()=>{d();doer.tick(0,0);});if(!busy){d();}};
      if(it.k==='use'){const pa=routeTo(navFor(),P.x,P.z,it);if(!pa){status("Can't find a way to the "+(it.name||'it').toLowerCase()+' from here.');return false;}P.path=pa;P.arrived=false;P.onArrive=use;showRing(it.go[0],it.go[1]);return true;}
      return walkTo(it.go[0],it.go[1],use)||(status("Can't find a way there from here."),false);},max:900};}};}
function queueUse(it,key){const u=USES[key]||{};if(u.web)return useFixture(it,key);
  const job=(key==='tv'||key==='tvnews'||key==='tvgames')?tvJob(it,key==='tvgames'?'game':key==='tvnews'?'news':'news'):(key==='relax'||key==='nap')&&it.box?couchJob(it,key):fixtureJob(it,key);
  doer.push(job);}
// the TV's own menu: what's on, channels, games, off; while he's watching it, changing channel happens at once (not queued)
function tvMenu(it,px,py){const on=tvs.isOn(it),cur=doer.cur&&doer.cur.watching===it,items=[];
  const chans=CHANNELS.map(c=>({key:'ch:'+c.id,label:c.menu}));
  if(cur){items.push({key:'chg',label:'📡 Change channel',items:chans});items.push({key:'stop',label:'⏹ Stop watching'});if(doer.cur.key==='tv'&&tvs.channelOf(it)!=='game')items.push({key:'game',label:'🎮 Play video games'});}
  else{items.push({key:'watch',label:'📺 Watch TV',items:chans});items.push({key:'game',label:'🎮 Play video games'});if(on)items.push({key:'off',label:'⏻ Turn off'});}
  const sp=screenOf(it.x,(it.box?Math.max(it.box[1],it.box[4])*.6:1.2)+itemFloor(it),it.z);pie.onClose=null;
  pie.show({x:sp.x,y:sp.y,title:on?'TV · '+((CHANNELS.find(c=>c.id===tvs.channelOf(it))||GAME).name):'TV',items},op=>{
    if(op.key.startsWith('ch:')){const ch=op.key.slice(3);if(cur){tvs.setChannel(it,ch);drawQueue();status('Channel: '+CHANNELS.find(c=>c.id===ch).name,1800);}else doer.push(tvJob(it,ch));return;}
    if(op.key==='stop')return doer.cancel(doer.cur.id);
    if(op.key==='off'){if(!walkTo(it.go[0],it.go[1],()=>{P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1.1);later(()=>tvs.turnOff(it),600);}))tvs.turnOff(it);return;}
    if(op.key==='game')return doer.push(tvJob(it,'game'));});}
function goUse(it,key){if(USES[key]&&(key==='tv'||key==='tvnews'||key==='tvgames'||key==='relax'||key==='nap'||!USES[key].web))return queueUse(it,key);if(offFloor(it.fl??it.floor))return goFloor(it.fl??it.floor,()=>goUse(it,key));if(it.k==='use')return walkToFixture(it,key);if(!walkTo(it.go[0],it.go[1],()=>useFixture(it,key)))return status("Can't find a way there from here.");status('Heading to the '+(it.k==='pc'?'computer':it.k)+'…');}
function screenOf(x,y,z){camera.updateMatrixWorld();const v=new THREE.Vector3(x,y,z).project(camera),r=canvas.getBoundingClientRect();return{x:(v.x+1)/2*r.width+r.left,y:(1-v.y)/2*r.height+r.top};}
// the walk there goes through the room's doorway even where the area's walking grid is too coarse to show it (pick.js routeTo)
function walkToFixture(s,key=s.use){const pa=routeTo(navFor(),P.x,P.z,s);if(!pa){status("Can't find a way to the "+s.name.toLowerCase()+' from here.');return false;}
  if(selected)deselect();P.path=pa;P.arrived=false;P.onArrive=()=>useFixture(s,key);showRing(s.go[0],s.go[1]);status('Heading to the '+s.name.toLowerCase()+'…');return true;}
function act(k,it){if(k==='yard')return theft.yardMenu(it);if(k==='find'){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);return finds.take(it);}if(k==='sale')return agent.menu(it);if(k==='exit'&&it.to==='savage')return toSavage();if(k==='lakeboat'||k==='lakefish'||k==='lakefire')return laker().menu(it);if(k==='fort')return forter().menu(it);if(k==='beach')return beacher().menu(it);if(k==='latfolk')return folker().hello(it);if(k==='golf')return golfMenu(it);if(k==='tennis')return tennisMenu(it);if(k==='nb')return it.owned&&it.H.mine?goInOwn(it):visitNeighbor(it);if(k==='venue')return enterVenue(it.id);if(k==='apt'){P.yaw=Math.PI;playAct(player,'use',1.3);return doorIn(it.id,()=>enterHome(it.id));}if(k==='knock'){const d=DOORS.find(q=>q.id===it.id);if(!knock.state(d.id).knocking){knock.face(d);knock.h.open(d);}return;}if(k==='use')return useFixture(it);if(k==='bed'||k==='pc'){it=it||interactables().filter(i=>i.k===k).sort((a,b)=>Math.hypot(a.x-P.x,a.z-P.z)-Math.hypot(b.x-P.x,b.z-P.z))[0];return it?fixtureMenu(it):null;}if(k==='exit'){const A=AREAS[it.to];miniMap.set({x:A.entry.x,z:A.entry.z,name:A.name});status(A.name+' is that way: it\'s marked on your map. Walk, or take your car.',3600);return true;}if(k==='studio')return openPlace('studio');if(k==='pc'){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1.4);return ui.openBrowser('Computer');}if(k==='dion')return doorIn('dion',()=>enterHome('dion'));if(k==='steph')return doorIn('mansion',()=>enterHome('mansion',it&&it.back?stephSpot(0,-10.4):null));if(k==='keep')return castleDoor();if(k==='wayne')return wayneDoor(it);if(k==='sally')return sallyDoor();if(k==='jackie')return doorIn('jackie',()=>enterHome('jackie',it&&it.back?[JACKIE.x+1,JACKIE.z+6.6,0]:null));if(k==='dionold')return status("Nobody home: Dion moved the family up to Empire Hills. This one is empty.",4200);
  // doors, the elevator button, the clock: he turns to it and reaches for it as it opens (contact.js puts the hand on it)
  if(['clock','caveup','tower','elev','house','pent','hdoor','dion','steph','jackie','keep','wayne','garage','gelev','gdoor'].includes(k)&&player&&it){const ix=it.x!=null?it.x:(it.go||[])[0],iz=it.z!=null?it.z:(it.go||[])[1];
    if(ix!=null){P.yaw=Math.atan2(ix-P.x,iz-P.z);playAct(player,'use',1.3);}}
  if(k==='clock')enterCave();else if(k==='caveup')leaveUnder();
  else if(k==='tower'){rideUp();}else if(k==='elev'){rideDown();}else if(k==='house'||k==='pent'){doorIn('tarell',()=>enterHome());}else if(k==='hdoor'){leaveMenu();}else if(k==='garage'){doorIn('tarell',()=>enterHome('garage',[GARAGE.ox+12.4,GARAGE.oz+.4]));}else if(k==='gelev'){status('Elevator going up…',1600);enterHome('tarell');}else if(k==='gdoor'||k==='gcar'){garageMenu();}else if(k==='stairs'){climb(it);}
  else if(k==='bed'){status(sky.real?'Sleeping…':'Sleeping… until 7:00 AM');fadeTo(1,500);later(()=>{if(!sky.real)sky.set(7,true);{const dr=play&&play.sim&&play.sim.more&&play.sim.more.slept();if(dr)later(()=>toast(dr,5200),2600);}life.lastHour=null;life.fill({energy:100,hunger:-25,bladder:-45,hygiene:-15},'rested');life.save();fadeTo(0,700);status('Good morning, '+life.who.name+'.'+(sky.real?'':' It is 7:00 AM.'));},700);}
  else if(k==='board'){boardFocus=4.5;status('Live job board — every desk, how far along');}}
// A place that is a part of Empire OS (owner, 2026-12-13): inside the app it opens that screen; in a plain browser there's no app.
// people who are a door into a part of the app: Stephanie in her lab = the Laboratory (owner, 2026-12-13: "the lab is going to be stephanie lab for now")
const APP_OF={stephanie_lab:'lab'};
function openPlace(key){const r=ROUTES[key];if(!r)return;if(!himNow()){status(r.name+' is Mr. Burrus\'s. Nobody is in right now.',2600);return;}if(openRoute(r.route,r.params))status('Opening '+r.what+'…',1800);else status(r.name+' opens '+r.what+' — that works inside the Empire OS app.',4200);}
let boardFocus=0;var hb=null;
function handleTap(px,py){if(cam.out){status('◎ brings the camera back to him.',1800);return;}if(hb&&hb.on)return hb.tap(px,py);if(fights())return;if(busy||socialBusy||(play&&play.car.driving)||(tennis&&tennis.on))return;if(pie.open){pie.close();return;}closeDialogue(false);if(swim.on)return swimTap(px,py);if(lake&&lake.on){const h=planeHit(px,py,-1.2);if(h&&lake.tap(h.x,h.z)){ring.position.set(h.x,-1.14,h.z);ring.material.opacity=1;ring.scale.setScalar(1);}return;}if(fort&&fort.on)return;if(beach&&beach.on)return;if(doomP&&doomP.on)return doomP.tap(px,py);if(hoops&&hoops.on&&hoops.bar)return;if(golf&&golf.on&&(golf.bar||golf.sw||golf.fly))return;
  if(build&&build.tap(px,py))return;
  const pid=pickPersona(px,py);if(pid){selectPersona(pid);return;}
  const act0=pickActor(px,py);if(act0){talkToActor(act0);return;}
  if(P.mode===walkers.mode){const hw=planeHit(px,py,floorY()+.95),w=hw&&walkers.pick(hw);if(w){walkers.hold(w,40);talkToActor(w);return;}}
  // The tap's ray against a box around each whole thing (pick.js): the top of the bed, any face of a fixture, the upper half of
  // a door all count; and against each person walking about (residents, the crowd, the laptop walkers, the other playable
  // character). Whichever is in front wins. The screen-distance match below is only the fallback for things with no box.
  {const ray=rayAt(px,py),A={},B={};const who=pickWalker(ray,A),it=pickByRay(ray,rayItems(),itemFloor,Infinity,B);
    if(who&&personWins(A,B,!['me','car','spot','scar'].includes(who.k))){if(who.k!=='me'&&offFloor(viewFl())){goFloor(viewFl());return;}if(who.k==='butler')return butlerPie(who.p);if(who.k==='pup')return pupPie(who.p);if(who.k==='pet')return petPie(who.p);if(who.k==='guest')return guestPie(who.p);if(who.k==='fest')return festPie(who.p);if(who.k==='stad')return stadGo(who.p);if(who.k==='car'||who.k==='spot'){play.tap(who);return;}if(who.k==='scar'){theft.tap(who.p);return;}if(who.k==='me')selfPie(px,py);else if(who.k==='npc')talkToNpc(who.p);else if(who.k==='char')talkToChar(who.p);else if(who.k==='sim')talkToSim(who.p);else talkToActor(who.p);return;}if(it){hitThing(it,px,py);return;}}
  // A door, elevator or sign is matched where it shows on screen, not only where the tap lands on the floor: a tap on the
  // upper part of a door hit the ground behind it and missed, so it took a few tries.
  {const r=canvas.getBoundingClientRect(),v=new THREE.Vector3();let best=null,bd=1e9;
    for(const it of interactables(viewFl())){if(it.box)continue;v.set(it.x,floorY()+1.3,it.z).project(camera);if(v.z>1)continue;
      const sx=(v.x+1)/2*r.width+r.left,sy=(1-v.y)/2*r.height+r.top,d=Math.hypot(sx-px,sy-py),
        reach=Math.max(24,Math.min(44,it.r*450/Math.max(6,cam.dist)));if(d<reach&&d<bd){bd=d;best=it;}}
    if(best){hitThing(best,px,py);return;}}
  const h=planeHit(px,py,floorY()+.05);if(!h){return;}
  {const oc=pickOther(h);if(oc){talkToChar(oc);return;}}
  if(P.mode==='city'){const n=crowd.nearest(h.x,h.z+.0,1.9);if(n){talkToNpc(n);return;}}
  // (a thing with its own hit box is matched by the ray only; these looser matches are for the ones without, and tighter than they were)
  for(const it of interactables()){if(!it.box&&!offFloor(viewFl())&&Math.hypot(h.x-it.x,h.z-it.z)<it.r*.6){hitThing(it,px,py);return;}}
  for(const it of interactables(viewFl()))if(DOOR_KS.has(it.k)&&it.go&&Math.hypot(h.x-it.go[0],h.z-it.go[1])<1.8){hitThing(it,px,py);return;}
  if(P.mode==='city'){const s0=swim.siteAt(h.x,h.z)&&swim.siteAt(...(q=>[q.x,q.z])(planeHit(px,py,(swim.siteAt(h.x,h.z)||{}).water||0)||h));if(s0){const w=planeHit(px,py,s0.water);showRing(w.x,w.z);ring.position.y=s0.water+.05;if(swim.go(w.x,w.z)){status('Heading for the water…');return;}}}
  if(selected){deselect();}
  if(offFloor(viewFl())){const fv=viewFl(),nn=home.floors[fv].nav.nearest(h.x,h.z,60);if(nn)showRing(nn[0],nn[1]);goFloor(fv,()=>walkTo(h.x,h.z));return;}
  // something is going on (watching TV, a queue): "go here" joins the queue, and whatever is open-ended wraps up first (The Sims)
  if(doer.busy){const nn=navFor().nearest(h.x,h.z,60);if(nn){showRing(nn[0],nn[1]);doer.push({key:'walk',label:'Go here',icon:'👣',run:function*(){yield {walk:nn};}});}return;}
  if(walkTo(h.x,h.z)){const nn=navFor().nearest(h.x,h.z,60);if(nn)showRing(nn[0],nn[1]);}}
// People walking about, by the ray through their whole body (pick.js): the photo residents (who were never looked for),
// the instanced street crowd and the laptop walkers. The nearest along the ray wins, so whoever is in front gets the tap.
function pickWalker(ray,res){const L=[],c=camera.position,near=(x,z)=>(x-c.x)**2+(z-c.z)**2<8100;
  if(P.mode==='city'){for(const n of crowd.list)if(near(n.x,n.z)&&areaAt(n.x,n.z)===area)L.push({k:'npc',p:n,x:n.x,z:n.z,y:groundY(n.x,n.z),r:.4,h:1.85});
    for(const n of folk('city'))if(near(n.x,n.z))L.push({k:'npc',p:n,x:n.x,z:n.z,y:n.y,r:.4,h:1.85});
    if(residents)for(const r of residents.list)if(r.fig&&r.fig.visible&&r.y!=null&&near(r.x,r.z))L.push({k:'actor',p:r,x:r.x,z:r.z,y:r.y,r:.5,h:2});}
  if(P.mode==='home')for(const n of folk('home',viewY()))L.push({k:'npc',p:n,x:n.x,z:n.z,y:n.y,r:.38,h:n.sit?1.4:1.85});
  if(P.mode===walkers.mode)for(const w of walkers.list)if(P.mode!=='city'||areaAt(w.x,w.z)===area)L.push({k:'actor',p:w,x:w.x,z:w.z,y:walkers.y,r:.5,h:2});
  if(play)for(const f of play.pickables())L.push(f);if(theft&&play)L.push(...theft.pickables());for(const b of bots.values()){const q=b.pickable();if(q)L.push(q);}{const q=pup&&pup.pickable();if(q)L.push(q);}if(petW)L.push(...petW.pickables());if(partyW)L.push(...partyW.pickables());if(festW)L.push(...festW.pickables());if(matchP)L.push(...matchP.pickables());if(P.mode==='home'&&P.home==='nb')L.push(...neighbors.pickables());
  for(const id of others()){const f=figs[id],pos=posFor(id);if(f&&f.visible&&(pos.mode||'city')===P.mode)L.push({k:'char',p:id,x:pos.x,z:pos.z,y:yFor(P.mode,pos.x,pos.z),r:.5,h:2});}
  if(!P.moving&&!P.act&&!busy&&player.visible)L.push({k:'me',p:P,x:P.x,z:P.z,y:baseY(),r:.3,h:1.9});
  if(simPeople)for(const e of simPeople.list.values())if(e.fig.visible&&near(e.fig.position.x,e.fig.position.z)){const h=(e.spec.body.height||1);L.push({k:'sim',p:e.spec.id,x:e.fig.position.x,z:e.fig.position.z,y:e.fig.position.y,r:.5*(e.spec.body.build||1)*h,h:2*h});}
  return pickPeople(ray,L,undefined,res);}
const DOOR_KS=new Set(['pent','garage','house','dion','steph','jackie','apt','keep','wayne','tower','studio','gelev','gdoor','hdoor','elev']);
function hitThing(it,px,py){if(it.k==='stairs'&&offFloor(it.fl))return goFloor(it.fl);   // the flight seen from the other floor: take it
  if(it.k!=='use'&&it.k!=='bed'&&it.k!=='pc'&&offFloor(it.fl))return goFloor(it.fl,()=>hitThing(it,px,py));
  if(it.k==='cake')return cakeMenu(it,px,py);if(it.k==='dish'||it.k==='dirty')return dishTap(it);if(it.k==='use'||it.k==='bed'||it.k==='pc')return fixtureMenu(it);{if(!walkTo(it.go[0],it.go[1],()=>act(it.k,it)))return status("Can't find a way there from here.");status(it.k==='exit'?'Heading to '+AREAS[it.to].name+'…':it.k==='use'?'Heading to the '+it.name.toLowerCase()+'…':it.k==='dion'?"Heading to Dion's house…":it.k==='keep'?'To the doors of the castle…':it.k==='apt'?'To '+APTS[it.id].name+'…':it.k==='jackie'?"Heading to Jackie's house…":it.k==='steph'?"Heading to S.T.E.P.H.A.N.I.E.'s house…":it.k==='tower'?'Heading to the elevator…':it.k==='studio'?'Heading into The Studio…':it.k==='pc'?'To the computer…':it.k==='house'?'Heading home…':it.k==='knock'||it.k==='nb'?'To '+it.name+'…':it.k==='elev'?'Heading to the elevator…':it.k==='clock'?'To the grandfather clock…':'');}}
// people outside the office: Batman, Abraham, Doom, Stephanie's household, the lab crew
function pickActor(px,py){const h=planeHit(px,py,floorY()+.95);if(!h)return null;let best=null,bd=1.4;for(const a of places.actors){if(a.mode!==P.mode||!a.group.visible||!a.fig.visible||a.home&&(a.home!==P.home||a.floor!==home.viewFloor)||(a.mode==='city'&&areaAt(a.x,a.z)!==area))continue;const d=Math.hypot(a.x-h.x,a.z-h.z);if(d<bd){bd=d;best=a;}}return best;}
// residents, laptop walkers and the people at places: their own figure, position and heading
function actorBody(a){return{fig:a.resident?a.fig:a.fig,x:()=>a.x,z:()=>a.z,y:()=>a.y!=null?a.y:yFor(P.mode,a.x,a.z),face:y=>{a.yaw=y;},hold:s=>{if(a.resident)residents.hold(a,s);else if(a.speed)walkers.hold(a,s);}};}
function talkToActor(a){if(cast&&cast.hidden.some(q=>q.f===a.fig))return;if(a.home&&offFloor(a.floor))return goFloor(a.floor,()=>talkToActor(a));closeDialogue();holdFor(a,a.resident?residentKeeper(residents,a):a.speed?walkerKeeper(walkers,a):actorKeeper(a));const go=()=>a.id==='doom'&&a.home&&life.s.player!=='doom'?doomer().audience():actorMenu(a);holdArrive=go;status('Walking over to '+a.name+'…');if(!walkTo(a.x,a.z,go,1.9))talkHold.end(a);}
function actorMenu(a){if(a.menu)return caveMenu(a);if(a.kid)return kidMenu(a);{P.yaw=Math.atan2(a.x-P.x,a.z-P.z);meetActor(a);const real=chatOk(a.persona||a.id),L=real?a.lines:linesFor(a.lines);const app=real||himNow()?a.app||APP_OF[a.id]:null;const pid=a.persona||a.id;{const d={who:a.role?`${a.name} — ${a.role}`:a.name,text:L.hi,options:[...(real?[{label:'🗣 Speak',k:'speak'},...talkOpts(pid)]:[]),...(app?[{label:ROUTES[app].label||'Open '+ROUTES[app].what,k:'app:'+app}]:[]),...(pid==='batman'&&life.s.player!=='batman'?[{label:'🥊 Spar with him',k:'batspar'}]:[]),...(suitUp?suitUp.opt(a.fig):[]),{label:'💬 Social…',k:'social'},...(real?[]:[{label:'What is going on here?',text:L.a},{label:'Anything for me?',text:L.b}]),{label:'Goodbye',end:true}]};openDialogue(d,withSocial({id:a.id,name:a.name,real,persona:a.persona||a.id,ent:a,kind:a.resident?'resident':a.speed?'walker':'actor',body:actorBody(a)},op=>{{const t=suitTalk(a,op);if(t)return t;}if(op.k==='batspar')return batSparMenu();if(op.k&&op.k.startsWith('bs:')){closeDialogue(false);later(()=>toBatSpar(op.k.slice(3)),60);return{text:'',opts:[]};}if(op.k==='speak'){later(()=>{closeDialogue('speak');speakWith(pid,{x:()=>a.x,z:()=>a.z,y:(a.y||0)+2.1,keep:a.speed?()=>walkers.hold(a,3):null});},10);return{text:'',opts:[]};}if(op.k&&op.k.startsWith('app:')){openPlace(op.k.slice(4));return{text:L.go||'Opening it for you, sir.'};}return{text:op.text};},d));}}}
// going through a door or into a lift, behind the fade: his hand goes out to it as he goes (nobody just stands there and is gone)
function doorHand(){if(player&&!P.act&&!P.climb&&!(P.downT>0)&&!drive.driving)playAct(player,'use',1.1);}
function swapTo(mode,x,z,msg,yaw=0){if(busy)return;busy=true;doorHand();closeDialogue();if(selected)deselect();status(msg,2600);fadeTo(1,500);later(()=>{setMode(mode);const nav=navFor(),nn=nav&&nav.nearest(x,z,30)||[x,z];P.x=nn[0];P.z=nn[1];P.yaw=yaw;P.path=null;snapCam();hint();fadeTo(0,650);busy=false;},650);}
function enterCave(){const c=places.places.cave;swapTo('cave',c.spawn.x,c.spawn.z,'Behind the grandfather clock… down to the Batcave.');}
function enterLab(){if(himNow())holoTable.refresh();enterHome('lab');}
function leaveUnder(){const s=homes.wayne.at('clock');status('Back up behind the clock.',2600);enterHome('wayne',[s.x,s.z,s.floor]);later(()=>{P.yaw=s.yaw;},700);}
// Every place he can go to (the Places menu, the phone, signs, the Home and Tower buttons): where he appears and facing which way.
// The same area = a quick fade; another area = the loading screen (goArea), never a walk.
const atVenue=(id,label)=>{const v=venue(id),[x,z]=venueAt(v,...v.go);return {mode:'city',x,z,yaw:v.yaw+Math.PI,label};};
const TRAVEL={
  city:{mode:'city',...AREAS.city.entry,label:'Empire City'},
  tower:{mode:'city',x:25,z:-8.6,yaw:Math.PI,label:'Empire Tower'},
  studio:{mode:'city',x:-25,z:-6.4,yaw:Math.PI,label:'The Studio'},
  police:atVenue('police','Police precinct'),hospital:atVenue('hospital','Empire General Hospital'),motorcars:atVenue('motorcars','Empire Motorcars'),crown:atVenue('crown','The Velvet Crown'),glow:atVenue('glow','Afterglow'),label:atVenue('label','Lyman Records'),westgatecars:atVenue('westgatecars','Westgate Motors'),arms:atVenue('arms','Empire Arms'),elementary:atVenue('elementary','Riverside Elementary'),high:atVenue('high','Empire High School'),
  midtown:{mode:'city',...AREAS.midtown.entry,label:'Midtown'},
  airport:{...atVenue('airport','Empire International')},mall:atVenue('mall','Westgate Mall'),westgate:{mode:'city',...AREAS.westgate.entry,label:'Westgate'},university:{mode:'city',...AREAS.university.entry,label:'Empire University'},library:atVenue('library','University Library'),science:atVenue('science','Science Hall'),founders:atVenue('founders','Founders Hall'),hallA:atVenue('hallA','Northstar Hall'),hallB:atVenue('hallB','Oakhurst Hall'),
  ...Object.fromEntries(MODSHOPS.map(s=>{const [x,z]=modSpot(s,1.6,11.4);return [s.id,{mode:'city',x,z,yaw:s.yaw+Math.PI,label:s.name}];})),
  trail:{mode:'city',...AREAS.trail.entry,label:'Backbone Ridge'},trailtop:{mode:'city',x:-1216,z:-230,yaw:2.4,label:'The Overlook'},port:{mode:'city',...AREAS.port.entry,label:'The port'},lakeside:{mode:'city',...AREAS.lakeside.entry,label:'Lakeside'},fort:{mode:'city',...AREAS.fort.entry,label:'Fort Empire'},beach:{mode:'city',...AREAS.beach.entry,label:'Empire Beach'},boardwalk:{mode:'city',x:330,z:1575,yaw:0,label:'The boardwalk'},pier:{mode:'city',x:440,z:1686,yaw:0,label:'Empire Pier, the Ferris wheel'},surf:{mode:'city',x:212,z:1604,yaw:0,label:'Empire Beach, the surf'},fortcourse:{mode:'city',x:1179,z:-1130,yaw:Math.PI/2,label:'Fort Empire, the obstacle course'},fortrange:{mode:'city',x:1346,z:-1138,yaw:Math.PI/2,label:'Fort Empire, the range'},boathouse:{mode:'city',x:-727.3,z:542.6,yaw:0,label:'The Boathouse'},lakebeach:{mode:'city',x:-651.5,z:549,yaw:.5,label:'Lake Serene beach'},works:atVenue('works','Empire Works'),ware7:atVenue('ware7','Warehouse 7'),dockhall:atVenue('dockhall',"Dockworkers' Hall"),anchor:atVenue('anchor','The Anchor'),terminal:{mode:'city',x:982,z:303,yaw:0,label:'Container terminal'},
  stadium:{mode:'city',...AREAS.stadium.entry,label:'Empire Stadium'},stseats:{mode:'city',x:-634,z:58.6,yaw:Math.PI,label:'The stands, by the field'},stamphi:{mode:'city',x:-722,z:-78,yaw:Math.PI,label:'The amphitheatre'},stlot:{mode:'city',x:-748,z:20,yaw:-Math.PI/2,label:'The stadium lot'},
  press:{mode:'city',...AREAS.press.entry,label:'Press Row'},prgallery:{mode:'city',x:-204,z:-312,yaw:0,label:'The Dock Gallery'},prmuseum:atVenue('museum','Empire City Museum'),prhall:{mode:'city',x:-146.4,z:-288.4,yaw:Math.PI,label:'Freight Hall'},prkaraoke:atVenue('karaoke','The Night Shift'),...BATHS_OPEN?{prspa:atVenue('spa','The Ice House')}:{},prbrew:{mode:'city',x:-254,z:-311.8,yaw:0,label:'Last Press Brewing Co.'},
  alder:{mode:'city',...AREAS.alder.entry,label:'Alder Heights'},ahtheatre:{mode:'city',x:341.6,z:138,yaw:-Math.PI/2,label:'The Alder Theatre'},ahlibrary:{mode:'city',x:341.2,z:182.6,yaw:-Math.PI/2,label:'Alder Heights Library'},ahhardware:{mode:'city',x:358.6,z:187.6,yaw:Math.PI/2,label:'Alder Hardware'},
  courts:{mode:'city',...AREAS.courts.entry,label:'Linwood Courts'},hccenter:{mode:'city',x:458.4,z:-90.6,yaw:Math.PI,label:'Linwood Community Center'},hcplaza:{mode:'city',x:548.4,z:-3,yaw:Math.PI/2,label:'Linwood Plaza, the shops'},
  eastside:{mode:'city',...AREAS.eastside.entry,label:'Eastside'},esavenue:{mode:'city',x:360,z:-258.8,yaw:Math.PI,label:'Eastside Avenue, the shops'},eschurch:{mode:'city',x:337.4,z:-320.6,yaw:Math.PI,label:'Greater Hope Baptist Church'},escourt:{mode:'city',x:458,z:-181.4,yaw:0,label:'Eastside Rec, the ball court'},
  suburbs:{mode:'city',...AREAS.suburbs.entry,label:'The Suburbs'},
  home:{mode:'city',x:PENT.door[0],z:PENT.door[1]+2.4,yaw:0,label:'Your penthouse'},
  dion:{mode:'city',x:DION_DOOR.go[0]-1,z:DION_DOOR.go[1],yaw:DION_DOOR.yaw+Math.PI,label:"Dion's house"},
  park:{mode:'city',x:-57,z:110,yaw:0,label:'The park'},
  empirewood:{mode:'city',...AREAS.empirewood.entry,label:'Empire Hills'},
  wayne:{mode:'city',x:2260,z:-148,yaw:Math.PI,label:'Wayne Manor'},   // above Gotham (places_a.js WAYNE_SHIFT)
  mansion:{mode:'city',x:STEPH_DOOR.go[0],z:STEPH_DOOR.go[1]-2,yaw:STEPH_DOOR.yaw+Math.PI,label:"S.T.E.P.H.A.N.I.E.'s house"},
  club:{mode:'city',x:-1056.4,z:-603.4,yaw:0,label:'Empire Hills Country Club'},
  ...Object.fromEntries(APT_IDS.map(id=>[id,{mode:'city',...apts.out(id),label:APTS[id].title}])),
  jackie:{mode:'city',x:JACKIE_DOOR.go[0],z:JACKIE_DOOR.go[1]-3,yaw:JACKIE_DOOR.yaw+Math.PI,label:"Jackie's house"},
  cave:{mode:'cave',label:'The Batcave'},lab:{mode:'home',home:'lab',label:'The lab'},
  chapel:{mode:'city',...AREAS.chapel.entry,label:"Abraham's chapel"},
  savage:{mode:'city',...AREAS.savage.entry,label:AREAS.savage.name},
  gothcity:{mode:'city',...AREAS.gothcity.entry,label:'Gotham'},fairground:{mode:'city',x:1972,z:782,yaw:0,label:'Jolly Pier'},blackmere:{mode:'city',x:1722,z:480,yaw:-Math.PI/2,label:'Blackmere Asylum'},docks:{mode:'city',x:1800,z:600,yaw:-Math.PI/2,label:'Gotham docks'},latveria:{mode:'city',...AREAS.latveria.entry,label:'Latveria'},marches:{mode:'city',...AREAS.marches.entry,label:'The Marches'},keep:{mode:'city',x:KEEP_DOOR.go[0],z:KEEP_DOOR.go[1]+3,yaw:Math.PI,label:"Doom's castle"},
};
function target(id){if(id==='lab'&&himNow())holoTable.refresh();const t=TRAVEL[id];if(!t)return null;if(t.mode==='home'){const s=homes[t.home].spawn;return {...t,x:s.x,z:s.z,yaw:s.yaw||0};}if(t.mode==='cave'){const sp=places.places.cave.spawn;return {...t,x:sp.x,z:sp.z,yaw:0};}return t;}
function travel(id){if(id==='marches'){toMarches();return true;}if(id==='savage'){toSavage();return true;}{const Q=fights();if(Q){if(Q.F&&Q.F.alive(1).some(f=>f.ai.st!=='idle'&&Q.F.dist(f,Q.me)<20)){status('Not in the middle of a fight.',1800);return false;}Q.end();}}const t=target(id);if(!t||busy)return false;if(P.mode==='home'&&P.home==='vn'&&jailed()){jailMenu('Desk officer');return false;}const to=areaOfPos(t);
  if(to!==area)return goArea(t);
  if(t.mode==='city'&&P.mode==='city'&&Math.hypot(P.x-t.x,P.z-t.z)<3)return false;
  if(t.mode==='home'){enterHome(t.home);return true;}
  swapTo(t.mode,t.x,t.z,t.mode==='cave'?'Straight down to the Batcave.':'Off to '+t.label+'.',t.yaw||0);return true;}
// Driving from one area into the next on the road (car.js): the loading screen, then he comes out of it still driving, on the
// same road on the far side, heading away from the edge. Returns where the car is now, or null if the trip didn't happen.
async function driveAcross(ex){const back=EXITS.find(e=>e.area===ex.to&&e.to===ex.area);if(!back)return null;
  let dx=back.go[0]-back.x,dz=back.go[1]-back.z;const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;const yaw=Math.atan2(dx,dz);
  // 10 m past the far side's own sign: its 7 m trigger must not catch the car and send it straight back
  const ok=await goArea({mode:'city',x:back.go[0]+dx*10,z:back.go[1]+dz*10,yaw,label:'On the road'},{msg:'Driving into '+AREAS[ex.to].name+'.'});
  if(!ok)return null;return {area:ex.to,x:P.x,z:P.z,yaw};}
// From one place to another far off (Places, home, Tower, playing someone elsewhere): he is there at once, no screen, no waiting, nothing loaded ahead (owner, 2026-12-27: "there should be no
// loading screen to go grom arae to area"; "if i pick a place why is it loading before i et there"). The circle is round him there and what is in it loads, the nearest and what he faces first.
// What he can walk into and stand on are the map's own numbers, there from the first moment. before(): what has to happen in the same instant (he becomes someone else)
async function goArea(t,{msg,before}={}){if(busy)return false;const to=areaOfPos(t),A=AREAS[to],city=(t.mode||'city')==='city';try{if(APTS[t.home]&&t.mode==='home')apts.build(t.home);
    if(before)before();closeDialogue();endSocial();if(selected)deselect();P.path=null;
    if(t.home&&homes[t.home]){home=homes[t.home];P.home=t.home;if((t.mode||'city')==='home'&&home.furnishNow)home.furnishNow();if(home.setFloor)home.setFloor(t.floor||0);}setMode(t.mode||'city');P.x=t.x;P.z=t.z;P.yaw=t.yaw||0;
    const nav=APART.has(to)?null:navFor(),nn=nav&&nav.nearest(P.x,P.z,30);if(nn){P.x=nn[0];P.z=nn[1];}snapCam();cam.yaw=city?(t.yaw||0)+Math.PI:cam.yaw;
    centre();setArea(to,false);nearTrees.at=null;streamT=0;placeCamera(0,true);hint();status(msg||('Welcome to '+(t.label||A.name)+'.'),2600);return true;}
    catch(e){console.warn('travel failed',e&&e.message);return false;}}
// persona select / info
function selectPersona(id){selected=id;const p=PERSONAS[id];selRing.material.color.set(p.color);selRing.visible=true;cam.dist=Math.min(cam.dist,16);renderPanel();$('panel').style.display='block';}
function deselect(){selected=null;selRing.visible=false;$('panel').style.display='none';cam.dist=Math.max(cam.dist,24);}
function renderPanel(){if(!selected)return;const p=PERSONAS[selected],a=AI[selected],js=jobs.forPersona(selected);
  $('panel').innerHTML=`<h3 style="color:${p.color}">${p.name}</h3><div class="role">${p.role}</div><div class="act">${a.state==='held'?'🤲 Being moved around…':a.state==='go'?'🚶 '+(a.act||'Walking'):'● '+a.act}</div>`+(js.length?js.map(j=>`<div style="font-size:12px">${j.title} · ${Math.round(j.percent)}%</div><div class="bar"><i style="width:${j.percent}%;background:${p.color}"></i></div>`).join(''):`<div style="font-size:12px;color:#9fc3e6">${jobs.note||'No live job right now.'}</div>`)+
    `<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><button id="pTalk">💬 Talk</button><button id="pBreak">☕ Take a break</button><button id="pDesk">💼 Back to work</button><button id="pX">✕</button></div>`;
  $('pTalk').onclick=()=>talkToPersona(selected);$('pBreak').onclick=()=>{sendBreak(AI[selected],pickBreak());};$('pDesk').onclick=()=>sendDesk(AI[selected]);$('pX').onclick=deselect;}
// dialogue
let dlgOpen=false,dlgRedraw=null;
// the person he is talking to stays in front of him until the talk ends (talkhold.js)
const talkHold=new TalkHold();let holdArrive=null;
// a walk key (or the stick) still held down from walking up to somebody is not "walk away": it used to cancel the talk the moment he tapped them, without a word (owner, 2026-12-27:
// "is talking to npcs still a thing because i noticed i cant do it anymore"). It counts again once it is let go and pressed again, or the talk is over
const stale={};let stickStale=false;
function holdFor(target,keeper){for(const k in wasd)if(wasd[k])stale[k]=true;stickStale=true;holdArrive=null;talkHold.begin(target,keeper);}
const talkOn=()=>dlgOpen||pie.open||!!socialBusy||(!!holdArrive&&(P.onArrive===holdArrive||!!P.trip&&P.trip.then===holdArrive))||!!(talk&&talk.open)||!!chatFocus||chatFrac>0;
let lineSaid=null;   // the newest line in the card, spoken by whoever he is talking to on the next frame (they may only just have become his partner)
function openDialogue(d,onPick){dlgOpen=true;const e=$('dlg');e.style.display='block';const draw=(who,txt,opts)=>{e.innerHTML=`<div class="who">${who}</div><div class="txt">${txt}</div><div class="opts"></div>`;const o=e.querySelector('.opts');
    lineSaid=txt;opts.forEach(op=>{const b=document.createElement('button');b.textContent=op.label;b.onclick=()=>{if(op.end){closeDialogue(true);return;}const r=onPick(op);draw(d.who,r.text,r.opts||opts);};o.appendChild(b);});dlgPie(d.who,opts,onPick.social);};draw(d.who,d.text,d.options);}
// every interaction is the pie menu (owner, 2026-12-23: "i want the pie menu to be the only interaction menu that comes up"): the choices of a
// conversation, a counter, a door… sit on the ring, what is said shows in a small caption beside it. The middle of the ring says goodbye.
// Under it the same buttons still exist, out of sight, so whatever a menu does it does exactly as before. One single answer ("Thanks") needs no
// ring: the caption closes on a tap.
// Talking to someone, what he can do with them (Friendly, Romance, Mean, Flirt…) is on that first ring itself (owner, 2026-12-24: "i shouldnt have to
// click social just to get to the real pie menu"): soc = who it is (withSocial).
function dlgPie(who,opts,soc){const e=$('dlg');if(!dlgOpen)return;const bs=[...e.querySelectorAll('.opts button')],plain=document.createElement('div');plain.innerHTML=who;
  e.classList.toggle('ring',bs.length>1);e.classList.toggle('one',bs.length===1);e.onclick=bs.length===1?ev=>{if(ev.target!==bs[0]&&!getSelection().toString())bs[0].click();}:null;if(bs.length<2){if(pie.dlg){pie.onClose=null;pie.close();pie.dlg=false;}return;}
  const ei=opts.findIndex(o=>o.end||o.sideBack),end=ei>=0?bs[ei]:null,people=soc&&opts.some(o=>o.k==='social')?socialItems(soc.t):null,all=bs.flatMap((b,i)=>{const o=opts[i],it={key:'d'+i,label:b.textContent,el:b};if(b===end)return[];if(!people||o.k!=='social')return[it];return people.filter(x=>o.at?x.key===o.at:x.key!=='speak'&&!opts.some(q=>q.at===x.key));}),page=L=>L.length<=8?L:[...L.slice(0,7),{key:'more',label:'More…',items:page(L.slice(7))}];
  const W=innerWidth,H=innerHeight,wide=W>H*1.15,items=page(all),R=pie.layout(items.length,0,0).R,x=wide?Math.max(W*.66,Math.min(W-R-90,W*.7)):W/2,y=wide?H/2:H*.64;
  pie.onClose=null;pie.show({x,y,title:end?'✕ '+end.textContent:'✕ '+plain.textContent.split(/ [—·] /)[0].slice(0,18),items},it=>{pie.dlg=false;if(it.el)return it.el.click();closeDialogue('keep');socialDo(soc.t,soc.base,it);});pie.dlg=true;if(people){pie.who=soc.t.id;fillTalk(soc.t);}pie.onClose=()=>{pie.dlg=false;if(end)end.click();else closeDialogue(true);};
  const cx=pie.layout(items.length,x,y).cx;e.style.setProperty('--cw',(wide?Math.max(200,Math.min(440,cx-R-92-24)):Math.min(460,W-24))+'px');e.classList.toggle('tall',!wide);}
function closeDialogue(how){dlgRedraw=null;if(how!=='speak'&&how!=='keep'){talkHold.end();holdArrive=null;}dlgOpen=false;$('dlg').style.display='none';if(pie.dlg){pie.dlg=false;pie.onClose=null;pie.close();}}
// his phone's Contacts (owner, 2026-12-13: "if I meet somebody, I start talking to them in-game, now they're in my contacts")
const ACTOR_GENDER={alfred:'male',selina:'female',helena:'female',cass:'female',dick:'male',kate:'female',malaysia:'female',spock:'male',alien:'male',clone_blue:'female',clone_green:'female'};
function whereNow(place){if(place&&places.places[place]&&places.places[place].name)return places.places[place].name;const w=($('where').textContent||'').trim();return !w||w==='CITY'?'downtown Empire City':w.toLowerCase().replace(/(^|[\s·])\S/g,c=>c.toUpperCase());}
function meetPerson(c){const one=c&&life.meet(c),im=one&&play&&play.sim&&play.sim.more?play.sim.more.meet(c.id,c.name):null;if(im)setTimeout(()=>toast(im.text,3600),3400);if(one)toast(c.name+' is in your contacts now. Text them from 📱 Phone › Messages.',3200,{title:'New contact'});}
function meetActor(a){const pid=a.persona||a.id;if(REALCHAT.has(pid))return himNow()&&meetPerson({id:'persona:'+pid,persona:pid,name:(ROSTER[pid]||{}).name||a.name,role:a.role||'',met:{where:whereNow(a.place)}});
  const g=ACTOR_GENDER[a.id]||a.gender;if(!g){console.warn('contacts: no gender for',a.id,'— not added');return;}meetPerson({id:'actor:'+a.id,name:a.name.charAt(0)+a.name.slice(1).toLowerCase(),gender:g,age:null,job:'',role:String(a.role||'').split('·')[0].trim(),look:'',met:{where:whereNow(a.place)},backstory:''});}
function talkToNpc(n){closeDialogue();holdFor(n,crowdKeeper(n));talkHold.tick(P,true);const club=!!nightA&&n.club==='crownIn'&&nightA.floor,go=()=>{meetPerson(crowdIdentity(n,whereNow()));n.yaw=Math.atan2(P.x-n.x,P.z-n.z);P.yaw=Math.atan2(n.x-P.x,n.z-P.z);const d0=crowd.dialogue(n);const L=n.kind.lines;const call=patrol&&patrol.callerOf(n),d={...d0,...(call?{text:'I saw what you did. I am calling the police.'}:{}),options:[...(call?[{label:'🤝 Talk them out of it',k:'talkdown'},{label:'😠 Scare them off the phone',k:'scare'}]:[]),{label:'💬 Social…',k:'social'},...d0.options.slice(0,-1),...(faces&&!n.club&&faces.options(n).length?[{label:'🧍 Face them…',k:'face'}]:[]),...(gangs&&!n.club&&gangs.options(n).length?[{label:'🌃 Street…',k:'street'}]:[]),...(club?club.options(n):[]),...(gangs&&/vendor/.test(n.kind.job)?[{label:'🚬 Cigarettes, $24',k:'cig'},{label:'🚬 A cigar, $14',k:'cigar'}]:[]),...d0.options.slice(-1)]};
    openDialogue(d,withSocial({id:'npc:'+n.name,name:n.name,ent:n,kind:'npc',body:npcBody(n)},op=>{if(club&&String(op.k).startsWith('cb:'))return club.pick(n,op);if(op.k==='cig'||op.k==='cigar')return{text:gangs.buySmokes(op.k==='cig'?'cigarette':'cigar')};if(op.k==='street')return{text:n.crew?'What do you need?':'What do you want?',opts:[...gangs.options(n),{label:'Never mind',end:true}]};if(String(op.k).startsWith('g:')){const r=gangs.pick(n,op);if(r.close)later(()=>closeDialogue(),10);return r;}if(op.k==='face')return{text:'What do you do?',opts:[...faces.options(n),{label:'Never mind',end:true}]};if(op.k&&String(op.k).startsWith('f:')){later(()=>{closeDialogue();faces.do(n,op.k);},10);return{text:'',opts:[]};}if(op.k==='talkdown'||op.k==='scare'){const ok=patrol.law.stopCall(n,{scare:op.k==='scare',charm:play&&play.sim?play.sim.skillLv(play.sim.me,'charisma')||0:0});if(ok&&op.k==='scare')runFrom(P.x,P.z,12);return{text:ok===null?'Too late. They are on their way.':ok?op.k==='scare'?'All right! All right. I saw nothing.':'...Fine. I did not see anything.':'No. They need to know about this.',opts:ok===false?[{label:'🤝 Try again',k:'talkdown'},{label:'😠 Scare them off the phone',k:'scare'},{label:'Leave',end:true}]:[{label:'Leave',end:true}]};}return{text:op.text};},d));};holdArrive=go;status('Walking over to '+n.name+'…');if(!walkTo(n.x,n.z,go,1.7)){talkHold.end(n);status('He can\'t get to '+n.name.split(' ')[0]+' from here.');}}
function talkToPersona(id){if(!himNow())return;const a=AI[id];closeDialogue();holdFor(a,personaKeeper(a));talkHold.tick(P,true);
  const go=()=>{P.yaw=Math.atan2(a.x-P.x,a.z-P.z);personaMenu(id);};holdArrive=go;if(!walkTo(a.x,a.z,go,id==='ara'?2.2:1.7))talkHold.end(a);}
function personaMenu(id){const a=AI[id],p=PERSONAS[id];{const d={who:`${p.name} — ${p.role}`,text:`Mr. Burrus. ${a.act}.`,options:[{label:'🗣 Speak',k:'speak'},...talkOpts(id),{label:'💬 Social…',k:'social'},a.state==='follow'?{label:'✋ Stop following',k:'unfollow'}:{label:'👣 Follow me',k:'follow'},{label:'What are you on?',k:'job'},{label:'Take a break',k:'break'},{label:'Back to work',k:'desk'},{label:'Goodbye',end:true}]};
    openDialogue(d,withSocial({id,name:p.name,real:true,persona:id,ent:a,kind:'persona',body:{fig:FIG[id],x:()=>a.x,z:()=>a.z,y:()=>a.state==='follow'?a.y:OFFY,face:y=>{a.yaw=y;},hold:s=>{if(a.state==='idle'||a.state==='held'){a.state='idle';a.wait=Math.max(a.wait,s);}}}},op=>{if(op.k==='speak'){later(()=>{closeDialogue('speak');speakWith(id,{x:()=>a.x,z:()=>a.z,y:OFFY+2.1,keep:()=>{if(a.state==='idle')a.wait=Math.max(a.wait,3);}});},10);return{text:'',opts:[]};}if(op.k==='job'){const js=jobs.forPersona(id);return{text:js.length?js.map(j=>`${j.title}: ${Math.round(j.percent)}% — ${j.step}`).join('. '):`${a.act}. Nothing queued behind it.`};}
      if(op.k==='follow'){followStart(a);return{text:'Right behind you, Mr. Burrus. Wherever you go.'};}if(op.k==='unfollow'){followStop(a);return{text:P.mode==='office'?'Back to my desk, then.':'I\'ll head back to the office. Call me when you need me.'};}if(op.k==='break'){sendBreak(a,pickBreak());return{text:'Understood, sir. Ten minutes.'};}sendDesk(a);return{text:'Right back to it.'};},d));}}

// ---- transitions
let t=0,busy=false;
const timers=[];function later(fn,ms){timers.push({at:t+ms/1000,fn});}
const pie=new Pie(document.body);let socialBusy=null,stand=null;   // the pie menus and the social scene in progress (below)
function setMode(m){cam.out=false;cam.fly=false;closeDialogue();endSocial();releasePartner();cam.loose=false;sky.setOutdoor(m==='city');if(talk)talk.close();P.mode=m;if(m==='office')office.show();else office.hide();sky.setInterior(m==='office');hint();const off=m==='office',hm=m==='home';for(const [hid,h] of Object.entries(homes)){const v=hm&&hid===P.home;for(const o of h.meshes)o.visible=v;for(const l of h.lights)l.visible=v;if(h.inside)h.inside(v);}amen.setMode(m,P.home);
  places.setMode(m);cityShown(m);if(off)cam.dist=26;if(m==='city')cam.dist=34;if(hm)cam.dist=14;if(m==='cave')cam.dist=30;}
function rideUp(){if(busy)return;if(!himNow()){status('The Empire Tower is Mr. Burrus\'s. The elevator stays shut.',2600);return;}closeDialogue();busy=true;doorHand();status('Elevator going up…',9000);P.path=null;
  // 0-1.4s: camera rises along the tower, fade at 1.5s, switch, then zoom into the office
  const t0=t;cam.rise={t0,from:{ty:cam.ty,dist:cam.dist,pitch:cam.pitch},dur:3.4};
  later(()=>fadeTo(1,500),1500);
  // the floor is made while he rides, and the doors open on it when it is all there
  // the lift's doors are shut and it is dark: the street below is its simpler version from here on (centre.js), and that is out of memory before the floor comes in
  later(()=>{UP.office=true;HIM.set(office.elev.go[0],OFFY,office.elev.go[1]);nearTrees.update(0,1e6,1e6);if(crowdBodies)crowdBodies.clear();seenAt.x=1e9;round(0);dropNow();setMode('office');P.x=office.elev.go[0]-.2;P.z=office.elev.go[1];P.yaw=Math.atan2(office.elev.go[0]-office.elev.x,office.elev.go[1]-office.elev.z);P.path=null;snapCam();cam.yaw=0;cam.pitch=.9;cam.dist=36;upThere(()=>{fadeTo(0,700);
    later(()=>{cam.rise=null;busy=false;hint();status('Empire Tower · the office. Tap a persona.',3200);},1500);});},2100);}
// f once the office is up, its shaders built and all of it drawn (behind the black)
function upThere(f){if(P.mode!=='office')return f();office.show().then(()=>{dropShaders();return warmShaders();}).then(()=>allDrawn(5000)).then(()=>allSharp(8000)).then(()=>later(f,0));}
// everyone near him is there in full and wears the pictures that belong to that distance (they come one after the other)
async function allSharp(ms){const t0=performance.now();let ok=0;while(performance.now()-t0<ms&&ok<3){ok=notFull()||nearLook().owed?0:ok+1;await new Promise(r=>setTimeout(r,100));}}
function rideDown(){if(busy)return;closeDialogue();busy=true;doorHand();status('Elevator going down…',3000);later(()=>fadeTo(1,500),900);
  later(()=>{if(selected)deselect();setMode('city');P.x=25;P.z=-10.6;P.yaw=0;P.path=null;snapCam();cam.dist=30;
    // the street round the tower was its simpler version while he was 70 m over it (centre.js gapY): the lift's doors open when what is in the circle is there in full, 8 s at most
    dropShaders();const t0=performance.now();let ok=0,built=false;warmShaders(5000).then(()=>{built=true;});(function look(){const n=performance.now()-t0;ok=notFull()||fronts.busy()||crowdBodies&&crowdBodies.lacking(HIM.x,HIM.z)?0:ok+1;if(n<8000&&(ok<4||n<500||!built))return void setTimeout(look,60);downMs=Math.round(n);fadeTo(0,700);later(()=>{busy=false;hint();},800);})();},1500);}
let downMs=0;   // how long the last ride down waited in the dark (tests)
// Locked front doors (locks.js; owner, 2026-12-17: "You should be able to lock doors to house also"): his own door opens with his
// key (and is unlocked as he goes in); someone else's locked door means knocking, and family at home let him in.
function myHomeId(){if(myPlace())return 'nb';const dn=life.s.player==='dion'||((play&&play.sim.person(life.s.player))||{}).home==='dion';return dn?'dion':((play&&play.sim.person(life.s.player))||{}).home==='mansion'?'mansion':APTS[((play&&play.sim.person(life.s.player))||{}).home]?play.sim.person(life.s.player).home:life.guest?'':'tarell';}
// who someone is to him, for the door (visit.js)
function doorPerson(id){const p=play&&play.sim.person(id),r=life.rel(id);return {id,name:(p&&p.name)||r.name||id,stage:p?p.stage:'adult',rel:r};}
// a neighbour's door: he knocks, someone comes (or it's open), and he goes on in: nobody turns him away
// ---- the houses the people he made live in (homes.js, sim.js moveIn). Which house is whose: {v, by: {lot key: {title, people, mine}}}
let ownC={k:'',o:{v:'',by:{}}};function houseOwners(){if(!play||!play.sim)return ownC.o;const s=play.sim,hs=s.s.households,me=life.s.player,k=me+'|'+s.s.property.length+'|'+Object.keys(hs).map(h=>h+(hs[h].place||'')+hs[h].name).join()+'|'+Object.keys(s.s.people).length;if(k===ownC.k)return ownC.o;const by={};
  for(const q of s.s.property){const d=PROPERTY[q.kind]||q.home;if(!d||!d.live)continue;const h=s.livedIn(q.kind);if(h)by[d.live.key]={title:hs[h].name,last:'',mine:(s.person(me)||{}).home===h,people:Object.values(s.s.people).filter(p=>p.home===h&&p.id!==me&&!p.gone).map(p=>({id:p.id,name:p.name.split(' ')[0],last:'',gender:p.gender,stage:p.stage==='baby'||p.stage==='toddler'?'child':p.stage,kid:['baby','toddler','child'].includes(p.stage),job:'Lives here',lines:['Hey.','What are we doing today?','Good to be home.'],spec:madeSim(p.id)||undefined}))};
    else if(q.owners.includes(me))by[d.live.key]={title:'Your house',last:'',mine:true,people:[]};}
  ownC={k,o:{v:k,by}};return ownC.o;}
const ownHouse=kind=>{const d=PROPERTY[kind],l=d.live;const e=neighbors.find(l.key);if(e)return e;const H=houseOwners().by[l.key]||{title:'Your house',people:[],mine:true};return {k:'nb',area:d.area,name:H.title,owned:true,H,...l};};
function goInOwn(it){if(busy)return;P.path=null;neighbors.build(it,null);enterHome('nb');}
const myPlace=()=>play&&play.sim&&play.sim.placeOf?play.sim.placeOf(life.s.player):null;
// they have a house now: he is them, at their front door
function moveInAs(h,id){const pl=play.sim.placeOf(id);if(!pl)return;const [x,z]=pl.live.go,s=madeSim(id);if(s)life.placeSim(id,{mode:'city',x,z,yaw:pl.live.yaw+Math.PI});for(const p of Object.values(play.sim.s.people))if(p.home===h&&p.id!==id&&madeSim(p.id))life.placeSim(p.id,null);if(simPeople)simPeople.sync(life.sims());
  if(life.s.player===id)return void goArea({mode:'city',x,z,yaw:pl.live.yaw+Math.PI,label:play.sim.householdName(h)},{msg:'Welcome home.'});switchPlayer(id);}
function visitNeighbor(it){if(busy)return;P.path=null;P.yaw=Math.atan2(it.x-P.x,it.z-P.z);
  openDialogue({who:it.name.charAt(0).toUpperCase()+it.name.slice(1),text:'The door is shut.',options:[{label:'✊ Knock',k:'knock'},{label:'Leave',end:true}]},op=>{if(op.k!=='knock')return{text:''};
    closeDialogue();playAct(player,'use',1.2);knockSound();status('You knock…',1600);
    later(()=>{if(P.mode!=='city'||Math.hypot(P.x-it.x,P.z-it.z)>9)return;const a=neighbors.answer(it);status(a.text,3200);later(()=>{if(P.mode!=='city'||busy)return;neighbors.build(it,a.who);enterHome('nb');},1300);},1500);return{text:'',opts:[]};});}
// a neighbour's child or teenager: a few words, nothing else (no social menu, no contact card, no texts)
function kidMenu(a){P.yaw=Math.atan2(a.x-P.x,a.z-P.z);const L=a.lines;openDialogue({who:a.name,text:L.hi,options:[{label:'What are you up to?',text:L.a},{label:'What’s new?',text:L.b},...(suitUp?suitUp.opt(a.fig):[]),{label:'See you around',end:true}]},op=>suitTalk(a,op)||{text:op.text||''});}
function doorIn(id,go){const mine=myHomeId()===id,r=Locks.tryDoor(life.s,id,{resident:mine});
  if(r.ok){if(r.unlocked){Locks.setDoor(life.s,id,false);life.save();status('🔑 You unlock the door.',1800);}return go();}
  openDialogue({who:'Front door',text:(Locks.doorLocked(life.s,id)?'🔒 ':'')+'The door is shut.',options:[{label:'✊ Knock',k:'knock'},{label:'Leave',end:true}]},op=>{
    if(op.k==='knock'){closeDialogue();playAct(player,'use',1.2);knockSound();status('You knock…',1600);const hour=sky.hour;
      const M=Object.values(play.sim.s.people).filter(p=>p.home===id&&p.id!==life.s.player).map(p=>({...doorPerson(p.id),home:!p.missing&&!FACELESS.has(p.id)}));
      later(()=>{const w=answers(M);status((w?w.name+': ':'')+doorLine(w,hour),3200);later(go,1300);},1500);
      return{text:'',opts:[]};}return{text:''};});}
// at his own front door, inside: leave, leave and lock up behind him, or lock / unlock it and stay in
function leaveMenu(){if(P.home==='vn'){if(venues.open&&venues.open.id==='police'&&jailed())return jailMenu('Desk officer');return leaveHome();}const id=P.home||'tarell',mine=myHomeId()===id,lk=()=>Locks.doorLocked(life.s,id);
  if(!mine)return leaveHome();
  const opts=()=>[...(id==='tarell'?[{label:'🅿️ Down to the garage',k:'garage'}]:[]),{label:id==='tarell'?'🚪 Down to the street':'🚪 Leave',k:'go'},...(lk()?[]:[{label:'🔒 Leave and lock up',k:'golock'}]),{label:lk()?'🔓 Unlock the door':'🔒 Lock the door',k:'lock'},{label:'Stay',end:true}];
  openDialogue({who:'Front door',text:lk()?'🔒 The door is locked.':'🔓 The door is unlocked.',options:opts()},op=>{
    if(op.k==='garage'){closeDialogue();status('Elevator going down to the garage…',1800);enterHome('garage');return{text:'',opts:[]};}
    if(op.k==='go'||op.k==='golock'){if(op.k==='golock'){Locks.setDoor(life.s,id,true);life.save();status('🔒 Locked up behind you.',1800);}closeDialogue();leaveHome();return{text:'',opts:[]};}
    if(op.k==='lock'){const on=Locks.toggleDoor(life.s,id);life.save();playAct(player,'use',.8);return{text:on?'🔒 Locked. Nobody walks in without a key.':'🔓 Unlocked.',opts:opts()};}return{text:''};});}
// a public building: in through its doors (venues.js builds the inside), or straight into a cell
// `spot`: one of its cells by number, or a place inside it {x,z,floor}
function enterVenue(id,spot){if(busy)return;if((id==='crown'||id==='glow')&&play&&play.sim&&!canRomance(play.sim.person(life.s.player))){status('🚫 The rope stays shut. Eighteen and over, and they check.',4200);return;}if(id==='crown'&&play&&play.sim&&life.s.player!=='dion'&&clubOf(play.sim).s.shut){status('🔒 A card in the glass: closed until further notice.',4200);return;}if(id==='fortarmoury'&&!forter().cleared){status('🔒 The steel door does not move. The armory is for soldiers, or for a medal time on the Gauntlet.',4200);return;}venues.build(id);const c=spot!=null&&(typeof spot==='function'?spot(venues.open):venues.open.cells[spot]);if(!c){P.yaw=venue(id).yaw+Math.PI;playAct(player,'use',1.2);}enterHome('vn',c?[c.x,c.z,c.floor||0]:null);}
// ---- the precinct: the front desk (bail, asking about the case, a statement), the cells, the wanted board
const jailed=()=>play&&play.sim.inJail();
const jailText=()=>{const s=play.sim,st=s.street(),h=Math.max(1,Math.ceil((st.jailUntil-s.now())/36e5));return h+(h===1?' hour':' hours')+' left. Bail is $'+150*h+'; you have $'+s.cash(s.me)+'.';};
const jailOpts=()=>[{label:'💵 Pay bail',k:'bail'},{label:'⏳ Do the time',k:'time'},{label:'Not yet',end:true}];
function jailPick(op){const s=play.sim;
  if(op.k==='bail'){const r=s.bail();if(!r.ok)return{text:r.text,opts:jailOpts()};closeDialogue();status(r.text,3200);return{text:'',opts:[]};}
  if(op.k==='time'){closeDialogue();busy=true;fadeTo(1,1200);later(()=>{const r=s.serve();sky.set(sky.hour+r.hours);life.save();fadeTo(0,1000);busy=false;status(r.text,3600);},2200);return{text:'',opts:[]};}
  return{text:''};}
function jailMenu(who){openDialogue({who,text:'🔒 '+jailText(),options:jailOpts()},jailPick);}
function precinctAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1);const s=play.sim,st=s.street();
  if(key==='pcell'){if(jailed())return jailMenu(it.name);return status('An empty cell. The door is open.',2400);}
  if(key==='pdesk')return openDialogue({who:'Front desk',text:jailed()?'🔒 '+jailText():'Empire City Police, 1st Precinct.',options:jailed()?jailOpts():[{label:'🗂 Ask what they have on you',k:'file'},{label:'💵 Pay your fines, cool things down',k:'fine'},{label:'Never mind',end:true}]},op=>{
    if(op.k==='file')return{text:`Police heat ${Math.round(st.heat)} of 100. Arrests: ${st.busts}.`+(st.heat>50?' They are watching you.':st.heat>5?' It will cool off if you stay clean.':' Nothing open on you.'),opts:[{label:'💵 Pay your fines, cool things down',k:'fine'},{label:'Thanks',end:true}]};
    if(op.k==='fine'){const r=s.payFines();return{text:r.text,opts:[{label:'Thanks',end:true}]};}
    return jailPick(op);});
  if(key==='pwanted'||key==='pcase')return openDialogue({who:it.name,text:key==='pwanted'?(st.heat>50?'One of the sketches looks a lot like you.':'Sketches, a lost dog and the community meeting. You are not on it.'):'Photographs, a map of the city and red string. Somebody has been busy.',options:[{label:'Step back',end:true}]},()=>({text:''}));
  if(key==='psally')return status('Badge access only: police vehicles come in on the other side.',2600);}
// ---- Empire General: the desk, the doctor, the scanner, the pharmacy, the elevators, the ward he wakes up on and the birthing room
const HURT_MOODS=['hospital','sore','fainted','passedout'];
function healUp(hp){const c=life.me;if(!c)return;c.hp=Math.min(100,Math.max(c.hp==null?100:c.hp,hp));P.hp=c.hp;c.moodlets=(c.moodlets||[]).filter(m=>!HURT_MOODS.includes(m.k));life.save();}
function hospitalAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);if(key!=='hct'&&key!=='hexam')playAct(player,'use',1);const s=play.sim,hp=()=>Math.round(P.hp==null?100:P.hp),done=[{label:'Thanks',end:true}],say=(who,text,label)=>openDialogue({who,text,options:[{label:label||'Step back',end:true}]},()=>({text:''}));
  const paid=(amount,what)=>{const r=s.charge(s.me,amount,what);return r?r==='card'?` $${amount} on the credit card.`:` $${amount} paid.`:'';};
  if(key==='helev'){if(busy)return;const to=home.floor?0:1;status(to?'Going up…':'Going down…',1500);busy=true;P.path=null;doorHand();fadeTo(1,450);later(()=>{home.setFloor(to);snapCam();fadeTo(0,500);busy=false;status(to?'Second floor: the ward, surgery, maternity.':'Ground floor.',2200);},900);return;}
  if(key==='hdesk'){const preg=s.s.pregnancies.filter(q=>q.ready).length;return openDialogue({who:'Front desk',text:'Empire General, how can I help? Your health is '+hp()+' of 100.',options:[{label:'🩺 See a doctor ($120)',k:'doc'},{label:'🧭 Where is everything?',k:'where'},...(preg?[{label:'🤰 Maternity',k:'mat'}]:[]),{label:'Never mind',end:true}]},op=>{
    if(op.k==='doc'){if(hp()>=100)return{text:'You are in perfect health. Go enjoy your day.',opts:done};const p=paid(120,'the doctor');if(!p)return{text:'A visit is $120 and you are short. In an emergency they treat you anyway.',opts:done};healUp(100);return{text:'The doctor sees you in exam room 1: rest, water, and you are cleared.'+p,opts:done};}
    if(op.k==='mat')return{text:'Second floor, end of the hall. When the time comes, open Life › Family and choose the hospital.',opts:done};
    return{text:'Emergency is through the arch on your right, the cafeteria on your left. Exam rooms, the scanner and the pharmacy are along the back hall. Surgery, the ward and maternity are upstairs; the elevators are in the stair hall.',opts:done};});}
  if(key==='hexam'){return openDialogue({who:'Exam room',text:'Health '+hp()+' of 100.',options:[{label:'🩺 Get checked over ($120)',k:'doc'},{label:'Not today',end:true}]},op=>{if(op.k!=='doc')return{text:''};const p=paid(120,'the doctor');if(!p)return{text:'It is $120 and you are short.',opts:done};playAct(player,'lie',4);healUp(100);return{text:'Heart, lungs, reflexes: all good. You leave feeling new.'+p,opts:done};});}
  if(key==='hct')return openDialogue({who:'CT scanner',text:'The table slides you through the ring in under a minute.',options:[{label:'🌀 Get a scan ($300)',k:'scan'},{label:'Not today',end:true}]},op=>{if(op.k!=='scan')return{text:''};const p=paid(300,'the scan');if(!p)return{text:'A scan is $300 and you are short.',opts:done};playAct(player,'lie',4.5);const h=hp();return{text:(h>=90?'Clear from head to toe.':h>=50?'Bruising, nothing broken. Take it easy, or see the doctor.':'You are hurt worse than you look. See the doctor today.')+p,opts:done};});
  if(key==='hpharm'){const opts=()=>[{label:'🩹 First-aid kit ($30, +25 health)',k:'aid'},{label:'💊 Vitamins ($15, +energy)',k:'vit'},{label:'Never mind',end:true}];return openDialogue({who:'Pharmacist',text:'What do you need? Health '+hp()+' of 100.',options:opts()},op=>{const aid=op.k==='aid',p=paid(aid?30:15,aid?'a first-aid kit':'vitamins');if(!p)return{text:'You are short.',opts:opts()};
    if(aid){const c=life.me;if(c){c.hp=Math.min(100,hp()+25);P.hp=c.hp;life.save();}}else life.fill({energy:15});return{text:(aid?'Patched up. Health '+hp()+'.':'Take one with food.')+p,opts:opts()};});}
  if(key==='hbirth'){const q=s.s.pregnancies.filter(x=>x.ready);return say('Birthing room',q.length?q.map(x=>s.name(x.mother)).join(', ')+': the room is ready. Open Life › Family and choose the hospital.':'The warmer is on and the room is quiet. Somebody’s big day is coming.');}
  if(key==='hbabies')return say('Nursery','Eight little bundles in a row, all asleep. One yawns.','Tiptoe away');
  if(key==='hor')return say('Operating room','The lamps are on and the instruments are laid out. The next surgery is on the board.');
  if(key==='hambu')return say('Ambulance entrance','Keep the doors clear: crews come through here.');
  if(key==='hview')return say('Screens','Slices of light, one after another. Nothing here with your name on it.');
  if(key==='hnurse')return openDialogue({who:'Nurse',text:P.hp!=null&&P.hp<100?'You should be resting. Health '+hp()+' of 100.':'All quiet on the ward.',options:[...(hp()<100?[{label:'🩺 Ask to be looked at',k:'look'}]:[]),{label:'Thanks',end:true}]},op=>{if(op.k!=='look')return{text:''};healUp(Math.min(100,hp()+15));return{text:'New dressing, two tablets, back to bed. Health '+hp()+' of 100.',opts:done};});}
// ---- the airport: a ticket, security, the gate, then the flight itself (he lands in the area the flight goes to)
let boardingPass=null;const FARE=240,flightOf=no=>FLIGHTS_OUT.find(f=>f.no===no);
function airportAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1);const s=play.sim,B=boardingPass,F=B&&flightOf(B.no),done=[{label:'Thanks',end:true}],say=(who,text,label='Thanks')=>openDialogue({who,text,options:[{label,end:true}]},()=>({text:''}));
  if(key==='apfids')return say(it.name,FLIGHTS_OUT.map(f=>`${f.at}  ${f.no}  ${f.city}, gate ${f.gate}.`).join(' ')+(B?` You are on ${F.no}: gate ${F.gate}.`:''),'Got it');
  if(key==='aptrolley')return status('You leave the trolleys for somebody with more bags.',2600);
  if(key==='apcheck'||key==='apkiosk')return openDialogue({who:it.name,text:B?`You are checked in: ${F.no} to ${F.city}, gate ${F.gate}.`:`Good day, Mr. Burrus. Where are we flying? One way is $${FARE}; you have $${s.cash(s.me)}.`,
    options:[...FLIGHTS_OUT.filter(f=>!B||f.no!==B.no).map(f=>({label:`✈️ ${f.city} · ${f.no}`,k:f.no})),...(B?[{label:'↩️ Cancel my ticket',k:'cancel'}]:[]),{label:'Not today',end:true}]},op=>{
      if(op.k==='cancel'){s.pay(s.me,FARE);s.save();boardingPass=null;return{text:`Cancelled. $${FARE} back in your account.`,opts:done};}const f=flightOf(op.k);
      if(!B&&!s.spend(s.me,FARE))return{text:`That card was declined. The fare is $${FARE} and you have $${s.cash(s.me)}.`,opts:done};s.save();boardingPass={no:f.no,clear:!!(B&&B.clear)};
      return{text:`${f.no} to ${f.city}, gate ${f.gate}. Security is through the arches behind the desks.`,opts:done};});
  if(key==='apsec'){if(!B)return say('Officer','Boarding pass, please. No pass, no gates. The desks are right behind you.');if(B.clear)return say('Officer','You are cleared. Gates are straight ahead.');B.clear=true;return say('Officer',`Bag on the belt, step through the arch… you are clear. Gate ${F.gate} for ${F.city}.`);}
  const g=Number((it.name.match(/\d/)||[0])[0]);
  if(key==='apdesk'||key==='apgate'){if(!B)return say('Gate agent','You will need a boarding pass first: the desks or the kiosks in the departures hall.');if(!B.clear)return say('Gate agent','I need you through security first, Mr. Burrus.');
    if(g!==F.gate)return say('Gate agent',`This is gate ${g}. Your flight to ${F.city} leaves from gate ${F.gate}.`);
    return openDialogue({who:'Gate agent',text:`${F.no} to ${F.city} is boarding. Seat 1A, Mr. Burrus.`,options:[{label:'🛫 Board the plane',k:'board'},{label:'Not yet',end:true}]},op=>{if(op.k==='board')later(()=>{boardingPass=null;goArea({...TRAVEL[F.to],label:TRAVEL[F.to].label},{msg:`🛬 ${F.no} has landed in ${F.city}.`});},250);return{text:'Welcome aboard.',opts:[]};});}}
// ---- the mall: everything on the shelves is for sale (mallIn.js SHOPS); what he buys is his, kept with his save
let filmTicket=null;
function mallAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1);const s=play.sim,me=s.me,own=()=>{const p=s.s.people[me];return p.things||(p.things=[]);},done=[{label:'Thanks',end:true}],usd=n=>'$'+(Number.isInteger(n)?n.toLocaleString():n.toFixed(2)),say=(who,text,label='Thanks')=>openDialogue({who,text,options:[{label,end:true}]},()=>({text:''}));
  const joy={style:8,gem:14,tech:14,sport:9,toy:9,book:6,home:8,gift:8},shop=SHOPS[key],food=FOODS[key];
  if(shop){const list=()=>[...shop.goods.map(([n,c],i)=>({label:`${n} · ${usd(c)}`,k:'b'+i})),{label:'Just looking',end:true}];
    return openDialogue({who:shop.who,text:`${shop.line} You have ${usd(Math.round(s.cash(me)))}.`,options:list()},op=>{const [n,c,k]=shop.goods[Number(op.k.slice(1))],L=own(),had=L.find(t=>t.n===n);
      if(!s.spend(me,c))return{text:`Declined. It is ${usd(c)} and you have ${usd(Math.round(s.cash(me)))}.`,opts:list()};Things.add(s.person(me),{n,k,p:c},s.now());life.fill({fun:joy[k]||6});s.save();
      return{text:`${n}${had?`, your number ${had.q}`:''}. That is ${usd(c)}, wrapped and in a bag. ${usd(Math.round(s.cash(me)))} left.`,opts:list()};});}
  if(food){const list=()=>[...food[1].map(([n,c],i)=>({label:`${n} · ${usd(c)}`,k:'f'+i})),{label:'Nothing, thanks',end:true}];
    return openDialogue({who:food[0],text:'What can we get you?',options:list()},op=>{const [n,c,h]=food[1][Number(op.k.slice(1))];if(!s.spend(me,c))return{text:`That is ${usd(c)} and the card says no.`,opts:list()};life.fill({hunger:h,fun:3,bladder:-3},'fed');s.save();playAct(player,'eat',3);return{text:`One ${n.toLowerCase()}, straight off the counter. You eat it while it is hot.`,opts:list()};});}
  if(key==='mlpop')return openDialogue({who:'Concessions',text:'Salt, butter, or both?',options:[{label:'🍿 Popcorn · $8',k:'p'},{label:'🥤 Soda · $5',k:'d'},{label:'Nothing',end:true}]},op=>{const p=op.k==='p',c=p?8:5;if(!s.spend(me,c))return{text:'Declined.',opts:done};life.fill(p?{hunger:14,fun:4}:{hunger:3,energy:6,bladder:-10});s.save();playAct(player,p?'eat':'drink',3);return{text:p?'A bucket nobody could finish. You make a start.':'More ice than soda, as is tradition.',opts:done};});
  if(key==='mlticket')return openDialogue({who:'Box office',text:filmTicket?`You have a ticket for ${filmTicket}. Screen one, through the door by the popcorn.`:'Three films today, all in screen one.',options:filmTicket?done:[...FILMS.map(([n,c],i)=>({label:`🎟️ ${n} · ${usd(c)}`,k:'t'+i})),{label:'Not today',end:true}]},op=>{if(!op.k)return{text:''};const [n,c]=FILMS[Number(op.k.slice(1))];if(!s.spend(me,c))return{text:`Tickets are ${usd(c)}. That card was declined.`,opts:done};s.save();filmTicket=n;return{text:`${n}. Screen one, through the door by the popcorn. Enjoy the film.`,opts:done};});
  if(key==='mlfilm'){if(!filmTicket)return say('Usher','I will need to see a ticket. The box office is in the lobby.');const n=filmTicket;filmTicket=null;status('🎬 '+n,2600);return useFixture(it,'mlwatch');}
  if(key==='mldir'){const up=(it.floor||0)>0;return openDialogue({who:'Directory',text:'Ground floor: Crown & Thread, Sole District and Regalia to the west; Voltage, Overtime and Toybox to the east; Burrus & Co. at the far end. Upstairs, by the escalators: Empire Cinema, Chapter One, Hearth & Home, the food court and restrooms.',options:[{label:'🛍️ What have I bought?',k:'own'},{label:'Got it',end:true}]},()=>{const L=own();return{text:L.length?L.map(t=>t.n+(t.q>1?` ×${t.q}`:'')).join(', ')+'.':'Nothing yet.',opts:done};});}}
// ---- the schools: the office knows his children, the principal and the trophy case talk
function schoolAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1);const s=play.sim,high=venues.open&&venues.open.id==='high',done=[{label:'Thanks',end:true}],say=(who,text,label='Step back')=>openDialogue({who,text,options:[{label,end:true}]},()=>({text:''}));
  const mine=Object.values(s.s.people).filter(p=>(p.parents||[]).includes(s.me)&&!p.dead),here=mine.filter(p=>high?p.stage==='teen':p.stage==='child'),card=k=>k.kid?`${k.name}: grade ${k.kid.grade||'C'}, homework ${Math.round(k.kid.homework||0)}% done.`:`${k.name}: ${k.grad?'came up from Riverside with a '+k.grad:'enrolled'}.`;
  if(key==='scdesk')return openDialogue({who:'Main office',text:high?'Empire High, home of the Lions. How can I help?':'Welcome to Riverside Elementary. How can I help?',options:[{label:'📋 Ask for a report card',k:'card'},...(here.some(k=>k.kid)?[{label:'🍎 Sit down with the teacher',k:'teach'}]:[]),{label:'🧭 Where is everything?',k:'where'},{label:'Never mind',end:true}]},op=>{
    if(op.k==='card'){const small=mine.filter(p=>p.stage==='baby'||p.stage==='toddler');return{text:here.length?here.map(card).join(' '):small.length&&!high?`${small.map(p=>p.name).join(' and ')}: not old enough yet. Children start here on their own when they reach school age.`:'None of your children are at this school. They are enrolled by age: Riverside first, then Empire High.',opts:done};}
    if(op.k==='teach'){const day=Math.floor(s.now()/864e5),out=here.filter(k=>k.kid).map(k=>{if(k.kid.met===day)return `${k.name}: you spoke today already.`;k.kid.met=day;k.kid.homework=Math.min(100,(k.kid.homework||0)+20);k.kid.grade=k.kid.homework>=90?'A':k.kid.homework>=60?'B':'C';return card(k);});s.save();return{text:'You go over the week’s work together. '+out.join(' '),opts:done};}
    return{text:high?'Cafeteria, math, English and the science lab are on this floor, the gym is through the arch at the end of the hall. The library, history, computers, band and art are upstairs.':'Kindergarten and second grade are to the left, the hall is at the far right. Across the corridor: the library, fourth grade, art, the nurse and music. The playground is out on the avenue side.',opts:done};});
  if(key==='scprinc')return say('Principal',high?'My door is open. Grades posted Friday, the Lions play Friday night, and nobody runs in my halls.':'We read every day, we share, and we wash our hands. Everything else is detail.','Good talking to you');
  if(key==='sctrophy')return say('Trophy case',high?'Football, track, debate, robotics. The newest shelf still has room on it.':'Spelling bee, science fair, field day. One small cup says “Kindest Class”.');
  return say('The gym','Sneakers squeak below, and the scoreboard hums over the court.');}
// ---- Empire University: the library's desk, catalogue and cases
// ---- the port: the bar, the hiring hall, the plant and the warehouse, and the shifts he works there (portAct.js, shifts.js)
// ---- Dion's club and his label (nightAct.js)
const clubHook=()=>({P,scene,status,hour:()=>sky.hour,dialog:openDialogue,close:()=>closeDialogue(false),face:it=>{P.yaw=Math.atan2(it.x-P.x,it.z-P.z);},act:(n,s)=>playAct(player,n,s),sim:()=>play.sim,
  life:{fill:(a,b)=>life.fill(a,b),save:()=>{life.save();play.sim.save();}},makeFigure,anims,rig:(f,k,o)=>rigUp(f,k,o)});
// ---- The Night Shift, the karaoke bar on Press Row (karaokeAct.js). Who is with him sings along; the camera goes round to face the stage
let karaA=null;const karaokeAct=()=>karaA||(karaA=new KaraokeAct({...clubHook(),later,rnd:Math.random,rate:()=>1,first:()=>nameOf(life.s.player).split(' ')[0],name:()=>nameOf(life.s.player).split(' ')[0],female:()=>((play.sim.person(life.s.player)||{}).gender||'m')[0]==='f',stopAct:()=>stopAct(player),hold:on=>{busy=on;},
  with:()=>{const id=followingNow()[0];return id?{id,name:nameOf(id).split(' ')[0],fig:FIG[id]}:null;},closer:(id,n)=>{const r=life.rel(id);r.friend=Math.max(-100,Math.min(100,(r.friend||0)+n));},
  cheer:s=>{for(const id of followingNow())playAct(FIG[id],'cheer',s);},place:(x,z,yaw,lift)=>{P.path=null;P.onArrive=null;P.x=x;P.z=z;P.yaw=yaw;P.lift=lift;for(const id of followingNow()){AI[id].fx=null;if(lift||karaA&&karaA.me)playAct(FIG[id],'sing',60);else stopAct(FIG[id]);}cam.yaw=lift?Math.PI/2+.35:Math.PI*.82;cam.pitch=Math.min(cam.pitch,.42);cam.dist=Math.min(cam.dist,lift?6.5:4.2);}}));
setKaraoke((h,X,Z,plan)=>karaokeAct().open(h,X,Z,plan));
// ---- the Empire City Museum on Press Row (museumAct.js)
let museA=null;const museumAct=()=>museA||(museA=new MuseumAct({...clubHook(),rnd:Math.random,with:()=>{const id=followingNow()[0];return id?{id,name:nameOf(id).split(' ')[0]}:null;},closer:(id,n)=>{const r=life.rel(id);r.friend=Math.max(-100,Math.min(100,(r.friend||0)+n));}}));setMuseum((h,X,Z,plan)=>museumAct().open(h,X,Z,plan));
// ---- the Ice House, the baths on Press Row (spaAct.js): pose puts him in the water, on a bench or on a table for a few seconds, whoever is with him beside him, then back where he stood
let spaA=null;const spaAct=()=>spaA||(spaA=new SpaAct({...clubHook(),rnd:Math.random,with:()=>{const id=followingNow()[0];return id?{id,name:nameOf(id).split(' ')[0]}:null;},closer:(id,n)=>{const r=life.rel(id);r.friend=Math.max(-100,Math.min(100,(r.friend||0)+n));},
  free:()=>{busy=false;P.lift=0;P.act=null;stopAct(player);},pose:([x,z,yaw,lift,act],secs,then)=>{const b=[P.x,P.z,P.yaw];closeDialogue();busy=true;P.path=null;P.onArrive=null;P.x=x;P.z=z;P.yaw=yaw;P.lift=lift;P.act={use:'job'};playAct(player,act,secs+1);cam.dist=Math.min(cam.dist,5);
    later(()=>{if(!spaA.busy_)return;stopAct(player);P.x=b[0];P.z=b[1];P.yaw=b[2];P.lift=0;P.act=null;busy=false;then();},secs*1000);}}));setSpa((h,X,Z,plan)=>spaAct().open(h,X,Z,plan));
let nightA=null,glowA=null;const nightAct=()=>nightA||(nightA=new NightAct({...clubHook(),later,low:mobile,walkTo:(x,z,f)=>walkTo(x,z,f),fadeTo,busy:()=>busy||dlgOpen,hold:on=>{busy=on;},look:(y,p,d)=>{const k=.12;cam.yaw+=(((y-cam.yaw+Math.PI)%6.28319+6.28319)%6.28319-Math.PI)*k;cam.pitch+=(p-cam.pitch)*k;cam.dist+=(d-cam.dist)*k;},person:(f,n,r)=>personBody(f,n,r),gone:(f,n)=>personDone(f,n),page:(sec,who)=>{play.ui.bz={sec,who,slot:'top',ask:null};play.ui.show('biz');}})),glowAct=()=>glowA||(glowA=new GlowAct(clubHook()));setShow((h,X,Z,plan)=>nightAct().open(h,X,Z,plan));setGlow((h,X,Z,plan)=>glowAct().open(h,X,Z,plan));
// ---- what the street does because he is known (fameStreet.js)
const flashDiv=()=>{const e=document.createElement('div');e.style.cssText='position:fixed;inset:0;background:#fff;z-index:20;pointer-events:none';document.body.appendChild(e);const a=e.animate&&e.animate([{opacity:.7},{opacity:0}],{duration:300});if(a)a.onfinish=()=>e.remove();else setTimeout(()=>e.remove(),300);};
const famed=new FameStreet({P,crowd,sim:()=>play&&play.sim,me:()=>player,fig:p=>{const e=crowdBodies&&crowdBodies.on.get(p);return e&&e.b?e.g:null;},act:(f,k,s)=>playAct(f,k,s),dialog:openDialogue,close:()=>closeDialogue(false),status,busy:()=>busy||dlgOpen||!!P.act||!!(drive&&drive.driving),city:()=>P.mode==='city',life:{fill:(a,b)=>life.fill(a,b),save:()=>life.save()},flash:flashDiv});
const clubLines=new DoorLine(scene,anims,()=>sky.hour,id=>id==='crown'&&!!play&&!!play.sim&&clubOf(play.sim).s.shut);
let portA=null;const portAct=()=>portA||(portA=new PortAct({P,scene,ground:groundY,status,later,busy:()=>busy||socialBusy,inPort:()=>area==='port'&&P.mode==='city',dialog:openDialogue,close:()=>closeDialogue(false),sound:k=>golfSound.hit(k==='hit'?.2:.7,k!=='hit'),
  face:it=>{P.yaw=Math.atan2(it.x-P.x,it.z-P.z);},act:(n,s)=>playAct(player,n,s),food:(it,k)=>mallAct(it,k),walk:(x,z,f)=>walkTo(x,z,f),sim:()=>play.sim,life:{fill:(a,b)=>life.fill(a,b),save:()=>{life.save();play.sim.save();}},hour:()=>sky.hour,skill:c=>play.sim.skillLv(play.sim.me,{plant:'mechanical'}[c]||'fitness'),
  addHours:n=>{if(!sky.real){sky.set(sky.hour+n);life.lastHour=null;}},venue:()=>P.mode==='home'&&P.home==='vn'?venues.open:null,useOf:k=>{const L=venues.open?venues.open.uses.filter(u=>u.use===k):[];return L.sort((a,b)=>Math.hypot(a.go[0]-P.x,a.go[1]-P.z)-Math.hypot(b.go[0]-P.x,b.go[1]-P.z))[0];},
  leave:f=>{const e=venues.open.home.exit;if(busy)return;closeDialogue(false);busy=true;doorHand();fadeTo(1,450);later(()=>{setMode('city');P.x=e.x;P.z=e.z;P.yaw=e.yaw;P.path=null;snapCam();busy=false;fadeTo(0,450);later(f,300);},500);},
  enter:(id,f)=>{const go=()=>{enterVenue(id);let n=0;const w=()=>{if(!busy&&P.mode==='home'&&venues.open&&venues.open.id===id)return f();if(n++<40)later(w,150);};later(w,300);},leaveFirst=P.mode==='home'&&P.home==='vn'&&venues.open;if(leaveFirst)return portAct().h.leave(()=>portAct().h.enter(id,f));if(area!=='port'){status('Your shift is at the port.');return;}const v=venue(id),[x,z]=venueAt(v,...v.go);if(!walkTo(x,z,go))go();}}));
// ---- the country club: reception puts him on the first tee or the range, the boards and the cups talk
// the Boathouse (lakePlay.js desk): out through the back doors onto the launching dock, then what he hired
function flamingoAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);beacher().desk(it,key,k=>useFixture(it,k));}
function fortAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);forter().desk(it,key,k=>useFixture(it,k));}
function boathouseAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);laker().desk(it,key,{use:k=>useFixture(it,k),go:then=>{if(busy)return;busy=true;doorHand();fadeTo(1,400);later(()=>{setMode('city');const [x,z]=lakeSpin(BOATHOUSE,0,-6.4);P.x=x;P.z=z;P.yaw=BOATHOUSE.yaw+Math.PI;P.path=null;snapCam();busy=false;fadeTo(0,450);if(then)later(then,150);},450);}});}
// ---- the car dealerships (showroom.js): a car he taps is for sale; bought, it stands on the forecourt with its nose to the road
function dealAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1);const say=(who,text)=>openDialogue({who,text,options:[{label:'Thanks',end:true}]},()=>({text:''})),v=venue(home.venue||'motorcars');
  if(key==='shcar'&&play)return showroom.sell(showroom.at(it.car),play.sim,()=>{const [x,z]=venueAt(v,...v.park);drive.put(drive.who,{x,z,yaw:v.yaw,area:v.area});});
  if(key==='shdesk'&&play)return showroom.desk(v.id==='motorcars'?'Welcome to Empire Motorcars. Everything on the floor is for sale: tap a car to hear about it. For something you can park at a supermarket, try Westgate Motors by the mall.':'Welcome to Westgate Motors. Walk round, open your wallet, no pressure: tap a car to hear about it. The supercars and the classics are across town at Empire Motorcars.',play.sim,()=>{const [x,z]=venueAt(v,...v.park);drive.put(drive.who,{x,z,yaw:v.yaw,area:v.area});});
  if(key==='shpaper')return say('The paperwork','Three signatures, one set of keys, and a pen that never writes the first time.');
  return say(it.name,key==='shwheels'?'Six ways to make a car look faster standing still.':'Twelve little bonnets, sprayed the same week as the cars. Any car here can be had in the colours of its own kind.');}
function armsAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1);if(play&&play.sim)armory.use(it,key);}
function clubAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1);const say=(who,text,label='Step back')=>openDialogue({who,text,options:[{label,end:true}]},()=>({text:''})),bye=[{label:'Thanks',end:true}];
  if(key==='clhon')return say('Club champions','Two columns of gold names, one a year. H. Whitlock, R. Alvarez and M. Ferraro are up there twice. The last line is still bare wood.');
  if(key==='clcups')return say('The trophy cabinet','Silver on every shelf, polished this morning. The tall one in the middle is the Hills Cup, and it has been drunk out of.');
  if(key==='cllock')return openDialogue({who:'Your locker',text:'A brass number, a cedar smell, a clean towel and your spikes.',options:[{label:'👟 Change and freshen up',k:'c'},{label:'Close it',end:true}]},()=>{life.fill({hygiene:14,energy:3});life.save();return {text:'Fresh shirt, dry socks. You feel a stroke better already.',opts:bye};});
  const out=(go,to)=>{closeDialogue(false);const v=venue('club'),[x,z]=to||venueAt(v,v.go[0],v.go[1]);if(busy)return {text:'',opts:[]};busy=true;fadeTo(1,450);later(()=>{setMode('city');P.x=x;P.z=z;P.path=null;snapCam();busy=false;fadeTo(0,450);later(go,120);},500);return {text:'',opts:[]};};
  return openDialogue({who:'Reception',text:'Good to see you at the club. What can I set up?',options:[{label:'⛳ Tee time, all six holes',k:'r'},{label:'🏌️ A bucket on the range',k:'b'},{label:'🎾 A court and a partner',k:'t'},{label:'🧭 Where is everything?',k:'w'},{label:'Just looking around',end:true}]},op=>op.k==='r'?out(()=>golfer().start(1,{})):op.k==='b'?out(()=>golfer().start(1,{range:true})):op.k==='t'?{text:'Elena is on court one. What are you playing?',opts:TENNIS_OPTS.map(o=>({...o,m:1}))}:op.k==='hit'||op.k==='m'?out(()=>tennisGo(op),[CLUB.tennis[0].x,CLUB.tennis[0].z+8]):{text:'The lounge is straight ahead through the arch, with the terrace behind it. The Terrace Room is to the left of the lounge, the Nineteenth Hole to the right. Lockers are down the corridor on the right, the golf shop is just through here, and the washrooms are by the cloakroom on the left.',opts:bye});}
function uniAct(it,key){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);playAct(player,'use',1);const say=(who,text,label='Step back')=>openDialogue({who,text,options:[{label,end:true}]},()=>({text:''}));
  if(key==='unlibdesk')return openDialogue({who:'Librarian',text:'Welcome to the library. Keep your voice down and stay as long as you like.',options:[{label:'🧭 Where is everything?',k:'w'},{label:'🤫 Thank you',end:true}]},()=>({text:'The stacks are behind me through the arch on the left, special collections through the one on the right. Up the stairs: the gallery, the upper stacks, the map room and quiet study.',opts:[{label:'Thanks',end:true}]}));
  if(key==='uncard')return say('Card catalogue','Every book in the building, typed on a card. The drawer somebody left open is EM to EN: Emerson, Empire (city), Engines.');
  if(key==='undean')return openDialogue({who:'The dean',text:'Come in. Mind the papers, they are in an order only I understand.',options:[{label:'🧭 What is in the building?',k:'w'},{label:'👋 Just passing through',end:true}]},()=>({text:'The lecture theatre, chemistry and biology are down here, with the collections past the stairs. Physics, research and astronomy are one floor up. Keep climbing and you reach the roof: the glasshouse one way, the observatory the other.',opts:[{label:'Thanks',end:true}]}));
  if(key==='undino'||key==='unammo'||key==='unspec')return say(it.name,{'The dinosaur':'Five metres from its teeth to the tip of its tail, standing the way it ran. The plate says the students dug it out of the riverbank themselves.','The ammonite':'A sea creature turned to stone, coiled as neatly as a rope. The sea it swam in was right here.','Crystals and geodes':'Blue, red, green and gold, grown a hair at a time in the dark. Every one has a label in the same careful hand.','Fossils and eggs':'Two eggs that never hatched, a row of trilobites, and jars somebody sealed a hundred years ago.','Rocks and minerals':'The lower drawers hold the city itself, core by core: clay, sand, gravel, and the bedrock Empire Tower stands on.'}[it.name]||'Shelves of things pulled out of the ground and out of the sea, every one of them labelled.');
  const S=play.sim,who=S.me,R=()=>DEG.record(S,who),kid=()=>{const p=S.person(who);return p&&['child','baby','toddler'].includes(p.stage);},thanks=[{label:'Thanks',end:true}];
  if(Object.values(DEG.MAJORS).some(m=>m.use===key)){const c=new DEG.Class(S,key,who);if(!c.ok)return say(it.name,c.text,'OK');
    const show=pre=>{const a=c.ask();return {who:c.final?'Final exam':'Professor',text:(pre?pre+'<br><br>':'')+`<b>${a.n} of ${a.of}.</b> ${a.q}`,opts:[...a.opts.map(o=>({label:o,k:'a',v:o})),{label:'Leave the class',end:true}]};},f=show(c.final?'Ten questions. You need six.':'Good, you made it. Eyes on the board.');
    return openDialogue({who:f.who,text:f.text,options:f.opts},op=>{if(op.k!=='a'||c.ended)return {text:''};const r=c.answer(op.v),pre=r.ok?'✅ Right.':`❌ It is: ${r.a}.`;playAct(player,r.ok?'nod':'use',1);if(!r.over)return show(pre);const e=c.finish();sky.set(sky.hour+(c.final?90:50)/60);life.fill({energy:-8,fun:4});life.save();return {text:pre+'<br><br>'+e.text,opts:thanks};});}
  if(key==='unadmit'||key==='unenrol'){const say2=t=>({text:t,opts:thanks}),desk=key==='unadmit'?'Admissions':'Counsellor';if(kid())return say(desk,'You have a few birthdays to go first. The library is open to everybody, though.');
    const r=R(),menu=[];if(r.major)menu.push({label:'📋 How am I doing?',k:'how'},{label:`🚪 Leave ${DEG.MAJORS[r.major].name}`,k:'leave'});for(const [k,M] of Object.entries(DEG.MAJORS))if(k!==r.major&&!r.degrees.some(d=>d.major===k))menu.push({label:`${M.icon} ${r.major?'Switch to':'Study'} ${M.name}`,k:'pick',v:k});
    return openDialogue({who:desk,text:r.major?`Welcome back. ${DEG.report(S,who)}`:`Welcome to Empire University. A degree is ${DEG.CLASSES} classes and a final. Classes are $${DEG.TUITION}, free while you hold an A, and you get a room in one of the houses. What would you like to study?`,options:[...menu,{label:'Not today',end:true}]},op=>{
      if(op.k==='how')return say2(DEG.report(S,who));if(op.k==='leave')return {text:'Are you sure? Your classes so far will not be kept.',opts:[{label:'Yes, leave',k:'gone'},{label:'No, stay',end:true}]};if(op.k==='gone')return say2(DEG.leave(S,who).text);
      if(op.k==='pick'&&R().major)return {text:`You would start ${DEG.MAJORS[op.v].name} from the first class.`,opts:[{label:'Switch',k:'switch',v:op.v},{label:'Stay where I am',end:true}]};if(op.k==='switch')DEG.leave(S,who);const e=DEG.enrol(S,op.v,who);return say2(e.text+(e.ok?' '+DEG.report(S,who).replace(/^.*?room\: /,'Your room: '):''));});}
  if(key==='unpres'){const d=DEG.diploma(S,who);if(d){playAct(player,'cheer',3);later(()=>playAct(player,'wave',2.4),3100);life.fill({fun:30,social:15});return say('The president',`Stand up straight, this is the good part. ${S.name(who)}, by the authority of Empire University: ${d.M.name}, grade ${d.g}. Congratulations. High Table has a chair for you now.`,'Thank you');}
    const r=R();return say('The president',r.major?`I read your file. ${DEG.report(S,who)} Come and see me when you have passed your final.`:r.degrees.length?'One of ours. The door is open to you any time.':'Every name on that wall started at the admissions desk, just past the front doors.');}
  if(key==='unpost'){const r=R(),t=DEG.report(S,who),house=DEG.HOUSES.find(h=>h.id===(venues.open&&venues.open.id));return say('Post box',t?(r.hall&&house&&r.hall!==house.id?`This is ${house.name}; your box is over in ${DEG.HOUSES.find(h=>h.id===r.hall).name}. They forwarded your card: `:'Your card from the registrar: ')+t:'Empty. Students get a box when they enrol, at Founders Hall.');}
  if(key==='unhigh')return R().degrees.length?openDialogue({who:'Steward',text:'Good evening. Graduates dine up here. Your chair is by the candles.',options:[{label:'🕯 Take your seat',k:'eat'},{label:'Not tonight',end:true}]},()=>{later(()=>{closeDialogue();useFixture(it,'unfeast');},50);return {text:'Right this way.'};}):say('Steward','High Table is for professors and graduates. The long tables are open to everybody, and the food is the same.');
  return say(it.name,{'The university charter':'“For the teaching of anyone willing to work.” Twelve signatures, and one of them is only an X.','The first diploma':'Class of 1894. There were four graduates, and the ink ran where somebody’s thumb was still wet.','Letters home':'“Dear Mama, I passed.” That is the whole letter. It is the most read thing in the building.','The founders’ Bible':'Worn soft at Proverbs. The first class met around it, before there were desks.','The Burrus Bible':'A hand-lettered Bible, open at Mark 11, the capitals in red, blue and gold. The plate says it was given by the first Burrus to teach here.','Rare books':'The university charter, 1891, with its red wax seal, beside the first book the college press ever printed.','Maps and seals':'A chart of the river from before there was a city on it. Somebody has marked one bend: “good ground, build here”.','Field notebooks':'Muddy at the corners, full of sketches. The last page says only: “found the skull”.','Old maps':'The city as it was drawn in 1902. Three streets, a landing, and a square left empty for something tall.'}[it.name]||'Old paper, good ink.');}
// into the hospital from anywhere: a ward bed after a collapse, the birthing room for a birth
function toHospital(pick,msg,after){if(busy||P.mode==='cave'||inLab())return false;if(drive.driving)drive.getOut({quiet:true});const go=()=>{enterVenue('hospital',pick);status(msg,4600);if(after)later(after,1500);};
  if(area==='midtown')go();else goArea({...TRAVEL.hospital,label:'Empire General'},{msg:'🚑 Off to Empire General.'}).then(ok=>{if(ok)later(go,300);});return true;}
const toWard=()=>toHospital(o=>o.beds[Math.floor(Math.random()*o.beds.length)],'🏥 You wake up on the ward at Empire General.',()=>{playAct(player,'getup',2.5);later(()=>playAct(player,'tired',4),2600);});
function toCell(hours){if(busy||P.mode==='cave'||inLab())return;if(drive.driving)drive.getOut({quiet:true});const go=()=>{enterVenue('police',Math.floor(Math.random()*3));status(`🚔 Locked up for ${hours} hours. Tap the cell door: pay bail or do the time.`,5200);};
  if(area==='city')return go();goArea({...TRAVEL.police,label:'the precinct'},{msg:'🚔 Off to the precinct.'}).then(()=>later(go,300));}
function enterHome(id='tarell',at){if(busy)return;busy=true;doorHand();if(APTS[id])apts.build(id);if(homes[id]&&homes[id].furnishNow)homes[id].furnishNow();status(id==='nb'||id==='vn'?homes[id].title+'.':APTS[id]?APTS[id].name+'.':id==='dion'?"Dion's house.":homes[id].plan&&homes[id].title?homes[id].title+'.':id==='garage'?'Your garage.':homes[id].physical?'Up to the penthouse.':'Welcome home.');fadeTo(1,500);later(()=>{home=homes[id];P.home=id;if(home.setFloor)home.setFloor(at&&at[2]!=null?at[2]:home.spawn.floor||0);setMode('home');P.x=at?at[0]:home.spawn.x;P.z=at?at[1]:home.spawn.z;P.yaw=home.spawn.yaw!=null&&!at?home.spawn.yaw:id==='vn'?(at?0:Math.PI):at?-Math.PI/2:Math.PI;P.path=null;snapCam();fadeTo(0,600);busy=false;},650);}
// up and down the stairs (owner, 2026-12-17: "animation for everything possible"): he walks the flight, a tread at a time, his height
// following the steps from one floor to the other; the upper floor shows as he starts up and the lower one takes over when he's down
// go to another floor of this home by the stairs (one flight at a time), then do `then`: what a tap on a floor he isn't on does
const offFloor=fl=>P.mode==='home'&&fl!=null&&!!(home&&home.floors)&&fl!==home.floor;
function goFloor(to,then){if(!offFloor(to)){if(then)then();return true;}const ps=home.stairPoints(),from=home.floor,prev=new Map([[from,null]]),Q=[from];
  while(Q.length&&!prev.has(to)){const f=Q.shift();for(const s of ps)if(s.floor===f&&!prev.has(s.to)){prev.set(s.to,s);Q.push(s.to);}}
  let s=prev.get(to);while(s&&s.floor!==from)s=prev.get(s.floor);
  if(!s||!walkTo(s.go[0],s.go[1],()=>climb(s,()=>goFloor(to,then)))){status("Can't find a way there from here.");return false;}
  status(s.flight&&s.flight.at(-1)[2]>s.flight[0][2]?'Heading upstairs…':'Heading downstairs…',1600);return true;}
function climb(it,then){if(busy||!home.setFloor)return;const fl=it.flight;
  if(!fl){busy=true;fadeTo(1,350);later(()=>{home.setFloor(it.to);P.x=it.land[0];P.z=it.land[1];P.path=null;snapCam();fadeTo(0,450);busy=false;if(then)then();},380);return;}
  const y0=home.floorY,e=fl.at(-1),up=e[2]>fl[0][2];busy=true;P.path=null;if(up)home.setFloor(it.to);
  P.climb={pts:[[P.x,P.z,y0],...fl,[it.land[0],it.land[1],e[2]]],i:0,to:it.to,up,then};status(up?'Upstairs…':'Downstairs…',1400);}
function climbStep(dt){const C=P.climb;let left=(C.i<C.pts.length-2&&C.i>0?1.25:2.6)*dt;
  while(left>0&&C.i<C.pts.length-1){const a=[P.x,P.z,P.climbY],b=C.pts[C.i+1],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
    if(d<1e-4){C.i++;P.climbY=b[2];continue;}const s=Math.min(left,d),k=s/d;P.x+=dx*k;P.z+=dz*k;
    const A=C.pts[C.i],tot=Math.hypot(b[0]-A[0],b[1]-A[1])||1,f=1-Math.hypot(b[0]-P.x,b[1]-P.z)/tot;P.climbY=A[2]+(b[2]-A[2])*f;
    let ty=Math.atan2(dx,dz),df=((ty-P.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;P.yaw+=df*Math.min(1,dt*10);left-=s;if(s>=d-1e-6){C.i++;P.climbY=b[2];}}
  if(C.i>=C.pts.length-1){const then=C.then;P.climb=null;P.climbY=null;home.setFloor(C.to);const nn=home.nav.nearest(P.x,P.z,6);if(nn){P.x=nn[0];P.z=nn[1];}busy=false;status(C.up?'Upstairs.':'Downstairs.',1400);if(then)then();}}
function leaveHome(){if(busy)return;doorHand();if(home.exit){busy=true;fadeTo(1,500);later(()=>{setMode('city');const e=home.exit;P.x=e.x;P.z=e.z;P.yaw=e.yaw||0;P.path=null;snapCam();fadeTo(0,600);busy=false;},650);return;}
  busy=true;fadeTo(1,500);later(()=>{setMode('city');const dn=P.home==='dion';P.x=dn?DION_HOUSE.door[0]:HOUSE.door[0];P.z=dn?DION_HOUSE.door[1]-2.6:HOUSE.door[1]+2.4;P.yaw=dn?Math.PI:0;P.path=null;snapCam();fadeTo(0,600);busy=false;},650);}
function snapCam(){lookIn();cam.loose=false;cam.fly=false;cam.mine=false;cam.w=1;cam.wish=0;cam.ph=0;const t=P;cam.tx=t.x;cam.tz=t.z;cam.ty=baseY()+1;cam.sx=cam.tx;cam.sy=cam.ty;cam.sz=cam.tz;}

// ---- input
const ptrs=new Map();let drag=null,downAt=0,prevDown=null;const two=new TwoFingers();
// Free camera (owner, 2026-12-13: "I don't like how the camera is locked on me, I should be able to go wherever with the
// camera"): one finger drags the view around (the camera stops following him until ◎ or a new place), two fingers pinch to
// zoom, twist to turn and slide up/down to tilt; with a mouse, left-drag moves, right-drag turns. cam.px/pz = where it looks.
function panBy(dx,dy){cam.hand=(cam.hand||0)+1;loosen();const k=cam.dist*.0021,sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);
  cam.px+=(-cy*dx-sy*dy)*k;cam.pz+=(sy*dx-cy*dy)*k;if(hb&&hb.on)return hb.bound();holdView();}
function follow0(){lookIn();cam.loose=false;cam.fly=false;cam.mine=false;if(cam.wish&&cam.dist===cam.wishTo)cam.dist=cam.wish;cam.wish=0;if(cam.pitch<.2)cam.pitch=.35;camClear.release();if(P.mode==='home'&&home.setView)home.setView(null);}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{try{canvas.setPointerCapture(e.pointerId);}catch(_){}ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false});downAt=performance.now();
  if(hb&&hb.on&&hb.drag&&ptrs.size>1){hb.drag=null;if(hb.held)hb.let();hb.draw0=hb.draw1=hb.pull=null;hb.marks();}   // a second finger is the camera
  if(hb&&hb.on&&ptrs.size===1&&!(e.pointerType==='mouse'&&(e.button||e.shiftKey))&&hb.down(e.clientX,e.clientY)){drag={hb:true};prevDown=null;return;}
  if(doomP&&doomP.on){if(ptrs.size===1&&!(e.pointerType==='mouse'&&e.button))doomP.down(e.clientX,e.clientY);else doomP.drop();}   // the chess table: a piece goes where the finger takes it
  if(ptrs.size===1){// owner, 2026-12-13: "1 click hold to drag, double click hold to rotate camera" (mouse or finger); right / middle / shift-drag turn too
  const now=performance.now(),dbl=prevDown&&now-prevDown.t<380&&Math.hypot(e.clientX-prevDown.x,e.clientY-prevDown.y)<36;prevDown=dbl?null:{t:now,x:e.clientX,y:e.clientY};
  const turn=dbl||(e.pointerType==='mouse'&&(e.button===1||e.button===2||e.shiftKey));const pid=turn?null:pickPersona(e.clientX,e.clientY);drag={pid,turn};if(e.button===1)e.preventDefault();}else{drag=null;const [a,b]=[...ptrs.values()];two.start(Math.hypot(a.x-b.x,a.y-b.y),Math.atan2(b.y-a.y,b.x-a.x),(a.y+b.y)/2);}});
canvas.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p){if(hb&&hb.on&&e.pointerType==='mouse')hb.hover(e.clientX,e.clientY);return;}const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(Math.hypot(p.x-p.sx,p.y-p.sy)>9)p.moved=true;
  if(ptrs.size===2){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y),an=Math.atan2(b.y-a.y,b.x-a.x),my=(a.y+b.y)/2;
    const r=two.move(d,an,my);if(r.zoom!==1)zoomBy(r.zoom);if(r.turn||r.tilt)turnBy(r.turn,r.tilt*.0045);return;}
  if(doomP&&doomP.on&&ptrs.size===1&&doomP.move(e.clientX,e.clientY))return;
  if(!p.moved||!drag)return;
  if(drag.hb)return hb.drag1(e.clientX,e.clientY);
  if(drag.pid&&P.mode==='office'&&AI[drag.pid].state!=='follow'){const a=AI[drag.pid];if(a.state!=='held'){a.state='held';a.sit=false;a.path=null;a.act='Being moved';selectPersona(drag.pid);}const h=planeHit(e.clientX,e.clientY,OFFY);if(h){const x=clamp(h.x,11.6,38.4),z=clamp(h.z,-34.4,-17.6),n=office.nav.at(x,z)?[x,z]:office.nav.nearest(x,z,8);if(n){a.x=n[0];a.z=n[1];}}}
  else if(drag.turn||fights())turnBy(-dx*.0065,dy*.0045);
  else panBy(dx,dy);});
const up=e=>{const p=ptrs.get(e.pointerId);if(!p)return;ptrs.delete(e.pointerId);if(doomP&&doomP.on){if(e.type==='pointercancel')doomP.drop();else if(doomP.up(p.x,p.y)){drag=null;return;}}if(drag&&drag.hb){drag=null;if(e.type==='pointercancel'){hb.drag=null;hb.let();}else if(hb.drag)hb.up(p.x,p.y);return;}
  if(drag&&drag.pid&&AI[drag.pid].state==='held'){const a=AI[drag.pid];const nn=office.nav.nearest(a.x,a.z,8);if(nn){a.x=nn[0];a.z=nn[1];}a.state='idle';a.wait=6;a.act='Standing around, wondering why';a.path=null;status(PERSONAS[a.id].name+' dropped. They will head back soon.');}
  else if(!p.moved&&ptrs.size===0)handleTap(p.x,p.y);if(ptrs.size===0)drag=null;if(ptrs.size<2)two.end();};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
canvas.addEventListener('wheel',e=>{e.preventDefault();let d=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1);if(e.ctrlKey)d*=3;
  d=clamp(d,-120,120);zoomBy(Math.exp(d*.0012));},{passive:false});
// the level switcher (owner, 2026-12-19: "the tools on the right side of screen should have a level switcher like sims"): up / down show
// another floor of the home while he stays where he is; the number is the floor on screen, gold when it isn't his. Tap something on
// that floor and he takes the stairs to it. The target button goes back to his floor.
function setLevel(d){if(P.mode!=='home'||!home.setView)return;const n=home.floors.length,v=Math.max(0,Math.min(n-1,viewFl()+d));if(v===viewFl())return;home.setView(v);lvSync();
  status('Level '+(v+1)+(v===home.floor?' · your floor':' · tap anywhere to go there'),1600);}
let lvKey=null;function lvSync(){const on=P.mode==='home'&&!!home&&!!home.floors&&home.floors.length>1,v=on?viewFl():0,k=on?v+'/'+home.floor+'/'+home.floors.length:'one';if(k===lvKey)return;lvKey=k;$('levels').hidden=false;   // always there; one level = nothing to switch
  $('levels').classList.toggle('one',!on);if(!on){$('lvN').textContent=1;$('levels').classList.remove('away');$('lvUp').disabled=$('lvDn').disabled=true;return;}
  $('lvN').textContent=v+1;$('levels').classList.toggle('away',v!==home.floor);$('lvUp').disabled=v>=home.floors.length-1;$('lvDn').disabled=v<=0;}
$('lvUp').onclick=()=>setLevel(1);$('lvDn').onclick=()=>setLevel(-1);
$('bWalls').onclick=()=>WALLS.set(WALLS.mode+1);WALLS.set(WALLS.mode,true);
addEventListener('keydown',e=>{if(/INPUT|TEXTAREA/.test((e.target&&e.target.tagName)||''))return;if(e.key==='PageUp'){WALLS.set(Math.max(0,WALLS.mode-1));e.preventDefault();}else if(e.key==='PageDown'){WALLS.set(Math.min(2,WALLS.mode+1));e.preventDefault();}});
$('zIn').onclick=()=>zoomBy(.8);$('zOut').onclick=()=>zoomBy(1.25);$('rL').onclick=()=>cam.yaw+=.5;$('rC').onclick=()=>{follow0();status('Camera back on you.',1400);};$('rR').onclick=()=>cam.yaw-=.5;
$('bTime').onclick=()=>{if(sky.real){const w=sky.wx;status(fmtClock()+' Eastern'+(w.temp!=null?' · '+w.temp+'°F':'')+(w.label?' · '+w.label:'')+' in Waldorf, MD',3600);return;}const t=[7,12,18.6,22.5];const n=t.find(x=>x>sky.hour+.2)??t[0];sky.set(n,true);status('Time: '+fmtClock());};
// Tower: in the city he walks to the elevator as before; from anywhere else it's the loading screen to the tower's doors.
$('bTower').onclick=()=>{if(busy||!himNow())return;if(P.mode==='city'&&area==='city'){walkTo(25,-10.6,()=>act('tower'));status('Walking to the Empire Tower…');}else if(P.mode==='office')walkTo(office.elev.go[0],office.elev.go[1],()=>act('elev'));else wayTo('tower');};
// Home: from another area it is a waypoint to his front door (owner, 2026-12-23: no teleporting; it was a jump until then);
// in the suburbs he walks the few steps in; at home it takes him out the door.
// anyone in Dion's household goes home to Dion's
$('bHome').onclick=()=>{if(busy)return;if(life.guest&&P.mode!=='home'&&play.sim.homeless())return play.ui.pickHome(play.sim.person(life.s.player).home);const dn=life.s.player==='dion'||((play&&play.sim.person(life.s.player))||{}).home==='dion';if(P.mode==='home'){if(!home.door){const l=amen.spots.find(q=>q.area==='home:'+P.home&&q.use==='stlift');return l&&walkTo(l.go[0],l.go[1],()=>stephAct(l,'stlift'));}if(home.door.floor!=null&&home.door.floor!==home.floor)return leaveHome();const g=home.door.go||[home.door.x,home.door.z-.7];return walkTo(g[0],g[1],()=>act('hdoor'));}
  if(P.mode==='city'&&area==='empirewood'&&dn&&Math.hypot(P.x-DION_DOOR.go[0],P.z-DION_DOOR.go[1])<60){status("Heading in to Dion's…",2400);if(walkTo(...DION_DOOR.go,()=>act('dion')))return;}
  {const pl=myPlace();if(pl){const l=pl.live;if(P.mode==='city'&&area===pl.area&&Math.hypot(P.x-l.go[0],P.z-l.go[1])<60){status('Heading home…',2400);if(walkTo(l.go[0],l.go[1],()=>goInOwn(ownHouse(pl.kind))))return;}miniMap.set({x:l.go[0],z:l.go[1],name:'Home'});return;}if(play.sim.homeless(life.s.player)){play.ui.pickHome((play.sim.person(life.s.player)||{}).home);return;}}
  // his penthouse: walk to the tower door if he's downtown near it, else the loading screen to it
  if(!dn&&P.mode==='city'&&area==='city'&&Math.hypot(P.x-PENT.door[0],P.z-PENT.door[1])<60){status('Heading home…',2400);if(walkTo(PENT.door[0],PENT.door[1]+2.2,()=>act('pent')))return;}
  wayTo(dn?'dion':myHomeId()==='mansion'||APTS[myHomeId()]?myHomeId():'home','Home');};
// the Places button opens the whole world on one map (owner, 2026-12-22); every place on it is a pin to tap. The list stays for the phone's Map app.
// the map is the world plan he approved (2026-12-22). A built place's pin takes him there; a coming one says so.
const PIN_GO={'Gotham':'gothcity','The Savage Land':'savage','Country club & golf':'club','Empire Tower':'tower','Police Precinct':'police','Empire General Hospital':'hospital','Empire International':'airport','Westgate Mall':'mall','Empire Motorcars':'motorcars','Kingsway Customs':'kingsway','Neon District Auto Lab':'neonlab','Dockside Motorworks':'dockside','Ocean Drive Auto':'oceandrive','Nightshade Garage':'nightshade','The Velvet Crown':'crown','Afterglow':'glow','Lyman Records':'label','Westgate Motors':'westgatecars','Empire Arms':'arms','Eastside Avenue':'esavenue','Greater Hope Baptist':'eschurch','Eastside Rec & court':'escourt','Empire University':'university','Container port':'terminal','The Boathouse':'boathouse','Lake Serene beach':'lakebeach','Fort Empire':'fort','Empire Beach':'beach','Empire Works':'works',"Dockworkers' Hall":'dockhall','Riverside Elementary':'elementary','Empire High':'high','The Studio':'studio','Your penthouse':'home','The park':'park','Your house':'suburbs','Chapel on the hill':'chapel',
  'Gatehouse':'empirewood',"S.T.E.P.H.A.N.I.E.'s house":'mansion',"Jackie's hillside house":'jackie','Wayne Manor':'wayne','The Batcave':'cave','Latveria town':'latveria',"Doom's castle":'keep'};
const ALL_PINS=[...PLAN.PINS.map(p=>({...p,go:PIN_GO[p.name]})),{name:"Dion's house",icon:'🏡',x:DION.x,z:DION.z,state:'built',go:'dion'},...APT_IDS.map(id=>({name:APTS[id].title,icon:'🏢',x:APTS[id].x,z:APTS[id].z,state:'built',go:id}))],MAP_PINS=[...ALL_PINS];   // MAP_PINS: the ones whoever is played has (whoGate)
const worldMap=new WorldMap({plan:PLAN,pins:MAP_PINS,net:NET,built:[AREAS.city.box,AREAS.midtown.box,AREAS.eastside.box,AREAS.courts.box,AREAS.alder.box,AREAS.press.box,AREAS.stadium.box,AREAS.trail.box,AREAS.airport.box,AREAS.westgate.box,AREAS.university.box,AREAS.port.box,AREAS.lakeside.box,AREAS.fort.box,AREAS.beach.box,AREAS.gothcity.box,AREAS.suburbs.box,AREAS.chapel.box,AREAS.gotham.box,AREAS.empirewood.box,AREAS.latveria.box,AREAS.marches.box,AREAS.savage.box],go:(id,p)=>wayTo(id,p&&p.name),mark:(x,z)=>wayAt(x,z),way:()=>miniMap.way&&{...miniMap.way,line:miniMap.line},
  here:()=>{const s=miniMap.spot();return s&&{x:s.x,z:s.z,yaw:P.mode==='city'?(drive.driving&&drive.car?drive.car.yaw:P.yaw):Math.PI};}});   // indoors: the door of the building he is in
window.__worldMap=worldMap;
// A place he picks is a waypoint, never a jump (owner, 2026-12-23: "Teleportation should not be a thing"). travel() below stays for the story's own
// moves (the hospital, the police, a flight he bought, the boat) and for stepping into somebody else he plays.
// indoors: the door of the building he is in, on ground he could stand on; the way from there is drawn from it
let inKey='',inAt=null,outAt=null;const doorNow=()=>{if(P.mode==='city')return null;const k=P.mode+'|'+(P.home||'')+'|'+area;if(k===inKey)return inAt;
  const e=P.mode==='home'&&home?home.exit:P.mode==='office'?target('tower'):P.mode==='cave'?target('wayne'):null;let s=e&&areaAt(e.x,e.z)===area?e:areaAt(P.x,P.z)===area?P:outAt&&areaAt(outAt.x,outAt.z)===area?outAt:null;
  if(!s){const n=AREAS[area]&&AREAS[area].entry;s=n||null;}if(s){const n=world.nav.nearest(s.x,s.z,30);inAt=n?{x:n[0],z:n[1]}:{x:s.x,z:s.z};}else inAt=null;inKey=k;return inAt;};
const miniMap=new MiniMap({P,door:doorNow,area:()=>area,exits:EXITS,areas:AREAS,areaAt,areaNear,maps:areaMaps,cam,driving:()=>drive.driving,heading:()=>drive.driving&&drive.car?drive.car.yaw:P.yaw,hidden:()=>busy||!!fights(),save:w=>{life.s.way=w;life.save();},saved:()=>life.s.way,toast:status,openMap:()=>worldMap.open(),blips:()=>mapBlips(),wanted:()=>!!(patrol&&patrol.law&&patrol.law.stars>0)});
// what the mini map marks round him; the places once a second, whatever moves every time
let blipT=0,blipL=[];function mapBlips(){const now=performance.now(),out=[];if(now-blipT>1000){blipT=now;blipL=MAP_PINS.filter(p=>p.state==='built'&&Math.abs(p.x-P.x)<260&&Math.abs(p.z-P.z)<260).map(p=>({x:p.x,z:p.z,icon:p.icon||'📍'}));
    if(gangs&&gangs.G)for(const g of gangs.G.list())for(const id of g.corners){const c=CORNERS.find(q=>q.id===id);if(c)blipL.push({x:c.at[0],z:c.at[1],color:g.color,r:4});}}
  out.push(...blipL);if(theft&&play)out.push(...theft.blips());const c=drive&&!drive.driving&&drive.parked&&drive.parked();if(c&&!c.garage&&c.area===area)out.push({x:c.x,z:c.z,icon:'🚗',color:'#f2c94c',rim:true});
  if(rides&&rides.r&&!rides.on)out.push({x:rides.r.c.x,z:rides.r.c.z,icon:'🚕',color:'#f2c94c',rim:true});if(patrol&&patrol.law&&patrol.law.stars>0){for(const o of patrol.cops)out.push({x:o.p.x,z:o.p.z,color:'#4f8cff'});for(const u of patrol.units)if(u.c)out.push({x:u.c.x,z:u.c.z,color:'#4f8cff',r:4.4});}if(patrol&&patrol.heli&&patrol.heli.on)out.push({x:patrol.heli.x,z:patrol.heli.z,icon:'🚁',color:'#4f8cff',rim:true});return out;}
const WAY_DOOR={cave:'wayne',lab:'mansion'};
function wayTo(id,name){if(!canGo(life.s.player,id)){id='city';name='';}const t=target(WAY_DOOR[id]||id)||(id==='marches'?target('keep'):null),n=name||(TRAVEL[id]&&TRAVEL[id].label)||(t&&t.label)||id;if(!t||t.mode!=='city')return false;
  if(P.mode==='city'&&area===areaOfPos(t)&&Math.hypot(P.x-t.x,P.z-t.z)<5)return status('You are already there.',1800),false;
  if(!miniMap.set({x:t.x,z:t.z,name:n}))return false;if(P.mode!=='city')status(`📍 ${n}. Head outside and follow the gold line on the mini map.`,3200);return true;}
function wayAt(x,z){const n=world.nav.nearest(x,z,20);return miniMap.set({x:n?n[0]:x,z:n?n[1]:z,name:'Your waypoint'});}
$('bPlaces').onclick=()=>{$('places').style.display='none';worldMap.toggle();};
for(const b of document.querySelectorAll('#places button[data-go]'))b.onclick=()=>{$('places').style.display='none';wayTo(b.dataset.go);};
$('bHelp').onclick=()=>$('help').style.display='block';$('hClose').onclick=()=>$('help').style.display='none';

const byName=Object.fromEntries(Object.values(PERSONAS).map(p=>[p.name.toLowerCase(),p.id]));
function mapJobs(j){const a=Array.isArray(j)?j:Array.isArray(j&&j.jobs)?j.jobs:[];return a.filter(x=>x&&typeof x==='object').map(x=>({persona:x.persona&&PERSONAS[x.persona]?x.persona:(byName[String(x.personaName||'').toLowerCase()]||'ara'),title:String(x.title||'Job').slice(0,60),percent:clamp(Number(x.percent)||0,0,100),step:String(x.current||x.step||'').slice(0,80)}));}
// ---- live jobs (optional external feed: ?jobs=<url> returning [{personaName|persona,title,percent,current}])
// The office board and each desk show what is REALLY running (his server's /workers and /jobs, the same list as his Telegram boards),
// never a made-up job (2026-12-19). Pulled while he is in the office; a list older than a minute is not shown as live.
const boardNames=Object.fromEntries(Object.entries(ROSTER).map(([k,v])=>[k,v.name]));let jobsAt=0,jobsBusy=false;
async function pullJobs(){if(jobsBusy||q.has('pretendjobs')||q.get('jobs'))return;if(!api.linked){jobs.setExternal([]);jobs.note='Link your server to see live jobs.';return;}
  jobsBusy=true;try{const [w,j]=await Promise.all([api.get('/workers',12000),api.get('/jobs',12000)]);
    const all=[...((w&&w.items)||[]).map(x=>({...x,persona:'jarvis'})),...((j&&j.items)||[])].filter(x=>x&&['running','queued'].includes(x.status));
    jobs.setExternal(all.map(x=>({persona:x.persona||'ara',title:String(x.title||'Job').slice(0,60),percent:clamp(Number(x.percent)||0,0,100),planning:x.percent==null,step:x.status==='queued'?'Waiting in line':String(x.current||x.progress||'').slice(0,80)})));jobs.note='';jobsAt=Date.now();}
  catch(e){if(Date.now()-jobsAt>60000){jobs.setExternal([]);jobs.note="Can't reach the server for live jobs.";}}finally{jobsBusy=false;}}
setInterval(()=>{if(P.mode==='office'&&!document.hidden&&himNow())pullJobs();},5000);setTimeout(pullJobs,1500);
if(q.get('jobs')){const pull=async()=>{try{const r=await fetch(q.get('jobs'));jobs.setExternal(mapJobs(await r.json()));}catch(e){}};pull();setInterval(pull,5000);}

// ---- social menu, the other playable character, the phone + HUD
const REALCHAT=new Set(Object.keys(ROSTER));   // every persona on his server (talkbox.js ROSTER)
// the real conversation is his alone: to anybody else they are a person in the city, with the words of the game
const chatOk=id=>himNow()&&REALCHAT.has(id);
const linesFor=L=>{const n=esc(String(nameOf(life.s.player)||'').split(' ')[0]),o={};for(const k in L)o[k]=typeof L[k]==='string'?L[k].replace(/Mr\. Burrus/g,n).replace(/, sir\b/g,''):L[k];return o;};
const escH=x=>String(x||'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
// the life sim's bond under the bars (married, dating, parent…) and its extra choices (romance steps, raising a child, teaming up)
function bondLine(t){const b=play&&play.sim.bondLabel(life.s.player,t.id);return b?`<div style="font-size:12px;color:#ff9ac0">${b}</div>`:'';}
function lifeExtras(t){return play?play.socialExtra(t).opts:[];}
function socialView(t,line){const o=socialOptions(life,t);o.splice(o.length-1,0,...lifeExtras(t));return{text:(line?`<div style="margin-bottom:6px">${line}</div>`:'')+relBars(life,t.id,t.name)+bondLine(t),opts:o};}
// the life steps (romance, raising a child, the lab) play on both bodies too (owner 2026-12-17: "animation for everything possible"):
// me / them = ACTS keys; a touch (hug, kiss) steps in and puts the hands on the other body like a social scene (contact.js)
const LIFE_ANIM={rom:{date:['wave','laugh'],steady:['hug','hug'],propose:['kneel','surprise'],marry:['kiss','kiss','cheer'],movein:['hug','hug'],intimate:['kiss','kiss'],baby:['hug','hug'],breakup:['angry','cry']},
  raise:{feed:['offer','eat'],cuddle:['hug','hug'],talk:['talk','listen'],walk:['kneel','cheer'],play:['laugh','cheer'],homework:['sitground','nodsit'],teach:['show','nod']},
  team:{patrol:['nod','foldarms'],lab:['use','surprise']}};
let touchScene=null;
// ---- getting intimate, base-Sims style (woohoo.js; owner 2026-12-17: no fade to black): both walk to the nearest bed, get in,
// the duvet comes up and wiggles, hearts float up, they get out. No bed close by = a long kiss and hug where they stand.
const woo=new Woohoo(scene);let wooEnd=null;
const wooHeads=()=>[player,woo.on&&woo.on.fig].filter(Boolean).map(fg=>{const h=headOf(fg);if(!h)return null;const v=new THREE.Vector3();h.getWorldPosition(v);return v;}).filter(Boolean);
function woohooScene(t,kind){const f=t.body&&t.body.fig;
  const beds=interactables().filter(it=>(it.k==='bed'||it.use==='sleep'||it.use==='bednap')&&it.box&&it.use!=='nap');let best=null,bd=1e9;
  for(const it of beds){const d=Math.hypot(it.x-P.x,it.z-P.z);if(d<bd){bd=d;best=it;}}
  if(!best||bd>45){if(f){const tx=t.body.x(),tz=t.body.z();P.yaw=Math.atan2(tx-P.x,tz-P.z);t.body.face(Math.atan2(P.x-tx,P.z-tz));if(t.body.hold)t.body.hold(8);playAct(f,'kiss',3);later(()=>playAct(f,'hug',3),3000);}
    playAct(player,'kiss',3);later(()=>playAct(player,'hug',3),3000);if(f&&TOUCH.kiss)touchScene={kind:TOUCH.kiss,fig:f,t:0,secs:3};status('💋 No bed close by: a long kiss instead.',3200);return;}
  busy=true;if(t.body&&t.body.hold)t.body.hold(30);
  const begin=()=>{const L=bedLayout(best.box,baseY());const back=best.go||[P.x,P.z];closeDialogue();
    P.path=null;P.onArrive=null;P.x=L.a.x;P.z=L.a.z;P.lift=L.lift;P.yaw=L.yaw;P.act={use:'woohoo'};playAct(player,'lie',10);if(f)playAct(f,'lie',10);
    woo.start(L,f,8);status(kind==='baby'?'💞 Trying for a baby…':'💞 …',3000);
    wooEnd=()=>{woo.stop();wooEnd=null;P.act=null;P.lift=0;stopAct(player);if(f)stopAct(f);P.x=back[0];P.z=back[1];P.yaw=L.yaw+Math.PI/2;busy=false;status('💕 That was nice.',2600);};};
  if(!walkTo(best.go?best.go[0]:best.x,best.go?best.go[1]:best.z,begin,.2))begin();}
function lifeAnim(t,op){if(op.rom==='intimate'||op.rom==='baby'){woohooScene(t,op.rom);return;}const k=op.rom?['rom',op.rom]:op.raise?['raise',op.raise]:op.team?['team',op.team]:null;const fl=op.rom&&/^flirt:/.test(op.rom)&&STYLES[op.rom.slice(6)];const a=fl?[fl.me,fl.ok]:op.rom&&/^outing:/.test(op.rom)?['wave','laugh']:k&&LIFE_ANIM[k[0]][k[1]];if(!a||!player)return;
  const f=t.body&&t.body.fig,secs=3;const tch=f&&a[0]===a[1]&&TOUCH[a[0]];
  if(f){const tx=t.body.x(),tz=t.body.z();let dx=P.x-tx,dz=P.z-tz,d=Math.hypot(dx,dz)||1;const want=tch?(a[0]==='kiss'?.5:.62):1.1;
    const nav=navFor(),nx=tx+dx/d*want,nz=tz+dz/d*want;if(!nav||nav.at(nx,nz)||want<d){P.x=nx;P.z=nz;}P.path=null;P.yaw=Math.atan2(tx-P.x,tz-P.z);t.body.face(Math.atan2(P.x-tx,P.z-tz));if(t.body.hold)t.body.hold(secs+20);}
  playAct(player,a[0],secs);if(f)playAct(f,a[1],secs);if(tch)touchScene={kind:tch,fig:f,t:0,secs};
  if(a[2])later(()=>{playAct(player,a[2],2.2);if(f)playAct(f,a[2],2.2);},secs*1000);}
// ---- what we talked about, and what they have for him (owner, 2026-12-19): the pie menu's first two sections for every real
// persona. Both come from the server (cityTalk.js): topics out of his real conversation with them wherever it happened, and what
// they already sent him (brief, news, alerts), read here in the game. crew.js adds what he'd ask each of them for.
const talkCache={};
function talkAbout(id){const c=talkCache[id]||(talkCache[id]={j:null,at:0,p:null});
  if(!c.p&&api.linked&&Date.now()-c.at>15000)c.p=api.get('/game/talkabout/'+id,25000).then(j=>{c.j={topics:(j&&j.topics)||[],items:(j&&j.items)||[]};c.at=Date.now();},e=>{c.err=e.message;c.at=Date.now();console.warn('talkabout failed',id,e.message);}).finally(()=>{c.p=null;});return c;}
const talkOpts=id=>{if(!chatOk(id))return[];talkAbout(id);return[{label:'🧠 What we talked about',k:'social',at:'topics'},{label:'📋 Updates',k:'social',at:'updates'}];};
function talkSections(t){const id=t.persona;if(!t.real||!chatOk(id))return[];const c=talkAbout(id),load=!c.j&&!!c.p;
  const tops=((c.j&&c.j.topics)||[]).map((x,i)=>({key:'topic:'+i,label:x.label,say:x.say,color:'#ffd24a'}));
  const got=((c.j&&c.j.items)||[]).map(x=>({key:'item:'+x.id,label:x.label,hint:agoWord(x.t),item:x,color:'#63e6be'})),have=got.some(x=>/Morning brief/.test(x.label));
  const asks=((CREW[id]||{}).asks||[]).filter(a=>!(have&&/Morning brief/.test(a[0]))).map((a,i)=>({key:'ask:'+i,label:a[0],say:a[1],color:'#8fc8ff'}));
  const ups=[...got.slice(0,Math.max(3,8-asks.length)),...asks];
  return[{key:'topics',label:'🧠 What we talked about',color:'#ffd24a',hint:load?'loading…':tops.length?'':'nothing yet',items:tops.length?tops:undefined,none:!tops.length},
    ...(ups.length?[{key:'updates',label:'📋 Updates',color:'#63e6be',items:ups}]:[])];}
const agoWord=t=>{const m=Math.max(1,Math.round((Date.now()-t)/60e3));return m<60?m+' min ago':Math.round(m/60)+' h ago';};
// someone with no body here (J.A.R.V.I.S.'s button, anyone in the phone's Contacts): the same two sections, Speak and Call
function crewPie(id,el=null){const R=ROSTER[id];if(!R||!himNow())return;const t={id:'crew:'+id,name:R.name,real:true,persona:id},r=el&&el.getBoundingClientRect(),build=()=>talkSections(t);pie.onClose=null;pie.who=t.id;
  const own=build(),c=talkCache[id];if(c&&c.p)c.p.then(()=>{if(pie.open&&pie.who===t.id)for(const s of build())pie.update(s.key,{items:s.items,hint:s.hint,none:s.none});});
  pie.show({x:r?r.left+r.width/2:innerWidth/2,y:r?r.top+r.height/2:innerHeight/2,title:t.name,items:[{key:'speak',label:'🗣 Speak',color:'#ffd24a'},...own,{key:'call',label:'📞 Call',color:'#7ee0a8'}]},op=>{
    if(op.key==='speak')speakWith(id);else if(op.key==='call'){ui.openPhone('contacts');ui.contactCard('persona:'+id);const b=document.getElementById('cCall');if(b)b.click();}
    else if(op.say)speakWith(id,null,op.say);else if(op.item)showItem(t,op,null);else status(op.hint==='loading…'?'One second, still pulling it up…':`Nothing yet. Talk to ${t.name} here, in the app or on Telegram and it shows up here.`,3600);});}
// something they already sent him, whole, right here: read it, have them read it out, or get into it with them
function showItem(t,x,base){const it=x.item,back=()=>{hush();later(()=>{closeDialogue('keep');base?socialPie(t,base):crewPie(t.persona);},10);return{text:'',opts:[]};};
  openDialogue({who:t.name+' · '+escH(it.label)+' · '+agoWord(it.t),text:`<div style="max-height:38vh;overflow:auto;white-space:pre-wrap">${escH(it.text)}</div>`,options:[...(inApp()?[{label:'🔊 Read it to me',k:'read'}]:[]),{label:'🗣 Talk about it',k:'talk'},{label:'Back',k:'back'},{label:'Goodbye',end:true}]},
    op=>{if(op.k==='read'){sayOut(t.persona,it.text.slice(0,6000));return{text:`<div style="max-height:38vh;overflow:auto;white-space:pre-wrap">${escH(it.text)}</div>`};}if(op.k==='talk'){hush();later(()=>{closeDialogue('speak');speakWith(t.persona,t.at||null,`Let's talk about this one you sent me: "${it.label.replace(/^\W+/,'')}".`);},10);return{text:'',opts:[]};}return back();});}
function withSocial(t,h,base){setPartner(t);if(base&&!base.h)base.h=h;const f=op=>{if(op.k==='social'){later(()=>{closeDialogue('keep');socialPie(t,base,op.at);},10);return{text:'',opts:[]};}if(op.social){later(()=>{closeDialogue('keep');playSocial(t,op.social,base);},10);return{text:'',opts:[]};}if(play&&(op.rom||op.raise||op.team)){lifeAnim(t,op);return socialView(t,escH(play.socialPick(t,op)));}
  if(op.real){later(()=>{closeDialogue('speak');speakWith(t.persona,t.at||null);},10);return{text:'',opts:[]};}if(op.back)return{text:base.text,opts:base.options};return h(op);};f.social={t,base};return f;}
// ---- the people pie menu and the social scene (owner, 2026-12-13): Friendly / Romance / Mean / Other round the person; the pick
// plays out on both of them (anim.js: a real clip each, facing each other at the distance it needs), then the outcome and meters.
const backTo=(t,base)=>openDialogue({...base},withSocial(t,base.h||(()=>({text:''})),base));
function socialPie(t,base,at=null){setPartner(t);const b=t.body,sp=b?screenOf(b.x(),(b.y?b.y():yFor(P.mode,b.x(),b.z()))+1.7,b.z()):{x:innerWidth/2,y:innerHeight/2};
  if(b&&b.hold)b.hold(30);if(base){backTo(t,base);if(at)later(()=>pie.pick(at),0);return;}
  const items=socialItems(t);pie.onClose=null;pie.who=t.id;if(at){const s=items.find(i=>i.key===at&&i.items);if(s)later(()=>pie.pick(at),0);}
  pie.show({x:sp.x,y:sp.y,title:t.name,items},op=>socialDo(t,base,op));fillTalk(t);}
// what they talked about, once it has loaded
function fillTalk(t){const c=talkCache[t.persona];if(talkSections(t).length&&c&&c.p)c.p.then(()=>{if(pie.open&&pie.who===t.id)for(const s of talkSections(t))pie.update(s.key,{items:s.items,hint:s.hint,none:s.none});});}
// everything he can do with someone, by kind
function socialItems(t){
  const items=socialGroups(life,t).map(g=>({label:g.label,color:g.color,key:g.k,items:g.items.map(i=>({key:i.key,label:i.label,hint:i.chance>=.75?'likely':i.chance>=.45?'maybe':'long shot',color:g.color}))}));
  const ex=lifeExtras(t),grp=(g)=>ex.filter(x=>x.group===g),rest=ex.filter(x=>!x.group),mk=(L,c)=>L.map((x,i)=>({key:'life:'+(x.rom||x.raise||x.team||i),label:x.label,lifeOp:x,color:c}));
  // flirting (how drawn they are to him in the title) and dates at places that suit them get their own menus (romance.js)
  let att=null;try{if(play&&grp('flirt').length)att=play.sim.attractionTo(t.id);}catch(e){}
  if(grp('flirt').length)items.push({label:'😘 Flirt'+(att?' · '+att.word:''),color:'#ff7ab0',key:'flirt',items:mk(grp('flirt'),'#ff7ab0')});
  if(grp('date').length)items.push({label:'🌆 Take on a date',color:'#c58bff',key:'dates',items:mk(grp('date'),'#c58bff')});
  if(rest.length)items.push({label:'💞 Life',color:'#ff9ac0',key:'life',items:mk(rest,'#ff9ac0')});
  if(t.persona==='stephanie'&&play)items.push({key:'robots',label:'🤖 Buy a robot',color:'#7fd3ff'});
  if(play&&play.sim&&play.sim.person(life.s.player)){const L=Things.listOf(play.sim.person(life.s.player));if(L.length)items.push({key:'gifts',label:'🎁 Give something',color:'#ffb86b',items:L.slice(0,12).map((x,i)=>({key:'gift:'+i,label:Things.iconOf(x)+' '+x.n+((x.q||1)>1?` ×${x.q}`:''),color:'#ffb86b'}))});}
  if(t.real)items.push({key:'speak',label:'🗣 Speak',color:'#ffd24a'});
  items.unshift(...talkSections(t));return items;}
function socialDo(t,base,op){if((op.key==='speak'||op.say||op.item)&&!himNow())return;if(op.key&&op.key.startsWith('gift:')){giveThing(t,Number(op.key.slice(5)));return;}if(op.key==='robots'){robotShop();return;}if(op.key==='speak'){speakWith(t.persona,t.at||null);return;}if(op.say){speakWith(t.persona,t.at||null,op.say);return;}if(op.item){showItem(t,op,base);return;}if(op.none){status(op.hint==='loading…'?'One second, still pulling it up…':`Nothing yet. Talk to ${t.name} here, in the app or on Telegram and it shows up here.`,3600);later(()=>socialPie(t,base),10);return;}if(op.lifeOp){lifeAnim(t,op.lifeOp);const v=socialView(t,escH(play.socialPick(t,op.lifeOp)));openDialogue({who:t.name,text:v.text,options:v.opts},withSocial(t,o=>({text:o.text||''}),base));return;}playSocial(t,op.key,base);}
function playSocial(t,key,base,roll){if(busy||socialBusy)return;setPartner(t);const b=t.body;
  const r=runSocial(life,t,key,roll===undefined?Math.random():roll);if(!r)return;
  if(key==='fight'||key==='shove'){health.fight(P,t.ent||{},r.ok,key==='shove');if(life.me)life.me.hp=P.hp;if(key==='fight')toast(`${r.ok?'You won':'You lost'} the fight. Health ${Math.round(P.hp)}`,2600,{title:'Ouch'});}   // fights hurt (health.js)
  const scene0={key,fig:b&&b.fig};const done=()=>{if(socialBusy!==scene0&&socialBusy)return;const live=socialBusy===scene0;socialBusy=null;stopAct(player);if(b&&b.fig)stopAct(b.fig);if(b&&b.hold)b.hold(25);
    const d={who:t.name,text:`<div style="margin-bottom:6px">${r.line}</div>`+relBars(life,t.id,t.name)+bondLine(t),options:[{label:'💬 Social…',k:'social'},...(t.real?[{label:'🗣 Speak',k:'speak',real:true}]:[]),{label:'Goodbye',end:true}]};
    if(live)openDialogue(d,withSocial(t,op=>({text:op.text||''}),base||d));};
  if(!b||!b.fig){status(r.line,3200);socialBusy=scene0;return done();}
  // stand facing each other at the distance this one needs (a hug and a kiss are close, a high five an arm's length)
  const tx=b.x(),tz=b.z();let dx=P.x-tx,dz=P.z-tz,d=Math.hypot(dx,dz);if(d<.05){dx=0;dz=1;d=1;}
  const nx=tx+dx/d*r.dist,nz=tz+dz/d*r.dist,nav=navFor();if(!nav||nav.at(nx,nz)||r.dist<d){P.x=nx;P.z=nz;}
  P.path=null;P.onArrive=null;P.act=null;P.yaw=Math.atan2(tx-P.x,tz-P.z);b.face(Math.atan2(P.x-tx,P.z-tz));if(b.hold)b.hold(r.secs+30);
  const both=['hug','kiss','highfive','angry','phone','dance','wave'].includes(r.them)&&r.them===r.me;
  // a persona sitting at a desk stands up first (her sit-exit clip), so the scene starts once she's on her feet
  const rb=b.fig.userData.rigged,wait=rb&&rb.state&&rb.state.phase!=='stand'?1.7:0;
  const go=()=>{if(socialBusy!==scene0)return;if(both&&TOUCH[r.me])scene0.touch={kind:TOUCH[r.me],fig:b.fig,t:0,secs:r.secs};playAct(player,r.me,r.secs);playAct(b.fig,both?r.them:'listen',both?r.secs:r.secs*.4);
    if(!both)later(()=>{if(socialBusy===scene0)playAct(b.fig,r.them,r.secs*.75);},r.secs*400);};
  socialBusy=scene0;if(wait){playAct(player,'listen',wait);later(go,wait*1000);}else go();
  later(()=>{if(socialBusy!==scene0)return;b.face(Math.atan2(P.x-b.x(),P.z-b.z()));done();},(r.secs+wait)*1000+250);}
// a crowd person steps out of the instanced crowd as a figure of their own while you're with them (so their body can move)
// leaving (a new mode or area) ends any open pie (without reopening its dialogue) and any scene, so nothing stays locked
function endSocial(){pie.onClose=null;if(pie.open)pie.close();if(socialBusy){if(socialBusy.fig)stopAct(socialBusy.fig);socialBusy=null;stopAct(player);}dropStand();}
function npcBody(n){if(n.fig)dropStand();else if(!stand||stand.n!==n){dropStand();const f=makeFigure({shirt:n.shirt,skin:n.skin,pants:'#2a2a33',hair:'#2b2018'});scene.add(f);stand={n,fig:f};personBody(f,n,()=>{n.hidden=true;});}
  return{fig:n.fig||stand.fig,x:()=>n.x,z:()=>n.z,y:()=>n.y??groundY(n.x,n.z),face:y=>{n.yaw=y;},hold:s=>{n.talking=Math.max(n.talking,s);n.path=null;}};}
function dropStand(){if(!stand)return;const {fig,n}=stand;stand=null;personDone(fig,n);}
function updateStand(dt){if(!stand)return;const n=stand.n;if(P.mode!==(n.mode||'city')||Math.hypot(n.x-P.x,n.z-P.z)>9||(n.talking<=0&&!dlgOpen&&!socialBusy&&!pie.open))return dropStand();
  stand.fig.position.set(n.x,n.y??groundY(n.x,n.z),n.z);stand.fig.rotation.y=n.yaw;stand.fig.userData.setPose({moving:false,sit:!!n.sit&&!socialBusy},dt);}
function partnerPos(c){if(!c)return null;if(c.kind==='char'){const ch=life.s.chars[c.id];if(!ch)return null;if(!spotOk(ch.pos))ch.pos={...posFor(c.id),map:MAP_V};return ch.pos;}return c.ent;}
// Who he is talking to stays in front of him, facing him, while the conversation lasts (owner, 2026-12-13: they walked away
// while still "talking"): the dialogue, the pie menu, the chat window beside them or a social action still playing keep them;
// when all of that is over (or he walks off) they go back to what they were doing.
let convo=null;const charG={tarell:{id:'tarell'},dion:{id:'dion'}};
// whoever is speaking moves their mouth to the words (face.js): the line in the dialogue card, a chat reply, a voice the app plays
const bodyOf=f=>f&&f.userData&&f.userData.rigged||null;
function partnerBody(){const e=convo&&convo.ent;return e?e.body&&e.body.say?e.body:bodyOf(e.fig)||bodyOf(FIG[e.id])||bodyOf(figs[e.id]):null;}
function speaks(id,text){const b=id?bodyOf(FIG[id])||bodyOf(figs[id]):partnerBody();if(b)b.say(text);}
function isPartner(e){return !!convo&&convo.ent===e;}
function setPartner(t){if(!t||!t.ent)return;if(convo&&convo.ent!==t.ent)releasePartner();if(!convo)convo={ent:t.ent,kind:t.kind,id:t.id,mode:P.mode};}
function releasePartner(){const c=convo;convo=null;if(!c)return;const e=c.ent;if(c.kind==='npc')e.talking=Math.min(e.talking||0,1.5);else if(c.kind==='resident'||c.kind==='walker'){e.wait=Math.min(e.wait||0,1.5);e.talkingTo=null;}else if(c.kind==='persona'&&e.state==='idle')e.wait=Math.min(e.wait||0,8);}
function keepPartner(dt){if(lineSaid!=null){const l=lineSaid;if(convo){lineSaid=null;speaks(null,l);}else if(!dlgOpen)lineSaid=null;}if(!convo)return;if(talkHold.active)return;const c=convo,e=c.ent,pp=partnerPos(c);
  const active=dlgOpen||pie.open||!!socialBusy||!!(talk&&talk.open)||gestureLive(P)||gestureLive(e);
  if(!active||!pp||P.mode!==c.mode||(!P.path&&Math.hypot(pp.x-P.x,pp.z-P.z)>7)){releasePartner();return;}
  const turn=(cur,want)=>{const df=((want-cur+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return cur+df*Math.min(1,dt*8);},want=Math.atan2(P.x-pp.x,P.z-pp.z);
  if(c.kind==='npc'){e.talking=Math.max(e.talking||0,1.5);e.path=null;e.yaw=turn(e.yaw||0,want);}
  else if(c.kind==='resident'||c.kind==='walker'){e.path=null;e.wait=Math.max(e.wait||0,1.5);e.talkingTo=P;e.yaw=turn(e.yaw||0,want);}
  else if(c.kind==='persona'){if(e.state!=='held'){if(e.state==='go'){e.state='idle';e.path=null;e.then=null;}if(e.state==='idle'){e.wait=Math.max(e.wait||0,3);if(!e.sit)e.yaw=turn(e.yaw||0,want);}}}
  else if(c.kind==='char'){pp.yaw=turn(pp.yaw||0,want);}
  if(!P.path&&!P.act)P.yaw=turn(P.yaw,Math.atan2(pp.x-P.x,pp.z-P.z));}
// tap his own character: what he can do on his own (a real clip where anim.js has one — the phone, a dance — else the gesture)
const SELF_CLIP={phone:'phone',dance:'dance'};
function selfPie(px,py){closeDialogue();const nm=life.who.name;pie.onClose=null;
  pie.show({x:px,y:py,title:nm,items:[...SELF_ACTS.map(a=>({key:'self:'+a.key,label:a.label})),...(gangs?gangs.smokes().map(k=>({key:'smoke:'+k,label:'🚬 '+(k==='weed'?'Smoke':'Have a '+k)})):[]),...(P.mode==='city'&&rides&&!rides.r?[{key:'cab',label:'🚕 Hail a cab'}]:[]),...(play&&play.sim?faceCover.options().map(([k,label])=>({key:'band:'+k,label})):[]),{key:'photo',label:'📷 Take a picture'},{key:'myphone',label:'📱 Open my phone'}]},op=>{
    if(op.key==='band:colour'){later(()=>pie.show({x:px,y:py,title:'Bandana colour',items:Object.entries(BANDANAS).map(([k,v])=>({key:k,label:v[0]}))},q=>{const s=faceCover.state();faceCover.set(s?s.k:'up',q.key);}),30);return;}if(op.key.startsWith('band:')){faceCover.set(op.key.slice(5));return;}
    if(op.key.startsWith('smoke:')){gangs.light(op.key.slice(6));return;}if(op.key==='cab'){const w=rides.call('taxi');if(w)status(w,2600);return;}if(op.key==='photo'){later(()=>photo.open(),30);return;}if(op.key==='myphone'){if(player)playAct(player,'phone',2.2);ui.openPhone('home');return;}const a=SELF_ACTS.find(x=>'self:'+x.key===op.key);if(!a)return;
    P.path=null;P.onArrive=null;if(SELF_CLIP[a.g])playAct(player,SELF_CLIP[a.g],3.5);else startGesture(P,a.g);life.fill(a.fx,a.moodlet);life.save();status(nm+': '+a.label.replace(/^\S+\s/,'').toLowerCase()+'…',2000);});}
function updateOther(dt){const me=life.s.player;if(cast)cast.tick(me);madeTick();figFor(me).visible=!(P.act&&P.act.hide)&&!(offFloor(viewFl())&&P.y>viewY()+home.floors[viewFl()].h-.5);   // not drawn while he's upstairs and looking at the floor below
  // a household member he played before is the life sim's again: their own body is put away
  for(const id in figs)if(id!==me&&id!=='tarell'&&id!=='dion')figs[id].visible=false;
  // full detail up close, the light copy far away, for every played body (photo-built or Create-A-SIM)
  for(const id in figs){const f=figs[id],b=f.userData.rigged;if(b&&f.visible&&b.lod)b.lod(HIM.distanceTo(f.position));}
  for(const id of others()){if(hl.mind(id).here&&charHome(id))continue;const f=figs[id],pos=posFor(id);   // at home he lives his own life (homeLife.js draws him)
  const vis=pos.mode===P.mode&&(pos.mode!=='home'||pos.home===P.home)&&areaOfPos(pos)===area;f.visible=vis;if(!vis)continue;f.position.set(pos.x,yFor(pos.mode,pos.x,pos.z),pos.z);f.rotation.y=pos.yaw||0;f.userData.setPose({moving:false,gesture:gesturePose(charG[id].gesture)},dt);}}
function pickOther(h){for(const id of others()){const pos=posFor(id);if(figs[id].visible&&Math.hypot(pos.x-h.x,pos.z-h.z)<1.4)return id;}return null;}
function talkToChar(id){const pos=posFor(id),nm=nameOf(id);walkTo(pos.x,pos.z,()=>{P.yaw=Math.atan2(pos.x-P.x,pos.z-P.z);
  const d={who:nm,text:id==='dion'?'Dion nods. "What\'s good?"':'"What\'s up?"',options:[{label:'💬 Social…',k:'social'},{label:'Goodbye',end:true}]};
  openDialogue(d,withSocial({id,name:nm,ent:charG[id],kind:'char',body:{fig:figs[id],x:()=>posFor(id).x,z:()=>posFor(id).z,face:y=>{const ch=life.charOf(id),ps=spotOk(ch.pos)?ch.pos:(ch.pos={...posFor(id),map:MAP_V});ps.yaw=y;}}},()=>({text:''}),d));},1.6);}
// where he is, for the save (a neighbour's inside only exists while he's in it: he is saved at their door)
function herePos(){if(area==='savage'||wild&&wild.on)return {map:MAP_V,mode:'city',x:442,z:1660,yaw:Math.PI,home:P.home,floor:0};if(area==='marches'||quest&&quest.on)return {map:MAP_V,mode:'city',x:SALLY.go[0],z:SALLY.go[1],yaw:0,home:P.home,floor:0};const o=P.mode==='home'&&(P.home==='nb'?neighbors.outside():P.home==='vn'&&venues.outside());return {map:MAP_V,...(o||{mode:P.mode,x:P.x,z:P.z,yaw:P.yaw,home:P.home,floor:home.floor||0})};}
function placeAs(pos){if(APTS[pos.home]&&pos.mode==='home')apts.build(pos.home);home=homes[pos.home]||homes.tarell;P.home=homes[pos.home]||APTS[pos.home]?pos.home:'tarell';if(pos.mode==='home'&&home.furnishNow)home.furnishNow();if(home.setFloor)home.setFloor(pos.mode==='home'?pos.floor||0:0);setMode(pos.mode||'city');P.x=pos.x;P.z=pos.z;P.yaw=pos.yaw||0;P.path=null;const nav=navFor(),nn=nav&&nav.nearest(P.x,P.z,30);if(nn){P.x=nn[0];P.z=nn[1];}snapCam();}
// a switch asked for while a loading screen or another switch is still going waits for it, then goes through (it used to be
// dropped without a word: ▶ Play during a load did nothing)
let switchWait=null;
// somebody he made stays where he leaves them, and changing how they look while he plays them changes the body he is in
function leftSim(id){const s=madeSim(id);if(!s)return;if(P.mode==='home'&&P.home==='nb'&&myPlace()&&neighbors.open&&neighbors.open.it.key===myPlace().live.key){life.placeSim(id,null);life.charOf(id).pos=null;return;}life.placeSim(id,{...simSpot(),...herePos()});if(simPeople)simPeople.sync(life.sims());}
const madeV={};function madeTick(){const id=life.s.player,s=madeSim(id);if(!s||!figs[id])return;const look=JSON.stringify([s.look,s.shape,s.who]);if(madeV[id]===undefined){madeV[id]=look;return;}if(madeV[id]===look)return;madeV[id]=look;const f=figs[id],b=f.userData.rigged;delete figs[id];player=figFor(id);player.position.copy(f.position);player.rotation.copy(f.rotation);scene.remove(f);if(b&&b.dispose)b.dispose();const p=play.sim.person(id);if(p)p.name=s.name;}
function playSim(id){const s=madeSim(id);if(!s)return;if(play.sim.homeless(id))return play.ui.pickHome(play.sim.person(id).home);if(!s.placed)life.placeSim(id,simSpot());ui.closePhone&&ui.closePhone();switchPlayer(id);}
function switchPlayer(to){to=to||otherId();if(busy||P.climb){clearTimeout(switchWait);switchWait=setTimeout(()=>switchPlayer(to),250);return;}switchWait=null;const from=life.s.player;if(to===from)return;
  if(life.guest&&to==='tarell'||!PLAYABLE[to]&&!(play&&play.sim.canPlay(to))){status(nameOf(to)+" can't be played.");return;}
  const tp=awayFromOffice(to,posFor(to)),nm=nameOf(to);
  // they're in another area: he is them at once, where they are
  if(areaOfPos(tp)!==area)return goArea({mode:tp.mode||'city',x:tp.x,z:tp.z,yaw:tp.yaw||0,home:tp.home,label:nm},{msg:'Now playing '+nm+'.',before:()=>{leftSim(from);if(cast)cast.person(to);life.charOf(to).played=Date.now();hl.park(from);life.charOf(from).pos=herePos();life.s.player=to;player=figFor(to);life.lastHour=null;life.touch();life.save(true);play.sim.save&&play.sim.save();drawQueue();}});
  leftSim(from);if(cast)cast.person(to);life.charOf(to).played=Date.now();
  // the same place (the same house, the same floor plan, or the same part of the city): no black screen, the camera glides over to
  // them (placeCamera eases toward whoever he plays). What he was doing as the last one wraps up (doing.js: up off the couch, TV off).
  const same=(tp.mode||'city')===P.mode&&(P.mode!=='home'||tp.home===P.home)&&(P.mode!=='city'||Math.hypot(tp.x-P.x,tp.z-P.z)<120);
  // in one house everybody keeps doing what they were doing (homeLife.js): only whose hands he holds changes
  if(same&&hlHere()&&hl.mind(to).here){closeDialogue();if(selected)deselect();const S=hl.leave(from),fl=hl.mind(to).b.fl;if(hl.mind(to).b.climb){switchWait=setTimeout(()=>switchPlayer(to),250);return;}
    life.charOf(from).pos=herePos();life.s.player=to;player=figFor(to);P.path=null;P.onArrive=null;play.syncHousehold();
    if(home.setFloor&&fl!==(home.floor||0))home.setFloor(fl);hl.enter(from,S,to);life.lastHour=null;life.touch();life.save(true);drawQueue();status('Now playing '+nm+'.');return;}
  if(same){closeDialogue();if(selected)deselect();hl.park(from);life.charOf(from).pos=herePos();
    life.s.player=to;player=figFor(to);drawQueue();P.x=tp.x;P.z=tp.z;P.yaw=tp.yaw||0;P.path=null;P.onArrive=null;P.act=null;P.lift=0;
    if(P.mode==='home'&&home.setFloor&&(tp.floor||0)!==(home.floor||0))home.setFloor(tp.floor||0);{const nav=navFor(),nn=nav&&nav.nearest(P.x,P.z,30);if(nn){P.x=nn[0];P.z=nn[1];}}
    life.lastHour=null;life.touch();life.save(true);status('Now playing '+nm+'.');return;}
  hl.park(from);busy=true;closeDialogue();if(selected)deselect();life.charOf(from).pos=herePos();
  fadeTo(1,450);later(()=>{life.s.player=to;player=figFor(to);drawQueue();placeAs(awayFromOffice(to,posFor(to)));life.lastHour=null;life.touch();life.save(true);upThere(()=>{fadeTo(0,600);busy=false;status('Now playing '+nm+'.');});},500);}
// the household along the bottom (householdBar.js): a tap plays that person
const hhBar=new HouseholdBar({portrait:(id,done)=>portraitOf(id,done),onPick:id=>switchPlayer(id),members:()=>{if(!play||!play.sim)return[];const s=play.sim,me=life.s.player,hm=(s.person(me)||{}).home;
  const h=s.households().find(x=>x.id===hm);const ids=h?h.members.filter(id=>id===me||s.canPlay(id)):[me];if(!ids.includes(me))ids.unshift(me);
  return ids.map(id=>{const tp=id===me?null:posFor(id);let mood=null;try{const c=life.s.chars[id];mood=c?life.mood(id===me?undefined:id).look[1]||null:null;}catch(e){}
    return{id,name:nameOf(id),me:id===me,away:!!tp&&!((tp.mode||'city')===P.mode&&(P.mode!=='home'||tp.home===P.home)),mood};});}});
const ui=new LifeUI({api,life,PERSONAS,ORDER:['jarvis',...ORDER],toast,status,onSwitch:()=>play.ui.show('house'),mount:document.body});uiRef=ui;ui.autonomy={list:AUTONOMY,get:()=>hl.mode,set:id=>hl.setMode(id)};ui.smooth={list:()=>life.s.smooth||[],go:()=>smoothT.start(cam,$('where').textContent||area)};ui.bank=()=>play&&play.sim;if(early.length)ui.notify(early.splice(0));
// the chat box beside a persona (talkbox.js); the phone's Messages opens it too, docked at the side
talk=new TalkBox({onReply:(id,t)=>speaks(id,t),api,toast,status,names:id=>PERSONAS[id]||ROSTER[id]||{name:id,color:'#9fc3e6'},
  project:(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(camera),r=canvas.getBoundingClientRect();return{x:(v.x+1)/2*r.width+r.left,y:(1-v.y)/2*r.height+r.top,z:v.z};}});
ui.onCatch=id=>{if(!himNow())return;ui.closePhone();crewPie(id);};ui.onTalk=id=>speakWith(id);   // the phone's Messages
play=new LifePlay({living:m=>m.kind!=='baby'&&hlHere()&&m.home===P.home&&m.inside&&hl.mind(m.id).here&&m.id!==life.s.player,toCell:h=>toCell(h),toMaternity:()=>toHospital(o=>o.birth,'👶 The birthing room, Empire General. Welcome to the world.'),driveAcross:ex=>driveAcross(ex),exits:[],act:(k,secs)=>{if(player)playAct(player,k,secs);},cam,scene,life,toast:status,fadeTo,later,sky,world,homes,places,P,area:()=>area,home:()=>home,groundY,areaAt,anims,labelSprite,camera,top:document.getElementById('top'),travel:id=>travel(id),wayTo:id=>wayTo(id),playAs:id=>switchPlayer(id),walkTo:(x,z,f,s)=>walkTo(x,z,f,s),dialog:(d,h)=>openDialogue(d,h),closeDialog:()=>closeDialogue()});
// real bodies for Mr. Burrus and Dion (owner, 2026-12-22: "the rigged ones are fine… me as well for now"): the same Create-A-SIM body
// now the new people's body, laid out after his photo (ownLook.js, 2026-12-26)
if(anims)for(const id of ['tarell','dion']){const p=play.sim.person(id),f=figs[id];if(!p||!f||f.userData.rigged)continue;
  bodyOn(f,new SimBody({id:'sim-life-'+id,name:p.name,base:'deandre',look:OWN_LOOK[id],shape:OWN_SHAPE[id]},anims).init().then(b=>{b.lodOnly=mobile;return attachBody(f,b);}))   /* ?q=low (tests on this 8 GB machine) keeps the light copy */.catch(e=>console.warn('body failed',id,e&&e.message));}
// build mode: the homes are rebuilt inside the world group, so a rebuilt lot lands in the Suburbs' area group
// build mode inside a home (homeLive.js, houseBuild.js): each home with what he changed in it, and the tools
for(const [id,h] of Object.entries(homes))if(h.items||h.plan)try{new HomeLive({key:id,id,home:h,plan:h.plan||PENTHOUSE,items:h.items||h.plan.floors.map(f=>f.items),name:h.title||(id==='tarell'?'The penthouse':''),amen,sim:play.sim});}catch(e){console.error('home edits',id,e);}
play.sim.on(()=>{if(hb&&!hb.on)for(const h of Object.values(homes))if(h.edits)h.edits.sync();});
hb=new HouseBuild({keep:{thing:Things.fromPiece,give:t=>{Things.add(mySim(),t,play.sim.now());play.sim.save();},lose:t=>{const L=Things.listOf(mySim()),i=L.findIndex(q=>q.n===t.n&&(q.key||'')===(t.key||'')&&(q.dye||'')===(t.dye||''));if(i>=0)Things.takeOne(mySim(),i);play.sim.save();}},scene,camera,canvas,planeHit,rayAt,cam,P,sim:play.sim,home:()=>P.mode==='home'?home:null,walls:WALLS,toast:status,busy:()=>busy||!!socialBusy,onStart(){closeDialogue();if(pie.open)pie.close();P.path=null;P.onArrive=null;P.act=null;P.moving=false;},
  // everybody the new furniture or a new wall landed on steps to the nearest clear spot
  onStop(){const nav=home.nav,free=(x,z,n=nav)=>n.at(x,z)?null:n.nearest(x,z,40);const p=free(P.x,P.z);if(p){P.x=p[0];P.z=p[1];}for(const m of [...play.members.filter(m=>m.inside),...(neighbors.open?neighbors.open.folk:[])])if(m.home===P.home){const q=free(m.x,m.z,(home.floors[m.fl??m.floor??0]||home).nav);if(q){m.x=q[0];m.z=q[1];m.path=null;m.moved=true;}}follow0();}});
world.homes.scene=worldG;if(world.lakeHomes)world.lakeHomes.scene=worldG;let build=null;try{build=new BuildMode({homes:world.homes,sim:play.sim,renderer,scene,planeHit,toast:status,area:()=>area,mode:()=>P.mode,indoors:()=>{if(P.mode!=='home')return false;if(!hb.start())status(busy?'One moment…':"This one can't be changed: build in a home.",2600);return true;},onRebuilt:()=>split.sweep(),goThere:()=>area==='suburbs'&&P.mode==='city'?true:travel('park')!==false,dock:document.getElementById('dock')});play.sim.on(()=>build&&build.sync());}catch(e){console.error('build mode failed',e);}
cast=new Cast({made:()=>life.liveSims().filter(s=>!isCrew(s.id)),madeFig:id=>{const e=simPeople&&simPeople.list.get(id);return e&&e.fig;},spot:()=>simSpot(),sim:()=>play.sim,PERSONAS,order:ORDER,office,avatars:AVATARS,walkers,places,residents:()=>residents,crowd,identity:c=>crowdIdentity(c),neighbors,gender:GENDER,nameOf:id=>(ROSTER[id]||{}).name||(PERSONAS[id]||{}).name||id.toUpperCase()});
play.sim.inGame=id=>!!cast.get(id);play.ui.cast=()=>cast.list();play.ui.played=()=>Object.entries(life.s.chars).filter(([id,c])=>c&&(c.played||c.pos)&&play.sim.person(id)).sort((a,b)=>(b[1].played||0)-(a[1].played||0)).map(q=>q[0]);
play.ui.giveMoney=id=>{ui.giveId=id;ui.openPhone('money');};play.ui.portrait=(id,done)=>portraitOf(id,done);   // the Households panel's pictures
// the phone's 🧬 Create-A-Sim: every sim he made; new, edit, put next to him, take out of the world, copy, delete
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// the phone's Robots: the same shop, and how her business is doing
// his inventory (things.js the rules, invUI.js the panel and its button): use it, put it in the room, give it, sell it
const mySim=()=>play.sim.person(life.s.player);
function useThing(i){const p=mySim(),t=Things.listOf(p)[i];if(!t||busy)return;ui.closePhone();P.path=null;
  if(Things.PAGES[t.n]){if(P.moving||P.downT>0){status('Stand still first.',1500);return;}const n=t.n;status('📖 '+n+'. Walk off to stop.',3000);reading.start(n,16,ok=>{if(!ok||mySim()!==p){status('He put the book away.',1500);return;}const j=Things.listOf(p).findIndex(q=>q===t),r=j>=0&&Things.read(p,j);if(!r)return;play.sim.skill(life.s.player,'logic',r.logic);life.fill({fun:r.done?12:7});play.sim.save();status(r.done?`📖 He finished ${n}.`:`📖 ${n}: page ${r.page} of ${r.of}`,2600);});return;}
  if(/cologne/.test(t.n)){playAct(player,'use',1.4);t.left=(t.left==null?20:t.left)-1;life.fill({hygiene:12,social:3});if(t.left<=0){delete t.left;Things.takeOne(p,i);}play.sim.save();status(t.left>0?`🧴 He smells good. ${t.left} sprays left.`:'🧴 That was the last of it.',2200);}}
function patchUp(at){const B=play.bag(),me=life.s.player;if((P.hp==null?100:P.hp)>=100){status('He is not hurt.',1600);return;}if(busy||P.moving||P.downT>0){status('Stand still first.',1600);return;}if(!B.remove(me,at,1))return;ui.closePhone();playAct(player,'use',2.4);const x=P.x,z=P.z;later(()=>{if(P.ko)return;P.hp=Math.min(100,(P.hp||0)+60);if(life.me)life.me.hp=P.hp;life.save();status('🩹 Patched up. Health '+Math.round(P.hp)+'.',2400);},2400);}
// into the room: build mode opens with the thing in his hand (houseBuild.js own)
function placeThing(i){const p=mySim(),t=Things.listOf(p)[i],key=t&&Things.pieceOf(t);if(!key)return false;if(P.mode!=='home'||!hb||!home||!home.edits){status('That goes in a home: go inside one first.',2400);return false;}ui.closePhone();if(!hb.on&&!hb.start()){status('One moment…',1500);return false;}const one=Things.takeOne(p,i);if(!hb.own(one,key))Things.add(p,one,play.sim.now());play.sim.save();return true;}
const giftDay={};function giveThing(t,i){const p=mySim(),g=Things.listOf(p)[i];if(!g||busy||socialBusy)return;const r=life.rel(t.id),day=t.id+Math.floor(play.sim.now()/864e5),seed=[...String(t.id)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)>>>0,o=Things.giftFor(g,r,seed,{kid:(t.age||30)<13,again:giftDay[day]||0});
  setPartner(t);const b=t.body,f=b&&b.fig;if(b&&b.face){P.yaw=Math.atan2(b.x()-P.x,b.z()-P.z);b.face(Math.atan2(P.x-b.x(),P.z-b.z()));if(b.hold)b.hold(8);}playAct(player,'offer',1.6);
  if(!o.no){giftDay[day]=(giftDay[day]||0)+1;const one=Things.takeOne(p,i),q=play.sim.person(t.id);if(q&&q!==p)Things.add(q,one,play.sim.now());}r.name=r.name||t.name;r.friend=Math.max(-100,Math.min(100,(r.friend||0)+o.friend));r.romance=Math.max(0,Math.min(100,(r.romance||0)+o.romance));
  later(()=>{if(f)playAct(f,o.no?'no':o.love?'cheer':'use',1.8);status(`🎁 ${t.name}: ${o.say}.${o.no?' You kept it.':''}`,2800);},1500);life.fill({social:6});life.save();play.sim.save();}
// looking through it in the middle of the Marches: nothing in it is lit, drawn, read or sold out there
const outThere=()=>fights()?(status('Not out here.',1600),true):false;
const inv=new Inventory({person:mySim,bag:()=>play.bag(),who:()=>life.s.player,cars:()=>[play.sim.car(life.s.player),...play.sim.carsOf(life.s.player)].filter(Boolean).map(rec=>({rec,name:(CARS[rec.model]||{}).name||'car'})),hp:()=>P.hp==null?100:P.hp,sheet:()=>assetURL(PIECE_SHEET.src),goods:()=>assetURL('assets/sim/goods.webp'),
  use:i=>outThere()||useThing(i),place:placeThing,heal:at=>outThere()||patchUp(at),smoke:k=>outThere()||gangs.light(k),draw:slot=>{if(!outThere())play.bag().draw(life.s.player,slot);},sell:i=>{if(fights())return'Not out here.';const s=play.sim,t=Things.takeOne(mySim(),i);if(!t)return'';s.pay(life.s.player,Things.worth(t));s.save();return`Sold: ${t.n} for $${Things.worth(t).toLocaleString('en-US')}.`;},busy:()=>busy||!play||!play.sim||dlgOpen||fights()&&!bagOut});
ui.onBag=()=>{if(!inv.open)ui.closePhone();inv.toggle();};
// I: the inventory; Escape puts it away
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')||(e.target&&e.target.isContentEditable))return;if(e.code==='Escape'&&inv.open){inv.close();e.preventDefault();e.stopImmediatePropagation();}else if(e.code==='KeyI'&&!pie.open&&(inv.open||!padLayers().some(shown))){inv.toggle();e.preventDefault();}},true);
photo=new PhotoMode({camera,canvas,P,can:()=>busy||creator&&creator.open?'Not right now.':drive&&drive.driving?'Pull over and get out first.':playing()?'Finish what you are doing first.':'',player:()=>player,ground:(x,z)=>P.mode==='city'?x==null?P.y||groundY(P.x,P.z):groundY(x,z):P.mode==='home'?viewY():baseY(),tall:()=>{const h=player&&player.userData&&player.userData.height;return h>1.2&&h<2.4?h:1.78;},where:()=>P.mode==='city'?(AREAS[area]||{}).name||'Empire City':P.mode==='home'?(home&&(home.title||home.name))||'Home':'Empire Tower',who:()=>life.who.name,
  pose:k=>{if(k)startGesture(P,k,clock.t,1e6);else P.gesture=null;},face:y=>{P.yaw=y;P.path=null;},names:v=>{const L=[];if(v){for(const l of photo.tags||[])l.visible=true;photo.tags=null;return;}for(const f of [player,...places.actors.map(q=>q.fig),...followingNow().map(id=>FIG[id])]){const l=f&&f.userData.label;if(l&&l.visible){l.visible=false;L.push(l);}}photo.tags=L;tagsG.visible=false;},render:()=>render(0),sharp:on=>{if(on&&sharp)post.scale(1);},say:m=>status(m,2600),album:()=>ui.openPhone('camera')});
ui.onCamera=scr=>cameraPage(scr,{head:ui.head('Camera'),open:()=>{ui.closePhone();photo.open();},say:m=>status(m,3200),post:play&&play.sim&&play.sim.more?()=>play.sim.more.post(1):null});
ui.onCar=scr=>carPage(scr,{head:ui.head('Car'),sim:play.sim,drive,close:()=>ui.closePhone()});
ui.onPage=k=>{if(!play)return;ui.closePhone();play.ui.show(k);};play.ui.club=()=>nightAct().floor;ui.onRides=scr=>rides.phone(scr,ui.head('Glide'),()=>ui.closePhone?ui.closePhone():ui.hide&&ui.hide());
ui.onRobots=(scr,msg='')=>{const s=play.sim,me=life.s.player,b=Robots.books(s),e=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),wait=Robots.shopState(s).orders.filter(o=>o.who===me&&!o.here);
  scr.innerHTML=ui.head('Robots')+(msg?`<div class="li"><b>${e(msg)}</b></div>`:'')+`<div class="note">Built and sold by Stephanie. You have ${Robots.usd(s.cash(me))}.</div>`+
    Robots.offers().map(m=>`<div class="li"><b>${e(m.label)}</b><small>${e(m.line)}</small><div style="display:flex;gap:6px;margin-top:7px"><select data-f="${m.id}" style="flex:1;padding:9px;border-radius:9px">${Robots.FINISHES.map(f=>`<option value="${f.id}">${f.name}</option>`).join('')}</select><button data-buy="${m.id}">Buy</button></div></div>`).join('')+
    (wait.length?`<div class="note">On the way to your house: ${wait.length}</div>`:'')+`<h4 style="margin:14px 0 4px;font-size:13px">Stephanie's sales</h4><div class="li"><b>${b.sold} sold, ${Robots.usd(b.income)}</b><small>${b.today} in the last day. She has ${Robots.usd(b.cash)} after what they cost to build.</small></div>`+
    b.last.map(o=>`<div class="li">${e(o.name)} · ${Robots.usd(o.paid)}<small>${e(o.by)}</small></div>`).join('');
  ui.wire(scr);scr.querySelectorAll('[data-buy]').forEach(B=>B.onclick=()=>{const m=Robots.model(B.dataset.buy);if(B.dataset.sure!=='1'){B.dataset.sure='1';B.textContent='Pay '+Robots.usd(m.price)+'?';return;}
    const r=Robots.buy(s,{who:me,home:myHomeId(),modelId:m.id,finishId:scr.querySelector(`[data-f="${m.id}"]`).value});ui.onRobots(scr,r.text);});};
// the Households screen does all of it (owner, 2026-12-26: "Tae creat a sim off phone just leave it in households")
const stageOf=s=>s.look&&s.look.child?'child':({adult:'adult',elder:'elder'})[s.who&&s.who.age]||'youngadult',personOf=s=>({id:s.id,name:s.name,gender:s.look&&(s.look.sex==='f'||s.look.sex==='female')?'f':'m',stage:stageOf(s)});
const simSync=()=>{if(simPeople)simPeople.sync(life.sims());};
Object.assign(play.ui,{
  made:id=>!!madeSim(id),placed:id=>{const s=madeSim(id);return !!(s&&s.placed);},homesForSale:()=>{fillMarket(play.sim,neighbors.houses(),world.nav);return livable(play.sim);},
  // where somebody is right now, in words
  whereIs:id=>{if(id===life.s.player)return P.mode==='home'?'At '+(home.title||'home'):P.mode==='office'?'In the office':'In '+AREAS[area].name;const s=madeSim(id),pl=play.sim.placeOf(id);if(s&&!s.placed)return pl?'At home, '+pl.name:play.sim.homeless(id)?'No home yet':'Not out in the city';
    const p=posFor(id);return !p?'':p.mode==='home'?'At home':p.mode==='office'?'In the office':p.mode==='cave'?'In the Batcave':'In '+((AREAS[areaAt(p.x,p.z)]||{}).name||'the city');},
  newPerson:done=>openCreator(null,{ask:'Done',done:s=>done(personOf(s))}),
  edit:id=>{const c=LOOK_IDS.includes(id);openCreator(c?crewSpec(id,life.sims()):life.sims()[id],{});},
  crew:()=>life.guest?[]:LOOK_IDS.map(id=>({id,name:crewSpec(id,life.sims()).name,own:!!(life.sims()[lookId(id)]||{}).look})),crewBack:id=>{life.deleteSim(lookId(id));crewSync();},
  near:id=>{const s=life.placeSim(id,simSpot());simSync();return s&&s.name+' is next to you.';},away:id=>{const s=life.placeSim(id,null);simSync();return s&&s.name+' went home.';},
  copy:(id,done)=>{const s=life.sims()[id];if(!s)return;const {placed,...rest}=s;openCreator({...rest,id:newSimId(),name:s.name+' (copy)',created:Date.now()},{ask:'Done',done:q=>done(personOf(q))});},
  del:id=>{if(id===life.s.player)return 'You are playing them. Switch to someone else first.';const n=nameOf(id);life.deleteSim(id);play.sim.unmake(id);delete life.s.chars[id];simSync();return n+' deleted.';},
  moveInAs:(h,id)=>moveInAs(h,id)});
const settleMade=()=>play.sim.settleMade(life.liveSims().filter(s=>!isCrew(s.id)).map(personOf));settleMade();
crewSims=()=>life.sims();life.on(()=>{if(simPeople)simPeople.sync(life.sims());crewSync();settleMade();});crewSync();
// a tap on a placed sim
function talkToSim(id){const s=life.sims()[id];if(!s||s.deleted||!s.placed)return;walkTo(s.placed.x,s.placed.z,()=>{P.yaw=Math.atan2(s.placed.x-P.x,s.placed.z-P.z);
  const d={who:esc(s.name),text:'One of your sims.',options:[{label:'✏️ Edit in Create-A-Empire SIM',k:'edit'},{label:'🚶 Take out of the world',k:'out'},{label:'Goodbye',end:true}]};
  openDialogue(d,op=>{if(op.k==='edit'){later(()=>openCreator(life.sims()[id]),10);return{text:'Opening Create-A-Empire SIM…',opts:[]};}
    if(op.k==='out'){life.placeSim(id,null);simPeople&&simPeople.sync(life.sims());return{text:s.name+' left the world. Find them in 🏠 Households.',opts:[]};}return{text:''};});},1.6);}
// the phone's Map: the same places as 🧭 Places, grouped by area; another area = the loading screen
const MAP=[['city',['tower','studio','crown','glow','label',...APT_IDS]],['midtown',['hospital','motorcars']],['eastside',['eastside','esavenue','eschurch','escourt']],['courts',['courts','hccenter','hcplaza']],['alder',['alder','ahtheatre','ahlibrary','ahhardware']],['press',['press','prmuseum','prgallery','prhall','prkaraoke','prspa','prbrew']],['stadium',['stadium','stseats','stamphi','stlot']],['airport',['airport']],['westgate',['mall','westgatecars','arms']],['trail',['trail','trailtop']],['university',['university','founders','library','science','hallA','hallB']],['port',['port','works','ware7','dockhall','anchor','terminal']],['lakeside',['lakeside','boathouse','lakebeach']],['fort',['fort','fortcourse','fortrange']],['beach',['beach','boardwalk','pier','surf']],['suburbs',['home','dion','park','elementary','high']],['empirewood',['mansion','jackie','club']],['gotham',['wayne','cave']],['gothcity',['gothcity','docks','fairground','blackmere']],['chapel',['chapel']],['latveria',['latveria']],['marches',['marches']],['savage',['savage']]];
ui.onMap=scr=>{const S=miniMap.spot(),nr=S&&MAP_PINS.filter(p=>p.state==='built').sort((a,b)=>Math.hypot(a.x-S.x,a.z-S.z)-Math.hypot(b.x-S.x,b.z-S.z))[0];scr.innerHTML=ui.head('Map')+`<div class="li" id="mapBig"><b>➤ You are in ${AREAS[area].name}${nr&&Math.hypot(nr.x-S.x,nr.z-S.z)<160?', by '+nr.name:''}</b><small>Open the map</small></div>`+MAP.map(([a,L])=>[a,L.filter(id=>TRAVEL[id]&&canGo(life.s.player,id))]).map(([a,ids])=>`<div class="note" style="color:${AREAS[a].color};margin-top:8px">${AREAS[a].name.toUpperCase()}${a===area?' · YOU ARE HERE':''}</div>`+
    ids.map(id=>`<div class="li" data-go="${id}">${TRAVEL[id].label}<small>${a===area?'here':'📍 set waypoint'}</small></div>`).join('')).join('');
  ui.wire(scr);scr.querySelector('#mapBig').onclick=()=>{ui.closePhone();worldMap.open();};scr.querySelectorAll('[data-go]').forEach(d=>d.onclick=()=>{ui.closePhone();wayTo(d.dataset.go);});};
// Speak: in the app, its own chat screen in a window beside the persona (GameScreen) and the camera frames them in the open
// part of the screen; in a browser, the text box (talkbox.js). at = {x(), z(), y, keep()} for a persona standing here.
// in the app the chat is the app's own window over the game: while it is open their newest reply is looked up every few seconds, so
// their mouth moves with the words here too (until the app sends 'talking' with the voice itself, below)
let chatHear=null;
function hearReplies(id){clearInterval(chatHear);let seen=null;const look=async()=>{if(!chatFocus)return clearInterval(chatHear);
    try{const j=await api.get(`/chat/${id}?limit=4`);const m=(j.messages||[]).filter(x=>x.role!=='user').pop();const k=m?String(m.id||m.ts||'')+String(m.content).slice(0,80):'';if(seen!==null&&k&&k!==seen)speaks(id,m.content);seen=k;if(chatFocus)callBack.seen(id,k);}catch(e){/* the next look tries again */}};
  look();chatHear=setInterval(look,2500);}
// he walked off (or closed the window) before the answer came: they call him with it
let chatWho=null;const callBack=new CallBack({api,ring:(id,text)=>{if(!himNow())return ui.notify({title:(ROSTER[id]||{}).name||id,text,source:'persona',persona:id});const c=ui.personaContacts().find(x=>x.persona===id);if(!c)return;if(inApp())heard(id);ui.call.incoming(c,text);}});
function speakWith(id,at=null,line=''){if(!himNow())return;callBack.back(id);ui.call&&ui.call.stopRing&&ui.call.stopRing();if(ui.call&&ui.call.on)ui.call.end();talkKeep=at&&at.keep||null;
  if(inApp()){chatFocus=at;chatWho=id;openChat(id,line);if(at)hearReplies(id);return;}
  talk.show(id,at?{anchor:()=>[at.x(),at.y,at.z()],near:()=>[at.x(),at.z()]}:{});if(line)talk.send(line);}
let chatFrac=0;   // how much of the screen's width the app's chat window covers (it tells us)
window.__appEvent=(m)=>{if(!m)return;if(m.type==='chatOpened'){chatFrac=Math.max(0,Math.min(.7,+m.frac||0));}
  // the app plays their voice: {type:'talking', persona, on, level 0-1 (optional)}, sent while it lasts
  if(m.type==='talking'){const b=bodyOf(FIG[m.persona])||bodyOf(figs[m.persona]);if(b)b.voice(!!m.on,m.level);}
  if(m.type==='call'&&ui.call){ui.call.onApp(m);return;}
  if(m.type==='left'&&ui.call&&ui.call.on)ui.call.end('The call ended when you left the game.');   // another app screen took the mic
  if(m.type==='chatClosed'){{const w=chatWho;chatWho=null;if(w)callBack.left(w);}chatFrac=0;chatFocus=null;talkKeep=null;camera.clearViewOffset();}};
addEventListener('keydown',e=>{if(e.key==='Escape'&&talk.open)talk.close();});
// the hologram table in Stephanie's lab: his newest Blender hologram (holotable.js), fetched when he walks into the lab
const holoTable=new HoloTable({api,lab:places.places.lab&&places.places.lab.holo,labelSprite,group:places.gLab});
// J.A.R.V.I.S. is not a person in the city (owner, 2026-12-17: "Jarvis just lives on my phone and as a clickable quick toggle
// to quickly talk or type to him. not an actual persona in game"): a glowing button on screen opens his chat (talk or type, the
// same real turn as Telegram) and closes it again; he is also in the phone's Messages.
const jarvisBtn=document.createElement('button');jarvisBtn.id='bJarvis';jarvisBtn.title='Talk to J.A.R.V.I.S.';jarvisBtn.setAttribute('aria-label','Talk to J.A.R.V.I.S.');
jarvisBtn.innerHTML='<span>J</span>';
jarvisBtn.style.cssText='position:relative;flex:none;pointer-events:auto;width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,122,0,.65);padding:0;'+
  'background:radial-gradient(circle at 50% 38%,rgba(255,150,40,.55),rgba(255,122,0,.16) 62%,rgba(20,12,4,.55));color:#ffd9b0;font:800 17px/1 system-ui,sans-serif;'+
  'letter-spacing:.02em;box-shadow:0 0 14px rgba(255,122,0,.55),inset 0 0 10px rgba(255,170,80,.35);cursor:pointer;';
document.head.insertAdjacentHTML('beforeend','<style>@keyframes jarvisPulse{0%,100%{opacity:.15}50%{opacity:1}}#bJarvis::after{content:"";position:absolute;inset:-1px;border-radius:50%;box-shadow:0 0 22px rgba(255,122,0,.8),inset 0 0 14px rgba(255,190,110,.5);pointer-events:none;will-change:opacity;animation:jarvisPulse 3.2s ease-in-out infinite}#bJarvis:active{transform:scale(.94)}</style>');
jarvisBtn.style.touchAction='none';
jarvisBtn.onclick=()=>{if(!himNow())return;if(inApp()&&chatFrac>0){closeChat();return;}if(!inApp()&&talk.open&&talk.p==='jarvis'){talk.close();return;}if(pie.open){pie.close();return;}crewPie('jarvis',jarvisBtn);};
// fixed above the camera controls (owner, 2026-12-19: "move the jarvis … fixed point maybe above the side controls on the right");
// #sideWrap hangs from the top, so it keeps its spot whichever controls show under it
$('sideWrap').prepend(jarvisBtn);try{localStorage.removeItem('ec.jarvisBtn');}catch(_){}
// Somebody else is played (owner, 2026-12-27: "they should not have acces to jarvis, office … That stuff is only for me"): his button, his HUD, the
// Tower and its pin go; whatever of his was open closes; whoever was walking with him goes back to work and is at his side again when he is himself.
let whoWas=null;const hisLi=[...document.querySelectorAll('#help li')].find(l=>/The office/.test(l.textContent));
const followers=()=>{try{return ORDER.filter(id=>localStorage.getItem('follow:'+id)==='1');}catch(e){return[];}};
function whoGate(){const me=life.s.player;if(me===whoWas)return;const first=whoWas===null;whoWas=me;const h=himNow();
  for(const e of [jarvisBtn,$('bTower'),$('bEmpire'),hisLi,...document.querySelectorAll('#places button[data-go="tower"]')])if(e)e.style.display=h?'':'none';
  MAP_PINS.splice(0,MAP_PINS.length,...ALL_PINS.filter(p=>canGo(me,p.go)));blipT=0;
  if(!h){if(selected)deselect();if(talk.open)talk.close();if(chatFrac>0||chatWho){closeChat();chatWho=null;chatFrac=0;chatFocus=null;talkKeep=null;camera.clearViewOffset();}if(pie.open)pie.close();meetEl.style.display='none';
    const on=followingNow();for(const id of on){followStop(AI[id]);try{localStorage.setItem('follow:'+id,'1');}catch(e){}}}
  else if(!first)for(const id of followers())if(AI[id]&&AI[id].state!=='follow')followStart(AI[id]);
  if(first)ui.renderBadge();else ui.whoChanged();hint();}
life.on(whoGate);

// ---- main loop
let boardT=0,lastFrame=performance.now(),slow=0,streamT=0,sweepT=0;
// ---- the PS5 controller (gamepad.js): walking, the camera, using things, and a focus ring through every menu
const LAYERS=['inv','pause','pie','dlg','webfull','phone','places','help','simPanel','lifePanel','households','panel'];
const padLayers=()=>[...LAYERS.map(id=>document.getElementById(id)).filter(Boolean),...document.querySelectorAll('.modal,.sheet,[data-layer]')];
const shown=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden';
let stickT=-9;function stickWalk(lx,ly,run,dt){const still=t-stickT<.25;stickT=t;if(stickStale&&still&&talkOn())return;stickStale=false;padWalk(lx,ly,run,dt);}   // the stick never let go since he started the talk: not a new step
function padWalk(lx,ly,run,dt,back=false){if(!busy&&doer.cur&&doer.cur.auto)doer.dropAuto();if(busy||P.climb||P.downT>0||P.fly||P.gone>0||(P.act&&!P.act.drive&&P.act.use))return;if(offFloor(viewFl()))home.setView(null);P.path=null;P.onArrive=null;if(P.act&&!P.act.drive)P.act=null;
  const fx=-Math.sin(cam.yaw),fz=-Math.cos(cam.yaw),rx=-fz,rz=fx,mx=fx*-ly+rx*lx,mz=fz*-ly+rz*lx,m=Math.hypot(mx,mz);if(m<.01)return;if(lake&&lake.on){lake.pad={v:[lx,ly],t:.12};return;}if(fort&&fort.on)return fort.pad(lx,ly);if(beach&&beach.on)return beach.pad(lx,ly);if(doomP&&doomP.on||fights())return;if(tennis&&tennis.on)return tennis.pad(mx,mz);
  if(swim.on)back=false;if(back)run=false;const sp=P.speed*(back?.5:run?1.45:1)*(swim.on?.38:1)*Math.min(1,m)*dt,dx=mx/m*sp,dz=mz/m*sp,nav=navFor(),ok=(x,z)=>!nav||(nav.room?nav.room(x,z)||!nav.room(P.x,P.z)&&nav.at(x,z):nav.at(x,z));
  // at the water's edge, heading for land: out he climbs. Only a real slide along the edge counts as one (2026-12-23: heading straight in, the
  // sideways part was a hair above nothing, it still counted, and he swam on the spot at the beach for good)
  const sx=Math.abs(dx)>sp*.5,sz=Math.abs(dz)>sp*.5;
  if(ok(P.x+dx,P.z+dz)){P.x+=dx;P.z+=dz;}else if(swim.on&&!(sx&&sz)&&swim.climb(P.x+mx/m*2.4,P.z+mz/m*2.4))return;
  else if(ok(P.x+dx,P.z)){P.x+=dx;}else if(ok(P.x,P.z+dz)){P.z+=dz;}
  else if(swim.on&&swim.climb(P.x+mx/m*2.4,P.z+mz/m*2.4))return;
  const ty=Math.atan2(mx,mz)+(back?Math.PI:0),df=((ty-P.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;P.yaw+=df*Math.min(1,dt*12);P.padMove={run,back,t:.12};if(!swim.on)walkThrough(mx/m,mz/m,dt);}
// Walking into a door takes him through it, nothing to tap (owner, 2026-12-26: "If i walk through the door i should be able to go therough, not get stuck
// untill i clibl the exit"): out of any building, into the public ones, the tower, and his own home. Somebody else's front door still takes a tap and a knock.
// Only when he heads AT the door, and not again until he has let go or come away from it, so he never bounces straight back.
const OPEN_KS={hdoor:1,elev:1,tower:1,venue:1,gelev:1,house:'tarell',pent:'tarell',dion:'dion',steph:'mansion',jackie:'jackie',apt:1,nb:1,sale:1};let doorT=0,doorAt=-9,doorHeld=false,doorSeen=-9;
const doorPt=it=>it.box&&it.k!=='hdoor'?[(it.box[0]+it.box[3])/2,(it.box[2]+it.box[5])/2]:[it.x,it.z];
function doorAhead(ux,uz){let best=null,bd=9;for(const it of interactables()){const o=OPEN_KS[it.k];if(!o||it.back)continue;const [x,z]=doorPt(it),dx=x-P.x,dz=z-P.z,d=Math.hypot(dx,dz);if(d>=bd||d>(it.k==='venue'?3.8:1.9))continue;if(d>1.9&&(world.nav.at(P.x+ux*.45,P.z+uz*.45)||Math.abs(dx*uz-dz*ux)>1.5))continue;   /* a deep doorway stops him short of its door: there it counts once he is right up against it */
    if(it.k==='sale'?(myPlace()||{}).kind!==it.key:it.k==='nb'?!(it.owned&&it.H.mine):it.k==='apt'?myHomeId()!==it.id:typeof o==='string'&&myHomeId()!==o)continue;
    if(d>.35&&(dx*ux+dz*uz)/d<.6)continue;const g=it.go;if(g){const gx=x-g[0],gz=z-g[1],l=Math.hypot(gx,gz);if(l>.3&&(gx*ux+gz*uz)/l<.55)continue;}bd=d;best=it;}return best;}
function walkThrough(ux,uz,dt){if(t-doorSeen>.25)doorHeld=false;doorSeen=t;doorT-=dt;if(doorT>0||busy||dlgOpen||pie.open)return;doorT=.1;const it=doorAhead(ux,uz);if(!it)return;if(doorHeld&&t-doorAt<1.6)return;doorHeld=true;doorAt=t;
  if(it.k==='hdoor'){if(P.home==='vn'&&venues.open&&venues.open.id==='police'&&jailed())return leaveMenu();playAct(player,'use',.6);leaveHome();}else if(it.k==='sale')goInOwn(ownHouse(it.key));else act(it.k,it);
  // the view comes out behind him, so the same key keeps him going the same way
  later(()=>{if(P.act&&P.act.use)P.act=null;cam.yaw=P.yaw+Math.PI;doorAt=t;},700);}
// S steps him backwards, still facing the way he was (owner, 2026-12-23: "i hope s allows me to walk backward instaed of turning me around").
// W A S D (or the arrows) on foot, as well as tapping: the same walk as the controller's stick, Shift walks slowly. A place that has its
// own keys (the surf, a fight, the lake) takes them before they get here
// E uses the nearest thing or talks to the nearest person, as ✕ does; G (R2) steps in or goes on patrol in Gotham
addEventListener('keydown',e=>{if(!/^Key[EG]$/.test(e.code)||e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')||(e.target&&e.target.isContentEditable)||busy||cam.fly||drive.driving||(hb&&hb.on)||playing()||pie.open||dlgOpen||padLayers().some(shown))return;e.code==='KeyE'?padUse():stepIn();});
const stepIn=()=>{const b=gplay&&gplay.off;if(b&&!busy&&!playing()&&b.style.display!=='none')b.click();};
const wasd={};const WALKK={KeyW:'u',ArrowUp:'u',KeyS:'d',ArrowDown:'d',KeyA:'l',ArrowLeft:'l',KeyD:'r',ArrowRight:'r',ShiftLeft:'s',ShiftRight:'s'};
addEventListener('keydown',e=>{const k=WALKK[e.code];if(!k||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')||(e.target&&e.target.isContentEditable))return;wasd[k]=true;if(!e.repeat)stale[k]=false;if(e.code.startsWith('Arrow')&&!drive.driving&&!padLayers().some(shown))e.preventDefault();});
addEventListener('keyup',e=>{const k=WALKK[e.code];if(k){wasd[k]=false;stale[k]=false;}});const keyOn=k=>wasd[k]&&!stale[k];addEventListener('blur',()=>{for(const k in wasd)wasd[k]=false;});
const flyK={};addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||'')||(e.target&&e.target.isContentEditable)||pie.open||dlgOpen||padLayers().some(shown))return;if(e.code==='KeyV'&&!e.repeat)setFly(!cam.fly);else if(cam.fly&&(e.code==='KeyE'||e.code==='KeyQ')){flyK[e.code]=1;e.stopImmediatePropagation();}else if(cam.fly&&e.code==='Escape'&&!e.repeat){setFly(false);e.stopImmediatePropagation();}},true);addEventListener('keyup',e=>{delete flyK[e.code];});addEventListener('blur',()=>{delete flyK.KeyE;delete flyK.KeyQ;});
let camTurn=0,camHand=0,camHold=0,camTurnT=0;
function wasdStep(dt){if(t-camTurnT>.12)camTurn=0;if(!talkOn()){for(const k in stale)stale[k]=false;stickStale=false;}const lx=(keyOn('r')?1:0)-(keyOn('l')?1:0),ly=(keyOn('d')?1:0)-(keyOn('u')?1:0);if(cam.fly){if(!cam.loose)cam.fly=false;else if(!padLayers().some(shown))flyBy(lx,ly,(flyK.KeyE?1:0)-(flyK.KeyQ?1:0),wasd.s,dt);return;}if(!lx&&!ly||busy||drive.driving||(hb&&hb.on)||(lake&&lake.on)||(fort&&fort.on)||(beach&&beach.on)||(tennis&&tennis.on)||(doomP&&doomP.on)||fights()||padLayers().some(shown))return;
  if(cam.loose)follow0();const L=Math.hypot(lx,ly),x=P.x,z=P.z;
  // the view turns with him (owner, 2026-12-26: "when i walk with wasd and i turn i want the camera to turn too"): it comes round behind him while he holds a turn,
  // easing in and out. Walking straight leaves it alone, and so does his own hand on the view, for a moment
  if((cam.hand||0)!==camHand){camHand=cam.hand||0;camHold=1;}camHold=Math.max(0,camHold-dt);camTurn+=((camHold||arms&&arms.aim>.1?0:-lx*(ly>0?1.1:ly?1.5:2.1))-camTurn)*(1-Math.exp(-dt*7));camTurnT=t;cam.yaw+=camTurn*dt;
  padWalk(lx/L,ly/L,!wasd.s,dt,ly>0);}
function padUse(){if(lake&&lake.on){lake.press();later(()=>lake.release(),lake.pw?700:260);return;}if(fort&&fort.on)return fort.press();if(beach&&beach.on){beach.press();later(()=>beach.release(),beach.mode==='toss'?430:beach.mode==='volley'?700:560);return;}if(doomP&&doomP.on){doomP.press();later(()=>doomP.release(),500);return;}if(tennis&&tennis.on)return tennis.press();let best=null,bd=2.8;for(const it of interactables()){const d=Math.hypot(it.x-P.x,it.z-P.z);if(d<bd){bd=d;best=it;}}
  if(P.mode==='city'||P.mode==='home'){let n=null,nd=Math.min(bd,2.6);for(const q of folk(P.mode,P.mode==='home'?floorY():null)){const d=Math.hypot(q.x-P.x,q.z-P.z);if(d<nd){nd=d;n=q;}}if(n)return talkToNpc(n);}
  if(best&&!(drive.beside(2.8)&&bd>1.6))return hitThing(best);if(drive.beside())return drive.toggle();if(P.mode==='city'&&crowd&&crowd.list){let n=null,nd=2.6;for(const q of crowd.list){if(q.hidden)continue;const d=Math.hypot(q.x-P.x,q.z-P.z);if(d<nd){nd=d;n=q;}}if(n)return talkToNpc(n);}
  status('Nothing to use here. Walk up to something or someone and press ✕.',2200);}
function padBack(){if(pie.open){const c=document.querySelector('#pie .pc');if(c)c.click();else pie.close();return;}if(dlgOpen){const b=[...document.querySelectorAll('#dlg .opts button')].pop();if(b)b.click();else closeDialogue();return;}
  for(const el of padLayers().reverse()){if(!shown(el))continue;if(el.id==='phone'){el.querySelector('[data-nav="back"]').click();return;}   // the phone's own back: one screen back, away from its first one (it used to press whatever on it read like Close or Done)
    const x=[...el.querySelectorAll('button,[data-close],.x,.close')].find(b=>/^\s*([✕×‹]|(x|close|back|done|goodbye|leave)\b)/i.test(b.textContent||b.getAttribute('aria-label')||'')||b.matches('[data-close],.x,.close'));if(x){x.click();return;}el.style.display='none';return;}
  dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));}
// what he is playing right now, for the pause menu and the controller (pause.js)
const playing=()=>{const f=fights();if(f)return {key:f===spar||f===bspar?'spar':f===wild?'savage':f===gplay?'gothcity':'marches',g:f,fight:1};for(const [key,g] of [['tennis',tennis],['golf',golf],['hoops',hoops],['fort',fort],['lake',lake],['beach',beach],['doom',doomP]])if(g&&g.on)return {key,g};return null;};
// asking the page what is showing makes it lay itself out again: eight times a second is plenty (it was every picture)
let anyAt=-1e9,anyIds=[];const anyShown=(...not)=>{const n=performance.now();if(n-anyAt>120){anyAt=n;anyIds=padLayers().filter(shown).map(el=>el.id);}return anyIds.some(i=>!not.includes(i));};
const pause=new Pause({game:playing,busy:()=>busy||photo&&photo.on||pie.open||dlgOpen||anyShown('pause','panel')});
const gamepad=new Gamepad({arms:()=>arms,game:()=>{const G=playing();return G&&!G.fight?G:null;},pause:()=>pause.toggle(),stepIn,quest:()=>fights(),build:()=>hb&&hb.on?hb:null,toast:status,layers:padLayers,menuOpen:()=>pie.open||dlgOpen||anyShown('panel'),
  back:padBack,scroll:dy=>{const L=padLayers().filter(shown).pop();if(L)L.scrollTop+=dy;},walk:stickWalk,use:padUse,
  selfMenu:()=>selfPie(innerWidth/2,innerHeight/2),phone:()=>{if(player)playAct(player,'phone',2.2);ui.openPhone('home');},places:()=>$('bPlaces').click(),
  recentre:()=>follow0(),look:(dy,dp)=>turnBy(-dy,dp),fly:()=>cam.fly,setFly,flyBy,zoom:f=>{if(f!==1)zoomBy(f);},
  driving:()=>drive.driving,drive:(th,st)=>{drive.pad.throttle=th;drive.pad.steer=st;}});
// the street cars are only placed and drawn where the camera can see them (people.js update): a third of them, most of the time
const _carM=new THREE.Matrix4(),_carF=new THREE.Frustum();
// building: time stands still. Only the view, what streams in round it and the controller go on
function buildStep(dt){t+=dt;clock.t=t;gamepad.update(dt);streamT-=dt;centre();if(streamT<=0){streamT=.25;if(view()==='city'&&!busy)showAreas();propDetail(HIM);stream.near(HIM.x,HIM.z);stream.update([[HIM.x,HIM.z]],.25);}cam.tx=cam.px;cam.tz=cam.pz;cam.ty=viewY()+.6;lvSync();}
let clockWas='';
function looseEye(){cam.tx=cam.px;cam.tz=cam.pz;const far=view()==='city'?clamp((Math.hypot(cam.px-P.x,cam.pz-P.z)-60)/160,0,1):0,own=view()!=='city'?floorY():cam.out?groundY(cam.px,cam.pz):P.y;cam.ty=(cam.out||!far?own:lerp(own,Math.max(0,groundY(cam.px,cam.pz)),far))+1+cam.ph;}   // near him at his height, far off at the height of the land there
let sounds=null;
// where he looks from and which way, on the ground
// The centre of every load / unload / full-detail distance (centre.js): where his character stands, or the car, boat or bike he is on. Always, with no exceptions (owner, 2026-12-27).
function centre(){UP.office=P.mode==='office';return HIM.set(P.x,baseY(),P.z);}
// Everything that has a full and a simpler version looks where he is on every picture he has moved a metre, so nothing waits for its turn while he drives (owner, 2026-12-27: "In the circle no
// matter how fats i needs to eb at full"); standing still, four times a second.
const seenAt={x:1e9,z:1e9,t:0};
function round(dt){const x=HIM.x,z=HIM.z;if(world.facadeKit)world.facadeKit.update(x,z);cars.view(x,z);seenAt.t+=dt;if(Math.hypot(x-seenAt.x,z-seenAt.z)<1&&seenAt.t<.25)return;const past=seenAt.t;seenAt.x=x;seenAt.z=z;seenAt.t=0;
  if(world.homes)world.homes.update(x,z);if(world.lakeHomes)world.lakeHomes.update(x,z);street.view(x,z);street.update();marina.view(x,z);fronts.view(x,z);neon.view(x,z);neon.update();pools.view(x,z);bridges.view(x,z);propDetail(HIM);stream.update([[x,z]],past);}
function step(dt){minePlayed.fig=player;if(hb&&hb.on)return buildStep(dt);if(pause.on||photo&&photo.still)return void gamepad.update(dt);if(arms)dt=arms.slow(dt);t+=dt;clock.t=t;gamepad.update(dt);keepPartner(dt);if(cake)cake.c.update(dt);if(P.mode==='home'&&home.update)home.update(dt,[[P.x,P.z],...(play?play.members.filter(m=>m.inside&&m.home===P.home&&m.fig.visible).map(m=>[m.x,m.z]):[]),...(P.home==='nb'?neighbors.at():[])]);if(!busy){neighbors.update(dt);venues.update(dt);apts.update(dt);}hl.tick(dt);tvs.update(dt,camera,P);hhBar.update(dt);if(sounds)sounds.tick(dt);
  // streaming (stream.js): what's near him or the camera loads, four times a second
  // his area follows wherever he is (every way of moving him lands here); crossing into another area only ever happens behind goArea's screen
  {const a=areaOfPos(P,area);if(a!==area)setArea(a,busy);split.tick(HIM);}HERE.y=P.mode==='city'&&player?player.position.y:0;
  if(P.mode==='city'){inKey='';outAt=outAt||{};outAt.x=P.x;outAt.z=P.z;}garageRun.update(dt);drive.update(dt);modP.update(dt);trailPlay.update(dt);side.update(dt);labScene.update(dt);miniMap.update(dt);   // his car (drive.js) and patrols / lab experiments (side.js)
  if(drive.driving&&!cars.sim.hisDriving&&drive.car)cars.sim.letHimOut([drive.car.x,drive.car.z,drive.car.yaw]);cars.sim.hisDriving=!!drive.driving;cars.sim.his=drive.owners().map(id=>drive.raw(id)).filter(c=>c&&isFinite(c.x)&&!c.garage).map(c=>[c.x,c.z,c.yaw||0]);   // nobody parks him in
  if(!cars.sim.where)cars.sim.where=()=>{const h=P.mode==='city'&&drive.body();return P.mode==='city'?[P,h&&h.o]:[];};
  nearTrees.group.visible=view()==='city';if(view()==='city')nearTrees.update(dt,HIM.x,HIM.z);else if(P.mode==='office')nearTrees.update(dt,1e6,1e6);   // 70 m over the street: every tree down there is its simpler version
  if(P.mode==="home"&&home.overhead)home.overhead(camera);
  centre();round(dt);ringWarm(dt);streamT-=dt;if(streamT<=0){streamT=.25;if(view()==='city'&&!busy)showAreas();indoorTick();if(build)build.tick();if(park&&inPlay&&(parkT-=.25)<=0){parkT=20;park.settle();}sweepT=(sweepT||0)+1;if(sweepT%4===0)split.sweep();}for(let i=timers.length-1;i>=0;i--){if(timers[i].at<=t){const f=timers[i].fn;timers.splice(i,1);f();}}
  $('hint').style.display=(selected||dlgOpen)?'none':'block';life.tick(sky.hour,dt);if(famed)famed.tick(dt);if(agent&&(agentT-=dt)<=0){agentT=.7;agent.look();if(P.mode==='city'&&crowd.follow)crowd.follow(P.x,P.z,area);}clubLines.update(dt,P.x,P.z,P.mode==='city');P.speed=life.me.needs.energy<15?3.5:4.6;life.me.pos=herePos();if(resumeRef)resumeRef.tick(dt);wasdStep(dt);updatePlayer(dt);if(knock&&knock.step(dt)){P.moving=false;player.position.set(P.x,P.y+(P.lift||0),P.z);}if(arms){arms.update(dt);calmStep();}faceCover.update(dt);reading.update(dt);talkHold.tick(P,talkOn(),dt);if(dlgOpen&&talkHold.active){const hp=talkHold.pos();if(hp&&Math.hypot(hp[0]-P.x,hp[1]-P.z)>8)closeDialogue();}updateOther(dt);updateStand(dt);ui.tick(dt);play.update(dt,t);updatePersonas(dt);if(P.mode==='city'){crowd.update(dt,t);if(crowdBodies)crowdBodies.update(dt,HIM);if(patrol)patrol.update(dt);if(faces)faces.update(dt);if(finds)finds.update(dt);if(gangs){if(play&&play.ui&&!play.ui.gangs)play.ui.gangs=()=>gangs;gangs.update(dt);}if(residents)residents.update(dt,camera,groundY);}if(simPeople)simPeople.update(dt,camera,{area,mode:P.mode,home:P.home});lodFigures();if(P.mode==='city'){// the traffic knows the clock, him (on foot or in his car) and the people walking near the road
    tidyT-=dt;if(tidyT<=0){tidyT=2;drive.tidy();}
    const T=cars.sim;T.hour=sky.hour;T.blockers.length=0;const hb=crashStep(dt);if(!drive.driving&&!(rides&&rides.on))T.blockers.push({x:P.x,z:P.z,r:.5,walk:true});
    if(hb){const o=hb.o,still=Math.abs(o.v||0)<.4;T.blockers.push({x:o.x,z:o.z,yaw:o.yaw||0,hl:hb.hl,hw:hb.hw,car:true,still});}
    T.peds.length=0;const cx=camera.position.x,cz=camera.position.z;for(const p of crowd.list)if(Math.abs(p.x-cx)<120&&Math.abs(p.z-cz)<120)T.peds.push(p);
    if(residents)for(const p of residents.list)if(Math.abs(p.x-cx)<120&&Math.abs(p.z-cz)<120)T.peds.push(p);
    _carM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);_carF.setFromProjectionMatrix(_carM);cars.frustum=window.__shotCam?null:_carF;
    cars.update(dt);if(theft&&play)theft.update(dt);if(rides)rides.update(dt);for(const e of T.events.splice(0))if(e.kind==='honk')honk(Math.hypot(e.x-cx,e.z-cz),{long:e.long,pitch:.9+(e.id%5)*.05});}
  healthStep(dt);marina.update(dt);if(area==='empirewood'){gatePts.length=0;gatePts.push(P);for(const c of cars.sim.cars)if(world.gate&&Math.hypot(c.x-world.gate.x,c.z-world.gate.z)<40)gatePts.push(c);fronts.gateTick(dt,gatePts);}if(area==='airport')air.step(dt,P.mode==='city'?P:null);if(area==='port')portMoves.step(dt,P.mode==='city'?P:null);fronts.update();jobs.tick(dt);
  if(chatFocus){cam.tx=chatFocus.x();cam.tz=chatFocus.z();cam.dist=Math.min(cam.dist,11);}   // speaking: the persona in frame
  // he moved the camera: it stays put, at HIS height (owner, 2026-12-19: "buildings should never have my camera going up and down…
  // it needs to stay at my character level"; it used to jump to the roof of whatever building it was over, heightAt)
  else if(cam.loose)looseEye();
  else if(!selected||P.mode!=='office'){cam.tx=P.x;cam.tz=P.z;cam.ty=(offFloor(viewFl())?viewY():P.y)+1;}else{const a=AI[selected];cam.tx=a.x;cam.tz=a.z;cam.ty=OFFY+1;}
  if(selected&&(P.mode==='office'||AI[selected].state==='follow')){const a=AI[selected];selRing.position.set(a.x,(a.state==='follow'?a.y:OFFY)+.1,a.z);}
  if(boardFocus>0){boardFocus-=dt;cam.tx=office.boardPos.x;cam.tz=office.boardPos.z;cam.ty=OFFY+1.8;cam.dist=Math.min(cam.dist,12);if(boardFocus<=0)recenter();}
  if(cam.rise){const u=clamp((t-cam.rise.t0)/cam.rise.dur,0,1),e=smooth(0,1,u);if(P.mode==='city'){cam.ty=lerp(cam.rise.from.ty,OFFY+1.5,smooth(0,.5,u));cam.dist=lerp(cam.rise.from.dist,22,smooth(0,.5,u));cam.pitch=lerp(cam.rise.from.pitch,.72,e);cam.tx=25;cam.tz=-18;}}
  else if(P.mode==='office'&&cam.dist>cam.max)cam.dist=cam.max;
  // door animation
  const near=P.mode==='office'?Math.hypot(P.x-office.elev.x,P.z-office.elev.z)<4.5:false;const o=near||busy&&P.mode==='office'?.8:0;if(office.doors){const ax=office.doors.axis||'x';office.doors.l.position[ax]+=((office.doors.lx-o)-office.doors.l.position[ax])*Math.min(1,dt*5);office.doors.r.position[ax]+=((office.doors.rx+o)-office.doors.r.position[ax])*Math.min(1,dt*5);}
  boardT-=dt;if(boardT<=0){boardT=P.mode==='office'?.5:2;if(office.board)drawBoard(office.board,jobs.jobs,jobs.note,boardNames);}
  if(selected&&Math.floor(t*4)!==Math.floor((t-dt)*4))renderPanel();
  // day/night
  sky.setUnder(quest&&quest.below?3:inLab()?1:P.mode==='home'&&P.home==='vn'&&venues&&venues.open&&venues.open.live?2:0);sky.update(dt,{x:cam.sx,y:cam.sy,z:cam.sz},camera);if(fights())fights().grade(sky);if(player&&player.userData.label)player.userData.label.visible=!fights()&&!(arms&&arms.aim>.1)&&!(photo&&photo.on);cam.aimK=arms?arms.aim:0;if(area==='gothcity'){world.gotham.update(dt,P.x,P.z,sky.wxNow.rain,camera);if(P.mode==='city')gothamer().tick(dt);}places.update(dt,P.mode,P);walkers.update(dt,P,P.mode===walkers.mode);places.light(sky,P.mode,P);if(area==='port'&&P.mode==='city')portFlood(sky,P);if(world.shopMat)world.shopMat.emissiveIntensity=sky.s.night*.55;
  lvSync();const g=sky.win;nightWindows(g);signNight(g);clubSignNight(g);for(const m of world.winMats)m.emissiveIntensity=.03+g*.8;world.lampMat.emissiveIntensity=sky.s.night*1.6;street.night(sky.s.night);neon.night(sky.s.night);tickPools(t,sky.s.night,world.hillsHomes);if(area==='latveria'&&world.latveria)world.latveria.turn(Math.min(dt,.1),1+.35*Math.sin(t*.13));tickOcean(oceanT=t);swim.tick(dt);dionTick(dt);stephTick(dt);petTick(dt);wildTick(dt);partyTick(dt);festTick(dt);matchTick(dt);{const hf=view()==='home'&&home&&home.floors?home.floors[home.viewFloor??home.floor??0]:null;pools.indoor(hf?hf.rooms:null,()=>downlights(home));sky.setRoom(!!hf);pools.outside(hf?sky.outK||1:1);pools.night(view()==='city'?sky.s.night*(places.flood?.1:1):hf?.62+.38*sky.s.night:0);}fronts.night(sky.s.night);bridges.night(sky.s.night);post.night(sky.s.night);cars.nightK=sky.s.night;
  const lit=Math.min(1,.15+sky.s.night)*(P.mode==='office'?1:0);office.lights.forEach(l=>l.intensity=lit*(mobile?130:90));
  for(const m of office.holoMeshes)m.rotation.y+=dt*.8;
  world.water.offset.x+=dt*.004;world.water.offset.y+=dt*.002;if(world.river){world.river.tex.offset.x-=dt*.03;world.river.tex.offset.y+=dt*.002;}if(world.bay){world.bay.tex.offset.x+=dt*.006;world.bay.tex.offset.y+=dt*.003;}
  if(P.mode==='city'){const z=places.zone('city',P.x,P.z),w=z==='chapel'?'ABRAHAM\'S CHAPEL':(AREAS[area]||AREAS.city).name.toUpperCase();if($('where').textContent!==w)$('where').textContent=w;}else if(P.mode==='home'){const w=homeSign();if($('where').textContent!==w)$('where').textContent=w;}
  const ck=fmtClock()+(sky.wxNow&&sky.wxNow.temp!=null?' · '+sky.wxNow.temp+'°F'+(sky.wxNow.label?' '+sky.wxNow.label:''):(sky.s.night>.6?' · Night':sky.hour<8.5?' · Morning':sky.hour<17?' · Day':' · Evening'));if(ck!==clockWas)$('clock').textContent=clockWas=ck;}
function applyReach(dt){const r=P.reach;if(!r||!player)return;if(!P.act||P.act.use!==r.use){P.reach=null;return;}r.t+=dt;
  const w=Math.max(0,Math.min(1,r.t/.45,(r.secs-r.t)/.45));if(w>0)handOn(player,new THREE.Vector3(r.x,r.y,r.z),w);}
// two bodies really touch (contact.js, owner 2026-12-17: "not air hug"): after both are posed this frame, he steps the last bit in
// and both arms reach onto the other body; it eases in over half a second and out over the last half
function applyTouch(dt){applyReach(dt);if(touchScene&&touchScene.t>touchScene.secs)touchScene=null;const s=(socialBusy&&socialBusy.touch)||touchScene;if(!s||!s.fig||!player)return;s.t+=dt;
  const w=Math.max(0,Math.min(1,s.t/.5,(s.secs-s.t)/.5));if(w<=0)return;
  const m=contact(player,s.fig,s.kind,w,1.2*Math.max(dt,.016));
  if(m){P.x+=m.x;P.z+=m.z;player.position.x+=m.x;player.position.z+=m.z;}
  contact(s.fig,player,s.kind,w,0);}   // their arms reach for me too (they don't move)
// Shaders are built before they're needed (2026-12-19, the lag): a material's first picture used to build its shader right then, a
// stall of a frame or more on a tablet each time something new came into view. Behind the loading screens (start, every area) the
// whole scene's shaders are built at once, in parallel on the graphics chip where it can, with the picture buffer the scene is really
// drawn into (post.js), so they match the ones drawing will ask for. Never holds a screen up more than a few seconds.
// new models that stream in while he plays (a car's close-up model, street furniture): their shaders are built in the background
// before they're shown (owner, 2026-12-19: "still laggy"); walking into a new block built ~19 at first sight, a freeze each on a phone.
// Resolves when they're ready or after maxMs, whichever is first; never throws. ?warm=0 off.
function warmObjs(list,maxMs=4000,all=false){if(list&&!all&&merge.on)list=list.filter(o=>!merge.ok(o));   // merged pieces are drawn by their batch: Merge warms that
  if(!renderer.compileAsync||q.get('warm')==='0'||!list||!list.length)return null;
  return new Promise(res=>warmQ.push({list,maxMs,res,units:null,ps:[]}));}
// They wait in line and a few milliseconds of them are done a picture (behind a loading screen, as many as there are). Walking into a new block asked for some fifty at once, and each of them
// went over everything on the map again to find the lamps: half a second in one picture (2026-12-27, "i dont want to lag at all"). The lamps are found once a picture now.
function warmTick(){warmAt=performance.now();if(!warmQ.length)return;const lim=busy||!inPlay?25:2.5,t0=warmAt,lamps=[];scene.traverseVisible(o=>{if(o.isLight)lamps.push(o);});
  const prev=renderer.getRenderTarget(),rt=post.on&&post.composer?post.composer.renderTarget2:null;scene.traverseVisible=f=>lamps.forEach(f);if(rt)renderer.setRenderTarget(rt);
  try{do{const J=warmQ[0];try{if(!J.units){J.units=[];const seen=new Set();for(const o of J.list)o.traverse(m=>{if(!m.material)return;const k=[].concat(m.material).map(x=>x.uuid).join()+!!m.isSkinnedMesh+!!m.isInstancedMesh+!!m.isBatchedMesh+!!m.instanceColor+!!m.receiveShadow+Object.keys(m.geometry&&m.geometry.attributes||{});if(!seen.has(k)){seen.add(k);J.units.push(m);}});}
      const m=J.units.shift();if(m)J.ps.push(renderer.compileAsync({traverse:f=>f(m),traverseVisible(){}},camera,scene));}catch(e){J.units=[];console.warn('shader warm-up',e&&e.message);}
    if(!J.units.length){warmQ.shift();Promise.race([Promise.all([...J.ps,sendPics(J.list)]),new Promise(r=>setTimeout(r,J.maxMs))]).catch(()=>{}).then(J.res);}}while(warmQ.length&&performance.now()-t0<lim);}
  finally{delete scene.traverseVisible;renderer.setRenderTarget(prev);}}
// Just outside the circle, shaders only (no file and no picture is fetched for it): what is hidden and stands where he will be in the next few seconds, a few metres on foot and far down the road in a
// car, gets its shader built a piece a picture before it shows, so it never costs a jerk. The walk over the map takes a third of a millisecond a picture.
const ringAt={x:0,z:0,vx:0,vz:0,todo:[],rest:0,had:new WeakSet(),n:0};
function ringWarm(dt){const R=ringAt;if(!inPlay||busy||P.mode!=='city'){R.x=HIM.x;R.z=HIM.z;R.vx=R.vz=0;R.todo.length=0;return;}const k=Math.min(1,dt*4),d=Math.max(dt,.004);let vx=(HIM.x-R.x)/d,vz=(HIM.z-R.z)/d;R.x=HIM.x;R.z=HIM.z;if(Math.hypot(vx,vz)>150)vx=vz=0;R.vx+=(vx-R.vx)*k;R.vz+=(vz-R.vz)*k;
  if(!R.todo.length){R.rest-=dt;if(R.rest>0)return;R.rest=.5;R.todo.push(scene,true);}if(warmQ.length>3)return;
  const ax=R.vx*3,az=R.vz*3,ll=ax*ax+az*az,t0=performance.now();while(R.todo.length&&performance.now()-t0<.3)for(let i=0;i<40&&R.todo.length;i++){const v=R.todo.pop(),o=R.todo.pop(),on=v&&o.visible;for(const c of o.children)R.todo.push(c,on);if(on||!o.material||R.had.has(o))continue;
    const e=o.matrixWorld.elements,dx=e[12]-HIM.x,dz=e[14]-HIM.z;if(!e[12]&&!e[14])continue;const s=ll?Math.max(0,Math.min(1,(dx*ax+dz*az)/ll)):0;if(Math.hypot(dx-s*ax,dz-s*az)>CIRCLE+8||gapY(e[13]))continue;
    R.had.add(o);if([].concat(o.material).every(m=>renderer.properties.get(m).currentProgram)||merge.on&&merge.ok(o))continue;R.n++;warmQ.push({list:[],maxMs:4000,res(){},units:[o],ps:[]});}}
// shaders that were still built at the moment something was first drawn: when, how many, how long that picture took, which (tests)
const FRESH=[];function noteFresh(n0,t0){const L=renderer.info.programs,n=L.length;if(n>n0&&inPlay){FRESH.push([Math.round(t0),n-n0,Math.round(performance.now()-t0),L.slice(n0,n0+4).map(p=>p.name).join()]);if(FRESH.length>300)FRESH.shift();}}
setInterval(()=>{if(warmQ.length&&performance.now()-warmAt>300)warmTick();},150);   // no pictures being drawn (a loading screen, another app in front): the line still moves
// the pictures on something new go to the graphics chip a few at a time, before it is shown (owner, 2026-12-27: "as smooth as possible"). They used to go all at once in the picture it first
// appeared in. Same pictures, same size.
async function sendPics(list){const T=new Set();for(const o of list)o.traverse(q=>{for(const m of [].concat(q.material||[]))for(const k in m){const t=m[k];if(t&&t.isTexture&&!t.isRenderTargetTexture&&!t.isVideoTexture&&t.version>0&&t.image&&t.image.complete!==false)T.add(t);}});
  let t0=performance.now();for(const t of T){if(renderer.properties.get(t).__version===t.version)continue;if(performance.now()-t0>3){await new Promise(r=>{let d=0;const f=()=>{if(!d++)r();};requestAnimationFrame(()=>setTimeout(f,0));setTimeout(f,80);});t0=performance.now();}
    try{const w=t.image&&t.image.width||0;renderer.initTexture(t);if(w>=1024&&!t.isCompressedTexture)t0=-1e9;}catch(e){}}}
// three's own compileAsync throws (and never finishes) when the picture is lost while shaders are still compiling: a material that
// has no program yet is simply built when it's first drawn. 15 s at most.
renderer.compileAsync=(g,c,target=null)=>{const mats=renderer.compile(g,c,target),t0=performance.now();return new Promise(res=>{const check=()=>{
  for(const m of [...mats]){const p=renderer.properties.get(m).currentProgram;if(!p||p.isReady())mats.delete(m);}
  if(!mats.size||performance.now()-t0>15000)res(g);else setTimeout(check,10);};setTimeout(check,renderer.extensions.has('KHR_parallel_shader_compile')?0:10);});};
// what is showing, and what is hidden but stands inside the circle. The engine's own warm-up goes over the whole map, hidden places too: 281 shader programs when the game opened in the office, over
// 1 MB of the graphics process each on the test machine (2026-12-28, "Nothing should be in memory unless im there")
function drawnHere(){const L=[];(function go(o,v){v=v&&o.visible;if(o.material){const e=o.matrixWorld.elements;if(v||(e[12]||e[14])&&Math.hypot(e[12]-HIM.x,e[14]-HIM.z)<CIRCLE&&!gapY(e[13]))L.push(o);}for(const c of o.children)go(c,v);})(scene,true);return L;}
// the shaders of what isn't drawn any more go too; only behind the lift's shut doors, for they are built again when that place comes back
function dropShaders(){const S=new Set(),mats=o=>[].concat(o.material||[]);let n=0;for(const o of drawnHere())for(const m of mats(o))S.add(m);scene.traverse(o=>{for(const m of mats(o))if(m&&!S.has(m)){S.add(m);m.dispose();n++;}});ringAt.had=new WeakSet();return n;}
function warmShaders(maxMs=3500){if(!renderer.compileAsync||q.has('capture')||q.get('warm')==='0')return Promise.resolve();
  try{const prev=renderer.getRenderTarget(),rt=post.on&&post.composer?post.composer.renderTarget2:null;let p;
    if(rt)renderer.setRenderTarget(rt);const L=drawnHere();try{p=renderer.compileAsync({traverse:f=>L.forEach(f),traverseVisible(){}},camera,scene);}finally{renderer.setRenderTarget(prev);}
    return Promise.race([p,new Promise(r=>setTimeout(r,maxMs))]).catch(()=>{});}catch(e){console.warn('shader warm-up',e&&e.message);return Promise.resolve();}}
// Everything that will be drawn here is put together, its shaders built, and drawn a time or two while the loading screen is still up. It used to lift with some 200 batches still to make: the first
// seconds in a new place were the worst of all (2026-12-27, the lag). 9 s at most; ?capture = the picture tools wait for themselves
async function allDrawn(ms=9000){if(q.has('capture'))return;const t0=performance.now(),el=()=>performance.now()-t0,rest=n=>new Promise(r=>setTimeout(r,n));let clean=0;
  try{while(el()<ms&&clean<2){merge.scan();while(merge.todo.size&&el()<ms){merge.build(false,30);warmTick();await rest(0);}let w=warmQ.length;for(const b of merge.by.values())if(b.warming&&!b.gone)w++;if(w){clean=0;warmTick();await rest(15);}else{clean++;await rest(40);}}
    for(let i=0;i<4&&el()<ms+1500;i++)await Promise.race([new Promise(r=>requestAnimationFrame(r)),rest(250)]);}catch(e){console.warn('all drawn',e&&e.message);}}
// Everyone on the office floor was drawn, eyelashes and all, while he was down in the street: 70 m up behind the glass, close to half of
// every picture's separate drawings (measured 2026-12-23: 157 of 378). From the street, or anywhere over 60 m from them, they go on
// with their day undrawn and unposed; the moment he is up there or near, they are drawn as before.
const mirrors=new Mirrors(renderer,q.get('q')==='low');
const farOffice=q.get('farrooms')==='0'?null:new FarRooms(OFFICE_ROOTS),farPent=new FarRooms([homes.tarell.root]);
let upL=null,upT=0;const _upV=new THREE.Vector3();
function upstairs(){if(!upL||++upT>240){upT=0;upL=[];const add=(o,d)=>{if(o.userData&&o.userData.setPose){upL.push(o);return;}if(d&&o.isGroup)for(const c of o.children)add(c,d-1);};for(const o of OFFICE_ROOTS)add(o,2);}
  const hid=[],away=P.mode!=='office';for(const f of upL){let y=f.position.y;for(let p=f.parent;p;p=p.parent)y+=p.position.y;const far=away&&y>OFFY-3&&_upV.set(f.position.x,y,f.position.z).distanceTo(camera.position)>60;
    if(f.matrixWorldAutoUpdate===far)f.matrixWorldAutoUpdate=!far;if(far&&f.visible){f.visible=false;hid.push(f);}}return hid;}
const sunCull=SHADOWS&&q.get('suncull')!=='0'?new ShadowCull(sky.sunL):null;   // shadows nobody can see aren't drawn (shadowCull.js)
let inPlay=false;   // true once the first loading screen is gone
// ---- opening the game (owner, 2026-12-27: "on load into game i dont still want to see things loading everything shukd alraedy be ready when i see the game"): the title stays until all that stands
// inside the circle round him is there in full, batched, its shaders built and drawn once in every direction, and the simpler versions beyond it are in. The clock and everybody stand still meanwhile and
// nothing is drawn behind the title. As long as files are on their way it waits, however slow the line is
// (patient.js): it stops waiting only when none is coming any more and nothing has changed for 15 s, or 75 s after the last piece came in (logged).
const veil={hold:false,dark:false,ms:0,left:null};
function notYet(){const o={inCircle:notFull(),loading:queued(),files:stream.onWay,rooms:stream.lacking(HIM.x,HIM.z,CIRCLE),fronts:fronts.busy()?1:0,people:crowdBodies&&P.mode==='city'?crowdBodies.lacking(HIM.x,HIM.z):0,fresh:merge.fresh.length,batches:merge.todo.size,shaders:warmQ.length,body:player&&player.userData.bodyOn&&!player.userData.rigged?1:0};
  for(const b of merge.by.values())if(b.warming&&!b.gone)o.shaders++;o.all=Object.values(o).reduce((a,b)=>a+b,0);return o;}
async function opening(){const t0=performance.now(),el=()=>performance.now()-t0,rest=n=>new Promise(r=>setTimeout(r,n)),cap=mobile&&q.get('open')!=='full'?9000:75000;let most=1,shown=70,sig='',moved=t0,calm=0,n=null;
  const say=()=>{shown=Math.max(shown,Math.min(99,70+Math.floor(29*(1-n.all/most))));if(stream.STREAMED)$('loadMsg').textContent=`Loading the city… ${shown}%`;};
  const pics=async()=>{const y=cam.yaw;veil.dark=false;for(let i=0;i<4;i++){cam.yaw=y+i*Math.PI/2;try{render(1e-3,true);}catch(e){fault(e);}await rest(0);}cam.yaw=y;snapCam();veil.dark=true;};
  setTimeout(()=>{veil.hold=true;},1200);veil.dark=true;await rest(250);
  try{for(;;){centre();try{round(9);}catch(e){fault(e);}if(crowdBodies)crowdBodies.acc=9;const t=performance.now();if(calm)merge.scan();while(merge.todo.size&&performance.now()-t<30)merge.build(false,30);warmTick();
      n=notYet();most=Math.max(most,n.all);say();const s=JSON.stringify(n);if(s!==sig){sig=s;moved=performance.now();}
      if(!n.all&&el()>1400){if(++calm===3)await Promise.race([warmShaders(15000),rest(15000)]);if(calm===4)await pics();if(calm>6)break;}else calm=0;
      const now=performance.now(),coming=line.coming>0||stream.onWay>0;if(cap<75000?el()>cap:giveUp(now-Math.max(moved,line.last),coming,now-Math.max(t0,line.last),cap)){console.warn('opened before everything was there:',sig);await Promise.race([warmShaders(15000),rest(15000)]);await pics();break;}
      await rest(calm?40:15);}}catch(e){console.warn('opening',e&&e.message);}
  veil.ms=Math.round(el());veil.left=notYet();veil.dark=false;}
function render(dt=0.016,snap=false){warmTick();tempo.easy=inPlay&&!busy&&!(creator&&creator.open);placeCamera(dt,snap);if(arms&&!arms.view())arms.unview();{const a=horizon.air(camera.position.y);if(Math.abs(a-(sky.air??1))>.004){scene.fog.density*=a/(sky.air??1);sky.air=a;}}applyTouch(dt);riding.after(dt);if(hoops&&hoops.on)hoops.update(dt);if(golf&&golf.on)golf.update(dt);if(area==='lakeside'&&P.mode==='city')laker().after(dt);if(staff||P.mode==='home'&&P.home==='vn')staffer().after(dt),robber&&play&&play.sim&&robber.update(dt);if(area==='fort'&&P.mode==='city')forter().after(dt);if(area==='beach'&&P.mode==='city')beacher().after(dt);if(area==='latveria'||lfolk)folker().after(dt);if(doomP)doomP.after(dt);if(tour&&tour.on)tour.after(dt);if(fights()){if(!pause.on)fights().after(dt);}else if(gplay&&area==='gothcity')gplay.after(dt);if(tennis&&tennis.on)tennis.update(dt);if(portA||P.home==='vn'&&venues&&venues.open&&venues.open.id==='works')portAct().update(dt);if(world.hillsHomes.club&&P.mode==='city'&&area==='empirewood')world.hillsHomes.club.golf.tick(performance.now()/1000,P.x,P.z);kscene.afterPose(dt);labScene.afterPose(dt);merge.watch(world.homes&&world.homes.glb&&world.homes.glb.group,world.facadeKit&&world.facadeKit.group);reach.update(dt,P.mode==='city');merge.tick(dt,camera);if(farOffice){farOffice.tick(dt,camera,Many.rooms[0]);farPent.tick(dt,camera,Many.rooms[1]);}
  if(chatFocus&&chatFrac){const w=innerWidth,h=innerHeight;camera.setViewOffset(w,h,w*chatFrac/2,0,w,h);}
  needFliesTick(clock.t);holoTable.tick(dt);if(woo.active){woo.update(dt,wooHeads);if(woo.done()&&wooEnd)wooEnd();}
  if(photo&&photo.on)tagsG.visible=false;else if(!busy)tagsG.visible=P.mode==='city';nearTags();if(blades)blades.update(dt,P.mode==='city'&&area!=='savage'&&area!=='marches'&&!!player,P.x,groundY(P.x,P.z),P.z,[player]);
  if(shadowEvery&&!snap){const m=renderer.shadowMap;m.autoUpdate=false;if(shadowN--<=0){m.needsUpdate=true;shadowN=sharp&&sharp.move<=.6?2:1;}}else renderer.shadowMap.autoUpdate=true;
  split.rest();const up=upstairs();if(P.mode!=='city'&&!busy)mirrors.tick(scene,camera,[tagsG],snap);if(sunCull)sunCull.begin(camera);const pn=renderer.info.programs.length,pt=performance.now();if(!veil.dark)post.render();noteFresh(pn,pt);if(sunCull)sunCull.done();for(const f of up)f.visible=true;talkTick();}
function talkTick(){
  if(chatFocus){if(talkKeep)talkKeep();if(Math.hypot(chatFocus.x()-P.x,chatFocus.z()-P.z)>16){closeChat();chatFocus=null;chatFrac=0;camera.clearViewOffset();}return;}
  if(!talk.open){if(!chatFrac)talkKeep=null;return;}if(talkKeep)talkKeep();const n=talk.near&&talk.near();if(n&&Math.hypot(n[0]-P.x,n[1]-P.z)>16){talk.close();return;}talk.place();}
// smart sharpness (smooth.js): full while he stands still, as much as his device keeps smooth while he or the view moves
if(post.on&&(q.get('smooth')==='1'||!mobile&&!q.has('capture')&&!q.get('pr')&&q.get('smooth')!=='0')){let sv=null;try{sv=JSON.parse(localStorage.getItem('city-sharp')||'null');}catch(e){}sharp=new Smooth({ratio:pr,saved:sv});post.scale(sharp.k);}
const _cp=new THREE.Vector3(),_cq=new THREE.Quaternion();let sharpSaved='';
function sharpTick(ms){if(!sharp||photo&&photo.on)return;const mv=P.moving||camera.position.distanceToSquared(_cp)>1e-5||1-Math.abs(camera.quaternion.dot(_cq))>1e-7;_cp.copy(camera.position);_cq.copy(camera.quaternion);
  const k=sharp.tick(ms,mv);if(k){post.scale(k);const s=JSON.stringify(sharp.save());if(s!==sharpSaved){sharpSaved=s;try{localStorage.setItem('city-sharp',s);}catch(e){}}}}
// how smooth it runs on his device (smoothTest.js): Phone › Settings
const BUILD=(typeof document!=='undefined'&&[...document.scripts].map(s=>(/a\/([\w-]{6,})\.js/.exec(s.src)||[])[1]).filter(Boolean).pop()||'').slice(0,10);
const memNow=()=>({area,mb:performance.memory?Math.round(performance.memory.usedJSHeapSize/1e6):0,tex:renderer.info.memory.textures,geo:renderer.info.memory.geometries,fps:Math.round(1/Math.max(.001,slow))});
const chipName=()=>{try{const gl=renderer.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info');return String(gl.getParameter(x?x.UNMASKED_RENDERER_WEBGL:gl.RENDERER)).slice(0,60);}catch(e){return '';}};
const smoothT=new SmoothTest({save:()=>{const s=life.s;return s.smooth=Array.isArray(s.smooth)?s.smooth:[];},info:()=>({...memNow(),build:BUILD,sharp:sharp?+sharp.k.toFixed(2):1,ratio:+pr.toFixed(2),px:renderer.domElement.width+'x'+renderer.domElement.height,chip:chipName()}),say:(m,r)=>{toast(m,9000);status(m,9000);if(r){life.touch();life.save(true);}}});
// one thing going wrong never stops the game (2026-12-27: an error in one step ended the loop and the picture froze for good): the next picture is
// asked for whatever happens, and the same error is written down once
const faults=new Map();function fault(e){const k=String(e&&e.message||e),n=(faults.get(k)||0)+1;faults.set(k,n);if(n===1)console.error('game step failed: '+(e&&e.stack||k));}
function frame(now){try{frameOf(now);}catch(e){fault(e);}finally{requestAnimationFrame(frame);}}
function frameOf(now){const ms=now-lastFrame,dt=veil.hold?1e-4:Math.min(.05,ms/1000);lastFrame=now;if(creator&&creator.open&&!window.__paused){renderer.shadowMap.autoUpdate=true;creator.frame(dt,renderer);}else if(!window.__paused){const on=smoothT.on,I=renderer.info,a=on?performance.now():0;if(on){I.autoReset=false;I.reset();}try{step(dt);}catch(e){fault(e);}const b=on?performance.now():0;render(dt);if(on){smoothT.work(b-a,performance.now()-b,I.render.calls,I.render.triangles);I.autoReset=true;}sharpTick(ms);smoothT.tick(ms);
  slow=slow*.95+dt*.05;if(mobile&&slow>.034&&pr>.7&&!q.get('pr')){pr=Math.max(.7,pr-.15);renderer.setPixelRatio(pr);post.setSize();slow=.02;}}}
// ---- his car and the side activities (owner, 2026-12-13: "Have a car, drive." / "fight crime with Batman… experiments in the lab with Stephanie")
const trailPlay=new TrailPlay({scene,toast:status,P});const riding=new BikeRide({drive:()=>drive,P,player:()=>player,ground:groundY,status,hurt:v=>{health.hurt(P,Math.min(whiplash(v+6),Math.max(0,(P.hp||100)-5)));P.downT=Math.max(2.6,P.downT||0);if(life.me)life.me.hp=P.hp;}});let modP=null;const drive=new Drive({modding:()=>!!modP&&modP.on,riding:()=>riding,camHome:()=>follow0(),kerb:(x,z,fit,r=18)=>cars.sim.kerbSpot(x,z,r,fit),inLane:(x,z)=>cars.sim.inLane(x,z),outside:()=>{if(P.mode==='city')return P;if(P.mode==='office')return {x:25,z:-10.6,yaw:0};if(P.mode==='cave')return null;const e=home.exit;if(e)return e;const dn=P.home==='dion',h=dn?DION_HOUSE:HOUSE;return P.home==='garage'?GARAGE.out:{x:h.door[0],z:h.door[1]+(dn?-2.6:2.4),yaw:0};},way:c=>miniMap.set({x:c.x,z:c.z,name:'Your car'}),warm:l=>warmObjs(l,4000,true),sim:()=>play&&play.sim,cross:ex=>driveAcross(ex),garageIn:c=>garageIn(c),garageOut:()=>garageOut(),garageRun:()=>garageRun,indoors:()=>({y:homeY(),free:(x,z)=>home.nav.at(x,z)}),garageSpot:(c,id)=>garageSpot(c,id),act:(k,secs)=>{if(player)playAct(player,k,secs);},night:()=>sky.s.night,mire:(d,v0,inp,dt,r)=>trailPlay.mire(d,v0,inp,dt,r),scene,world,groundY,areaAt,area:()=>area,P,cam,life,toast:status,walkTo,exits:[],onWall:(c,r)=>{const b=drive.body();if(b&&r.speed>1.5){const s=r.back?-1:1;crash.wall(crash.body(c,b),r.speed,Math.sin(c.yaw)*s,Math.cos(c.yaw)*s);}},inside:(x,z)=>!!places.zone('city',x,z),people:()=>{const L=[],near=(x,z)=>Math.abs(x-P.x)<30&&Math.abs(z-P.z)<30;for(const n of crowd.list)if(near(n.x,n.z)&&!n.hidden&&!(n.gone>0)&&crowd.inArea(n.x,n.z))L.push([n.x,n.z]);if(residents)for(const r of residents.list)if(r.fig&&r.fig.visible&&near(r.x,r.z))L.push([r.x,r.z]);for(const r of riders.list)if(near(r.p.x,r.p.z)&&r.st!=='gone')L.push([r.p.x,r.p.z]);return L;},busy:()=>busy,onExit:e=>act('exit',e)});
modP=new ModPlay({P,cam,camera:()=>camera,drive:()=>drive,sim:()=>play&&play.sim,area:()=>area,patrol:()=>patrol,status,burst:(x,y,z,v)=>wrecks.burst(x,y,z,v)});
if(play)play.car.driveRef=()=>drive;   // one car: the life sim's tap menu drives drive.js's car
// ---- the garage door, from the car and on foot
// driving slowly up to the door, heading in: the door rolls up and the car goes into its bay (his first bay; Dion's the second)
function garageIn(c){if(busy||P.mode!=='city'||area!=='city')return false;const [hx]=[Math.sin(c.yaw)];
  if(!(Math.abs(c.z-GARAGE.door[1])<2.6&&c.x>GARAGE.door[0]&&c.x<GARAGE.door[0]+7.2&&hx<-.5&&c.v>.2))return false;
  if(garageRun.on)return false;const who=life.s.player,slot=who==='dion'?1:0;if(!garageRun.goIn(slot))return false;
  status('🅿️ The door rolls up. You park in your garage; the car is safe in here.',3200);return true;}
const garageRun=new GarageRun({drive:()=>drive,P,cam,scene,player:()=>player,groundY,door:GARAGE.door,out:GARAGE.out,ox:GARAGE.ox,oz:GARAGE.oz,bays:GARAGE_BAYS,home:()=>homes.garage,
  enter:()=>{if(busy)return false;enterHome('garage',[GARAGE.ox+10.2,GARAGE.oz]);return true;},
  toCity:f=>{busy=true;fadeTo(1,400);later(()=>{setMode('city');P.x=GARAGE.out.x;P.z=GARAGE.out.z;P.yaw=GARAGE.out.yaw;P.path=null;busy=false;f();const y=cam.yaw;snapCam();cam.yaw=y;fadeTo(0,500);},450);}});
// 🚗 (or Drive out) in the garage: out through the door onto the street, driving
function garageOut(){if(busy||P.mode!=='home'||P.home!=='garage'||!drive.inGarage())return false;return garageRun.goOut();}
function garageSpot(c,id){if(P.home!=='garage'||c.garage!=='pent')return null;const q=garageRun.spot(c.slot||0);if(q)return {...q,y:homes.garage.floorY+.02};const b=GARAGE_BAYS[c.slot||0];return b?{x:GARAGE.ox+b[0],y:homes.garage.floorY+.02,z:GARAGE.oz+b[1],yaw:Math.PI}:null;}
function garageMenu(){const has=drive.inGarage();openDialogue({who:'Garage',text:has?'Your car is in its bay.':'No car in here. Drive up to the door outside and it goes in.',
  options:[...(has?[{label:'🚗 Drive out',k:'drive'}]:[]),{label:'🚶 Walk out to the street',k:'walk'},{label:'Stay',end:true}]},op=>{
  if(op.k==='drive'){closeDialogue();garageOut();return{text:'',opts:[]};}if(op.k==='walk'){closeDialogue();leaveHome();return{text:'',opts:[]};}return{text:''};});}
const labScene=new LabScene({scene,kscene,P,camera,cam,mug:'lw_mug',player:()=>player,origin:()=>({x:homes.lab.ox,z:homes.lab.oz,y:places.byId('stephanie_lab').y}),steph:()=>player&&places.me&&places.me()==='stephanie'?null:places.byId('stephanie_lab'),actor:id=>places.me()===id?null:places.byId(id),
  stroll:(a,x,z,then)=>{if(!places.send(a.id,x,z,a.yaw,then))then();},walkTo:(x,z,then)=>walkTo(x,z,then),dlgOpen:()=>dlgOpen,names:v=>{for(const f of [player,...places.actors.map(a=>a.fig)]){const l=f&&f.userData.label;if(l)l.visible=v;}for(const b of places.bots||[])if(b.home==='lab')b.m.visible=v;},snap:()=>snapCam()});
const side=new Side({labScene,rig:(f,k,o)=>rigUp(f,k,o),act:(k,secs,f)=>{const fg=f||player;if(fg)playAct(fg,k,secs);},scene,world,groundY,areaAt,exits:EXITS,area:()=>area,P,life,toast:status,walkTo:(x,z,f,st)=>reachTo(x,z,f,st),places,makeFigure,labelSprite,deco:figDeco,busy:()=>busy,later,
  goTo:(x,z)=>{if(drive.driving)return drive.onTap({x,z});if(walkTo(x,z))showRing(x,z);},wayTo:id=>wayTo(id),lift:()=>rideLab(true),
  openDialogue:(d,f)=>openDialogue(d,f),closeDialogue:()=>closeDialogue(),dlgOpen:()=>dlgOpen,night:()=>sky.s.night>.5,advance:m=>sky.set(sky.hour+m/60),
  stopCar:()=>drive.getOut(),driving:()=>drive.driving});
// Someone the walking grid can't reach (S.T.E.P.H.A.N.I.E. at her lab bench is closed in by the benches on the lab's 2 m grid, so
// a tap on her did nothing): he walks to the closest point he can reach and they talk across the bench.
function reachTo(x,z,then,stop=1.9){const nav=navFor();if(!nav)return false;const pa=nav.path(P.x,P.z,x,z),end=pa&&pa[pa.length-1];
  if(end&&Math.hypot(end[0]-x,end[1]-z)<2.5)return walkTo(x,z,then,stop);
  const r=reachNear(nav,P.x,P.z,x,z);if(!r||r[2]>14)return false;return walkTo(r[0],r[1],then);}
{const ta=talkToActor;talkToActor=a=>{if(!a||a.resident||a.speed)return ta(a);const nav=navFor(),pa=nav&&nav.path(P.x,P.z,a.x,a.z),end=pa&&pa[pa.length-1];
  if(nav&&!(end&&Math.hypot(end[0]-a.x,end[1]-a.z)<2.5)){closeDialogue();status('Walking over to '+a.name+'…');if(reachTo(a.x,a.z,()=>actorMenu(a)))return;}return ta(a);};}
// while driving a tap on the ground drives there (people and doors are for when he's on foot)
// A tap on a chat or any other screen is for that screen (owner, 2026-12-19: "when i click a chat screen or any screen the game
// shouldn't think i want my character to walk there"): not on it, not on its edge, not the second half of a double tap on its ✕, and
// not the strip under the app's own chat window.
const SCREENS='#phone,#tbox,#dlg,#panel,#simP,#hudP,#places,#help,#cas .pan,#callPill,#needs,#lifePill,#top .pill,#dock,#side,#levels,.sheet';
const BARS=/^(dock|side|levels|lifePill)$/;   // the button bars are there all the time: only a tap on one, not near it
let uiTap=null;addEventListener('pointerdown',e=>{if(e.target!==canvas)uiTap={x:e.clientX,y:e.clientY,t:performance.now()};},true);
function onScreen(x,y){if(chatFrac&&x>innerWidth*(1-chatFrac))return true;
  if(uiTap&&performance.now()-uiTap.t<600&&Math.hypot(uiTap.x-x,uiTap.y-y)<48)return true;
  for(const e of document.querySelectorAll(SCREENS)){const r=e.getBoundingClientRect(),m=BARS.test(e.id)||e.closest('#top')?2:10;if(!r.width||!r.height||x<r.left-m||x>r.right+m||y<r.top-m||y>r.bottom+m)continue;
    const c=getComputedStyle(e);if(c.display!=='none'&&c.visibility!=='hidden'&&+c.opacity>.05)return true;}return false;}
// is that tap on the car he's sitting in: inside the outline of its body on screen, never smaller than a fingertip
function onHisCar(px,py){const c=drive.car;if(!c)return false;const s=Math.sin(c.yaw),q=Math.cos(c.yaw),y=groundY(c.x,c.z);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const f of[-2.1,2.1])for(const r of[-.95,.95])for(const h of[.1,1.35]){const p=screenOf(c.x+s*f+q*r,y+h,c.z+q*f-s*r);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y);}
  const mx=Math.max(4,(44-(x1-x0))/2),my=Math.max(4,(44-(y1-y0))/2);return px>x0-mx&&px<x1+mx&&py>y0-my&&py<y1+my;}
sounds=new SoundHere({P,area:()=>area,sky,cars:()=>cars.sim.cars,folk:()=>crowd.list,drive:()=>drive,riding:()=>!!(riding&&riding.on)||!!(rides&&rides.on),cam:camera,net:NET,month:()=>new Date().getMonth(),quiet:()=>!!(festW&&festW.on),floorY:()=>floorY(),toast:status,talking:()=>dlgOpen});if(sounds.radio)drive.ctl.radio=sounds.radio;
{const tap0=handleTap;handleTap=(px,py)=>{if(onScreen(px,py))return;if(drive.driving&&!busy){closeDialogue(false);if(onHisCar(px,py)){pie.onClose=null;pie.show({x:px,y:py,title:'Your car',items:drive.ctl.menu()},it=>drive.ctl.pick(it.key));return;}drive.onTap(planeHit(px,py,floorY()+.05));return;}tap0(px,py);};}
// Batman's and S.T.E.P.H.A.N.I.E.'s dialogues carry the activity; its pick is handled by side.js
function heardIt(d,f){const t=f&&f.social&&f.social.t,id=t&&(t.char||t.sim||t.id);if(!id||!play||!play.sim)return d;let w=null;try{w=word.line(String(id));}catch(e){console.warn('word failed',e);}return w?{...d,text:w.text}:d;}
{const od=openDialogue;openDialogue=(d,onPick)=>od(heardIt(side.dress(d),onPick),Object.assign(op=>side.pick(op)?{text:'',opts:[]}:onPick(op),{social:onPick&&onPick.social}));}
let resumeRef=null;
// a visitor's own person before anything else (guest.js): whoever they played last, somebody they already made, or Create-A-Sim over the title, with no way past it
async function ownPerson(){const id=life.s.player,S=play.sim;if(id!=='tarell'&&(PLAYABLE[id]||S.canPlay(id)))return;let s=life.liveSims().find(x=>!isCrew(x.id));
  if(!s&&studioNew){let on=true;const say=$('loadMsg').textContent;const turn=async()=>{let t0=performance.now();while(on){await new Promise(r=>requestAnimationFrame(r));const t=performance.now();if(studioNew.open)try{studioNew.frame(Math.min(.05,(t-t0)/1000),renderer);}catch(e){fault(e);}t0=t;}};
    s=await new Promise((ok,no)=>{creator=studioNew;window.__making=true;studioNew.start(null,{ask:'Start playing',done:ok,key:()=>askKey(api,()=>location.reload())}).then(turn).catch(no);}).catch(e=>{console.error('first person',e);return null;});on=false;window.__making=false;$('loadMsg').textContent=say;}
  if(s){const p=S.person(s.id);if(!p||!p.home)S.makeHousehold('',[personOf(s)]);life.s.player=s.id;}
  else{const r=S.createCharacter({name:'New Neighbor',gender:'x'});if(r.ok)life.s.player=r.id;}   // the character creator could not open on this device
  life.touch();life.save(true);}
// then somewhere to live, as with every new household, once the how-to-play sheet is closed
function firstHome(){if(!life.guest||!play.sim.homeless())return;const T=setInterval(()=>{if(busy||$('help').style.display==='block')return;clearInterval(T);if(play.sim.homeless()&&!play.ui.open)play.ui.pickHome(play.sim.person(life.s.player).home);},400);}
await life.load().catch(e=>console.warn('life load failed',e&&e.message));play.sim.guest=!!life.guest;
play.loaded();if(life.guest)await ownPerson();
// whoever he was playing last time (Mr. Burrus, Dion, or anyone in a household); someone no longer in the game falls back to him
if(life.s.player!=='tarell'){if(PLAYABLE[life.s.player]||play.sim.canPlay(life.s.player))player=figFor(life.s.player);else life.s.player='tarell';}
whoGate();
const START={x:P.x,z:P.z,yaw:P.yaw};function startDowntown(){home=homes.tarell;P.home='tarell';setMode('city');Object.assign(P,START);P.path=null;snapCam();}
const back=q.has('capture')?null:readResume();if(back&&back.who===life.s.player&&spotOk(back.pos))life.me.pos={...back.pos};   // the newest copy of his place (resume.js)
life.me.pos=awayFromOffice(life.s.player,life.me.pos);   // somebody else, saved on the office floor by an older version
{const pos=life.me.pos;let ok=false;if(spotOk(pos)&&!q.has('capture')){try{placeAs(pos);const n=navFor();ok=!!(n&&n.at(P.x,P.z)&&Math.hypot(P.x-pos.x,P.z-pos.z)<8);}catch(e){console.warn('last spot',e&&e.message);}}if(!ok)startDowntown();}hint();cam.yaw=0;cam.pitch=.95;cam.dist=P.mode==='city'?34:cam.dist;const resume=new Resume({life,drive,cam,P,canvas});resumeRef=resume;resume.info=memNow;resume.back(back);ui.start();
// the start set: every streamed material and the estates' furniture are zones now; whatever is near where he stands loads before
// the city shows (with the progress bar), the rest streams in as he gets close
if(q.has('capture')&&AREAS[q.get('at')]){const e=AREAS[q.get('at')].entry;Object.assign(P,{mode:'city',x:e.x,z:e.z,yaw:e.yaw||0,path:null});snapCam();}   // ?capture&at=chapel (tests): starts there, so downtown is never drawn; the whole city is 1 GB of pictures this 8 GB machine needs for the place being tested
setArea(areaOfPos(P));stream.register(scene);stream.near(P.x,P.z);if(!q.has('capture')){centre();try{round(9);}catch(e){console.warn('first round',e&&e.message);}}await stream.finishStart();
for(const id of followers())if(AI[id].state!=='follow')followStart(AI[id]);
Many.inside={x0:OC.x-14,x1:OC.x+14,z0:OC.z-9,z1:OC.z+9,y0:OFFY-.5,y1:OFFY+4};Many.rooms=[Many.inside,{x0:PENT.x0-1,x1:PENT.x1+1,z0:PENT.z0-1,z1:PENT.z1+1,y0:PENT.h-.5,y1:PENT.h+14}];   // the office floor, for someone in the street
window.__game={reach,get downMs(){return downMs;},FRESH,ringAt,drawnHere,TOOK,LOADS,queued,notYet,veil,HIM,centre,faults,sunCull,stream,park,OFFICE_ROOTS,STAFF,HOMES,merge,get photo(){return photo;},get modP(){return modP;},get festW(){return festW;},get matchP(){return matchP;},riding,trailPlay,folk,nearLook,plantsOffRoad,turnBy,panBy,get creator(){return creator;},finds,get agent(){return agent;},Raycaster:THREE.Raycaster,arms,faceCover,Things,reading,inv,useThing,placeThing,giveThing,get patrol(){return patrol;},get faces(){return faces;},get gangs(){return gangs;},get rides(){return rides;},get robber(){return robber;},get theft(){return theft;},showroom,armory,crowd,crowdBodies,get hl(){return hl;},USES,tvJob:(t,c)=>tvJob(t,c),smoothT,memNow,still,lean,startKtx,sweepPhotos,loadGLB,get cast(){return cast;},WAYS,LANES,ESTATES,HERE,DRAWN,turnBy,flyBy,setFly,follow0,pause_:pause,playing,caveAct,caveSuits,suitUp,actorMenu,batSparrer,toBatSpar,miniMap,folker,sparrer,toSpar,tourer,toTour,labScene,openDialogue,wayTo,wayAt,areaMaps,riders,camera,panBy,doomer,quester,savagePlan,savager,toSavage,gothamer,toPatrol,fights,staffer,laker,forter,beacher,fortSim:FortSim,closeDialogue,portMoves,portAct,THREE,dye1,propInstance,homeShop:HomeShop,HE:HomeEditSums,enterHome,hb:()=>hb,homeById:id=>homes[id],dionAct:k=>dionAct(null,k),playRef:()=>play,hoops:()=>hoops,golf:()=>golf,golfer,tennis:()=>tennis,tenniser,horizon,butler:()=>butler,bots,Robots,robotShop,swim,air,navFor,figs,hhBar,cook,kscene,groceries,venues,enterVenue,toCell,toHospital,toWard,switchPlayer:(id)=>switchPlayer(id),doer,tvs,seatFor,couchSpots,goUse,propStats,neighbors,visitNeighbor,CUT,knock:()=>knock,DOORS,walls:()=>({mode:WALLS.mode,...wallsW}),WALLS,callBack:()=>callBack,meeting:()=>meeting,meetSpots:()=>meetSpots,updatePersonas,Many,personaMenu:id=>personaMenu(id),get talk(){return talk;},jobs,pullJobs,placeCam:(dt,snap)=>placeCamera(dt,snap),crash:()=>crash,wrecks:()=>wrecks,merge:()=>merge,sharp:()=>sharp,tempo,posFor,fronts:()=>fronts,treeFit,treeOverlaps:()=>treesPlaced().filter(t=>crown(t.name,t.h)>gapTo(TREE_LOTS,t.x,t.z,16)+.01),treesPlaced,health,postFx:()=>post,textures:()=>textureStats(),street:()=>street.stats(),streetKit:()=>street,marina:()=>marina,bridges:()=>bridges,groundY,MARINA,neon:()=>neon,post:()=>post.stats(),build:()=>build,holoTable:()=>holoTable,doorIn:(id,go)=>doorIn(id,go||(()=>0)),leaveMenu:()=>leaveMenu(),Locks,lifeRef:()=>life,followStart:id=>followStart(AI[id]),followStop:id=>followStop(AI[id]),AI,woo,woohooWith:(id,kind='intimate')=>woohooScene({id,name:id,body:{fig:figs[id],x:()=>posFor(id).x,z:()=>posFor(id).z,face:y=>{},hold:()=>{}}},kind),handAt:(f,s='r')=>{const m=f.userData.cmark||{};const r=f.userData.rigged&&f.userData.rigged.active;const h=r?r.root.getObjectByName('hand_'+s):m['hand_'+s];return h?h.getWorldPosition(new THREE.Vector3()).toArray():null;},touchReport,talkHold,simPeople,openCreator,talkToSim,pie,playSocial,socialPie,npcBody,get socialBusy(){return socialBusy;},get stand(){return stand;},selfPie,life,ui,play,sim:play.sim,walkers,amen,api,switchPlayer,useFixture,figs,homes,get home(){return home;},residents,mapJobs,step:(dt)=>step(dt),render:(dt,snap)=>render(dt,snap),pause:(v=true)=>window.__paused=v,P,AI,cam,sky,jobs,office,world,crowd,cars,scene,camera,renderer,PERSONAS,ORDER,
  tap:(px,py)=>handleTap(px,py),fixtureMenu,pickWalker,rayAt,hitThing,routeTo,walkToFixture,menuFor,yFor,walkTo,act,selectPersona,deselect,talkToNpc,talkToPersona,rideUp,rideDown,enterHome,leaveHome,setMode,snapCam,toast,status,handleTap,
  places,PLACE_PERSONAS,travel,goArea,TRAVEL,split,AREAS,areaAt,areaOfPos,get area(){return area;},worldG,lifeG,enterCave,enterLab,leaveUnder,stephAct,get pup(){return pup;},get petW(){return petW;},get partyW(){return partyW;},petPie,pickActor,talkToActor,interactables,pickPersona,planeHit,get busy(){return busy;},get selected(){return selected;},get dlg(){return dlgOpen;},mobile,sendBreak,sendDesk,talkToChar,charG,get convo(){return convo;},keepPartner,closeDialogue,get player(){return player;},
  project:(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(camera),r=canvas.getBoundingClientRect();return{x:(v.x+1)/2*r.width+r.left,y:(1-v.y)/2*r.height+r.top,z:v.z};}};
Object.assign(window.__game,{THREE,gamepad,bone:n=>{const B=player&&bonesOf(player),o=B&&B[n];return o?o.getWorldPosition(new THREE.Vector3()).toArray():null;},setMode,drive,side,enterHome,leaveHome,garageOut:()=>garageOut(),garageMenu:()=>garageMenu(),GARAGE,garageRun,climb,interactables0,act:(k,it)=>act(k,it),hitThing,cakeDo,cake:()=>cake,interactables,famed});
requestAnimationFrame(t0=>{lastFrame=t0;frame(t0);});
if(q.has('capture')){await warmShaders(5000);await allDrawn();}else await opening();
setTimeout(()=>{veil.hold=false;veil.dark=false;veil.gone=performance.now();inPlay=true;$('load').style.display='none';try{if(!localStorage.getItem('look3-help')&&!q.has('capture')){$('help').style.display='block';localStorage.setItem('look3-help','1');}}catch(e){}window.__ready=true;if(life.guest)firstHome();},q.has('capture')?400:60);

// Bathrooms everywhere, kitchens only where real life has them (owner, 2026-12-12: "not kitchens everywhere, just bathrooms.
// mimic real life"). Homes (his place, Dion's house), the office break room, Wayne Manor, the mansion and Castle Doom have
// kitchens; the chapel, the Batcave and the lab have a restroom only; the city has public restrooms and food stands.
// Every fixture is a place you can walk to and use (life.js needs). Built from simple boxes, merged per material.
import {USE,WC,MID} from './caveIn.js';
import {STANDS} from './fronts.js';
import * as THREE from 'three';
import { cutaway } from './textures.js';import {disposeTree,track,whenNear} from './stream.js';import {officeModels} from './office.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const W = (m) => cutaway(m, { wall: true });   // a restroom's partitions drop with the walls button wherever it stands
const MAT = {
  porcelain: () => new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: .25, metalness: .05 }),
  steel: () => new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: .3, metalness: .8 }),
  dark: () => new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: .5, metalness: .3 }),
  wall: () => W(new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: .85 })),
  tile: () => new THREE.MeshStandardMaterial({ color: 0xcfe0e6, roughness: .4 }),
  wood: () => new THREE.MeshStandardMaterial({ color: 0x8a5a35, roughness: .7 }),
  counter: () => new THREE.MeshStandardMaterial({ color: 0xd8d6cf, roughness: .5 }),
  red: () => new THREE.MeshStandardMaterial({ color: 0xc8432f, roughness: .6 }),
  yellow: () => new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: .6 }),
  glass: () => new THREE.MeshStandardMaterial({ color: 0xcfeaff, roughness: .05, metalness: .1, transparent: true, opacity: .3, depthWrite: false }),
  glow: () => new THREE.MeshBasicMaterial({ color: 0xff6a2a, toneMapped: false }),
  stone: () => new THREE.MeshStandardMaterial({ color: 0x8d8f90, roughness: .9 }),
};
// What each fixture does (life.js needs + moodlets; mins = game minutes it takes; menu = its choice in the tap menu; play = what
// his character does while using it: sit on it, stand at / in it doing something, or step inside out of sight; on = how far
// onto the fixture he moves from where he stood, 0 = its middle; secs = real seconds it plays)
export const USES = {
  toilet: { name: 'Toilet', menu: '🚽 Use the toilet', verb: 'Using the bathroom', fx: { bladder: 100, hygiene: -4 }, mins: 6, play: { sit: true, on: .1 }, secs: 3 },
  shower: { name: 'Shower', menu: '🚿 Take a shower', verb: 'Taking a shower', fx: { hygiene: 100, energy: 5 }, moodlet: 'fresh', mins: 20, play: { act: 'scrub', on: 0 }, secs: 5 },
  restroom: { name: 'Restroom', menu: '🚻 Use the restroom', verb: 'Using the restroom', fx: { bladder: 100, hygiene: 8 }, mins: 6, play: { hide: true }, secs: 3 },
  stove: { name: 'Stove', menu: '🍲 Cook a meal and eat', verb: 'Cooking and eating', fx: { hunger: 70, fun: 5 }, moodlet: 'fed', mins: 45, play: { act: 'cook', then: 'eat' }, secs: 4.4 },
  coffee: { name: 'Coffee machine', menu: '☕ Make a coffee', verb: 'Making a coffee', fx: { energy: 22, bladder: -8 }, moodlet: 'coffee', mins: 5, play: { act: 'use', then: 'drink' }, secs: 3 },
  food: { name: 'Food stand', menu: '🌭 Get food', verb: 'Getting food', fx: { hunger: 60 }, moodlet: 'fed', mins: 15, play: { act: 'offer', then: 'eat' }, secs: 3.4 },
  tv: { name: 'TV', menu: '📺 Watch TV', verb: 'Watching TV', fx: { fun: 40, energy: 3 }, moodlet: 'tv', mins: 60, play: { sit: true }, secs: 3 },
  nap: { name: 'Couch', menu: '😴 Take a nap', verb: 'Taking a nap', fx: { energy: 35 }, moodlet: 'napped', mins: 60, play: { act: 'lie' }, secs: 4 },
  // more than one thing to do with it (owner, 2026-12-13: Sims-style pie menus): each its own need changes and clip (anim.js)
  sink: { name: 'Sink', menu: '🧼 Wash up', verb: 'Washing up', fx: { hygiene: 15 }, mins: 3, play: { act: 'scrub' }, secs: 2.4 },
  fridge: { name: 'Fridge', menu: '🥪 Grab a snack', verb: 'Grabbing a snack', fx: { hunger: 22 }, mins: 5, play: { act: 'eat' }, secs: 3 },
  wash: { name: 'Sink', menu: '🧼 Wash your hands', verb: 'Washing up', fx: { hygiene: 15 }, mins: 3, play: { act: 'scrub' }, secs: 2.6 },
  brush: { name: 'Sink', menu: '🪥 Brush your teeth', verb: 'Brushing your teeth', fx: { hygiene: 20 }, moodlet: 'groomed', mins: 4, play: { act: 'drink' }, secs: 3 },
  water: { name: 'Sink', menu: '💧 Drink some water', verb: 'Drinking water', fx: { hunger: 3, bladder: -6, energy: 3 }, mins: 2, play: { act: 'drink' }, secs: 2.4 },
  mirror: { name: 'Mirror', menu: '🪞 Check yourself out', verb: 'Checking the mirror', fx: { fun: 4 }, moodlet: 'groomed', mins: 3, play: { act: 'lookaround' }, secs: 3 },
  speech: { name: 'Mirror', menu: '🗣 Practice a speech', verb: 'Practicing in the mirror', fx: { fun: 6, social: 6 }, moodlet: 'groomed', mins: 15, play: { act: 'talk' }, secs: 3.4 },
  snack: { name: 'Fridge', menu: '🥪 Grab a snack', verb: 'Grabbing a snack', fx: { hunger: 22 }, moodlet: 'snack', mins: 5, play: { act: 'eat' }, secs: 3 },
  quickmeal: { name: 'Fridge', menu: '🥗 Have a quick meal', verb: 'Having a quick meal', fx: { hunger: 45, fun: 2 }, moodlet: 'fed', mins: 15, play: { act: 'eat' }, secs: 3.6 },
  fdrink: { name: 'Fridge', menu: '🥤 Get a drink', verb: 'Getting a drink', fx: { hunger: 6, energy: 4, bladder: -10 }, mins: 3, play: { act: 'drink' }, secs: 2.6 },
  cooksnack: { name: 'Stove', menu: '🍳 Cook a quick snack', verb: 'Cooking a snack', fx: { hunger: 35, fun: 3 }, moodlet: 'snack', mins: 20, play: { act: 'cook', then: 'eat' }, secs: 3.6 },
  stovefeast: { name: 'Stove', menu: '🍗 Cook a big meal', verb: 'Cooking a big meal', fx: { hunger: 100, fun: 10 }, moodlet: 'fed', mins: 90, play: { act: 'cook', then: 'eat' }, secs: 4.5 },
  tvgames: { name: 'TV', menu: '🎮 Play video games', verb: 'Playing video games', fx: { fun: 55, energy: -4, social: 2 }, moodlet: 'gamed', mins: 60, play: { sit: true }, secs: 3 },
  tvnews: { name: 'TV', menu: '📰 Watch the news', verb: 'Watching the news', fx: { fun: 15 }, moodlet: 'tv', mins: 30, play: { sit: true }, secs: 3 },
  relax: { name: 'Couch', menu: '🛋 Sit and relax', verb: 'Relaxing', fx: { energy: 10, fun: 10 }, moodlet: 'relaxed', mins: 30, play: { sit: true }, secs: 3 },
  sleep: { name: 'Bed', menu: '🛏 Sleep', verb: 'Sleeping', fx: { energy: 100, hunger: -25, bladder: -45, hygiene: -15 }, moodlet: 'rested', sleep: true, play: { act: 'lie' }, secs: 2 },
  bednap: { name: 'Bed', menu: '😴 Take a nap', verb: 'Napping', fx: { energy: 40, hunger: -6, bladder: -10 }, moodlet: 'napped', mins: 90, play: { act: 'lie' }, secs: 4 },
  bedrelax: { name: 'Bed', menu: '📖 Relax on the bed', verb: 'Relaxing on the bed', fx: { energy: 12, fun: 12 }, moodlet: 'relaxed', mins: 30, play: { act: 'sitground' }, secs: 3.4 },
  pcweb: { name: 'Computer', menu: '🌐 Browse the web', verb: 'Browsing', fx: { fun: 8 }, mins: 0, web: true, play: { act: 'use' }, secs: .4 },
  pcgames: { name: 'Computer', menu: '🕹 Play computer games', verb: 'Playing computer games', fx: { fun: 45, energy: -3 }, moodlet: 'gamed', mins: 45, play: { act: 'use' }, secs: 3.4 },
  // the birthday cake (cake.js): it sits on the counter until someone blows out the candles (owner, 2026-12-17)
  bakecake: { name: 'Stove', menu: '🎂 Bake a birthday cake', verb: 'Baking a birthday cake', fx: { fun: 8 }, mins: 75, cake: true, play: { act: 'cook', then: 'show' }, secs: 5 },
  getcake: { name: 'Fridge', menu: '🎂 Get out a birthday cake', verb: 'Getting out a birthday cake', fx: {}, mins: 3, cake: true, play: { act: 'use', then: 'show' }, secs: 2.6 },
  pcwork: { name: 'Computer', menu: '💼 Work on the business', verb: 'Working', fx: { fun: -5, energy: -6 }, moodlet: 'work', mins: 60, play: { act: 'use' }, secs: 3.4 },
};
// What a tap on each thing offers (owner, 2026-12-13: "tapping the toilet uses the toilet and tapping the shower uses the
// shower, with no menu… Sims-style pie menus on objects with several actions"). One action = he walks over and does it; more
// than one = the pie menu. The first one is what the old single-choice menu used to offer.
// the police precinct (precinct.js): `venue` ones are answered by main.js precinctAct
Object.assign(USES, {
  pdesk: { name: 'Front desk', verb: 'At the front desk', venue: true }, pcell: { name: 'Cell door', verb: 'At the cell door', venue: true },
  pwanted: { name: 'Wanted board', verb: 'Reading the board', venue: true }, pcase: { name: 'Case board', verb: 'Studying the case board', venue: true }, psally: { name: 'Sally port', verb: 'At the sally port', venue: true },
  preport: { name: 'Report desk', menu: '📝 Give a statement', verb: 'Giving a statement', fx: { social: 6, fun: -3 }, mins: 20, play: { act: 'talk' }, secs: 3.4 },
  pmug: { name: 'Height wall', menu: '📸 Stand for a photo', verb: 'Standing against the height wall', fx: { fun: 5 }, mins: 2, play: { act: 'lookaround' }, secs: 3 },
  pvend: { name: 'Snack machine', menu: '🍫 Buy a snack', verb: 'Getting a snack', fx: { hunger: 18 }, mins: 3, play: { act: 'use', then: 'eat' }, secs: 3.4 },
  // Empire General (hospital.js); the venue ones are answered by main.js hospitalAct
  hdesk: { name: 'Front desk', verb: 'At the front desk', venue: true }, hpharm: { name: 'Pharmacy', verb: 'At the pharmacy', venue: true }, helev: { name: 'Elevator', verb: 'At the elevator', venue: true },
  hexam: { name: 'Exam table', verb: 'Seeing the doctor', venue: true }, hct: { name: 'CT scanner', verb: 'In the scanner', venue: true }, hbirth: { name: 'Birthing bed', verb: 'In the birthing room', venue: true },
  hnurse: { name: 'Nurses’ station', verb: 'At the nurses’ station', venue: true }, hbabies: { name: 'Bassinets', verb: 'Looking at the newborns', venue: true }, hor: { name: 'Operating table', verb: 'In the operating room', venue: true },
  hambu: { name: 'Ambulance doors', verb: 'At the ambulance doors', venue: true }, hview: { name: 'Screens', verb: 'Looking at the screens', venue: true },
  hwait: { name: 'Waiting chairs', menu: '🪑 Sit and wait', verb: 'Waiting', fx: { energy: 6, fun: -3 }, mins: 15, play: { act: 'lookaround' }, secs: 3 },
  hscale: { name: 'Scale', menu: '⚖️ Step on the scale', verb: 'Stepping on the scale', fx: { fun: 2 }, mins: 2, play: { act: 'lookaround' }, secs: 2.6 },
  hscrub: { name: 'Scrub sink', menu: '🧼 Scrub up', verb: 'Scrubbing up', fx: { hygiene: 18 }, mins: 4, play: { act: 'use' }, secs: 3.4 },
  // Empire International (airportIn.js); the venue ones are answered by main.js airportAct
  apcheck: { name: 'Check-in', verb: 'Checking in', venue: true }, apkiosk: { name: 'Self check-in', verb: 'Checking in', venue: true }, apsec: { name: 'Security lane', verb: 'Going through security', venue: true }, apgate: { name: 'Gate', verb: 'At the gate', venue: true },
  apdesk: { name: 'Gate desk', verb: 'At the gate desk', venue: true }, apfids: { name: 'Flight board', verb: 'Reading the flight board', venue: true }, aptrolley: { name: 'Luggage trolleys', verb: 'Taking a trolley', venue: true },
  apseat: { name: 'Seats', menu: '🪑 Sit and wait', verb: 'Waiting for the flight', fx: { energy: 7, fun: -2 }, mins: 15, play: { act: 'lookaround' }, secs: 3 },
  apbag: { name: 'Baggage belt', menu: '🧳 Watch for a bag', verb: 'Watching the bags go round', fx: { fun: -2 }, mins: 10, play: { act: 'lookaround' }, secs: 3.4 },
  applane: { name: 'The Flagship', menu: '✈️ Look the model over', verb: 'Looking the Flagship over', fx: { fun: 8 }, mins: 5, play: { act: 'lookaround' }, secs: 3 },
  apwindow: { name: 'The apron', menu: '🛫 Watch the planes', verb: 'Watching the planes', fx: { fun: 14, energy: 3 }, mins: 20, play: { act: 'lookaround' }, secs: 4 },
  apcafe: { name: 'Empire Coffee', menu: '☕ Get a coffee', verb: 'Getting a coffee', fx: { energy: 22, hunger: 6, bladder: -8 }, moodlet: 'coffee', mins: 6, play: { act: 'offer', then: 'drink' }, secs: 3.4 },
  apshop: { name: 'Travel shop', menu: '🍫 Pick up a snack', verb: 'Getting a snack', fx: { hunger: 18, fun: 3 }, mins: 4, play: { act: 'use', then: 'eat' }, secs: 3.4 },
  // Westgate Mall (mallIn.js); the venue ones are answered by main.js mallAct
  mlclothes: { name: 'Clothes', verb: 'Looking through the rails', venue: true },
  mlshoe: { name: 'Shoes', verb: 'Looking at the shoes', venue: true },
  mljewel: { name: 'Jewellery', verb: 'Looking in the case', venue: true },
  mltech: { name: 'Electronics', verb: 'Trying it out', venue: true },
  mlsport: { name: 'Sports gear', verb: 'Looking at the gear', venue: true },
  mltoy: { name: 'Toys', verb: 'Looking at the toys', venue: true },
  mldept: { name: 'Burrus & Co.', verb: 'Shopping', venue: true },
  mlbook: { name: 'Books', verb: 'Browsing', venue: true },
  mlhome: { name: 'Homeware', verb: 'Looking round', venue: true },
  mlfood1: { name: 'Big Crown Burger', verb: 'Ordering', venue: true },
  mlfood2: { name: 'Napoli Slice', verb: 'Ordering', venue: true },
  mlfood3: { name: 'Golden Wok', verb: 'Ordering', venue: true },
  mlfood4: { name: 'Sweet Court', verb: 'Ordering', venue: true },
  mlfood5: { name: 'Crown Coffee', verb: 'Ordering', venue: true },
  mlhoop: { name: 'The hoop', menu: '🏀 Take a few shots', verb: 'Shooting hoops', fx: { fun: 16, energy: -6, hygiene: -4 }, skill: ['fitness', 0.08], mins: 12, play: { act: 'use' }, secs: 4 },
  mltrain: { name: 'The railway table', menu: '🚂 Run the train', verb: 'Running the train', fx: { fun: 14 }, mins: 10, play: { act: 'use' }, secs: 3.6 },
  mlbear: { name: 'The big bear', menu: '🧸 Hug the bear', verb: 'Hugging the bear', fx: { fun: 8, social: 6 }, mins: 2, play: { act: 'use' }, secs: 3 },
  mlticket: { name: 'Box office', verb: 'At the box office', venue: true },
  mlpop: { name: 'Popcorn', verb: 'At the counter', venue: true },
  mlfilm: { name: 'Seats', verb: 'Finding a seat', venue: true },
  mldir: { name: 'Directory', verb: 'Reading the directory', venue: true },
  mlwatch: { name: 'Seats', menu: '🎬 Watch the film', verb: 'Watching the film', fx: { fun: 45, energy: 8, bladder: -12 }, mins: 110, play: { act: 'lookaround' }, secs: 6 },
  mlfit: { name: 'Fitting rooms', menu: '🪞 Try something on', verb: 'Trying it on', fx: { fun: 8 }, mins: 10, play: { act: 'lookaround' }, secs: 3.4 },
  mltv: { name: 'The television wall', menu: '📺 Watch the wall', verb: 'Watching six televisions at once', fx: { fun: 12 }, mins: 15, play: { act: 'lookaround' }, secs: 3.6 },
  mllift: { name: 'Dumbbells', menu: '🏋️ Try the weights', verb: 'Trying the weights', fx: { fun: 6, energy: -6, hygiene: -3 }, skill: ['fitness', 0.08], mins: 10, play: { act: 'use' }, secs: 3.6 },
  mlread: { name: 'Reading chair', menu: '📖 Read a few chapters', verb: 'Reading', fx: { fun: 14, energy: 5 }, skill: ['logic', 0.06], mins: 30, play: { act: 'use' }, secs: 4 },
  mltable: { name: 'Table', menu: '🪑 Sit a while', verb: 'Taking the weight off', fx: { energy: 8, social: 3 }, mins: 15, play: { act: 'lookaround' }, secs: 3 },
  mlsit: { name: 'Bench', menu: '🪑 Sit down', verb: 'Taking the weight off', fx: { energy: 8 }, mins: 10, play: { act: 'lookaround' }, secs: 3 },
  mlfount: { name: 'The fountain', menu: '🪙 Toss a coin and wish', verb: 'Making a wish', fx: { fun: 10 }, mins: 2, play: { act: 'use', then: 'lookaround' }, secs: 3 },
  mlview: { name: 'The gallery', menu: '👀 Look down over the court', verb: 'Looking over the rail', fx: { fun: 8 }, mins: 5, play: { act: 'lookaround' }, secs: 3.2 },
  // the schools (schools.js); the venue ones are answered by main.js schoolAct
  scdesk: { name: 'Main office', verb: 'At the office', venue: true }, scprinc: { name: 'Principal', verb: "In the principal's office", venue: true }, sctrophy: { name: 'Trophy case', verb: 'Looking at the trophies', venue: true }, scview: { name: 'The gym, from above', verb: 'Watching the gym', venue: true },
  scclass: { name: 'Lesson', menu: '📐 Teach yourself the lesson', verb: 'Working through the lesson', fx: { fun: 3, energy: -4 }, skill: ['logic', 0.15], mins: 45, play: { act: 'use' }, secs: 4 },
  scseat: { name: 'A desk', menu: '✏️ Sit and study', verb: 'Studying at a desk', fx: { fun: 2, energy: -3 }, skill: ['logic', 0.1], mins: 30, play: { act: 'use' }, secs: 3.6 },
  sclab: { name: 'Science bench', menu: '🧪 Run an experiment', verb: 'Running an experiment', fx: { fun: 10, energy: -4 }, skill: ['science', 0.15], mins: 40, play: { act: 'use' }, secs: 4 },
  scbook: { name: 'Bookshelves', menu: '📖 Find a book and read', verb: 'Reading', fx: { fun: 12, energy: 3 }, skill: ['logic', 0.08], mins: 30, play: { act: 'use', then: 'lookaround' }, secs: 4 },
  scstory: { name: 'Story corner', menu: '🧸 Sit on the story rug', verb: 'Reading a picture book', fx: { fun: 10, social: 4 }, mins: 15, play: { act: 'use' }, secs: 3.2 },
  scart: { name: 'Easel', menu: '🎨 Paint something', verb: 'Painting', fx: { fun: 18, energy: -3 }, mins: 40, play: { act: 'scrub' }, secs: 4 },
  scstage: { name: 'The stage', menu: '🎤 Say a few words', verb: 'Speaking from the stage', fx: { fun: 8, social: 10 }, skill: ['charisma', 0.12], mins: 15, play: { act: 'talk' }, secs: 4 },
  scpiano: { name: 'Piano', menu: '🎹 Play the piano', verb: 'Playing the piano', fx: { fun: 18 }, mins: 25, play: { act: 'use' }, secs: 4 }, scmusic: { name: 'Band chair', menu: '🎷 Sit in with the band', verb: 'Following the sheet music', fx: { fun: 14, social: 4 }, mins: 25, play: { act: 'use' }, secs: 3.6 },
  schoop: { name: 'Hoop', menu: '🏀 Shoot some hoops', verb: 'Shooting hoops', fx: { fun: 20, energy: -10, hygiene: -8 }, skill: ['fitness', 0.15], mins: 30, play: { act: 'use' }, secs: 4 }, scsit2: { name: 'Bleachers', menu: '📣 Watch from the bleachers', verb: 'Watching the court', fx: { fun: 8, energy: 5 }, mins: 20, play: { act: 'lookaround' }, secs: 3 },
  scsit: { name: 'Lunch table', menu: '🥪 Eat at the table', verb: 'Having lunch', fx: { hunger: 20, social: 5 }, mins: 15, play: { act: 'eat' }, secs: 3.4 }, scdrink: { name: 'Drinking fountain', menu: '💧 Take a drink', verb: 'Taking a drink', fx: { hunger: 2, energy: 3 }, mins: 1, play: { act: 'use' }, secs: 2.4 },
  sclocker: { name: 'Lockers', menu: '🔒 Try a locker', verb: 'Trying the combination', fx: { fun: 2 }, mins: 2, play: { act: 'use' }, secs: 2.6 }, scnurse: { name: "Nurse's couch", menu: '🩹 Lie down a while', verb: "Resting at the nurse's", fx: { energy: 14 }, mins: 25, play: { act: 'lookaround' }, secs: 3.4 },
  // the country club (clubIn.js); the venue ones are answered by main.js clubAct and, for the shop, bar and dining room, mallAct
  shcar: { name: 'Car', verb: 'Looking it over', venue: true }, shdesk: { name: 'Reception', verb: 'At reception', venue: true }, shpaper: { name: 'The paperwork', verb: 'Reading the paperwork', venue: true }, shchips: { name: 'The paint wall', verb: 'Looking at the colours', venue: true }, shwheels: { name: 'The wheel wall', verb: 'Looking at the wheels', venue: true },
  eagun: { name: 'On the wall', verb: 'Looking it over', venue: true }, eaammo: { name: 'Rounds', verb: 'Looking at the boxes', venue: true }, eagear: { name: 'Gear', verb: 'Looking at the gear', venue: true }, eadesk: { name: 'The counter', verb: 'At the counter', venue: true }, eabench: { name: "The gunsmith's bench", verb: 'Looking at the bench', venue: true }, ealane: { name: 'A lane', verb: 'Stepping up', venue: true },
  cldesk: { name: 'Reception', verb: 'At reception', venue: true }, clhon: { name: 'Club champions', verb: 'Reading the board', venue: true }, clcups: { name: 'Trophy cabinet', verb: 'Looking at the cups', venue: true }, cllock: { name: 'Your locker', verb: 'Opening the locker', venue: true },
  mlproshop: { name: 'The golf shop', verb: 'Shopping', venue: true }, mlclubdine: { name: 'The Terrace Room', verb: 'Ordering', venue: true }, mlclubbar: { name: 'The bar', verb: 'At the bar', venue: true },
  clfire: { name: 'The fire', menu: '🔥 Warm up by the fire', verb: 'Warming up by the fire', fx: { fun: 8, energy: 6 }, moodlet: 'relaxed', mins: 12, play: { act: 'lookaround' }, secs: 4 }, clsit: { name: 'The bench', menu: '👟 Sit and change shoes', verb: 'Changing shoes', fx: { energy: 4 }, mins: 5, play: { act: 'use' }, secs: 3 },
  clview: { name: 'The terrace', menu: '⛳ Look out over the course', verb: 'Looking out over the course', fx: { fun: 10, energy: 3 }, moodlet: 'relaxed', mins: 8, play: { act: 'lookaround' }, secs: 4 },
  // Dion's club and his label (nightIn.js), answered by nightAct.js
  // the Empire City Museum (museumIn.js), answered by museumAct.js
  mzdesk: { name: 'The ticket desk', verb: 'At the desk', venue: true }, mzbones: { name: 'Bones of the Bay', verb: 'Looking up', venue: true }, mzart: { name: 'A painting', verb: 'Looking at the painting', venue: true }, mzsketch: { name: 'A bench to draw from', verb: 'Drawing', venue: true }, mzsit: { name: 'A bench', verb: 'Sitting down', venue: true }, mzship: { name: 'The ironclad', verb: 'Looking at the ship', venue: true }, mzgun: { name: 'Harbor gun No. 3', verb: 'Looking at the gun', venue: true }, mzhelm: { name: 'The deep diver', verb: 'Looking at the helmet', venue: true }, mzbell: { name: 'The ship’s bell', verb: 'Ringing the bell', venue: true }, mzsculpt: { name: 'A sculpture', verb: 'Walking round it', venue: true }, mzcap: { name: 'The capsule', verb: 'Looking in', venue: true }, mzplanets: { name: 'The planets', verb: 'Looking up', venue: true }, mzmoon: { name: 'Stone from the Moon', verb: 'Looking close', venue: true }, mzshop: { name: 'The museum shop', verb: 'Browsing', venue: true }, mzcafe: { name: 'Coffee', verb: 'Ordering', venue: true },
  // The Ice House, the baths (spaIn.js), answered by spaAct.js
  spdesk: { name: 'The front desk', verb: 'At the desk', venue: true }, splocker: { name: 'The lockers', verb: 'Getting changed', venue: true }, sprobe: { name: 'Towels and robes', verb: 'Taking a robe', venue: true }, spvanity: { name: 'The washstand', verb: 'Washing up', venue: true }, sphot: { name: 'The hot pool', verb: 'Getting in', venue: true }, spwarm: { name: 'The warm pool', verb: 'Getting in', venue: true }, spcold: { name: 'The cold plunge', verb: 'Going in', venue: true }, sprest: { name: 'A lounger', verb: 'Lying down', venue: true }, spsauna: { name: 'The great sauna', verb: 'Finding a bench', venue: true }, spstove: { name: 'The stove', verb: 'Water on the stones', venue: true }, spsteam: { name: 'The steam room', verb: 'Sitting down', venue: true }, spbucket: { name: 'The bucket shower', verb: 'Pulling the rope', venue: true }, spbed: { name: 'A treatment room', verb: 'Going in', venue: true }, spmud: { name: 'The mud bath', verb: 'Going in', venue: true }, spnails: { name: 'Hands and feet', verb: 'Sitting down', venue: true }, spyoga: { name: 'The mats', verb: 'Finding a mat', venue: true }, spgong: { name: 'The gong', verb: 'Striking the gong', venue: true }, spfire: { name: 'The boiler', verb: 'By the fire', venue: true }, sptea: { name: 'Tea', verb: 'Ordering tea', venue: true },
  // The Night Shift, the karaoke bar (karaokeIn.js), answered by karaokeAct.js
  nsstage: { name: 'The stage', verb: 'Stepping up', venue: true }, nskj: { name: 'The song book', verb: 'Asking the host', venue: true }, nscards: { name: 'Tonight’s cards', verb: 'Reading the cards', venue: true }, nsbar: { name: 'The bar', verb: 'Ordering a drink', venue: true }, nsseat: { name: 'A seat', verb: 'Sitting down', venue: true }, nsroom: { name: 'A private room', verb: 'Going in', venue: true },
  // Afterglow, the nightclub (glowIn.js), answered by glowAct.js
  agdesk: { name: 'The way in', verb: 'Giving a name', venue: true }, agcoat: { name: 'Coat check', verb: 'Checking the coat', venue: true }, agmirror: { name: 'The mirror room', verb: 'Taking a picture', venue: true }, agdance: { name: 'The dance floor', verb: 'Dancing', venue: true },
  agdj: { name: 'DJ Solstice', verb: 'Asking for a song', venue: true }, agbooth: { name: 'A round booth', verb: 'Sitting down', venue: true }, agbottle: { name: 'Bottle service', verb: 'Ordering a bottle', venue: true }, agbar: { name: 'The long bar', verb: 'Ordering a drink', venue: true },
  agpost: { name: 'A standing table', verb: 'Leaning on the table', venue: true }, agbooks: { name: 'The office', verb: 'Reading the desk', venue: true }, agview: { name: 'The rail', verb: 'Looking over the floor', venue: true }, aglux: { name: 'The light desk', verb: 'Looking at the faders', venue: true },
  nlcoat: { name: 'Coat check', verb: 'Checking the coat', venue: true }, nlcams: { name: 'The cameras', verb: 'Watching the screens', venue: true }, nlcigar: { name: 'The humidor', verb: 'Looking at the cigars', venue: true }, nlstage: { name: 'The stage', verb: 'At the stage', venue: true }, nltip: { name: 'A seat by the stage', verb: 'Watching the show', venue: true }, nlseat: { name: 'A chair at the runway', verb: 'Watching the show', venue: true }, nlbar: { name: 'The bar', verb: 'At the bar', venue: true }, nldj: { name: 'The DJ booth', verb: 'At the decks', venue: true }, nldance: { name: 'The dance floor', verb: 'Dancing', venue: true }, nlbooth: { name: 'A VIP booth', verb: 'Taking a booth', venue: true }, nlpodium: { name: 'The small stage', verb: 'Watching the show', venue: true }, nlbottle: { name: 'Bottle service', verb: 'Ordering a bottle', venue: true }, nlvanity: { name: 'A mirror with lights', verb: 'Looking in the mirror', venue: true }, nlcost: { name: 'The costume rail', verb: 'Looking at the costumes', venue: true }, nldesk: { name: "Dion's desk", verb: 'At the desk', venue: true }, nlcount: { name: 'The counting table', verb: 'Counting', venue: true }, lbdesk: { name: 'Reception', verb: 'At reception', venue: true }, lbwall: { name: 'The plaques', verb: 'Reading the plaques', venue: true }, lblisten: { name: 'The turntable', verb: 'Playing a record', venue: true }, lbmerch: { name: 'The merch wall', verb: 'Looking at the merch', venue: true }, lbmix: { name: 'The mixing desk', verb: 'Mixing', venue: true }, lbmic: { name: 'The microphone', verb: 'Recording', venue: true }, lbdrum: { name: 'The drums', verb: 'Drumming', venue: true }, lbguitar: { name: 'The guitars', verb: 'Playing', venue: true }, lbbeat: { name: 'The beat desk', verb: 'Making a beat', venue: true }, lbprod: { name: 'Joaquin’s couch', verb: 'Sitting down', venue: true }, lbboss: { name: "Dion's desk", verb: 'At the desk', venue: true }, lbmeet: { name: 'The board table', verb: 'At the table', venue: true }, lbdemo: { name: 'The demo pile', verb: 'Listening', venue: true }, lbvideo: { name: 'The video stage', verb: 'Rolling', venue: true }, lbwrite: { name: 'The keyboard', verb: 'Writing', venue: true },
  // the port (portIn.js); the venue ones are answered by portAct.js
  // Fort Empire (fortIn.js); the venue ones are answered by fortPlay.js desk()
  ...Object.fromEntries([['ftdesk', 'The duty desk', 'At the duty desk'], ['fthon', 'The hall of honor', 'Reading the honor roll'], ['ftmap', 'The map table', 'At the map table'], ['ftradio', 'The radio desk', 'On the radio'], ['ftcol', "The Colonel's desk", 'Reporting to the Colonel'], ['ftbunk', 'A bunk to make', 'Making the bunk'], ['ftmess', 'The mess line', 'In the mess line'], ['ftissue', 'The issue counter', 'At the counter'], ['ftrack', 'The rifle racks', 'Counting the racks'], ['ftclean', 'The cleaning bench', 'At the bench']].map(([k, name, verb]) => [k, { name, verb, venue: true }])),
  ftbrief: { name: 'The briefing', menu: '🪖 Sit in on the briefing', verb: 'Following the briefing', fx: { energy: 4, social: 6 }, skill: ['logic', .1], mins: 25, play: { act: 'nod' }, secs: 4 }, ftlock: { name: 'Your locker', menu: '👢 Shine your boots', verb: 'Shining your boots', fx: { fun: 3, hygiene: 6 }, mins: 15, play: { act: 'scrub' }, secs: 5 },
  ftwash: { name: 'The washing machines', menu: '🧺 Wash your uniform', verb: 'Doing the wash', fx: { hygiene: 12, energy: -2 }, mins: 30, play: { act: 'use' }, secs: 4 }, ftsit: { name: 'A seat at the table', menu: '🪖 Sit with the platoon', verb: 'Trading stories', fx: { social: 14, fun: 8 }, mins: 20, play: { act: 'laugh' }, secs: 4 },
  ftkp: { name: 'The pot sink', menu: '🥔 Peel potatoes with the cooks', verb: 'Peeling potatoes', fx: { social: 8, energy: -5 }, skill: ['cooking', .12], mins: 40, play: { act: 'use' }, secs: 6 }, ftmeal: { name: 'A tray of hot food', verb: 'Eating at the mess', fx: { hunger: 55, social: 8, energy: 5 }, moodlet: 'fed', mins: 20, play: { act: 'eat' }, secs: 6 },
  ...Object.fromEntries([['bhhire', 'The hire desk', 'At the desk'], ['bhbait', 'Bait and root beer', 'At the fridge'], ['bhbeer', 'The root beer barrel', 'Pulling a root beer'], ['bhlog', 'The lake log', 'Reading the log'], ['bhout', 'The doors to the dock', 'Heading out']].map(([k, name, verb]) => [k, { name, verb, venue: true }])),
  bhjacket: { name: 'Life jackets', menu: '🦺 Check the straps', verb: 'Checking the straps', fx: { fun: 2 }, mins: 5, play: { act: 'use' }, secs: 3 }, bhrods: { name: 'The rod wall', menu: '🎣 Look over the rods', verb: 'Looking over the rods', fx: { fun: 8 }, mins: 8, play: { act: 'lookaround' }, secs: 4 },
  bhsit: { name: 'A chair with a view', menu: '🪑 Sit and watch the lake', verb: 'Watching the lake', fx: { energy: 12, fun: 12 }, moodlet: 'relaxed', mins: 25, play: { sit: true, on: 0 }, secs: 6 },
  bhcanoe: { name: 'The kayak on the trestles', menu: '🖌️ Lay on a coat of varnish', verb: 'Varnishing the kayak', fx: { fun: 10, energy: -5 }, skill: ['mechanical', .12], mins: 40, play: { act: 'scrub' }, secs: 8 },
  bhmug: { name: 'Root beer', verb: 'Drinking a root beer', fx: { fun: 10, hunger: 5 }, moodlet: 'happy', mins: 8, play: { act: 'use', then: 'drink' }, secs: 5 },
  // the Flamingo on Ocean Drive (decoIn.js); the venue ones are answered by beachPlay.js desk()
  ...Object.fromEntries([['fldesk', 'The front desk', 'At the desk'], ['flbed', 'Your bed', 'Going to bed'], ['flbedx', 'A made bed', 'Looking in'], ['flbar', 'The Pink Room bar', 'At the bar'], ['flbuffet', 'The buffet', 'At the buffet']].map(([k, name, verb]) => [k, { name, verb, venue: true }])),
  flbird: { name: 'The two flamingos', menu: '🦩 Look Reginald and Doris over', verb: 'Admiring the flamingos', fx: { fun: 7 }, mins: 6, play: { act: 'lookaround' }, secs: 4 }, flsit: { name: 'A velvet sofa', menu: '🛋️ Sink into the velvet', verb: 'Doing nothing, well', fx: { energy: 12, fun: 8 }, moodlet: 'relaxed', mins: 25, play: { sit: true, on: .25 }, secs: 6 },
  flbreak: { name: 'A table by the window', menu: '☕ Coffee and the paper', verb: 'Reading the paper', fx: { energy: 10, fun: 8 }, moodlet: 'relaxed', mins: 25, play: { act: 'use', then: 'drink' }, secs: 5 }, flview: { name: 'The window on the ocean', menu: '🌊 Watch the ocean', verb: 'Watching the waves', fx: { energy: 5, fun: 12 }, moodlet: 'relaxed', mins: 15, play: { act: 'lookaround' }, secs: 5 },
  fldress: { name: 'The dressing table', menu: '🪞 Straighten up', verb: 'Straightening up', fx: { hygiene: 12, fun: 3 }, moodlet: 'fresh', mins: 12, play: { act: 'use' }, secs: 4 }, flglass: { name: 'A cold glass', verb: 'Having a drink', fx: { fun: 14, social: 5 }, moodlet: 'relaxed', mins: 15, play: { act: 'use', then: 'drink' }, secs: 5 }, flplate: { name: 'Breakfast', verb: 'Having breakfast', fx: { hunger: 60, energy: 6 }, moodlet: 'fed', mins: 20, play: { act: 'eat' }, secs: 6 },
  pwbar: { name: 'The bar', verb: 'At the bar', venue: true }, pwdarts: { name: 'The dartboard', verb: 'Throwing darts', venue: true }, pwjuke: { name: 'The jukebox', verb: 'At the jukebox', venue: true }, pwhire: { name: 'The hiring window', verb: 'At the window', venue: true }, pwclock: { name: 'The time clock', verb: 'At the time clock', venue: true }, pwboard: { name: 'The shift board', verb: 'Reading the board', venue: true }, pwvest: { name: 'Vests and hats', verb: 'Trying on a vest', venue: true }, pwshow: { name: 'The car they build', verb: 'Looking it over', venue: true }, pwdesk: { name: 'Reception', verb: 'At reception', venue: true }, pwforeman: { name: 'The shift office', verb: 'At the shift office', venue: true }, pwengine: { name: 'The engine hoist', verb: 'Working', venue: true }, pwweld: { name: 'The weld cell', verb: 'Working', venue: true }, pwinspect: { name: 'The end of the line', verb: 'Working', venue: true }, pwpress: { name: 'The stamping press', verb: 'Working', venue: true }, pwbench: { name: "A fitter's bench", verb: 'Working', venue: true }, pwbins: { name: 'The parts bins', verb: 'Working', venue: true }, pwrack: { name: 'The racking', verb: 'Working', venue: true }, pwpick: { name: 'The picking shelves', verb: 'Working', venue: true }, pwpack: { name: 'A packing bench', verb: 'Working', venue: true }, pwload: { name: 'The dock doors', verb: 'Working', venue: true }, pwfork: { name: 'The forklift', verb: 'Working', venue: true },
  pwbooth: { name: 'A booth', menu: '🍺 Slide into the booth', verb: 'Taking it easy', fx: { fun: 10, energy: 6, social: 6 }, moodlet: 'relaxed', mins: 25, play: { act: 'lookaround' }, secs: 4 }, pwhigh: { name: 'A standing table', menu: '🗣️ Lean and listen to the stories', verb: 'Hearing the one about crane six', fx: { fun: 12, social: 12 }, skill: ['charisma', .08], mins: 25, play: { act: 'laugh' }, secs: 4 },
  pwwait: { name: 'The chairs', menu: '🪑 Wait your turn', verb: 'Waiting', fx: { energy: 5 }, mins: 10, play: { act: 'lookaround' }, secs: 3 }, pwspeak: { name: 'The lectern', menu: '📣 Speak to the hall', verb: 'Speaking to the hall', fx: { fun: 8, social: 14 }, skill: ['charisma', .16], mins: 20, play: { act: 'talk' }, secs: 5 }, pwmeet: { name: 'The meeting', menu: '✋ Sit in on the meeting', verb: 'Following the meeting', fx: { social: 10, energy: 3 }, mins: 30, play: { act: 'nod' }, secs: 4 },
  pwlocker: { name: 'Your locker', menu: '🧴 Wash up and change', verb: 'Changing at the locker', fx: { hygiene: 16, energy: 2 }, mins: 8, play: { act: 'use' }, secs: 3 }, pwlunch: { name: 'The lunch table', menu: '🥪 Have your lunch', verb: 'Having lunch', fx: { hunger: 30, social: 6, energy: 4 }, moodlet: 'fed', mins: 20, play: { act: 'eat' }, secs: 4 }, pwaid: { name: 'First aid', menu: '🩹 Sit down for a minute', verb: 'Getting looked at', fx: { energy: 8 }, mins: 10, play: { act: 'lookaround' }, secs: 3.4 },
  // Empire University (universityIn.js); the venue ones are answered by main.js uniAct
  unlibdesk: { name: 'Library desk', verb: 'At the library desk', venue: true }, uncard: { name: 'Card catalogue', verb: 'Going through the cards', venue: true }, uncase: { name: 'Display case', verb: 'Looking into the case', venue: true },
  unread: { name: 'Reading table', menu: '📚 Sit down and study', verb: 'Studying under a green lamp', fx: { fun: 3, energy: -4 }, skill: ['logic', 0.14], mins: 45, play: { act: 'use' }, secs: 4 },
  unglobe: { name: 'The globe', menu: '🌍 Spin it and pick a place', verb: 'Spinning the globe', fx: { fun: 8 }, mins: 3, play: { act: 'use', then: 'lookaround' }, secs: 3 },
  undino: { name: 'The dinosaur', verb: 'Looking up at the dinosaur', venue: true }, unammo: { name: 'The ammonite', verb: 'Looking at the ammonite', venue: true }, unspec: { name: 'Specimen cabinet', verb: 'Looking into the cabinet', venue: true }, undean: { name: 'The dean', verb: "In the dean's office", venue: true },
  unboard: { name: 'The boards', menu: '🧮 Work the problem on the board', verb: 'Working it out in chalk', fx: { fun: 4, energy: -4 }, skill: ['logic', 0.16], mins: 45, play: { act: 'scrub' }, secs: 4 }, unlect: { name: 'Lecture', menu: '🎓 Sit in on the lecture', verb: 'Taking notes in the front row', fx: { fun: 4, energy: -4 }, skill: ['science', 0.14], mins: 50, play: { act: 'use' }, secs: 4 },
  undemo: { name: 'Demonstration bench', menu: '⚗️ Set up the demonstration', verb: 'Lighting the burner', fx: { fun: 12, energy: -4 }, skill: ['science', 0.16], mins: 30, play: { act: 'use' }, secs: 4 }, unfume: { name: 'Fume cupboard', menu: '🧪 Run a distillation', verb: 'Watching it drip, drop by drop', fx: { fun: 8, energy: -4 }, skill: ['science', 0.18], mins: 50, play: { act: 'use' }, secs: 4 },
  unscope: { name: 'The great telescope', menu: '🔭 Look through the telescope', verb: 'Following Saturn across the lens', fx: { fun: 24, energy: -2 }, skill: ['science', 0.12], mins: 30, play: { act: 'use', then: 'lookaround' }, secs: 4.4 }, unpot: { name: 'Potting bench', menu: '🌱 Pot the seedlings', verb: 'Pressing the soil in round the roots', fx: { fun: 14, energy: -3 }, skill: ['gardening', 0.14], mins: 25, play: { act: 'use' }, secs: 4 },
  // degrees (degrees.js): the class he is enrolled in, taught where it is taught; the same seat still has its own free lecture
  unbiz: { name: 'School of Business', menu: '📈 Take your Business class', verb: 'In class', venue: true }, unlaw: { name: 'School of Law', menu: '⚖️ Take your Law class', verb: 'In class', venue: true },
  unarts: { name: 'School of Arts', menu: '🎨 Take your Arts class', verb: 'In class', venue: true }, unsci: { name: 'Lecture theatre', menu: '🧬 Take your Science class', verb: 'In class', venue: true }, uneng: { name: 'Physics lab', menu: '⚙️ Take your Engineering class', verb: 'In class', venue: true },
  unadmit: { name: 'Admissions', verb: 'At admissions', venue: true }, unenrol: { name: 'Admissions counsellor', verb: 'Sitting down with a counsellor', venue: true }, unpres: { name: 'The president', verb: "In the president's office", venue: true }, unpost: { name: 'Post box', verb: 'Opening your post box', venue: true }, unhigh: { name: 'High Table', verb: 'At High Table', venue: true },
  undine: { name: 'Dining hall', menu: '🍽 Eat with the students', verb: 'Eating at the long table', fx: { hunger: 42, social: 14, fun: 4 }, mins: 30, play: { act: 'eat' }, secs: 4 }, unfeast: { name: 'High Table', menu: '🕯 Dine at High Table', verb: 'Dining by candlelight at High Table', fx: { hunger: 60, social: 24, fun: 14 }, skill: ['charisma', 0.2], mins: 75, play: { act: 'eat' }, secs: 4.6 },
  unddesk: { name: 'Desk', menu: '📖 Study at the desk', verb: 'Studying with the lamp on', fx: { fun: 2, energy: -4 }, skill: ['logic', 0.14], mins: 45, play: { act: 'use' }, secs: 4 }, unrobe: { name: 'Wardrobe', menu: '👕 Freshen up', verb: 'Changing into something clean', fx: { hygiene: 14, fun: 3 }, mins: 8, play: { act: 'use' }, secs: 3 },
  unwash: { name: 'Washers', menu: '🧺 Do a load of laundry', verb: 'Moving the load to the dryer', fx: { hygiene: 12, social: 4 }, mins: 40, play: { act: 'use' }, secs: 3.4 }, unfoos: { name: 'Table football', menu: '⚽ Play the house champion', verb: 'Down to the last ball', fx: { fun: 22, social: 14, energy: -3 }, mins: 20, play: { act: 'use' }, secs: 4 },
  unview: { name: 'The gallery', menu: '👀 Look down over the reading hall', verb: 'Looking over the rail', fx: { fun: 8, energy: 2 }, mins: 5, play: { act: 'lookaround' }, secs: 3.2 },
  // Dion's mansion (dionIn.js); the venue ones are answered by main.js dionAct
  // Castle Doom (doomPlay.js)
  // Wayne Manor (wayneIn.js), answered by main.js wayneAct
  bccomp: { name: 'The great computer', menu: '🖥 Read the screens', verb: 'Reading the screens', venue: true }, bccar: { name: 'The car', menu: '🏎 Look the car over', verb: 'Looking the car over', venue: true }, bcown: { name: 'Your own case', menu: '🎒 Open your case', verb: 'Opening your case', venue: true }, bcsuit: { name: 'The suits', menu: '🦇 Look at the suits', verb: 'Looking at the suits', venue: true },
  bcbench: { name: 'The workbench', menu: '🔧 Work on the gauntlet', verb: 'Bent over the gauntlet', fx: { fun: 10, energy: -5 }, skill: ['mechanical', 0.16], mins: 40, play: { act: 'use' }, secs: 4 }, bclab: { name: 'The chemist’s bench', menu: '⚗️ Run the sample', verb: 'Running the sample', fx: { fun: 8, energy: -4 }, skill: ['science', 0.16], mins: 40, play: { act: 'use' }, secs: 4 },
  bcbag: { name: 'The heavy bag', menu: '🥊 Hit the bag', verb: 'Working the bag', fx: { fun: 9, energy: -12, hygiene: -10 }, skill: ['fitness', 0.18], mins: 30, play: { act: 'use' }, secs: 4.4 }, bcrings: { name: 'The rings', menu: '💪 Pull yourself up', verb: 'On the rings', fx: { fun: 7, energy: -13, hygiene: -9 }, skill: ['fitness', 0.2], mins: 25, play: { act: 'use' }, secs: 4.2 }, bcstaff: { name: 'The staves', menu: '🥋 Drill with a staff', verb: 'Drilling with a staff', fx: { fun: 10, energy: -10, hygiene: -7 }, skill: ['fitness', 0.16], mins: 30, play: { act: 'use' }, secs: 4.4 },
  bcmed: { name: 'The table where he gets stitched up', menu: '🩹 Lie down and be patched up', verb: 'Getting patched up', fx: { energy: 22, hygiene: 6 }, mins: 40, play: { act: 'use' }, secs: 4 }, bcjet: { name: 'The jet', menu: '🛩 Look the jet over', verb: 'Looking the jet over', venue: true }, bctroph: { name: 'What he kept', menu: '🕰 Look at what he kept', verb: 'Looking at what he kept', venue: true }, bcwater: { name: 'The black water', menu: '🌊 Look over the rail', verb: 'Listening to the water', fx: { fun: 6, energy: 6 }, moodlet: 'relaxed', mins: 10, play: { act: 'lookaround' }, secs: 4 },
  mlchess: { name: 'The chess table', menu: '♟ Play through an old game', verb: 'Playing both sides of an old game', fx: { fun: 14, energy: 4 }, skill: ['logic', 0.16], mins: 40, play: { act: 'use' }, secs: 4 },
  wmclock: { name: 'The grandfather clock', menu: '🕰 Set the hands to 10:47', verb: 'Turning the hands', venue: true },
  dmthrone: { name: 'The throne', menu: '👑 An audience with Doom', verb: 'Before the throne', venue: true }, dmmap: { name: 'The war table', menu: '🗺 Your standing in Latveria', verb: 'Reading the table', venue: true }, dmboard: { name: 'The mission board', menu: '📜 Read the board', verb: 'Reading the board', venue: true }, dmforge: { name: 'The forge', menu: '⚒ Work the forge', verb: 'At the forge', venue: true }, dmanvil: { name: 'The anvil', menu: '⚒ Work the forge', verb: 'At the anvil', venue: true }, dmarms: { name: 'The weapon rack', menu: '⚔️ Choose a weapon', verb: 'Choosing a weapon', venue: true }, dmarmour: { name: 'Armour', menu: '🛡 Choose your armour', verb: 'Choosing armour', venue: true }, dmfeast: { name: 'The banquet table', menu: '🍷 Take your place', verb: 'Taking a place', venue: true }, dmdesk: { name: 'Doom\'s desk', menu: '✨ Ask for a lesson', verb: 'Asking for a lesson', venue: true }, dmlesson: { name: 'The books', menu: '✨ A lesson with Doom', verb: 'Sitting down to learn', venue: true }, dmtime: { name: 'The time platform', menu: '🌀 The time platform', verb: 'At the platform', venue: true }, dmchess: { name: 'The chess table', menu: '♟ Play Doom at chess', verb: 'Sitting down to chess', venue: true },
  dmfire: { name: 'The great fire', menu: '🔥 Stand by the fire', verb: 'Warming up', fx: { energy: 10, fun: 6 }, moodlet: 'relaxed', mins: 15, play: { act: 'lookaround' }, secs: 4 }, dmbooks: { name: 'The library shelves', menu: '📖 Take down a book', verb: 'Reading a book older than your country', fx: { fun: 12, energy: 3 }, skill: ['logic', 0.1], mins: 35, play: { act: 'use' }, secs: 4 },
  dmlab: { name: 'The bench', menu: '⚗️ Work at the bench', verb: 'Working at the bench', fx: { fun: 10, energy: -5 }, skill: ['science', 0.16], mins: 40, play: { act: 'use' }, secs: 4 }, dmbed: { name: "Doom's bed", menu: '👀 Look at it', verb: 'Thinking better of it', fx: { fun: 3 }, mins: 2, play: { act: 'lookaround' }, secs: 2.4 }, dmview: { name: 'The long gallery', menu: '🖼 Look down the gallery', verb: 'Looking at the kings of Latveria', fx: { fun: 10 }, mins: 10, play: { act: 'lookaround' }, secs: 4 },
  dnback: { name: 'Out to the pool', menu: '🏊 Out to the pool', verb: 'Heading out', venue: true }, dncourt: { name: 'The rooftop court', menu: '🏀 Play ball', verb: 'Playing ball', venue: true },
  dnrecords: { name: 'His records', menu: '💿 Look over the plaques', verb: 'Reading the plaques: gold, platinum, twice platinum', fx: { fun: 8 }, mins: 5, play: { act: 'lookaround' }, secs: 3.4 },
  sctrophy2: { name: 'Trophies', menu: '🏆 Look at the trophies', verb: 'Looking at the trophies', fx: { fun: 6 }, mins: 4, play: { act: 'lookaround' }, secs: 3 },
  dnpool: { name: 'Pool table', menu: '🎱 Shoot a rack', verb: 'Shooting pool', fx: { fun: 26, social: 4 }, mins: 25, play: { act: 'use' }, secs: 4.4 },
  dndine: { name: 'Dining table', menu: '🍽 Sit down at the table', verb: 'Sitting down at the table', fx: { fun: 6, social: 10, energy: 4 }, mins: 20, play: { act: 'lookaround' }, secs: 3.4 },
  dnconsole: { name: 'The mixing desk', menu: '🎚 Work on a beat', verb: 'Building the beat', fx: { fun: 26, energy: -4 }, mins: 45, play: { act: 'use' }, secs: 4.4 },
  dnmic: { name: 'The microphone', menu: '🎤 Lay down a verse', verb: 'Laying down a verse', fx: { fun: 30, social: 4, energy: -4 }, skill: ['charisma', 0.12], mins: 30, play: { act: 'talk' }, secs: 4.6 },
  dnrack: { name: 'Power rack', menu: '🏋️ Lift', verb: 'Under the bar', fx: { fun: 8, energy: -14, hygiene: -12 }, skill: ['fitness', 0.2], mins: 40, play: { act: 'use' }, secs: 4.4 },
  dntread: { name: 'Treadmill', menu: '🏃 Run', verb: 'Running', fx: { fun: 6, energy: -12, hygiene: -12 }, skill: ['fitness', 0.18], mins: 30, play: { act: 'use' }, secs: 4.4 },
  dnbike: { name: 'Spin bike', menu: '🚴 Ride', verb: 'Climbing the big hill', fx: { fun: 6, energy: -11, hygiene: -11 }, skill: ['fitness', 0.16], mins: 30, play: { act: 'use' }, secs: 4.2 },
  dnarcade: { name: 'Hilltop Hoops', menu: '🕹 Play the cabinet', verb: 'Going for the high score', fx: { fun: 26 }, mins: 20, play: { act: 'use' }, secs: 4 },
  dncut: { name: 'Cutting table', menu: '✂️ Cut the pattern', verb: 'Cutting the pattern', fx: { fun: 14, energy: -4 }, mins: 40, play: { act: 'scrub' }, secs: 4.2 }, dnbolts: { name: 'The wall of cloth', menu: '🧵 Pick out a cloth', verb: 'Feeling the cloth', fx: { fun: 8 }, mins: 8, play: { act: 'use', then: 'lookaround' }, secs: 3.4 },
  dnsew: { name: 'Sewing machine', menu: '🪡 Sew', verb: 'Running the seam', fx: { fun: 16, energy: -4 }, mins: 45, play: { act: 'use' }, secs: 4.2 }, dnrack2: { name: 'The rack', menu: '👗 Look through the rack', verb: 'Going through the rack', fx: { fun: 10 }, mins: 8, play: { act: 'use' }, secs: 3.2 },
  dnfilm: { name: 'Home cinema', menu: '🎬 Put a film on', verb: 'Watching the film', fx: { fun: 42, energy: 8, bladder: -12 }, mins: 110, play: { sit: true }, secs: 6 }, dnpop: { name: 'Popcorn cart', menu: '🍿 Fill a box', verb: 'Filling a box', fx: { hunger: 14, fun: 4 }, mins: 3, play: { act: 'use', then: 'eat' }, secs: 3.4 },
  dnview: { name: 'The view', menu: '🌆 Take in the view', verb: 'Taking in the view', fx: { fun: 10, energy: 3 }, moodlet: 'relaxed', mins: 8, play: { act: 'lookaround' }, secs: 4 },
  dnwatch: { name: 'The watches', menu: '⌚ Pick a watch', verb: 'Picking a watch', fx: { fun: 8 }, mins: 4, play: { act: 'use' }, secs: 3 }, dnsneaker: { name: 'The sneaker wall', menu: '👟 Pick out a pair', verb: 'Picking out a pair', fx: { fun: 14 }, mins: 6, play: { act: 'use', then: 'lookaround' }, secs: 3.4 },
  dntub: { name: 'Whirlpool', menu: '♨️ Soak', verb: 'Soaking', fx: { fun: 18, energy: 12, hygiene: 14 }, moodlet: 'relaxed', mins: 40, play: { act: 'sitground' }, secs: 5 }, dnsauna: { name: 'Sauna', menu: '🧖 Sit in the heat', verb: 'Sitting in the heat', fx: { fun: 10, energy: 14, hygiene: -4 }, moodlet: 'relaxed', mins: 20, play: { act: 'tired' }, secs: 4.4 },
  dnmassage: { name: 'Massage table', menu: '💆 Lie down', verb: 'Lying down for a while', fx: { energy: 22, fun: 12 }, moodlet: 'relaxed', mins: 45, play: { act: 'lie' }, secs: 4.6 }, dnwine: { name: 'The wine wall', menu: '🍷 Pour a glass', verb: 'Pouring a glass', fx: { fun: 10, social: 2 }, mins: 6, play: { act: 'use', then: 'drink' }, secs: 4 },
  dnbar: { name: 'The bar', menu: '🥃 Fix a drink', verb: 'Fixing a drink', fx: { fun: 10, hunger: 3, bladder: -8 }, mins: 6, play: { act: 'use', then: 'drink' }, secs: 4.2 },
  // S.T.E.P.H.A.N.I.E.'s house and lab (stephIn.js, labIn.js); the venue ones are answered by main.js stephAct
  stcase: { name: 'The bookcase', verb: 'Looking along the shelves', venue: true }, stlift: { name: 'The elevator', verb: 'In the elevator', venue: true }, stback: { name: 'Out to the garden', verb: 'Heading out', venue: true }, stcore: { name: 'The core', verb: 'At the core', venue: true },
  // the city apartments' elevator (aptPlans.js; main.js aptLift)
  aplift: { name: 'Elevator', verb: 'In the elevator', venue: true },
  // Jackie's hillside house (jackieIn.js); the pool door is answered by main.js jackieAct
  jkpool: { name: 'Out to the pool', verb: 'Heading out', venue: true }, jkcrib: { name: 'The crib', menu: '🍼 Look in on the baby', verb: 'Looking in on the baby', fx: { social: 8, fun: 6 }, mins: 6, play: { act: 'lookaround' }, secs: 3.4 },
  stholo: { name: 'The hologram table', menu: '🗺 Turn the hills over', verb: 'Turning the hills over with one finger', fx: { fun: 14 }, skill: ['logic', 0.06], mins: 10, play: { act: 'use' }, secs: 3.8 },
  stpupbed: { name: "The puppy's bed", menu: '🧺 Fluff the blanket', verb: 'Fluffing the blanket', fx: { fun: 5 }, mins: 3, play: { act: 'scrub' }, secs: 2.6 }, stpup: { name: "The puppy's toys", menu: '🦆 Squeak the duck', verb: 'Squeaking the duck', fx: { fun: 8 }, mins: 3, play: { act: 'use' }, secs: 2.6 }, stpupfeed: { name: "The puppy's bowls", menu: '🥣 Fill the bowls', verb: 'Filling the bowls', fx: { fun: 6, social: 4 }, mins: 4, play: { act: 'use' }, secs: 3 },
  unplanets: { name: 'The planets', menu: '🪐 Set the planets going', verb: 'Setting the planets going', fx: { fun: 12 }, skill: ['science', 0.06], mins: 8, play: { act: 'use', then: 'lookaround' }, secs: 4 },
  stserver: { name: 'The computers', menu: '🖥 Check the systems', verb: 'Reading the boards', fx: { fun: 6, energy: -3 }, skill: ['logic', 0.1], mins: 20, play: { act: 'use' }, secs: 4 }, stdock: { name: 'The charging dock', menu: '🔋 Check the charge', verb: 'Checking the charge', fx: { fun: 5 }, skill: ['mechanical', 0.06], mins: 5, play: { act: 'use' }, secs: 3 },
  stbench: { name: 'The workbench', menu: '🛠 Tinker', verb: 'Soldering', fx: { fun: 14, energy: -5 }, skill: ['mechanical', 0.16], mins: 40, play: { act: 'use' }, secs: 4.4 }, ststation: { name: 'Robot station', menu: '🤖 Work at the station', verb: 'Guiding the arms', fx: { fun: 16, energy: -6 }, skill: ['mechanical', 0.2], mins: 45, play: { act: 'use' }, secs: 4.6 },
  stvr: { name: 'The virtual world', menu: '🥽 Step into the rig', verb: 'Running through another world', fx: { fun: 40, energy: -8, hygiene: -6 }, skill: ['fitness', 0.08], mins: 40, play: { act: 'use' }, secs: 5 }, stvanity: { name: 'The mirror', menu: '🪞 Check your look', verb: 'Checking the look', fx: { fun: 5, hygiene: 6 }, mins: 5, play: { act: 'use' }, secs: 3 },
  stdrone: { name: 'The drones', menu: '🚁 Watch them come and go', verb: 'Watching the drones', fx: { fun: 10 }, mins: 6, play: { act: 'lookaround' }, secs: 3.4 }, sttank: { name: 'A growing tank', menu: '🌿 Look into the tank', verb: 'Watching it grow', fx: { fun: 6 }, skill: ['science', 0.05], mins: 5, play: { act: 'lookaround' }, secs: 3.4 },
  stchamber: { name: 'The test chamber', menu: '💥 Run a test', verb: 'Watching it through the glass', fx: { fun: 20, energy: -3 }, skill: ['science', 0.18], mins: 30, play: { act: 'use', then: 'lookaround' }, secs: 4.6 }, stscan: { name: 'The body scanner', menu: '🩻 Take a scan', verb: 'Lying still in the scanner', fx: { energy: 4 }, mins: 15, play: { act: 'lie' }, secs: 4 },
  stchange: { name: 'The lockers', menu: '🥼 Lab coat on', verb: 'Changing', fx: { hygiene: 6 }, mins: 6, play: { act: 'use' }, secs: 3 }, stdecon: { name: 'The clean-off arch', menu: '💨 Walk through', verb: 'Being blown clean', fx: { hygiene: 22 }, moodlet: 'fresh', mins: 2, play: { act: 'lookaround' }, secs: 2.8 },
  stbrief: { name: 'The debriefing table', menu: '📊 Go over the results', verb: 'Going over the results', fx: { fun: 8, social: 8 }, skill: ['logic', 0.12], mins: 25, play: { act: 'use' }, secs: 4.4 }, stsit: { name: 'A table', menu: '🪑 Sit down', verb: 'Sitting down', fx: { energy: 6, social: 6 }, mins: 10, play: { act: 'lookaround' }, secs: 3 },
  stmeditate: { name: 'The flame', menu: '🧘 Meditate', verb: 'Watching the flame', fx: { energy: 14, fun: 8 }, moodlet: 'relaxed', skill: ['logic', 0.06], mins: 30, play: { act: 'sitground' }, secs: 5 }, stview: { name: 'The corridor', menu: '👀 Look down the corridor', verb: 'Looking down the corridor', fx: { fun: 4 }, mins: 2, play: { act: 'lookaround' }, secs: 2.6 },
  plab: { name: 'Lab bench', menu: '🔬 Look through the microscope', verb: 'At the lab bench', fx: { fun: 8 }, mins: 10, play: { act: 'use' }, secs: 3 },
});
export const ACTIONS = {
  unbizc: ['unbiz', 'unlect'], unlawc: ['unlaw', 'unlect'], unhallc: ['unsci', 'unlect'], unphysc: ['uneng', 'unboard'], unartc: ['unarts', 'scart'],
  toilet: ['toilet'], shower: ['shower'], restroom: ['restroom'], food: ['food'], coffee: ['coffee'],
  sink: ['wash', 'brush', 'water', 'mirror', 'speech'], fridge: ['snack', 'quickmeal', 'fdrink', 'getcake'], stove: ['stove', 'cooksnack', 'stovefeast', 'bakecake'],
  tv: ['tv', 'tvgames', 'tvnews'], nap: ['relax', 'nap'], bed: ['sleep', 'bednap', 'bedrelax'], pc: ['pcweb', 'pcgames', 'pcwork'],
};
export const actionsFor = (kind) => (ACTIONS[kind] || (USES[kind] ? [kind] : [])).filter((k) => USES[k]);
export const isDirect = (it) => actionsFor(it.use).length <= 1;

class Parts {
  constructor() { this.by = {}; }
  box(m, x0, y0, z0, x1, y1, z1) {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    (this.by[m] || (this.by[m] = [])).push(g);
  }
  cyl(m, x, z, r, y0, y1, seg = 12) { const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg); g.translate(x, (y0 + y1) / 2, z); (this.by[m] || (this.by[m] = [])).push(g); }
  flush(group, y = 0, over = {}) {
    for (const [m, list] of Object.entries(this.by)) {
      const geo = mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g), false); list.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(geo, (over[m] || MAT[m])()); mesh.position.y = y; mesh.castShadow = m !== 'glass'; mesh.receiveShadow = true; group.add(mesh);
    }
    this.by = {};
  }
}

// Which fixtures one tap offers (owner, 2026-12-13: "walk up, pick Use toilet or Shower", Sims-style): the one tapped first,
// then the others of the same room kind within reach in the same area (a toilet offers the shower and the sink beside it).
const ROOM = { toilet: 'bath', sink: 'bath', shower: 'bath', fridge: 'kitchen', stove: 'kitchen' };
export function menuFor(it, spots, reach = 4.5) {
  const out = [it], k = ROOM[it.use]; if (!k) return out;
  for (const s of spots) { if (s === it || s.area !== it.area || ROOM[s.use] !== k || Math.hypot(s.x - it.x, s.z - it.z) > reach || s.via !== it.via) continue; // same room only (a bathroom's fixtures share its doorway)
    if (!out.some((o) => o.use === s.use)) out.push(s); }
  return out;
}

// One builder per area. `nav` blocks fixtures and walls; returns the usable spots.
function kit(P, nav, out, area, M) { // M = { inst, group, y }: real models when the office catalog has them
  const block = (x0, z0, x1, z1) => nav && nav.block(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), 0);
  // box = [x0, y0, z0, x1, y1, z1] around the whole fixture (y from this area's floor): a tap anywhere on it uses it (pick.js)
  // via = the bathroom's doorway (outside, inside) when the fixture is in one (pick.js routeTo walks through it)
  let room = null;
  const spot = (use, x, z, gx, gz, label, box) => out.push({ k: 'use', use, name: label || USES[use].name, x, z, r: 1.4, go: [gx, gz], area, box: box || [x - .45, 0, z - .45, x + .45, 1.3, z + .45],
    via: room && x >= room.x0 && x <= room.x1 && z >= room.z0 && z <= room.z1 ? room.via : undefined });
  const YAW = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
  // a real model at (x,z) facing the side you stand on; false if the catalog doesn't have it
  // bare: the fixture's use spot and walking-grid block only, no stand-in drawing (furnish.js places the real Blender models itself)
  let BARE = false; const PB = { box: (...a) => BARE ? 0 : P.box(...a), cyl: (...a) => BARE ? 0 : P.cyl(...a) };
  const model = (key, x, z, face, yOff = 0) => { if (BARE) return true; const o = M && M.inst && M.inst(key); if (!o) return false; o.position.set(x, M.y + yOff, z); o.rotation.y = YAW[face] || 0; M.group.add(o); return true; };
  return {
    block, model,
    // the room the next fixtures stand in (bathroom() sets it): its rectangle and doorway, 0.7 m out and 0.7 m in
    room(r) { const { x0, z0, x1, z1, door } = r, o = .7, n = door.side;
      const p = n === 'n' || n === 's' ? [door.at, n === 'n' ? z0 : z1] : [n === 'w' ? x0 : x1, door.at], out = n === 'n' ? [0, -1] : n === 's' ? [0, 1] : n === 'w' ? [-1, 0] : [1, 0];
      room = { x0, z0, x1, z1, via: [[p[0] + out[0] * o, p[1] + out[1] * o], [p[0] - out[0] * o, p[1] - out[1] * o]] }; },
    // a partition wall from (x0,z0) to (x1,z1) (axis aligned), optional doorway [from,to] along it
    wall(x0, z0, x1, z1, h = 2.7, door) {
      const t = .12, along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      const segs = []; const a = along ? Math.min(x0, x1) : Math.min(z0, z1), b = along ? Math.max(x0, x1) : Math.max(z0, z1);
      if (door) { segs.push([a, door[0]], [door[1], b]); } else segs.push([a, b]);
      for (const [s, e] of segs) { if (e - s < .05) continue;
        if (along) { P.box('wall', s, 0, z0 - t / 2, e, h, z0 + t / 2); block(s, z0 - .25, e, z0 + .25); }
        else { P.box('wall', x0 - t / 2, 0, s, x0 + t / 2, h, e); block(x0 - .25, s, x0 + .25, e); } }
      if (door) { if (along) P.box('wall', door[0], h - .4, z0 - t / 2, door[1], h, z0 + t / 2); else P.box('wall', x0 - t / 2, h - .4, door[0], x0 + t / 2, h, door[1]); }
      // keep the doorway walkable (owner, 2026-12-13: "the bathrooms don't work. I can't use the bathroom. I can't shower"): on a
      // nav grid of 1 m cells (the homes) the wall's padding either side of a 1.1 m doorway covered every cell it touched, so the
      // bathroom was sealed, the walk to the toilet found no path and the tap did nothing. The doorway's cells are opened again.
      if (door && nav) { const m = .05; if (along) nav.block(door[0] + m, z0 - .3, door[1] - m, z0 + .3, 1); else nav.block(x0 - .3, door[0] + m, x0 + .3, door[1] - m, 1); }
    },
    floor(x0, z0, x1, z1) { P.box('tile', x0, 0, z0, x1, .035, z1); },
    // fixtures: (x,z) is the fixture, face = direction you stand to use it ('n','s','e','w' = -z,+z,+x,-x)
    toilet(x, z, face) { const [dx, dz] = dir(face); const bx = x - dx * .25, bz = z - dz * .25;
      if (!model('toilet', x, z, face)) { PB.box('porcelain', x - .2, 0, z - .2, x + .2, .42, z + .2); PB.box('porcelain', bx - (dz ? .22 : .09), .42, bz - (dx ? .22 : .09), bx + (dz ? .22 : .09), .85, bz + (dx ? .22 : .09)); }
      block(x - .35, z - .35, x + .35, z + .35); spot('toilet', x, z, x + dx * .8, z + dz * .8, null, [x - .4, 0, z - .4, x + .4, 1.1, z + .4]); },
    sink(x, z, face) { if (model('bathSink', x, z, face)) { model('mirror', x - dir(face)[0] * .32, z - dir(face)[1] * .32, face, 1.25); } else { PB.box('wood', x - .35, 0, z - .25, x + .35, .8, z + .25); PB.box('porcelain', x - .3, .8, z - .22, x + .3, .88, z + .22); }
      const [dx, dz] = dir(face); if (!BARE && (!M || !M.inst || !M.inst('bathSink'))) PB.box('steel', x - dx * .18 - .03, .88, z - dz * .18 - .03, x - dx * .18 + .03, 1.08, z - dz * .18 + .03);
      block(x - .4, z - .3, x + .4, z + .3); spot('sink', x, z, x + dx * .8, z + dz * .8, null, [x - .4, 0, z - .35, x + .4, 1.9, z + .35]); },
    shower(x0, z0, x1, z1, face) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, [dx, dz] = dir(face);
      if (!model('shower', cx, cz, face)) { PB.box('tile', x0, 0, z0, x1, .08, z1); PB.box('glass', x0, .08, z0, x1, 2.1, z1); } else PB.box('tile', x0, 0, z0, x1, .01, z1);
      if (!BARE && (!M || !M.inst)) PB.cyl('steel', cx - dx * .4, cz - dz * .4, .1, 1.95, 2.0);
      block(x0, z0, x1, z1); spot('shower', cx, cz, cx + dx * ((Math.abs(x1 - x0)) / 2 + .6), cz + dz * ((Math.abs(z1 - z0)) / 2 + .6), null, [x0, 0, z0, x1, 2.2, z1]); },
    fridge(x, z, face) { const hasM = model('fridgeBig', x, z, face); if (!hasM) PB.box('steel', x - .45, 0, z - .4, x + .45, 1.9, z + .4); const [dx, dz] = dir(face); if (!hasM) PB.box('dark', x + dx * .41 - (dz ? .3 : .01), 1.1, z + dz * .41 - (dx ? .3 : .01), x + dx * .41 + (dz ? .3 : .01), 1.12, z + dz * .41 + (dx ? .3 : .01));
      block(x - .5, z - .45, x + .5, z + .45); spot('fridge', x, z, x + dx * 1.1, z + dz * 1.1, null, [x - .5, 0, z - .45, x + .5, 2, z + .45]); },
    stove(x, z, face) { if (!model('stove', x, z, face)) { PB.box('steel', x - .4, 0, z - .35, x + .4, .9, z + .35); PB.box('dark', x - .38, .9, z - .33, x + .38, .93, z + .33);
      for (const [a, b] of [[-.18, -.15], [.18, -.15], [-.18, .15], [.18, .15]]) PB.cyl('glow', x + a, z + b, .08, .93, .945, 10); }
      const [dx, dz] = dir(face); block(x - .45, z - .4, x + .45, z + .4); spot('stove', x, z, x + dx * 1, z + dz * 1, null, [x - .45, 0, z - .4, x + .45, 1.1, z + .4]); },
    counter(x0, z0, x1, z1, face = 's') {
      const along = Math.abs(x1 - x0) >= Math.abs(z1 - z0), len = along ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len));
      let ok = BARE || (M && M.inst && M.inst('cab'));
      if (ok) for (let i = 0; i < n; i++) { const t = (i + .5) / n; model(i === 1 ? 'kSink' : 'cab', along ? x0 + (x1 - x0) * t : (x0 + x1) / 2, along ? (z0 + z1) / 2 : z0 + (z1 - z0) * t, face); }
      else { PB.box('wood', x0, 0, z0, x1, .86, z1); PB.box('counter', x0 - .02, .86, z0 - .02, x1 + .02, .92, z1 + .02); }
      block(x0, z0, x1, z1); },
    bare(on = true) { BARE = !!on; },
    sign(txt) { return txt; },
    spot,
  };
}
const dir = (f) => f === 'n' ? [0, -1] : f === 's' ? [0, 1] : f === 'e' ? [1, 0] : [-1, 0];

// A full bathroom: walls with a doorway, tiled floor, toilet + sink (+ shower in homes).
function bathroom(k, r, withShower) {
  const { x0, z0, x1, z1, door } = r; k.floor(x0, z0, x1, z1); k.room(r);
  // door = {side:'n'|'s'|'e'|'w', at: centre along that side}
  for (const side of ['n', 's', 'e', 'w']) {
    if (r.open && r.open.includes(side)) continue; // that side is an outer wall already
    const d = door.side === side ? [door.at - .55, door.at + .55] : null;
    if (side === 'n') k.wall(x0, z0, x1, z0, 2.7, d); if (side === 's') k.wall(x0, z1, x1, z1, 2.7, d);
    if (side === 'w') k.wall(x0, z0, x0, z1, 2.7, d); if (side === 'e') k.wall(x1, z0, x1, z1, 2.7, d);
  }
  return r;
}

export function buildAmenities(scene, { world, office, homes, places, OC, OFFY, LY }) {
  const groups = { city: new THREE.Group(), cave: new THREE.Group(), office: new THREE.Group() };   // office: its own group, so it stays when the city is put away while he is inside
  for (const id of Object.keys(homes)) groups['home:' + id] = new THREE.Group();
  for (const g of Object.values(groups)) scene.add(g);
  const spots = [];
  // rooms inside the estates match them (2026-12-12)
  const OVER = { cave: { wall: () => W(new THREE.MeshStandardMaterial({ color: 0x23282e, roughness: .55, metalness: .5 })) }, chapel: { wall: () => W(new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: .9 })) } };
  const area = (name, nav, group, y = 0, fn) => { const P = new Parts(); const k = kit(P, nav, spots, name, { inst: office.inst, group, y }); fn(k); P.flush(group, y, OVER[name]); };

  // a restroom that comes with its room and goes with it: where it can be used and where he can't walk is known from the start, the fixtures and walls are made by on()
  const NOWT = { inst: () => ({ position: { set() {} }, rotation: {} }), group: { add() {} } };
  const late = (name, nav, group, y, fn, inst, again = null) => { fn(kit(new Parts(), nav, spots, name, { ...NOWT, y })); let want = false, busy = null;
    const off = () => { want = false; if (busy) return; for (const c of [...group.children]) { c.removeFromParent(); disposeTree(c); } };
    const on = () => { want = true; return busy || (busy = track((async () => { off(); want = true; const M = await inst(); if (want) { const P = new Parts(); fn(kit(P, again, [], name, { inst: M, group, y })); P.flush(group, y, OVER[name]); } busy = null; if (!want) off(); })())); };
    return { on, off }; };
  const baths = () => officeModels(['toilet', 'bathSink', 'mirror', 'shower']);
  // ---- homes: bathroom in the front-left corner (toilet, sink, shower); the kitchen gets a fridge and a stove
  for (const [id, h] of Object.entries(homes)) {
    // interior.js homes lay out their own fixtures, floor by floor (built into that floor's furniture group, so they hide with it);
    // each spot remembers its floor, and here() offers only the floor he is on
    if (h.floors) { if (h.fixtures) h.fixtures((fi, fn) => { const n0 = spots.length; area('home:' + id, h.floors[fi].nav, h.floors[fi].furniture, h.floors[fi].y, fn); for (let i = n0; i < spots.length; i++) spots[i].floor = fi; }); continue; }
    const X = h.ox, Z = h.oz;
    area('home:' + id, h.nav, groups['home:' + id], 0, (k) => {
      bathroom(k, { x0: X - 7, z0: Z + 1.2, x1: X - 3.4, z1: Z + 5, door: { side: 'e', at: Z + 3.2 }, open: ['w', 's'] }, true);
      k.shower(X - 6.95, Z + 1.3, X - 5.6, Z + 2.6, 'e'); k.toilet(X - 6.5, Z + 4.4, 'e'); k.sink(X - 4.6, Z + 4.6, 'n');
      k.fridge(X + 3.3, Z - 4.45, 's'); k.stove(X + 5.4, Z - 4.45, 's');
      k.spot('tv', X + .8, Z - 4.6, X + .8, Z - .2 + 1.1, 'TV', [X - 1, 0, Z - 4.95, X + 2.6, 2.25, Z - 4.15]); k.spot('nap', X + .8, Z - .9, X + .8, Z + .5, 'Couch', [X - 1, 0, Z - 1.5, X + 2.6, 1.15, Z - .4]);
    });
  }
  // ---- the office (local frame centred on OC, floor at OFFY): restroom in the south-west corner; the coffee bar is the kitchen
  const officeRest = (k) => {
    const X = OC.x, Z = OC.z;
    bathroom(k, { x0: X - 13.9, z0: Z + 4.6, x1: X - 10, z1: Z + 8.9, door: { side: 'e', at: Z + 5.6 }, open: ['w', 's'] });
    k.toilet(X - 13.3, Z + 8.2, 'e'); k.toilet(X - 11.2, Z + 8.2, 'w'); k.sink(X - 13.4, Z + 5.4, 'e');
    k.fridge(X + 8.6, Z + 3.1, 'w'); k.spot('coffee', X + 4.8, Z + 3.2, X + 4.8, Z + 4.4, 'Coffee machine', [X + 4.3, 0, Z + 2.7, X + 5.3, 1.6, Z + 3.7]);
  };
  const officeRoom = late('office', office.nav, groups.office, OFFY, officeRest, async () => office.inst, office.nav);   // (its own squares are asked again: up there the nav is the real furniture's)
  // ---- the chapel: a small restroom in the front-left corner
  { const { dx, dz } = places.CHAPEL_SHIFT || { dx: 0, dz: 0 };   // the chapel's own lot (places_a.js CHAPEL_SHIFT)
    groups.chapel = new THREE.Group(); groups.city.add(groups.chapel);
    const wc = late('chapel', world.nav, groups.chapel, 0, (k) => {
      bathroom(k, { x0: 255.3 + dx, z0: 15.3 + dz, x1: 258.6 + dx, z1: 19.6 + dz, door: { side: 'e', at: 18.6 + dz }, open: ['w', 'n'] });
      k.toilet(255.9 + dx, 16.1 + dz, 'e'); k.sink(257.8 + dx, 16.0 + dz, 's');
    }, baths); whenNear(255 + dx, 15 + dz, 259 + dx, 20 + dz, wc.on, wc.off, 42, 85); }
  // ---- the Batcave: a locker-room restroom by the training area (cave floor is LY; own nav)
  let caveRoom = null; { const { dx, dz } = places.WAYNE_SHIFT || { dx: 0, dz: 0 };   // the Batcave moved with the manor
  caveRoom = late('cave', places.navFor('cave'), groups.cave, LY, (k) => {
    const X = MID.u + dx, Z = MID.v + dz, w = { x0: X + WC.x0, z0: Z + WC.z0, x1: X + WC.x1, z1: Z + WC.z1 };
    bathroom(k, { ...w, door: { side: 'n', at: (w.x0 + w.x1) / 2 } });
    k.toilet(w.x0 + 1, w.z1 - .8, 'n'); k.toilet(w.x0 + 3.1, w.z1 - .8, 'n'); k.sink(w.x0 + .75, w.z0 + 2.2, 'e'); k.shower(w.x1 - 2.4, w.z1 - 1.6, w.x1 - .1, w.z1 - .1, 'n');
    for (const [use, name, u, v, gu, gv, hw, hd, h] of USE) k.spot(use, X + u, Z + v, X + gu, Z + gv, name, [X + u - hw, 0, Z + v - hd, X + u + hw, h, Z + v + hd]);
  }, baths); }
  // ---- the city: public restrooms + food stands (tower plaza, the park)
  area('city', world.nav, groups.city, 0, (k) => {
    // the buildings themselves are Blender models (fronts.js STANDS); here: what he can use and where he can't walk
    for (const s of Object.values(STANDS)) {
      const x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, z0 = s.z - s.d / 2, z1 = s.z + s.d / 2;
      k.block(x0 - .1, z0 - .1, x1 + .1, z1 + .1);
      k.spot(s.use, s.x, z1, s.x, z1 + 1.2, s.label, [x0 - .2, 0, z0 - .2, x1 + .2, 2.9, z1 + .4]);
    }
  });
  return {
    groups, spots, officeRoom,
signs: Object.values(STANDS).map((s) => [s.sign, s.x, s.id === 'food_truck' ? 4.4 : 3.9, s.z]),
    // spots usable where the player is now
    here(mode, homeId, floor) {
      const want = mode === 'home' ? 'home:' + homeId : mode;
      return spots.filter((s) => mode === 'city' ? !s.area.startsWith('home') && s.area !== 'cave' && s.area !== 'office'
        : mode === 'office' ? s.area === 'office' : s.area === want && (s.floor == null || !homes[homeId] || (floor ?? (homes[homeId].floor || 0)) === s.floor));
    },
    setMode(mode, homeId) {
      groups.city.visible = groups.office.visible = mode === 'city' || mode === 'office'; groups.cave.visible = mode === 'cave'; if (mode === 'cave') caveRoom.on(); else caveRoom.off();
      for (const id of Object.keys(homes)) groups['home:' + id].visible = mode === 'home' && homeId === id;
    },
  };
}

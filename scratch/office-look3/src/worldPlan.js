// The world as it will be laid out (owner, 2026-12-22: "I don't want it to be a straight road to the right to get to all the new
// places… Latveria can not be next to the wealthy part of the map… that river is too straight… I need realism… give it some abstract
// architecture. Redo the map and put stand-ins where you will place the rest of the new places and let me see").
// A PLAN, drawn for his approval before anything in the 3D world moves. Metres, x east, z south (as the game). `built` = it exists
// now (Empire City and the Suburbs stay where they are; Empire Hills, the chapel and Latveria are MOVED here); `planned` = a stand-in
// for a place still to build. Shapes are rough outlines; the renderer smooths them.

// a closed organic outline around a centre: radii wobble so no area is a box
export function blob(cx, cz, rx, rz, seed = 1, wob = .18, n = 14) {
  const pts = []; let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = 1 + (r() - .5) * 2 * wob; pts.push([cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]); }
  return pts;
}

export const EXTENT = [-2600, -3300, 3400, 2900];

export const WATER = {
  // the river: from the north-west mountains, round the foot of Empire Hills, bending through town between downtown and the
  // suburbs (the two bridges stay), then wide and slow past the port into Empire Bay
  river: [[-1750, -2050], [-1650, -1650], [-1560, -1350], [-1620, -1050], [-1520, -700], [-1300, -430], [-1000, -330], [-720, -170], [-500, -30],
    [-330, 40], [-150, 96], [0, 86], [160, 84],
    // south between the suburbs and Alder Heights, round under it, and on to the port (2026-12-27: it ran through Alder's main street)
    [212, 98], [230, 146], [228, 230], [231, 306], [270, 378], [384, 406], [520, 388], [640, 370], [760, 360], [900, 520], [1020, 620]],
  riverW: [14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 32, 34, 34, 17, 18, 21, 27, 35, 43, 50, 58, 70, 80],
  bay: blob(1260, 780, 460, 470, 3, .14, 18),                    // Empire Bay: the port on its west shore, Gotham across it
  lake: blob(-640, 590, 200, 115, 7, .2, 14),                    // Lake Serene, with the Lakeside homes round it
  // the coast: land is north of it, the ocean south
  coast: [[-2600, 1950], [-2000, 1830], [-1400, 1880], [-800, 1790], [-300, 1722], [0, 1680], [330, 1652], [640, 1636], [850, 1560], [1050, 1420],
    [1480, 1400], [1800, 1560], [2300, 1640], [2900, 1520], [3400, 1600]],
};

export const RIDGES = [   // mountain ranges, drawn as peaks along a line
  { line: [[-2500, -1720], [-2120, -1500], [-1950, -1220], [-1890, -880], [-1980, -500], [-2240, -160]], w: 260 },     // behind Empire Hills
  { line: [[-1300, -1950], [-600, -1850], [100, -1780], [700, -1900], [1150, -1820], [1700, -1950], [2400, -1850], [3300, -2000]], w: 220, h: .9 },   // the northern range: Latveria is beyond it
];

export const AREAS = [
  { id: 'city', name: 'Empire City', sub: 'downtown · Empire Tower · The Studio', state: 'built', color: '#d4a017', shape: [[-210, -205], [60, -215], [215, -190], [225, -40], [205, 70], [-60, 72], [-215, 66], [-230, -80]], streets: 'grid' },
  { id: 'midtown', name: 'Midtown', sub: 'Empire General Hospital · medical offices', state: 'built', color: '#d4a017', shape: blob(140, -328, 125, 125, 2), streets: 'grid' },
  { id: 'suburbs', name: 'Riverside Heights', sub: 'the Suburbs · middle income · your house · Dion\'s old house · the park · the schools', state: 'built', color: '#7fd3ff', shape: [[-215, 110], [-40, 104], [205, 112], [250, 200], [215, 458], [0, 466], [-212, 456], [-240, 210]], streets: 'curvy' },
  { id: 'lakeside', name: 'Lakeside', sub: 'homes round Lake Serene · the Boathouse · the beach', state: 'built', color: '#9be3c7', shape: blob(-640, 580, 310, 200, 11, .16), streets: 'curvy' },
  { id: 'courts', name: 'Linwood Courts', sub: 'the courts · the community center and laundry · the ball court · Linwood Plaza', state: 'built', color: '#d9a066', shape: [[282, -114], [580, -114], [580, 42], [282, 42]], streets: 'court' },
  { id: 'eastside', name: 'Eastside', sub: 'rowhouses · corner stores · Greater Hope · the ball court · houses for sale', state: 'built', color: '#e2a37a', shape: [[290, -366], [594, -366], [594, -128], [290, -128]], streets: 'grid' },
  { id: 'trail', name: 'Backbone Ridge', sub: 'the off-road park: the bog, the log ladder, the climb, the Vertebrae', state: 'built', color: '#d98a4e', shape: [[-1292, -308], [-1132, -308], [-1132, -158], [-1292, -158]], streets: 'winding' },
  { id: 'industrial', name: 'Industrial District & Port', sub: 'factories · warehouses · rail yard · container docks', state: 'built', color: '#e08a3c', shape: blob(1015, 262, 165, 160, 13, .12), streets: 'grid' },
  { id: 'hills', name: 'Empire Hills', sub: 'the wealthy part: gated estates on the slopes', state: 'built', color: '#ff69b4', shape: blob(-1030, -830, 430, 330, 17, .16, 16), streets: 'winding' },
  // the land between downtown, the hills and the airport is lived in, not just woods (owner, 2026-12-22: "there should be things there")
  { id: 'university', name: 'Empire University', sub: 'the quad, Founders Hall, the library, the science hall, the residence halls', state: 'built', color: '#e6c86e', shape: blob(-440, -230, 170, 115, 41, .15), streets: 'curvy' },
  { id: 'westgate', name: 'Westgate', sub: 'along the expressway: the mall, auto row, big-box stores, gas, diners', state: 'built', color: '#f0a3c2', shape: blob(-1020, 20, 250, 95, 43, .14), streets: 'grid' },
  { id: 'aerotech', name: 'Airport Business Park', sub: 'hotels, offices, cargo and distribution by the airport', state: 'planned', color: '#b7b0ff', shape: blob(-930, 250, 150, 85, 47, .15), streets: 'grid' },
  { id: 'vineyards', name: 'Foothill Farms & Vineyards', sub: 'the countryside under the hills: farms, a winery, a farmers market', state: 'planned', color: '#c8d96a', shape: blob(-1380, -250, 260, 140, 53, .2), streets: 'curvy' },
  { id: 'riverfront', name: 'Riverfront Park', sub: 'trails, the amphitheater and Empire Stadium on the river', state: 'built', color: '#8fdc8f', shape: blob(-664, 0, 145, 92, 59, .1), streets: 'curvy' },
  { id: 'airport', name: 'Empire International Airport', sub: 'right across the river from downtown, like Reagan National: terminal, gates, a runway along the water', state: 'built', color: '#c9b8ff', shape: blob(-520, 200, 290, 110, 19, .1), streets: 'runways' },
  { id: 'base', name: 'Fort Empire', sub: 'military base: barracks · airstrip · motor pool', state: 'built', color: '#8fa36a', shape: blob(1320, -1260, 320, 220, 23, .14), streets: 'grid' },
  { id: 'latveria', name: 'Latveria', sub: 'its own country beyond the northern range: the town and Doom\'s castle', state: 'built', color: '#8fd18f', shape: blob(900, -2650, 700, 480, 29, .18, 18), streets: 'winding' },
  { id: 'gotham', name: 'Gotham', sub: 'its own city across Empire Bay; Wayne Manor on the hills above it', state: 'built', color: '#7d8597', shape: blob(2150, 560, 430, 520, 31, .14, 16), streets: 'grid' },
  { id: 'savage', name: 'The Savage Land', sub: 'a jungle island out to sea: the boat from Empire Pier', state: 'built', color: '#6fbf5a', shape: blob(2650, 2380, 480, 340, 37, .28, 18), streets: 'none' },
];

// the road network (owner, 2026-12-22: "I don't like how it's only one road to get to all of these places"): a beltway loop round
// the core with its own river bridges, highways out, back roads so every place has more than one way in, and a rail line.
// w: 3 highway, 2.2 avenue, 1.5 back road; `bridge` over water, `tunnel` under it (dashed)
export const ROADS = [
  { name: 'Empire Beltway', w: 3, loop: true, pts: [[-500, -340], [-150, -570], [300, -540], [700, -360], [840, -20], [760, 420], [430, 560], [0, 600], [-330, 480], [-600, 390], [-830, 330], [-880, 100], [-790, -140]] },
  { name: 'Airport Bridge', w: 3.4, label: true, bridge: true, pts: [[-199, 28], [-219, 44], [-224, 90], [-223, 200], [-218, 264], [-236, 277], [-430, 277], [-600, 277]] },
  // straight out of downtown to the mall (owner, 2026-12-22: "how do you get to the mall from the city… there's no road coming from the city there?")
  // downtown to the suburbs, straight across the river (owner, 2026-12-22: "where's the bridge between the suburbs and the city?")
  { name: 'Empire Bridge', w: 2.8, bridge: true, pts: [[-70, 70], [-70, 110], [-70, 160]] },
  { name: 'Park Street Bridge', w: 2.2, bridge: true, pts: [[140, 55], [140, 100], [140, 150]] },
  { name: 'Westgate Boulevard', w: 2.6, label: true, pts: [[-215, -30], [-330, -42], [-460, -30]] },
  { name: 'Westgate Bridge', w: 2.6, bridge: true, pts: [[-460, -30], [-520, -20], [-580, -8]] },
  { name: 'Westgate Blvd', w: 2.6, pts: [[-580, -8], [-720, 8], [-860, 34], [-900, 18], [-977, 17]] },
  { name: 'Westgate Expressway', w: 3, pts: [[-215, 250], [-450, 335], [-800, 335], [-960, 200], [-1110, 150], [-1190, 40], [-1300, -110]] },
  { name: 'Northern Highway', w: 3, pts: [[20, -215], [50, -330], [110, -560], [260, -760], [600, -980], [930, -1130], [1080, -1380], [980, -1700], [920, -1950], [900, -2200]] },
  { name: 'Hills Parkway', w: 2.2, pts: [[-205, -190], [-360, -300], [-520, -400], [-640, -470], [-700, -560], [-760, -640], [-830, -720]] },
  { name: 'Canyon Road', w: 1.5, pts: [[-1180, -720], [-1260, -560], [-1300, -430], [-1270, -250], [-1180, -120], [-1180, 150]] },
  { name: 'Riverside Drive', w: 2.2, pts: [[-215, -60], [-400, -60], [-560, -120], [-760, -290], [-1000, -440], [-1180, -520], [-1260, -560]] },
  { name: 'College Avenue', w: 1.5, pts: [[-186, -101], [-260, -107], [-322, -104], [-528, -104], [-562, -118], [-578, -190], [-566, -258], [-560, -400]] },
  { name: 'Harbor Boulevard', w: 2.2, pts: [[199, 0], [256, 28], [300, 52], [400, 62], [520, 130], [640, 170], [740, 176], [848, 216], [890, 232], [1140, 232]] },
  { name: 'Bay Road', w: 2.2, label: true, pts: [[1147, 232], [1172, 245], [1236, 262], [1380, 304], [1560, 325], [1680, 315], [1880, 330], [1986, 350], [2008, 374]] },
  { name: 'Eastside Avenue', w: 2.2, pts: [[232, 9], [254, -40], [257, -150], [268, -236], [293, -252], [570, -252]] },
  { name: 'Old Mill Road', w: 1.5, pts: [[600, -330], [680, -600], [800, -880], [930, -1130]] },
  { name: 'Midtown Avenue', w: 2.2, pts: [[-120, -205], [-80, -380], [-150, -570]] },
  { name: 'Wayne Estate Road', w: 1.5, pts: [[2120, 60], [2150, -40], [2210, -120], [2260, -170]] },
  { name: 'Fort Empire Road', w: 1.5, pts: [[930, -1130], [1066, -1172], [1112, -1226], [1200, -1236]] },
  { name: 'Empire Bay Bridge', w: 3, bridge: true, pts: [[880, 330], [1050, 380], [1300, 420], [1550, 470], [1760, 520]] },
  { name: 'Bay Tunnel', w: 2.2, tunnel: true, pts: [[760, 420], [1000, 700], [1350, 860], [1780, 800]] },
  { name: 'Lakeshore Drive', w: 1.5, pts: [[-330, 480], [-420, 450], [-640, 420], [-840, 460], [-920, 600], [-820, 740], [-640, 770], [-450, 710], [-380, 600], [-330, 480]] },
  { name: 'Terminal Loop', w: 1.8, loop: true, pts: [[-345, 130], [-300, 150], [-310, 190], [-360, 200], [-390, 165]] },
  { name: 'Airport Road', w: 2.2, pts: [[-603, 404], [-624, 356], [-630, 317], [-624, 287], [-600, 277]] },
  { name: 'Shore Road', w: 2.2, pts: [[0, 580], [100, 900], [180, 1250], [330, 1560]] },
  { name: 'Suburb Connector', w: 1.5, pts: [[0, 335], [0, 580]] },
];
// commuter rail: the airport through Westgate and downtown to Eastside and the port
export const RAIL = [ { name: 'Empire Metro · Airport Express', pts: [[-1000, 126], [-900, 230], [-620, 320], [-360, 175], [-270, 80], [-215, 0], [0, -110], [215, -120], [480, -230], [700, -250], [840, 80], [900, 400]],
  stops: [[-1000, 126], [-360, 175], [-215, 0], [215, -120], [480, -230], [900, 400]] } ];
// interchanges: where highways meet, drawn as a ring
export const JUNCTIONS = [[-215, 250], [-880, 100], [-330, 480]];
export const SEA_ROUTES = [   // dashed: ferry and flight lines
  { name: 'Ferry to the Savage Land', pts: [[980, 880], [1300, 1350], [1900, 1900], [2350, 2250]] },
  { name: 'Flights', pts: [[-420, 190], [-800, -1400], [700, -2500]], air: true },
];

// pins: what's there now (built), what moves (moved), what's coming (planned)
export const PINS = [
  { name: 'Empire Tower', x: 25, z: -9, state: 'built', icon: '🏢' },
  { name: 'The Studio', x: -25, z: -6, state: 'built', icon: '🎬' },
  { name: 'Your penthouse', x: 75, z: -64, state: 'built', icon: '🏠' },
  { name: 'Police Precinct', x: -134, z: -130, state: 'built', icon: '🚓' },
  { name: 'Empire General Hospital', x: 128, z: -357, state: 'built', icon: '🏥' },
  { name: 'The park', x: -57, z: 110, state: 'built', icon: '🌳' },
  { name: 'Your house', x: 64, z: 133, state: 'built', icon: '🏡' },
  { name: 'Riverside Elementary', x: -95, z: 385, state: 'built', icon: '🏫' },
  { name: 'Empire High', x: 90, z: 389, state: 'built', icon: '🎓' },
  { name: 'Chapel on the hill', x: -560, z: -432, state: 'built', icon: '✝', note: 'one small hilltop lot' },
  { name: 'Gatehouse', x: -1104, z: -773, state: 'built', icon: '🚧' },
  { name: 'Country club & golf', x: -1061, z: -590, state: 'built', icon: '⛳' },
  { name: "Jackie's hillside house", x: -1029, z: -1116, state: 'built', icon: '🏠' },
  { name: 'Wayne Manor', x: 2260, z: -170, state: 'built', icon: '🦇', note: 'on the wooded hills above Gotham, the Batcave under it' },
  { name: 'The Batcave', x: 2330, z: -110, state: 'built', icon: '🕳' },
  { name: "S.T.E.P.H.A.N.I.E.'s house", x: -991, z: -714, state: 'built', icon: '🔬' },
  { name: 'Empire International', x: -515, z: 250, state: 'built', icon: '✈️' },
  { name: 'Empire University', x: -425, z: -180, state: 'built', icon: '🎓' },
  { name: 'Westgate Mall', x: -1030, z: -20, state: 'built', icon: '🛍️' },
  { name: 'The Velvet Crown', x: -78.5, z: -75, state: 'built', icon: '👑' }, { name: 'Afterglow', x: -84, z: 24, state: 'built', icon: '🌇' }, { name: 'Lyman Records', x: 75, z: 21, state: 'built', icon: '💿' },
  { name: 'Westgate Motors', x: -949.5, z: -21, state: 'built', icon: '🚗' }, { name: 'Empire Motorcars', x: 133, z: -273.5, state: 'built', icon: '🏎️' },
  { name: 'Kingsway Customs', x: 304.8, z: 196, state: 'built', icon: '🔧' }, { name: 'Neon District Auto Lab', x: 187, z: -361.8, state: 'built', icon: '🔧' }, { name: 'Dockside Motorworks', x: 1036.4, z: 225, state: 'built', icon: '🔧' }, { name: 'Ocean Drive Auto', x: 230.2, z: 1487.2, state: 'built', icon: '🔧' }, { name: 'Nightshade Garage', x: 1849.7, z: 461.2, state: 'built', icon: '🔧' },
  { name: 'Eastside Avenue', x: 360, z: -252, state: 'built', icon: '🏪' },
  { name: 'Greater Hope Baptist', x: 337.4, z: -335.6, state: 'built', icon: '⛪' },
  { name: 'Eastside Rec & court', x: 458, z: -163, state: 'built', icon: '🏀' },
  { name: 'Empire Arms', x: -949.5, z: 48.5, state: 'built', icon: '🎯' },
  { name: 'Auto row', x: -1160, z: 40, state: 'planned', icon: '🚗' },
  { name: 'Airport hotels', x: -930, z: 250, state: 'planned', icon: '🏨' },
  { name: 'Winery', x: -1400, z: -260, state: 'planned', icon: '🍇' },
  { name: 'Empire Stadium', x: -640, z: 26, state: 'built', icon: '🏟️' },
  { name: 'Truck stop', x: -1150, z: -60, state: 'planned', icon: '⛽' },
  { name: 'The Boathouse', x: -727, z: 554, state: 'built', icon: '🛶' },
  { name: 'Lake Serene beach', x: -648, z: 558, state: 'built', icon: '🏖️' },
  { name: 'Container port', x: 1024, z: 386, state: 'built', icon: '⚓' },
  { name: 'Empire Works', x: 944, z: 200, state: 'built', icon: '🏭' },
  { name: "Dockworkers' Hall", x: 1120, z: 262, state: 'built', icon: '🍺' },
  { name: 'Factories', x: 640, z: 280, state: 'planned', icon: '🏭' },
  { name: 'Fort Empire', x: 1289, z: -1236, state: 'built', icon: '🎖️' },
  { name: 'Border checkpoint', x: 920, z: -2010, state: 'planned', icon: '🛂' },
  { name: 'Latveria town', x: 940, z: -2545, state: 'built', icon: '👑' },
  { name: "Doom's castle", x: 940, z: -2650, state: 'built', icon: '🏯' },
  { name: 'Gotham', x: 2008, z: 560, state: 'built', icon: '🌃' },
  { name: 'Empire Beach', x: 330, z: 1600, state: 'built', icon: '🏖️' },
  { name: 'The Savage Land', x: 2650, z: 2380, state: 'built', icon: '🦖' },
];

// woods: [x, z, trees, radius]
export const FORESTS = [[-1350, -950, 260, 380], [-650, -1250, 180, 300], [-300, -700, 120, 240], [400, -1300, 160, 300], [1700, -1100, 150, 300], [900, -2300, 160, 400], [-1500, -300, 120, 260], [1700, 1100, 90, 200], [2260, -170, 220, 230]];

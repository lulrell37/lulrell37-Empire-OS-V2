// Floor plans for the homes built by interior.js (local metres: x east, z south, y up; the plan's origin is the building's centre).
// Owner, 2026-12-17: "Give me a penthouse in the city" (Mr. Burrus), a mansion in Empire Hills (Dion's household), apartments in
// the city (DeAndre, Kiara and Amara). Rooms carry their floor material and wall paint; walls carry their openings.

// ---------------------------------------------------------------- Mr. Burrus's penthouse: the top two floors of a downtown tower
// Level 1 (main): private elevator foyer, great room (living + dining) with a glass wall on two sides, chef's kitchen, study
// (his computer), wine room, powder room, stair hall, media room, laundry. Level 2: the primary suite (bedroom, spa bath,
// walk-in closet), an upper hall round the stair, a lounge, and a roof terrace with a glass balustrade.
import {finishes} from './dress.js';
const PAINT={warm:'#ece6dc',greige:'#ddd6cb',deep:'#3b4049',ink:'#2a2d33',sage:'#c9cfc4',study:'#2f3a33',wine:'#3a2326',bath:'#efece6',stone:'#d9d2c6'};
export const PENTHOUSE={name:'penthouse',cell:.25,
  floors:[
    {y:0,h:3.4,
      rooms:[
        {id:'great',name:'Great room',x0:-15,z0:-11,x1:3,z1:1,floor:'herring',wall:PAINT.warm},
        {id:'kitchen',name:'Kitchen',x0:3,z0:-11,x1:15,z1:-1,floor:'calacatta',wall:PAINT.greige},
        {id:'study',name:'Study',x0:-15,z0:1,x1:-9,z1:11,floor:'walnut',wall:PAINT.study,trim:'#2a332d'},
        {id:'wine',name:'Wine room',x0:-9,z0:1,x1:-5,z1:6,floor:'blackmarble',wall:PAINT.wine,trim:'#2b1a1c',lamp:4,lampColor:0xffb070},
        {id:'powder',name:'Powder room',x0:-9,z0:6,x1:-5,z1:11,floor:'blackmarble',wall:PAINT.deep,lamp:4},
        {id:'foyer',name:'Foyer',x0:-5,z0:1,x1:3,z1:11,floor:'calacatta',wall:PAINT.stone},
        {id:'stairhall',name:'Stair hall',x0:3,z0:-1,x1:8,z1:11,floor:'herring',wall:PAINT.warm},
        {id:'media',name:'Media room',x0:8,z0:-1,x1:15,z1:5,floor:'carpet',wall:PAINT.ink,trim:'#24272c'},
        {id:'laundry',name:'Laundry',x0:8,z0:5,x1:15,z1:11,floor:'porcelain',wall:PAINT.sage},
      ],
      walls:[
        // the glass box (north, west, east) and the solid core wall on the south with the private elevator
        // glass only where the view is the point (owner 2026-12-17: "too many windows… put them in places that make sense"): the
        // great room's skyline wall is floor-to-ceiling glass; the kitchen's north wall is solid (the cabinets and tile sit on a wall,
        // with one window over the sink); the west and east walls are solid with real windows: two tall ones in the great room, one
        // in the study, one in the laundry; the media room has none (a screening room).
        {a:[-15,-11],b:[3,-11],glass:true},{a:[3,-11],b:[15,-11],open:[{at:1.75,w:1.3,kind:'window',sill:1.56,h:2.6}]},
        {a:[-15,-11],b:[-15,11],open:[{at:3.2,w:2.2,kind:'window',sill:.35,h:2.85},{at:8.6,w:2.2,kind:'window',sill:.35,h:2.85},{at:17,w:1.8,kind:'window',sill:.8,h:2.5}]},
        {a:[15,-11],b:[15,-1],open:[{at:6.6,w:2.2,kind:'window',sill:.45,h:2.85}]},{a:[15,-1],b:[15,5]},{a:[15,5],b:[15,11],open:[{at:3,w:1.4,kind:'window',sill:1.0,h:2.2}]},   // split per room so each takes its own paint
        {a:[-15,11],b:[15,11],t:.3,open:[{at:14,w:1.2,kind:'elevator'}]},
        // the great room's south wall: an arch to the foyer, a door to the study
        {a:[-15,1],b:[3,1],open:[{at:14,w:2.8,kind:'arch',h:2.85},{at:3,w:1.4,kind:'arch',h:2.75}]},
        // the kitchen / great room / halls line: a wide pass-through to the kitchen, arches to the stair hall
        {a:[3,-11],b:[3,11],open:[{at:6,w:6,kind:'pass',h:2.7},{at:11.6,w:1.4,kind:'arch',h:2.75},{at:17,w:1.6,kind:'arch',h:2.75}]},
        {a:[3,-1],b:[15,-1],open:[{at:2.5,w:2.2,kind:'arch',h:2.75},{at:8.5,w:1.6,kind:'arch',h:2.75}]},
        {a:[-5,1],b:[-5,11],open:[{at:2.5,w:1.3,kind:'arch',h:2.75},{at:7.5,w:.8,kind:'door',swing:-1}]},
        {a:[-9,6],b:[-5,6]},{a:[-9,1],b:[-9,11]},
        {a:[8,-1],b:[8,11],open:[{at:9,w:1.3,kind:'arch',h:2.75}]},{a:[8,5],b:[15,5]},
      ],
      stairs:[{x:5.5,z:9.7,dir:'n',w:1.1,to:1,steps:18,run:.28,rail:'r',tread:'floor:walnut'}]},
    {y:3.75,h:3.2,
      rooms:[
        {id:'bed',name:'Primary bedroom',x0:-15,z0:-11,x1:-1,z1:1,floor:'carpetw',wall:PAINT.greige},
        {id:'bath',name:'Primary bath',x0:-15,z0:1,x1:-6,z1:11,floor:'calacatta',wall:PAINT.bath},
        {id:'closet',name:'Walk-in closet',x0:-6,z0:1,x1:-1,z1:11,floor:'oak',wall:PAINT.warm,lamp:5},
        {id:'hallA',name:'Upper hall',x0:-1,z0:-1,x1:4.8,z1:11,floor:'herring',wall:PAINT.warm},
        {id:'hallB',name:'Upper hall',x0:6.2,z0:-1,x1:8,z1:11,floor:'herring',wall:PAINT.warm,lamp:false},
        {id:'hallC',name:'Upper hall',x0:4.8,z0:-1,x1:6.2,z1:4.6,floor:'herring',wall:PAINT.warm,lamp:false},
        {id:'hallD',name:'Upper hall',x0:4.8,z0:9.8,x1:6.2,z1:11,floor:'herring',wall:PAINT.warm,lamp:false},
        {id:'lounge',name:'Lounge',x0:8,z0:-1,x1:15,z1:11,floor:'oak',wall:PAINT.deep,trim:'#2e3238'},
        {id:'terrace',name:'Roof terrace',x0:-1,z0:-11,x1:15,z1:-1,floor:'travertine',ceil:false,lamp:false,crown:false},
      ],
      walls:[
        // upstairs: the bedroom's north wall stays glass (the skyline from the bed); the west wall is solid with a window for the
        // bedroom and one for the bath (frosted by height: sill 1.5); the lounge gets two tall windows instead of a glass wall
        {a:[-15,-11],b:[-1,-11],glass:true},
        {a:[-15,-11],b:[-15,11],open:[{at:5.5,w:2,kind:'window',sill:.6,h:2.6},{at:17,w:1.6,kind:'window',sill:1.5,h:2.6}]},
        {a:[15,-1],b:[15,11],open:[{at:3,w:2,kind:'window',sill:.45,h:2.75},{at:8.5,w:2,kind:'window',sill:.45,h:2.75}]},
        {a:[-15,11],b:[15,11],t:.3},
        // the terrace: a glass balustrade on its two open sides; glass walls with sliding doors to the bedroom and the hall
        {a:[-1,-11],b:[15,-11],rail:true},{a:[15,-11],b:[15,-1],rail:true},
        {a:[-1,-11],b:[-1,-1],glass:true,open:[{at:6,w:2.4}]},
        {a:[-1,-1],b:[15,-1],glass:true,open:[{at:4.5,w:2.4},{at:12.5,w:2.4}]},
        {a:[-1,-1],b:[-1,11],open:[{at:1.6,w:.9,kind:'door',swing:-1}]},
        {a:[-15,1],b:[-1,1],open:[{at:5,w:.9,kind:'door'},{at:11.5,w:.9,kind:'door'}]},
        {a:[-6,1],b:[-6,11]},
        {a:[8,-1],b:[8,11],open:[{at:5,w:1.6,kind:'arch',h:2.5}]},
        // the stair void's edge: glass balustrade on three sides (open where the flight arrives)
        {a:[4.8,4.6],b:[4.8,9.8],rail:true},{a:[6.2,4.6],b:[6.2,9.8],rail:true},{a:[4.8,9.8],b:[6.2,9.8],rail:true},
      ]},
  ],
  spawn:[-1,9.4,0],
  door:[-1,10.5,0,0,-.9],        // the elevator: tap to go down to the street
  pc:[-13.6,4.2,0,1.0,0],         // the study desk (the computer faces the room)
  bed:[-8,-9.6,1,0,2.4],bedBox:[2.5,2.7,1.0],   // the king bed (furnish.js): its middle, and where he stands at its foot
};

// His private garage at street level under the tower (owner, 2026-12-17: "the penthouse has a private garage for his cars at
// street level and an elevator up to the penthouse; working garages keep what's stored; a car parked in a garage is safe").
// The parking hall (polished epoxy, 3.6 m): four marked bays on the north wall, each with a wheel stop and an EV charger, a wash
// bay with a trench drain and a hose reel, the workshop along the south wall (bench run, tool chest, pegboard, tyre rack), two
// columns; the sectional door in the east wall opens onto the street (the tower's east face, world.js GARAGE). West, behind
// glass: the lobby (black marble, the EMPIRE letters) with his private elevator up to the penthouse and the door out to the
// pavement. Built off the map like Dion's house (main.js homes.garage); bay centres are GARAGE_BAYS (main.js / furnish.js).
export const PENT_GARAGE={name:'garage',cell:.25,
  floors:[{y:0,h:3.6,
    rooms:[
      {id:'hall',name:'Garage',x0:-10,z0:-8,x1:14,z1:8,floor:'epoxy',wall:'#a9adb3',trim:'#2c2f34',crown:false,lamp:12,lampColor:0xf2f6ff,lights:false},
      {id:'lobby',name:'Garage lobby',x0:-16,z0:-8,x1:-10,z1:2,floor:'blackmarble',wall:'#2a2d33',trim:'#1b1d21',lamp:9},
    ],
    walls:[
      {a:[-16,-8],b:[14,-8],t:.3},
      {a:[14,-8],b:[14,8],t:.3,open:[{at:8,w:3.2,kind:'pass',h:2.6}]},     // the sectional door (furnish.js puts it in)
      {a:[-10,8],b:[14,8],t:.3},
      {a:[-16,-8],b:[-16,2],t:.3,open:[{at:5,w:1.2,kind:'elevator'}]},    // his private elevator up to the penthouse
      {a:[-16,2],b:[-10,2],t:.3,open:[{at:3,w:1,kind:'door'}]},            // the lobby door out to the pavement
      {a:[-10,-8],b:[-10,2],glass:true,open:[{at:5,w:1.8}]},              // glass between the lobby and the hall
      {a:[-10,2],b:[-10,8],t:.3},
    ]}],
  spawn:[-14.6,-3,0],
  door:[-13,1.6,0,0,-.8],       // the pavement door: tap to go out
};
// the bays (local metres): the car's middle and its heading (nose to the north wall); the wash bay is the 5th
export const GARAGE_BAYS=[[-7.6,-4.9],[-4.4,-4.9],[-1.2,-4.9],[2.0,-4.9],[7.4,-4.9]];
export const GARAGE_ELEV=[-15.75,-3];
// his walls (2026-12-25): panels, timber in the media room, marble in the bathrooms. The furniture that fills the rooms: furnish.js.
{const M={style:'tile',mat:'calacatta',tile:1.8,y1:2.7,tint:'#cfcac2'};finishes(PENTHOUSE,{kinds:{media:'game',study:'library',great:'living',lounge:'living'},leave:['terrace','wine','kitchen'],
  own:{bath:M,powder:{style:'tile',mat:'blackmarble',tile:1.6,y1:2.7},closet:{style:'frames',fill:'#e2dbd0',rail:'#efe9df',step:1.4}}});}

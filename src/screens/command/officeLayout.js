// Desk layout data for THE OFFICE — pure data, no rendering. Kept separate from
// OfficeScene.js so "who sits where" can be adjusted without touching any
// three.js code.
//
// Coordinates are office-local units (floor plane X/Z, Y=0 is the floor).
// `facing` is a yaw in radians: 0 = facing toward +Z, the room's "front" —
// where the overview camera sits and where the entrance/elevator lives — so
// a desk-tap's face-to-face camera arrives already looking at the character
// head-on instead of walking around to their back. `scale` multiplies the
// desk + character size — `exec` marks A.R.A.'s own executive desk (officeExec.js).
import{PERSONA_LIST}from '../../personas/personas';

// Floor 1 — the main desk: everyone Mr. Burrus talks to day-to-day. A.R.A. sits
// front-and-centre with the biggest desk; the rest fan out behind her in two
// rows.
export const FLOOR1_IDS=['ara','jarvis','selene','stephanie','atlas','haven','rogue','aisha'];
// Floor 2 — everyone else (specialists, page ops, reports-to chains).
export const FLOOR2_IDS=PERSONA_LIST.map(p=>p.id).filter(id=>!FLOOR1_IDS.includes(id));

const HALF_PI=Math.PI/2;
function row(ids,z,xs){return ids.map((id,i)=>({id,x:xs[i],z,facing:0,scale:1}));}
// down a side wall: the person sits against the glass and looks into the room
function col(ids,x,zs,facing){return ids.map((id,i)=>({id,x,z:zs[i],facing,scale:1}));}

// The floor is the one in his photo: a glass-walled box on top of a tower, a back row of partitioned bays with a name
// sign over each (A.R.A.'s in the middle, the widest), desks down both side walls, a lounge in the middle, a coffee
// bar front-right and the elevator front-left.
function floor1Desks(){
  const desks=[{id:'ara',x:0,z:-7,facing:0,scale:1,exec:true}];
  desks.push(...row(['jarvis','selene','stephanie','atlas'],-7,[-9.75,-5.25,5.25,9.75]));
  desks.push(...col(['haven','rogue'],-10.8,[-3,0.5],HALF_PI));
  desks.push(...col(['aisha'],10.8,[-3],-HALF_PI));
  return desks;
}

function floor2Desks(){
  const desks=[];
  desks.push(...row(['scribe','hook','sage','wire','scout','nova'],-7,[-10,-6,-2,2,6,10]));
  desks.push(...col(['pulse','talon','abraham','batman'],-10.8,[-4,-1,2,4.4],HALF_PI));
  desks.push(...col(['andrew','pen','muse1','muse2','muse3'],10.8,[-4,-1.5,1,3.5,6],-HALF_PI));
  desks.push(...row(['forge','herald','woke'],-1.2,[-4,0,4]));
  desks.push(...row(['doom'],-4.2,[0]));
  return desks;
}

// { floor: 1|2 } -> [{id,x,z,facing,scale}]
const LAYOUT={1:floor1Desks(),2:floor2Desks()};
export function desksForFloor(floor){return LAYOUT[floor]||[];}
export function floorForPersona(id){return FLOOR1_IDS.includes(id)?1:2;}
export function deskFor(id){
  const floor=floorForPersona(id);
  const desk=desksForFloor(floor).find(d=>d.id===id);
  return desk?{...desk,floor}:null;
}

// Room bounds per floor, used to size the floor/walls and clamp the camera pan.
export const ROOM={halfW:12,frontZ:8,backZ:-9};

// Where the shared things stand (the same numbers drive the room, the props, the wandering and the elevator).
export const ZONES={
  lounge:{x:0,z:2.6},                    // sofa + coffee table + two armchairs on a rug
  bar:{x:7.4,z:3.6,w:5.6},               // the coffee station counter (floor 1), faces the front
  elevator:{x:-ROOM.halfW+0.9,z:5.9},    // doors on the left wall, front corner; it is a tap target
  board:{x:ROOM.halfW-0.12,z:-1.5,w:5.2,h:2.0,y:1.9}, // the progress board, on the right wall
  whiteboard:{x:-6.2,z:-0.4},
  windows:[{x:-4,z:ROOM.frontZ-0.6},{x:4,z:ROOM.frontZ-0.6}], // where people stand to look at the city
  breakSpots:[{id:'bar',x:6.2,z:2.0},{id:'lounge',x:-2.2,z:3.0},{id:'lounge2',x:2.2,z:3.0},{id:'whiteboard',x:-6.2,z:0.9},{id:'window1',x:-4,z:ROOM.frontZ-1.3},{id:'window2',x:4,z:ROOM.frontZ-1.3}],
};
export const ELEVATOR_STOP={x:-ROOM.halfW+2.6,z:5.9}; // where someone stands to call it / step out

// Castle Doom as a place he can be in (castleIn.js), built inside the great hall on its lot (castle.js cd_keep steps aside while he is in it).
import {buildLiveHome} from './dionHome.js';
import {castlePlan} from './castleIn.js';
import {CD} from './castle.js';
import {LATV_SHIFT as S} from './latvShift.js';
const X=(CD.hall[0]+CD.hall[2])/2+S.dx,Z=(CD.hall[1]+CD.hall[3])/2+S.dz;
export const KEEP_DOOR={at:[X,CD.hall[3]+S.dz+.2],go:[X,CD.hall[3]+S.dz+4.4],yaw:0,y:.9};
export function buildCastleHome(scene){return buildLiveHome(scene,castlePlan(),{lazy:true,ox:X,oz:Z,y0:KEEP_DOOR.y,exit:{x:KEEP_DOOR.go[0],z:KEEP_DOOR.go[1],yaw:0},yaw:Math.PI,area:'latveria',lid:[37.6,29.6],lids:2});}
// who answers when he strikes the knocker
export function knockLine(hour,known){const late=hour>=23||hour<6;return late?'The bolts draw back. A doombot looks down at you. “The hour is late, Mr. Burrus. Doom does not sleep. Enter.”'
  :known?'“Mr. Burrus. You are expected.” The doombot stands aside.':'A slot opens, two green lights in it. “State your name.” A pause. “Tarell Burrus. Doom permits it.”';}

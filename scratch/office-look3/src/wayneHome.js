// Wayne Manor as a place he can be in (wayneIn.js), built inside the house on its lot (wayneLot.js; the outside steps aside while he is in it).
import {buildLiveHome} from './dionHome.js';
import {waynePlan} from './wayneIn.js';
import {WM,WAYNE_DOOR} from './wayneLot.js';
export function buildWayneHome(scene){return buildLiveHome(scene,waynePlan(),{lazy:true,ox:WM.x,oz:WM.z,y0:WM.floor,exit:{x:WAYNE_DOOR.go[0],z:WAYNE_DOOR.go[1],yaw:0},yaw:Math.PI,area:'gotham',lid:[47.6,28.4],lids:2});}

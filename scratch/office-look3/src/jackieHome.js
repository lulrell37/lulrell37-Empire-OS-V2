// Jackie's hillside house as a place he can be in (jackieIn.js), built inside the real one on its slope: he comes in from the road on the middle floor, the floor
// under it opens on the pool. Outside only the model shows (fronts.js jackie_house); the two decks stay for the floors that walk out onto them.
import {buildLiveHome} from './dionHome.js';
import {jackiePlan} from './jackieIn.js';
import {JACKIE as J,JACKIE_DOOR as D} from './hillsLayout.js';
export function buildJackieHome(scene){return buildLiveHome(scene,jackiePlan(),{lazy:true,ox:J.x,oz:J.z,y0:J.T+J.levels[0],exit:{x:D.go[0],z:D.go[1],yaw:J.yaw},yaw:J.yaw+Math.PI,lid:[13.2,26],lids:2});}

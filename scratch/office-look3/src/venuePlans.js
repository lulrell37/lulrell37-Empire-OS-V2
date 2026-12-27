// The public buildings he can walk into (venues.js): one plan each.
import {precinctPlan} from './precinct.js';
import {hospitalPlan} from './hospital.js';
import {elementaryPlan,highPlan} from './schools.js';
import {airportPlan} from './airportIn.js';import {mallPlan} from './mallIn.js';
import {clubPlan} from './clubIn.js';import {boathousePlan} from './boathouseIn.js';import {flamingoPlan} from './decoIn.js';import {fortHqPlan,fortBarracksPlan,fortMessPlan,fortArmouryPlan} from './fortIn.js';
import {karaokePlan} from './karaokeIn.js';import {museumPlan} from './museumIn.js';import {spaPlan} from './spaIn.js';import {anchorPlan,dockhallPlan,worksPlan,warePlan} from './portIn.js';
import {crownPlan,labelPlan} from './nightIn.js';import {glowPlan} from './glowIn.js';import {motorcarsPlan,westgatecarsPlan} from './showroomIn.js';import {armsPlan} from './armoryIn.js';
import {libraryPlan,sciencePlan,foundersPlan,hallPlan} from './universityIn.js';
// The shared kitchens and dining tables are made for a 3 m room; a public building's is higher or lower: the pendants get their cords
// up to its real ceiling, and the wall cupboards stay under it.
const fit=f=>(...a)=>{const p=f(...a);for(const F of p.floors){for(const it of F.items){if(it.key==='xPend'&&F.h>it.y+1.05)(F.rods||(F.rods=[])).push({x:it.x,z:it.z,y0:it.y+.97,y1:F.h,cord:true});if(/^mkUp/.test(it.key)&&F.h<3.4)it.y-=.08;}}
  // what hangs up in the top half of a double-height hall belongs to the storey above, so it comes and goes with that storey's walls and ceiling
  p.floors.forEach((F,i)=>{const U=p.floors[i+1];if(!U)return;const d=U.y-F.y,up=q=>q.y>F.h,rod=q=>q.y1>F.h+.1;
    for(const it of F.items.filter(up))U.items.push({...it,y:it.y-d});F.items=F.items.filter(q=>!up(q));
    for(const q of (F.rods||[]).filter(rod))(U.rods||(U.rods=[])).push({...q,y0:q.y0-d,y1:q.y1-d});if(F.rods)F.rods=F.rods.filter(q=>!rod(q));});
  return p;};
const PLANS={karaoke:karaokePlan,museum:museumPlan,spa:spaPlan,arms:armsPlan,motorcars:motorcarsPlan,westgatecars:westgatecarsPlan,police:precinctPlan,hospital:hospitalPlan,elementary:elementaryPlan,high:highPlan,airport:airportPlan,mall:mallPlan,library:libraryPlan,science:sciencePlan,founders:foundersPlan,hallA:hallPlan,hallB:hallPlan,club:clubPlan,boathouse:boathousePlan,flamingo:flamingoPlan,forthq:fortHqPlan,fortbarracks:fortBarracksPlan,fortmess:fortMessPlan,fortarmoury:fortArmouryPlan,anchor:anchorPlan,dockhall:dockhallPlan,works:worksPlan,ware7:warePlan,crown:crownPlan,glow:glowPlan,label:labelPlan};
export const VENUE_PLANS=Object.fromEntries(Object.entries(PLANS).map(([k,f])=>[k,fit(f)]));

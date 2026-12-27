// the cars of each part of town (src/carPlaces.js): real numbers from the fleet as it is now
import {VEH_GLB} from './src/vehicleCatalog.js';import {MIX,TAGS,KIND,tagsOf,carMix} from './src/carPlaces.js';import {AREAS} from './src/areas.js';
let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x);};
const all=Object.entries(VEH_GLB).map(([id,g])=>({id,family:g.family||id}));
ok('every area named is a real area',Object.keys(MIX).every(a=>AREAS[a]),Object.keys(MIX).filter(a=>!AREAS[a]).join());
const share=(area,tag)=>{let a=0,b=0;for(const t of all){const w=carMix(area,t);b+=w;if(tagsOf(t).includes(tag))a+=w;}return a/b;};
for(const [area,tag,other] of [['empirewood','lux','eastside'],['eastside','school','empirewood'],['port','work','empirewood'],['suburbs','van','eastside'],['beach','open','port'],['airport','taxi','empirewood'],['port','truck','city']])
  if(!all.some(t=>tagsOf(t).includes(tag)))console.log('--   no '+tag+' has its model yet');else ok(`${tag} are commoner in ${area} than in ${other}`,share(area,tag)>1.8*share(other,tag),`${(share(area,tag)*100).toFixed(0)}% against ${(share(other,tag)*100).toFixed(0)}%`);
ok('no area is left without cars',Object.keys(MIX).every(a=>all.filter(t=>carMix(a,t)>.05).length>30));
ok('no weight is negative or not a number',Object.keys(MIX).every(a=>all.every(t=>carMix(a,t)>=0)));
const ids=Object.keys(VEH_GLB).filter(k=>k.startsWith('r_'));ok('every real car has its kinds',ids.every(k=>tagsOf({id:k,family:VEH_GLB[k].family}).length),ids.filter(k=>!tagsOf({id:k,family:VEH_GLB[k].family}).length).join());
console.log(bad?`${bad} failed`:'all passed');process.exit(bad?1:0);

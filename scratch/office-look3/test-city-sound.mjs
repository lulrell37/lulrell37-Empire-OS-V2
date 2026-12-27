// node test-city-sound.mjs : what the world sounds like where he stands (citySound.js hear, stepKind), by place, hour and weather
import {hear,PLACES,stepKind} from './src/citySound.js';import {AREAS} from './src/areas.js';
let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};
const B={area:'city',hour:14,night:0,rain:0,snow:0,wind:6,cars:[],folk:0,sea:null,inside:false,below:false,month:5,high:2},H=o=>hear({...B,...o});
ok(Object.keys(AREAS).every(a=>PLACES[a]),'every area has its own sound'+Object.keys(AREAS).filter(a=>!PLACES[a]).map(a=>' '+a));
for(const a of Object.keys(PLACES))for(let h=0;h<24;h+=1.5)for(const m of [0,6])for(const r of [0,1]){const L=H({area:a,hour:h,month:m,rain:r,wind:40,folk:60,cars:[[1,30],[2,30],[3,30]],high:h*9});for(const k in L)if(!(L[k]>=0&&L[k]<=1))ok(false,`${a} ${h} ${k} ${L[k]}`);}
ok(H({}).hum>H({area:'empirewood'}).hum*5,'downtown hums, the hills hardly');ok(H({}).hum>H({hour:3}).hum*1.5,'the city is quieter at three in the morning');
ok(H({area:'suburbs',hour:6.6}).birds>H({area:'suburbs',hour:14}).birds&&H({area:'suburbs',hour:23}).birds===0,'birds at dawn most, none at night');
ok(H({area:'suburbs',hour:22}).bugs>.5&&H({area:'suburbs',hour:1}).bugs>.5&&H({area:'suburbs',hour:14}).bugs===0&&H({area:'suburbs',hour:22,month:0}).bugs===0,'crickets on a summer night, not by day, not in January');
ok(H({cars:[[5,14]]}).pass>.6&&H({cars:[[5,0]]}).pass===0&&H({cars:[[60,14]]}).pass===0,'a car going by is heard, a parked one is not');ok(H({area:'beach',sea:5}).sea>H({area:'beach',sea:100}).sea,'the sea is louder at its edge');
{const o=H({rain:1}),i=H({rain:1,inside:true});ok(o.rain>i.rain&&i.rain>.2&&i.hum<o.hum*.3&&i.folk===0,'indoors: rain on the roof, the street far away');}ok(Object.values(H({below:true,rain:1})).slice(0,-1).every(v=>!v),'nothing of it under the ground');
ok(H({snow:1}).hum<H({}).hum*.7,'snow hushes the street');ok(H({high:90}).wind>H({}).wind&&H({high:90,folk:40}).folk<H({folk:40}).folk*.3,'up high: wind, not voices');
ok(stepKind('stone',0,0)==='stone'&&stepKind('stone',0,1)==='wet'&&stepKind('grass',.6,0)==='snow'&&stepKind('indoor',1,1)==='indoor'&&stepKind('sand',0,1)==='sand','his feet know what they are on');
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);

// The cars for sale: numbers only (no three.js), so the life sim and the tests can read it. speed is metres a second, like sim.js CARS.
// lot = which dealership sells it: 'exotic' (Corsario of Empire City, downtown) or 'motors' (Westgate Motors, by the mall)
export const PAINTS={
  bright:[['Yellow','#e8b500'],['Racing red','#b3121a'],['Deep blue','#123a78'],['Lime','#7fae1c'],['Orange','#d8511b'],['Pearl white','#e9e8e3'],['Gloss black','#0b0c0f'],['Silver','#9aa0a6'],['Purple','#43216b']],
  classic:[['Midnight blue','#0d2f63'],['Cherry','#7d0f18'],['Rose','#e77f9d'],['Mint','#8fc3ae'],['Cream','#e7ddc0'],['Sky','#8db7cf'],['Jet black','#0c0d10'],['Gold','#a88a4a']],
  sober:[['Black','#101113'],['White','#e6e7e6'],['Graphite','#4a4e53'],['Silver','#8d9296'],['Navy','#1a2c4a'],['Forest','#2f3a2e'],['Burgundy','#4e1218'],['Bronze','#6d5842']]};
const c=(name,maker,kind,price,speed,paints,color,lot)=>({name:`${maker} ${name}`,maker,kind,price,speed,paints,color,lot,hero:true});
export const HERO_CARS={
  h_zenith:c('Zenith','Corsario','Twin-turbo hypercar',1450000,52,'bright','#1b3b5f','exotic'),
  h_tempesta:c('Tempesta','Corsario','Mid-engined supercar',385000,48,'bright','#e8b500','exotic'),
  h_serrano:c('Serrano GT','Corsario','Front-engined grand tourer',298000,45,'bright','#5d0f18','exotic'),
  h_sovereign:c('Regalia','Regent','Ultra-luxury saloon',420000,38,'sober','#16181d','exotic'),
  h_bastion:c('Bastion','Regent','Luxury off-roader',186000,33,'sober','#2f3a2e','exotic'),
  h_eldora:c('Eldora','Regent','1959 finned convertible',142000,30,'classic','#e77f9d','exotic'),
  h_marauder:c('Ravager 427','Brawn','Late-sixties muscle',118000,37,'classic','#0d2f63','exotic'),
  h_kaiser:c('Kastell RS','Halden','Sport saloon',104000,42,'sober','#8d9296','motors'),
  h_vandal:c('Vandal SC','Brawn','Modern muscle',82000,43,'bright','#d8451b','motors'),
  h_ion:c('Iona','Volta','Electric crossover',68000,41,'sober','#dfe3e6','motors'),
  h_summit:c('Pinnacle','Stonecrest','Tall luxury SUV',99000,32,'sober','#101113','motors'),
  h_crawler:c('Homestead Trail','Stonecrest','Lifted trail truck, forty-inch tyres',78000,27,'bright','#c4531a','motors'),
  h_homestead:c('Homestead','Stonecrest','Wide off-road pickup',56000,30,'sober','#7c1416','motors'),
  h_pepper:c('Pepper R','Kitsune','Hot hatch',34000,36,'bright','#c81a22','motors'),
  h_hachi:c('Hachi Coupe','Kitsune','Eighties drift coupe',29000,34,'classic','#eceae2','motors'),
  h_civitas:c('Civitas','Kitsune','Family saloon',24000,30,'sober','#2c4c6e','motors'),
  // real cars, our own names (owner, 2026-12-27: "Real cars only. change name and few things like gta does"; tools/vehicles/real_specs.py)
  h_vento:c('Ventara','Corsario','Ten-cylinder coupe',212000,46,'bright','#e9e8e3','exotic'),
  h_rosso:c('Rosso 12','Corsario','Eighties twelve-cylinder',265000,43,'bright','#b3121a','exotic'),
  h_neun:c('Neun T','Halden','Seventies wide-arch turbo',168000,41,'classic','#0c0d10','exotic'),
  h_mako:c('Thresher','Brawn','American sports car',72000,44,'bright','#b3121a','motors'),
  h_raijin:c('Raijin','Kitsune','Nineties twin-turbo legend',98000,43,'bright','#43216b','motors'),
  h_k3evo:c('KR Evo','Halden','Eighties homologation coupe',76000,37,'bright','#b3121a','motors'),
  h_ronin:c('Ronin GT-X','Kitsune','Seventies fastback',134000,34,'classic','#e7ddc0','exotic'),
  h_fiamma:c('Fiamma','Corsario','Hybrid flagship',1180000,51,'bright','#b3121a','exotic'),
  h_seraph:c('Empyrean','Halden','1955 upswept-door coupe',1240000,38,'classic','#b9bdc2','exotic'),
  h_skyliner:c('Nightliner','Halcyon','1953 open cruiser',96000,28,'classic','#7fb7c4','exotic'),
  h_sixtythree:c('Eldora 63','Brawn','1963 lowrider on wires',68000,29,'classic','#7d0f18','exotic'),
  h_nomad:c('Packrat','Stonecrest','Trail four-by-four',52000,30,'sober','#2f3a2e','motors'),
  h_granite:c('Basalt','Halden','Sloping-roof SUV',88000,37,'sober','#e6e6e4','motors'),
  h_aurel:c('Aurel','Halden','Executive fastback',74000,40,'sober','#20242b','motors'),
  h_k3s:c('KR S','Halden','Nineties sport coupe',36000,38,'bright','#123a78','motors'),
  h_consul:c('Magnate','Regent','Long, low nineties saloon',14000,34,'sober','#1f3a2c','motors'),
  h_metro:c('Midtowner','Brawn','Full-size saloon',9500,31,'sober','#1a2c4a','motors'),
  h_altis:c('Altessa','Kitsune','Everyday saloon',13500,30,'sober','#7c8288','motors'),
  h_pico:c('Pico','Kitsune','Nineties hot hatch',12000,33,'bright','#e9e8e3','motors'),
  h_vireo:c('Vireo','Kitsune','Nineties runabout, high miles',2400,26,'sober','#9aa0a6','motors'),
  h_mainstay:c('Mainstay','Brawn','Eighties saloon, one owner',3200,26,'classic','#8fc3ae','motors'),
  h_courier:c('Parcelo','Kitsune','Small van',19000,27,'sober','#e6e7e6','motors'),
  h_hauler:c('Hauler','Stonecrest','High-roof van',38000,27,'sober','#e6e7e6','motors'),
  h_mirage:c('Shimmer','Kitsune','Open two-seater',18000,32,'bright','#123a78','motors'),
  h_senator:c('Chancellor E','Halden','Executive saloon',58000,38,'sober','#101113','motors'),
  h_brougham:c('Eldora Brougham','Regent','Eighties full-size saloon',31000,28,'sober','#4e1218','motors'),
  h_montclair:c('Monterro SS','Brawn','Eighties personal coupe',27000,33,'classic','#0c0d10','motors'),
  h_homestead66:c('Homestead 66','Stonecrest','Sixties step-side pickup',44000,27,'classic','#8fc3ae','motors'),
};
// Real motorbikes, a scooter and a quad, our own names (tools/vehicles/bike_fit.py). seat [y, z], grip and foot [x, y, z] from its middle on the ground, nose +z:
// where he sits, holds and puts his boots (bikeRide.js)
const m=(name,maker,kind,price,speed,color,bike,seat,grip,foot,paints='bright')=>({...c(name,maker,kind,price,speed,paints,color,'motors'),bike:{kind:bike,seat,grip,foot}});
export const BIKE_CARS={
  h_strada:m('Strada 9','Corsa Reale','Italian sport bike',16800,62,'#a3121a','sport',[.78,-.30],[.32,.87,.31],[.20,.35,-.32]),
  h_moto:m('MX 250','Kitsune','Motocross bike',7900,36,'#c2182b','dirt',[.94,-.17],[.35,1.17,.25],[.20,.40,-.10]),
  h_quad:m('Dune 700','Kitsune','Sport quad',8600,32,'#1f3f7a','quad',[.75,-.26],[.30,1.05,.27],[.27,.33,-.02]),
  h_piccola:m('Piccola 150','Corsa Reale','Sixties scooter',5400,25,'#7fc0b2','scooter',[.83,-.17],[.33,1.00,.23],[.12,.37,.17],'classic'),
  h_nero:m('Nero S','Corsa Reale','Power cruiser',22400,60,'#0f1013','cruiser',[.62,-.34],[.42,1.07,.22],[.24,.33,-.00]),
  h_highway:m('Highway King','Ironhead','Big American tourer',24500,50,'#101114','tourer',[.75,-.23],[.40,1.08,.30],[.28,.30,.25],'classic'),
  h_fortytwo:m('Forty-Two','Ironhead','Wartime V-twin',19500,30,'#4a4f34','cruiser',[.79,-.10],[.27,1.01,.30],[.24,.27,.20],'classic'),
  h_tundra:m('Taiga 500','Kitsune','Seventies trail bike',6200,38,'#d9d6c8','dirt',[.86,-.25],[.36,1.16,.20],[.20,.35,-.12],'classic'),
  h_ace:m('Ace 750','Halden','Cafe racer',11200,50,'#2e4636','cafe',[.76,-.32],[.30,.87,.40],[.22,.36,-.30],'classic'),
};
Object.assign(HERO_CARS,BIKE_CARS);
export const BIKES=Object.fromEntries(Object.entries(BIKE_CARS).map(([id,d])=>[id.slice(2),d.bike]));
export const bikeOf=id=>BIKES[String(id||'').replace(/^[rhp]_/,'')]||null;
// what works for a living: never sold, only taken (theftPlay.js)
export const WORK_CARS={r_cab:c('Midtowner Cab','Brawn','City cab',9000,30,'sober','#f0b429',null),r_patrol:c('Midtowner Patrol','Brawn','Patrol car',21000,38,'sober','#0c0d10',null),r_medic:c('Hauler Medic','Stonecrest','Ambulance',52000,29,'sober','#f4f4f2',null),
  r_boxer:c('Hauler Box','Stonecrest','Box truck',34000,25,'sober','#e9e9e6',null),r_stretch:c('Eldora Stretch','Regent','Stretch limousine',46000,27,'sober','#0c0d10',null)};
export const paintsOf=id=>{const d=HERO_CARS[id];return d?PAINTS[d.paints]:[];};
export const okPaint=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);

// The cars for sale: numbers only (no three.js), so the life sim and the tests can read it. speed is metres a second, like sim.js CARS.
// lot = which dealership sells it: 'exotic' (Corsario of Empire City, downtown) or 'motors' (Westgate Motors, by the mall)
export const PAINTS={
  bright:[['Yellow','#e8b500'],['Racing red','#b3121a'],['Deep blue','#123a78'],['Lime','#7fae1c'],['Orange','#d8511b'],['Pearl white','#e9e8e3'],['Gloss black','#0b0c0f'],['Silver','#9aa0a6'],['Purple','#43216b']],
  classic:[['Midnight blue','#0d2f63'],['Cherry','#7d0f18'],['Rose','#e77f9d'],['Mint','#8fc3ae'],['Cream','#e7ddc0'],['Sky','#8db7cf'],['Jet black','#0c0d10'],['Gold','#a88a4a']],
  sober:[['Black','#101113'],['White','#e6e7e6'],['Graphite','#4a4e53'],['Silver','#8d9296'],['Navy','#1a2c4a'],['Forest','#2f3a2e'],['Burgundy','#4e1218'],['Bronze','#6d5842']]};
const c=(name,maker,kind,price,speed,paints,color,lot)=>({name:`${maker} ${name}`,maker,kind,price,speed,paints,color,lot,hero:true});
export const HERO_CARS={
  h_zenith:c('Zenith','Corsario','Hybrid hypercar',1450000,52,'bright','#1b3b5f','exotic'),
  h_tempesta:c('Tempesta','Corsario','Mid-engined supercar',385000,48,'bright','#e8b500','exotic'),
  h_serrano:c('Serrano GT','Corsario','Front-engined grand tourer',298000,45,'bright','#5d0f18','exotic'),
  h_sovereign:c('Sovereign','Regent','Ultra-luxury saloon',420000,38,'sober','#16181d','exotic'),
  h_bastion:c('Bastion','Ridgeline','Luxury off-roader',186000,33,'sober','#2f3a2e','exotic'),
  h_eldora:c('Eldora','Regent','1959 finned convertible',142000,30,'classic','#e77f9d','exotic'),
  h_marauder:c('Marauder 427','Brawn','Late-sixties muscle',118000,37,'classic','#0d2f63','exotic'),
  h_kaiser:c('Kaiser RS','Halden','Sport saloon',104000,42,'sober','#8d9296','motors'),
  h_vandal:c('Vandal SC','Brawn','Modern muscle',82000,43,'bright','#d8451b','motors'),
  h_ion:c('Ion','Volta','Electric fastback',68000,41,'sober','#dfe3e6','motors'),
  h_summit:c('Summit','Ridgeline','Seven-seat SUV',79000,32,'sober','#101113','motors'),
  h_homestead:c('Homestead','Ridgeline','Full-size pickup',56000,30,'sober','#7c1416','motors'),
  h_pepper:c('Pepper R','Kitsune','Hot hatch',34000,36,'bright','#c81a22','motors'),
  h_hachi:c('Hachi 86','Kitsune','Eighties drift coupe',29000,34,'classic','#eceae2','motors'),
  h_civitas:c('Civitas','Kitsune','Family saloon',24000,30,'sober','#2c4c6e','motors'),
  // real cars, our own names (owner, 2026-12-27: "Real cars only. change name and few things like gta does"; tools/vehicles/real_specs.py)
  h_vento:c('Vento','Corsario','Ten-cylinder coupe',212000,46,'bright','#e9e8e3','exotic'),
  h_rosso:c('Rosso 12','Corsario','Eighties twelve-cylinder',265000,43,'bright','#b3121a','exotic'),
  h_neun:c('Neun T','Halden','Seventies wide-arch turbo',168000,41,'classic','#0c0d10','exotic'),
  h_mako:c('Mako','Brawn','American sports car',72000,44,'bright','#b3121a','motors'),
  h_raijin:c('Raijin','Kitsune','Nineties twin-turbo legend',98000,43,'bright','#43216b','motors'),
  h_k3evo:c('K3 Evo','Halden','Eighties homologation coupe',76000,37,'bright','#b3121a','motors'),
  h_ronin:c('Ronin GT-X','Kitsune','Seventies fastback',134000,34,'classic','#e7ddc0','exotic'),
  h_mirage:c('Mirage','Kitsune','Open two-seater',18000,32,'bright','#123a78','motors'),
  h_senator:c('Senator E','Halden','Executive saloon',58000,38,'sober','#101113','motors'),
  h_brougham:c('Eldora Brougham','Regent','Eighties full-size saloon',31000,28,'sober','#4e1218','motors'),
  h_montclair:c('Montclair SS','Brawn','Eighties personal coupe',27000,33,'classic','#0c0d10','motors'),
  h_homestead66:c('Homestead 66','Ridgeline','Sixties step-side pickup',44000,27,'classic','#8fc3ae','motors'),
};
export const paintsOf=id=>{const d=HERO_CARS[id];return d?PAINTS[d.paints]:[];};
export const okPaint=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);

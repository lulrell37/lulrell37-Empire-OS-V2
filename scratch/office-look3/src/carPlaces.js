// Which cars live where (owner, 2026-12-27, the car plan: exotics and luxury SUVs in the Hills; older saloons, beaters and nice old-school
// in Eastside; taxis, business and sports cars downtown; family cars in the suburbs; trucks and vans at the port; open cars at the beach).
// Numbers only. A car is one or more kinds (TAGS by id, else KIND by its family); an area says how much more or less often each kind is seen.
export const KIND={compact:['family','old'],midsize:['family'],fullsize:['family','service'],luxury:['lux'],coupe:['sport'],hatch:['family'],wagon:['family'],sports:['sport'],muscle:['school','sport'],
  convertible:['open'],cruiser:['school'],lowrider:['school'],crossover:['family','suv'],suv:['suv'],pickup:['truck'],minivan:['van','family'],cargovan:['work'],limo:['lux'],ambulance:['service'],boxtruck:['work'],
  stepvan:['work'],taxi:['taxi'],police:['police'],motorbike:['bike']};
export const TAGS={
  r_testa:['exotic'],r_tempesta:['exotic'],r_gallardo:['exotic'],r_sovereign:['lux'],r_summit:['suv','rich'],r_eclass:['lux'],r_kaiser:['sport'],r_turbo930:['exotic','sport'],r_vette:['sport'],r_vandal:['sport'],
  r_marauder:['school'],r_monte:['school'],r_fleetwood:['school'],r_malibu:['old'],r_esteem:['old'],r_civic98:['old','tuner'],r_impala:['family'],r_cts:['family','lux'],r_civitas:['family'],r_pepper:['family','tuner'],
  r_miata:['open'],r_skyline:['tuner'],r_hachi:['tuner','old'],r_kenmeri:['tuner'],r_coupe30:['tuner','old'],r_coupe36:['tuner','old'],r_c10:['truck','school']};
const CITY={taxi:2.4,lux:1.6,sport:1.4,exotic:.5,family:1,old:.4,school:.3,truck:.6,tuner:.6,open:.5,suv:1};
export const MIX={
  city:CITY,midtown:{...CITY,service:3,exotic:.25,sport:.8},airport:{...CITY,taxi:3.5,exotic:.2,sport:.6},
  empirewood:{exotic:5,rich:5,lux:5,suv:1.5,sport:2.2,open:1.2,family:.12,old:0,school:.25,truck:.1,tuner:.15,work:.25,taxi:.1,van:.1,bike:.5},
  lakeside:{rich:3,lux:3,suv:2,sport:1.2,exotic:1,open:1,family:.6,old:.05,school:.2,truck:.8,tuner:.2,work:.4,taxi:.15},
  suburbs:{family:1.6,suv:1.6,van:2.4,truck:1.5,lux:.4,sport:.35,exotic:.03,old:.3,school:.25,tuner:.3,work:.6,taxi:.25,open:.4},
  eastside:{old:4,school:4,family:.8,tuner:1.6,truck:.9,suv:.6,lux:.12,rich:.2,sport:.3,exotic:0,work:.8,taxi:.6,open:.15},
  westgate:{family:1.5,suv:1.4,van:1.6,truck:1,old:.6,school:.3,lux:.5,exotic:.1,tuner:.8},
  university:{old:1.8,tuner:1.8,family:1.2,open:.8,lux:.25,exotic:.05,school:.3,truck:.5,work:.5,bike:1.6},
  port:{work:5,truck:4,old:1.4,family:.5,school:.6,lux:.08,exotic:0,sport:.15,open:.05,taxi:.1,tuner:.5},
  fort:{truck:3,suv:2,work:1.6,family:1,sport:.7,old:.5,lux:.2,exotic:0,taxi:.05},
  beach:{open:6,exotic:1.6,sport:1.8,school:1.6,truck:1,suv:1.1,family:.7,lux:.8,old:.5,work:.4,bike:2},
  gothcity:{old:1.6,family:1,taxi:2,lux:.8,exotic:.05,open:0,school:.9,tuner:.6,work:1.4},
  gotham:{lux:4,rich:3,exotic:1.5,family:.4,old:.1,open:.2},chapel:{family:1.6,old:1,truck:1.4,exotic:.02,lux:.4}};
export const tagsOf=t=>TAGS[t.id]||KIND[t.family]||[];
// how much more often this car is seen in this area: the kinds' numbers multiplied (1 = no opinion)
export function carMix(area,t){const m=MIX[area];if(!m)return 1;let k=1;for(const g of tagsOf(t))if(m[g]!=null)k*=m[g];return k;}

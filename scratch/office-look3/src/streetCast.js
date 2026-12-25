// Who the people of the street are (owner, 2026-12-25: "the most realism"): one face in one tinted skin used to be everybody. Seventeen
// people of their own now (tools/characters/street_cast.py). One choice for the far copy and the close one, so nobody changes coat as he
// walks up to them: their own sex, about their own age, dressed for what they do.
const h=(i,k)=>{let x=Math.imul(i+1,2654435761)^Math.imul(k+7,1597334677);x=Math.imul(x^x>>>15,2246822519);x=Math.imul(x^x>>>13,3266489917);return (x^x>>>16)>>>0;};
// f: a woman, age, skin: said of them in his contacts; job: who wears it; top / low: garments that take a colour of their own
export const STREET={
  st_marcus:{age:30,skin:'#6b4429'},st_otis:{age:55,skin:'#6b4429',job:/builder/},st_ray:{age:38,skin:'#f1c8a0'},st_kenji:{age:24,skin:'#d9a273',job:/student|jogger|tourist/},
  st_luis:{age:45,skin:'#b57a52'},st_walter:{age:72,skin:'#f1c8a0',top:'clothes_toigo_fisherman_sweater',low:'clothes_toigo_wool_pants'},
  st_darnell:{age:21,skin:'#6b4429',top:'clothes_namuhekam_male_polo_shirt',low:'clothes_toigo_wool_pants',job:/student|jogger/},
  st_james:{age:48,skin:'#6b4429',job:/office/},st_arjun:{age:33,skin:'#8a5a3a',job:/office/},
  st_naomi:{f:1,age:28,skin:'#6b4429',top:'clothes_toigo_basic_tucked_t-shirt',low:'clothes_toigo_wool_pants'},st_mei:{f:1,age:34,skin:'#d9a273',top:'clothes_toigo_fisherman_sweater',low:'clothes_toigo_wool_pants'},
  st_claire:{f:1,age:44,skin:'#f1c8a0',job:/office/},st_gloria:{f:1,age:67,skin:'#6b4429'},st_hannah:{f:1,age:25,skin:'#f1c8a0',job:/jogger/},
  st_imani:{f:1,age:36,skin:'#8a5a3a',top:'clothes_toigo_shift_dress'},st_rosa:{f:1,age:53,skin:'#d9a273',job:/office/},
  st_cruz:{age:34,skin:'#b57a52',cop:1,top:'clothes_namuhekam_male_polo_shirt',low:'clothes_toigo_wool_pants'}};
export const STREET_IDS=Object.keys(STREET),COP='st_cruz',CREW='st_darnell',SUITS=new Set(['st_james','st_arjun','st_rosa','st_gloria']);
const ONLY=new Set(['st_james','st_arjun','st_otis']);   // a suit is for the office, overalls for the site
const TOP=['#26364d','#7a2a31','#355241','#cfc8ba','#4a4d52','#a87b34','#33587f','#ddd8cd','#23252b','#6b4256','#7f8a94','#8a4f33'],LOW=['#22252d','#2e384a','#4a3c2e','#3c3d40','#26364e','#64645a','#85775e'];
export function streetBody(p,id){if(p.police)return COP;if(p.crew)return CREW;const f=id.gender==='female',fits=k=>STREET[k].job&&STREET[k].job.test(id.job);
  const L=STREET_IDS.filter(k=>!STREET[k].cop&&!!STREET[k].f===f&&(!ONLY.has(k)||fits(k))),cost=k=>Math.abs(STREET[k].age-id.age)-(fits(k)?14:0);
  L.sort((a,b)=>cost(a)-cost(b));return L[h(p.i,1)%Math.min(3,L.length)];}
export const streetTop=p=>p.tac?'#14171b':p.police?'#222c42':p.crew?p.shirt:TOP[h(p.i,2)%TOP.length],streetLow=p=>p.police?'#181c28':LOW[h(p.i,3)%LOW.length];

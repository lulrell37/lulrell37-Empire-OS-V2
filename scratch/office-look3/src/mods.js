// What a mod shop can do to a car, in plain numbers (no three.js: test-mods.mjs). Kept on the car itself in the save (sim.js cars: `mods`), so it goes with the car.
export const FINISH={gloss:['Gloss',0],pearl:['Pearl',.012],matte:['Matte',.014],satin:['Satin',.012],metal:['Metallic',.01],chrome:['Mirror chrome',.05]};
export const COLORS=[['Jet black','#0b0c0e'],['Gunmetal','#3a3f45'],['Silver','#aeb4b9'],['Arctic white','#eef0f0'],['Racing red','#b01218'],['Wine','#4f0d18'],['Sunset orange','#e0561b'],['Marigold','#eab308'],['Lime','#7cc51d'],['British green','#103a24'],['Teal','#0e7f83'],['Sky','#5fb2e6'],['Royal blue','#1440b8'],['Midnight','#101a3c'],['Purple','#5a219c'],['Hot pink','#ea3d92'],['Sand','#b9a27c'],['Bronze','#7a4c24']];
export const RIMS=[['Factory',null],['Black','#0c0d0f'],['Silver','#c3c7ca'],['Gold','#c08f35'],['Bronze','#80522a'],['White','#e9ebec'],['Red','#a51217'],['Blue','#1b49b0']];
export const GLOW=[['None',null],['Ice blue','#3cc8ff'],['Purple','#9b3cff'],['Pink','#ff3cae'],['Red','#ff2a22'],['Green','#35ff74'],['Amber','#ffa22a'],['White','#e6f0ff']];
export const TINT=['Factory','Light smoke','Dark smoke','Limo'],HORN=[['Factory',.92],['Compact',1.35],['Truck',.55],['Deep twin',.7],['Old timer',1.12]];
export const UP={engine:{icon:'⚙️',name:'Engine',steps:['Stock','Street tune','Sport tune','Race tune','Built motor'],of:[0,.03,.05,.08,.12],min:400,say:'faster and quicker off the line'},turbo:{icon:'🌀',name:'Turbo',steps:['None','Turbo kit'],of:[0,.09],min:1200,say:'much quicker off the line'},
  brakes:{icon:'🛑',name:'Brakes',steps:['Stock','Street','Sport','Race'],of:[0,.015,.025,.04],min:250,say:'stops shorter'},ride:{icon:'🔩',name:'Suspension',steps:['Stock','Lowered','Street','Sport'],of:[0,.012,.02,.03],min:250,say:'sits lower and turns in harder'},
  armor:{icon:'🛡️',name:'Armor',steps:['None','Light plating','Heavy plating','Full plating'],of:[0,.05,.09,.15],min:800,say:'takes less damage'}};
const r10=n=>Math.round(n/10)*10,hex=/^#[0-9a-f]{6}$/i,lv=(k,v)=>Math.max(0,Math.min(UP[k].steps.length-1,Math.round(+v)||0));
export const BIKE_NO=new Set(['tint','glow','armor','turbo']);   // what a motorbike has no use for
// whatever was saved, made safe
export function clean(m){const o={},s=m&&typeof m==='object'?m:{};for(const k in UP)if(lv(k,s[k]))o[k]=lv(k,s[k]);if(FINISH[s.finish]&&s.finish!=='gloss')o.finish=s.finish;for(const k of ['rims','glow'])if(hex.test(s[k]||''))o[k]=s[k];const t=Math.max(0,Math.min(3,Math.round(+s.tint)||0)),h=Math.max(0,Math.min(HORN.length-1,Math.round(+s.horn)||0));if(t)o.tint=t;if(h)o.horn=h;return o;}
export function price(kind,val,carPrice=14000){const p=Math.max(8000,Math.min(600000,carPrice||14000));if(UP[kind])return val?Math.max(UP[kind].min,r10(p*UP[kind].of[lv(kind,val)])):0;
  if(kind==='paint')return Math.max(250,r10(p*(.012+(FINISH[val]||FINISH.gloss)[1])));return {rims:val?Math.max(300,r10(p*.018)):60,glow:val?450:0,tint:val?180+val*60:60,horn:val?120:40}[kind]||0;}
// how it drives: what each number of the drive (driveCore.js CAR) is multiplied by, and how much of a crash gets through
export function tune(m){const q=clean(m),e=q.engine||0;return {top:1+.03*e+(q.turbo?.03:0),acc:1+.09*e+(q.turbo?.22:0),brake:1+.14*(q.brakes||0),steer:1+.05*(q.ride||0),hurt:1-.18*(q.armor||0)};}
export const sig=m=>JSON.stringify(clean(m));
// how the paint takes the light
export const COAT={gloss:null,pearl:{roughness:.24,metalness:.55,clearcoat:1,clearcoatRoughness:.03},matte:{roughness:.72,metalness:.05,clearcoat:0},satin:{roughness:.42,metalness:.3,clearcoat:.15,clearcoatRoughness:.4},metal:{roughness:.3,metalness:.85,clearcoat:1,clearcoatRoughness:.05},chrome:{roughness:.05,metalness:1,clearcoat:0}};
export const DROP=[0,.02,.035,.05];   // metres lower

// What a mod shop can do to a car, in plain numbers (no three.js: test-mods.mjs). Kept on the car itself in the save (sim.js cars: `mods`), so it goes with the car.
export const FINISH={gloss:['Gloss',0],pearl:['Pearl',.012],matte:['Matte',.014],satin:['Satin',.012],metal:['Metallic',.01],chrome:['Mirror chrome',.05],glitter:['Glitter',.03],flip:['Colour flip',.04],brushed:['Brushed metal',.035]};
export const COLORS=[['Jet black','#0b0c0e'],['Gunmetal','#3a3f45'],['Silver','#aeb4b9'],['Arctic white','#eef0f0'],['Racing red','#b01218'],['Wine','#4f0d18'],['Sunset orange','#e0561b'],['Marigold','#eab308'],['Lime','#7cc51d'],['British green','#103a24'],['Teal','#0e7f83'],['Sky','#5fb2e6'],['Royal blue','#1440b8'],['Midnight','#101a3c'],['Purple','#5a219c'],['Hot pink','#ea3d92'],['Sand','#b9a27c'],['Bronze','#7a4c24']];
export const RIMS=[['Factory',null],['Black','#0c0d0f'],['Silver','#c3c7ca'],['Gold','#c08f35'],['Bronze','#80522a'],['White','#e9ebec'],['Red','#a51217'],['Blue','#1b49b0']];
export const GLOW=[['None',null],['Ice blue','#3cc8ff'],['Purple','#9b3cff'],['Pink','#ff3cae'],['Red','#ff2a22'],['Green','#35ff74'],['Amber','#ffa22a'],['White','#e6f0ff']];
export const TINT=['Factory','Light smoke','Dark smoke','Limo'],HORN=[['Factory',.92],['Compact',1.35],['Truck',.55],['Deep twin',.7],['Old timer',1.12]];
export const UP={engine:{icon:'⚙️',name:'Engine',steps:['Stock','Street tune','Sport tune','Race tune','Built motor'],of:[0,.03,.05,.08,.12],min:400,say:'faster and quicker off the line'},turbo:{icon:'🌀',name:'Turbo',steps:['None','Turbo kit'],of:[0,.09],min:1200,say:'much quicker off the line'},
  brakes:{icon:'🛑',name:'Brakes',steps:['Stock','Street','Sport','Race'],of:[0,.015,.025,.04],min:250,say:'stops shorter'},ride:{icon:'🔩',name:'Suspension',steps:['Stock','Lowered','Street','Sport'],of:[0,.012,.02,.03],min:250,say:'sits lower and turns in harder'},
  armor:{icon:'🛡️',name:'Armor',steps:['None','Light plating','Heavy plating','Full plating'],of:[0,.05,.09,.15],min:800,say:'takes less damage'}};
const r10=n=>Math.round(n/10)*10,hex=/^#[0-9a-f]{6}$/i,lv=(k,v)=>Math.max(0,Math.min(UP[k].steps.length-1,Math.round(+v)||0));
// ---- everything else that bolts on, sprays on or is stitched in (owner, 2026-12-27: "ad nything gta 6 allows that we dont have"). Own names and designs. Each slot: what it is called, the
// choices ([id, name, share of the car's price, least it costs]) with none = as it left the factory, and what kind of car takes it (modParts.js takes()).
const S=(icon,name,opts,more={})=>({icon,name,opts,...more});
export const SLOTS={
  liv:S('🏁','Livery',[['twin','Twin stripes',.008,300],['offset','Offset stripe',.007,260],['rally','Rally band',.009,340],['rocker','Rocker stripe',.006,220],['wedge','Wedge',.01,380],['twotone','Two-tone',.016,600],['roof','Contrast roof',.01,380],['bonnet','Blackout hood',.007,260],['flames','Flames',.018,720],['bolt','Lightning',.014,560],['tiger','Tiger',.016,640],['shards','Shards wrap',.026,1100],['camo','Camo wrap',.024,980],['hex','Honeycomb wrap',.026,1100],['weave','Carbon wrap',.034,1500],['race','Race number',.012,480],['checks','Checkers',.012,480],['crown','Crown',.012,460],['drips','Paint drips',.014,560],['waves','Coast',.02,820]],{say:'Drawn in the second colour. Factory takes it off.'}),
  hood:S('🔲','Hood',[['vents','Vented',.012,520],['scoop','Scoop',.014,620],['cowl','Cowl',.016,740],['ram','Twin ram',.018,820]]),
  pins:S('📌','Hood pins',[['on','Pins',.002,90]]),
  front:S('⬇️','Front bumper',[['lip','Lip',.008,320],['split','Splitter',.012,540],['aero','Aero bumper',.022,980],['race','Race bumper',.03,1500]]),
  canard:S('🪽','Canards',[['one','Single',.004,160],['two','Double',.006,260]]),
  skirt:S('➖','Side skirts',[['slim','Slim',.008,340],['blade','Blade',.012,520],['race','Race, finned',.018,860]]),
  rear:S('⬆️','Rear bumper',[['val','Valance',.008,320],['diff','Diffuser',.014,620],['race','Race diffuser',.022,1100]]),
  wing:S('✈️','Spoiler',[['lip','Lip',.005,220],['duck','Ducktail',.01,460],['street','Street wing',.014,640],['gt','GT wing',.022,1150],['drag','Big wing',.026,1300]]),
  pipe:S('💨','Exhaust',[['twin','Twin',.008,340],['quad','Quad',.012,560],['mid','Centre exit',.013,620],['side','Side pipes',.016,720]]),
  mirror:S('🪞','Mirrors',[['black','Black',.002,120],['second','Second colour',.002,140],['chrome','Chrome',.003,190]]),
  trimc:S('✨','Trim',[['black','Blackout',.006,260],['dark','Dark chrome',.007,300],['gold','Gold',.012,520]]),
  head:S('🔦','Headlights',[['ice','Ice',.003,180],['amber','Yellow',.003,160],['blue','Blue',.003,200],['violet','Violet',.003,200]]),
  tail:S('🚨','Tail lights',[['smoke','Smoked',.003,150],['black','Blacked out',.004,210]]),
  rack:S('🧳','Roof rack',[['bars','Bars',.006,240],['basket','Basket',.012,520]],{truck:1}),
  bar:S('🔆','Light bar',[['roof','On the roof',.008,380]],{truck:1}),
  guard:S('🦬','Bash bar',[['bar','Bash bar',.012,560],['winch','Bash bar and winch',.022,1250]],{truck:1}),
  hitch:S('🪝','Tow hitch',[['on','Hitch',.005,240]],{truck:1}),
  snork:S('🤿','Snorkel',[['on','Snorkel',.007,360]],{truck:1}),
  steps:S('🪜','Side steps',[['tube','Tube steps',.008,360],['board','Running boards',.01,460]],{truck:1}),
  whip:S('📡','Antenna',[['whip','Whip',.002,110],['flag','Whip and flag',.002,130]],{truck:1}),
  rim:S('⭕','Rims',[['five','Five-spoke',.016,640],['split','Split ten',.02,820],['mesh','Mesh',.022,900],['turbo','Turbofan',.02,840],['dish','Deep dish',.022,900],['wire','Wires',.024,980],['steel','Steelies',.008,320],['blade','Blades',.026,1150]],{view:2}),
  size:S('📏','Rim size',[['small','Small',.008,320],['big','Big',.014,620],['huge','Huge',.024,1200]],{view:2}),
  tyre:S('🛞','Tyres',[['perf','Performance',.01,440],['slick','Slicks',.016,720],['mud','Off-road',.014,640],['white','Whitewall',.01,420]],{view:2,say:'Performance and slicks turn in harder and stop shorter; off-road tyres give a little of that away.'}),
  seats:S('💺','Seats',[['sport','Sport buckets',.014,640],['race','Race shells',.02,980]],{view:3}),
  hide:S('🧵','Seat material',[['quilt','Quilted leather',.012,560],['suede','Suede',.012,540],['cloth','Cloth',.005,240],['carbon','Carbon weave',.018,860]],{view:3}),
  wheel:S('🎛️','Steering wheel',[['sport','Sport',.004,220],['race','Race, flat bottom',.006,340],['wood','Wood rim',.006,320],['suede','Suede dish',.006,340]],{view:3}),
  shift:S('🕹️','Shifter',[['ball','Ball',.001,70],['tall','Tall',.002,130],['pistol','Pistol grip',.002,140]],{view:3}),
  cage:S('🔗','Roll cage',[['half','Half cage',.012,560],['full','Full cage',.022,1150]],{view:3}),
};
// a colour of its own: [name, factory colour or none, least, share, the colours]
const DYE=[['Black','#141416'],['Charcoal','#3b3d41'],['Tan','#a3764a'],['Cognac','#7b3f1d'],['Cream','#dccfb4'],['White','#e8e8e6'],['Red','#8d1216'],['Wine','#4a0f1a'],['Navy','#17264a'],['Royal','#1d44a8'],['Forest','#1f3a2a'],['Orange','#c9551a']];
export const HUES={c2:['Second colour',120,.003,COLORS],calip:['Calipers',180,.003,[['Red','#b3121a'],['Yellow','#e5b211'],['Orange','#e0561b'],['Lime','#7cc51d'],['Blue','#1440b8'],['Purple','#5a219c'],['Black','#101113'],['White','#e9ebec'],['Gold','#b98a34'],['Pink','#ea3d92']]],seatc:['Seat colour',240,.006,DYE],stitch:['Stitching',90,.002,[['White','#e8e8e6'],['Red','#c2161c'],['Yellow','#e5b211'],['Orange','#e0561b'],['Blue','#2a6be0'],['Lime','#7cc51d'],['Silver','#aeb4b9'],['Pink','#ea3d92']]],cabin:['Cabin trim',200,.005,DYE]};
export const PLATES=[['Empire','emp'],['Palm coast','palm'],['Midnight','night'],['Classic black','black'],['Yellow','yellow'],['Lone star sky','sky'],['Desert','desert'],['Plain white','white']];
export const plateText=t=>String(t||'').toUpperCase().replace(/[^A-Z0-9 -]/g,'').replace(/\s+/g,' ').trim().slice(0,7);
Object.assign(UP,{gear:{icon:'⛓️',name:'Transmission',steps:['Stock','Street box','Sport box','Race box'],of:[0,.02,.035,.055],min:350,say:'shifts quicker, so it pulls harder all the way up'},intake:{icon:'🌬️',name:'Intake',steps:['Stock','Open intake'],of:[0,.02],min:300,say:'breathes easier: a little quicker'},
  blower:{icon:'🌪️',name:'Supercharger',steps:['None','Supercharger'],of:[0,.11],min:1600,say:'pulls from the bottom. On a car with its engine in front it stands up through the hood'},nitro:{icon:'🧪',name:'Nitrous',steps:['None','One bottle','Two bottles','Three bottles'],of:[0,.03,.05,.07],min:500,say:'hold B, or press the bottle by the speed, to fire it. It fills up again by itself'},
  lift:{icon:'🛻',name:'Raise it',steps:['Stock','Raised','High','Sky high'],of:[0,.014,.024,.036],min:300,say:'stands taller. It takes the place of a lowered suspension'}});
export const LIFT=[0,.05,.10,.17],SIZE={small:.9,big:1.12,huge:1.2};   // metres higher; how much bigger the rim is
// nitrous: how long a full bottle set burns, how much harder it pulls and how much faster it goes with it lit
export const NITRO=[null,{secs:2.6,acc:1.7,top:1.08},{secs:3.6,acc:1.9,top:1.1},{secs:4.8,acc:2.1,top:1.12}],NITRO_FILL=24;
// ---- whole builds, three steps each: what is fitted together, cheaper than piece by piece. His colour stays his own
export const BUILDS={
  street:['🌃','Street',[{engine:1,intake:1,ride:1,rim:'five',front:'lip',wing:'lip'},{engine:2,intake:1,turbo:1,gear:1,ride:2,brakes:1,rim:'split',size:'big',tyre:'perf',front:'split',skirt:'blade',wing:'duck',pipe:'twin',tint:2},{engine:3,intake:1,turbo:1,gear:2,ride:3,brakes:2,nitro:1,rim:'split',rims:'#0c0d0f',size:'big',tyre:'perf',front:'aero',canard:'one',skirt:'blade',rear:'diff',wing:'gt',pipe:'quad',tint:3,liv:'shards',c2:'#0b0c0e',glow:'#9b3cff',calip:'#b3121a'}]],
  muscle:['💪','Muscle',[{engine:1,intake:1,hood:'scoop',pipe:'twin',liv:'twin',c2:'#0b0c0e'},{engine:2,intake:1,gear:1,brakes:1,hood:'cowl',pins:'on',pipe:'side',rim:'five',liv:'twin',c2:'#0b0c0e',wing:'duck'},{engine:4,intake:1,blower:1,gear:2,brakes:2,nitro:2,pins:'on',pipe:'side',rim:'dish',tyre:'slick',liv:'twin',c2:'#0b0c0e',wing:'drag',calip:'#b3121a'}]],
  luxury:['🥂','Luxury',[{tint:1,rim:'mesh',hide:'quilt',seatc:'#dccfb4'},{tint:2,rim:'blade',size:'big',hide:'quilt',seatc:'#dccfb4',stitch:'#aeb4b9',wheel:'wood',ride:1,engine:1,finish:'pearl'},{tint:3,rim:'blade',size:'huge',hide:'quilt',seatc:'#7b3f1d',stitch:'#e8e8e6',cabin:'#141416',wheel:'wood',ride:1,engine:2,brakes:2,finish:'pearl',liv:'twotone',c2:'#aeb4b9',trimc:'dark',armor:1}]],
  donk:['🍭','Donk',[{lift:1,rim:'five',size:'big',rims:'#c3c7ca'},{lift:2,rim:'blade',size:'huge',rims:'#c3c7ca',tint:2,finish:'glitter'},{lift:3,rim:'blade',size:'huge',rims:'#c08f35',tint:3,finish:'flip',c2:'#ea3d92',liv:'crown',trimc:'gold',hide:'quilt',seatc:'#e8e8e6',glow:'#ff3cae',horn:3,engine:2}]],
  offroad:['🏜️','Off-road',[{lift:1,tyre:'mud',steps:'tube',front:'lip'},{lift:2,tyre:'mud',rim:'steel',rims:'#0c0d0f',guard:'bar',rack:'bars',bar:'roof',hitch:'on',engine:1},{lift:3,tyre:'mud',rim:'dish',rims:'#0c0d0f',guard:'winch',rack:'basket',bar:'roof',snork:'on',steps:'tube',hitch:'on',whip:'flag',engine:2,gear:1,armor:1,liv:'rally',c2:'#0b0c0e',cage:'half'}]],
  lowrider:['🌹','Lowrider',[{ride:1,rim:'wire',size:'small',tyre:'white'},{ride:2,rim:'wire',size:'small',tyre:'white',finish:'glitter',liv:'rocker',c2:'#c08f35',skirt:'slim'},{ride:3,rim:'wire',rims:'#c08f35',size:'small',tyre:'white',finish:'glitter',liv:'flames',c2:'#c08f35',trimc:'gold',hide:'quilt',seatc:'#4a0f1a',stitch:'#e8e8e6',wheel:'wood',horn:4,pipe:'twin'}]],
  retro:['📻','Retro',[{rim:'steel',tyre:'white',liv:'rocker',c2:'#eef0f0'},{rim:'turbo',liv:'rally',c2:'#e0561b',front:'lip',wing:'duck',head:'amber',engine:1},{rim:'turbo',rims:'#e9ebec',liv:'race',c2:'#eef0f0',front:'split',skirt:'slim',wing:'duck',head:'amber',engine:2,gear:1,brakes:1,seats:'race',cage:'half',wheel:'suede',shift:'ball',pipe:'mid'}]]};
export const BIKE_NO=new Set(['tint','glow','armor','turbo','lift','gear','intake','blower','nitro',...Object.keys(SLOTS),'calip','seatc','stitch','cabin','c2','plate','build']);   // what a motorbike has no use for
// whatever was saved, made safe
export function clean(m){const o={},s=m&&typeof m==='object'?m:{};for(const k in UP)if(lv(k,s[k]))o[k]=lv(k,s[k]);if(o.lift&&o.ride)delete o[s.lift&&s.by==='lift'?'ride':'lift'];if(FINISH[s.finish]&&s.finish!=='gloss')o.finish=s.finish;for(const k of ['rims','glow',...Object.keys(HUES)])if(hex.test(s[k]||''))o[k]=s[k];const t=Math.max(0,Math.min(3,Math.round(+s.tint)||0)),h=Math.max(0,Math.min(HORN.length-1,Math.round(+s.horn)||0));if(t)o.tint=t;if(h)o.horn=h;
  for(const k in SLOTS)if(typeof s[k]==='string'&&SLOTS[k].opts.some(q=>q[0]===s[k]))o[k]=s[k];const g=Math.round(+s.gp)||0;if(o.glow&&g>0&&g<7)o.gp=g;if(typeof s.plate==='string'&&PLATES.some(q=>q[1]===s.plate))o.plate=s.plate;const w=plateText(s.words);if(w)o.words=w;if(hex.test(s.was||''))o.was=s.was;return o;}
export function price(kind,val,carPrice=14000){const p=Math.max(8000,Math.min(600000,carPrice||14000));if(UP[kind])return val?Math.max(UP[kind].min,r10(p*UP[kind].of[lv(kind,val)])):0;
  {const L=SLOTS[kind],H=HUES[kind];if(L){const q=L.opts.find(q=>q[0]===val);return q?Math.max(q[3],r10(p*q[2])):60;}if(H)return val?Math.max(H[1],r10(p*H[2])):60;if(kind==='gp'){let n=0;for(let b=+val||0;b;b>>=1)n+=b&1;return n*150;}if(kind==='plate')return 95;if(kind==='words')return val?150:40;}
  if(kind==='paint')return Math.max(250,r10(p*(.012+(FINISH[val]||FINISH.gloss)[1])));return {rims:val?Math.max(300,r10(p*.018)):60,glow:val?450:0,tint:val?180+val*60:60,horn:val?120:40}[kind]||0;}
// how it drives: what each number of the drive (driveCore.js CAR) is multiplied by, and how much of a crash gets through
const TUNED=new WeakMap();
export function tune(m){if(m&&typeof m==='object'){let t=TUNED.get(m);if(!t)TUNED.set(m,t=tuned(m));return t;}return tuned(m);}
function tuned(m){const q=clean(m),e=q.engine||0,g=q.gear||0,ty={perf:[1.05,1.06],slick:[1.09,1.1],mud:[.96,.97]}[q.tyre]||[1,1],w={street:.01,gt:.025,drag:.03}[q.wing]||0;return {top:1+.03*e+(q.turbo?.03:0)+(q.blower?.02:0)+.008*g,acc:1+.09*e+(q.turbo?.22:0)+(q.blower?.2:0)+(q.intake?.05:0)+.06*g,brake:(1+.14*(q.brakes||0))*ty[1],steer:(1+.05*(q.ride||0)+w-.02*(q.lift||0))*ty[0],hurt:1-.18*(q.armor||0)};}
// a build as it goes on this car: only what the car takes; what it costs on top of what is already on it (a seventh off for taking it whole)
export function buildMods(key,step,has,takes=()=>true){const b=BUILDS[key];if(!b||!b[2][step])return null;const o={...clean(has)},add=b[2][step];if(add.lift)delete o.ride;if(add.ride)delete o.lift;for(const k in add)if(takes(k,add[k]))o[k]=UP[k]&&k!=='ride'&&k!=='lift'?Math.max(o[k]||0,add[k]):add[k];return clean(o);}
export function buildPrice(key,step,has,carPrice,takes){const q=buildMods(key,step,has,takes),h=clean(has);if(!q)return 0;let n=0;for(const k in q)if(k!=='was'&&q[k]!==h[k])n+=k==='finish'?price('paint',q[k],carPrice):price(k,q[k],carPrice);return n?r10(n*.86):0;}
export const sig=m=>JSON.stringify(clean(m));
// how the paint takes the light
export const COAT={gloss:null,pearl:{roughness:.24,metalness:.55,clearcoat:1,clearcoatRoughness:.03},matte:{roughness:.72,metalness:.05,clearcoat:0},satin:{roughness:.42,metalness:.3,clearcoat:.15,clearcoatRoughness:.4},metal:{roughness:.3,metalness:.85,clearcoat:1,clearcoatRoughness:.05},chrome:{roughness:.05,metalness:1,clearcoat:0},glitter:{roughness:.32,metalness:.7,clearcoat:1,clearcoatRoughness:.03},flip:{roughness:.22,metalness:.75,clearcoat:1,clearcoatRoughness:.02},brushed:{roughness:.36,metalness:1,clearcoat:.25,clearcoatRoughness:.25}};
export const DROP=[0,.02,.035,.05];   // metres lower

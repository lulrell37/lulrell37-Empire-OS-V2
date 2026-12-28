// The fighting in Latveria's Marches (owner, 2026-12-17: "an elden ring type game, i can go on missions, fight bosses, Doom can come too"; "as you level
// up in Latveria you gain new upgrades for armor and things"). Pure rules, no drawing: questPlay.js puts bodies on it, test-combat-sim.mjs plays it.
// A fight is a list of fighters on flat numbers (x, z, yaw; forward = (sin yaw, cos yaw)). Each move is a real clip of the animation library with the
// moment its blade is live, so what is seen is what hits. Nothing is ever lost for good: falling wakes him at the last brazier.
import {WIDER,WIDER_MOVES,WIDER_SETS,WIDER_ARMS,widerTrick} from './marchFoes.js';import {powers,loose,shock,keepUp} from './doomPowers.js';import {join,famStep,famThink,react,last,meet} from './batFight.js';import {ask,pour,keep,temper,fireproof,cower} from './faithPowers.js';
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{a=(a+PI)%(2*PI);return (a<0?a+2*PI:a)-PI;};
// ---- moves: clips one after another [name, seconds, speed]; hit = when the blade is live, in seconds; go = metres forward over the swing
export const MOVES={
  l1:{seq:[['Sword_Light_A',.37],['Sword_Light_A_Rec',.50]],hit:[.14,.34],dmg:1,poise:12,sp:13,go:.75,arc:1.25,next:'l2',open:.44},
  l2:{seq:[['Sword_Light_B',.43],['Sword_Light_B_Rec',.57]],hit:[.15,.38],dmg:1.05,poise:12,sp:13,go:.75,arc:1.25,next:'l3',open:.50},
  l3:{seq:[['Sword_Light_C',.87],['Sword_Light_C_Rec',.70]],hit:[.42,.72],dmg:1.45,poise:22,sp:17,go:1.1,arc:1.35,next:'l1',open:1.05},
  h1:{seq:[['Sword_Heavy_A',.73],['Sword_Heavy_A_Rec',1.0,1.25]],hit:[.42,.66],dmg:2.1,poise:38,sp:26,go:1.15,arc:1.3,next:'h2',open:.95,heavy:1},
  h2:{seq:[['Sword_Heavy_B',.50],['Sword_Heavy_B_Rec',.77]],hit:[.20,.44],dmg:2.3,poise:40,sp:26,go:1.0,arc:1.45,next:'h1',open:.8,heavy:1},
  dash:{seq:[['Sword_Dash',1.57,1.35]],hit:[.42,.72],dmg:1.6,poise:26,sp:20,go:3.2,arc:1.0,open:1.0},
  crit:{seq:[['Sword_Regular_C',2.0,1.3]],hit:[.55,.85],dmg:3.4,poise:80,sp:0,go:.4,arc:1.6,open:1.4,crit:1,safe:[0,1.5]},
  roll:{seq:[['Roll',1.47,1.75]],sp:17,go:4.2,safe:[.05,.50],open:.70},
  step:{seq:[['Dodge_Left',1.3,1.9]],sp:12,go:2.2,safe:[.04,.34],open:.5},
  parry:{seq:[['Shield_OneShot',.83,1.2]],sp:9,parry:[.05,.27],open:.5},
  drink:{seq:[['Consume',1.33]],sp:0,heal:.85,open:1.25,slow:.35},
  cast:{seq:[['Spell_Simple_Enter',.53,1.2],['Spell_Simple_Shoot',.5]],sp:8,fp:14,shoot:.58,open:.85},
  hit:{seq:[['Hit_Chest',.33,.8]],open:.36},hithead:{seq:[['Hit_Head',.43,.85]],open:.44},
  stagger:{seq:[['Idle_Shield_Break',1.07,.62]],open:1.7,weak:1},knock:{seq:[['Hit_Knockback',.83,.8],['KipUp',1.17,1.0]],go:-1.6,open:2.0,safe:[.7,2.0]},
  die:{seq:[['Death01',2.4]],open:1e9},
  // theirs: slower to start, so they can be read
  s1:{seq:[['Sword_Regular_A',.43,.55],['Sword_Regular_A_Rec',.97]],hit:[.42,.74],dmg:1,poise:20,go:1.1,arc:1.2,open:1.7},
  s2:{seq:[['Sword_Regular_B',.53,.6],['Sword_Regular_B_Rec',1.03]],hit:[.46,.82],dmg:1.1,poise:20,go:1.0,arc:1.35,open:1.85},
  s12:{seq:[['Sword_Regular_A',.43,.6],['Sword_Regular_B',.53,.8],['Sword_Regular_B_Rec',1.03]],hit:[.38,.68],hit2:[1.0,1.3],dmg:.9,poise:16,go:1.7,arc:1.3,open:2.3},
  big:{seq:[['Sword_Heavy_A',.73,.55],['Sword_Heavy_A_Rec',1.0]],hit:[.88,1.24],dmg:1.9,poise:50,go:1.5,arc:1.25,open:2.3,heavy:1},
  slam:{seq:[['Sword_GroundPound',1.17,.7]],hit:[1.02,1.24],dmg:2.0,poise:60,go:2.2,arc:3.2,ring:3.6,open:2.2,heavy:1},
  spin:{seq:[['Sword_Heavy_D',2.33,.95]],hit:[.9,1.5],dmg:1.6,poise:45,go:1.8,arc:3.2,open:2.6,heavy:1},
  lunge:{seq:[['Sword_Dash',1.57,.85]],hit:[.72,1.14],dmg:1.4,poise:30,go:4.4,arc:.7,open:2.2},
  bolt:{seq:[['Spell_Simple_Enter',.53,.55],['Spell_Simple_Shoot',.5,.8]],shoot:1.12,dmg:1.1,poise:14,open:2.1},
  claw:{seq:[['Zombie_Scratch',1.8,1.25]],hit:[.55,1.0],dmg:.9,poise:14,go:1.0,arc:1.2,open:1.8},
  // bare hands (Gotham, gothamSim.js): jab, cross, a low hook, the uppercut; a kick and a knee. Times are where the fist or foot is furthest out in the clip
  p1:{seq:[['Punch_Jab',.87,1.35]],hit:[.09,.22],dmg:.8,poise:11,sp:8,go:.5,arc:1.1,next:'p2',open:.32},
  p2:{seq:[['Punch_Cross',1.0,1.3]],hit:[.14,.28],dmg:1,poise:15,sp:9,go:.5,arc:1.1,next:'p3',open:.42},
  p3:{seq:[['Melee_Hook',.47],['Melee_Hook_Rec',.6,1.3]],hit:[.18,.36],dmg:1.4,poise:26,sp:12,go:.7,arc:1.4,next:'p4',open:.56},
  p4:{seq:[['Melee_Uppercut',1.07,1.15]],hit:[.26,.56],dmg:1.9,poise:44,sp:14,go:.6,arc:1.1,next:'p1',open:.76},
  k1:{seq:[['Kick',1.1,1.15]],hit:[.36,.56],dmg:1.9,poise:42,sp:19,go:.7,arc:1.0,next:'k2',open:.74,heavy:1},
  k2:{seq:[['Melee_Knee',.87],['Melee_Knee_Rec',.23]],hit:[.42,.64],dmg:2.1,poise:46,sp:20,go:.8,arc:1.0,next:'k1',open:.78,heavy:1},
  pdash:{seq:[['Kick',1.1,1.1]],hit:[.38,.6],dmg:1.8,poise:40,sp:18,go:2.8,arc:1.0,open:.8},
  pcrit:{seq:[['Melee_Combo',2.27,1.35]],hit:[.72,1.0],dmg:3.6,poise:90,sp:0,go:.5,arc:1.6,open:1.5,crit:1,safe:[0,1.6]},
  throw:{seq:[['OverhandThrow',1.33,1.7]],sp:6,fp:11,shoot:.24,open:.5},
  // and theirs
  b1:{seq:[['Punch_Cross',1.0,.62]],hit:[.34,.52],dmg:.9,poise:13,go:.8,arc:1.0,open:1.25},
  b2:{seq:[['Melee_Hook',.47,.6],['Melee_Hook_Rec',.6]],hit:[.34,.62],dmg:1.15,poise:20,go:.9,arc:1.25,open:1.35},
  bk:{seq:[['Kick',1.1,.72]],hit:[.6,.88],dmg:1.4,poise:34,go:1.1,arc:1.0,open:1.5,heavy:1},
  // the Savage Land (savageSim.js): a bow, quick or drawn right back; and what its creatures do (their bodies are dinoBody.js, so the names are its own)
  shot:{seq:[['Bow_Notch',2.5,6],['Bow_Shoot',.67]],sp:7,shoot:.45,open:.78},draw:{seq:[['Bow_Notch',2.5,2.6],['Bow_Shoot',.67]],sp:16,shoot:1.0,open:1.35,power:2.1},
  cnip:{seq:[['nip',.7]],hit:[.24,.38],dmg:1,poise:5,go:.7,arc:.9,open:.8},cbite:{seq:[['bite',1.15]],hit:[.44,.62],dmg:1,poise:20,go:1.2,arc:.85,open:1.2},cjaws:{seq:[['jaws',1.9]],hit:[.86,1.08],dmg:1.35,poise:60,go:1.6,arc:.75,open:2.0,heavy:1},
  cpounce:{seq:[['pounce',1.35]],hit:[.46,.8],dmg:1.3,poise:34,go:4.6,arc:.8,open:1.5},cswipe:{seq:[['tail',1.5]],hit:[.62,.96],dmg:1.1,poise:52,go:0,arc:3.2,open:1.6,heavy:1},ccharge:{seq:[['charge',2.1]],hit:[.7,1.65],dmg:1.35,poise:60,go:9.5,arc:.7,open:2.2,heavy:1},
  cbutt:{seq:[['butt',1.2]],hit:[.46,.66],dmg:1,poise:36,go:1.0,arc:.9,open:1.3,heavy:1},cstomp:{seq:[['stomp',2.2]],hit:[1.1,1.3],dmg:1.2,poise:60,go:0,arc:3.2,ring:3.4,open:2.4,heavy:1},croar:{seq:[['roar',2.4]],open:2.4},
  lob:{seq:[['OverhandThrow',1.33,.85]],shoot:.47,dmg:1,poise:14,open:1.5},lob3:{seq:[['OverhandThrow',1.33,.8]],shoot:.5,shots:3,spread:.26,dmg:.8,poise:14,open:1.6}};
export const lenOf=m=>m.seq.reduce((a,[,s,v=1])=>a+s/v,0);
// the clip and the second of it at time t into a move
export function clipAt(m,t){for(const [n,s,v=1] of m.seq){const L=s/v;if(t<L)return [n,t*v];t-=L;}const [n,s]=m.seq[m.seq.length-1];return [n,s-.001];}
// ---- what he carries. dmg base; reach from his middle; str/dex/foc = what it grows with; heft slows the swing
export const WEAPONS={longsword:{name:'Longsword',dmg:34,reach:1.85,str:.6,dex:.6,heft:1},greatsword:{name:'Greatsword',dmg:52,reach:2.35,str:1.15,dex:.2,heft:1.22,two:1,lvl:4},
  spear:{name:'Winged spear',dmg:31,reach:2.65,str:.35,dex:.85,heft:1.02,narrow:.6,lvl:3},axe:{name:'Bearded axe',dmg:41,reach:1.65,str:1.0,dex:.25,heft:1.1,poise:1.35,lvl:2},gauntlet:{name:"Doom's gauntlet",dmg:26,reach:1.45,str:.3,dex:.3,foc:.9,heft:.88,lvl:8},
  fists:{name:'Bare hands',dmg:27,reach:1.35,str:.7,dex:.6,heft:1,two:1,set:'fists',town:1},baton:{name:'Batons',dmg:33,reach:1.6,str:.5,dex:.8,heft:.92,two:1,set:'baton',town:1,lvl:4},katana:{name:'His sword',dmg:37,reach:1.8,str:.45,dex:.95,heft:.92,two:1,set:'katana',town:1}};
// the Savage Land's, made by hand
const stone=(name,dmg,reach,o={})=>({name,dmg,reach,str:.6,dex:.5,heft:1,two:1,town:1,wild:1,...o});
Object.assign(WEAPONS,{stoneaxe:stone('Stone axe',22,1.6,{tool:'axe'}),stonepick:stone('Stone pick',21,1.6,{tool:'pick',heft:1.08}),ironaxe:stone('Iron axe',34,1.65,{tool:'axe',power:2}),ironpick:stone('Iron pick',33,1.65,{tool:'pick',power:2,heft:1.05}),
  flintspear:stone('Flint spear',29,2.55,{narrow:.6,dex:.8,str:.4}),ironspear:stone('Iron spear',42,2.6,{narrow:.6,dex:.8,str:.4}),club:stone('Knotted club',17,1.65,{sleep:26,poise:1.3,str:.9}),torch:stone('Torch',14,1.5,{light:1}),bow:stone('Hunting bow',30,1.5,{set:'bow',dex:1.1,str:.2}),longbow:stone('Horn bow',44,1.5,{set:'bow',dex:1.1,str:.25})});
// what the buttons do with each kind of weapon
const HANDS={sword:{light:'l1',heavy:'h1',dash:'dash',crit:'crit',cast:'cast'},fists:{light:'p1',heavy:'k1',dash:'pdash',crit:'pcrit',cast:'throw'},katana:{light:'l1',heavy:'h1',dash:'dash',crit:'crit',cast:'throw'},baton:{light:'l1',heavy:'k1',dash:'pdash',crit:'crit',cast:'throw'},bow:{light:'shot',heavy:'draw',dash:'shot',crit:'pcrit',cast:'throw'}};
export const SHIELDS={kite:{name:'Kite shield',hold:.86,sp:.75},heater:{name:'Heater shield',hold:.78,sp:.65},tower:{name:'Tower shield',hold:.97,sp:.85,lvl:5}};
// armour: five pieces, each with its own defence and weight; +n on each from the forge
export const PIECES={helm:{def:4,kg:4},chest:{def:10,kg:12},gauntlets:{def:3,kg:3},greaves:{def:5,kg:6},cape:{def:1,kg:1}};
export const SETS={cross:{name:'The Cross',k:1,from:'Given to him by Doom, long ago'},iron:{name:'Marcher iron',k:.85,lvl:1},ash:{name:'Ashen plate',k:1.15,boss:'aldric'},bell:{name:"The bell warden's plate",k:1.3,boss:'warden'},crown:{name:'Latverian green',k:1.45,boss:'thorn'},suit:{name:'The suit',k:1.0,town:1},hide:{name:'Hide armour',k:.62,town:1},bone:{name:'Bone and hide',k:1.0,town:1}};
export const STATS=['vigour','endurance','strength','dexterity','focus'];
export const MATS={ore:'Marcher iron',star:'Star iron',ember:'Ember salt'};
// ---- his record in Latveria (person.latveria)
export const newRecord=()=>({lvl:1,xp:0,pts:0,crowns:60,stats:{vigour:10,endurance:10,strength:10,dexterity:10,focus:10},weapon:'longsword',shield:'kite',weapons:{longsword:0},shields:{kite:0},
  armour:{helm:['cross',0],chest:['cross',0],gauntlets:['cross',0],greaves:['cross',0],cape:['cross',0]},sets:{cross:1},paint:null,mats:{ore:2,star:0,ember:0},flasks:3,brazier:'postern',lit:{postern:1},bosses:{},done:{},falls:0,won:0});
export const need=l=>Math.round(90*Math.pow(l,1.45));
export function gain(r,xp){r.xp+=xp;let up=0;while(r.xp>=need(r.lvl)){r.xp-=need(r.lvl);r.lvl++;r.pts+=2;up++;}return up;}
export function spend(r,s){if(r.pts<1||!STATS.includes(s)||r.stats[s]>=60)return false;r.pts--;r.stats[s]++;return true;}
const soft=(v,a=30)=>v<=a?v-10:a-10+(v-a)*.5;
export function heroStats(r){const s=r.stats,w=WEAPONS[r.weapon],wl=r.weapons[r.weapon]||0,kg=Object.entries(r.armour).reduce((a,[p,v])=>a+(v?PIECES[p].kg:0),0)+(w.heft-1)*18;
  const def=Object.entries(r.armour).reduce((a,[p,v])=>a+(v?PIECES[p].def*SETS[v[0]].k*(1+.09*v[1]):0),0);
  return {hp:Math.round(110+soft(s.vigour)*7.5),sp:Math.round(95+soft(s.endurance)*2.6),fp:Math.round(50+soft(s.focus)*4),
    dmg:w.dmg*(1+.10*wl)*(1+.022*soft(s.strength)*w.str+.022*soft(s.dexterity)*w.dex+.022*soft(s.focus)*(w.foc||0)),spell:30*(1+.045*soft(s.focus)),def,poise:18+def*.9,light:cl((s.endurance*1.6+22-kg)/20,0,1)};}
// ---- the forge: a weapon to +8, a piece to +5. Returns what it costs, or null at the top
export function forgeCost(kind,lvl){const top=kind==='weapon'?8:5;if(lvl>=top)return null;const c={crowns:Math.round((kind==='weapon'?45:30)*Math.pow(1.55,lvl)),ore:1+lvl};if(lvl>=3)c.star=lvl-2;if(lvl>=6)c.ember=lvl-5;return c;}
export const canPay=(r,c)=>!!c&&r.crowns>=c.crowns&&Object.keys(MATS).every(m=>(r.mats[m]||0)>=(c[m]||0));
export function forge(r,what){const wp=WEAPONS[what],lv=wp?r.weapons[what]:r.armour[what]&&r.armour[what][1],c=lv==null?null:forgeCost(wp?'weapon':'piece',lv);if(!canPay(r,c))return false;r.crowns-=c.crowns;for(const m in MATS)r.mats[m]=(r.mats[m]||0)-(c[m]||0);if(wp)r.weapons[what]++;else r.armour[what][1]++;return true;}
// ---- who he meets. see = metres; moves [name, how often, from, to metres]; look = questPlay's wardrobe
export const FOES={
  levy:{name:'Ashen levy',hp:112,dmg:25,poise:34,speed:2.5,see:15,xp:24,crowns:[4,11],reach:1.75,look:'levy',rest:[.9,2.2],moves:[['s1',5,0,2.4],['s2',3,0,2.2],['lunge',2,3.2,5.2]]},
  spear:{name:'Gate spear',hp:125,dmg:27,poise:40,speed:2.3,see:17,xp:30,crowns:[6,13],reach:2.6,narrow:.6,look:'spear',shield:.45,rest:[1,2.3],moves:[['s1',4,0,3.0],['lunge',4,2.8,5.4]]},
  brute:{name:'Quarry brute',hp:260,dmg:40,poise:95,speed:2.0,see:14,xp:58,crowns:[12,26],reach:1.9,scale:1.14,look:'brute',rest:[1.4,2.8],moves:[['big',5,0,2.8],['s2',2,0,2.3],['slam',2,1.5,4.2]]},
  hexer:{name:'Thorn hexer',hp:88,dmg:28,poise:14,speed:2.6,see:21,xp:40,crowns:[8,18],reach:1.6,look:'hexer',rest:[1.2,2.4],keep:[7,12],moves:[['bolt',6,3.5,18],['s1',2,0,2.2]]},
  husk:{name:'Grave husk',hp:74,dmg:19,poise:16,speed:1.5,see:11,xp:16,crowns:[0,4],reach:1.35,look:'husk',walk:'Zombie_Walk_Fwd_Loop',rest:[.6,1.5],moves:[['claw',1,0,1.9]]},
  // the bosses: three of ours, each fought as often as he likes, a little harder every time
  aldric:{boss:1,name:'Aldric, the Ashen Castellan',title:'He held the abbey after everyone he held it for was gone.',hp:1750,dmg:50,poise:210,speed:2.7,see:26,xp:620,crowns:[160,220],reach:2.5,scale:1.12,look:'aldric',rest:[.7,1.7],phase:.5,moves:[['s12',4,0,3.0],['big',3,0,3.2],['lunge',3,3.6,7],['spin',2,0,2.8]],rage:[['slam',4,2,5]]},
  warden:{boss:1,name:'The Bell Warden',title:'Under the hill, something still rings the hours.',hp:3100,dmg:66,poise:330,speed:2.1,see:26,xp:980,crowns:[240,330],reach:2.9,scale:1.42,look:'warden',rest:[1,2.1],phase:.55,moves:[['big',5,0,3.6],['slam',4,1.5,5.5],['spin',2,0,3.4]],rage:[['lunge',4,4,8]]},
  thorn:{boss:1,name:'Mother Thorn',title:'The old fortress grew over her. She let it.',hp:3300,dmg:62,poise:230,speed:3.0,see:30,xp:1300,crowns:[300,420],reach:2.2,scale:1.06,look:'thorn',rest:[.6,1.4],keep:[0,7],phase:.5,moves:[['bolt',5,4,20],['s12',4,0,2.8],['lunge',3,3.4,7.4],['spin',2,0,2.6]],rage:[['volley',5,3,20]]}};
// the wider Marches (marchFoes.js): the fen, the White Reach, the burnt country, the Ossuary, and a master for each
Object.assign(MOVES,WIDER_MOVES);Object.assign(SETS,WIDER_SETS);Object.assign(WEAPONS,WIDER_ARMS);Object.assign(FOES,WIDER);
// ---- Gotham's (gothamSim.js): the rogues' crews, seven rogues of our own, and the family beside him
const man=(o)=>({hp:100,dmg:20,poise:30,speed:2.7,see:13,xp:22,crowns:[3,8],reach:1.35,look:'thug',rest:[.8,2],...o});
Object.assign(FOES,{
  thug:man({name:'Street tough',moves:[['b1',5,0,1.8],['b2',3,0,1.8],['bk',2,.6,2]]}),
  batter:man({name:'Man with a bat',hp:112,dmg:24,poise:36,reach:1.75,look:'batter',xp:28,crowns:[4,10],moves:[['s1',5,0,2.2],['s2',3,0,2.1],['bk',1,.5,2]]}),
  pitcher:man({name:'Bottle thrower',hp:80,poise:18,speed:2.9,see:18,xp:30,look:'pitcher',keep:[5,10],moves:[['lob',6,3,15],['b1',2,0,1.8]]}),
  bruiser:man({name:'Bruiser',hp:235,dmg:33,poise:88,speed:2.1,xp:52,crowns:[9,19],scale:1.13,look:'bruiser',rest:[1.2,2.5],moves:[['b2',4,0,2],['bk',3,.5,2.2],['big',3,0,2.4]]}),
  jack:{boss:1,name:'Tom Tatters',title:'He wants the whole city to laugh until it falls over.',hp:1210,dmg:21,poise:140,speed:3.1,see:26,xp:520,crowns:[90,140],reach:1.8,look:'jack',rest:[.7,1.6],phase:.5,trick:'fireworks',trickT:9,moves:[['s12',5,0,2.4],['bk',3,.4,2.2],['lob3',3,4,14]],rage:[['spin',4,0,2.6]]},
  riddle:{boss:1,name:'The Examiner',title:'Every question has one answer. He is standing on it.',hp:1500,dmg:39,poise:150,speed:2.7,see:26,xp:560,crowns:[90,140],reach:2.2,look:'riddle',rest:[.8,1.7],keep:[1.5,7],phase:.5,trick:'question',trickT:10,trickM:'bolt',moves:[['bolt',4,3.4,16],['s2',4,0,2.6],['lunge',3,3,6]],rage:[['volley',4,3,16]]},
  fear:{boss:1,name:'Doctor Harrow Pell',title:'He bottled what frightens you. He would like to watch you drink it.',hp:1560,dmg:37,poise:140,speed:2.9,see:28,xp:640,crowns:[100,150],reach:1.7,look:'fear',rest:[.6,1.5],keep:[1,8],phase:.5,trick:'gas',trickT:10,moves:[['claw',4,0,2.1],['lob',4,4,14],['s12',3,0,2.2]],rage:[['lunge',4,3,6.5]]},
  gilt:{boss:1,name:'Augustin Gilt',title:'He owns the docks, the judges and the band.',hp:1300,dmg:31,poise:200,speed:2.3,see:24,xp:600,crowns:[140,220],reach:1.7,scale:1.08,look:'gilt',rest:[1.1,2.2],phase:.5,trick:'call',trickT:15,trickM:'parry',moves:[['b1',4,0,2],['b2',4,0,2],['big',3,0,2.5]],rage:[['slam',3,1,4]]},
  green:{boss:1,name:'Sister Hemlock',title:'She means to give the city back to the weeds.',hp:1450,dmg:41,poise:160,speed:3.0,see:28,xp:700,crowns:[100,160],reach:1.9,look:'green',rest:[.6,1.4],keep:[2,8],phase:.5,trick:'roots',trickT:8,trickM:'bolt',moves:[['bolt',4,4,18],['s12',4,0,2.5],['lunge',3,3,6]],rage:[['volley',4,3,18]]},
  tonnage:{boss:1,name:'Tonnage',title:'A crane fell on him once. The crane lost.',hp:2250,dmg:38,poise:300,speed:2.2,see:24,xp:760,crowns:[120,190],reach:1.8,scale:1.4,look:'tonnage',rest:[.9,1.9],phase:.55,trick:'quake',trickT:11,trickM:'slam',moves:[['b2',4,0,2.6],['big',4,0,2.8],['bk',2,.5,2.6]],rage:[['lunge',4,4,8]]},
  rime:{boss:1,name:'Rime',title:'Everything he ever loved, he keeps at forty below.',hp:1900,dmg:48,poise:260,speed:2.1,see:26,xp:820,crowns:[120,200],reach:1.9,scale:1.12,look:'rime',rest:[.8,1.7],keep:[1,8],phase:.5,trick:'frost',trickT:7.5,trickM:'bolt',moves:[['bolt',4,4,18],['big',4,0,2.8],['s2',3,0,2.4]],rage:[['slam',4,1.5,5]]}});
const ally=(name,o={})=>({name,hp:620,dmg:32,poise:150,speed:3.6,reach:1.4,see:18,look:'ally',rest:[.35,1],moves:[['p1',3,0,1.9],['p2',4,0,1.9],['p3',3,0,1.9],['k1',3,.4,2.1],['lob',2,4,14]],...o});
export const ALLIES={batman:ally('Batman',{hp:900,dmg:40,poise:240}),selina:ally('Selina',{speed:4.1,moves:[['claw',4,0,2],['p2',3,0,1.9],['k1',3,.4,2.1],['bk',2,.4,2.1]]}),huntress:ally('Huntress',{keep:[4,9],moves:[['lob',6,3,15],['k1',3,.4,2.1],['p2',2,0,1.9]]}),robin:ally('Robin',{hp:480,dmg:27,speed:4.1,scale:.88,reach:1.7,moves:[['s1',4,0,2.2],['s12',4,0,2.3],['lob',2,4,14]]}),
  batgirl:ally('Batgirl',{dmg:36,speed:4.0,scale:.95}),batwoman:ally('Batwoman',{dmg:36}),nightwing:ally('Nightwing',{speed:4.0,reach:1.7,moves:[['s12',4,0,2.3],['s2',3,0,2.2],['k1',3,.4,2.1],['pdash',2,2.4,4.4]]})};
MOVES.dcast={seq:[['Spell_Simple_Enter',.53,1.15],['Spell_Simple_Shoot',.5,.85]],shoot:.6,open:1.05};   // Doom's hand comes up, and opens (doomPowers.js)
MOVES.pray={seq:[['Idle_Loop',.98,1],['Spell_Simple_Enter',.53,1.3],['Spell_Simple_Shoot',.5,.8]],shoot:1.46,open:1.95};MOVES.witness={seq:[['Idle_Loop',.98,1],['Sword_Light_C',.87,1.25],['Sword_Light_C_Rec',.70,1.2]],shoot:1.38,open:1.86};   // his own powers (faithPowers.js): his Bible out and open first (bible.js, .98 s), then the open hand, or the blade
MOVES.volley={...MOVES.bolt,shots:3,spread:.22,open:2.2,dmg:.85};
export const DOOM={name:'Doom',powers:1,hp:900,dmg:44,poise:400,speed:2.8,reach:1.9,see:16,look:'doom',rest:[.8,1.8],keep:[2,8],moves:[['bolt',5,3,18],['s12',3,0,2.6],['slam',1,1,4]]};
export const tierUp=(f,n)=>({...f,hp:Math.round(f.hp*(1+.22*n)),dmg:f.dmg*(1+.13*n),xp:Math.round(f.xp*(1+.3*n)),crowns:f.crowns&&f.crowns.map(c=>Math.round(c*(1+.25*n)))});
join(MOVES,ALLIES);   // the family in Gotham, each their own way (batFight.js)
let uid=1;
// the big ones wind up to a full run when he is far, and need room to slow down again
export function haste(f,D,dt){const S=f.F.sprint;if(!S)return D>7?1.25:1;const w=D>8?S:D>5?1.25:1;f.hustle=(f.hustle||1)+Math.max(-dt*2.6,Math.min(dt*1.1,w-(f.hustle||1)));return f.hustle;}
export class Fight{
  // open(x,z) = he can stand there. seed = the same fight again for a test
  constructor({open=()=>true,seed=7,see=()=>true}={}){this.open=open;this.sight=see;this.r=seed*7919+13;this.f=[];this.bolts=[];this.haz=[];this.ev=[];this.early=[];this.t=0;this.hero=null;}
  rnd(){this.r=(this.r*9301+49297)%233280;return this.r/233280;}
  // what is said between two steps (a button pressed) is heard at the next one
  say(k,o={}){(this.busy?this.ev:this.early).push({k,...o});}
  addHero(rec,x,z,yaw=0){const s=heroStats(rec);this.hero=this.mk({side:0,name:'You',x,z,yaw,max:s.hp,hp:s.hp,sp:s.sp,spMax:s.sp,fp:s.fp,fpMax:s.fp,poiseMax:s.poise,dmg:s.dmg,def:s.def,stats:s,flasks:rec.flasks,w:WEAPONS[rec.weapon],shield:rec.shield&&!WEAPONS[rec.weapon].two?SHIELDS[rec.shield]:null,speed:5.0,hero:true});return this.hero;}
  addFoe(kind,x,z,yaw=0,{tier=0,home=null,side=1}={}){const F=kind==='doom'?DOOM:side===0&&ALLIES[kind]?ALLIES[kind]:tierUp(FOES[kind],tier);return this.mk({side,kind,F,name:F.name,x,z,yaw,max:F.hp,hp:F.hp,poiseMax:F.poise,dmg:F.dmg,def:0,w:{reach:F.reach,heft:1,narrow:F.narrow},speed:F.speed,scale:F.scale||1,...(F.R?{R:F.R}:{}),home:home||[x,z],ai:{st:'idle',t:1+this.rnd()*2,side:this.rnd()<.5?-1:1},boss:F.boss});}
  mk(o){const f={id:uid++,sp:100,spMax:100,poise:o.poiseMax,m:null,t:0,did:0,vx:0,vz:0,guard:false,lock:null,rest:0,walk:0,run:false,R:.36*(o.scale||1),...o};this.f.push(f);return f;}
  alive(side){return this.f.filter(f=>f.side===side&&f.hp>0);}
  dist(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
  // ---- starting a move
  can(f){return f.hp>0&&(!f.m||f.t>=MOVES[f.m].open*this.heft(f));}
  heft(f){const m=f.m&&MOVES[f.m];return m&&m.hit?f.w.heft:1;}
  go(f,k,dir=null){const m=MOVES[k];f.m=k;f.t=0;f.did=0;f.hitIds=[];f.dir=dir==null?f.yaw:dir;f.guard=false;if(m.sp){f.sp=Math.max(-20,f.sp-m.sp);f.rest=.7;}if(m.fp)f.fp-=m.fp;this.say('move',{f,m:k});return true;}
  act(k,dir=null){const f=this.hero;if(!f||f.hp<=0)return false;const H=HANDS[f.w.set||'sword'];
    if(k.startsWith('faith:'))return ask(this,k.slice(6),dir);if(!this.can(f)){f.want=[k,dir,.32];return false;}          // pressed a little early: it goes off as soon as it can
    f.want=null;if((k==='light'||k==='heavy'||k==='roll'||k==='parry')&&f.sp<=2){this.say('tired',{f});return false;}
    if(k==='light'||k==='heavy'){const w=this.weakNear(f);if(w){f.yaw=Math.atan2(w.x-f.x,w.z-f.z);w.pinned=true;return this.go(f,H.crit);}
      const was=MOVES[f.m||f.chain&&f.chain[0]];f.chain=null;if(k==='light')return this.go(f,f.run&&!was?H.dash:was&&was.next&&!was.heavy?was.next:H.light);return this.go(f,was&&was.heavy&&was.next?was.next:H.heavy);}
    if(k==='roll'){f.want=null;return this.go(f,'roll',dir==null?f.yaw+(f.lock?PI:0):dir);}
    if(k==='parry')return f.shield?this.go(f,'parry'):false;
    if(k==='drink'){if(!f.flasks){this.say('empty',{f});return false;}return this.go(f,'drink');}
    if(k==='cast'&&f.faith)return ask(this,f.faith.sel,dir);if(k==='cast'){if(f.fp<MOVES[H.cast].fp){this.say('nofocus',{f});return false;}return this.go(f,H.cast);}return false;}
  weakNear(f){return this.f.find(e=>e.side!==f.side&&e.hp>0&&e.m==='stagger'&&!e.pinned&&this.dist(e,f)<1.5+e.R+f.R&&Math.abs(wrap(Math.atan2(e.x-f.x,e.z-f.z)-f.yaw))<1.2);}
  // ---- the hero's stick and buttons: {x, z} in the world, run, guard
  drive(inp){this.in=inp;}
  lockNext(){const h=this.hero,L=this.alive(1).filter(e=>this.dist(e,h)<22&&this.sight(h,e)).sort((a,b)=>this.dist(a,h)-this.dist(b,h));if(!L.length){h.lock=null;return null;}const i=h.lock?L.findIndex(e=>e.id===h.lock.id):-1;h.lock=i>=0&&L.length===1?null:L[(i+1)%L.length];return h.lock;}
  // ---- a blade arriving
  strike(a,b,m,k=1){const held=b.low||b.pair&&b.pair.by;if(held&&!a.hero)return 'miss';/* his own blows always count */if(b.on)b=b.on;   // on something's back: it takes the blow
    const back=Math.abs(wrap(Math.atan2(a.x-b.x,a.z-b.z)-b.yaw)),bm=b.m&&MOVES[b.m];
    if(bm&&bm.safe&&b.t>bm.safe[0]&&b.t<bm.safe[1]){if(!b.dodged){b.dodged=true;this.say('dodge',{f:b,by:a});}return 'miss';}
    if(bm&&bm.parry&&b.t>bm.parry[0]&&b.t<bm.parry[1]&&back<1.2&&!m.ring){a.poise=0;this.stop(a,a.boss&&(a.parried=(a.parried||0)+1)%2?'hit':'stagger');this.say('parry',{f:b,by:a});return 'parry';}
    {const q=meet(this,a,b,m,back);if(q)return q;}
    let d=a.dmg*m.dmg*k*(.94+this.rnd()*.12),p=m.poise*(a.w.poise||1);
    if(b.guard&&b.shield&&back<1.25&&b.sp>0){const S=b.shield,c=d*S.sp*(m.heavy?1.25:.85);b.sp-=c;b.rest=.9;d*=1-S.hold;p=0;this.say('block',{f:b,by:a,heavy:!!m.heavy});if(b.sp<=0){b.sp=-10;this.stop(b,'stagger');this.say('broken',{f:b});}}
    else if(!b.hero&&b.F&&b.F.shield&&!(b.bare>0)&&!b.m&&back<1.1&&this.rnd()<b.F.shield){d*=.3;p*=.5;this.say('block',{f:b,by:a});}
    if(a.mightT>0)p*=1.7;if(b.pinned&&m.crit)b.pinned=false;d*=100/(100+(b.def||0)*2.2);if(bm&&bm.weak&&!m.crit)d*=1.25;
    if(b.ward>0){const q=Math.min(b.ward,d);b.ward-=q;d-=q;p*=.25;this.say('warded',{f:b,by:a});if(b.ward<=0)b.wardT=0;if(d<=.5)return 'ward';}   // Doom's field over him
    if(b.grace){p*=.3;d*=.6;}   // while the Book is open he stands: only a great blow stops him
    d=temper(this,a,b,d);if(a.faith&&!m.ring)a.fp=Math.min(a.fpMax,a.fp+3);b.hp=Math.max(0,b.hp-d);b.calm=4;b.poise-=p;this.say('hit',{f:b,by:a,d:Math.round(d),heavy:!!m.heavy,crit:!!m.crit});if(!b.hero&&b.ai&&b.ai.st==='idle')this.wake(b);if(b.side===0&&b.F&&b.F.powers&&!m.ring)shock(this,b,a);
    if(held){b.poise+=p;if(b.hp<=0){b.lay=b.m;const t=b.t;this.go(b,'die');b.t=t;for(const f of this.f)if(f.lock===b)f.lock=null;this.say('fall',{f:b,by:a});return 'kill';}return 'hit';}   // it hurts him where he is: he does not spring up out of the hold, or off the floor, to be hit
    if(b.pair)p*=.15;   // his hands are full of somebody: he finishes that first
    if(b.hp<=0){b.lock=null;this.go(b,'die');last(a,b,m);for(const f of this.f)if(f.lock===b)f.lock=null;this.say('fall',{f:b,by:a});return 'kill';}
    if(react(this,a,b,m))return 'hit';if(b.poise<=0){b.poise=b.poiseMax;this.stop(b,b.boss?(((b.broke=(b.broke||0)+1)%2)?'stagger':'hithead'):m.heavy&&!b.hero&&this.rnd()<.3?'knock':b.hero&&m.heavy?'knock':'hit');}
    return 'hit';}
  stop(f,k){f.want=null;f.spell=null;f.grace=null;this.go(f,k,f.yaw);}
  wake(f){if(f.ai.st!=='idle')return;f.ai.st='hunt';f.ai.t=.4;this.say('seen',{f});for(const o of this.f)if(o.side===f.side&&o!==f&&o.ai&&o.ai.st==='idle'&&this.dist(o,f)<7)this.wake(o);}
  move(f,dx,dz){const L=Math.hypot(dx,dz);if(L<1e-6)return;const n=Math.ceil(L/.2);for(let i=0;i<n;i++){const x=f.x+dx/n,z=f.z+dz/n;if(this.open(x,z,f)){f.x=x;f.z=z;}else if(this.open(x,f.z,f))f.x=x;else if(this.open(f.x,z,f))f.z=z;else return;}}
  turn(f,to,k){f.yaw+=cl(wrap(to-f.yaw),-k,k);f.yaw=wrap(f.yaw);}
  // ---- one step
  step(dt){this.ev=this.early;this.early=[];this.busy=true;this.t+=dt;keep(this,dt);for(const f of this.f){f.dodged=f.m&&f.dodged;f.ox=f.x;f.oz=f.z;if(f.wardT>0&&(f.wardT-=dt)<=0)f.ward=0;if(f.hovT>0)f.hovT-=dt;if(f.heldT>0&&f.hp>0){f.heldT=Math.max(0,f.heldT-dt);continue;}if(f.m)this.run(f,dt);else f.dodged=false;if(f.hp<=0)continue;
      f.rest=Math.max(0,f.rest-dt);if(!f.rest)f.sp=Math.min(f.spMax,f.sp+dt*(f.guard?16:f.run?-9:40)*(f.stats?.8+.35*f.stats.light:1));if(f.run)f.sp=Math.max(-5,f.sp-dt*9);f.poise=Math.min(f.poiseMax,f.poise+dt*f.poiseMax*(f.calm>0?0:.35));f.calm=Math.max(0,(f.calm||0)-dt);
      if(f.hero)this.heroStep(f,dt);else if(!f.hold)this.think(f,dt);}
    for(let i=0;i<this.f.length;i++)for(let j=i+1;j<this.f.length;j++){const a=this.f[i],b=this.f[j];if(a.hp<=0||b.hp<=0||a.on===b||b.on===a||a.low||b.low||a.pair&&(a.pair.v||a.pair.by)===b||b.pair&&(b.pair.v||b.pair.by)===a)continue;const d=this.dist(a,b),R=a.R+b.R;if(d<R){const ux=d>.001?(b.x-a.x)/d:1,uz=d>.001?(b.z-a.z)/d:0,k=(R-d)/2,h=a.boss?.15:b.boss?1.85:1;this.move(a,-ux*k*h,-uz*k*h);this.move(b,ux*k*(2-h),uz*k*(2-h));}}
    famStep(this,dt);if(this.haz.length)this.hazards(dt);this.fly(dt);for(const f of this.f){if(f.slowT&&!f.hero)f.slowT=Math.max(0,f.slowT-dt);f.vx=(f.x-f.ox)/dt;f.vz=(f.z-f.oz)/dt;f.walk=Math.hypot(f.vx,f.vz);}
    this.busy=false;return this.ev;}
  run(f,dt){const m=MOVES[f.m],k=m.hit?f.w.heft:1,t0=f.t/k;f.t+=dt;const t=f.t/k,L=lenOf(m);
    if(m.go&&t0<m.open&&f.m!=='die'){const A=m.hit?[Math.max(0,m.hit[0]-.25),m.hit[1]]:[0,Math.min(L,m.open)],T=A[1]-A[0],E=m.fam&&m.more?m.more[m.more.length-1][1]:A[1],d=m.go*Math.max(0,Math.min(E,t)-Math.max(A[0],t0))/T*(f.scale||1);
      const tgt=f.hero?f.lock:f.tgt;let g=d;if(m.hit&&tgt&&(!m.safe||m.fam)){const gap=this.dist(f,tgt)-f.R-tgt.R-(m.gap??.55);g=m.fam&&(tgt.low||tgt.hp<=0)?0:Math.min(d,Math.max(0,gap));}this.move(f,Math.sin(f.dir)*g,Math.cos(f.dir)*g);}
    if(m.hit&&t<m.hit[0]*.8){const tgt=f.hero?f.lock:f.tgt;if(tgt&&tgt.hp>0){this.turn(f,Math.atan2(tgt.x-f.x,tgt.z-f.z),dt*(f.hero?9:f.boss?3.2:2.6));f.dir=f.yaw;}}
    for(const [w,i] of m.more?[m.hit,...m.more].map((w,i)=>[w,i]):[[m.hit,0],[m.hit2,1]])if(w&&t>=w[0]&&t0<=w[1]){const reach=(m.ring?m.ring:f.w.reach)*(f.scale||1)+(m.ring?0:f.tall||0);for(const e of this.f){const key=e.id+':'+i;if(e.side===f.side||e.hp<=0||f.hitIds.includes(key)||m.fam&&m.arc<1.8&&f.tgt&&e!==f.tgt&&f.tgt.hp>0)continue;const d=this.dist(f,e)-e.R;if(d>reach)continue;if(Math.abs(wrap(Math.atan2(e.x-f.x,e.z-f.z)-f.yaw))>m.arc*(f.w.narrow||1)&&d>.5)continue;f.hitIds.push(key);f.hitN=i;this.strike(f,e,m);if(f.m==='stagger'||f.hp<=0)return;}}
    if(m.ring&&t>=m.hit[0]&&t0<m.hit[0])this.say('slam',{f});
    if(m.shoot&&t>=m.shoot&&t0<m.shoot){if(f.show)f.show=0;else if(f.grace)pour(this,f);else if(f.spell)loose(this,f);else if(f.m!=='dcast')this.shoot(f,m);}
    if(m.heal&&t>=m.heal&&t0<m.heal){f.flasks--;const h=f.max*.46;f.hp=Math.min(f.max,f.hp+h);this.say('heal',{f,h:Math.round(h)});}
    if(f.m!=='die'&&(t>=L||(t>=m.open&&f.hero&&!f.want&&this.in&&(Math.hypot(this.in.x||0,this.in.z||0)>.2||this.in.guard)))){if(f.hero&&m.next)f.chain=[f.m,.35];if(f.pinned)f.pinned=false;f.m=null;f.t=0;f.dodged=false;}}
  shoot(f,m){const T=f.hero?f.lock||this.ahead(f):f.tgt,a=T?Math.atan2(T.x-f.x,T.z-f.z):f.yaw,n=m.shots||1;for(let i=0;i<n;i++){const y=a+(i-(n-1)/2)*(m.spread||0);this.bolts.push({id:uid++,x:f.x+Math.sin(y)*.7,z:f.z+Math.cos(y)*.7,yaw:y,by:f,to:T,v:m.power||f.w.set==='bow'&&f.m==='shot'?m.power?34:27:f.hero?15:f.boss?11.5:9.5,t:0,arrow:f.w.set==='bow'&&(f.m==='shot'||f.m==='draw'),react:m.react,dmg:f.w.set==='bow'&&f.m!=='throw'?m.power||1:f.hero?f.stats.spell/f.dmg:m.dmg||1});}this.say('shoot',{f});}
  // ---- trouble on the ground: a ring that shows where, then goes off, and what it leaves behind (gas, frost, fire). kind is for the eye
  lay(by,x,z,o={}){const h={id:uid++,by,side:by?by.side:1,x,z,r:1.7,wait:1.1,life:0,dmg:1,kind:'bomb',t:0,...o};this.haz.push(h);this.say('mark',{x,z,h});return h;}
  hazards(dt){this.haz=this.haz.filter(h=>{const t0=h.t;h.t+=dt;if(h.t<h.wait)return true;const in_=this.f.filter(e=>e.side!==h.side&&e.hp>0&&Math.hypot(e.x-h.x,e.z-h.z)<h.r+e.R*.5);
      if(t0<h.wait){this.say('boom',{x:h.x,z:h.z,h});if(h.dmg&&h.by&&h.by.hp>0)for(const e of in_){if(fireproof(e,h))continue;if(this.strike({...h.by,x:h.x,z:h.z,w:h.by.w},e,{dmg:h.dmg,poise:h.poise||30,ring:1,heavy:h.heavy})==='miss')e.lucky=1;}}
      if(h.life)for(const e of in_){if(h.slow)e.slowT=.25;if(h.grab&&!e.held){e.held=1;e.slowT=1.3;}if(h.dot&&!fireproof(e,h)&&!(e.m&&MOVES[e.m].safe)){e.hp=Math.max(e.hero?1:0,e.hp-h.dot*dt);if(e.hero)this.say('burn',{f:e,h});}}
      return h.t<h.wait+h.life;});}
  // what each of Gotham's rogues does that nobody else does
  trick(f,T){const R=()=>this.rnd(),k=f.F.trick,a0=R()*2*PI,far=f.raged?1.35:1;this.say('trick',{f,trick:k});if(widerTrick(k,f,T,R,far,(x,z,o)=>this.lay(f,x,z,o)))return;
    if(k==='fireworks')for(let i=0;i<Math.round(5*far);i++){const a=a0+i*2.4,r=i?1.6+R()*3.4:0;this.lay(f,T.x+Math.sin(a)*r,T.z+Math.cos(a)*r,{r:1.6,wait:.95+i*.17,dmg:.75,kind:'firework'});}
    else if(k==='question'){const h=f.home,n=6,safe=Math.floor(R()*n);for(let i=0;i<n;i++)if(i!==safe){const a=i/n*2*PI;this.lay(f,h[0]+Math.sin(a)*4.6,h[1]+Math.cos(a)*4.6,{r:2.7,wait:f.raged?1.5:2.0,dmg:1.15,kind:'question',poise:40});}this.lay(null,h[0]+Math.sin(safe/n*2*PI)*4.6,h[1]+Math.cos(safe/n*2*PI)*4.6,{side:f.side,r:2.7,wait:f.raged?1.5:2.0,dmg:0,kind:'answer'});}
    else if(k==='gas')for(let i=0;i<Math.round(3*far);i++){const a=a0+i*2.1,r=i?3+R()*2:0;this.lay(f,T.x+Math.sin(a)*r,T.z+Math.cos(a)*r,{r:2.4,wait:.8,life:7,dmg:0,dot:7,kind:'gas'});}
    else if(k==='roots')for(let i=0;i<Math.round(4*far);i++){const v=.55*i;this.lay(f,T.x+T.vx*v+(R()-.5)*1.2,T.z+T.vz*v+(R()-.5)*1.2,{r:1.35,wait:.9+i*.28,life:2.4,dmg:.6,slow:1,grab:1,kind:'roots'});}
    else if(k==='frost'){const a=Math.atan2(T.x-f.x,T.z-f.z);for(const s of f.raged?[-.42,0,.42]:[0])for(let i=1;i<=7;i++)this.lay(f,f.x+Math.sin(a+s)*i*1.7,f.z+Math.cos(a+s)*i*1.7,{r:1.15,wait:.55+i*.09,life:4.5,dmg:.7,slow:1,kind:'frost'});}
    else if(k==='quake'){for(let q=0;q<(f.raged?3:2);q++)for(let i=0;i<8+q*4;i++){const n=8+q*4,a=i/n*2*PI+q*.3;this.lay(f,f.x+Math.sin(a)*(2.4+q*2.3),f.z+Math.cos(a)*(2.4+q*2.3),{r:1.15,wait:.8+q*.42,dmg:.9,poise:45,kind:'quake'});}}
    else if(k==='call')this.say('call',{f,n:f.raged?2:1});}
  ahead(f){return this.alive(1-f.side).filter(e=>this.dist(e,f)<18&&Math.abs(wrap(Math.atan2(e.x-f.x,e.z-f.z)-f.yaw))<.6).sort((a,b)=>this.dist(a,f)-this.dist(b,f))[0]||null;}
  fly(dt){this.bolts=this.bolts.filter(b=>{b.t+=dt;if(b.to&&b.to.hp>0&&b.t<.8)b.yaw+=cl(wrap(Math.atan2(b.to.x-b.x,b.to.z-b.z)-b.yaw),-dt*.9,dt*.9);b.x+=Math.sin(b.yaw)*b.v*dt;b.z+=Math.cos(b.yaw)*b.v*dt;
      for(const e of this.f)if(e.side!==b.by.side&&e.hp>0&&Math.hypot(e.x-b.x,e.z-b.z)<e.R+(b.cut?.95:.22)){if(b.cut){if(!b.cut.includes(e.id)){b.cut.push(e.id);this.strike({...b.by,x:b.x-Math.sin(b.yaw),z:b.z-Math.cos(b.yaw),w:b.by.w},e,{dmg:b.dmg,poise:26,ring:1});this.say('cut',{f:e});}continue;}if(e.quenchT>0){this.say('quench',{x:b.x,z:b.z,f:e});return false;}const r=this.strike({...b.by,x:b.x-Math.sin(b.yaw),z:b.z-Math.cos(b.yaw),w:b.by.w},e,{dmg:b.dmg,poise:14,ring:1,react:b.react});if(r==='miss')return true;this.say('burst',{x:b.x,z:b.z,f:e});return false;}
      if(b.t>(b.life||2.6)||b.t>.15&&!this.open(b.x,b.z)){this.say('burst',{x:b.x,z:b.z});return false;}return true;});}
  // f.chain: a step on the stick between two blows does not lose his place in the combination
  heroStep(f,dt){if(f.chain&&(f.chain[1]-=dt)<=0||f.m&&f.chain)f.chain=null;const I=this.in||{},L=Math.hypot(I.x||0,I.z||0);if(f.lock&&(f.lock.hp<=0||this.dist(f,f.lock)>26))f.lock=null;
    if(f.want){f.want[2]-=dt;if(f.want[2]<=0)f.want=null;else if(this.can(f)){const [k,d]=f.want;f.m=f.m&&MOVES[f.m].next?f.m:null;this.act(k,d);return;}}
    const m=f.m&&MOVES[f.m];f.guard=!!(I.guard&&f.shield&&!f.m&&f.sp>0);f.run=!!(I.run&&!I.back&&L>.5&&!f.m&&f.sp>0&&!f.guard);if(m&&!m.slow)return;
    f.slowT=Math.max(0,(f.slowT||0)-dt);if(!f.slowT)f.held=0;const v=f.speed*(f.slowT?.42:1)*(m?m.slow:1)*(f.guard?.42:f.run?1.32:I.back&&!f.lock?.5:f.lock?.72:.86)*Math.min(1,L)*(.9+.1*f.stats.light)*(f.wingT>0?1.34:1);
    if(L>.12){const a=Math.atan2(I.x,I.z);this.move(f,I.x/L*v*dt,I.z/L*v*dt);if(!f.lock||f.run)this.turn(f,I.back&&!f.run?wrap(a+PI):a,dt*11);}   // back: S on the keyboard, he keeps his face to what is in front of him
    if(f.lock&&!f.run)this.turn(f,Math.atan2(f.lock.x-f.x,f.lock.z-f.z),dt*10);}
  // ---- how they think: see him, close in, circle while another has the turn, strike, step back
  think(f,dt){if(cower(this,f,dt))return;const A=f.ai,F=f.F,foes=this.alive(1-f.side);let T=null,D=1e9;for(const e of foes){const d=this.dist(f,e)*(e.hero?1:1.15);if(d<D&&(d<F.see*(A.st==='idle'?1:1.7))){D=d;T=e;}}
    if(!T){f.tgt=null;if(f.side===0){const h=this.hero;if(F.powers&&keepUp(this,f))return;if(h&&this.dist(f,h)>3.2)this.walkTo(f,h.x,h.z,dt,1.4);return;}if(A.st!=='idle'){A.st='idle';A.t=2;}if(this.dist(f,{x:f.home[0],z:f.home[1]})>1)this.walkTo(f,f.home[0],f.home[1],dt,.7);else if((A.t-=dt)<0){A.t=2+this.rnd()*4;A.look=f.yaw+(this.rnd()-.5)*2;}else if(A.look!=null)this.turn(f,A.look,dt);return;}
    if(A.st==='idle'&&f.side===1){const seen=Math.abs(wrap(Math.atan2(T.x-f.x,T.z-f.z)-f.yaw))<1.25||D<4.5;if(!seen||!this.sight(f,T)||D>F.see)return;this.wake(f);}
    f.tgt=f.m&&f.aim&&f.aimM===f.m&&F.style?f.aim:T;D=this.dist(f,T);A.t-=dt;if(f.m)return;const to=Math.atan2(T.x-f.x,T.z-f.z);if(f.side===0&&F.style&&famThink(this,f,T,D,to,dt))return;this.turn(f,to,dt*(f.boss?4:3.4));
    if(F.powers&&f.side===0&&powers(this,f,T,D,to,dt))return;
    if(f.boss&&!f.raged&&f.hp<f.max*F.phase){f.raged=true;f.speed*=1.15;this.say('rage',{f});A.t=.3;}
    if(F.trick&&A.st!=='idle'&&(f.tt=(f.tt??F.trickT*.35)-dt)<=0){f.tt=F.trickT*(f.raged?.72:1)*(.85+this.rnd()*.3);this.trick(f,T);this.go(f,F.trickM||'lob',to);f.m&&(f.show=1);A.t=1.2;return;}
    const busy=this.f.filter(o=>o!==f&&o.side===f.side&&o.m&&MOVES[o.m].dmg).length,crowd=T.side===0&&T.F&&T.F.crowd||0,turnOk=f.boss||busy<(crowd||2);
    if(A.t<=0&&turnOk&&Math.abs(wrap(to-f.yaw))<.6){const gap=D-T.R,all=[...F.moves,...(f.raged?F.rage:[])].filter(q=>gap>=q[2]*(f.scale||1)&&gap<=q[3]*(f.scale||1));if(all.length){let n=all.reduce((a,q)=>a+q[1],0)*this.rnd();for(const q of all){n-=q[1];if(n<=0){this.go(f,q[0],to);A.t=lenOf(MOVES[q[0]])+F.rest[0]+(F.rest[1]-F.rest[0])*this.rnd()*(f.raged?.6:1);return;}}}}
    const K=F.keep,near=(K?K[0]:turnOk?F.near||1.35:(F.near||1.35)+(crowd?.8:2.05))*(f.scale||1),far=K?K[1]:near+1;
    if(D>far||A.t<=0&&!K&&D>near)this.walkTo(f,T.x,T.z,dt,haste(f,D,dt));else if(D<near*.8&&(K||!turnOk||A.t>.4))this.move(f,-Math.sin(to)*f.speed*.55*dt,-Math.cos(to)*f.speed*.55*dt);
    else{if(this.rnd()<dt*.35)A.side*=-1;this.move(f,Math.cos(to)*A.side*f.speed*.36*dt,-Math.sin(to)*A.side*f.speed*.36*dt);}}
  walkTo(f,x,z,dt,k=1){const p=this.path?this.path(f,x,z):null,tx=p?p[0]:x,tz=p?p[1]:z,a=Math.atan2(tx-f.x,tz-f.z);if(!f.tgt)this.turn(f,a,dt*4);const v=f.speed*k*dt;const ox=f.x,oz=f.z;this.move(f,Math.sin(a)*v,Math.cos(a)*v);if(Math.hypot(f.x-ox,f.z-oz)<v*.2){f.slide=(f.slide||1);this.move(f,Math.cos(a)*f.slide*v,-Math.sin(a)*f.slide*v);if(this.rnd()<dt*.8)f.slide*=-1;}}
}
// ---- what a win brings
export function loot(rec,f,rnd=Math.random){const F=f.F,n=c=>Math.round(c[0]+(c[1]-c[0])*rnd()),o={xp:F.xp,crowns:F.crowns?n(F.crowns):0,mats:{}};if(f.boss){o.mats={ore:4,star:2,ember:1};const s=Object.entries(SETS).find(([,v])=>v.boss===f.kind);if(s&&!rec.sets[s[0]])o.set=s[0];const w=Object.keys(WEAPONS).find(k=>WEAPONS[k].boss===f.kind);if(w&&rec.weapons[w]==null){rec.weapons[w]=0;o.arm=w;}rec.bosses[f.kind]=(rec.bosses[f.kind]||0)+1;}else if(rnd()<.34)o.mats.ore=1;else if(rnd()<.07)o.mats.star=1;
  rec.crowns+=o.crowns;for(const m in o.mats)rec.mats[m]=(rec.mats[m]||0)+o.mats[m];if(o.set)rec.sets[o.set]=1;o.up=gain(rec,o.xp);return o;}

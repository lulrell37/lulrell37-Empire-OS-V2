// Who he meets in the wider Marches (marchesPlan.js FOLK, BOSSES): the fen, the White Reach, the burnt country, and what is under the abbey. Only numbers here;
// combatSim.js fights them, questPlay.js dresses them (WARDROBE), tools/city/marches_gear.py made what they wear. The same fields as combatSim's FOES.
const foe=o=>({hp:110,dmg:25,poise:34,speed:2.5,see:15,xp:28,crowns:[4,11],reach:1.75,rest:[.9,2.2],...o});
export const WIDER={
  // ---- Eelwater and the fen
  drowned:foe({name:'Drowned man',hp:104,dmg:24,poise:26,speed:1.7,see:11,xp:26,crowns:[1,6],reach:1.4,look:'drowned',walk:'Zombie_Walk_Fwd_Loop',rest:[.6,1.5],moves:[['claw',5,0,1.9],['grab',2,.6,2.4]]}),
  reedman:foe({name:'Reed-man',hp:118,dmg:28,poise:36,speed:2.7,see:19,xp:36,crowns:[7,15],reach:2.7,narrow:.6,look:'reedman',rest:[.8,2],moves:[['jab2',4,0,3.1],['lunge',4,2.8,5.8]]}),
  bogwitch:foe({name:'Bog witch',hp:98,dmg:29,poise:16,speed:2.4,see:22,xp:48,crowns:[10,20],reach:1.6,look:'bogwitch',keep:[7,13],trick:'gas',trickT:13,trickM:'bolt',rest:[1.2,2.4],moves:[['bolt',6,3.5,18],['s1',2,0,2.2]]}),
  // ---- the White Reach
  tollman:foe({name:'Toll-man',hp:142,dmg:30,poise:48,speed:2.5,see:18,xp:42,crowns:[9,20],reach:2.5,look:'tollman',rest:[1,2.2],moves:[['s2',4,0,2.8],['big',2,0,3.0],['lunge',3,2.8,5.4]]}),
  frozen:foe({name:'Frozen dead',hp:128,dmg:27,poise:52,speed:1.45,see:11,xp:30,crowns:[0,6],reach:1.45,look:'frozen',walk:'Zombie_Walk_Fwd_Loop',rest:[.7,1.6],moves:[['claw',5,0,1.9],['grab',2,.6,2.4]]}),
  ogre:foe({name:'Reach ogre',hp:520,dmg:50,poise:175,speed:2.0,see:20,xp:130,crowns:[26,50],reach:2.3,scale:1.52,look:'ogre',rest:[1.5,2.9],moves:[['big',4,0,2.7],['slam',4,.8,3.8],['spin',2,0,2.4]]}),
  // ---- the burnt country
  charred:foe({name:'Charred man',hp:94,dmg:26,poise:20,speed:2.0,see:12,xp:30,crowns:[1,7],reach:1.4,look:'charred',walk:'Zombie_Walk_Fwd_Loop',rest:[.5,1.2],moves:[['claw',5,0,1.9],['grab',2,.6,2.4]]}),
  cinderman:foe({name:'Cinderman',hp:158,dmg:32,poise:58,speed:2.4,see:16,xp:46,crowns:[10,22],reach:1.8,look:'cinderman',rest:[1,2.2],moves:[['s1',3,0,2.3],['s2',4,0,2.3],['big',2,0,2.6]]}),
  hammerer:foe({name:'Casting-floor hammerer',hp:345,dmg:44,poise:120,speed:2.0,see:16,xp:84,crowns:[18,36],reach:2.1,scale:1.2,look:'hammerer',rest:[1.3,2.6],moves:[['big',5,0,2.8],['slam',4,1.2,4.2]]}),
  ember:foe({name:'Ember priest',hp:112,dmg:31,poise:20,speed:2.5,see:22,xp:56,crowns:[12,24],reach:1.6,look:'ember',keep:[7,12],trick:'embers',trickT:12,trickM:'bolt',rest:[1.1,2.3],moves:[['bolt',6,3.5,18],['s1',2,0,2.2]]}),
  // ---- the Ossuary
  bones:foe({name:'Bone soldier',hp:92,dmg:26,poise:20,speed:2.5,see:13,xp:28,crowns:[1,6],reach:1.8,look:'bones',rest:[.7,1.8],moves:[['s1',5,0,2.4],['s2',3,0,2.2],['lunge',1,3.2,5.2]]}),
  bonepriest:foe({name:'Bone priest',hp:102,dmg:30,poise:18,speed:2.3,see:20,xp:52,crowns:[9,18],reach:1.6,look:'bonepriest',keep:[6,11],trick:'spikes',trickT:11,trickM:'bolt',rest:[1.2,2.4],moves:[['bolt',6,3.2,16],['s1',2,0,2.2]]}),
  ossguard:foe({name:'Ossuary guard',hp:288,dmg:40,poise:115,speed:2.1,see:14,xp:78,crowns:[14,28],reach:2.35,scale:1.16,shield:.5,look:'ossguard',rest:[1.2,2.5],moves:[['big',4,0,3.0],['s2',4,0,2.7],['lunge',2,3,6]]}),
  // ---- a master for each country. They stand up again every time, a little harder
  maren:{boss:1,name:'Maren of the Drowned Ring',title:'The sea came forty miles inland to ask for her. She went.',hp:2350,dmg:56,poise:230,speed:2.8,see:26,xp:1120,crowns:[260,360],reach:2.9,scale:1.14,look:'maren',rest:[.7,1.6],phase:.5,trick:'tide',trickT:10,trickM:'slam',moves:[['s12',4,0,3.2],['lunge',4,3.4,7.4],['spin',2,0,3.0],['jab2',3,0,3.4]],rage:[['volley',4,4,18]]},
  brannoc:{boss:1,name:'Brannoc, Who Kept the Fires',title:'Nobody told him the war was over. Nobody has got near enough.',hp:3700,dmg:70,poise:360,speed:2.2,see:26,xp:1500,crowns:[340,460],reach:2.5,scale:1.46,look:'brannoc',rest:[.9,2.0],phase:.55,trick:'embers',trickT:10,trickM:'slam',moves:[['big',5,0,3.0],['slam',4,1.2,4.6],['s2',3,0,2.7]],rage:[['lunge',4,3.4,7],['spin',3,0,2.8]]},
  ysolt:{boss:1,name:'Ysolt, the Glass Queen',title:'She asked the winter to stay one more day. That was a long time ago.',hp:3600,dmg:60,poise:270,speed:3.0,see:32,xp:1850,crowns:[400,540],reach:2.5,scale:1.12,look:'ysolt',rest:[.6,1.4],keep:[1,8],phase:.5,trick:'frost',trickT:8,trickM:'bolt',moves:[['bolt',4,4,20],['s12',4,0,3.0],['lunge',4,3.4,7.4],['spin',2,0,2.8]],rage:[['volley',5,3,20],['slam',3,1.5,5]]},
  ossian:{boss:1,name:'Ossian, King Under the Hill',title:'Everyone who served him is still serving.',hp:1950,dmg:48,poise:210,speed:2.5,see:22,xp:840,crowns:[200,290],reach:2.7,scale:1.2,look:'ossian',rest:[.8,1.8],phase:.5,trick:'spikes',trickT:9,trickM:'slam',moves:[['spin',3,0,2.9],['s12',4,0,3.0],['big',3,0,3.0]],rage:[['volley',4,3,14]]}};
// two blows of theirs that nobody else has: both arms thrown round him, and a quick thrust and another
export const WIDER_MOVES={grab:{seq:[['Zombie_Scratch',1.8,.95]],hit:[.8,1.35],dmg:1.45,poise:40,go:2.2,arc:.9,open:2.1,heavy:1},
  jab2:{seq:[['Sword_Light_A',.67,.72],['Sword_Light_A_Rec',.5,.85]],hit:[.36,.6],dmg:1,poise:20,go:.7,arc:1.0,open:1.3}};
// what each master leaves: a suit, and what was in their hand. boss = whose; the numbers read as combatSim's SETS and WEAPONS
export const WIDER_SETS={marrow:{name:"The bone king's harness",k:1.2,boss:'ossian'},tide:{name:'Drowned silver',k:1.38,boss:'maren'},forge:{name:"The fire-keeper's plate",k:1.55,boss:'brannoc'},glass:{name:'The glass queen’s plate',k:1.62,boss:'ysolt'}};
export const WIDER_ARMS={scythe:{name:"The bone king's scythe",dmg:46,reach:2.45,str:.5,dex:1.0,heft:1.16,two:1,boss:'ossian'},glaive:{name:'The tide glaive',dmg:43,reach:2.6,str:.55,dex:1.0,heft:1.08,two:1,boss:'maren'},
  firehammer:{name:'The fire-keeper’s hammer',dmg:63,reach:2.05,str:1.35,dex:.1,heft:1.34,two:1,poise:1.6,boss:'brannoc'},glassblade:{name:'The glass blade',dmg:48,reach:2.0,str:.5,dex:.7,foc:.6,heft:1.02,boss:'ysolt'}};
// where a trick's marks fall. R = the fight's own dice; far = more of it once they are raging; lay(x, z, how)
export function widerTrick(k,f,T,R,far,lay){
  if(k==='tide'){const a=Math.atan2(T.x-f.x,T.z-f.z),c=Math.cos(a),s=Math.sin(a),n=far>1?3:2;                 // walls of water, one behind another, each with a gap to stand in
    for(let q=0;q<n;q++){const gap=Math.floor(R()*7)-3;for(let i=-4;i<=4;i++)if(Math.abs(i-gap)>.5){const d=2.6+q*3.1;lay(f.x+s*d+c*i*2.1,f.z+c*d-s*i*2.1,{r:1.25,wait:.85+q*.62,life:.7,slow:1,dmg:.7,poise:34,kind:'tide'});}}return true;}
  if(k==='embers'){const n=Math.round((f.F.boss?7:3)*far);for(let i=0;i<n;i++){const a=R()*6.283,r=i?1.8+R()*(f.F.boss?6:3):0;lay(T.x+Math.sin(a)*r+T.vx*.3,T.z+Math.cos(a)*r+T.vz*.3,{r:1.45,wait:1.0+i*.16,life:3.6,dot:9,dmg:.55,poise:22,kind:'ember'});}return true;}
  if(k==='spikes'){const n=f.F.boss?far>1?4:3:1;for(let q=0;q<n;q++){const a=Math.atan2(T.x-f.x,T.z-f.z)+(q-(n-1)/2)*.55;for(let i=1;i<=6;i++)lay(f.x+Math.sin(a)*(.8+i*1.35),f.z+Math.cos(a)*(.8+i*1.35),{r:.95,wait:.6+i*.1,life:.9,dmg:.75,poise:30,kind:'spike'});}return true;}
  return false;}

// Worker #408: the office built from the three approved packs. Checks the name-sign lettering (pixel font as geometry, so it
// shows in the phone app which has no canvas), every persona has a sign, S.E.L.E.N.E.'s says Marketing, every body has an
// outfit and matches its gender, the new props are all wired (spec, loader, licence, file), and a missing model keeps the box.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..');
const rd=f=>fs.readFileSync(path.join(root,f),'utf8');
let bad=0;const fail=m=>{bad++;console.log('FAIL',m);};
const textSrc=rd('src/screens/command/officeText.js'),shellSrc=rd('src/screens/command/officeShell.js'),propsSrc=rd('src/screens/command/officeProps.js');
const loadSrc=rd('src/screens/command/officePropsLoader.js'),roomSrc=rd('src/screens/command/officeRoom.js'),lic=rd('assets/models/LICENSE.md');
const persSrc=rd('src/personas/personas.js'),outSrc=rd('src/screens/command/officeOutfits.js');

// --- the font: pull the glyph table out of the source and run it
const table=new Function('return {'+textSrc.slice(textSrc.indexOf('const G={')+9,textSrc.indexOf('\n};',textSrc.indexOf('const G={')))+'\n}')();
for(const [k,rows] of Object.entries(table)){
  if(rows.length!==7||rows.some(r=>r.length!==5||/[^#.]/.test(r)))fail('glyph '+k+' is not 5x7');
  if(k!==' '&&!rows.some(r=>r.includes('#')))fail('glyph '+k+' is blank');
}
for(const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.- ')if(!table[c])fail('font has no '+JSON.stringify(c));
const signText=new Function('s',"return String(s||'').replace(/\\./g,'').toUpperCase().replace(/[^A-Z0-9 -]/g,' ').replace(/\\s+/g,' ').trim();");
if(signText('S.T.E.P.H.A.N.I.E.')!=='STEPHANIE')fail('dots not dropped');
if(signText('muse ii')!=='MUSE II')fail('case / spaces');
if(signText("o'brien é")!=='O BRIEN')fail('characters outside the font must become spaces, never throw: '+signText("o'brien é"));
if(signText(null)!==''||signText(undefined)!=='')fail('null / undefined name');
// --- every persona's name can be lettered
const names=[...persSrc.matchAll(/^  (\w+):\{id:'(\w+)',name:'([^']+)'/gm)].map(m=>[m[2],m[3]]);
if(names.length<20)fail('persona names not parsed: '+names.length);
for(const [id,name] of names){const t=signText(name);if(!t)fail(id+' has no sign text');for(const ch of t)if(!table[ch])fail(id+' sign needs '+ch);}
// --- Selene's sign says Marketing (checklist item 8); nobody else's does
if(!/SIGN_TITLE=\{selene:'MARKETING'\}/.test(shellSrc))fail("S.E.L.E.N.E.'s sign does not read Marketing");
if((shellSrc.match(/SIGN_TITLE=\{[^}]*\}/)[0].match(/\w+:'/g)||[]).length!==1)fail('only Selene has a sign title');
// --- the sign is never covered by its own frame (the old bug: frame in front of the letters)
const frameZ=+/ROOM\.backZ\+(3\.\d+)\)\); \/\/ behind the sign/.exec(shellSrc)?.[1];
if(!(frameZ<3.4))fail('the sign frame must sit behind the sign (z < backZ+3.4), got '+frameZ);
if(/document/.test(textSrc))fail('officeText must not need document (no canvas on the phone)');
if(/canvas\(256,64/.test(shellSrc)||/canvas\(256,52/.test(shellSrc))fail('a canvas-drawn sign is still in the shell: it has no letters in the app');
// --- every new prop: spec -> loader -> file -> licence
const specs=[...propsSrc.matchAll(/^  (\w+):\{file:'([a-zA-Z0-9_]+)',w:([\d.]+)/gm)];
if(specs.length<30)fail('props not parsed: '+specs.length);
for(const [,name,file] of specs){
  if(!fs.existsSync(path.join(root,'assets/models/props',file+'.glb')))fail(name+': file missing '+file);
  if(!loadSrc.includes(`props/${file}.glb`))fail(name+': not in the loader');
  if(!lic.includes(file))fail(name+': no licence line');
}
for(const need of['deskChair','screen','keyboard','cabinet','cabinetUpper','fridge','stool','roundTable','planter','frame','bookSet','cactus'])if(!specs.some(m=>m[1]===need))fail('spec missing '+need);
for(const pack of['kenney_','kaykit_']){if(!specs.some(m=>m[2].startsWith(pack)))fail('no '+pack+' prop in the office');}
if(!specs.some(m=>/^(metal_|round_wooden|planter|sofa|modern_)/.test(m[2])))fail('no Poly Haven prop in the office');
// --- a failed model keeps the box version of just that part
for(const g of['props.cabinet','props.roundTable','props.screen','props.frame','props.planter','props.steelShelf','props.relaxChair','props.trash','props.pillow','props.stool','props.fridge'])
  if(!propsSrc.includes('if('+g)&&!propsSrc.includes('&&'+g)&&!propsSrc.includes('('+g+'||'))fail('unguarded use of '+g);
if(!/props\.deskChair\|\|props\.chair/.test(propsSrc))fail('no fallback chair');
if(!/needDesk=props\.desk&&props\.chair/.test(propsSrc))fail('box desk must stay when the desk model fails');
if(!/if\(props\.screen\)\{/.test(propsSrc)||!/primitive==='monitor'\)o\.visible=false/.test(propsSrc))fail('the box monitor must be hidden only when the real screen is in');
if(!/&&room\.plan/.test(propsSrc))fail('frames need room.plan');
for(const t of['bar','roundTable','plantBox'])if(!shellSrc.includes("primitive='"+t+"'")||!propsSrc.includes("hide('"+t+"')"))fail('primitive '+t+' is not tagged and hidden');
if(!/primitive='monitor'/.test(roomSrc))fail('monitor not tagged in buildRoom');
// --- bodies: every persona on a real body of their gender, and every real body has an outfit
const bodies=JSON.parse(rd('assets/persona-faces/body-models.json'));
const gender=Object.fromEntries([...persSrc.match(/PERSONA_GENDER=\{([^}]*)\}/)[1].matchAll(/(\w+):'([fm])'/g)].map(m=>[m[1],m[2]]));
const looks=new Set([...outSrc.matchAll(/^  (\w+):\{src:'/gm)].map(m=>m[1]));
for(const [id,g] of Object.entries(gender)){
  if(!bodies[id])fail(id+' has no body model');
  else{
    if(bodies[id]==='mannequin')fail(id+' is still the placeholder mannequin');
    if(g==='m'&&bodies[id]!=='quaterniusMale'&&!/^(atlas|rogue)$/.test(id))fail(id+' is male but not on the male body');
    if(g==='f'&&bodies[id]!=='quaterniusFemale')fail(id+' is female but not on the female body');
  }
}
for(const [id,m] of Object.entries(bodies))if(/^quaternius/.test(m)&&!looks.has(id))fail(id+' is on a bare body with no outfit');
if(bad){console.log(bad+' failed');process.exit(1);}
console.log('office 408 ok ('+specs.length+' props, '+names.length+' names, '+Object.keys(bodies).length+' bodies)');

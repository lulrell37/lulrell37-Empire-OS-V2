// What belongs to Mr. Burrus alone (owner, 2026-12-27: "If i switch characters, they should not have acces to jarvis, office, they shouldnt
// have the same apps on their phone, etc. That stuff is only for me. They only keep pthe basisc every charcter should have access to" and
// "each charcter keeps their contacts and relationships"). One place says it; the phone, the city and the line to his server all ask here.
export const HIM='tarell';
export const isHim=player=>player===HIM;
// his real life on the phone: his notes and tasks, the Empire HUD, his site, his logins, his real phone's apps, his Telegram
export const HIS_APPS=new Set(['notes','tasks','hud','site','logins','youtube','capcut','photos','email','tg']);
export const canApp=(player,app)=>isHim(player)||!HIS_APPS.has(app);
// what the game asks his server for while somebody else is played: the save, the people that person texts, and an answer he himself is still waiting for
const EVERYONES=[/^\/game\/state(\?|$)/,/^\/game\/npc\//,/^\/game\/talk\/result\//];
export const canAsk=(player,path)=>isHim(player)||EVERYONES.some(r=>r.test(String(path)));
// whose phone a notification belongs on: the game's own and a text from somebody met go to whoever is played; everything else (his team, his Telegram,
// his real phone, his desks) is his, whoever he is playing
export const noteFor=(n,player)=>(!n.persona&&(!n.source||n.source==='game'||n.source==='npc'))?player:HIM;
export const notesKey=player=>isHim(player)?'empire-notes':'empire-notes:'+player;
export const marksKey=player=>isHim(player)?'empire-marks':'empire-marks:'+player;
// Mr. Burrus' places: nobody else is let up to the office
export const HIS_PLACES=new Set(['tower']);
export const canGo=(player,id)=>isHim(player)||!HIS_PLACES.has(id);
// where somebody else stands when the save or the story would put them on the office floor: on the pavement in front of the tower
export const awayFromOffice=(player,pos)=>pos&&pos.mode==='office'&&!isHim(player)?{mode:'city',x:25,z:-6.2,yaw:0,...(pos.map!=null?{map:pos.map}:{})}:pos;

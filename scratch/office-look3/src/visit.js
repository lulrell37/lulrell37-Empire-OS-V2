// Going to someone's house, like The Sims (owner, 2026-12-21: "i should have to knock to go into someones house… in sims you knock but you
// can go in anyones house"). He always knocks; then he can always go in. Pure rules, no three.js (test-visit.mjs): who comes to the door
// and what they say. How they feel about him changes the words, never whether he gets in.
export const ASLEEP=h=>h>=23||h<6;
// members: [{id,name,home (in the house now),stage,rel:{friend,family}}] -> who comes: a grown-up first, the one who likes him most
export function answers(members){const home=members.filter(m=>m.home&&!['baby','toddler'].includes(m.stage));
  const grown=home.filter(m=>m.stage!=='child');return (grown.length?grown:home).slice().sort((a,b)=>b.rel.friend-a.rel.friend)[0]||null;}
export function line(w,hour){if(!w)return 'Nobody comes to the door. It’s open, so you let yourself in.';const r=w.rel;
  if(ASLEEP(hour))return r.friend<=-25?'“It’s the middle of the night… fine. Come in.”':'“It’s late… you all right? Come in.”';
  if(r.friend<=-25)return '“Oh. It’s you.” They step aside and let you in.';
  if(r.family)return '“Hey! Come on in, you don’t have to stand out here.”';
  if(r.friend>=50)return '“Look who it is. Come on in!”';if(r.friend>=20)return '“Oh, hey. Come in, come in.”';
  return '“Hi there. Come on in.”';}

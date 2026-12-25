// How the families stand with each other (owner, 2026-12-22: "make sure the families have relationships. Stephanie and Kobe are
// close"). No imports. The people themselves are in sim.js CANON; their faces and homes come with the people stage.
// [a, b, friendship -100..100, in a few words, (b to a when it is not the same both ways)]
export const TIES = [
  ['stephanie', 'koby', 92, 'Close. They smoke together and talk about everything.'],
  ['stephanie', 'elisa', 90, 'Mother and daughter, and best friends.'],
  ['stephanie', 'dion', 78, 'Her stepdad, and the one who showed up.'],
  ['stephanie', 'dina', 66, 'Family. Dina saves her a plate.'],
  ['stephanie', 'dino', 74, 'He thinks his big sister can build anything.'],
  ['stephanie', 'deandre', 64, 'Brother and sister, with the jokes to match.'],
  ['stephanie', 'malaysia', 95, 'Together, and each other’s calm.'],
  ['stephanie', 'india', 55, 'Easy company at every cookout.'], ['stephanie', 'imani', 48, 'Liz asks her a hundred questions about the lab.'],
  ['stephanie', 'isaiah', 70, 'His favorite lap.'],
  ['stephanie', 'mook', -85, 'She wants nothing to do with him.', -10, 'She is his daughter and he knows he lost her.'],
  ['elisa', 'mook', -90, 'She closed that door years ago.', -40, 'Still sore about how it ended.'],
  ['dion', 'mook', -80, 'One of Mook’s was killed on his watch. Dion is out of the game; Mook has not forgotten.'],
  ['koby', 'mook', -88, 'Beef. His crew killed one of Mook’s, back when Dion ran it.'],
  ['dion', 'koby', 88, 'Brothers. Dion raised him to take the seat.'],
  ['dion', 'elisa', 92, 'Married.'], ['dion', 'dina', 92, 'Married.'], ['elisa', 'dina', 80, 'Sister-wives who run the house together.'],
  ['dion', 'dino', 90, 'His little man.'], ['dion', 'deandre', 82, 'Proud of him, and lets him know.'], ['dina', 'dino', 94, 'Her baby.'], ['dina', 'deandre', 88, 'She still packs him food.'],
  ['elisa', 'dino', 72, 'She helped raise him.'], ['elisa', 'deandre', 68, 'She helped raise him.'], ['deandre', 'dino', 80, 'His big brother is his hero.'],
  ['koby', 'elisa', 62, 'In-laws who get along.'], ['koby', 'dina', 64, 'In-laws who get along.'], ['koby', 'deandre', 76, 'The uncle who shows up to everything.'], ['koby', 'dino', 78, 'Uncle Kobe always has something in his pocket.'],
  ['koby', 'india', 90, 'Together. She ran with the crew until Isaiah came.'], ['koby', 'imani', 66, 'She lives with them. He treats her like his own little sister.'], ['india', 'imani', 92, 'Sisters. India half raised her.'], ['imani', 'isaiah', 86, 'The aunt who lives down the hall.'], ['imani', 'dion', 45, 'Family by now.'], ['india', 'mook', -70, 'She was in the crew when it all started.'], ['koby', 'isaiah', 94, 'His son.'], ['india', 'isaiah', 95, 'Her son.'], ['dion', 'india', 58, 'Family.'], ['dion', 'isaiah', 76, 'His nephew.'],
  ['deandre', 'kiara', 90, 'Together.'], ['deandre', 'amara', 95, 'His daughter.'], ['kiara', 'amara', 95, 'Her daughter.'],
  ['kiara', 'kiana', 93, 'Twins. They finish each other’s sentences.'], ['kiara', 'denise', 86, 'Her mom did it all alone.'], ['kiana', 'denise', 84, 'Her mom did it all alone.'],
  ['kiara', 'hande', 86, 'Her baby sister.'], ['kiana', 'hande', 86, 'Her baby sister.'], ['hande', 'denise', 88, 'The youngest.'], ['hande', 'amara', 84, 'Her niece.'],
  ['marceline', 'tala', 95, 'Her daughter. Not by blood, and it makes no difference.', 95, 'Her mom.'], ['marceline', 'prisha', 88, 'Prisha is in her crew. She turned her herself.', 88, 'Marceline turned her. She stands by her.'],
  ['joaquin', 'caitlyn', 80, 'Married.'], ['joaquin', 'alysha', 80, 'His daughter. His wife doesn’t know.', 80, 'Her dad.'], ['joaquin', 'rubi', 45, 'They had an affair, and a daughter. His wife doesn’t know.'], ['rubi', 'alysha', 95, 'Her daughter.', 95, 'Her mom.'],
  ['joaquin', 'dion', 70, 'He produces at Dion’s label.'],
  ['deandre', 'kiana', 60, 'She checks on him, then teases him.'], ['deandre', 'denise', 52, 'He is winning her over.'], ['kiana', 'amara', 84, 'Her niece.'], ['denise', 'amara', 92, 'Her first grandbaby.'],
  ['dion', 'amara', 88, 'His first grandbaby.'], ['dina', 'amara', 92, 'Her first grandbaby.'], ['dina', 'kiara', 72, 'Already calls her daughter.'], ['malaysia', 'elisa', 70, 'Welcome at her table.'], ['malaysia', 'koby', 58, 'He approves.'],
];
const MAP = new Map(); for (const [a, b, f, how, f2, how2] of TIES) { MAP.set(a + '|' + b, { friend: f, how }); MAP.set(b + '|' + a, { friend: f2 ?? f, how: how2 || how }); }
export const tie = (a, b) => MAP.get(a + '|' + b) || null;
export const tiesOf = (id) => [...MAP].filter(([k]) => k.startsWith(id + '|')).map(([k, v]) => ({ id: k.slice(id.length + 1), ...v })).sort((x, y) => y.friend - x.friend);
// What someone starts from when he plays as them: added once on top of whatever that save already had. `bond` = the stage they share.
const LOVE = { married: 90, engaged: 80, steady: 75, dating: 45 };
export function kinStart(r, t, bond) { const c = (v) => Math.max(-100, Math.min(100, v)); return { friend: c((r.friend || 0) + t.friend), romance: Math.max(r.romance || 0, LOVE[bond] || 0), kin: true }; }

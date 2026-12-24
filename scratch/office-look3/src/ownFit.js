// His own Gotham clothes (owner, 2026-12-24: "this is my gotam outfit i should be able to change into. black glasses and a gas mask too. have it in the sui
// case and i can put it on when i go there"). The clothes are tools/characters/fit_gotham.py, the cap, glasses and mask tools/city/gotham_gear.py; harness.js
// lays them on his body. What he has on is kept in his Gotham record: r.own = wearing it, r.bits = {cap, shades, gas, sword} (0 = left off).
// The sword hangs on his left hip and is drawn with the right hand (harness.js draw()); it is his weapon there while he wears it (combatSim.js katana).
export const BITS={cap:['g_me_cap','🧢 Cap'],shades:['g_me_glasses','🕶 Black glasses'],gas:['g_me_gas','😷 Gas mask'],sword:['g_me_saya','🗡 Sword']};
export const has=(r,k)=>!(r.bits&&r.bits[k]===0);
export const ownKey=r=>Object.keys(BITS).map(k=>has(r,k)?1:0).join('');
// what harness.js hangs
export function ownWear(r,o={}){const p=[];for(const k of ['shades','gas'])if(has(r,k))p.push(BITS[k][0]);if(has(r,'sword')&&!o.r&&!o.bare)p.push('g_me_saya','g_me_hilt');return {garb:'fit_gotham',helm:has(r,'cap')?'g_me_cap':null,hair:1,look:'suit',parts:p,r:o.r||(p.includes('g_me_saya')?'g_me_sword':null),l:o.l||null};}
export const ownOpts=r=>r.own?[...Object.keys(BITS).map(k=>({label:`${BITS[k][1]}: ${has(r,k)?'on':'off'}`,k:'own:'+k})),{label:'👕 Change back',k:'own:off'}]:[{label:'🥾 Change into my outfit',k:'own:on'}];
// one tap of that menu: what is said, or null when it wasn't one
const arm=r=>{if(r.own&&has(r,'sword')){if(r.weapon!=='katana'){r.was=r.weapon;r.weapon='katana';}if(r.weapons.katana==null)r.weapons.katana=0;}else if(r.weapon==='katana'){r.weapon=r.was&&r.was!=='katana'?r.was:'fists';}};
export function ownAct(r,k){const t=act(r,k);if(t!=null)arm(r);return t;}
function act(r,k){if(!k||!k.startsWith('own:'))return null;const b=k.slice(4);if(b==='on'){r.own=1;return 'Black cap, chest bag, boots laced. This one is his.';}if(b==='off'){r.own=0;return 'Folded, and back in the case.';}if(!BITS[b])return null;r.bits={...(r.bits||{}),[b]:has(r,b)?0:1};return `${BITS[b][1]} ${r.bits[b]?'on':'off'}.`;}

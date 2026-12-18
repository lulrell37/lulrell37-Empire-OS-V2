// Quality switches read once from the address: ?q=low is the light mode (this 8 GB build machine, and the old automatic phone mode);
// ?shadows=1 turns the sun's shadows on even in low mode, so a check here can show what his tablet sees (owner, 2026-12-18:
// "give me side by side blender and in game").
const Q=typeof location!=='undefined'?new URLSearchParams(location.search):new URLSearchParams();
export const LOW=Q.get('q')==='low';
export const SHADOWS=!LOW||Q.get('shadows')==='1';

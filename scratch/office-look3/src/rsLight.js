// The light of the real-look street after dark: its lamps, wall lights, shop windows and signs, worked out where each point stands
// (owner's street, 2026-12-25: the lamps glowed but the stone, the paving and the leaves beside them stayed black). Only the materials
// handed to rsLight() carry it, only near this block, only at night: elsewhere the loop is never entered.
const L=[],add=(x,y,z,c,i,r)=>L.push({p:[x,y,z],c,i,r}),WARM=[1,.70,.40],SHOP=[1,.84,.62],SPOT=[1,.74,.44];
for(const [x,z] of [[93.5,-86.4],[93.5,-67.2],[106.5,-83.6],[106.5,-63.6],[106.5,-57.2]])add(x,3.95,z,WARM,46,17);
for(const z of [-82.82,-77.91,-73,-68.09,-63.18])add(111.9,3.5,z,SHOP,z===-73?26:34,8.5);
for(const z of [-83.55,-79.8,-70.2,-66.45])add(91.7,2.6,z,SHOP,7,5);
add(91.6,3.5,-75,SHOP,9,6);add(109.3,3.3,-73,SHOP,9,5.5);
for(let k=0;k<6;k++)add(109.95,3.35,-85.275+k*4.91,SPOT,3.2,4.2);
for(const u of [-10.35,-6.75,-2.85,2.85,6.75,10.35])add(91.45,3.2,-75-u,SPOT,3.2,4.2);
// The lamps themselves are worked out by lampLight.js since 2026-12-25 (every lamp in the game lights what is near it): this is East Avenue's list.
export const RS_LAMPS=L.map(l=>({p:l.p,i:l.i,R:l.r,c:l.c}));
export const rsLight=m=>m,rsLightAll=()=>{},rsNight=()=>{},rsNear=()=>{},rsHere=()=>false;

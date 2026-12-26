// The homes he can buy and live in (owner, 2026-12-26: "The properties that are livinable need to have values so you knkw what you can afford… Valuess need to be
// based of arae and home"). Every one is a real house on the map with an inside (neighbors.js builds it when he goes in). What it costs = what the kind of
// house is worth × what the area is worth, a little more or less for the house itself.
import {PROPERTY} from './sim.js';import {ESTATES} from './hillsAround.js';import {sales,doorOf,spot} from './eastsidePlan.js';
export const AREA={eastside:{name:'Eastside',rate:.5},suburbs:{name:'The Suburbs',rate:1},lakeside:{name:'Lakeside',rate:1.8},empirewood:{name:'Empire Hills',rate:4.4}};
export const KIND={deco:['Art Deco cottage',2,19500],ranch:['ranch house',3,27000],craftsman:['Craftsman bungalow',3,31000],conch:['porch house',3,36000],townhouse:['townhouse',3,39000],colonial:['Colonial',4,48000],farmhouse:['farmhouse',4,52000],mediterranean:['Spanish villa',4,58000],modern:['modern house',4,69000],
  lk_shingle:['shingle lake house',4,60000],lk_lodge:['timber lodge',4,66000],lk_glass:['glass house on the water',4,77000],hh_georgian:['Georgian estate',4,78000],hh_villa:['hillside villa',4,86000],hh_glass:['glass mansion',4,97000]};
const INSIDE={hh_georgian:'colonial',hh_villa:'mediterranean',hh_glass:'modern'};
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);return ((h^h>>>15)>>>0)/4294967296;};
export const valueOf=(area,design,key)=>{const k=KIND[design]||KIND.ranch;return Math.round(k[2]*(AREA[area]||AREA.suburbs).rate*(.93+hash(key+'v')*.16)/100)*100;};
const PICK={suburbs:14,lakeside:9};   // how many of an area's houses have somebody moving out
const cap=s=>s[0].toUpperCase()+s.slice(1);
// list: neighbors.houses(). -> {kind: {name, price, area, beds, live: {key, design, x, z, go, yaw}}}
export function market(list){const out={};
  for(const a of Object.keys(PICK)){const L=list.filter(q=>q.area===a&&KIND[q.design]).sort((p,q)=>hash(p.key)-hash(q.key)),seen={},take=[];
    // some of every kind first, so there is a cheap one and a dear one
    for(const q of L)if(!seen[q.design]&&take.length<PICK[a]){seen[q.design]=1;take.push(q);}for(const q of L)if(take.length<PICK[a]&&!take.includes(q))take.push(q);
    for(const q of take){const K=KIND[q.design];out['h_'+q.key]={name:`${cap(K[0])}, ${AREA[a].name}`,price:valueOf(a,q.design,q.key),area:a,beds:K[1],live:{key:q.key,design:q.design,x:q.x,z:q.z,go:q.go,yaw:q.yaw,ux:q.ux,uz:q.uz}};}}
  return out;}
export function eastside(){const o={};for(const l of sales()){const [x,z]=doorOf(l),go=spot(l,l.door*(l.w/2-.78),l.d/2+(l.back?3.8:1.9)),yaw=l.yaw?Math.PI:0;o[l.key]={key:l.key,design:'townhouse',x,z,go,yaw,ux:0,uz:Math.cos(yaw)};}return o;}
export function estates(nav){const o={};ESTATES.forEach((e,i)=>{if(!INSIDE[e.k])return;const s=Math.sin(e.yaw),c=Math.cos(e.yaw),n=nav.nearest(e.x+s*15,e.z+c*15,24);if(!n)return;const K=KIND[e.k],k='est_'+i;
  o[k]={name:`${cap(K[0])}, Empire Hills`,price:valueOf('empirewood',e.k,k),area:'empirewood',beds:K[1],live:{key:k,design:INSIDE[e.k],x:n[0],z:n[1],go:n,yaw:e.yaw,ux:s,uz:c}};});return o;}
let made='';
// puts them all on the list the life sim sells from. Called again when more of the houses have loaded
export function fillMarket(sim,list,nav){const v=list.length+'';if(v===made)return PROPERTY;made=v;const add={...market(list),...estates(nav)};for(const k in add)PROPERTY[k]=add[k];for(const [k,l] of Object.entries(eastside()))if(PROPERTY[k]){PROPERTY[k].live=l;PROPERTY[k].beds=3;}
  // what somebody owns stays theirs, whatever the list says now
  for(const p of sim.s.property){if(p.home&&!PROPERTY[p.kind])PROPERTY[p.kind]=p.home;}return PROPERTY;}
// the ones for sale to live in, dearest area last, cheapest first in each
export const livable=(sim)=>Object.entries(PROPERTY).filter(([k,d])=>d.live&&!sim.owned(k)).map(([kind,d])=>({kind,...d})).sort((a,b)=>a.price-b.price);

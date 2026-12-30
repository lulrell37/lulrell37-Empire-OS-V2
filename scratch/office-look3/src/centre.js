// THE ONE CIRCLE (owner, 2026-12-27: "There is one vircle. if its in the circle it loads if it isnt it doesnt. … That is the one and only rule. have anything out the circle at its simpler
// version"; "the distance sgould be based on my vharcter and alaways moving wth my charcater"). It stands round his character, on foot, riding or driving, never the camera. Whatever has its
// nearest edge inside is there in full detail; everything else is its simpler version, and the full one is out of memory. Nobody else has a distance of their own.
// CIRCLE is the one number, in metres ("use 44 meter for now"; 2026-12-28: "lets also lower circle to 22 instaed of 44"). ?circle=30 tries another.
import {Vector3} from 'three';import {FULL} from './full.js';
const Q=typeof location!=='undefined'?new URLSearchParams(location.search):new URLSearchParams();
export const CIRCLE=+Q.get('circle')||(FULL?300:22);   // 300 on a computer (full.js; owner, 2026-12-30: "lets do the 300 meter thing … anything oustside of that is not full detail")
export const GROW=Math.min(CIRCLE,50);   // what is grown blade by blade round him as he goes (grass, tufts, fine ground): never wider than this
const BACK=1.5;   // something on the line stays as it is until it is this much further off, so it never flickers
export const HIM=new Vector3();
// edge: metres from him to the nearest edge of it. was: it is in full detail now
export const inCircle=(edge,was)=>edge<CIRCLE+(was?BACK:0);
// from (px,pz) to the nearest edge of a w by d footprint that stands at (x,z), turned by yaw; (ox,oz) = where its middle is from the point it stands on
export function edgeOf(px,pz,x,z,yaw,w,d,ox=0,oz=0){const c=Math.cos(yaw||0),s=Math.sin(yaw||0),a=px-x,b=pz-z;return Math.hypot(Math.max(0,Math.abs(a*c-b*s-ox)-w/2),Math.max(0,Math.abs(a*s+b*c-oz)-d/2));}
// how far above or below him something y..y+h is. The office is 70 m over the street: while he was up there the street round the tower's foot was still loaded in full under him (2026-12-28). A few
// steps up or down don't count, so on the ground nothing changes. A thing that never says how high it stands is on the ground: that is only counted from the office (UP.office, main.js)
export const UP={office:false};
export const gapY=(y,h=0)=>{if(y==null){if(!UP.office)return 0;y=0;}const g=Math.max(0,HIM.y-y-h,y-HIM.y);return g>8?g:0;};
// a placed copy of a catalogue model: is it in the circle? Remembered on the copy itself (it.in)
export function near(it,g,px,pz){const o=g.anchors&&g.anchors.origin,s=it.s||1,sx=s*(it.sx||1);return it.in=inCircle(Math.hypot(edgeOf(px,pz,it.x,it.z,it.yaw,g.size[0]*Math.abs(sx),g.size[2]*s,o?-o[0]*sx:0,o?-o[2]*s:0),gapY(it.y,g.size[1]*s)),it.in);}
// which of a model's lighter files is its simpler version: 'least' = the lightest it has, 'lod' = the first lighter one
export const LEAST=Q.get('simple')!=='lod';

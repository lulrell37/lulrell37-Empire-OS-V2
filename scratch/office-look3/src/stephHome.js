// S.T.E.P.H.A.N.I.E.'s house by Mirror Lake and the laboratory under it, as places he can be in (stephIn.js, labIn.js). The house is built inside the real one on its
// lot (steph_house steps aside, the balcony and the roof terrace stay for the floors that stand on them); the lab is underground. The one way between them is the
// hidden elevator behind the bookcase in her study: pull the red book and the case swings out. Only she, Malaysia and Kayla go up to the house; everyone else lives
// down there (their people are places_b.js buildStephPeople).
import * as THREE from 'three';
import {buildLiveHome} from './dionHome.js';
import {stephPlan} from './stephIn.js';
import {labPlan} from './labIn.js';
import {STEPH,STEPH_DOOR} from './hillsLayout.js';
import {hang} from './estateProps.js';
import {LY} from './places_a.js';
export function buildStephHome(scene){const plan=stephPlan(),home=buildLiveHome(scene,plan,{lazy:true,ox:STEPH.x,oz:STEPH.z,y0:STEPH.floor,exit:{x:STEPH_DOOR.go[0],z:STEPH_DOOR.go[1],yaw:STEPH.yaw},yaw:STEPH.yaw+Math.PI,lid:[41.4,23.4],lids:2});
  const Y=home.floors[0].y,N=home.floors[0].nav,c=plan.spots.case,cx=STEPH.x+c[0],cz=STEPH.z+c[1];
  // the bookcase turns on its left edge, out into the study
  const W=1.71,pivot=new THREE.Group();pivot.name='steph-bookcase';pivot.position.set(cx-W/2,Y,cz);pivot.rotation.y=0;const hold=new THREE.Group();hold.position.x=W/2;hold.rotation.y=c[3];pivot.add(hold);home.floors[0].group.add(pivot);hang(hold,'stCase',cx,cz);
  const gap=v=>N.block(cx-.85,cz-.35,cx+.85,cz+.35,v);gap(0);
  const S=home.secret={open:false,a:0,left:0,toggle(v=true,secs=14){S.open=v;S.left=v?secs:0;gap(v?1:0);}};
  const t0=home.tick;home.tick=(dt,P)=>{t0(dt);if(!home.isInside&&!S.a)return;
    // it stays open while someone is in the lift or the doorway, then shuts by itself
    if(S.open){const near=P&&home.floor===0&&home.isInside&&Math.abs(P.x-cx)<1.6&&Math.abs(P.z-cz)<3;if(near)S.left=Math.max(S.left,4);else if((S.left-=dt)<=0)S.toggle(false);}
    const want=S.open?1:0;S.a+=(want-S.a)*Math.min(1,dt*2.4);if(!S.open&&S.a<.004)S.a=0;pivot.rotation.y=S.a*1.5;};
  return home;}
export function buildLabHome(scene){const home=buildLiveHome(scene,labPlan(),{lazy:true,ox:STEPH.x,oz:STEPH.z,y0:LY,exit:{x:STEPH_DOOR.go[0],z:STEPH_DOOR.go[1],yaw:STEPH.yaw},yaw:Math.PI,lid:[1,1],lids:0,live:false});home.door=null;
  // the pink button: every lamp goes pink for a while
  const t0=home.tick,lamps=[];home.root.traverse(o=>{if(o.isPointLight)lamps.push(o);});home.party=0;home.tick=(dt,P)=>{t0(dt,P);if(home.party<=0)return;home.party-=dt;if(home.party<=0){home.party=0;home.refresh();}else for(const l of lamps)l.color.setHSL(.91+.03*Math.sin(home.party*5),1,.6);};
  return home;}

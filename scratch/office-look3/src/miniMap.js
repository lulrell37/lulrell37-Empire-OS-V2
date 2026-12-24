// The mini map and the waypoint (owner, 2026-12-23: "If i click on a place on the map it should set a waypoint and tell me how to get there via the mini
// map like gta 6"; "i dont see a mini map"). A round map in the bottom left corner that turns with the view, him in the middle; the way to his waypoint
// in gold along the real streets; the next turn and how far under it. A place in another area: the way to the right road out first, then on from there.
// Nobody is ever moved by this: he walks or drives. The sums are wayfind.js, the map itself areaMap.js.
import {field,trace,legs,nextTurn,lengthOf,far} from './wayfind.js';
const CSS=`#mm{position:fixed;z-index:6;display:none;flex-direction:column-reverse;align-items:flex-start;gap:8px;pointer-events:none;left:max(10px,var(--sal,0px));bottom:max(10px,var(--sab,0px));width:var(--mm,150px)}
/* bottom left, the household to its right, what he has lined up above the map (owner, 2026-12-23: "mini map at bottom left move houshold characters to the right side of mini map") */
body.mmon{--mmx:calc(max(10px,var(--sal,0px)) + 164px)}@media (max-height:500px){body.mmon{--mmx:calc(max(10px,var(--sal,0px)) + 132px)}}
body.mmon #hhbar{left:var(--mmx)!important}body.mmon:not(.driving) #toast{left:var(--mmx)!important}
/* what is next: all the way left, right above the map (his word, 2026-12-23), above the directions when there are any; never up into his card: the furthest ones scroll */
body.mmon{--mmq:calc(max(10px,var(--sab,0px)) + 162px)}body.mmon:has(#mm .way.on){--mmq:calc(max(10px,var(--sab,0px)) + 232px)}@media (max-height:500px){body.mmon{--mmq:calc(max(10px,var(--sab,0px)) + 129px)}body.mmon:has(#mm .way.on){--mmq:calc(max(10px,var(--sab,0px)) + 198px)}}
body.mmon #queue{left:max(10px,var(--sal,0px))!important;bottom:var(--mmq)!important;max-height:max(52px,calc((100vh - var(--mmq) - 166px)/var(--hs,1)));overflow-y:auto;scrollbar-width:none;pointer-events:auto}body.mmon #queue .q{flex:none}
@media (max-height:500px){body.mmon #queue{padding:4px;gap:3px}body.mmon #queue .q{min-height:27px;padding-top:1px;padding-bottom:1px}body.mmon #queue .q i{width:23px;height:23px;font-size:14px;border-radius:8px}body.mmon #queue .q.run{min-height:38px}body.mmon #queue .q.run i{width:32px;height:32px;font-size:18px}}
#mm .mr{position:relative;width:var(--mm,150px);height:var(--mm,150px);border-radius:50%;overflow:hidden;pointer-events:auto;cursor:pointer;background:#2b352d;box-shadow:0 0 0 2px rgba(8,11,18,.9),0 0 0 3.5px rgba(242,201,76,.75),0 10px 28px rgba(0,0,0,.5);opacity:.95}
#mm canvas{width:100%;height:100%;display:block}
#mm .way{pointer-events:auto;display:none;align-items:center;gap:8px;box-sizing:border-box;min-width:176px;max-width:250px;padding:6px 6px 6px 9px;border-radius:14px;background:linear-gradient(180deg,rgba(20,25,37,.93),rgba(9,12,19,.95));border:1px solid rgba(242,201,76,.42);box-shadow:0 8px 22px rgba(0,0,0,.45);color:#eef2f8;font:600 11.5px/1.25 system-ui,sans-serif}
#mm .way.on{display:flex}#mm .way svg{flex:none;width:28px;height:28px}
#mm .way b{display:block;font-size:14px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums}#mm .way span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#b9c4d4;max-width:166px}
#mm .way button{flex:none;margin-left:auto;width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:#fff;font:700 12px system-ui;padding:0}
@media (max-height:500px){#mm{--mm:118px}}
body:has(#phone[style*="flex"]) #mm,body:has(#simP[style*="flex"]) #mm,body:has(#panel[style*="block"]) #mm,body:has(#hudP[style*="block"]) #mm,body:has(#pie[style*="block"]) #mm,body:has(#dlg[style*="block"]) #mm,body.hbuild #mm,body.atbench #mm{visibility:hidden}`;
const ARROW={straight:'M14 24V6M7 13l7-7 7 7',right:'M9 24v-9a4 4 0 014-4h9M16 5l6 6-6 6',left:'M19 24v-9a4 4 0 00-4-4H6M12 5l-6 6 6 6','slight right':'M10 24v-8l8-8M11 7h8v8','slight left':'M18 24v-8l-8-8M17 7H9v8',around:'M9 24V11a5 5 0 0110 0v9M14 15l5 5 5-5',flag:'M8 25V5h13l-3 5 3 5H8'};
const WORD={right:'Turn right',left:'Turn left','slight right':'Keep right','slight left':'Keep left',around:'Turn around'};
export class MiniMap{
  // h: {P, area(), exits, areas, areaAt, maps: AreaMap, cam, driving(), save(), saved(), toast, openMap(), color(id)}
  constructor(h){this.h=h;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);const el=this.el=document.createElement('div');el.id='mm';
    el.innerHTML='<div class="mr"><canvas></canvas></div><div class="way"><svg viewBox="0 0 28 28" fill="none" stroke="#f2c94c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path/></svg><div><b></b><span></span></div><button aria-label="Clear the waypoint">✕</button></div>';document.body.appendChild(el);
    this.cv=el.querySelector('canvas');this.c=this.cv.getContext('2d');this.box=el.querySelector('.way');this.path=el.querySelector('path');this.big=el.querySelector('b');this.small=el.querySelector('span');
    el.querySelector('.mr').onclick=()=>h.openMap();el.querySelector('button').onclick=e=>{e.stopPropagation();this.clear();};this.way=null;this.line=null;this.t=0;this.tl=0;this.zoom=1;}
  // he picked a place: {x, z, name}. Says so once, and it stays until he gets there or takes it off
  set(w){const a=this.h.areaAt(w.x,w.z);if(!a)return false;this.way={x:w.x,z:w.z,name:String(w.name||'Your waypoint').slice(0,40),area:a};this.F=null;this.line=null;this.legs=null;this.tl=0;this.h.save(this.way);this.h.toast(`📍 ${this.way.name}. Follow the gold line on the mini map.`,2800);return true;}
  clear(){this.way=null;this.F=null;this.line=null;this.legs=null;this.h.save(null);this.show();}
  // the next piece of the way: to the place itself, or to the road out toward it
  plan(){{const s=this.h.saved()||null;if(s!==this.way){this.way=s&&isFinite(s.x)&&isFinite(s.z)&&this.h.areas[s.area]?s:null;this.F=null;this.line=null;this.legs=null;}}   // his save arrived, or he is playing somebody else
    const w=this.way,a=this.h.area();if(!w||!a)return;const S=this.spot(),at=[S.x,S.z];
    if(a!==this.la||!this.legs){this.la=a;this.F=null;this.legs=legs(this.h.exits,a,at,w.area,[w.x,w.z],id=>[this.h.areas[id].entry.x,this.h.areas[id].entry.z]);}
    if(!this.legs){this.line=null;return;}const M=this.h.maps.of(a),to=this.legs.length?this.legs[0].exit.go:[w.x,w.z];if(!M)return;
    if(!this.F||this.F.x!==to[0]||this.F.z!==to[1]||this.Fa!==a){this.F=field(M.grid,to[0],to[1]);this.Fa=a;}
    this.line=trace(M.grid,this.F,at[0],at[1]);let rest=0;for(let i=0;i<this.legs.length;i++){const L=this.legs[i],n=this.legs[i+1],e=L.exit,g=n?n.exit.go:[w.x,w.z];rest+=Math.hypot(L.land[0]-e.go[0],L.land[1]-e.go[1])+Math.hypot(g[0]-L.land[0],g[1]-L.land[1])*1.25;}
    this.left=(this.line?lengthOf(this.line):Math.hypot(to[0]-at[0],to[1]-at[1]))+rest;
    if(!this.inside&&!this.legs.length&&Math.hypot(w.x-at[0],w.z-at[1])<(this.h.driving()?16:6)){this.h.toast(`📍 You're here: ${w.name}.`,2600);this.clear();}}
  show(){const w=this.way;this.box.classList.toggle('on',!!w);if(!w)return;const n=this.line&&nextTurn(this.line),L=this.legs&&this.legs[0];let k='flag',b=far(this.left||0),s=w.name;
    if(this.legs===null&&this.la){b='No road there';}else if(n&&n.turn){k=n.turn;b=`${WORD[n.turn]} · ${far(n.in)}`;}else if(L){k='straight';b=`${far(n?n.in:0)} · ${this.h.areas[L.to].name}`;}else if(n&&n.in>60){k='straight';b=`Straight · ${far(n.in)}`;}else b=`Almost there · ${far(n?n.in:0)}`;
    if(this.inside&&this.legs){k='straight';b='Head outside';}s=`${w.name} · ${far(this.left||0)}`;if(this.path.getAttribute('d')!==ARROW[k])this.path.setAttribute('d',ARROW[k]);if(this.big.textContent!==b)this.big.textContent=b;if(this.small.textContent!==s)this.small.textContent=s;}
  // where he is on the street map: himself, or the door of the building he is in (indoors too: owner, 2026-12-23, "keep the map on indoors too")
  spot(){this.inside=this.h.P.mode!=='city';return this.inside&&this.h.door&&this.h.door()||this.h.P;}
  update(dt){const {cam}=this.h,on=!this.h.hidden();if(on!==this.on){this.on=on;this.el.style.display=on?'flex':'none';document.body.classList.toggle('mmon',on);}if(!on)return;
    this.t-=dt;this.tl-=dt;if(this.tl<=0){this.tl=.4;this.plan();this.show();}const drv=this.h.driving(),want=drv?.62:1;this.zoom+=(want-this.zoom)*Math.min(1,dt*2);if(this.t>0)return;this.t=.05;this.draw(cam.yaw);}
  draw(yaw){const P=this.spot(),a=this.h.area(),M=this.h.maps.of(a);if(!M)return;const d=Math.min(2,devicePixelRatio||1),S=this.cv.clientWidth||150,q=Math.round(S*d);if(this.cv.width!==q)this.cv.width=this.cv.height=q;const c=this.c,m=S/2,s=S/150*this.zoom*.95;   // px a metre
    c.setTransform(d,0,0,d,0,0);c.fillStyle='#2b352d';c.fillRect(0,0,S,S);c.save();c.translate(m,m*1.18);c.rotate(yaw);c.scale(s,s);c.translate(-P.x,-P.z);   // up = the way he looks (the camera stands at yaw, looking back along it)
    c.imageSmoothingQuality='high';c.drawImage(M.cv,M.x0,M.z0,M.W,M.H);
    for(const e of this.h.exits)if(e.area===a){c.fillStyle=this.h.areas[e.to].color;c.beginPath();c.arc(e.x,e.z,3.4/s,0,7);c.fill();c.strokeStyle='#0a0d13';c.lineWidth=1/s;c.stroke();}
    const w=this.way;if(this.line){c.lineJoin=c.lineCap='round';c.beginPath();this.line.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(P.x,P.z));c.strokeStyle='rgba(20,14,0,.85)';c.lineWidth=7/s;c.stroke();c.strokeStyle='#ffc93c';c.lineWidth=4.2/s;c.stroke();}
    c.restore();
    // the pin: on its spot, or on the rim pointing the way when it's further off
    if(w){const L=this.legs&&this.legs[0],g=L?L.exit.go:[w.x,w.z],dx=(g[0]-P.x)*s,dz=(g[1]-P.z)*s,co=Math.cos(yaw),si=Math.sin(yaw);let x=dx*co-dz*si+m,y=dx*si+dz*co+m*1.18;const ox=x-m,oy=y-m,r=Math.hypot(ox,oy),R=m-9;if(r>R){x=m+ox/r*R;y=m+oy/r*R;}
      c.beginPath();c.arc(x,y,6,0,7);c.fillStyle='#ffc93c';c.fill();c.lineWidth=2;c.strokeStyle='#1a1200';c.stroke();c.beginPath();c.arc(x,y,2,0,7);c.fillStyle='#1a1200';c.fill();}
    // north on the rim
    {const x=m+Math.sin(yaw)*(m-9),y=m-Math.cos(yaw)*(m-9);c.font='800 10px system-ui';c.textAlign='center';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle='rgba(0,0,0,.8)';c.strokeText('N',x,y);c.fillStyle='#fff';c.fillText('N',x,y);}
    // him
    c.save();c.translate(m,m*1.18);c.rotate(yaw-(this.h.heading?this.h.heading():this.h.P.yaw)+Math.PI);c.beginPath();c.moveTo(0,-8.5);c.lineTo(6.2,7);c.lineTo(0,3.6);c.lineTo(-6.2,7);c.closePath();c.fillStyle='#fff';c.fill();c.lineWidth=1.8;c.strokeStyle='#0a0d13';c.stroke();c.restore();}
}

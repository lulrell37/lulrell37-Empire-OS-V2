// Nothing to press on the screen while he plays (owner, 2026-12-24: "take off the on screen fight mechanics … There should be no onscreen,
// im am going to control everthing fro my keyboard or controler"). Every fight, sport, boat and course is played from the keys or the
// controller; the bars, the score and the meters stay. What used to be a button and is not a move (his kit, the bag, leaving, racing the
// buoys …) is on the pause menu: Esc on the keys, Options on the controller. Time stands still while it is open. All the keys are listed there.
const CSS=`#questui .stick,#questui .btn,#questui .out,#questui .belt,#tennis .row,#golf .row,#hoops .sh,#hoops .dn,#fortui .row,#lakeui .row,#beachui .row{display:none!important}
#pause{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(6,8,10,.55);font:500 14px system-ui,sans-serif;color:#eee6d4}#pause .in{background:rgba(16,15,12,.96);border:1px solid rgba(214,190,130,.45);border-radius:10px;padding:18px 20px;width:min(560px,92vw);max-height:86vh;overflow:auto;box-sizing:border-box}#pause h3{font:500 24px Georgia,serif;letter-spacing:.05em;color:#e2c988;margin:0 0 12px}
#pause .op{display:grid;gap:7px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}#pause button{background:rgba(120,96,48,.35);border:1px solid rgba(214,190,130,.45);border-radius:6px;color:inherit;font:600 14px system-ui;padding:11px 13px;text-align:left}#pause table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}#pause th{text-align:left;font-weight:600;opacity:.6;padding:3px 6px 5px 0}#pause td{padding:4px 6px 4px 0;border-top:1px solid rgba(214,190,130,.14)}#pause td+td{font-weight:600}`;
// [what, keys, controller]
const FIGHT=[['Move','W A S D','Left stick'],['Look','Mouse','Right stick'],['Light blow','J','R1'],['Heavy blow','K','R2'],['Dodge · hold to run','Space · Shift','○'],['Guard','F','L1'],['Parry','G','L2'],['Lock on','Q','R3'],['Use','E','✕']];
const MOVE=[['Steer, aim','A D or ← →','Left stick']],DO=(t,k='Space',c='✕')=>[t,k,c];
// the Marches have his own (questPlay.js ui)
const HIS={'Light blow':'Q','Dodge · hold to run':'Z · Shift','Guard':'Tab','Lock on':'J'};
export const KEYS={
  marches:[...FIGHT.map(([t,k,c])=>[t,HIS[t]||k,c]),['Bag','B','–'],['Drink','R','□'],['Use your power','C','△'],['Choose a power','Hold C, or 1 to 0','Hold △, or ← →'],['Horse','H','↑']],
  gothcity:[...FIGHT,['Patch yourself up','R','□'],['Throw','C','△'],['Kit','B or Tab','Create']],
  savage:[...FIGHT,['Bandage','R','□'],['Eat','C','△'],['Weapon','1 to 9','← →'],['Bag, make, build','B or Tab','Create'],['Building: put down','J','R1'],['Building: up a floor','K','R2'],['Building: done','C','△']],
  spar:FIGHT,
  tennis:[...MOVE,DO('Hit, as the ring closes'),DO('Lob','L','□')],
  golf:[...MOVE,DO('Swing: hold, let go, then once more'),DO('Change club','C','□')],
  hoops:[['Move','W A S D','Left stick'],DO('Shoot: hold, let go in the green')],
  fort:[['Left foot, right foot · aim · turn','A D or ← →','Left stick'],DO('Jump · fire · salute'),DO('Hold your breath','Shift','L2'),['About turn','S','Left stick down']],
  lake:[...MOVE,['Forward','W','Left stick up'],['Back','S','Left stick down'],DO('Row · cast · hook · reel · turn it')],
  beach:[...MOVE,['Up, faster','W','Left stick up'],['Down','S','Left stick down'],DO('Stand · hit · throw · pat')],
  doom:[DO('Hold or strike')]};
// a move, not a choice: these have their keys, so the menu leaves them out
const MOVES=/^(LEFT|RIGHT|JUMP|FIRE|ABOUT|HIT|SERVE|STEP|TURN|REEL|CAST|HOOK|⚒ STRIKE|🫡.*|🏄.*|◀.*|.*▶|▲.*|▼.*|SWING|SHOOT|Lob|Driver.*|Putter.*|.* (iron|wood|wedge).*)$/i;
export class Pause{
  // h: {game()->{key,g}|null, busy()} : what is being played, and whether another window is already open over it
  constructor(h){this.h=h;const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s);const e=this.el=document.createElement('div');e.id='pause';e.setAttribute('role','dialog');e.setAttribute('aria-label','Paused');document.body.appendChild(e);
    addEventListener('keydown',v=>{if(v.code!=='Escape'||v.repeat)return;if(this.on)this.close();else if(!this.open())return;v.preventDefault();v.stopImmediatePropagation();},true);
    // while it is open, the keys of the game under it do nothing
    for(const t of ['keydown','keyup'])addEventListener(t,v=>{if(this.on&&!/^(Tab|Enter|Space)$/.test(v.code))v.stopImmediatePropagation();else if(this.on&&v.code!=='Tab')v.stopPropagation();},true);}
  get on(){return this.el.style.display==='flex';}
  toggle(){this.on?this.close():this.open();}
  close(){this.el.style.display='none';}
  choices(g){const e=g.el;if(!e)return [];return [...e.querySelectorAll('.row button,.out,.dn')].filter(b=>!b.dataset.hold&&!b.closest('.box')&&b.textContent&&!MOVES.test(b.textContent.trim())).map(b=>[b.textContent.trim(),()=>{if(b.closest('.row')&&!b.classList.contains('dn')){const o={bubbles:true,cancelable:true};b.dispatchEvent(new PointerEvent('pointerdown',o));b.dispatchEvent(new PointerEvent('pointerup',o));}b.click();}]);}
  open(){const G=this.h.game();if(!G||this.h.busy()||G.g.busyKeys&&G.g.busyKeys())return false;const e=this.el;e.innerHTML='<div class="in"><h3>Paused</h3><div class="op"></div><table><tr><th></th><th>Keyboard</th><th>Controller</th></tr></table></div>';const op=e.querySelector('.op'),add=(t,f,c='')=>{const b=document.createElement('button');b.textContent=t;b.className=c;b.addEventListener('click',v=>{v.stopPropagation();this.close();f&&f();});op.appendChild(b);return b;};
    const first=add('Carry on',null,'x');for(const [t,f] of this.choices(G.g))add(t,f);const T=e.querySelector('table');for(const r of [...(KEYS[G.key]||[]),['This menu','Esc','Options']]){const tr=T.insertRow();for(const c of r)tr.insertCell().textContent=c;}
    if(typeof G.g.hold!=='function')G.g.hold={};if(G.g.keys&&!Array.isArray(G.g.keys))G.g.keys={};e.style.display='flex';first.focus({preventScroll:true});return true;}
}

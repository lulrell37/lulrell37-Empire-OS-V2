// The game's look (owner, 2026-12-17: "i dont like the visuals and layout of the menus and stuff. make look like modern
// game"). One design system for every menu: dark glass with a thin light edge, the brand gold (#d4a017) as the only accent,
// heavy headings, tabular numbers, round corners, soft shadows, quick transitions, finger-sized targets (44 px+).
// Laid out for a landscape tablet first, still fine on a phone in landscape:
//   top left   the location card (area, clock, the Time button) and under it the character card (mood, money, needs)
//   top right  the icon dock (Phone, Empire, Households, Life · Home, Tower, Places, Car · Help); labels show on wide screens
//   right      the camera cluster (zoom, turn, recentre), hidden while a menu or a conversation covers that side
//   bottom     the status line and the hint at the bottom left (owner, 2026-12-13), conversations as a bottom card
// This file only draws: every id, class, button and label the game and the tests use stays as it was. Buttons other code
// adds to #top (Phone, Empire, Households, Life, Car) are moved into the dock; their icons come from CSS masks, so code
// that rewrites a label never loses the icon. A leading emoji in a dock label is dropped (the icon replaces it).
import { maskUrl, svg } from './icons.js';

const ICON_OF = { bTime: 'time', bTower: 'tower', bHome: 'home', bPlaces: 'places', bHelp: 'help', bPhone: 'phone', bBag: 'bag', bEmpire: 'empire', bSwap: 'households', bLife: 'life', bCar: 'car', bBuild: 'build',
  zIn: 'zoomin', zOut: 'zoomout', rL: 'rotl', rR: 'rotr', rC: 'center', bWalls: 'wallscut', lvUp: 'levelup', lvDn: 'leveldown' };
const icVars = Object.entries(ICON_OF).map(([id, n]) => `#${id}{--ic:${maskUrl(n)}}`).join('\n');

const CSS = `
:root{--gold:#d4a017;--gold2:#f2c94c;--gold-soft:rgba(212,160,23,.18);--ink:#eef2f7;--mut:#9aa7b8;--dim:#6b7686;
 --glass:rgba(14,18,27,.66);--glass2:rgba(10,13,20,.9);--edge:rgba(255,255,255,.09);--edge2:rgba(255,255,255,.16);
 --sh:0 10px 30px rgba(0,0,0,.42),0 2px 6px rgba(0,0,0,.25);--hi:inset 0 1px 0 rgba(255,255,255,.07);
 --sat:env(safe-area-inset-top,0px);--sab:env(safe-area-inset-bottom,0px);--sal:env(safe-area-inset-left,0px);--sar:env(safe-area-inset-right,0px);
 --t:cubic-bezier(.2,.8,.2,1)}
${icVars}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif}
.pill{background:var(--glass);border:1px solid var(--edge);border-radius:16px;padding:8px 12px;backdrop-filter:blur(14px) saturate(1.25);-webkit-backdrop-filter:blur(14px) saturate(1.25);box-shadow:var(--sh),var(--hi);pointer-events:auto}
button{font:inherit;font-size:13px;font-weight:600;color:var(--ink);background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:9px 14px;
 pointer-events:auto;cursor:pointer;transition:background-color .18s var(--t),border-color .18s var(--t),transform .12s var(--t),box-shadow .18s var(--t),color .18s;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
@media (hover:hover){button:hover{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.2)}}
button:active{transform:scale(.95);background:rgba(255,255,255,.17)}
button:focus-visible{outline:2px solid var(--gold2);outline-offset:2px}
button.on{background:linear-gradient(180deg,rgba(242,201,76,.32),rgba(212,160,23,.16));border-color:rgba(242,201,76,.75);color:#fff6d8}
::-webkit-scrollbar{width:6px;height:6px}::-webkit-scrollbar-thumb{background:rgba(255,255,255,.16);border-radius:3px}::-webkit-scrollbar-track{background:transparent}

/* ---------- top: location card + dock (both live inside #top so '#top button' still finds every button) */
#top{top:max(10px,var(--sat));left:max(10px,var(--sal));right:max(10px,var(--sar));display:flex;align-items:flex-start;gap:10px;flex-wrap:nowrap}
#locCard{display:flex;align-items:center;gap:10px;padding:5px 16px 5px 5px;border-radius:18px;position:relative;min-height:46px;box-sizing:border-box;flex:none}
#locCard::after{content:'';position:absolute;left:18px;right:18px;bottom:-1px;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--gold),transparent);opacity:.75}
#locCard .lt{display:flex;flex-direction:column;gap:2px;min-width:0}
#where{font-weight:800;font-size:12px;letter-spacing:.14em;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34vw;text-transform:uppercase}
#clock{font-size:12.5px;font-weight:500;color:var(--mut);font-variant-numeric:tabular-nums;white-space:nowrap}
#bTime{width:40px;height:40px;padding:0;border-radius:13px;font-size:0;color:var(--gold2);display:flex;align-items:center;justify-content:center;
 background:radial-gradient(circle at 50% 35%,rgba(242,201,76,.28),rgba(212,160,23,.08) 70%);border-color:rgba(242,201,76,.35)}
#bTime::before{content:'';width:22px;height:22px;background:currentColor;-webkit-mask:var(--ic) center/22px no-repeat;mask:var(--ic) center/22px no-repeat}

#dock{margin-left:auto;display:flex;align-items:center;gap:2px;padding:4px;border-radius:20px;pointer-events:auto;flex:none;
 background:var(--glass);border:1px solid var(--edge);backdrop-filter:blur(14px) saturate(1.25);-webkit-backdrop-filter:blur(14px) saturate(1.25);box-shadow:var(--sh),var(--hi)}
#dock .sep{display:block;width:1px;height:26px;background:linear-gradient(transparent,rgba(255,255,255,.18),transparent);margin:0 3px;font-style:normal}
#dock button{position:relative;width:44px;height:44px;padding:0;border:0;border-radius:14px;background:transparent;color:#d9e0ea;font-size:0;
 display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;line-height:1;white-space:nowrap}
#dock button::before{content:'';flex:none;width:22px;height:22px;background:currentColor;-webkit-mask:var(--ic) center/22px no-repeat;mask:var(--ic) center/22px no-repeat}
@media (hover:hover){#dock button:hover{background:rgba(255,255,255,.09);color:#fff}}
#dock button:active{background:rgba(255,255,255,.14)}
#dock button.on{background:linear-gradient(180deg,rgba(242,201,76,.3),rgba(212,160,23,.12));color:var(--gold2);box-shadow:inset 0 0 0 1px rgba(242,201,76,.55)}
#dock button.open{color:var(--gold2)}
#dock button.open::after{content:'';position:absolute;bottom:3px;left:50%;width:14px;height:3px;margin-left:-7px;border-radius:2px;background:var(--gold2);box-shadow:0 0 8px rgba(242,201,76,.8)}
#bPhone{order:1}#bBag{order:1}#bEmpire{order:2}#bSwap{order:3}#bLife{order:4}#dock .s1{order:5}#bHome{order:6}#bTower{order:7}#bPlaces{order:8}#bCar{order:9}#bBuild{order:10}#dock .s2{order:11}#bHelp{order:12}
#dock>button:not([id]){order:20}
#bHelp{color:var(--mut)!important}
#bPhone .pbd{position:absolute;top:2px;right:2px;min-width:18px;height:18px;border-radius:9px;background:#ff3b30;color:#fff;font-size:10.5px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 5px;box-sizing:border-box;box-shadow:0 0 0 2px rgba(10,13,20,.9);font-variant-numeric:tabular-nums}
#bPhone.glow{color:var(--gold2);border:0;animation:pglow2 1.8s ease-in-out infinite}
#bPhone.buzz{animation:pbuzz .7s linear 2,pglow2 1.8s ease-in-out infinite}
@keyframes pglow2{0%,100%{box-shadow:inset 0 0 0 1px rgba(242,201,76,.25),0 0 6px rgba(242,201,76,.15)}50%{box-shadow:inset 0 0 0 1px rgba(242,201,76,.7),0 0 18px rgba(242,201,76,.5)}}
@media (max-width:700px){#dock{gap:0;padding:3px}#dock button{width:40px}#dock .sep{margin:0 1px}#locCard{padding-right:12px;gap:8px}#bTime{width:38px;height:38px}#clock{font-size:11.5px}}
/* wide screens (tablet): labels under the icons */
@media (min-width:900px) and (min-height:480px){
 #dock{padding:5px;gap:3px}
 #dock button{width:62px;height:56px;font-size:10.5px;font-weight:600;letter-spacing:.02em;color:#c9d2de}
 #dock button::before{width:23px;height:23px;-webkit-mask-size:23px;mask-size:23px}
 #dock .sep{height:34px}
 #where{max-width:none}
 #phone{height:min(640px,calc(100vh - 104px))!important}
 #hudP{top:calc(max(10px,var(--sat)) + 78px)!important}
}
/* while a pie ring is open the HUD steps back (the ring is the only thing to tap) */
body:has(#pie[style*="block"]) #top,body:has(#pie[style*="block"]) #lifePill,body:has(#pie[style*="block"]) #needs,body:has(#pie[style*="block"]) #hint{opacity:.18;transition:opacity .18s}

/* ---------- character card (mood, money, needs) under the location card */
#lifePill{position:fixed;left:max(10px,var(--sal));top:calc(max(10px,var(--sat)) + 56px);display:flex;align-items:center;gap:10px;padding:7px 14px 7px 7px;border-radius:18px;cursor:pointer;
 transition:transform .15s var(--t),opacity .2s,border-color .2s;min-width:180px;box-sizing:border-box}
#lifePill:active{transform:scale(.97)}
#lifePill.open{border-color:rgba(242,201,76,.45)}
#lifePill .av{position:relative;width:46px;height:46px;flex:none;border-radius:50%;display:flex;align-items:center;justify-content:center;
 background:radial-gradient(circle at 50% 35%,#2a3346,#111722 72%);box-shadow:0 0 0 2.5px var(--mood,#7ee0a8),0 0 14px color-mix(in srgb,var(--mood,#7ee0a8) 45%,transparent)}
#lifePill .mood{font-size:24px;line-height:1}
#lifePill .ci{display:flex;flex-direction:column;gap:2px;min-width:0}
#lifePill .nm{font-weight:800;font-size:13.5px;color:#fff;white-space:nowrap;letter-spacing:.01em}
#lifePill .md{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
#lifePill .mn{display:flex;gap:10px;font-size:12px;font-weight:600;color:#dfe6ef;font-variant-numeric:tabular-nums;white-space:nowrap}
#lifePill .mn span{display:inline-flex;align-items:center;gap:4px}#lifePill .mn svg{color:var(--gold2);opacity:.9}
#lifePill .nd{display:flex;gap:3px;margin-top:3px}#lifePill .nd i{display:block;width:20px;height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;position:relative}
#lifePill .nd i b{position:absolute;left:0;top:0;bottom:0;border-radius:2px}
#needs{position:fixed;left:max(10px,var(--sal));top:calc(max(10px,var(--sat)) + 136px);width:250px;padding:12px 14px;font-size:12px;max-height:calc(100vh - 160px);overflow:auto;box-sizing:border-box}
#needs h4{margin:0 0 8px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#fff}
.nrow{display:flex;align-items:center;gap:8px;margin:6px 0}.nrow b{width:82px;font-weight:600;color:#dfe6ef;white-space:nowrap}
.nbar{flex:1;height:8px;background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden}.nbar i{display:block;height:100%;border-radius:4px;box-shadow:0 0 8px currentColor;transition:width .4s var(--t)}
.mlet{display:inline-block;margin:3px 4px 0 0;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);font-size:11px;font-weight:600}
#needs .note{color:var(--dim)!important;font-size:11px;line-height:1.4}

/* ---------- hint + status line: bottom left (owner, 2026-12-13) */
#hint{left:max(10px,var(--sal));bottom:max(10px,var(--sab));max-width:min(46vw,440px);padding:6px 11px;border-radius:11px;background:rgba(8,10,15,.42);border:0;box-shadow:none;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
 font-size:12px;font-weight:500;line-height:1.45;color:rgba(232,238,246,.82);text-shadow:0 1px 3px rgba(0,0,0,.9),0 0 12px rgba(0,0,0,.6)}
#toast{left:max(10px,var(--sal));bottom:max(10px,var(--sab));max-width:min(60vw,440px);padding:10px 14px 10px 30px;font-size:13px;font-weight:600;line-height:1.35;
 opacity:0;transition:opacity .25s;z-index:4;background:var(--glass2);border-radius:14px;border-color:rgba(242,201,76,.28)}
#toast::before{content:'';position:absolute;left:13px;top:50%;width:7px;height:7px;margin-top:-3.5px;border-radius:50%;background:var(--gold2);box-shadow:0 0 10px var(--gold2)}

#hint,#toast{pointer-events:none!important}
/* ---------- camera cluster */
/* one column hanging from under the top bar: J.A.R.V.I.S., the camera, the level switcher */
#sideWrap{position:fixed;right:max(10px,var(--sar));top:calc(max(10px,var(--sat)) + 64px);z-index:5;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;transition:opacity .2s}
#side,#levels{position:static;display:flex;flex-direction:column;gap:2px;padding:4px;border-radius:26px;
 background:var(--glass);border:1px solid var(--edge);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:var(--sh),var(--hi);pointer-events:auto}
#levels[hidden],#side button[hidden]{display:none}#levels{align-items:center;gap:0}
#lvN{min-width:26px;height:26px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums}
#levels.away #lvN{background:var(--gold2);color:#161005}
#levels button:disabled{opacity:.28}
#side button,#levels button{width:44px;height:44px;padding:0;border:0;border-radius:50%;background:transparent;font-size:0;color:#d9e0ea;display:flex;align-items:center;justify-content:center}
#side button::before,#levels button::before{content:'';width:20px;height:20px;background:currentColor;-webkit-mask:var(--ic) center/20px no-repeat;mask:var(--ic) center/20px no-repeat}
#side #zOut{margin-bottom:5px}#side #zOut::after,#side #rR::after{content:'';position:absolute}
#side #rL{position:relative;margin-top:5px}#side #rL::after{content:'';position:absolute;top:-6px;left:10px;right:10px;height:1px;background:rgba(255,255,255,.12)}
#side #rC{color:var(--gold2)}
@media (hover:hover){#side button:hover,#levels button:hover:enabled{background:rgba(255,255,255,.1)}}
body:has(#phone[style*="flex"]) #sideWrap,body:has(#simP[style*="flex"]) #sideWrap,body:has(#dlg[style*="block"]) #sideWrap,body:has(#panel[style*="block"]) #sideWrap,body:has(#hudP[style*="block"]) #sideWrap,body:has(#pie[style*="block"]) #sideWrap{opacity:0;visibility:hidden}
body:has(#simP[style*="flex"]) #lifePill,body:has(#simP[style*="flex"]) #hhbar,body:has(#simP[style*="flex"]) #needs{opacity:0;pointer-events:none}
@media (min-width:900px) and (min-height:480px){#sideWrap{top:calc(max(10px,var(--sat)) + 80px)}}
/* short screens (a phone on its side, a small tablet): two buttons across, the levels in one row, so nothing runs off the bottom */
@media (max-height:620px){#sideWrap{gap:6px;align-items:flex-end}#side{display:grid;grid-template-columns:auto auto;border-radius:22px;padding:3px}#side button{width:42px;height:38px}
 #side #zOut,#side #rL{margin:0}#side #rL::after{display:none}#levels{flex-direction:column;padding:2px;border-radius:20px}#lvN{min-width:20px;height:24px;font-size:13px}#levels button{width:34px;height:30px}}

/* ---------- modal sheets: places, help */
.sheet{position:fixed!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%);z-index:30!important;width:min(620px,calc(100vw - 24px));max-height:calc(100vh - 24px);box-sizing:border-box;
 display:none;flex-direction:column;padding:0!important;overflow:hidden;background:var(--glass2)!important;border:1px solid var(--edge2)!important;border-radius:22px!important;
 box-shadow:0 0 0 100vmax rgba(3,5,9,.45),0 24px 70px rgba(0,0,0,.6),var(--hi)!important;animation:sheetin .22s var(--t)}
.sheet[style*="block"]{display:flex!important}
@keyframes sheetin{from{opacity:0;transform:translate(-50%,-47%) scale(.97)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
.sheet .sh{display:flex;align-items:center;gap:12px;padding:16px 16px 12px 22px;border-bottom:1px solid var(--edge);background:linear-gradient(180deg,rgba(255,255,255,.04),transparent);flex:none}
.sheet .sh>div{flex:1;min-width:0}.sheet .sh b{display:block;font-size:19px;font-weight:800;letter-spacing:.01em;color:#fff}.sheet .sh small{display:block;font-size:12px;color:var(--mut);margin-top:2px}
.shx,.xbtn{width:44px;height:44px;padding:0!important;border-radius:50%!important;font-size:16px!important;flex:none;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.07)!important}
#places .plc{overflow:auto;padding:6px 18px 18px;display:block}
#places .plc>i{display:flex;align-items:center;gap:8px;font-style:normal;font-size:11px;font-weight:800;color:var(--mut);letter-spacing:.14em;text-transform:uppercase;margin:14px 0 8px}
#places .plc>i::before{content:'';width:8px;height:8px;border-radius:50%;background:var(--ac);box-shadow:0 0 10px var(--ac)}
#places .plc>i::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,rgba(255,255,255,.12),transparent)}
#places .pg{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}
#places .pg button{display:flex;align-items:center;gap:10px;text-align:left;min-height:52px;padding:8px 12px 8px 8px;border-radius:14px;font-size:13.5px;font-weight:700;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
#places .pg button small{display:block;font-size:11px;font-weight:500;color:var(--mut)}
#places .pg button .pe{width:36px;height:36px;flex:none;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:19px;background:rgba(255,255,255,.07)}
@media (hover:hover){#places .pg button:hover{border-color:rgba(242,201,76,.5);background:rgba(242,201,76,.08)}}
#help{width:min(560px,calc(100vw - 24px))}
#help .hl{list-style:none;margin:0;padding:8px 18px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:4px 16px}
#help .hl li{display:flex;gap:12px;align-items:flex-start;padding:9px 0;font-size:12.5px;line-height:1.45;color:#cfd7e2}
#help .hl b{display:block;font-size:13px;color:#fff;margin-bottom:1px}
#help .hi{width:34px;height:34px;flex:none;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:17px;background:rgba(242,201,76,.1);border:1px solid rgba(242,201,76,.22)}
#help .sf{padding:10px 18px 16px;display:flex;justify-content:flex-end;flex:none;border-top:1px solid var(--edge)}
#hClose,.btn-gold{min-height:44px;padding:0 26px;border-radius:13px;font-weight:800;color:#1b1405!important;background:linear-gradient(180deg,#f6d36b,#d4a017)!important;border:0!important;box-shadow:0 6px 18px rgba(212,160,23,.35),inset 0 1px 0 rgba(255,255,255,.45)}

/* ---------- conversation: a cinematic bottom card with the speaker's name plate */
#dlg{left:50%;transform:translateX(-50%);bottom:max(14px,var(--sab));width:min(680px,calc(100vw - 24px));box-sizing:border-box;display:none;pointer-events:auto;z-index:15;
 padding:24px 20px 16px;border-radius:20px;background:linear-gradient(180deg,rgba(16,20,30,.86),rgba(8,10,16,.94));border:1px solid var(--edge2);
 max-height:calc(100vh - 90px);overflow:visible;animation:dlgin .24s var(--t)}
@keyframes dlgin{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}
#dlg::before{content:'';position:absolute;left:20px;right:20px;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(242,201,76,.7),transparent)}
#dlg .who{position:absolute;top:-15px;left:18px;max-width:calc(100% - 36px);padding:6px 14px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:.06em;color:#1b1405;
 background:linear-gradient(180deg,#f6d36b,#d4a017);box-shadow:0 6px 16px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0}
#dlg .txt{font-size:15.5px;line-height:1.5;color:#f3f5f8;margin:0 0 12px;max-height:34vh;overflow:auto;font-weight:450;-webkit-user-select:text;user-select:text}
/* beside the ring: only what is said. Its buttons are the ring's (main.js dlgPie), kept here out of sight */
#dlg.ring{left:max(12px,var(--sal));right:auto;transform:none;bottom:auto;top:50%;translate:0 -50%;width:var(--cw,380px);z-index:71}#dlg.ring.tall{left:50%;top:max(70px,calc(var(--sat) + 62px));translate:-50% 0}
#dlg.ring{animation:none}#dlg.ring .txt{margin:0;max-height:min(56vh,420px)}#dlg.ring.tall .txt{max-height:26vh}#dlg.ring .opts{position:absolute;left:0;bottom:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none}
#dlg.one{cursor:pointer}#dlg.one .opts{justify-content:flex-end}#dlg.one .opts button{min-height:34px;padding:5px 14px;border-radius:999px}
#dlg .opts{display:flex;flex-wrap:wrap;gap:8px;max-height:40vh;overflow:auto}
#dlg .opts button{min-height:44px;padding:9px 16px;border-radius:13px;font-size:13.5px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12)}
@media (hover:hover){#dlg .opts button:hover{border-color:rgba(242,201,76,.6);background:rgba(242,201,76,.1)}}
#dlg .opts button:first-child{border-color:rgba(242,201,76,.45);background:rgba(242,201,76,.1)}
#dlg .opts button:last-child:not(:first-child){margin-left:auto;background:transparent;color:var(--mut);border-color:rgba(255,255,255,.1)}
body:has(#dlg[style*="block"]) #lifePill,body:has(#dlg[style*="block"]) #needs{opacity:.0;pointer-events:none}
@media (max-height:420px){#dlg{padding:20px 14px 12px}#dlg .txt{font-size:14.5px;margin-bottom:9px;max-height:28vh}#dlg .opts button{min-height:40px;padding:7px 13px;font-size:13px}}

/* ---------- persona panel (office) */
#panel{right:max(10px,var(--sar));bottom:max(10px,var(--sab));width:min(340px,calc(100vw - 20px));display:none;pointer-events:auto;padding:16px 16px 14px;border-radius:20px;background:var(--glass2);border-color:var(--edge2);box-sizing:border-box;animation:dlgin2 .22s var(--t)}
@keyframes dlgin2{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#panel h3{margin:0 0 2px;font-size:19px;font-weight:800;letter-spacing:.02em}#panel .role{font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--mut);margin-bottom:10px}
#panel .act{font-size:13.5px;margin:6px 0 10px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.05)}
#panel button{min-height:44px;border-radius:12px}
.bar{height:6px;background:rgba(255,255,255,.08);border-radius:3px;overflow:hidden;margin:4px 0 9px}.bar i{display:block;height:100%;border-radius:3px}

/* ---------- area loading screen */
#areaLoad{position:fixed;inset:0;z-index:25;display:none;opacity:0;transition:opacity .35s;flex-direction:column;align-items:center;justify-content:center;gap:6px;pointer-events:auto;
 background:radial-gradient(90% 70% at 50% 42%,#171b24 0%,#0a0c11 55%,#040508 100%);color:#e8eef6;overflow:hidden}
#areaLoad::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.018) 0 1px,transparent 1px 80px);pointer-events:none}
#areaLoad .ak{font-size:11px;font-weight:800;letter-spacing:.42em;text-transform:uppercase;color:var(--mut);padding-left:.42em;z-index:1}
#areaLoad .an{font-size:clamp(30px,6.4vw,58px);font-weight:900;letter-spacing:.04em;text-align:center;padding:0 20px;line-height:1.05;z-index:1;text-shadow:0 0 40px currentColor,0 4px 20px rgba(0,0,0,.6);text-transform:uppercase}
#areaLoad .as{font-size:14px;font-weight:500;color:#b8c3d2;z-index:1;text-align:center;padding:0 20px;letter-spacing:.02em}
#areaLoad .ab{width:min(360px,64vw);height:4px;border-radius:2px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:22px;z-index:1}
#areaLoad .ab i{display:block;height:100%;width:0;border-radius:2px;background:linear-gradient(90deg,#9c7410,#f2c94c);box-shadow:0 0 12px rgba(242,201,76,.7);transition:width .15s}
#areaLoad .al{font-size:11px;font-weight:700;color:var(--dim);letter-spacing:.24em;text-transform:uppercase;padding-left:.24em;z-index:1;margin-top:6px}
#areaLoad .sky{position:absolute;left:0;right:0;bottom:0;width:100%;height:24vh;color:#0d1017;opacity:.95;filter:drop-shadow(0 -1px 0 rgba(242,201,76,.18))}

/* ---------- Empire HUD sheet (phone's Empire button) */
#hudP{right:max(10px,var(--sar))!important;top:calc(max(10px,var(--sat)) + 62px)!important;bottom:max(10px,var(--sab))!important;width:min(370px,calc(100vw - 20px))!important;padding:16px!important;box-sizing:border-box;
 background:var(--glass2)!important;border:1px solid var(--edge2)!important;border-radius:20px!important;font-size:13px;animation:dlgin2 .22s var(--t)}
#hudP h4{margin:16px 0 6px!important;color:var(--gold2)!important;font-size:11px!important;font-weight:800;letter-spacing:.16em!important;text-transform:uppercase}
#hudP h4:first-child{margin-top:0!important}
#hudP .row{padding:6px 0!important;border-bottom:1px solid rgba(255,255,255,.06)!important;font-variant-numeric:tabular-nums}

/* ---------- Life / Households panel */
#simP{top:max(10px,var(--sat))!important;bottom:max(10px,var(--sab))!important;width:min(820px,calc(100vw - 20px))!important;border-radius:22px!important;background:var(--glass2)!important;
 border:1px solid var(--edge2)!important;box-shadow:0 0 0 100vmax rgba(3,5,9,.45),0 24px 70px rgba(0,0,0,.6),var(--hi)!important;overflow:hidden;font-size:13.5px!important;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
#simP .tabs{gap:4px!important;padding:10px 10px 0!important;border-bottom:1px solid var(--edge)!important;background:linear-gradient(180deg,rgba(255,255,255,.04),transparent);scrollbar-width:none;align-items:flex-end}
#simP .tabs::-webkit-scrollbar{display:none}
#simP .tabs button{position:relative;background:transparent!important;color:var(--mut)!important;border:0!important;border-radius:12px 12px 0 0!important;padding:11px 13px 13px!important;font-size:13px!important;font-weight:700;min-height:44px}
#simP .tabs button.on{color:#fff!important;background:rgba(255,255,255,.05)!important}
#simP .tabs button.on::after{content:'';position:absolute;left:12px;right:12px;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--gold2);box-shadow:0 0 10px rgba(242,201,76,.7)}
#simP .tabs .x{position:sticky;right:0;z-index:2;box-shadow:-14px 0 14px 4px rgba(10,13,20,.95);margin-left:auto!important;align-self:center;width:44px;height:44px;padding:0!important;border-radius:50%!important;background:#222a38!important;color:#fff!important;margin-bottom:6px;flex:none}
#simP .tabs .x.on::after{display:none}
#simP .bd{padding:14px 18px!important}
#simP h3{font-size:17px!important;font-weight:800;color:#fff!important;margin:6px 0 10px!important}
#simP h4{font-size:11px!important;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gold2)!important;margin:16px 0 6px!important}
#simP .note{color:var(--mut)!important;font-size:12px!important;line-height:1.45}
#simP .card,#simP .hh{background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.025))!important;border:1px solid rgba(255,255,255,.08)!important;border-radius:16px!important}
#simP .hh.cur{border-color:rgba(242,201,76,.6)!important;box-shadow:0 0 0 1px rgba(242,201,76,.2),0 8px 24px rgba(212,160,23,.08)}
#simP .hh h4{color:#fff!important;font-size:13px!important;letter-spacing:.06em}
#simP .mem{border-top-color:rgba(255,255,255,.06)!important}
#simP .por{border-radius:14px!important;border-color:rgba(255,255,255,.12)!important;background:radial-gradient(circle at 50% 30%,#3b4660,#141a26 72%)!important}
#simP button.a{min-height:38px;padding:8px 14px!important;border-radius:11px!important;font-size:12.5px!important;font-weight:700;background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.12)!important}
#simP button.a[data-do="playas"],#simP button.a[data-do="create"],#simP button.a[data-do="apply"]{background:linear-gradient(180deg,rgba(242,201,76,.3),rgba(212,160,23,.16))!important;border-color:rgba(242,201,76,.6)!important;color:#fff6d8}
#simP button.a.go{background:linear-gradient(180deg,#f6d264,#d9a21b)!important;border-color:#f6d264!important;color:#1c1300!important}#simP button.a:disabled{background:transparent!important;color:#8b98aa!important}#simP .home .nm b,#simP .home .pr b{color:#fff}
#simP .mem small.at{display:block;margin-top:2px;color:#8fc7ff}
#simP .row{border-bottom-color:rgba(255,255,255,.06)!important}
#simP .meter{height:8px!important;background:rgba(255,255,255,.08)!important}
#simP .pc{background:linear-gradient(180deg,#1a2130,#121824)!important;border-radius:14px!important;border-color:rgba(255,255,255,.12)!important;box-shadow:0 6px 16px rgba(0,0,0,.3)}
#simP .pc.me{border-color:var(--gold2)!important}#simP .pc.f{border-top-color:#ff7fb0!important}#simP .pc.m{border-top-color:#6fb3ff!important}
#simP input,#simP select{min-height:36px;border-radius:10px!important;background:rgba(0,0,0,.3)!important;border-color:rgba(255,255,255,.14)!important}

/* ---------- the phone */
#phone{right:max(14px,var(--sar))!important;bottom:max(14px,var(--sab))!important;border-radius:34px!important;border:1px solid rgba(255,255,255,.16)!important;
 background:radial-gradient(120% 60% at 80% 0%,rgba(212,160,23,.16),transparent 60%),radial-gradient(100% 70% at 0% 100%,rgba(70,90,160,.22),transparent 60%),#07090f!important;
 box-shadow:0 0 0 5px #0d0f14,0 0 0 6px rgba(255,255,255,.1),0 26px 70px rgba(0,0,0,.65)!important;animation:phonein .28s var(--t)}
@keyframes phonein{from{opacity:0;transform:translateY(24px) scale(.98)}to{opacity:1;transform:none}}
#phone .bar{font-weight:700;color:#e6ebf2!important;font-variant-numeric:tabular-nums;padding:11px 20px 6px!important}
#phone .ic{border-radius:15px!important;position:relative;overflow:hidden;box-shadow:0 6px 14px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.25)}
#phone .ic::after{content:'';position:absolute;inset:0;background:linear-gradient(160deg,rgba(255,255,255,.28),rgba(255,255,255,0) 55%,rgba(0,0,0,.12));pointer-events:none}
#phone .app{font-weight:600;color:#e6ebf2}
#phone .dock{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.08);backdrop-filter:blur(10px);border-radius:24px!important}
#phone .wdg{background:linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.04))!important;border:1px solid rgba(255,255,255,.1)!important;border-radius:20px!important}
#phone .nav{height:44px!important;background:rgba(5,7,11,.85)!important;border-top:1px solid rgba(255,255,255,.07)!important}
#phone .nav button{color:#cfd7e2!important;height:38px!important;border-radius:12px!important}
#phone .hd{padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,.07);margin-bottom:8px!important}
#phone .hd b{font-size:16px!important;font-weight:800}
#phone .hd button{width:36px;height:36px;padding:0!important;border-radius:50%!important;font-size:18px}
#phone .li{border-bottom-color:rgba(255,255,255,.07)!important;padding:10px 6px!important}
#phone .pban{background:rgba(20,24,34,.96)!important;border-color:rgba(242,201,76,.35)!important}
#phone input,#phone textarea{background:rgba(0,0,0,.35)!important;border-color:rgba(255,255,255,.14)!important}

/* ---------- full-screen browser bar */
#webfull .wb{background:rgba(10,13,20,.96)!important;border-bottom:1px solid var(--edge)!important;gap:8px!important}
#webfull .wb button{min-height:40px;min-width:40px;border-radius:12px!important;background:rgba(255,255,255,.08)!important}
#webfull .wb input{min-height:40px;box-sizing:border-box;border-radius:12px!important}
/* owner, 2026-12-22: "remove the instructions from off the screen" and "why is the bar on the right so big… not a single strip down like before":
   no hint strip (messages still come as toasts); the camera controls are one slim column on every screen, the level picker beside it on short ones */
#hint{display:none!important}
#sideWrap,body #sideWrap{flex-direction:column!important;align-items:center!important}
/* owner, 2026-12-22: "everything looks crowded": on a phone held sideways (a short screen) the whole HUD is drawn smaller, so the
   game gets the room. Same layout, same buttons; zoom keeps taps where they're drawn. */
body.atbench :is(#top,#lifePill,#needs,#menu,#queue,#hhbar){opacity:0;pointer-events:none;transition:opacity .4s}#top,#lifePill,#needs{transform-origin:top left}#sideWrap{transform-origin:top right}#hhbar,#toast,#queue{transform-origin:bottom left}
#top{width:calc((100vw - 20px) / var(--hs,1))}
/* owner, 2026-12-23: "lets size the things onscreen back up… on mine they are really small now": full size again, a touch smaller only on a very short screen */
@media (max-height:350px){:root{--hs:.88}}
#top,#lifePill,#needs,#sideWrap,#hhbar,#queue{scale:var(--hs,1)}
#side,body #side{display:flex!important;flex-direction:column;grid-template-columns:none;border-radius:20px;padding:2px}
#side button,#levels button{width:44px;height:42px}
#side #zOut{margin-bottom:3px}#side #rL{margin-top:3px}
@media (max-height:620px){#sideWrap{gap:6px}#side button,#levels button{width:42px;height:36px}#side #zOut{margin-bottom:2px}#side #rL{margin-top:2px}}
/* a phone on its side: the floors sit beside the camera column (indoors, where the mini map isn't); outdoors there is only one level */
@media (max-height:500px){#sideWrap{gap:5px;top:calc(max(8px,var(--sat)) + 60px)!important}#side button{height:33px}#levels{position:absolute!important;right:54px;top:0}#levels.one{display:none}}
`;

const el = document.createElement('style'); el.id = 'empire-skin'; el.textContent = CSS;
// keep the skin last in <head> so it wins over the styles each panel injects when it is built
const head = document.head; head.appendChild(el);
new MutationObserver(() => { if (head.lastElementChild !== el) head.appendChild(el); }).observe(head, { childList: true });

// ---- the dock: buttons other code appends to #top move into it, labels lose their leading emoji (the icon replaces it)
const LEAD = /^[\s\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\u2600-\u27bf\u2b00-\u2bff\u2190-\u21ff\u25a0-\u25ff\u{1f000}-\u{1faff}]+/u;
function tidy(b) {
  for (const n of [...b.childNodes]) if (n.nodeType === 3) { const t = n.nodeValue, s = t.replace(LEAD, ''); if (s !== t && s.trim()) n.nodeValue = s; }
  const lab = [...b.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('').trim();
  if (lab && b.title !== lab && !b.dataset.keepTitle) { b.title = lab; b.setAttribute('aria-label', lab); }
}
// The character card and the needs panel sit just under the time-and-weather card, measured, never a fixed gap (owner, 2026-12-22:
// "the needs things is overlapping the time and weather": on his phone that card came out taller than the gap). Zoom-aware.
function stackLeft() {
  const loc = document.getElementById('locCard'), pill = document.getElementById('lifePill'), needs = document.getElementById('needs');
  if (!loc || !pill) return;
  const z = () => 1;   // the HUD is shrunk with `scale` (transform-origin top), so its top is where it's drawn
  const b = loc.getBoundingClientRect().bottom + 8; pill.style.top = (b / z(pill)) + 'px';
  // the camera strip: centred down the right side, the level picker under it (owner, 2026-12-22)
  const side = document.getElementById('sideWrap');
  if (side) { const r = side.getBoundingClientRect(), zs = z(side), topMin = loc.getBoundingClientRect().bottom + 8;
    side.style.top = (Math.max(topMin, (innerHeight - r.height) / 2) / zs) + 'px'; }
  if (needs) { const pb = pill.getBoundingClientRect(); needs.style.top = ((pb.height ? pb.bottom : b) + 8) / z(needs) + 'px'; }
}
function setup() {
  { let q = 0; const go = () => { if (!q) q = requestAnimationFrame(() => { q = 0; stackLeft(); }); };
    addEventListener('resize', go); const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(go) : null;
    const watch = () => { for (const id of ['locCard', 'lifePill', 'sideWrap']) { const e = document.getElementById(id); if (e && ro && !e._stackWatched) { e._stackWatched = 1; ro.observe(e); } } go(); };
    watch(); setInterval(watch, 2000); }
  const top = document.getElementById('top'), dock = document.getElementById('dock'); if (!top || !dock) return;
  const take = () => { for (const c of [...top.children]) if (c.tagName === 'BUTTON' && c.id !== 'bTime') dock.appendChild(c); dock.querySelectorAll('button').forEach(tidy); };
  take();
  new MutationObserver(take).observe(top, { childList: true, subtree: true, characterData: true });
  // the dock shows which menu is open (a gold underline), read from the panels themselves
  const OPEN = [['bPhone', 'phone', 'flex'], ['bEmpire', 'hudP', 'block'], ['bPlaces', 'places', 'block'], ['bHelp', 'help', 'block']];
  const sync = () => {
    for (const [b, p, d] of OPEN) { const B = document.getElementById(b), P = document.getElementById(p); if (B && P) B.classList.toggle('open', P.style.display === d); }
    const S = document.getElementById('simP'), on = S && S.style.display === 'flex', tab = S && S.querySelector('[data-t].on');
    const sw = document.getElementById('bSwap'), lf = document.getElementById('bLife');
    if (sw) sw.classList.toggle('open', !!(on && tab && tab.dataset.t === 'house')); if (lf) lf.classList.toggle('open', !!(on && tab && tab.dataset.t !== 'house'));
    const lp = document.getElementById('lifePill'), nd = document.getElementById('needs'); if (lp && nd) lp.classList.toggle('open', nd.style.display === 'block');
  };
  setInterval(sync, 300);
  // the first loading screen: a progress bar fed by the "Loading the city… 37%" line
  const msg = document.getElementById('loadMsg'), bar = document.querySelector('#load .lb i');
  if (msg && bar) new MutationObserver(() => { const m = /(\d+)\s*%/.exec(msg.textContent || ''); if (m) bar.style.width = Math.max(8, Math.min(100, +m[1])) + '%'; }).observe(msg, { childList: true, characterData: true, subtree: true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();

export { svg };

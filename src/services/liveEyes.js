// His phone's camera on a live call with J.A.R.V.I.S. (owner, 2026-12-31: "We need you to be able to look at my camera also so I can
// show you things, and we can talk back and forth to each other."). The live voice model can't take pictures, so this is his sight:
// a picture every second or two goes to his server (POST /shared/see, server/liveEyes.js), which says what is in view when the view
// changed, and those words are kept as the newest thing in the live conversation (realtimeVoice.showLive). Talking never waits for it.
// Something exact ("what does this say?") is a look of its own: look(question), through the look_at_camera tool.
//
//   const e=createEyes({shoot,see,show,onState})
//     shoot() -> Promise<base64 jpeg>      one picture now
//     see({image,question,fresh}) -> Promise<{scene}|{same}|{answer}>
//     show(text)                            what he sees, into the conversation (the last one is replaced)
//     onState('starting'|'seeing'|'blind', why)
//   e.start() e.stop() e.heard() e.flipped() e.look(question)
const GAP_MS=1500;        // start of one look to the start of the next, while they talk
const QUIET_GAP_MS=4000;  // nobody has said anything for QUIET_AFTER_MS: no need to hurry
const QUIET_AFTER_MS=30000;
const KICK_MS=700;        // he starts talking: look now, but never closer together than this
const BLIND_AFTER=3;      // looks failing in a row before he (and J.A.R.V.I.S.) is told
const OLD_MS=8000;        // or this long with no good look at all: what he saw last must not pass for "right now"
const LOOK_MS=8000;         // he is waiting: after this he says he couldn't get a clear look

export const EYES_ON=(which='rear')=>`[CAMERA] His phone's ${which} camera is just coming on. What you see follows in a moment; until then, don't guess.`;
export const EYES_OFF="[CAMERA] His phone's camera is off now. You see nothing. What you saw before is a memory, not what is there now.";
export const EYES_BLIND=why=>`[CAMERA] His camera is on but you can't see through it right now (${why}). Say so plainly if he shows you something; never guess.`;
const SCENE=(t,which)=>`[CAMERA] What you see right now, live through his phone's ${which} camera: ${t}`;
export const CAMERA_OFF_ANSWER="His camera is off, so you see nothing. Tell him so in a few words and ask him to turn the camera on.";

const within=(p,ms,why)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(new Error(why)),ms);})]).finally(()=>clearTimeout(t));};
// What went wrong, in words he can use.
export function plainWhy(e){
  const m=String(e&&e.message||e||'');
  if(/network request failed|failed to fetch|took too long|timed? ?out|aborted/i.test(m))return 'the connection is too slow right now';
  if(/not logged in/i.test(m))return 'the Grok sign-in has run out: tell A.R.A. "log in to Grok"';
  if(/camera/i.test(m))return m;
  if(/\b429\b|capacity|limit/i.test(m))return 'Grok is turning looks away for the moment';
  return m.slice(0,120)||'no reason given';
}

export function createEyes({shoot,see,show,onState=()=>{}}){
  let run=0,timer=null,looking=false,again=false,anew=false,last=0,talkAt=0,fails=0,need=true,view=0,state='',blind='',oldTimer=null,why='',which='rear';
  const say=(st,why='')=>{const k=st+why;if(k!==state){state=k;onState(st,why);}};
  const next=ms=>{clearTimeout(timer);const my=run;timer=setTimeout(()=>tick(my),Math.max(0,ms));};
  const goBlind=w=>{need=true;if(blind!==w){blind=w;show(EYES_BLIND(w));}say('blind',w);}; // told again only when the reason changes
  const good=()=>{clearTimeout(oldTimer);const my=run;oldTimer=setTimeout(()=>{if(my===run&&run)goBlind(why||'the connection is too slow right now');},OLD_MS);};
  async function tick(my){
    if(my!==run||!my||looking)return;
    looking=true;again=false;last=Date.now();const v=view,fresh=need||anew;anew=false;
    try{
      const image=await shoot();
      if(my!==run)return;
      if(image){ // null: he is in another app
        const r=await see({image,fresh});
        if(my!==run)return;
        fails=0;why='';good();
        if(v!==view)return; // he turned to the other camera while this one was out
        if(r&&r.scene){need=false;blind='';show(SCENE(r.scene,which));}
        if(!need)say('seeing');
      }else{clearTimeout(oldTimer);goBlind('he has gone to another app, so the camera is asleep');}
    }catch(e){
      if(my!==run)return;
      fails++;anew=true;why=plainWhy(e); // the server may have looked and its words got lost: never "the same" next time
      if(fails>=BLIND_AFTER||blind)goBlind(why);
    }finally{
      looking=false;
      if(my===run){
        const gap=fails?Math.min(15000,GAP_MS*2**Math.min(fails,4)):Date.now()-talkAt<QUIET_AFTER_MS?GAP_MS:QUIET_GAP_MS;
        next(again?KICK_MS:gap-(Date.now()-last));
      }else if(run)next(0);   // stopped and started again while this one was out
    }
  }
  return{
    start(w='rear'){if(run)return;which=w;run=Date.now()+Math.random();fails=0;need=true;talkAt=Date.now();state='';blind='';why='';say('starting');show(EYES_ON(which));good();next(0);},
    stop(){if(!run)return;run=0;clearTimeout(timer);clearTimeout(oldTimer);show(EYES_OFF);},
    // he started talking: a real look at what he is talking about, even if the view seems not to have changed (a label can)
    heard(){talkAt=Date.now();if(!run||fails)return;anew=true;if(looking)again=true;else next(KICK_MS-(Date.now()-last));},
    // the other camera: what was in view isn't any more
    flipped(w=which==='rear'?'front':'rear'){if(!run)return;which=w;view++;need=true;blind='';say('starting');show(EYES_ON(which));if(looking)again=true;else next(0);},
    async look(question){
      const my=run;if(!my)return CAMERA_OFF_ANSWER;
      talkAt=Date.now();
      try{
        return await within((async()=>{
          for(let v=view,n=0;;v=view,n++){
            const image=await shoot();if(!image)throw new Error('the camera gave no picture');
            const r=await see({image,question:String(question||'').trim()||'What is he showing?'});
            if(my!==run)return CAMERA_OFF_ANSWER;
            if(v!==view&&n<2)continue; // he turned to the other camera meanwhile
            if(!r||!r.answer)throw new Error('nothing came back');
            return `WHAT YOU SEE (live, just now): ${r.answer}\n(Just say what it is. Not "still", "same" or "back to": he only knows what you have said out loud.)`;
          }
        })(),LOOK_MS,'the look took too long');
      }catch(e){return `You couldn't get a clear look (${plainWhy(e)}). Tell him so in a few words; don't guess what it is.`;}
    },
    on:()=>!!run,
  };
}
// Which size to take pictures in: big enough to read a label, small enough to send every second or two. 4:3, 1200-1700 wide when the
// phone has one, else the closest 4:3 above 900, else '' (leave it as it is).
export function pickSize(sizes){
  const L=(sizes||[]).map(s=>/^(\d+)x(\d+)$/.exec(String(s))).filter(Boolean).map(m=>({s:m[0],w:Math.max(+m[1],+m[2]),h:Math.min(+m[1],+m[2])})).filter(x=>Math.abs(x.w/x.h-4/3)<0.02&&x.w>=900);
  return(L.sort((a,b)=>Math.abs(a.w-1280)-Math.abs(b.w-1280))[0]||{s:''}).s;
}

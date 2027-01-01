// J.A.R.V.I.S.'s hands on his phone, on their live call (owner, 2026-12-31: control of his phone's screen like Skydive: "see, talk, and
// control his phone screen"). He says "open Spotify and play something"; J.A.R.V.I.S. calls use_phone; this goes round: look at the
// screen, ask his server what to do next (POST /shared/hands, server/phoneHands.js), do it, look again, while the two of them keep
// talking. Before a press that sends, posts, buys or deletes it stops and asks him; his yes (out loud, or the YES button) is the only
// thing that lets it through. It lets go the moment he says stop, presses STOP, touches the screen himself, or the call ends.
//
//   const h=createHands({phone, think, judge, tell, note, quiet, onState})
//     phone: modules/phone-control   think(body)->step   judge({question,heard})->{verdict}
//     tell(text)    into the live conversation, and J.A.R.V.I.S. speaks on it
//     note(text)    how the screen job stands, the newest thing he knows; nothing is said because of it
//     noisy()       something else is playing out loud: a spoken yes could be a video's
//   h.use({task,words}) -> what the live model gets back    h.heard(text,from)    h.partial(text)    h.stop(how)    h.event(type)    h.end()
const MAX_STEPS=45,MAX_MS=6*60000;
const ASK_MS=90000;        // no answer: nothing is pressed
const SETTLE_MS=2500;      // longest wait for the screen to stop moving after something was done
const CARRY_MS=5*60000;    // "carry on" soon after: he still knows what he did
const SAME=4;              // the same thing in a row without getting anywhere

export const HANDS_OFF="Screen control isn't switched on, so you can't touch his phone. Tell him in a few words: tap the SCREEN CONTROL button on this call and it walks him through it.";
const S='[YOUR HANDS ON HIS PHONE] ';
// Plain stop words on their own: no model is asked, he just lets go. Anything else that means stop comes through stop_phone.
const STOP=/^(?:(?:no|hey|jarvis|okay|ok|yo|please|oh|whoa)\s+)*(?:stop|stop (?:it|that|there|right there|now|stop)|wait|wait wait|hold on|hold up|hang on|cancel|cancel (?:it|that)|never ?mind|hands off|let go|whoa)(?:\s+(?:please|jarvis|sir|stop|wait|a second|a minute|man|bro))*$/;
export const isStop=t=>STOP.test(String(t||'').toLowerCase().replace(/j\.?a\.?r\.?v\.?i\.?s\.?/g,'jarvis').replace(/[^a-z' ]+/g,' ').replace(/\s+/g,' ').trim());
export function handsWhy(e){
  const m=String(e&&e.message||e||'');
  if(/network request failed|failed to fetch|took too long|timed? ?out|aborted/i.test(m))return 'the connection is too slow right now';
  if(/not logged in/i.test(m))return 'the Grok sign-in has run out: he should tell A.R.A. "log in to Grok"';
  if(/\b429\b|capacity|limit/i.test(m))return 'Grok is turning you away for the moment';
  return m.slice(0,160)||'no reason given';
}

// What a press changed, in words, for the next step: "Turn on now" gone and "Turn off now" in its place says it worked (the quick model
// pressed it straight back off, twice, when it only saw the new screen). '' = a different app or too much changed to say.
export function changed(a,b){
  if(!a||!b||a.pkg!==b.pkg)return'';
  const words=s=>new Map(s.items.filter(i=>i.label||i.value).map(i=>{const t=`${i.label||''}${i.value?` holding "${i.value}"`:''}${(i.state||[]).filter(x=>x!=='typing here').map(x=>` (${x})`).join('')}`.slice(0,90);return[t,1];}));
  const A=words(a),B=words(b),fresh=[...B.keys()].filter(k=>!A.has(k)),gone=[...A.keys()].filter(k=>!B.has(k));
  if(!fresh.length&&!gone.length)return' -> nothing on the screen changed';
  if(fresh.length>6||gone.length>6)return'';
  return` -> ${[gone.length&&`gone: ${gone.slice(0,4).map(x=>`"${x}"`).join(', ')}`,fresh.length&&`now there: ${fresh.slice(0,4).map(x=>`"${x}"`).join(', ')}`].filter(Boolean).join('; ')}`;
}
// After his yes: is this still the screen he said yes to? He may have scrolled, changed the words or gone to another app meanwhile.
// -> the same press on the screen as it is now, or null.
export function still(a,was,now,question=''){
  if(was.pkg!==now.pkg||!!now.locked)return null;
  // the words around it: a clock or one new line is nothing, but another mail, another total or number, or anything the question was about is
  const asks=` ${flat(question)} `; // a time he was asked about ("Book it for 7:30?") is no clock: it has to be that time
  const tick=t=>t.replace(/[-−]?\b\d{1,2}(?::\d\d){1,2}\b|\b\d+ ?(?:s|m|h|sec|min|seconds?|minutes?|hours?)(?: ago)?\b/gi,x=>asks.includes(` ${flat(x)} `)?x:'#');
  const list=s=>new Set(s.items.filter(i=>i.label).map(i=>tick(i.label))),A=list(was),B=list(now),q=` ${flat(question)} `;
  // what is GONE tells: a page that was still filling in only adds to what was there (he was asked twice for one text because of that)
  const gone=[...A].filter(x=>!B.has(x)),more=[...B].filter(x=>!A.has(x));
  if(gone.length>Math.min(2,A.size/2)||more.length>8||gone.some(x=>/\d/.test(x)||flat(x).split(' ').some(w=>w.length>1&&!SMALL.test(w)&&q.includes(` ${w} `))))return null;
  const fields=s=>s.items.filter(i=>i.role==='field').map(i=>`${i.label}=${i.value||''}`).join('|');
  if(fields(was)!==fields(now))return null;
  if(a.i!=null){
    const w=was.items[a.i-1],same=now.items.filter(i=>w&&i.role===w.role&&i.label===w.label);
    const it=same.length>1?same.find(i=>Math.abs(i.x-w.x)<2&&Math.abs(i.y-w.y)<2):same[0];
    return it?{...a,i:it.i,n:now.n,pkg:now.pkg}:null;
  }
  // by place: what is under it has to be what was; the Enter key: the same box
  const under=s=>a.x==null?(s.items.find(i=>(i.state||[]).includes('typing here'))||{}).label:(s.items.filter(i=>i.role!=='scrolling area'&&Math.abs(a.x-i.x)<=(i.bw||0)/2&&Math.abs(a.y-i.y)<=(i.bh||0)/2).sort((x,y)=>x.bw*x.bh-y.bw*y.bh)[0]||{}).label;
  return tick(under(was)||'')===tick(under(now)||'')?{...a,n:now.n,pkg:now.pkg}:null;
}
const SMALL=/^(?:to|the|it|in|on|at|of|an|and|or|is|you|your|for|with|this|that|from|by|now|sir)$/;
const flat=t=>String(t||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const bare=x=>String(x).split(' -> ')[0];

export function createHands({phone,think,judge,tell,note,noisy=async()=>false,onState=()=>{}}){
  let run=0,token=0,job=null,pending=null,last=null,apps=null,beat=null,on=true,dead=false,inFront=true,stoppedAt=0,yesSaid=null,talking=0;
  const live=my=>my===run&&!!run&&!dead;
  const show=(mode,text='')=>{try{phone.show(mode,text);}catch{}};
  const state=s=>onState(s,job);
  function letGo(){
    run=0;clearInterval(beat);beat=null;
    try{phone.halt();}catch{}
    if(job)last={...job,at:Date.now()};
    const p=pending;pending=null;job=null;
    if(p){clearTimeout(p.timer);p.res('gone');}
    show(dead||inFront?'':'idle');state('idle');
  }
  // It is over, one way or another: what J.A.R.V.I.S. tells him.
  function finish(my,text){if(!live(my))return;letGo();note(S+'You are not doing anything on his phone right now.');tell(text);}

  // when it ends badly, he still hears what really went out
  const gone=()=>job&&job.real.length?` But this WAS done, on his yes, and stays done: ${job.real.join('; ')}. Tell him that part too.`:'';

  async function go(my){
    try{
      token=await phone.begin();
      if(!live(my)){if(!run)phone.halt();return;}
      beat=setInterval(()=>{try{phone.beat();}catch{}},4000);
      if(!apps)apps=await phone.apps().catch(()=>null);
      let plan='',planned=-1;
      const t0=Date.now();let fails=0,rethink=0,idle=0,redos=0,missed=0,asked='',before=null;
      for(let n=0;live(my);n++){
        if(n>=MAX_STEPS||Date.now()-t0-idle>MAX_MS)return finish(my,`${S}You have been at it for a long while and it still isn't done. Tell him so, with how far you got: ${job.did.slice(-3).join('; ')}. Ask if you should keep going.${gone()}`);
        let scr=await phone.look(token,true,job.did.length||n?SETTLE_MS:0);
        for(let w=0;w<2&&live(my)&&!scr.locked&&!scr.items.length;w++){await new Promise(res=>setTimeout(res,500));if(live(my))scr=await phone.look(token,true,900);} // still coming up; a permission box stays empty and is worked from its picture
        if(!live(my))return;
        if(scr.locked)return finish(my,`${S}His phone is locked, so you can't do anything on it. Ask him to unlock it and say go.`);
        if(before&&job.did.length===before.n){const d=changed(before.s,scr);if(d)job.did[before.n-1]+=d;}
        before=null;
        const{image,...screen}=scr,heardAt=job.said.length,words=job.words,ver=job.ver;
        if(planned!==ver){ // thought out properly once, while the first app is opening
          planned=ver;plan='';
          think({planning:true,task:job.task,words:job.words,apps:apps||[]}).then(p=>{if(live(my)&&planned===ver)plan=(p&&p.plan)||'';}).catch(()=>{});
        }
        let r;
        try{r=await think({plan,task:job.task,words:job.words,said:job.said,apps:apps||[],screen,image,did:job.did});fails=0;}
        catch(e){
          if(!live(my))return;
          if(++fails>=3)return finish(my,`${S}You had to stop: ${handsWhy(e)}. Tell him plainly, and what is left undone.${gone()}`);
          await new Promise(res=>setTimeout(res,600*fails));continue;
        }
        if(!live(my))return;
        if(job.ver!==ver||((job.said.length!==heardAt||job.words!==words)&&rethink<2)){rethink++;continue;} // he said something while that was being worked out
        rethink=0;
        if(r.caption&&!r.ask){show('work',r.caption);note(`${S}Right now: ${r.caption}. Not finished: never say it is done until you are told so.`);}
        if(r.redo){ // it looked finished and isn't
          if(++redos>4)return finish(my,`${S}You could not get it right: ${r.redo}. Tell him that plainly. Never say it was done.${gone()}`);
          job.did.push(`you thought you were there, but: ${r.redo}`);show('work','Putting it right');continue;
        }
        if(r.done)return finish(my,`${S}Done. Tell him now, in a few words of your own: ${r.done}`);
        if(r.stuck)return finish(my,`${S}You could not finish it: ${r.stuck}. Tell him that plainly. Never say it was done.${gone()}`);
        if(r.question)return finish(my,`${S}You need him before you can go on. Ask him: ${r.question} When he answers, call use_phone again with the whole task and his answer in it.`);
        let acts=r.actions||[],yes=false;
        if(r.ask){
          const a0=Date.now(),v=await asking(my,r.ask);idle+=Date.now()-a0;
          if(!live(my))return;
          if(v==='no')return finishQuiet(my,'He said no, so it was not pressed. What was typed is still there.');
          if(v==='no-button')return finish(my,`${S}He pressed NO, so you left it. Say so in two or three words.`);
          if(v==='late')return finish(my,`${S}He never answered "${r.ask}", so it was NOT done. Tell him it is still waiting there.`);
          if(v==='moved'){show('work','On it');continue;}
          if(v==='change'){job.did.push(`asked him "${r.ask}" and he wants it changed`);show('work','Changing it');continue;}
          job.did.push(`asked him "${r.ask}": he said yes`);show('work','On it');const said1=job.said.length,ver1=job.ver;
          const seen=!screen.items.length; // only the picture showed it: the picture has to be looked at again
          const{image:pic,...now}=await phone.look(token,seen,0);
          if(!live(my))return;
          let a=still(r.action,screen,now,r.ask);
          if(a&&seen){
            const c=await think({confirm:{question:r.ask,say:r.action.say},task:job.task,words:job.words,screen:now,image:pic,did:job.did}).catch(()=>null);
            if(!live(my))return;
            if(!c||!c.ok)a=null;
          }
          if(!a&&++missed>=2)return finish(my,`${S}He said yes, but the screen keeps changing under your finger, so it was NOT pressed. Tell him to press it himself: ${r.ask}${gone()}`);
          if(!a){job.did.push('but the screen had changed by then, so it was NOT pressed: look again, put it right, and ask him again');continue;}
          // his thumb on YES is the last word (stop, STOP and a changed job still count). After a spoken yes, what he says before the press is
          // understood first: "no, don't" holds it, "thank you" or J.A.R.V.I.S.'s own "on it" coming back does not.
          let hold=job.ver!==ver1;
          if(!hold&&v!=='yes-button'){
            for(const w0=Date.now();live(my)&&talking&&Date.now()-w0<8000;)await new Promise(res=>setTimeout(res,50));
            if(!live(my))return;
            const since=job.said.slice(said1);hold=!!talking;
            for(const t of since){if(hold)break;const j=await judge({question:r.ask,heard:t}).catch(()=>null);if(!live(my))return;if(j&&j.verdict==='NO')return finishQuiet(my,'He said yes and then no, so it was not pressed. What was typed is still there.');hold=!j||j.verdict==='CHANGE';}
            hold=hold||job.ver!==ver1;
          }
          if(hold){
            if(job.ver===ver1&&++missed>=2)return finish(my,`${S}You couldn't be sure of his yes, so it was NOT pressed. Tell him to press it himself: ${r.ask}${gone()}`);
            job.did.push('he spoke again right after his yes, so it was NOT pressed: read what he said since, and ask him again if he still wants it');continue;
          }
          yes=true;asked=`"${r.ask}"`;acts=[a];
        }
        const mark=job.did.length;
        for(const a of acts){
          if(!live(my))return;
          try{
            const got=await phone.act(token,a);
            if(yes)job.real.push(asked||a.say);
            job.did.push(yes?`${a.say}, on his yes. THAT IS DONE AND CAN'T BE TAKEN BACK: never press it or anything like it again in this job. Now only look at how it went`:got&&got!=='done'?got:a.say);
          }
          catch(e){if(!live(my))return;job.did.push(`${a.say}: it did NOT work${yes?' and was not pressed, so he has to be asked again':''} (${handsWhy(e)})`);break;}
        }
        if(job.did.length>mark&&!/did NOT work/.test(job.did[job.did.length-1]))before={s:screen,n:job.did.length};
        if(r.then&&live(my)){if(/did NOT work/.test(job.did.slice(-1)[0]))continue;return finish(my,`${S}Done. Tell him now, in a few words of your own: ${r.then}`);}
        const d=job.did,end=d.slice(-SAME);
        if(end.length===SAME&&end.every(x=>bare(x)===bare(end[0]))&&!/^scrolled|^did wait|"[^"]{1,2}"/.test(end[0]))return finish(my,`${S}You kept trying the same thing and it changed nothing: ${bare(end[0])}. Tell him you're stuck there.${gone()}`);
      }
    }catch(e){if(live(my))finish(my,`${S}You had to let go of the phone: ${handsWhy(e)}. Tell him plainly; whatever you were doing is not finished.${gone()}`);}
  }
  const finishQuiet=(my,text)=>{if(!live(my))return;letGo();note(S+text);};

  async function asking(my,question){
    const loud=!!(await noisy().catch(()=>false));
    if(!live(my))return 'gone';
    show('ask',question);state('asking');
    note(`${S}You are about to do something real and it waits for his yes: "${question}" Nothing has been pressed yet.`);
    const v=await new Promise(res=>{
      pending={question,at:Date.now(),res,loud,timer:setTimeout(()=>{pending=null;res('late');},ASK_MS)};
      tell(`${S}Ready, and it needs his yes first. Ask him exactly this, and nothing more: ${question}${loud?' Something is playing out loud, so tell him to press YES on the screen.':''} When he answers, say at most two or three words; the press is made for you, and you are told how it went.`);
    });
    if(live(my))state('working');
    return v;
  }
  const settle=v=>{const p=pending;if(!p)return;pending=null;clearTimeout(p.timer);p.res(v);};

  return{
    busy:()=>!!run,asking:()=>!!pending,isOn:()=>on,
    setOn(v){on=!!v;if(!on&&run){letGo();note(S+'He switched screen control off. You can\'t touch his phone.');}else note(S+(on?'Screen control is on: you can use his phone when he asks.':'Screen control is off. You can\'t touch his phone.'));},
    // from: when he began the words this came out of
    async use({task='',words='',from=0}={}){
      const t=String(task||'').trim()||String(words||'').trim();
      if(dead)return'The call is over.';
      if(yesSaid&&from&&from===yesSaid.from)return{quiet:true,text:'That was his yes, and it is taken. Say nothing more about it until you are told how it went.'}; // the live model hands it in as a new job too
      if(!on)return HANDS_OFF;
      if(!t)return'Nothing was done: say what to do on his phone, in full.';
      let st=null;try{st=await phone.status();}catch{}
      if(!st||!st.allowed)return HANDS_OFF;
      if(!st.ready)return'His phone says screen control is switched on but it is not answering. Tell him to switch "J.A.R.V.I.S. screen control" off and on again in the phone\'s Accessibility settings.';
      if(run&&job&&pending){ // he is being asked: his "yes" often comes through here too, as a whole new job. What his words mean decides.
        const p=pending;
        if(from&&p.loudYes===from)return{quiet:true,text:'That was a yes, but it has to be pressed on the screen. Say nothing more.'};
        for(const a0=Date.now();pending===p&&(p.judging||p.yes||Date.now()-a0<1500);)await new Promise(res=>setTimeout(res,50));
        if(from&&p.loudYes===from)return{quiet:true,text:'That was a yes, but it has to be pressed on the screen. Say nothing more.'};
        if(pending!==p||!run||!job)return{quiet:true,text:'Taken in. Say nothing more about it until you are told how it went.'};
      }
      if(run&&job){ // he changed his mind, or added to it, while you work
        job.did.push(`— until now the job was "${job.task.slice(0,200)}"; he has just changed it —`);job.task=t;if(words)job.words=String(words);job.said=[];job.startedAt=Date.now();job.ver=(job.ver||0)+1;if(pending)settle('moved');
        return{quiet:true,text:'You are already at work on his phone and have taken this in. Say nothing more about it until you are told how it went.'};
      }
      const more=last&&Date.now()-last.at<CARRY_MS;
      job={task:t,words:String(words||''),startedAt:Date.now(),said:[],real:[],did:more?last.did.slice(-12).concat(`— that was for "${last.task.slice(0,200)}"; now: —`):[]};
      const my=run=Date.now()+Math.random();
      show('work','Looking at your screen');state('working');
      note(`${S}You have just started: ${t}. Not finished: never say it is done until you are told so.`);
      go(my);
      return{quiet:true,text:'STARTED, NOT DONE. You are working on his phone now. Say nothing more until you are told how it went; if he talks to you meanwhile, just talk with him.'};
    },
    // his words, whole; `from` = when he began saying them
    // over: he began while J.A.R.V.I.S. was speaking, so it may be J.A.R.V.I.S.'s own voice coming back
    async heard(text,from=Date.now(),over=false){
      talking=0;
      const t=String(text||'').trim();if(!t||!run||!job)return;
      if(isStop(t)){this.stop('voice');return;}
      if(from<job.startedAt){job.words=t;return;} // the order itself, written down a moment after it was acted on
      const p=pending;
      if(!p){job.said.push(t);return;}
      if(from<p.at-300)return; // said before he was asked
      if(over&&` ${flat(p.question)} `.includes(` ${flat(t)} `)){ // the question itself, heard back (or his own "send it" over it: he is told once)
        if(!p.echo){p.echo=true;note(`${S}Waiting for his yes: "${p.question}" If he seems to have said yes already, ask him to say yes once more or press YES.`);}
        return;
      }
      p.judging=(p.judging||0)+1;
      let v='LOST';try{v=(await judge({question:p.question,heard:t})).verdict;}catch{}
      p.judging--;
      if(pending!==p)return;
      if(v==='NO'){settle('no');return;}
      if(v==='CHANGE'){job.said.push(t);settle('change');return;}
      const again=()=>{p.yes='';tell(`${S}You didn't catch whether he still wants it. Nothing has been pressed. Ask him again: ${p.question}`);};
      if(v==='LOST'){if(p.yes)again();return;} // something he said after his yes could not be understood: it may have been "no"
      if(v==='YES')p.yes=t;
      if(!p.yes)return;
      // "yeah, send it… no, don't": the yes waits for him to finish, and for anything he said after it to be understood
      await new Promise(res=>setTimeout(res,350));
      for(const w0=Date.now();pending===p&&(p.judging||talking)&&Date.now()-w0<8000;)await new Promise(res=>setTimeout(res,50));
      if(pending!==p||!p.yes)return;
      if(p.judging||talking){again();return;}
      const n=await noisy().catch(()=>null);
      if(pending!==p)return;
      if(n==null?p.loud:n){ // a yes out of a video or a song is not his
        p.yes='';p.loudYes=from;if(!p.told){p.told=true;tell(`${S}You heard a yes, but something is playing out loud, so it doesn't count. Ask him to press YES on the screen.`);}
        return;
      }
      yesSaid={from};settle('yes');
    },
    // he is speaking right now (true), or has just stopped (false: his words follow in a moment)
    talk(yes){if(yes)talking=Date.now();else{const t=talking;setTimeout(()=>{if(talking===t)talking=0;},2500);}},
    partial(text){if(run&&isStop(text))this.stop('voice');},
    stop(how='voice'){
      if(!run)return Date.now()-stoppedAt<15000?{quiet:true,text:'Already stopped.'}:'You were not doing anything on his phone.'; // he says stop, and the live model calls it too
      const was=job?job.did.slice(-1)[0]:'';letGo();stoppedAt=Date.now();
      const how1=how==='touch'?'He touched the screen, so you let go at once: he has it now.':how==='button'?'He pressed STOP, so you let go at once.':'He said stop, so you let go at once.';
      note(`${S}${how1} It is not finished${was?` (the last thing you did: ${was})`:''}. Carry on only if he tells you to, by calling use_phone again with the whole task.`);
      if(how==='touch')tell(`${S}${how1} Tell him in under six words that he has it.`);
      return{quiet:true,text:'Stopped. You let go of his phone. It is not finished.'};
    },
    event(type){
      if(type==='stop')this.stop('button');
      else if(type==='touch')this.stop('touch');
      else if(type==='yes')settle('yes-button');
      else if(type==='no')settle('no-button');
      else if((type==='gone'||type==='off')&&run){const my=run;finish(my,`${S}Screen control ${type==='off'?'was switched off':'let go'} in the middle of it. Tell him it is not finished.`);}
    },
    // in front / behind another app: the little pill is only there when Empire OS isn't
    front(yes){inFront=!!yes;if(!run&&!dead)show(inFront?'':'idle');},
    end(){if(dead)return;yesSaid=null;dead=true;letGo();show('');},
    _last:()=>last,
  };
}

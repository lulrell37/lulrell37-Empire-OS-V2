// The song book at The Night Shift (karaokeIn.js, karaokeAct.js): eight songs of our own, words and tunes, nobody else's. Pure: the test reads it.
// A line is eight syllables ("-" joins the syllables of one word) over two bars. A tune is one [step of the scale, beats] for each of the eight.
const T={
  sway:[[4,1],[4,.5],[5,.5],[4,1],[2,1],[1,1],[2,1],[1,1.5],],lift:[[2,.5],[2,.5],[4,1],[5,1],[4,.5],[5,.5],[7,1.5],[5,1.5]],
  walk:[[0,1],[1,.5],[2,.5],[2,1],[4,1],[2,1],[1,1],[0,1.5]],ring:[[7,1],[7,.5],[8,.5],[7,1],[5,1],[4,1],[5,1],[4,1.5]],
  skip:[[4,.5],[4,.5],[2,.5],[4,.5],[5,1.5],[4,.5],[2,1],[0,1.5]],fall:[[7,1],[5,1],[4,.5],[2,.5],[4,1],[2,1],[1,.5],[0,1.5]]};
export const SONGS=[
  {id:'redline',name:'Last Train, Red Line',by:'slow',feel:'A slow one for two in the morning',level:1,bpm:80,root:57,minor:true,kit:'soft',chords:[[0,2,4],[5,7,9],[2,4,6],[4,6,8]],verse:T.sway,hook:T.lift,
    words:['Plat-form lights and no-bo-dy here','Cof-fee cold and the morn-ing near','One more name on the board to go','Eve-ry stop is a stop I know'],chorus:['Last train, red line, car-ry me through','E-ven the tun-nel sounds like you','Last train, red line, slow round the bend','Some-bo-dy wait-ing at the end']},
  {id:'jukebox',name:'Quarter in the Slot',by:'soul',feel:'Old soul, hand claps on two and four',level:2,bpm:102,root:53,kit:'funk',chords:[[0,2,4],[3,5,7],[4,6,8],[3,5,7]],verse:T.walk,hook:T.ring,
    words:['You came in with the rain on you','Red wool coat and a song or two','I had change and a wob-bly chair','You had a rib-bon in your hair'],chorus:['Drop a quar-ter, let the thing play','I got no plans but you to-day','Drop a quar-ter, push the wrong key','A-ny old song is good to me']},
  {id:'porch',name:'Leave the Porch Light On',by:'country',feel:'Country, everybody knows the hook',level:1,bpm:92,root:55,kit:'soft',chords:[[0,2,4],[3,5,7],[0,2,4],[4,6,8]],verse:T.walk,hook:T.sway,
    words:['Gra-vel road and the ra-di-o','Ma-ma’s house where the ros-es grow','Been gone long-er than I had planned','Mud on my boots and hat in hand'],chorus:['Leave the porch light on, I’m com-ing','I can hear that old fridge hum-ming','Leave the porch light on for me, dear','Two more hills and then I am here']},
  {id:'overtime',name:'Overtime',by:'funk',feel:'Funk. The whole room shouts the last word',level:2,bpm:110,root:52,minor:true,kit:'funk',chords:[[0,2,4,6],[0,2,4,6],[3,5,7],[4,6,8]],verse:T.skip,hook:T.ring,
    words:['Clock says five but the boss says six','Hands all ink and a back to fix','Lunch was a cook-ie and a prayer','Dan-cing back-wards in-to my chair'],chorus:['O-ver-time, put it on my tab','O-ver-time, catch a late night cab','O-ver-time, tell the band to stay','O-ver-time is my time to play']},
  {id:'moon',name:'Cardboard Moon',by:'slow',feel:'A slow dance under a paper moon',level:2,bpm:76,root:60,kit:'soft',chords:[[0,2,4,6],[5,7,9],[1,3,5],[4,6,8]],verse:T.fall,hook:T.lift,
    words:['Some-one paint-ed the stars too low','I bumped one with my hat just so','You laughed out loud and spilled your tea','And the whole sky swung down on me'],chorus:['Card-board moon on a piece of string','E-ven the qui-et starts to sing','Card-board moon and a bor-rowed coat','Out on the park-ing lot we float']},
  {id:'sunday',name:'Loud Like Sunday',by:'gospel',feel:'Big and glad, with the choir behind you',level:3,bpm:118,root:58,kit:'funk',chords:[[0,2,4],[3,5,7],[5,7,9],[4,6,8]],verse:T.skip,hook:T.lift,
    words:['Grand-ma’s fan and a row of hats','Hea-vy doors and the good dress slacks','Tam-bou-rine com-ing down the aisle','Eve-ry-bo-dy will be a while'],chorus:['Sing it, sing it loud like Sun-day','Hold it all the way to Mon-day','Lift it up till the win-dows shake','Ain’t no-bo-dy here half a-wake']},
  {id:'rooftop',name:'Rooftop Season',by:'pop',feel:'Summer pop. Fast words, easy tune',level:3,bpm:124,root:57,kit:'hip',chords:[[0,2,4],[4,6,8],[5,7,9],[3,5,7]],verse:T.skip,hook:T.ring,
    words:['Fold-ing chairs and a string of lights','Wa-ter-mel-on and Ju-ly nights','Neigh-bour’s dog on a pil-low throne','No-bo-dy’s look-ing at their phone'],chorus:['Roof-top sea-son, come up the stair','Smoke from the grill in all our hair','Roof-top sea-son, don’t let it end','Pass me a plate and pass a friend']},
  {id:'crown',name:'Heavy Is the Crown Street Bus',by:'power',feel:'A power ballad about public transport',level:3,bpm:88,root:55,minor:true,kit:'rock',chords:[[0,2,4],[5,7,9],[2,4,6],[6,8,10]],verse:T.fall,hook:T.lift,
    words:['Thir-ty peo-ple and one good seat','Some-bo-dy’s bag on both my feet','Bell goes ding and no-bo-dy moves','Thun-der is all the en-gine proves'],chorus:['Hea-vy is the Crown bus to-night','Car-ry me home through eve-ry light','Hea-vy, hea-vy, hold the rail tight','Next stop glo-ry, next on the right']}];
export const LANES=10;
const DEG=m=>m?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11],pitch=(S,d)=>S.root+12+DEG(S.minor)[((d%7)+7)%7]+12*Math.floor(d/7);
export const chord=(S,bar)=>S.chords[bar%S.chords.length].map(d=>pitch(S,d)-12);
export const syllables=l=>l.split(' ').flatMap(w=>w.split('-').map((s,i,a)=>({s,end:i===a.length-1})));
// the whole song on a clock: every note with its time, length, height and syllable; the lines with when to show them. Two bars in, eight lines, one bar to finish
export function score(S){const q=60/S.bpm,LINE=8,notes=[],lines=[];let b=8;
  [...S.words.map(w=>[w,S.verse]),...S.chorus.map(w=>[w,S.hook,1])].forEach(([w,tune,hook],li)=>{const syl=syllables(w);let at=b;lines.push({text:w.replace(/-/g,''),syl,t:b*q,end:(b+LINE)*q,hook:!!hook,first:notes.length});
    tune.forEach(([d,len],i)=>{notes.push({t:at*q,len:len*q*.86,lane:d,m:pitch(S,d),line:li,i,s:(syl[i]||{s:''}).s});at+=len;});b+=LINE;});
  return {notes,lines,q,start:8*q,end:(b+3)*q,bars:Math.ceil((b+3)/4)};}
// how much of one note he held: 1 for all of it; starting a little early or letting go late costs nothing
// A third of a note is starting it: one long breath through the whole song scores about sixty
export const held=(n,spans,sl=.13)=>{const slack=Math.min(sl,n.len*.28);let a=0;for(const [s,e] of spans){const x=Math.max(n.t+slack*.5,s),y=Math.min(n.t+n.len-slack,e);if(y>x)a+=y-x;}const on=spans.some(([s])=>Math.abs(s-n.t)<=.2);return Math.min(1,a/Math.max(.05,n.len-slack*1.5))*(on?1:.62);};
// singing through the gaps costs: the share of the time he held where there was nothing to sing
export function judge(notes,spans){let got=0,all=0,best=0,run=0,sung=0;for(const n of notes){const h=held(n,spans);got+=h*n.len;all+=n.len;if(h>=.6)best=Math.max(best,++run);else run=0;}
  for(const [s,e] of spans)sung+=e-s;const over=Math.max(0,sung-all*1.12)/all,pct=Math.max(0,Math.min(1,got/all-.6*over));return {pct,score:Math.round(pct*100),best};}
// singing without the game: how it goes is his charisma, how hard the song is, and the night
export const plain=(charisma,level,r)=>Math.round(Math.max(18,Math.min(99,46+charisma*4.6-(level-1)*7+(r-.5)*22)));
export const GRADE=[[92,'S','The whole room is on its feet.'],[80,'A','Somebody whistles. Somebody else buys you a drink.'],[65,'B','Good one. They sang the hook with you.'],[45,'C','You got through it, and they clapped like they meant it.'],[0,'D','Brave. The clapping is very kind.']];
export const grade=n=>GRADE.find(g=>n>=g[0]);
export const reward=(n,room)=>({fun:14+n*.22,social:(room?10:8)+n*.12,energy:-5,mood:n>=65?'laugh':'smile',charisma:.05+n*.0016,tip:room||n<80?0:n>=92?40:20});

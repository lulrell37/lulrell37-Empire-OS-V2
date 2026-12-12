// The world's places (Mr. Burrus, 2026-12-11). Positions are city units on the same ground the Empire City screen uses
// (x east, z south). `door` is where someone stands to go in; `interior` is a set of room ids a place may hold.
// Batman lives in Wayne Manor above the Batcave, Doom in Latveria, Abraham in his chapel, Jackie in the studio,
// Stephanie and Malaysia in a big mansion with a BIG underground lab (Spock, the alien, the blue and green clones and
// robots), Dion's family in their own mansion, and Mr. Burrus in a small bare box with a computer and a phone.
export const PLACES=[
  {id:'tower',name:'The Empire tower',kind:'office',at:[0,25],door:[0,22.5],owners:['ara','jarvis','selene','stephanie','atlas','haven','rogue','aisha','talon','scribe','hook','sage','wire','scout','nova','pulse','pen','andrew','forge','herald','woke','muse2','muse3'],interior:['floor1','floor2']},
  {id:'box',name:"Mr. Burrus's place",kind:'home',at:[-38,22],door:[-35.6,22],owners:['burrus'],interior:['room'],note:'A small, bare place with only a computer and his phone. He levels up as he does in real life.'},
  {id:'wayne',name:'Wayne Manor',kind:'estate',at:[34,-28],door:[34,-24.5],owners:['batman'],interior:['hall','study','batcave'],under:'batcave'},
  {id:'batcave',name:'The Batcave',kind:'underground',at:[34,-28],door:null,owners:['batman'],interior:['cave'],via:'wayne'},
  {id:'latveria',name:'Latveria',kind:'castle',at:[-34,-30],door:[-34,-26],owners:['doom'],interior:['throne','lab']},
  {id:'chapel',name:"Abraham's chapel",kind:'chapel',at:[22,-34],door:[22,-31],owners:['abraham'],interior:['nave']},
  {id:'studio',name:"Jackie's studio",kind:'studio',at:[-18,34],door:[-18,31],owners:['muse1'],interior:['shoot']},
  {id:'mansion',name:"Stephanie and Malaysia's mansion",kind:'mansion',at:[-34,2],door:[-30.5,2],owners:['stephanie','malaysia'],interior:['floor1','floor2','lab'],under:'lab',robot:{pink:true,moves:'between floors'}},
  {id:'lab',name:'The underground laboratory',kind:'underground',at:[-34,2],door:null,owners:['stephanie','spock','alien','cloneBlue','cloneGreen'],interior:['lab'],via:'mansion',big:true},
  {id:'dionMansion',name:"Dion's mansion",kind:'mansion',at:[34,10],door:[30.5,10],owners:['dion','elisa','dina','diondre','dino'],interior:['floor1','floor2']},
  {id:'park',name:'The park',kind:'park',at:[12,-12],door:null,owners:[],interior:[]},
];
export const placeById=id=>PLACES.find(p=>p.id===id)||null;
export const homeOf=person=>PLACES.find(p=>p.owners.includes(person))||null;
export const SPAWN_STREET=[0,20];   // outside the tower

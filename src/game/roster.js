// Who is in the game (Mr. Burrus, 2026-12-11). Office personas live in the Empire tower; the others live in the world.
// `look` is the photo each one was built from (file on the server's Telegram photo folder; the app never loads them),
// kept here so the check below can prove every reference photo is wired to a character.
import{PERSONA_LIST}from '../personas/personas';
export const PLAYABLE=['burrus','dion'];                       // he can switch between the two
export const PHOTOS={
  haven:'photo-1797005999759-t64m.jpg',ara:'photo-1797006077720-80x0.jpg',selene:'photo-1797006114577-uvg0.jpg',muse1:'photo-1797006152621-zsm0.jpg',
  stephanie:'photo-1797006181062-5uhb.jpg',aisha:'photo-1797006401241-ixid.jpg',
  resident1:'photo-1797006706095-7q0c.jpg',resident2:'photo-1797006706096-1we6.jpg',resident3:'photo-1797006845191-fee7.jpg',resident4:'photo-1797006883300-ozfj.jpg',
};
// who lives where in the world (the places are in places.js)
export const WORLD_PEOPLE=[
  {id:'burrus',name:'Mr. Burrus',home:'box',playable:true},{id:'dion',name:'Dion',home:'dionMansion',playable:true},
  {id:'elisa',name:'Elisa',home:'dionMansion'},{id:'dina',name:'Dina',home:'dionMansion'},{id:'diondre',name:'Diondre',home:'dionMansion'},{id:'dino',name:'Dino',home:'dionMansion'},
  {id:'malaysia',name:'Malaysia',home:'mansion'},{id:'spock',name:'Spock',home:'lab'},{id:'alien',name:'Alien',home:'lab'},
  {id:'cloneBlue',name:'Stephanie (blue clone)',home:'lab'},{id:'cloneGreen',name:'Stephanie (green clone)',home:'lab'},
  {id:'jackie',name:'Jackie',home:'studio',persona:'muse1'},
  {id:'resident1',name:'Resident 1',home:'street'},{id:'resident2',name:'Resident 2',home:'street'},{id:'resident3',name:'Resident 3',home:'street'},{id:'resident4',name:'Resident 4',home:'street'},
];
// outside the office: Batman at Wayne Manor, Doom in Latveria, Abraham at his chapel (they keep a desk in the app too)
export const OUTSIDE_PERSONAS={batman:'wayne',doom:'latveria',abraham:'chapel',muse1:'studio'};
// everyone who gets BOTH relationship bars
export function everyoneWithBars(){
  const ids=new Set(PERSONA_LIST.map(p=>p.id));WORLD_PEOPLE.forEach(p=>ids.add(p.id));return[...ids];
}

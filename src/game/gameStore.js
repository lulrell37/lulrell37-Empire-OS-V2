// Saves the game's own state (relationship bars, money, which playable character, where Burrus is) in app_settings, which the
// app already syncs to the server, so a new phone keeps it. Nothing here is ever earned or spent by itself.
import{getSetting,setSetting}from '../services/database';
import*as Rel from './relationships';
import*as Money from './money';
const K={rel:'game_relationships',money:'game_money',who:'game_playing',flow:'game_burrus_flow'};
let relCache=null;
export async function loadRelationships(){if(!relCache){try{relCache=Rel.parse(await getSetting(K.rel,'{}'));}catch{relCache={};}}return relCache;}
export async function relationshipOf(id){const all=await loadRelationships();return Rel.view(all[id]);}
// one thing he did with/to a person; saved at once. `text` is his message when it came from chat.
export async function touch(id,action,now=Date.now()){
  const all=await loadRelationships();relCache=Rel.bump(all,id,action,now);
  try{await setSetting(K.rel,Rel.serialize(relCache));}catch{}
  return Rel.view(relCache[id],now);
}
export async function touchFromText(id,text){return touch(id,Rel.classify(text));}
export async function loadMoney(){try{return Money.parse(await getSetting(K.money,'{}'));}catch{return Money.blank();}}
export async function saveMoney(fields){const cur=await loadMoney();const next=Money.set(cur,fields);if(!next)return null;await setSetting(K.money,Money.serialize(next));return next;}
export async function loadPlaying(){try{const v=await getSetting(K.who,'burrus');return v==='dion'?'dion':'burrus';}catch{return 'burrus';}}
export async function savePlaying(id){await setSetting(K.who,id==='dion'?'dion':'burrus');}

// Galaxy Watch Ultra -> Samsung Health -> Android Health Connect -> this file -> the Empire
// server (POST /health/daily) -> H.A.V.E.N. (owner's go, 2026-12-05; APK allowed for this change).
// Reads the watch's numbers out of Health Connect and posts DAILY SUMMARIES only (steps, active
// calories, sleep + stages, heart rate min/avg/max, resting HR, exercise sessions, SpO2): the raw
// samples are summarised in healthSummary.js and never leave the phone.
//
// Two paths. (1) This file, while the app is open: on open / return to the front and every
// 30 min (`startHealthSync`, App.js). (2) With the app CLOSED: the local module
// modules/health-background (Kotlin + WorkManager, ~every 15 min, survives reboots) reads the
// same summaries and posts to the same route; it needs Health Connect's "Access data in the
// background" switched on for this app (Settings shows it and opens the screen). react-native-
// health-connect 3.3.3 (and every newer release) is JS-driven only, so it can't do that itself.
// Without the module (older APK / iOS) or without the permission, path (1) is all there is. First connect backfills 7 days; after that today and
// yesterday (ET) are re-read each time (sleep is filed under the day he woke up).
import{Platform,Linking}from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import{loadBackend}from './keyStore';
import{etDate,dayWindow,summarizeDay,lowestSleepHr}from './healthSummary';
import bg from '../../modules/health-background';

const KEY='@empire_health_connect';
const HC_PACKAGE='com.google.android.apps.healthdata';
const TYPES=['Steps','ActiveCaloriesBurned','SleepSession','HeartRate','RestingHeartRate','ExerciseSession','OxygenSaturation'];
export const TYPE_LABELS={Steps:'Steps',ActiveCaloriesBurned:'Active calories',SleepSession:'Sleep',HeartRate:'Heart rate',RestingHeartRate:'Resting heart rate',ExerciseSession:'Exercise',OxygenSaturation:'Blood oxygen (SpO2)'};
const MIN_GAP_MS=15*60*1000, EVERY_MS=30*60*1000, BACKFILL_DAYS=7;

let running=null;

function lib(){
  if(Platform.OS!=='android')throw new Error('Health Connect is Android only.');
  try{return require('react-native-health-connect');}
  catch{throw new Error('This build of the app has no Health Connect support yet. Install the newest APK.');}
}
async function load(){try{return JSON.parse(await AsyncStorage.getItem(KEY)||'{}')||{};}catch{return{};}}
async function save(patch){const s={...await load(),...patch};await AsyncStorage.setItem(KEY,JSON.stringify(s));return s;}

// 'ready' | 'unavailable' | 'update' | 'notAndroid' | 'noModule'
async function availability(){
  if(Platform.OS!=='android')return 'notAndroid';
  let hc;try{hc=lib();}catch{return 'noModule';}
  try{
    const st=await hc.getSdkStatus();
    return st===hc.SdkAvailabilityStatus.SDK_AVAILABLE?'ready':st===hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED?'update':'unavailable';
  }catch{return 'unavailable';}
}
export const AVAILABILITY_TEXT={
  ready:'',
  unavailable:'Health Connect isn\'t on this phone. On Android 14 and newer it is built in (Settings › Health Connect); on older Android install "Health Connect" from the Play Store, then try again.',
  update:'Health Connect needs an update. Update "Health Connect by Android" in the Play Store, then try again.',
  notAndroid:'Health Connect is Android only.',
  noModule:'This build of the app has no Health Connect support yet. Install the newest APK.',
};

export async function getHealthStatus(){
  const s=await load();
  const avail=await availability();
  let granted=[];
  if(avail==='ready'){try{const hc=lib();await hc.initialize();granted=[...new Set((await hc.getGrantedPermissions()).filter(p=>p.accessType==='read').map(p=>p.recordType))];}catch(e){s.lastError=s.lastError||e.message;}}
  return{availability:avail,message:AVAILABILITY_TEXT[avail],connected:!!s.connected,granted,missing:TYPES.filter(t=>!granted.includes(t)),lastSync:s.lastSync||null,lastError:s.lastError||null,lastSummary:s.lastSummary||null,background:await getBackgroundStatus(!!s.connected)};
}

// Background sync state for Settings. state: 'on' | 'needsPermission' | 'noModule' | 'off' | 'unavailable'.
export async function getBackgroundStatus(connected=true){
  if(Platform.OS!=='android')return{state:'unavailable',text:'Background sync is Android only.'};
  if(!bg)return{state:'noModule',text:'This build has no background sync yet: it syncs only while the app is open. Install the newest APK.'};
  try{
    const st=await bg.status();
    const times={lastRun:st.lastRun||null,lastOk:st.lastOk||null,lastError:st.lastError||null,lastSummary:st.lastSummary||null};
    if(!st.available)return{state:'unavailable',text:'Health Connect isn\'t available, so there is no background sync.',...times};
    if(!connected)return{state:'off',text:'Connect Health first; background sync starts after that.',...times};
    if(!st.backgroundGranted)return{state:'needsPermission',text:'Background access is NOT allowed, so it syncs only while the app is open. Tap ALLOW BACKGROUND, then switch on "Access data in the background" for Empire OS.',...times};
    return{state:'on',text:'Background sync is on (about every 15 minutes, app closed).',...times};
  }catch(e){return{state:'unavailable',text:'Background sync status failed: '+e.message};}
}
// Hands the background job the server link (it can't read SecureStore) and schedules it. Never throws.
export async function enableBackground(){
  try{
    if(!bg)return false;
    const be=await loadBackend();
    if(!be)return false;
    await bg.enable(be.url,be.token);
    return true;
  }catch(e){await save({lastError:'background: '+e.message}).catch(()=>{});return false;}
}
export async function openBackgroundPermission(){try{return bg?await bg.openPermissionScreen():false;}catch{return false;}}
export async function openBatterySettings(){try{return bg?await bg.openBatterySettings():false;}catch{return false;}}

// Asks for the read permissions and syncs. Never throws: returns { ok, message }.
export async function connectHealth(){
  try{
    const avail=await availability();
    if(avail!=='ready'){
      if(avail==='update'||avail==='unavailable')Linking.openURL('market://details?id='+HC_PACKAGE).catch(()=>{});
      return{ok:false,message:AVAILABILITY_TEXT[avail]};
    }
    if(!await loadBackend())return{ok:false,message:'Link the Empire server first (Settings › Backend): the watch data is stored there.'};
    const hc=lib();
    await hc.initialize();
    let granted=[];
    try{granted=await hc.requestPermission(TYPES.map(recordType=>({accessType:'read',recordType})));}
    catch(e){await save({lastError:e.message});return{ok:false,message:'Health Connect didn\'t finish the permission screen: '+e.message};}
    const names=[...new Set((granted||[]).filter(p=>p.accessType==='read').map(p=>p.recordType))];
    if(!names.length)return{ok:false,message:'No permissions were granted, so nothing is read. Try again and allow at least Sleep and Steps. (Also check Samsung Health › Settings › Health Connect.)'};
    await save({connected:true,backfilled:false,lastError:null});
    await enableBackground();
    const r=await syncHealth({force:true});
    return r.ok?{ok:true,message:`Connected. ${names.length} of ${TYPES.length} data types allowed. ${r.message}`}:{ok:false,message:r.message};
  }catch(e){return{ok:false,message:e.message};}
}

export async function disconnectHealth(){
  await save({connected:false,lastError:null});
  try{if(bg)await bg.disable();}catch{}
  try{lib().openHealthConnectSettings();}catch{}
}

async function readAll(hc,type,w){
  const out=[];let token;
  for(let i=0;i<20;i++){
    const r=await hc.readRecords(type,{timeRangeFilter:{operator:'between',startTime:new Date(w.start).toISOString(),endTime:new Date(w.end).toISOString()},pageSize:1000,...(token?{pageToken:token}:{})});
    out.push(...(r.records||[]));token=r.pageToken;if(!token)break;
  }
  return out;
}
async function agg(hc,type,w){
  return hc.aggregateRecord({recordType:type,timeRangeFilter:{operator:'between',startTime:new Date(w.start).toISOString(),endTime:new Date(w.end).toISOString()}});
}

// One ET date -> the daily summary. A type that isn't allowed (or errors) is skipped, not fatal.
async function readDay(hc,date,granted,notes){
  const w=dayWindow(date);
  const has=t=>granted.includes(t);
  const safe=async(label,fn)=>{try{return await fn();}catch(e){notes.push(`${label}: ${e.message}`);return null;}};
  const recs={};
  if(has('Steps')){const r=await safe('steps',()=>agg(hc,'Steps',w));if(r)recs.steps=r.COUNT_TOTAL;}   // aggregate = de-duplicated across apps
  if(has('ActiveCaloriesBurned')){const r=await safe('active calories',()=>agg(hc,'ActiveCaloriesBurned',w));if(r&&r.ACTIVE_CALORIES_TOTAL)recs.activeKcal=r.ACTIVE_CALORIES_TOTAL.inKilocalories;}
  // sleep filed under the day it ended; read from the evening before
  let sleep=[];
  if(has('SleepSession')){sleep=(await safe('sleep',()=>readAll(hc,'SleepSession',{start:w.start-8*3600000,end:w.end})))||[];sleep=sleep.filter(s=>{const e=new Date(s.endTime).getTime();return e>=w.start&&e<w.end;});recs.sleepSessions=sleep;}
  if(has('HeartRate')){const recsHr=await safe('heart rate',()=>readAll(hc,'HeartRate',w));if(recsHr)recs.hrSamples=recsHr.flatMap(r=>r.samples||[]);}
  if(has('RestingHeartRate')){const r=await safe('resting heart rate',()=>readAll(hc,'RestingHeartRate',w));if(r)recs.restingHr=r.map(x=>x.beatsPerMinute);}
  if(has('ExerciseSession')){
    const r=await safe('exercise',()=>readAll(hc,'ExerciseSession',w));
    if(r){const names=Object.fromEntries(Object.entries(hc.ExerciseType||{}).map(([k,v])=>[v,k]));
      recs.exercise=r.map(x=>({type:x.title||String(names[x.exerciseType]||'workout').toLowerCase().replace(/_/g,' '),startTime:x.startTime,endTime:x.endTime}));}
  }
  if(has('OxygenSaturation')){const r=await safe('SpO2',()=>readAll(hc,'OxygenSaturation',w));if(r)recs.spo2=r.map(x=>x.percentage);}
  if(sleep.length&&!(recs.restingHr&&recs.restingHr.length)&&has('HeartRate')){
    const lo=sleep.reduce((a,s)=>Math.min(a,new Date(s.startTime).getTime()),Infinity),hi=sleep.reduce((a,s)=>Math.max(a,new Date(s.endTime).getTime()),0);
    const hrs=await safe('sleep heart rate',()=>readAll(hc,'HeartRate',{start:lo,end:hi}));
    if(hrs)recs.sleepHrLow=lowestSleepHr(hrs.flatMap(r=>r.samples||[]),sleep);
  }
  return summarizeDay(recs);
}

// Reads and posts. `force` skips the 15-minute gap. Never throws: { ok, message, days }.
export async function syncHealth({force=false}={}){
  if(running)return running;
  running=(async()=>{
    try{
      const s=await load();
      if(!s.connected)return{ok:false,message:'Not connected yet.',days:0};
      if(!force&&s.lastSync&&Date.now()-s.lastSync<MIN_GAP_MS)return{ok:true,message:'Synced a moment ago.',days:0,skipped:true};
      const avail=await availability();
      if(avail!=='ready'){await save({lastError:AVAILABILITY_TEXT[avail]});return{ok:false,message:AVAILABILITY_TEXT[avail],days:0};}
      const be=await loadBackend();
      if(!be){await save({lastError:'no Empire server linked'});return{ok:false,message:'Link the Empire server first (Settings › Backend).',days:0};}
      const hc=lib();await hc.initialize();
      const granted=[...new Set((await hc.getGrantedPermissions()).filter(p=>p.accessType==='read').map(p=>p.recordType))];
      if(!granted.length){await save({lastError:'no permissions granted'});return{ok:false,message:'Health Connect permissions were removed. Tap Connect Health again.',days:0};}
      const back=s.backfilled?1:BACKFILL_DAYS;
      const dates=[];for(let i=0;i<=back;i++)dates.push(etDate(Date.now()-i*86400000));
      const notes=[],days=[];
      for(const date of [...new Set(dates)].reverse()){
        const d=await readDay(hc,date,granted,notes);
        if(Object.keys(d).length)days.push({date,...d});
      }
      if(!days.length){
        await save({lastSync:Date.now(),backfilled:true,lastError:notes.length?notes[0]:null,lastSummary:'Health Connect had no data for those days yet. Open Samsung Health on the phone so the watch syncs, then try again.'});
        return{ok:true,message:'Health Connect had no data for those days yet. Open Samsung Health so the watch syncs, then sync again.',days:0};
      }
      const res=await fetch(be.url+'/health/daily',{method:'POST',headers:{Authorization:'Bearer '+be.token,'Content-Type':'application/json'},body:JSON.stringify({days,granted})});
      const j=await res.json().catch(()=>({}));
      if(!res.ok)throw new Error(j.error||`server ${res.status}`);
      const summary=`Sent ${j.kept?.length??days.length} day${days.length===1?'':'s'} of summaries.${notes.length?' Skipped: '+notes.slice(0,3).join('; ')+'.':''}`;
      await save({lastSync:Date.now(),backfilled:true,lastError:null,lastSummary:summary});
      enableBackground().catch(()=>{});   // refresh the job's server link / token
      return{ok:true,message:summary,days:days.length};
    }catch(e){
      await save({lastError:e.message}).catch(()=>{});
      return{ok:false,message:'Sync failed: '+e.message,days:0};
    }finally{running=null;}
  })();
  return running;
}

// App.js: on open / foreground, and a 30-minute timer while the app runs.
let timer=null;
export function startHealthSync(){
  load().then(st=>{if(st.connected)enableBackground();}).catch(()=>{});   // re-arms the background job after an update / reboot
  syncHealth().catch(()=>{});
  if(!timer)timer=setInterval(()=>{syncHealth().catch(()=>{});},EVERY_MS);
}
export function stopHealthSync(){if(timer){clearInterval(timer);timer=null;}}

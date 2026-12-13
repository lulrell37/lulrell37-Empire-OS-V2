// Phone notifications → Empire City (owner, 2026-12-12: "anything notification I get irl should
// come in game"). modules/notify-forward forwards each notification his phone shows to his own
// server (POST /game/phone-notify); the game's notifications read them from GET /game/feed.
// Android only, needs a fresh APK, and he has to allow Notification access for Empire OS.
import fwd from '../../modules/notify-forward';
import{loadBackend}from './keyStore';

export const available=()=>!!fwd;

// { state: 'noModule'|'noBackend'|'off'|'needsAccess'|'on', text, sent, lastSent, lastError }
export async function notifyStatus(){
  if(!fwd)return{state:'noModule',text:'This APK doesn\'t have it yet: it comes in the next build.'};
  try{
    const st=await fwd.status();
    const be=await loadBackend();
    const base={sent:st.sent||0,lastSent:st.lastSent||0,lastError:st.lastError||null};
    if(!be)return{...base,state:'noBackend',text:'Link the Empire server first (Backend above).'};
    if(!st.enabled)return{...base,state:'off',text:'Off. Turn it on to see your phone\'s notifications in Empire City.'};
    if(!st.granted)return{...base,state:'needsAccess',text:'On, but Android hasn\'t given Empire OS Notification access yet.'};
    return{...base,state:'on',text:'On: every notification on this phone goes to your server for Empire City.'};
  }catch(e){return{state:'off',text:e.message};}
}

export async function notifyOn(){
  if(!fwd)return{ok:false,message:'Needs the next APK.'};
  const be=await loadBackend();
  if(!be)return{ok:false,message:'Link the Empire server first (Settings › Backend).'};
  await fwd.enable(be.url,be.token);
  const st=await fwd.status();
  if(!st.granted){await fwd.openSettings();return{ok:true,message:'Turn on Empire OS in the list that just opened, then come back.'};}
  return{ok:true,message:'Your phone\'s notifications now go to Empire City.'};
}
export async function notifyOff(){try{if(fwd)await fwd.disable();}catch{}return{ok:true};}
export async function openNotifyAccess(){try{return fwd?await fwd.openSettings():false;}catch{return false;}}

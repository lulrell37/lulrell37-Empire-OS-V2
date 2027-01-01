// J.A.R.V.I.S.'s hands on his phone (android/…/HandsService.kt): reads what is on the screen, taps, types, scrolls and opens apps
// while they talk on a live call, in any app. Android only, and only after he switches it on in Accessibility settings. null where it
// isn't built in (iOS, an older APK): src/services/hands.js says so.
import{Platform,AppRegistry}from 'react-native';
let mod=null;
if(Platform.OS==='android'){
  try{mod=require('expo-modules-core').requireNativeModule('PhoneControl');}catch{mod=null;}
}
// React Native stops JavaScript's timers the moment another app is in front; a headless task keeps them going for as long as the call
// is up (LiveCallService.kt starts it, endKeep() ends it).
let endTask=null,wanted=false;
if(mod)AppRegistry.registerHeadlessTask('JarvisLiveCall',()=>()=>new Promise(r=>{if(!wanted)return r();endTask?.();endTask=r;}));
export const beginKeep=()=>{wanted=true;};
export const endKeep=()=>{wanted=false;const r=endTask;endTask=null;r?.();};
export default mod;

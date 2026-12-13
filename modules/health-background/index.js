// Background Health Connect sync (android/…/HealthBackgroundModule.kt): a WorkManager job that
// reads the watch's daily summaries and posts them to the Empire server every ~15 min with the
// app closed. null where it isn't built in (iOS, an older APK): callers fall back to the
// open-app sync in src/services/healthConnect.js.
import{Platform}from 'react-native';
let mod=null;
if(Platform.OS==='android'){
  try{mod=require('expo-modules-core').requireNativeModule('HealthBackground');}catch{mod=null;}
}
export default mod;

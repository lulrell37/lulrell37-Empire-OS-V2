// Every notification on his phone, into Empire City (android/…/NotifyListenerService.kt): an
// Android notification listener that forwards each one (app, title, text, time) to his own
// server's POST /game/phone-notify, where the game's notifications read it. Android only, and
// only after he allows "Notification access" for Empire OS. null where it isn't built in (iOS,
// an older APK): src/services/notifyForward.js says so.
import{Platform}from 'react-native';
let mod=null;
if(Platform.OS==='android'){
  try{mod=require('expo-modules-core').requireNativeModule('NotifyForward');}catch{mod=null;}
}
export default mod;

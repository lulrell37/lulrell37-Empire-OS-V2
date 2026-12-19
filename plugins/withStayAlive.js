// The game must not restart when hardware or the display changes (owner, 2026-12-19: "I would like if the game didn't reset after
// connecting multi control or switching between screens"). Android destroys and rebuilds the activity, and the game's WebView with it,
// for any configuration change MainActivity doesn't list. Expo 51's template lists keyboard|keyboardHidden|orientation|screenSize|
// screenLayout|uiMode; a mouse or Samsung Multi Control also changes navigation / touchscreen, and another display (DeX, a monitor,
// split screen) changes density / smallestScreenSize. Native: only in a fresh APK.
const{withAndroidManifest}=require('@expo/config-plugins');

const CHANGES=['keyboard','keyboardHidden','navigation','touchscreen','orientation','screenSize','smallestScreenSize','screenLayout',
  'density','uiMode','fontScale','layoutDirection','locale','colorMode','mcc','mnc'];

function stayAlive(manifest){
  const app=manifest.application&&manifest.application[0];
  const main=((app&&app.activity)||[]).find(a=>a.$&&a.$['android:name']==='.MainActivity');
  if(!main)throw new Error('withStayAlive: .MainActivity not found in AndroidManifest.xml');
  const had=String(main.$['android:configChanges']||'').split('|').filter(Boolean);
  main.$['android:configChanges']=[...new Set([...had,...CHANGES])].join('|');
  return manifest;
}
module.exports=config=>withAndroidManifest(config,c=>{stayAlive(c.modResults.manifest);return c;});
module.exports.stayAlive=stayAlive;module.exports.CHANGES=CHANGES;

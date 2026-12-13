// Health Connect for the Galaxy Watch sync (src/services/healthConnect.js). Our own plugin on
// purpose: react-native-health-connect 3.3.3's bundled plugin only adds the pre-Android-14
// rationale intent-filter. Health Connect also needs, all baked into the native build:
//   1. the READ_* permissions in the manifest (Health Connect hides an app that declares none),
//   2. the permissions-rationale intent-filter (Android 13 and older) on MainActivity,
//   3. the VIEW_PERMISSION_USAGE activity-alias (Android 14+, where Health Connect is part of
//      the OS and sends people to the app's privacy policy through this action),
//   4. a <queries> entry for the Health Connect package, and
//   5. HealthConnectPermissionDelegate.setPermissionDelegate(this) in MainActivity.onCreate, or
//      requestPermission() never returns.
// READ_HEALTH_DATA_IN_BACKGROUND is declared too: modules/health-background (WorkManager) reads
// with the app closed; the user switches it on in Health Connect (Additional access). No
// READ_HEALTH_DATA_HISTORY. minSdk 26 comes from expo-build-properties in app.json.
// Native: ships only in a fresh APK.
const PERMS=[
  'android.permission.health.READ_STEPS',
  'android.permission.health.READ_ACTIVE_CALORIES_BURNED',
  'android.permission.health.READ_SLEEP',
  'android.permission.health.READ_HEART_RATE',
  'android.permission.health.READ_RESTING_HEART_RATE',
  'android.permission.health.READ_EXERCISE',
  'android.permission.health.READ_OXYGEN_SATURATION',
  'android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND',
];
const HC_PACKAGE='com.google.android.apps.healthdata';
const RATIONALE='androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE';

function patchManifest(manifest){
  manifest['uses-permission']=manifest['uses-permission']||[];
  const have=new Set(manifest['uses-permission'].map(p=>p.$&&p.$['android:name']));
  for(const p of PERMS)if(!have.has(p))manifest['uses-permission'].push({$:{'android:name':p}});

  manifest.queries=manifest.queries||[];
  let q=manifest.queries.find(x=>Array.isArray(x.package));
  if(!q){q={package:[]};manifest.queries.push(q);}
  if(!q.package.some(p=>p.$&&p.$['android:name']===HC_PACKAGE))q.package.push({$:{'android:name':HC_PACKAGE}});

  const app=manifest.application[0];
  const main=(app.activity||[]).find(a=>a.$&&a.$['android:name']==='.MainActivity')||(app.activity||[])[0];
  if(!main)throw new Error('withHealthConnect: no activity in the manifest');
  main['intent-filter']=main['intent-filter']||[];
  if(!main['intent-filter'].some(f=>(f.action||[]).some(a=>a.$['android:name']===RATIONALE)))
    main['intent-filter'].push({action:[{$:{'android:name':RATIONALE}}]});

  app['activity-alias']=app['activity-alias']||[];
  if(!app['activity-alias'].some(a=>a.$&&a.$['android:name']==='ViewPermissionUsageActivity'))
    app['activity-alias'].push({
      $:{'android:name':'ViewPermissionUsageActivity','android:exported':'true','android:targetActivity':main.$['android:name'],'android:permission':'android.permission.START_VIEW_PERMISSION_USAGE'},
      'intent-filter':[{action:[{$:{'android:name':'android.intent.action.VIEW_PERMISSION_USAGE'}}],category:[{$:{'android:name':'android.intent.category.HEALTH_PERMISSIONS'}}]}],
    });
  return manifest;
}

const IMPORT='import dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate';
const CALL='HealthConnectPermissionDelegate.setPermissionDelegate(this)';
// Kotlin MainActivity from the SDK 51 template: add the import and the call after super.onCreate(...).
function patchMainActivity(src){
  if(src.includes(CALL))return src;
  let out=src;
  if(!out.includes(IMPORT))out=out.replace(/^(package [^\n]+\n)/m,`$1\n${IMPORT}\n`);
  const re=/(super\.onCreate\([^)]*\)[;]?)/;
  if(!re.test(out))throw new Error('withHealthConnect: could not find super.onCreate(...) in MainActivity; add '+CALL+' there by hand');
  return out.replace(re,`$1\n    ${CALL}`);
}

function withHealthConnect(config){
  const{withAndroidManifest,withMainActivity}=require('@expo/config-plugins');
  config=withAndroidManifest(config,c=>{patchManifest(c.modResults.manifest);return c;});
  config=withMainActivity(config,c=>{
    if(c.modResults.language!=='kt')throw new Error('withHealthConnect: MainActivity is '+c.modResults.language+', expected Kotlin (SDK 51 template)');
    c.modResults.contents=patchMainActivity(c.modResults.contents);return c;
  });
  return config;
}
module.exports=withHealthConnect;
module.exports.patchManifest=patchManifest;
module.exports.patchMainActivity=patchMainActivity;
module.exports.PERMS=PERMS;

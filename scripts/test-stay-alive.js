// node scripts/test-stay-alive.js : the plugin that keeps the game running through hardware and display changes
const assert=require('assert'),fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../plugins/withStayAlive.js'),'utf8').replace(/const\{withAndroidManifest\}=.*\n/,'const withAndroidManifest=(c,f)=>c;\n');
const m={exports:{}};new Function('module','require',src)(m,require);const{stayAlive}=m.exports;
const man=c=>({application:[{activity:[{$:{'android:name':'.Other'}},{$:{'android:name':'.MainActivity','android:configChanges':c}}]}]});
const out=stayAlive(man('keyboard|keyboardHidden|orientation|screenSize|screenLayout|uiMode')).application[0].activity;
const l=out[1].$['android:configChanges'].split('|');
for(const k of['navigation','touchscreen','density','smallestScreenSize','keyboard','orientation','uiMode'])assert(l.includes(k),k);
assert.strictEqual(new Set(l).size,l.length,'no doubles');assert(!out[0].$['android:configChanges'],'other activities untouched');
assert.throws(()=>stayAlive({application:[{activity:[]}]}));
assert(JSON.parse(fs.readFileSync(path.join(__dirname,'../app.json'))).expo.plugins.includes('./plugins/withStayAlive'));
const g=fs.readFileSync(path.join(__dirname,'../src/screens/GameScreen.js'),'utf8');assert(/readBackend\(\)/.test(g)&&!/loadBackend\(/.test(g));
console.log('stay alive ok');

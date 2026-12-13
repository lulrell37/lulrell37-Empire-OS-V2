// EMPIRE OS — the game is the app (owner, 2026-12-13: "the realistic city replaces the old city. the realistic city is empire os
// now… the game is the whole app"). Full screen, his server's /city (server/routes/city.js, built from scratch/office-look3).
//
// The page gets his server key in the link's #hash (never sent to a server, kept in the page's own storage), so the in-game phone,
// HUD, chats and tasks work at once. Places in the game that are parts of the app (the Studio, Stephanie's lab, S.C.O.U.T.,
// P.U.L.S.E., Settings on the phone) post {type:'open', route} and the app opens that screen on top; every screen's back button
// already returns to 'Map', which is this one, still loaded underneath. {type:'openUrl'} opens a site the game can't show
// inside itself in the app's own full-screen browser.
import React,{useCallback,useEffect,useRef,useState}from 'react';
import{View,Text,StyleSheet,TouchableOpacity,ActivityIndicator,StatusBar,BackHandler}from 'react-native';
import{WebView}from 'react-native-webview';
import{useFocusEffect}from '@react-navigation/native';
import*as WebBrowser from 'expo-web-browser';
import{loadBackend}from '../services/keyStore';

// the app's screens a place in the game may open
const ROUTES=new Set(['HUD','Content','Laboratory','Leads','Analytics','Settings','Command']);

export function gameUrl(b){return `${String(b.url).replace(/\/+$/,'')}/city/#token=${encodeURIComponent(b.token)}&server=${encodeURIComponent(String(b.url).replace(/\/+$/,''))}`;}

export default function GameScreen({navigation}){
  const [backend,setBackend]=useState(undefined);   // undefined = still reading, null = none linked
  const [loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(null);
  const [key,setKey]=useState(0);
  const web=useRef(null);
  const read=useCallback(async()=>{const b=await loadBackend();setBackend(prev=>prev&&b&&prev.url===b.url&&prev.token===b.token?prev:b);},[]);
  useEffect(()=>{read();},[read]);
  // back from Settings with a newly linked server: pick it up
  useFocusEffect(useCallback(()=>{read();
    // Android back inside the game does nothing (the game is the app; leaving it is the home button)
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>true);return()=>sub.remove();},[read]));

  const onMessage=useCallback((e)=>{let m;try{m=JSON.parse(e.nativeEvent.data);}catch{return;}
    if(m&&m.type==='open'&&ROUTES.has(m.route))navigation.navigate(m.route,m.params||undefined);
    else if(m&&m.type==='openUrl'&&/^https?:\/\//i.test(String(m.url||'')))WebBrowser.openBrowserAsync(m.url).catch(()=>{});},[navigation]);

  if(backend===undefined)return <View style={s.root}><StatusBar hidden/><ActivityIndicator color="#ffd24a"/></View>;
  if(!backend)return(
    <View style={s.root}><StatusBar hidden/>
      <Text style={s.brand}>EMPIRE OS</Text>
      <Text style={s.msg}>Connect your Empire server to walk into the city.</Text>
      <TouchableOpacity style={s.btn} onPress={()=>navigation.navigate('Settings')} activeOpacity={0.8}><Text style={s.btnT}>Open Settings</Text></TouchableOpacity>
    </View>);
  return(
    <View style={s.full}><StatusBar hidden/>
      <WebView key={key} ref={web} source={{uri:gameUrl(backend)}} style={s.full} originWhitelist={['*']}
        javaScriptEnabled domStorageEnabled cacheEnabled cacheMode="LOAD_DEFAULT" androidLayerType="hardware"
        allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} allowsFullscreenVideo setSupportMultipleWindows={false}
        overScrollMode="never" bounces={false} scrollEnabled={false} textZoom={100}
        onMessage={onMessage}
        onLoadStart={()=>{setFailed(null);}} onLoadEnd={()=>setLoading(false)}
        onError={(e)=>{setLoading(false);setFailed(e.nativeEvent.description||'The city did not load.');}}
        onHttpError={(e)=>{if(e.nativeEvent.statusCode>=500){setLoading(false);setFailed(`Your server answered ${e.nativeEvent.statusCode}. The city may not be published yet.`);}}}
        onRenderProcessGone={()=>{setFailed('The city stopped (the phone ran out of memory). Tap to reload.');}}/>
      {loading&&!failed&&<View style={[s.root,s.cover]} pointerEvents="none"><Text style={s.brand}>EMPIRE OS</Text><ActivityIndicator color="#ffd24a" style={{marginTop:14}}/></View>}
      {failed&&<View style={[s.root,s.cover]}>
        <Text style={s.brand}>EMPIRE OS</Text><Text style={s.msg}>{failed}</Text>
        <TouchableOpacity style={s.btn} onPress={()=>{setFailed(null);setLoading(true);setKey(k=>k+1);}} activeOpacity={0.8}><Text style={s.btnT}>Try again</Text></TouchableOpacity>
        <TouchableOpacity style={[s.btn,s.btn2]} onPress={()=>navigation.navigate('Settings')} activeOpacity={0.8}><Text style={s.btnT}>Settings</Text></TouchableOpacity>
      </View>}
    </View>);
}

const s=StyleSheet.create({
  full:{flex:1,backgroundColor:'#000'},
  root:{flex:1,backgroundColor:'#05070b',alignItems:'center',justifyContent:'center',padding:28},
  cover:{...StyleSheet.absoluteFillObject},
  brand:{color:'#ffd24a',fontSize:22,letterSpacing:6,fontWeight:'700'},
  msg:{color:'#cfe0f5',fontSize:15,textAlign:'center',marginTop:14,lineHeight:21},
  btn:{marginTop:18,backgroundColor:'#1b2a3e',paddingVertical:12,paddingHorizontal:22,borderRadius:10},
  btn2:{marginTop:10,backgroundColor:'#121a26'},
  btnT:{color:'#e8f1ff',fontSize:15,fontWeight:'600'},
});

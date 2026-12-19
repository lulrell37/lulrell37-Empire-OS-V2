// EMPIRE OS — the game is the app (owner, 2026-12-13: "the realistic city replaces the old city. the realistic city is empire os
// now… the game is the whole app"). Full screen, his server's /city (server/routes/city.js, built from scratch/office-look3).
//
// The page gets his server key in the link's #hash (never sent to a server, kept in the page's own storage), so the in-game phone,
// HUD, chats and tasks work at once. Places in the game that are parts of the app (the Studio, Stephanie's lab, S.C.O.U.T.,
// P.U.L.S.E., Settings on the phone) post {type:'open', route} and the app opens that screen on top; every screen's back button
// already returns to 'Map', which is this one, still loaded underneath. {type:'openUrl'} opens a site the game can't show
// inside itself in the app's own full-screen browser. The chat box beside a persona (talkbox.js in the game) borrows the app's
// voice (services/gameVoice.js): {type:'listen', id} records until he goes quiet and answers {id, text} through window.__fromApp;
// {type:'chat', persona} (Speak) opens the app's own chat screen with that persona in a floating window beside them (every chat
// feature: history, mic, voice, pause, mute, hands-free auto, GO LIVE); {type:'chatClose'} closes it (he walked away).
// {type:'listenStop'} ends it early; {type:'speak', id, persona, text, who} says a reply in that persona's voice (or the phone's voice for
// someone he met, who = {name, gender}) and answers {id} when it has been heard; {type:'hush'} stops it. The game's phone calls run on these.
import React,{useCallback,useEffect,useRef,useState}from 'react';
import{View,Text,StyleSheet,TouchableOpacity,ActivityIndicator,StatusBar,BackHandler,useWindowDimensions}from 'react-native';
import{WebView}from 'react-native-webview';
import{useFocusEffect}from '@react-navigation/native';
import*as WebBrowser from 'expo-web-browser';
import{readBackend}from '../services/keyStore';
import{startCall,endCall}from '../services/gameCall';
import{liveReady,muteLive,cutLive}from '../services/realtimeVoice';
import{listen,stopListening,speakAs,hush}from '../services/gameVoice';
import{markPersonaRead}from '../services/database';
import CommandScreen from './CommandScreen';
const EMBED_ROUTE={params:{}};

// the app's screens a place in the game may open
const ROUTES=new Set(['HUD','Content','Laboratory','Leads','Analytics','Settings','Command']);

export function gameUrl(b){return `${String(b.url).replace(/\/+$/,'')}/city/#token=${encodeURIComponent(b.token)}&server=${encodeURIComponent(String(b.url).replace(/\/+$/,''))}`;}

export default function GameScreen({navigation}){
  const [backend,setBackend]=useState(undefined);   // undefined = still reading, null = none linked
  const [loading,setLoading]=useState(true);
  const [failed,setFailed]=useState(null);
  const [key,setKey]=useState(0);
  const web=useRef(null),gone=useRef(0);
  const[chat,setChat]=useState(null);   // {persona, open}: the chat window
  const chatOpen=useRef(false);chatOpen.current=!!(chat&&chat.open);
  const{width:W,height:H}=useWindowDimensions();const land=W>H;
  // a window, not a side panel: rounded, margins all round, most of the height, on the right; the game frames the persona left of it
  const cw=land?Math.min(Math.round(W*.42),480):Math.round(W*.68),ch=Math.round(H*(land?.82:.64)),margin=14;
  const read=useCallback(async()=>{let b;try{b=await readBackend();}catch{setBackend(prev=>prev===undefined?null:prev);return;}   // couldn't read it this time: a running game stays up
    setBackend(prev=>prev&&b&&prev.url===b.url&&prev.token===b.token?prev:b);},[]);
  useEffect(()=>{read();},[read]);
  const inject=useCallback((fn,m)=>{try{web.current&&web.current.injectJavaScript(`window.${fn}&&window.${fn}(${JSON.stringify(m)});true;`);}catch{}},[]);
  const reply=useCallback((m)=>inject('__fromApp',m),[inject]);
  const closeChat=useCallback(()=>{if(!chatOpen.current)return;setChat(c=>c&&{...c,open:false});inject('__appEvent',{type:'chatClosed'});},[inject]);
  // back from Settings with a newly linked server: pick it up
  useFocusEffect(useCallback(()=>{read();
    // Android back inside the game does nothing (the game is the app; leaving it is the home button)
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(chatOpen.current)closeChat();return true;});return()=>sub.remove();},[read,closeChat]));

  // leaving the game (another screen on top) stops the mic and any voice
  useFocusEffect(useCallback(()=>()=>{stopListening('leave');hush();endCall();inject('__appEvent',{type:'left'});},[inject]));   // ('left' also ends a phone call in the game)
  const onMessage=useCallback((e)=>{let m;try{m=JSON.parse(e.nativeEvent.data);}catch{return;}
    if(m&&m.type==='listen'){listen({long:!!m.long,call:!!m.call}).then(r=>reply({id:m.id,...r}),err=>reply({id:m.id,error:String(err&&err.message||err)}));return;}
    if(m&&m.type==='listenStop'){stopListening(!!m.discard);return;}
    if(m&&m.type==='speak'){const pid=String(m.persona||''),back=x=>{if(m.id)reply({id:m.id,...x});};
      speakAs(pid,String(m.text||''),String(m.userText||''),{who:m.who&&typeof m.who==='object'?{name:String(m.who.name||''),gender:m.who.gender==='female'?'female':'male'}:null,raw:!!m.raw,onStart:()=>inject('__appEvent',{type:'talking',persona:pid,on:true})})
        .then(back,e=>back({error:String(e&&e.message||e)})).finally(()=>inject('__appEvent',{type:'talking',persona:pid,on:false}));return;}
    if(m&&m.type==='voiceCaps'){liveReady().then(live=>reply({id:m.id,call:1,people:1,live}));return;}   // what this app can do for the game's phone calls
    // a phone call in the game on the live line (services/gameCall.js); what happens comes back as {type:'call', …} events
    if(m&&m.type==='callStart'){hush();stopListening(true);startCall(m,ev=>inject('__appEvent',{type:'call',call:m.call,...ev}));return;}
    if(m&&m.type==='callMute'){muteLive(!!m.on);return;}
    if(m&&m.type==='callCut'){cutLive();return;}
    if(m&&m.type==='callEnd'){endCall();return;}
    if(m&&m.type==='heard'&&m.persona){markPersonaRead(String(m.persona)).catch(()=>{});return;}   // they told him on a call: the chat doesn't read it out again
    if(m&&m.type==='hush'){hush();return;}
    if(m&&m.type==='chat'&&m.persona){hush();setChat({persona:String(m.persona),open:true,say:m.say?{text:String(m.say).slice(0,1000),at:Date.now()}:null});inject('__appEvent',{type:'chatOpened',frac:(cw+margin*2)/W});return;}
    if(m&&m.type==='chatClose'){closeChat();return;}
    if(m&&m.type==='open'&&ROUTES.has(m.route)){hush();navigation.navigate(m.route,m.params||undefined);}
    else if(m&&m.type==='openUrl'&&/^https?:\/\//i.test(String(m.url||'')))WebBrowser.openBrowserAsync(m.url).catch(()=>{});},[navigation,reply,inject,closeChat,cw,W]);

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
        onRenderProcessGone={()=>{const now=Date.now();if(now-gone.current>60000){gone.current=now;setLoading(true);setKey(k=>k+1);}   // Android took its memory: back by itself, where he was (the game saves his spot)
          else setFailed('The city stopped (the phone ran out of memory). Tap to reload.');}}/>
      {chat&&<View pointerEvents={chat.open?'auto':'none'} style={[s.win,{width:cw,height:ch,right:margin,top:Math.round((H-ch)/2),opacity:chat.open?1:0}]}>
        <CommandScreen navigation={navigation} route={EMBED_ROUTE} embed={{persona:chat.persona,open:chat.open,say:chat.say,onClose:closeChat}}/>
      </View>}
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
  win:{position:'absolute',borderRadius:16,overflow:'hidden',borderWidth:1,borderColor:'rgba(255,255,255,0.16)',backgroundColor:'#000',elevation:14,shadowColor:'#000',shadowOpacity:.5,shadowRadius:16,shadowOffset:{width:0,height:6}},
  brand:{color:'#ffd24a',fontSize:22,letterSpacing:6,fontWeight:'700'},
  msg:{color:'#cfe0f5',fontSize:15,textAlign:'center',marginTop:14,lineHeight:21},
  btn:{marginTop:18,backgroundColor:'#1b2a3e',paddingVertical:12,paddingHorizontal:22,borderRadius:10},
  btn2:{marginTop:10,backgroundColor:'#121a26'},
  btnT:{color:'#e8f1ff',fontSize:15,fontWeight:'600'},
});

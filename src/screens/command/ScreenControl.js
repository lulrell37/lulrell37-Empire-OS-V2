// Screen control on J.A.R.V.I.S.'s live call (owner, 2026-12-31: control of his phone's screen like Skydive, on the same call as the
// voice and the camera). openHands() makes his hands for one call (services/hands.js over modules/phone-control) and keeps the call
// going behind other apps; the button next to SHOW CAMERA switches them on or off, and walks Mr. Burrus through Android's own
// switch the first time. Android only: on a phone without the module there is no button and the call is as it was.
import React,{useCallback,useEffect,useState}from 'react';
import{View,Text,StyleSheet,TouchableOpacity,AppState,Modal}from 'react-native';
import{EventEmitter}from 'expo-modules-core';
import phone,{beginKeep,endKeep}from '../../../modules/phone-control';
import{createHands}from '../../services/hands';
import{handsStep,handsAnswer}from '../../services/sharedDesk';
import{showLive,tellLive,liveSpeaking}from '../../services/realtimeVoice';
import{getSetting,setSetting}from '../../services/database';

const KEY='jarvis_hands'; // '0' = he switched it off; kept from call to call
export async function openHands({onState,onHangup}={}){
  if(!phone)return null;
  const h=createHands({phone,think:handsStep,judge:handsAnswer,tell:t=>{tellLive(t);},note:t=>{showLive(t,'hands');},noisy:async()=>liveSpeaking()?null:!!phone.noisy(),onState});
  if(await getSetting(KEY,'1').catch(()=>'1')==='0')h.setOn(false);
  const ears=new EventEmitter(phone).addListener('onHands',({type}={})=>{if(type==='hangup')onHangup?.();else if(type==='open')phone.bringBack().catch(()=>{});else h.event(type);});
  const app=AppState.addEventListener('change',s=>h.front(s==='active'));
  const end=h.end;let kept=false;
  // Android gives an app behind another one silence for a microphone unless this runs, and it may only start while Empire OS is in front.
  h.keep=async()=>{if(kept||!(await phone.status()).allowed||h.over)return;kept=true;beginKeep();kept=await phone.keepCall(true).catch(()=>false);if(h.over)phone.keepCall(false).catch(()=>{});};
  h.end=()=>{if(h.over)return;h.over=true;end();ears.remove();app.remove();endKeep();phone.keepCall(false).catch(()=>{});};
  return h; // keep() once the call is up: the phone asks about the microphone first
}

export default function ScreenControl({hands,bottom=0,color='#FF7A00'}){
  const[allowed,setAllowed]=useState(null),[on,setOn]=useState(hands.isOn()),[help,setHelp]=useState(false);
  const check=useCallback(async()=>{
    try{const s=await phone.status();setAllowed(!!s.allowed);if(s.allowed&&hands.isOn())await hands.keep();return!!s.allowed;}catch{setAllowed(false);return false;}
  },[hands]);
  useEffect(()=>{check();const sub=AppState.addEventListener('change',s=>{if(s==='active')check();});return()=>sub.remove();},[check]);
  const turn=async v=>{setOn(v);hands.setOn(v);try{await setSetting(KEY,v?'1':'0');}catch{}if(v)hands.keep().catch(()=>{});};
  const press=async()=>{
    if(!(await check())){setHelp(true);return;}
    turn(!on);
  };
  // he has just come back from Android's settings with it switched on
  useEffect(()=>{if(help&&allowed){setHelp(false);turn(true);}},[help,allowed]);
  const lit=allowed&&on;
  return(
    <>
      <TouchableOpacity style={[c.btn,{bottom:bottom+10},lit?{backgroundColor:color}:c.dark]} onPress={press} hitSlop={HIT} accessibilityRole="switch" accessibilityState={{checked:!!lit}} accessibilityLabel="Screen control">
        <Text style={[c.btnT,{color:lit?'#000':'#FFF'}]}>{lit?'SCREEN CONTROL: ON':allowed?'SCREEN CONTROL: OFF':'SCREEN CONTROL: SET UP'}</Text>
      </TouchableOpacity>
      <Modal visible={help} transparent animationType="fade" onRequestClose={()=>setHelp(false)}>
        <View style={c.over}><View style={c.card}>
          <Text style={c.title}>LET J.A.R.V.I.S. USE YOUR SCREEN</Text>
          <Text style={c.p}>Once it is on, just tell him on a call: "open Spotify and play something", "text my brother I'm outside", "read me that".</Text>
          <Step n="1">Tap OPEN ACCESSIBILITY, then Installed apps (or Downloaded apps), then <B>J.A.R.V.I.S. screen control</B>, and switch it on.</Step>
          <TouchableOpacity style={[c.go,{backgroundColor:color}]} onPress={()=>phone.openSettings()}><Text style={c.goT}>OPEN ACCESSIBILITY</Text></TouchableOpacity>
          <Step n="2">Only if your phone says <B>Restricted setting</B>: tap APP INFO, tap the three dots at the top right, tap <B>Allow restricted settings</B>, then do step 1 again.</Step>
          <TouchableOpacity style={[c.go,c.dark]} onPress={()=>phone.openAppInfo()}><Text style={[c.goT,{color:'#FFF'}]}>APP INFO</Text></TouchableOpacity>
          <Text style={c.small}>He looks at the screen only while he is doing something you asked for. Those looks go through your server to Grok and are not kept. He asks before he sends, posts, buys or deletes. Say stop, press STOP, or touch the screen, and he lets go.</Text>
          <TouchableOpacity style={c.close} onPress={()=>setHelp(false)}><Text style={c.closeT}>CLOSE</Text></TouchableOpacity>
        </View></View>
      </Modal>
    </>
  );
}
const B=({children})=><Text style={c.b}>{children}</Text>;
const Step=({n,children})=><View style={c.step}><Text style={c.n}>{n}</Text><Text style={c.p}>{children}</Text></View>;
const HIT={top:8,bottom:8,left:8,right:8};
const c=StyleSheet.create({
  btn:{position:'absolute',left:10,zIndex:20,elevation:8,borderRadius:16,paddingHorizontal:14,paddingVertical:9},
  dark:{backgroundColor:'#26262C'},
  btnT:{fontFamily:'monospace',fontSize:10,fontWeight:'700',letterSpacing:1},
  over:{flex:1,backgroundColor:'rgba(0,0,0,0.85)',justifyContent:'center',padding:18},
  card:{backgroundColor:'#101014',borderRadius:14,borderWidth:1,borderColor:'#2A2A30',padding:18},
  title:{fontFamily:'monospace',fontSize:13,fontWeight:'700',color:'#FF7A00',letterSpacing:1,marginBottom:10},
  p:{color:'#E6E6E6',fontSize:14,lineHeight:20,flexShrink:1},
  b:{fontWeight:'700',color:'#FFF'},
  step:{flexDirection:'row',gap:10,marginTop:14},
  n:{color:'#FF7A00',fontSize:16,fontWeight:'700'},
  go:{marginTop:10,borderRadius:10,paddingVertical:12,alignItems:'center'},
  goT:{fontFamily:'monospace',fontSize:12,fontWeight:'700',letterSpacing:1,color:'#000'},
  small:{color:'#9A9AA2',fontSize:12,lineHeight:17,marginTop:16},
  close:{marginTop:12,alignItems:'center',paddingVertical:8},
  closeT:{fontFamily:'monospace',fontSize:12,color:'#9A9AA2',letterSpacing:1},
});
